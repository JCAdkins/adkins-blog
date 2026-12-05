/**
 * Client-side image downscaling/compression, run before upload.
 *
 * This only kicks in for genuinely oversized originals (huge multi-frame
 * panoramas, 48MP+ phone photos, etc). Anything within maxDimension is left
 * completely untouched — no re-encoding, no quality loss. When resizing
 * does happen, quality is kept high and each image keeps its original
 * format (JPEG stays JPEG, PNG stays PNG) instead of being force-converted,
 * since re-encoding a PNG as JPEG or double-compressing an already-lossy
 * JPEG is what causes visible artifacting when zoomed in.
 */

interface CompressOptions {
  /** Longest edge, in pixels, after resizing. */
  maxDimension?: number;
  /** Encode quality, 0-1 (ignored for PNG, which is lossless). */
  quality?: number;
}

const DEFAULT_OPTIONS: Required<CompressOptions> = {
  maxDimension: 4000,
  quality: 0.95,
};

export async function compressImage(
  file: File,
  options: CompressOptions = {},
): Promise<File> {
  const { maxDimension, quality } = { ...DEFAULT_OPTIONS, ...options };

  // SVGs are vector (nothing to downscale) and GIFs are frequently animated
  // (canvas would flatten them to a single frame), so both pass through
  // untouched.
  if (file.type === "image/svg+xml" || file.type === "image/gif") {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;

    const scale = Math.min(1, maxDimension / Math.max(width, height));

    // Already within bounds — re-encoding would only cost quality for no
    // size benefit.
    if (scale >= 1) {
      bitmap.close();
      console.log(
        `[compress] ${file.name}: ${width}x${height}, ${(file.size / 1024 / 1024).toFixed(2)}MB — untouched (within ${maxDimension}px)`,
      );
      return file;
    }

    const targetWidth = Math.round(width * scale);
    const targetHeight = Math.round(height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }

    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
    bitmap.close();

    // Keep the original format instead of forcing JPEG — re-encoding a PNG
    // (screenshots, graphics, anything with transparency) as JPEG is a real
    // quality loss, not just a size one.
    const outputType =
      file.type === "image/png" || file.type === "image/webp"
        ? file.type
        : "image/jpeg";

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, outputType, quality),
    );

    if (!blob) return file;

    // If for some reason the "compressed" version is bigger (rare, but
    // possible with already-optimized source images), keep the original.
    if (blob.size >= file.size) {
      console.log(
        `[compress] ${file.name}: compressed version was larger, keeping original (${(file.size / 1024 / 1024).toFixed(2)}MB)`,
      );
      return file;
    }

    const ext =
      outputType === "image/png"
        ? ".png"
        : outputType === "image/webp"
          ? ".webp"
          : ".jpg";
    const newName = file.name.replace(/\.[^/.]+$/, "") + ext;

    console.log(
      `[compress] ${file.name}: ${width}x${height} (${(file.size / 1024 / 1024).toFixed(2)}MB) -> ${targetWidth}x${targetHeight} (${(blob.size / 1024 / 1024).toFixed(2)}MB)`,
    );

    return new File([blob], newName, {
      type: outputType,
      lastModified: Date.now(),
    });
  } catch (err) {
    // If decoding/compressing fails for any reason, fall back to the
    // original file rather than blocking the upload.
    console.warn(`Failed to compress ${file.name}, using original:`, err);
    return file;
  }
}

/** Compress a batch of files, preserving order. */
export async function compressImages(
  files: File[],
  options: CompressOptions = {},
): Promise<File[]> {
  return Promise.all(files.map((file) => compressImage(file, options)));
}
