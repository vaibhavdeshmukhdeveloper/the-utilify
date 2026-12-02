import os
import io
import re
import json
import socket
import zipfile
import asyncio
import tempfile
import threading
import ipaddress
from pathlib import Path
from urllib.parse import quote, urlparse
from contextlib import asynccontextmanager
from typing import List, Optional
from fastapi import FastAPI, File, UploadFile, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from PIL import Image
from pydantic import BaseModel

MAX_IMAGE_BYTES = 20 * 1024 * 1024  # 20 MB
MAX_PDF_BYTES = 50 * 1024 * 1024    # 50 MB
MAX_HTML_BYTES = 5 * 1024 * 1024    # 5 MB
MAX_PDF_TO_IMAGE_PAGES = 200
TOOL_SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,80}$")
CGNAT_NETWORK = ipaddress.ip_network("100.64.0.0/10")


def _sanitize_filename_stem(raw: Optional[str], fallback: str = "document") -> str:
    base = Path((raw or "").replace("\\", "/")).name
    stem = Path(base).stem if base else ""
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", stem)[:80].strip("._")
    return cleaned or fallback

# Set custom U2NET_HOME directory inside our project to prevent ephemeral runtime downloads
# and make it easily cacheable/bakeable in Docker.
BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
os.environ["U2NET_HOME"] = os.path.join(BACKEND_DIR, ".u2net")

# Limit ONNX Runtime threading and disable active thread spinning to prevent
# container hangs, deadlocks, and cgroup CPU throttling in resource-constrained hosting (e.g. Railway)
# Allow overriding via environment variables (e.g. on Google Cloud Run)
if "OMP_NUM_THREADS" not in os.environ:
    os.environ["OMP_NUM_THREADS"] = "1"
if "OMP_WAIT_POLICY" not in os.environ:
    os.environ["OMP_WAIT_POLICY"] = "PASSIVE"

# Global dictionary to cache loaded model sessions for low latency
rembg_sessions = {}
rembg_lock = threading.Lock()

def get_rembg_session(model_name: str):
    global rembg_sessions
    with rembg_lock:
        if model_name not in rembg_sessions:
            from rembg import new_session
            print(f"Loading AI background removal model ({model_name})...")
            
            # To avoid OOM in memory-constrained environments (e.g. Cloud Run),
            # keep at most one model session loaded in RAM at a time.
            if len(rembg_sessions) >= 1:
                print("Clearing cached sessions from memory...")
                rembg_sessions.clear()
                import gc
                gc.collect()
                
            rembg_sessions[model_name] = new_session(model_name)
            print(f"Model {model_name} loaded successfully!")
        return rembg_sessions[model_name]

# Asynchronously pre-load default high-fidelity model in the background so it doesn't block startup
async def preload_models():
    def load():
        try:
            get_rembg_session("isnet-general-use")
        except Exception as e:
            print(f"Failed to pre-load default isnet-general-use model: {e}")
    await asyncio.to_thread(load)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: trigger model pre-loading asynchronously
    asyncio.create_task(preload_models())
    yield

app = FastAPI(
    title="Utilify Backend Services",
    description="High-performance document and image processing APIs.",
    version="1.0.0",
    lifespan=lifespan
)

# CORS configuration matching frontend requests
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"]
)

def format_content_disposition(filename: str) -> str:
    """
    Safely formats Content-Disposition header conforming to RFC 6266 and RFC 5987.
    Prevents 'latin-1' codec UnicodeEncodeError crashes when uploaded filenames
    contain unicode characters, dashes (–, —), accents, or emojis.
    """
    clean_name = re.sub(r'[\r\n\t]', '', filename or "file")
    # Sanitize surrogate pairs or invalid unicode
    clean_name = clean_name.encode("utf-8", errors="replace").decode("utf-8")
    # ASCII fallback with non-ASCII characters replaced by '_'
    ascii_name = re.sub(r'[^\x20-\x7E]', '_', clean_name).replace('"', '').strip()
    if not ascii_name:
        ascii_name = "download"
    # RFC 5987 UTF-8 percent-encoded name for modern browsers
    encoded_name = quote(clean_name, encoding="utf-8", errors="replace")
    return f'attachment; filename="{ascii_name}"; filename*=UTF-8\'\'{encoded_name}'

