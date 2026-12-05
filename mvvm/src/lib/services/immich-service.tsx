import axios, { AxiosError } from "axios";

export interface UploadError {
  filename: string;
  message: string;
}

export interface UploadImagesResult {
  images: any[];
  errors: UploadError[];
}

export interface UploadProgress {
  percent: number;
  /** Estimated seconds remaining for the browser->backend transfer, or null if not yet known. */
  secondsRemaining: number | null;
}

export async function uploadImages(
  files: File[],
  onProgress?: (progress: UploadProgress) => void,
): Promise<UploadImagesResult> {
  if (!files.length) return { images: [], errors: [] };

  const tokenRes = await axios.get("/api/auth/token");
  const { token } = tokenRes.data;

  const formData = new FormData();
  files.forEach((file) => formData.append("images", file));

  try {
    const res = await axios.post(
      `${process.env.NEXT_PUBLIC_BASE_URL}/immich/upload`,
      formData,
      {
        headers: { Authorization: `Bearer ${token}` },
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
        onUploadProgress: (event) => {
          if (onProgress && event.total) {
            const percent = Math.round((event.loaded / event.total) * 100);
            // axios computes a rolling transfer rate for us (event.rate,
            // bytes/sec) and derives `estimated` (seconds remaining) from it.
            // It's noisy for the first second or two, then settles down.
            const secondsRemaining =
              typeof event.estimated === "number" && isFinite(event.estimated)
                ? event.estimated
                : null;
            onProgress({ percent, secondsRemaining });
          }
        },
      },
    );
    // Backend now returns { images, errors } instead of a bare array, so
    // partial failures in a batch don't take down the whole upload.
    return res.data as UploadImagesResult;
  } catch (error) {
    console.error("Error uploading images:", error);
    return {
      images: [],
      errors: files.map((file) => ({
        filename: file.name,
        message: "Upload failed",
      })),
    };
  }
}

type AssetType = "original" | "thumbnail";

interface GetImmichAssetParams {
  type: AssetType;
  id: number | string | undefined;
}

/**
 * Fetches and returns a base64 image data URL from Immich.
 * Returns `undefined` on failure instead of throwing.
 */
export async function getImmichAsset({
  type,
  id,
}: GetImmichAssetParams): Promise<string | undefined> {
  if (!id) {
    console.warn("No ID provided for Immich asset fetch.");
    return undefined;
  }
  const route = type === "original" ? "images" : "thumbnail";
  const url = `${process.env.NEXT_PUBLIC_BASE_URL}/immich/${route}`;

  try {
    const response = await axios.get(url, {
      responseType: "arraybuffer",
      headers: {
        Accept: "application/octet-stream",
      },
      params: { id },
    });

    const contentType = response.headers["content-type"] || "image/png";
    const base64Image = Buffer.from(response.data, "binary").toString("base64");
    return `data:${contentType};base64,${base64Image}`;
  } catch (err) {
    const error = err as AxiosError;

    console.error(`❌ Failed to fetch ${type} asset (ID: ${id}) from ${url}`);
    if (error.response) {
      console.error(
        `  Status: ${error.response.status} \n Data:`,
        error.response.data,
      );
    } else {
      console.error("  General error:", error.message);
    }

    // Always return undefined to prevent crashes
    return undefined;
  }
}
