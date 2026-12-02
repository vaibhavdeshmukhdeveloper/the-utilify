# Backend Architecture & Agent Guidelines (`/backend`)

This directory contains the FastAPI microservices backend for **The Utilify**, containerized with Docker and auto-deployed to **Google Cloud Run**.

---

## 1. Core Principles & Memory Architecture

1. **Strict In-Memory Processing (Zero Retention):**
   - User uploaded files (`UploadFile`) must NEVER be written to persistent storage or local disks.
   - Use `io.BytesIO()` streams for image manipulation (PIL), PDF operations (PyMuPDF `fitz`), and archive packaging (`zipfile`).
   - Discard all binary data from memory immediately upon streaming the `Response` or `StreamingResponse`.

2. **Resource & Threading Constraints:**
   - On containerized deployments (Google Cloud Run), ONNX Runtime multi-threading can cause CPU thread spinning, deadlocks, or OOM crashes.
   - `backend/main.py` sets `OMP_NUM_THREADS="1"` and `OMP_WAIT_POLICY="PASSIVE"` conditionally (`if "..." not in os.environ`), allowing Cloud Run environment overrides.
   - Maintain at most one active `rembg` model session in memory at a time, guarded by `rembg_lock = threading.Lock()`. When switching sessions, clear `rembg_sessions` and explicitly trigger garbage collection (`gc.collect()`).
   - Offload CPU-bound image and PDF work (`_process_remove_bg`, `_process_pdf_to_image`, `_process_split_pdf`, `_process_merge_pdf`) to worker threads via `asyncio.to_thread()` so the FastAPI event loop remains responsive.
   - Model weights directory (`U2NET_HOME`) is pinned to `BACKEND_DIR/.u2net` to prevent unpinned runtime downloads and facilitate container caching.

3. **CORS, Security & Error Handling:**
   - CORS middleware is configured with `allow_origins=["*"]`, `allow_credentials=False`, `allow_methods=["*"]`, `allow_headers=["*"]`, and `expose_headers=["Content-Disposition"]`.
   - Validate MIME types, file extensions, and numeric ranges before processing; endpoints explicitly raise HTTP `400` (invalid input/format) and `500` (processing failures), alongside FastAPI's automatic `422` request validation errors.
   - **SSRF Protection on HTML-to-PDF (`/pdf/html-to-pdf`):** `_is_blocked_url(url, resource_type, is_navigation)` intercepts all Playwright Chromium requests (`page.route("**/*", _intercept_route)`) to block `file://`, non-HTTP(S) schemes, `data:` document/frame navigations, `localhost`, `.internal`/`.local`, cloud metadata endpoints (`metadata.google.internal`, `169.254.169.254`), and private/loopback/link-local/multicast/reserved/unspecified IP addresses. Never remove or weaken this route interceptor when editing `/pdf/html-to-pdf`.

---

## 2. Microservice Endpoints