def parse_ranges(range_str: str, max_pages: int) -> List[int]:
    """
    Parses a user page range string (e.g. "1-3, 5, 8-10" or "all") into 0-indexed page numbers.
    """
    if not range_str:
        return []
    if range_str.strip().lower() == "all":
        return list(range(max_pages))
    pages = []
    for part in range_str.split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part:
            try:
                start_str, end_str = part.split("-", 1)
                start = int(start_str.strip()) - 1
                end = int(end_str.strip()) - 1
                low, high = min(start, end), max(start, end)
                # Reject completely out-of-bounds ranges after normalizing order
                if low >= max_pages or high < 0:
                    continue
                low = max(0, low)
                high = min(max_pages - 1, high)
                pages.extend(range(low, high + 1))
            except ValueError:
                continue
        else:
            try:
                p = int(part) - 1
                if 0 <= p < max_pages:
                    pages.append(p)
            except ValueError:
                continue

    # Deduplicate page indices while preserving order
    seen = set()
    unique_pages = []
    for p in pages:
        if p not in seen:
            seen.add(p)
            unique_pages.append(p)
    return unique_pages

@app.get("/")
@app.get("/health")
def health_check():
    return {"status": "healthy", "service": "Utilify Backend Services"}

@app.post("/image/remove-bg")
async def remove_background(
    file: UploadFile = File(...),
    post_process: bool = Form(False),
    model: str = Form("isnet-general-use")
):
    """
    Removes the background from an uploaded image using deep learning neural network models.
    Supports isnet-general-use (default high-fidelity), silueta, u2net, u2net_human_seg, and u2net_cloth_seg.
    """
    if not (file.content_type or "").lower().startswith("image/"):
        raise HTTPException(status_code=400, detail="Uploaded file must be an image.")

    try:
        # Read uploaded image bytes
        file_bytes = await file.read()
        if not file_bytes:
            raise HTTPException(status_code=400, detail="Uploaded image is empty.")
        if len(file_bytes) > MAX_IMAGE_BYTES:
            raise HTTPException(status_code=413, detail="Uploaded image exceeds the 20MB limit.")

        valid_models = ["isnet-general-use", "silueta", "u2net", "u2net_human_seg", "u2net_cloth_seg"]
        target_model = model if model in valid_models else "isnet-general-use"
        
        print(f"Utilizing AI background removal model ({target_model}, post_process={post_process}).")

        def _process_remove_bg() -> bytes:
            session = get_rembg_session(target_model)
            from rembg import remove
            output_bytes = remove(
                file_bytes,
                session=session,
                alpha_matting=False,
                post_process_mask=post_process
            )
            if output_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
                return output_bytes
            output_buffer = io.BytesIO()
            with Image.open(io.BytesIO(output_bytes)) as output_image:
                output_image.save(output_buffer, format="PNG")
            return output_buffer.getvalue()

        png_bytes = await asyncio.to_thread(_process_remove_bg)
        
        safe_stem = _sanitize_filename_stem(file.filename, "image")
        filename = f"no-bg-{safe_stem}.png"

        return Response(
            content=png_bytes,
            media_type="image/png",
            headers={"Content-Disposition": format_content_disposition(filename)}
        )
    except HTTPException:
        raise
    except Exception as e:
        print(f"Background removal crash: {e}")
        raise HTTPException(status_code=500, detail=f"Background removal failed: {str(e)}")

