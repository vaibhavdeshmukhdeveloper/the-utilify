import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";

const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const ALLOWED_FORMATS = new Set(["", "png", "webp", "jpeg", "jpg"]);

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const fileEntry = formData.get("file");

    if (!(fileEntry instanceof File)) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }
    if (fileEntry.size === 0) {
      return NextResponse.json({ error: "Uploaded file is empty" }, { status: 400 });
    }
    if (fileEntry.size > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: "File exceeds the 20MB limit" }, { status: 413 });
    }

    const buffer = Buffer.from(await fileEntry.arrayBuffer());
    const rawQuality = parseInt(String(formData.get("quality") ?? ""), 10);
    const quality = Math.min(100, Math.max(1, isNaN(rawQuality) ? 80 : rawQuality));
    const requestedFormat = String(formData.get("format") ?? "").trim().toLowerCase();

    if (!ALLOWED_FORMATS.has(requestedFormat)) {
      return NextResponse.json({ error: "Unsupported output format" }, { status: 400 });
    }

    let compressedBuffer: Buffer;
    const extension = fileEntry.name.split(".").pop()?.toLowerCase();
    const contentType = fileEntry.type || "";
    let outputType = contentType;

    if (requestedFormat === "png" || (!requestedFormat && (extension === "png" || contentType === "image/png"))) {
      compressedBuffer = await sharp(buffer)
        .png({ quality, compressionLevel: 9, palette: quality < 100 })
        .toBuffer();
      outputType = "image/png";
    } else if (requestedFormat === "webp" || (!requestedFormat && (extension === "webp" || contentType === "image/webp"))) {
      compressedBuffer = await sharp(buffer)
        .webp({ quality })
        .toBuffer();
      outputType = "image/webp";
    } else {
      // Default to jpeg/jpg/etc.
      compressedBuffer = await sharp(buffer)
        .flatten({ background: "#ffffff" })
        .jpeg({ quality })
        .toBuffer();
      outputType = "image/jpeg";
    }

    const cleanName = (fileEntry.name || "image").replace(/[/\\<>:"|?*\r\n\t]/g, "_");
    const fullFilename = `compressed_${cleanName}`;
    const asciiFilename = fullFilename.replace(/[^\x20-\x7E]/g, "_").replace(/"/g, "") || "compressed_image";
    const encodedFilename = encodeURIComponent(fullFilename);

    return new NextResponse(compressedBuffer as any, {
      headers: {
        "Content-Type": outputType,
        "Content-Disposition": `attachment; filename="${asciiFilename}"; filename*=UTF-8''${encodedFilename}`,
      },
    });
  } catch (error: any) {
    console.error("Compression error:", error);
    return NextResponse.json({ error: "Failed to compress image" }, { status: 500 });
  }
}

