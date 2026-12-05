// src/controllers/immichController.ts
import {
  downloadImmichImage,
  downloadImmichImageThumbnail,
  PostNewImmichImage,
} from "../services/immichService.js";
import express from "express"; // Ensure Request, Response are imported
import fs from "fs"; // Use fs/promises for async/await file operations
// You might need to declare the Multer types globally or import them if not already done
// For simplicity, let's redefine CustomRequest or ensure it's imported from a shared type file
interface CustomRequest extends express.Request {
  file?: Express.Multer.File;
}

// Max number of images uploaded to Immich at the same time. Uploading
// everything in one big Promise.all() was overwhelming the backend/Immich
// on larger batches, so we process a bounded number concurrently instead.
// Client-side compression (see image-compression.ts on the frontend) keeps
// individual payloads small enough that we can afford more parallelism here
// than we could with full-resolution originals.
const UPLOAD_CONCURRENCY = 6;

interface UploadError {
  filename: string;
  message: string;
}

export async function postNewImage(req: CustomRequest, res: express.Response) {
  const uploadedFiles = req.files as Express.Multer.File[] | undefined;

  try {
    console.log("Creating new image.");

    if (!uploadedFiles || !Array.isArray(uploadedFiles)) {
      console.error("No file found on req.file");
      res.status(400).json({ message: "No file provided for upload." });
      return;
    }

    // Preserve input order in the results array even though files complete
    // out of order under concurrency.
    const images: any[] = new Array(uploadedFiles.length).fill(null);
    const errors: UploadError[] = [];

    let cursor = 0;
    const worker = async () => {
      while (cursor < uploadedFiles.length) {
        const index = cursor++;
        const file = uploadedFiles[index];
        const filePathOnServer = file.path;

        try {
          const binaryData = fs.createReadStream(filePathOnServer);
          const result = await PostNewImmichImage(binaryData, file);
          images[index] = result;
        } catch (err) {
          console.error(`Failed to upload ${file.originalname}:`, err);
          errors.push({
            filename: file.originalname,
            message: err instanceof Error ? err.message : "Upload failed",
          });
        } finally {
          // Clean up this file's temp copy as soon as we're done with it,
          // whether it succeeded or failed, instead of waiting for the batch.
          if (fs.existsSync(filePathOnServer)) {
            fs.unlinkSync(filePathOnServer);
          }
        }
      }
    };

    const workerCount = Math.min(UPLOAD_CONCURRENCY, uploadedFiles.length);
    await Promise.all(Array.from({ length: workerCount }, () => worker()));

    const successfulImages = images.filter(Boolean);

    // 207 (Multi-Status) when some files failed but others made it through,
    // so the frontend can tell partial success apart from total failure.
    res.status(errors.length > 0 ? 207 : 200).json({
      images: successfulImages,
      errors,
    });
  } catch (error) {
    // Clean up any remaining temp files if something went wrong outside the
    // per-file try/catch above.
    if (uploadedFiles && Array.isArray(uploadedFiles)) {
      uploadedFiles.forEach((file: any) => {
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      });
    }

    console.error("Error in immichController:", error);
    res.status(500).json({ message: "Internal server error" });
  }
}

export async function getImmichImage(
  req: express.Request,
  res: express.Response,
) {
  const immichId = req.query.id as string;
  console.log(`downloading immich image id:${immichId} at controller...`);
  try {
    const result = await downloadImmichImage(immichId);
    console.log("immich image: ", result);
    if (result) {
      // If the result is the binary data, send it as a response
      res.setHeader("Content-Type", "application/octet-stream");
      res.send(result); // Send the binary data
    } else {
      // If no data is found, send an error response
      res.status(404).json({ error: "Image not found" });
    }
  } catch (error) {
    console.error("Error in getImmichImage:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function getImmichThumbnail(
  req: express.Request,
  res: express.Response,
) {
  const immichId = req.query.id as string;

  try {
    console.log(`downloading immich thumbnail with id: ${immichId}`);
    const result = await downloadImmichImageThumbnail(immichId);
    console.log("thumbnail: ", result);

    if (result) {
      // If the result is the binary data, send it as a response
      res.setHeader("Content-Type", "application/octet-stream");
      res.send(result); // Send the binary data
    } else {
      // If no data is found, send an error response
      res.status(404).json({ error: "Image not found" });
    }
  } catch (error) {
    console.error("Error in getImmichImage:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}