@app.post("/pdf/to-image")
async def pdf_to_image(
    file: UploadFile = File(...),
    format: str = Form("png")
):
    """
    Converts PDF pages into individual high-resolution PNG or JPG images packed inside a ZIP.
    """
    if (file.content_type or "").lower() != "application/pdf" and not (file.filename or "").lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF.")

    try:
        pdf_bytes = await file.read()
        if not pdf_bytes:
            raise HTTPException(status_code=400, detail="Uploaded PDF is empty.")
        if len(pdf_bytes) > MAX_PDF_BYTES:
            raise HTTPException(status_code=413, detail="Uploaded PDF exceeds the 50MB limit.")

        is_jpg = (format or "png").strip().lower() in ("jpg", "jpeg")
        pymupdf_fmt = "jpeg" if is_jpg else "png"
        ext = "jpg" if is_jpg else "png"

        def _process_pdf_to_image() -> bytes:
            import fitz
            doc = fitz.open(stream=pdf_bytes, filetype="pdf")
            try:
                if len(doc) == 0:
                    raise HTTPException(status_code=400, detail="The uploaded PDF contains no pages.")
                if len(doc) > MAX_PDF_TO_IMAGE_PAGES:
                    raise HTTPException(
                        status_code=400,
                        detail=f"PDF exceeds the {MAX_PDF_TO_IMAGE_PAGES}-page conversion limit."
                    )
                zip_buffer = io.BytesIO()
                with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zip_file:
                    for page_num in range(len(doc)):
                        page = doc[page_num]
                        # Render page at 2x resolution (150 DPI approx) for clear text
                        pix = page.get_pixmap(dpi=150)
                        img_data = pix.tobytes(pymupdf_fmt)
                        img_filename = f"page_{page_num + 1}.{ext}"
                        zip_file.writestr(img_filename, img_data)
                return zip_buffer.getvalue()
            finally:
                doc.close()

        zip_bytes = await asyncio.to_thread(_process_pdf_to_image)
        return Response(
            content=zip_bytes,
            media_type="application/zip",
            headers={"Content-Disposition": format_content_disposition("images.zip")}
        )
    except HTTPException:
        raise
    except Exception as e:
        print(f"PDF to Image crash: {e}")
        raise HTTPException(status_code=500, detail=f"PDF to image conversion failed: {str(e)}")

@app.post("/pdf/split")
async def split_pdf(
    file: UploadFile = File(...),
    page_ranges: Optional[str] = Form(None),
    pages: Optional[str] = Form(None)
):
    """
    Splits a PDF by extracting specific page ranges or packaging all individual pages into a ZIP archive.
    """
    if (file.content_type or "").lower() != "application/pdf" and not (file.filename or "").lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF.")

    effective_ranges = (page_ranges or pages or "all").strip()

    try:
        pdf_bytes = await file.read()
        if not pdf_bytes:
            raise HTTPException(status_code=400, detail="Uploaded PDF is empty.")
        if len(pdf_bytes) > MAX_PDF_BYTES:
            raise HTTPException(status_code=413, detail="Uploaded PDF exceeds the 50MB limit.")

        base_name = _sanitize_filename_stem(file.filename, "document")

        def _process_split_pdf():
            import fitz
            src_doc = fitz.open(stream=pdf_bytes, filetype="pdf")
            try:
                max_pages = len(src_doc)
                if max_pages == 0:
                    raise HTTPException(status_code=400, detail="The uploaded PDF contains no pages.")

                # Case 1: Split every page into individual PDF files bundled in a ZIP
                if effective_ranges.lower() == "all":
                    zip_buffer = io.BytesIO()
                    with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zip_file:
                        for p in range(max_pages):
                            single_doc = fitz.open()
                            try:
                                single_doc.insert_pdf(src_doc, from_page=p, to_page=p)
                                pdf_buf = io.BytesIO()
                                single_doc.save(pdf_buf)
                                zip_file.writestr(f"{base_name}_page_{p + 1}.pdf", pdf_buf.getvalue())
                            finally:
                                single_doc.close()

                    return (
                        zip_buffer.getvalue(),
                        "application/zip",
                        f"{base_name}_split_pages.zip",
                    )

                # Case 2: Extract specific page ranges into a single merged PDF
                pages_to_extract = parse_ranges(effective_ranges, max_pages)
                if not pages_to_extract:
                    raise HTTPException(status_code=400, detail="Invalid page ranges provided.")
                    
                dest_doc = fitz.open()
                try:
                    for p in pages_to_extract:
                        dest_doc.insert_pdf(src_doc, from_page=p, to_page=p)
                        
                    output_buffer = io.BytesIO()
                    dest_doc.save(output_buffer)
                    return (
                        output_buffer.getvalue(),
                        "application/pdf",
                        f"split-{base_name}.pdf",
                    )
                finally:
                    dest_doc.close()
            finally:
                src_doc.close()

        content_bytes, media_type, disp_filename = await asyncio.to_thread(_process_split_pdf)
        return Response(
            content=content_bytes,
            media_type=media_type,
            headers={"Content-Disposition": format_content_disposition(disp_filename)}
        )
    except HTTPException:
        raise
    except Exception as e:
        print(f"Split PDF crash: {e}")
        raise HTTPException(status_code=500, detail=f"PDF splitting failed: {str(e)}")

