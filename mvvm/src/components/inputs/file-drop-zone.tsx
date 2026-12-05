"use client";

import React, { useRef, useState, useEffect, ChangeEvent } from "react";
import { compressImages } from "@/lib/image-compression";

interface FileDropZoneProps {
  fileType: string[];
  files: File[];
  setFiles: (files: File[]) => void;
  /** Max number of images allowed in this batch. */
  maxFiles?: number;
  /** Max size per individual file, in MB. */
  maxFileSizeMB?: number;
}

export default function FileDropZone({
  fileType,
  setFiles,
  maxFiles = 30,
  maxFileSizeMB = 50,
}: FileDropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [displayMessage, setDisplayMessage] = useState<React.ReactNode>(null);
  const [previews, setPreviews] = useState<string[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  const maxFileSizeBytes = maxFileSizeMB * 1024 * 1024;

  const validateInput = async (event: ChangeEvent<HTMLInputElement>) => {
    const incoming = Array.from(event.target.files || []);

    // Reset the input so selecting the exact same file(s) again still fires
    // onChange (browsers won't fire change if the FileList is identical).
    event.target.value = "";

    if (incoming.length === 0) return;

    const messages: string[] = [];

    const typeValid = incoming.filter((file) => fileType.includes(file.type));
    if (typeValid.length < incoming.length) {
      messages.push(
        `${incoming.length - typeValid.length} file(s) skipped — unsupported file type.`,
      );
    }

    const sizeValid = typeValid.filter((file) => file.size <= maxFileSizeBytes);
    if (sizeValid.length < typeValid.length) {
      messages.push(
        `${typeValid.length - sizeValid.length} file(s) skipped — over ${maxFileSizeMB}MB.`,
      );
    }

    const availableSlots = Math.max(maxFiles - uploadedFiles.length, 0);
    const withinLimit = sizeValid.slice(0, availableSlots);
    if (sizeValid.length > withinLimit.length) {
      messages.push(
        `Only ${maxFiles} images allowed per post — ${sizeValid.length - withinLimit.length} file(s) not added.`,
      );
    }

    setDisplayMessage(
      messages.length > 0 ? (
        <div className="space-y-1">
          {messages.map((message, i) => (
            <p key={i} className="text-sm text-red-500">
              {message}
            </p>
          ))}
        </div>
      ) : null,
    );

    if (withinLimit.length === 0) return;

    // Downscale/re-encode oversized originals before they ever hit the
    // network. This is the biggest lever on upload time for big batches —
    // shrinking bytes client-side beats trying to move them faster later.
    setIsProcessing(true);
    const compressed = await compressImages(withinLimit);
    setIsProcessing(false);

    compressed.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        setPreviews((prev) => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });

    setUploadedFiles((prev) => [...prev, ...compressed]);
  };

  // Update parent with uploaded files
  useEffect(() => {
    setFiles(uploadedFiles);
  }, [uploadedFiles]);

  // Remove file by index
  const removeFile = (index: number) => {
    setUploadedFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const totalSizeMB = (
    uploadedFiles.reduce((sum, file) => sum + file.size, 0) /
    (1024 * 1024)
  ).toFixed(1);

  return (
    <div className="flex flex-col">
      <div className="relative flex h-32 items-center justify-center rounded-md border-2 border-dashed border-gray-300 bg-gray-100 px-4 text-center text-gray-500 hover:border-gray-400 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-400 dark:hover:border-gray-500">
        <input
          ref={inputRef}
          name="dropzone_files"
          id="dropzone_files"
          type="file"
          multiple
          className="absolute top-0 left-0 h-full w-full cursor-pointer opacity-0"
          onChange={validateInput}
        />
        <p className="pointer-events-none text-sm">
          Drag and drop or click to upload image(s)
          <br />
          <span className="text-xs opacity-75">
            Up to {maxFiles} images, {maxFileSizeMB}MB each
          </span>
        </p>
      </div>

      {isProcessing && (
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
          Optimizing images for upload...
        </p>
      )}

      {displayMessage && <div className="mt-2">{displayMessage}</div>}

      {uploadedFiles.length > 0 && (
        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
          {uploadedFiles.length}/{maxFiles} images selected — {totalSizeMB}MB
          total
        </p>
      )}

      {previews.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-3">
          {previews.map((url, idx) => (
            <div
              key={idx}
              className="relative max-h-1/4 max-w-1/4 overflow-hidden rounded-md border border-gray-300 shadow-sm dark:border-gray-600"
            >
              <img
                src={url}
                alt={`Preview ${idx}`}
                className="h-full w-full object-cover"
              />
              <button
                onClick={() => removeFile(idx)}
                type="button"
                className="bg-opacity-70 hover:bg-opacity-90 absolute top-0 right-0 rounded-bl-md bg-black px-1 text-xs text-white"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