| Endpoint | Method | Parameters | Engine | Description | Client Integration |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/health` or `/` | `GET` | None | FastAPI | Health check verifying backend status | Direct health check / Cloud Run probe |
| `/image/remove-bg` | `POST` | `file: UploadFile`<br>`post_process: bool = False`<br>`model: str = "isnet-general-use"` | `rembg[cpu]` ONNX | Removes background using deep neural networks (`isnet-general-use`, `silueta`, `u2net`, `u2net_human_seg`, `u2net_cloth_seg`) | Direct via `@/lib/api` `uploadToBackend("/image/remove-bg", [file], { post_process, model })` |
| `/pdf/to-image` | `POST` | `file: UploadFile`<br>`format: str = Form("png")` | PyMuPDF (`fitz`) + `zipfile` | Converts PDF pages at 150 DPI into `page_{n}.{ext}` (`png` or `jpg`/`jpeg`) packed into `images.zip` | Direct via `@/lib/api` `uploadToBackend("/pdf/to-image", [file], { format: outputFormat })` |
| `/pdf/split` | `POST` | `file: UploadFile`<br>`page_ranges: Optional[str] = None`<br>`pages: Optional[str] = None` | PyMuPDF (`fitz`) + `zipfile` | Splits PDF: `parse_ranges` rejects completely out-of-bounds ranges, supports reverse ranges, and deduplicates while preserving order; extracts ranges into `split-{name}.pdf` OR splits all pages into `{name}_split_pages.zip` when ranges is `"all"` or omitted | Direct via `@/lib/api` `uploadToBackend("/pdf/split", [file], { pages: rangesValue, page_ranges: rangesValue })` |
| `/pdf/merge` | `POST` | `files: List[UploadFile]` | PyMuPDF (`fitz`) | Combines multiple PDF files sequentially into a single PDF | Direct via `@/lib/api` `uploadToBackend("/pdf/merge", files)` |
| `/pdf/html-to-pdf` | `POST` | Body JSON: `{ html: str }` | Playwright Chromium | Renders styled HTML/Markdown with `--no-sandbox`/`--disable-setuid-sandbox`, `_is_blocked_url` SSRF route interception, A4 format, `print_background=True`, and `1cm` margins | Proxied by Next.js `/api/markdown-to-pdf` route handler |
| `/api/ratings` | `GET` | Query param: `tool: str = None` | Firestore / Cache | Fetches authentic community rating statistics (`ratingValue`, `reviewCount`) for a specific tool or all tools | Proxied by Next.js `/api/ratings` route handler |
| `/api/rate` | `POST` | Body JSON: `{ tool: str, rating: int }` (1-5 stars) | Firestore / Cache | Records genuine user rating using atomic increments (`firestore.Increment`) | Proxied by Next.js `/api/ratings` route handler |

---

## 3. Background Removal Pipeline

1. **AI Neural Network Engine (`rembg` with ONNX Runtime):**
   - Directly executes state-of-the-art salient object and foreground segmentation models.
   - Default model: `isnet-general-use` (IS-Net), delivering superior sub-pixel boundary detection for complex contours, fine text, transparent gaps/holes, hair strands, and product edges.
   - `backend/Dockerfile` pre-bakes all 5 `rembg` models (`isnet-general-use`, `silueta`, `u2net`, `u2net_human_seg`, `u2net_cloth_seg`) into `/app/.u2net` at image build time; at startup, the FastAPI lifespan triggers `asyncio.create_task(preload_models())` to asynchronously pre-load `isnet-general-use` without blocking startup.
   - Single-session caching (`rembg_sessions` protected by `rembg_lock`) with explicit garbage collection (`gc.collect()`) prevents container OOM on Google Cloud Run.

---

## 4. Community Ratings Persistence (Google Cloud Firestore)

1. **Storage Layer:**
   - Ratings are stored in Google Cloud Firestore (Native Mode, Always-Free Tier) in the `ratings` collection with document ID = `tool_slug`.
   - On Google Cloud Run, `firestore.Client()` authenticates seamlessly via Google Application Default Credentials (ADC) without requiring explicit API keys.
   - In local development or when Firestore is unreachable, falls back to in-memory / local JSON caching (`_resolve_ratings_file()`), which writes to `backend/ratings_db.json` if writable and automatically falls back to `tempfile.gettempdir()/utilify_ratings_db.json` if the container filesystem is read-only.
2. **Concurrency Safety:**
   - `submit_rating` uses atomic increments (`firestore.Increment(rating)` and `firestore.Increment(1)`) with `merge=True` and `last_updated: firestore.SERVER_TIMESTAMP` to prevent race conditions during concurrent traffic.
3. **Data Integrity Policy:**
   - Only 100% genuine user votes are stored. Fabricated or pre-seeded baseline reviews are strictly prohibited.

---

## 5. Unicode Filename Encoding (RFC 5987 / RFC 6266)

- Starlette and Uvicorn enforce `latin-1` byte encoding for HTTP response headers per RFC 7230.
- When users upload images or PDFs with non-ASCII characters (e.g., en-dashes `\u2013`, em-dashes, accents, or Asian characters), placing raw strings in `Content-Disposition` throws `UnicodeEncodeError`.
- All file download endpoints must format headers through `format_content_disposition(filename: str)`:
  - Sanitizes a safe ASCII fallback: `filename="download.png"`
  - Encodes the true UTF-8 filename: `filename*=UTF-8''...`
- Frontend `@/lib/api.ts` parses `filename*` parameters to restore genuine filenames on the client side.

---

## 6. Cloud Run Deployment & Cost Optimization

1. **Dynamic Port Binding (`PORT`):**
   - Cloud Run injects the `PORT` environment variable at runtime.
   - The container CMD in `Dockerfile` must use dynamic shell expansion:
     ```dockerfile
     CMD ["sh", "-c", "exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}"]
     ```
2. **Artifact Registry Cost Control:**
   - Cloud Run source deployments build ~3 GB Docker images on each push to `main`.
   - To keep Google Cloud costs at $0, configure a 2-rule automated Cleanup Policy in Google Cloud Console Artifact Registry (`cloud-run-source-deploy`):
     - **Rule 1 (Keep Recent):** Keep most recent versions (Keep count: 2).
     - **Rule 2 (Delete Stale):** Conditional delete (Any tag state, older than 7 days).

---

## 7. Local Development & Testing

- **Run Backend Locally:**
  ```powershell
  cd backend
  python -m venv venv
  .\venv\Scripts\activate
  pip install -r requirements.txt
  playwright install chromium
  uvicorn main:app --reload --port 8000
  ```
  *(Or execute `.\run_backend.ps1` from the repository root to start via python directly with venv)*

- **Docker Build & Local Testing:**
  ```bash
  docker build -t utilify-backend ./backend
  docker run -p 8000:8000 utilify-backend
  ```