@app.post("/pdf/merge")
async def merge_pdf(files: List[UploadFile] = File(...)):
    """
    Merges multiple PDF documents in the order they are uploaded into a single PDF.
    """
    if not files:
        raise HTTPException(status_code=400, detail="No files uploaded.")
        
    for file in files:
        if (file.content_type or "").lower() != "application/pdf" and not (file.filename or "").lower().endswith(".pdf"):
            raise HTTPException(status_code=400, detail=f"File {file.filename or 'unknown'} is not a PDF.")

    try:
        file_payloads = []
        total_bytes = 0
        for file in files:
            payload = await file.read()
            total_bytes += len(payload)
            if total_bytes > MAX_PDF_BYTES:
                raise HTTPException(status_code=413, detail="Total uploaded PDF size exceeds the 50MB limit.")
            file_payloads.append(payload)

        def _process_merge_pdf() -> bytes:
            import fitz
            dest_doc = fitz.open()
            try:
                for file_bytes in file_payloads:
                    src_doc = fitz.open(stream=file_bytes, filetype="pdf")
                    try:
                        dest_doc.insert_pdf(src_doc)
                    finally:
                        src_doc.close()
                output_buffer = io.BytesIO()
                dest_doc.save(output_buffer)
                return output_buffer.getvalue()
            finally:
                dest_doc.close()

        merged_bytes = await asyncio.to_thread(_process_merge_pdf)
        return Response(
            content=merged_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": format_content_disposition("merged.pdf")}
        )
    except HTTPException:
        raise
    except Exception as e:
        print(f"Merge PDF crash: {e}")
        raise HTTPException(status_code=500, detail=f"PDF merging failed: {str(e)}")

class HtmlRequest(BaseModel):
    html: str

def _is_blocked_ip(ip_obj: ipaddress._BaseAddress) -> bool:
    if (
        ip_obj.is_private
        or ip_obj.is_loopback
        or ip_obj.is_link_local
        or ip_obj.is_multicast
        or ip_obj.is_reserved
        or ip_obj.is_unspecified
    ):
        return True
    if isinstance(ip_obj, ipaddress.IPv4Address):
        return ip_obj in CGNAT_NETWORK
    mapped = getattr(ip_obj, "ipv4_mapped", None)
    if mapped is not None:
        return _is_blocked_ip(mapped)
    return False


def _parse_ip_literal(host: str) -> Optional[ipaddress._BaseAddress]:
    try:
        return ipaddress.ip_address(host)
    except ValueError:
        pass
    # Catch alternate IPv4 notations such as decimal (2130706433), hex (0x7f000001), or short (127.1)
    try:
        packed = socket.inet_aton(host)
        return ipaddress.IPv4Address(packed)
    except OSError:
        return None


def _is_blocked_url(url: str, resource_type: str = "", is_navigation: bool = False) -> bool:
    """
    Blocks SSRF, local file access, unsafe data: URIs, and cloud metadata/private endpoints.
    """
    if not url:
        return True
    lower_url = url.strip().lower()
    if lower_url.startswith("about:blank"):
        return False
    if lower_url.startswith("data:"):
        if is_navigation or resource_type in ("document", "iframe", "sub_frame", "frame", "script"):
            return True
        if lower_url.startswith("data:image/"):
            return lower_url.startswith("data:image/svg")
        return not (lower_url.startswith("data:font/") or lower_url.startswith("data:application/font"))
    if not (lower_url.startswith("http://") or lower_url.startswith("https://")):
        return True

    try:
        parsed = urlparse(lower_url)
        host = (parsed.hostname or "").strip("[]").rstrip(".").lower()
        if not host:
            return True
        if host in (
            "localhost",
            "metadata.google.internal",
            "metadata",
            "0.0.0.0",
            "127.0.0.1",
            "169.254.169.254",
            "::1",
            "::",
        ) or host.endswith(".internal") or host.endswith(".local") or host.endswith(".localhost"):
            return True
        ip_obj = _parse_ip_literal(host)
        if ip_obj is not None:
            return _is_blocked_ip(ip_obj)
    except Exception:
        return True

    return False


async def _is_blocked_url_with_dns(url: str, resource_type: str = "", is_navigation: bool = False) -> bool:
    if _is_blocked_url(url, resource_type, is_navigation):
        return True
    lower_url = url.strip().lower()
    if not (lower_url.startswith("http://") or lower_url.startswith("https://")):
        return False
    parsed = urlparse(lower_url)
    host = (parsed.hostname or "").strip("[]").rstrip(".").lower()
    if _parse_ip_literal(host) is not None:
        return False
    try:
        infos = await asyncio.to_thread(socket.getaddrinfo, host, None, 0, socket.SOCK_STREAM)
        for info in infos:
            addr = info[4][0].split("%")[0]
            ip_obj = _parse_ip_literal(addr)
            if ip_obj is None or _is_blocked_ip(ip_obj):
                return True
        return len(infos) == 0
    except Exception:
        return True

@app.post("/pdf/html-to-pdf")
async def html_to_pdf(request: HtmlRequest):
    """
    Converts compiled HTML with styles directly to a PDF in-memory.
    Uses headless Playwright Chromium for 100% pixel-perfect browser-level rendering.
    """
    if not request.html or not request.html.strip():
        raise HTTPException(status_code=400, detail="HTML content cannot be empty.")
    if len(request.html.encode("utf-8")) > MAX_HTML_BYTES:
        raise HTTPException(status_code=413, detail="HTML payload exceeds the 5MB limit.")

    try:
        from playwright.async_api import async_playwright
        async with async_playwright() as p:
            # Launch headless chromium with no-sandbox sandbox parameters for Docker compatibility
            browser = await p.chromium.launch(
                headless=True,
                args=["--no-sandbox", "--disable-setuid-sandbox"]
            )
            context = await browser.new_context(java_script_enabled=False)
            try:
                page = await context.new_page()

                async def _intercept_route(route):
                    req = route.request
                    if await _is_blocked_url_with_dns(req.url, req.resource_type, req.is_navigation_request()):
                        await route.abort("accessdenied")
                    else:
                        await route.continue_()

                await page.route("**/*", _intercept_route)
                
                # Load the styled HTML content and wait for it to be parsed completely
                await page.set_content(request.html, wait_until="networkidle", timeout=30000)
                
                # Print to A4 PDF with exact 1cm margins matching Puppeteer style
                pdf_bytes = await asyncio.wait_for(
                    page.pdf(
                        format="A4",
                        print_background=True,
                        margin={"top": "1cm", "right": "1cm", "bottom": "1cm", "left": "1cm"}
                    ),
                    timeout=30.0
                )
            finally:
                await context.close()
                await browser.close()
            
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": format_content_disposition("document.pdf")}
        )
    except Exception as e:
        print(f"HTML to PDF crash: {e}")
        raise HTTPException(status_code=500, detail=f"HTML to PDF conversion failed: {str(e)}")

class RateRequest(BaseModel):
    tool: str
    rating: int

def _resolve_ratings_file() -> str:
    local_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ratings_db.json")
    if os.path.exists(local_path):
        return local_path
    try:
        # Check if local directory is writable by touching the file
        with open(local_path, "a", encoding="utf-8") as f:
            pass
        return local_path
    except Exception:
        # Fallback to system temp directory if local filesystem is read-only
        return os.path.join(tempfile.gettempdir(), "utilify_ratings_db.json")

# Initialize Google Cloud Firestore client for permanent ratings storage
firestore_db = None
try:
    from google.cloud import firestore
    # On Google Cloud Run, firestore.Client() automatically authenticates via ADC
    firestore_db = firestore.Client()
    print("Google Cloud Firestore client initialized successfully!")
except Exception as e:
    print(f"Firestore client initialization skipped or running locally: {e}")
    firestore_db = None

RATINGS_FILE = _resolve_ratings_file()
ratings_db = {}
ratings_lock = threading.Lock()


def _validate_tool_slug(tool: str) -> str:
    normalized = (tool or "").strip("/").split("?")[0].lower()
    if not TOOL_SLUG_RE.match(normalized):
        raise HTTPException(status_code=400, detail="Invalid tool slug.")
    return normalized


def _load_local_ratings_unlocked():
    global ratings_db
    try:
        if os.path.exists(RATINGS_FILE):
            with open(RATINGS_FILE, "r", encoding="utf-8") as f:
                content = f.read().strip()
                if content:
                    parsed = json.loads(content)
                    if isinstance(parsed, dict):
                        ratings_db.clear()
                        ratings_db.update(parsed)
    except Exception as e:
        print(f"Failed to load ratings from {RATINGS_FILE}: {e}")


def _save_local_ratings_unlocked():
    try:
        with open(RATINGS_FILE, "w", encoding="utf-8") as f:
            json.dump(ratings_db, f, indent=2)
    except Exception as e:
        print(f"Failed to save ratings to {RATINGS_FILE}: {e}")


def load_ratings():
    # 1. Try fetching persistent authentic ratings from Google Cloud Firestore
    if firestore_db is not None:
        try:
            docs = firestore_db.collection("ratings").stream()
            loaded = {}
            for doc in docs:
                data = doc.to_dict() or {}
                loaded[doc.id] = {
                    "sum": int(data.get("sum", 0)),
                    "count": int(data.get("count", 0)),
                }
            with ratings_lock:
                ratings_db.update(loaded)
            return
        except Exception as e:
            print(f"Failed to fetch ratings from Firestore: {e}")

    # 2. Fallback to local cache file if Firestore is unavailable
    with ratings_lock:
        _load_local_ratings_unlocked()


def save_ratings():
    with ratings_lock:
        _save_local_ratings_unlocked()


load_ratings()


def _get_single_rating_sync(normalized: str):
    if firestore_db is not None:
        try:
            doc = firestore_db.collection("ratings").document(normalized).get()
            if doc.exists:
                data = doc.to_dict() or {}
                cnt = int(data.get("count", 0))
                total_sum = int(data.get("sum", 0))
                val = round(total_sum / cnt, 1) if cnt > 0 else 0.0
                with ratings_lock:
                    ratings_db[normalized] = {"sum": total_sum, "count": cnt}
                return {"tool": normalized, "ratingValue": val, "reviewCount": cnt}
            return {"tool": normalized, "ratingValue": 0.0, "reviewCount": 0}
        except Exception as e:
            print(f"Firestore single-tool query error: {e}")

    with ratings_lock:
        _load_local_ratings_unlocked()
        data = dict(ratings_db.get(normalized, {"sum": 0, "count": 0}))
    cnt = int(data.get("count", 0))
    total_sum = int(data.get("sum", 0))
    val = round(total_sum / cnt, 1) if cnt > 0 else 0.0
    return {"tool": normalized, "ratingValue": val, "reviewCount": cnt}


def _get_all_ratings_sync():
    load_ratings()
    with ratings_lock:
        snapshot = {k: dict(v) for k, v in ratings_db.items()}
    summary = {}
    for k, v in snapshot.items():
        cnt = int(v.get("count", 0))
        total_sum = int(v.get("sum", 0))
        summary[k] = {
            "ratingValue": round(total_sum / cnt, 1) if cnt > 0 else 0.0,
            "reviewCount": cnt,
        }
    return summary


def _submit_rating_sync(normalized: str, rating: int):
    # 1. Permanently record genuine rating in Google Cloud Firestore using atomic increments
    if firestore_db is not None:
        try:
            from google.cloud import firestore
            doc_ref = firestore_db.collection("ratings").document(normalized)
            doc_ref.set({
                "sum": firestore.Increment(rating),
                "count": firestore.Increment(1),
                "last_updated": firestore.SERVER_TIMESTAMP,
            }, merge=True)
            doc = doc_ref.get()
            data = (doc.to_dict() or {}) if doc.exists else {}
            cnt = int(data.get("count", 1))
            total_sum = int(data.get("sum", rating))
            val = round(total_sum / cnt, 1) if cnt > 0 else 0.0
            with ratings_lock:
                ratings_db[normalized] = {"sum": total_sum, "count": cnt}
                _save_local_ratings_unlocked()
            return {
                "success": True,
                "tool": normalized,
                "ratingValue": val,
                "reviewCount": cnt,
            }
        except Exception as e:
            print(f"Failed to persist rating to Firestore: {e}")

    # 2. Local fallback storage (only when Firestore is unavailable or failed)
    with ratings_lock:
        _load_local_ratings_unlocked()
        if normalized not in ratings_db:
            ratings_db[normalized] = {"sum": 0, "count": 0}
        ratings_db[normalized]["sum"] = int(ratings_db[normalized].get("sum", 0)) + rating
        ratings_db[normalized]["count"] = int(ratings_db[normalized].get("count", 0)) + 1
        _save_local_ratings_unlocked()
        data = dict(ratings_db[normalized])
    cnt = int(data["count"])
    val = round(int(data["sum"]) / cnt, 1) if cnt > 0 else 0.0
    return {
        "success": True,
        "tool": normalized,
        "ratingValue": val,
        "reviewCount": cnt,
    }


@app.get("/api/ratings")
async def get_ratings(tool: Optional[str] = None):
    """
    Returns authentic community ratings for a specific tool or all tools.
    """
    if tool is not None:
        normalized = _validate_tool_slug(tool)
        return await asyncio.to_thread(_get_single_rating_sync, normalized)
    return await asyncio.to_thread(_get_all_ratings_sync)


@app.post("/api/rate")
async def submit_rating(req: RateRequest):
    """
    Submits a genuine user rating (1-5 stars) for a tool and persists it to Firestore.
    """
    if req.rating < 1 or req.rating > 5:
        raise HTTPException(status_code=400, detail="Rating must be between 1 and 5.")

    normalized = _validate_tool_slug(req.tool)
    return await asyncio.to_thread(_submit_rating_sync, normalized, req.rating)

if __name__ == "__main__":
    import uvicorn
    # Start on port provided by Cloud Run / environment or default to 8000
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)

