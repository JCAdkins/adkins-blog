"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import axios from "axios";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ProgressIndicator } from "../ui/progress-indicator";
import FileDropZone from "../inputs/file-drop-zone";
import { BlogGenre } from "@/models/blog/blogGenreModel";
import { uploadImages } from "@/lib/services/immich-service";
import { createBlog } from "@/lib/db/queries";

const genreOptions = [
  "educational",
  "excursion",
  "review",
  "comparison",
  "tutorial",
  "news",
] as const;

/** Formats a seconds count as "2m 14s" / "38s", or null if not yet known. */
function formatTimeRemaining(seconds: number | null): string | null {
  if (seconds === null || !isFinite(seconds) || seconds < 0) return null;
  if (seconds < 1) return "less than a second";
  if (seconds < 60) return `${Math.ceil(seconds)}s`;
  const minutes = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `${minutes}m ${secs}s`;
}

export default function CreatePostForm() {
  const router = useRouter();
  const { data: session } = useSession();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [secondsRemaining, setSecondsRemaining] = useState<number | null>(
    null,
  );
  const [finishingUp, setFinishingUp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formState, setFormState] = useState({
    title: "",
    description: "",
    content: "",
    genre: "" as BlogGenre | "",
    featured: false,
    images: [] as File[],
  });

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    const target = e.target;
    const { name, type, value } = target;
    const checked = (target as HTMLInputElement).checked;
    setFormState((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setUploadProgress(formState.images.length > 0 ? 0 : null);
    setSecondsRemaining(null);
    setFinishingUp(false);

    try {
      const token = (session as any)?.token;
      if (!token) throw new Error("Unauthorized");

      // 1. Upload images first (bounded concurrency happens server-side;
      // this tracks the browser->backend transfer specifically — once it
      // hits 100%, the backend is still forwarding to Immich, which we
      // can't measure progress on from here, so we switch to a simple
      // "finishing up" state instead of a stalled progress bar.
      const { images: imageUrls, errors: uploadErrors } = await uploadImages(
        formState.images,
        ({ percent, secondsRemaining }) => {
          setUploadProgress(percent);
          setSecondsRemaining(secondsRemaining);
          if (percent >= 100) setFinishingUp(true);
        },
      );

      if (formState.images.length > 0 && imageUrls.length === 0) {
        // Every image in the batch failed — don't create a post with no
        // photos when the user clearly meant to include some.
        setError(
          `All ${formState.images.length} image(s) failed to upload. Please try again.`,
        );
        setSubmitting(false);
        setUploadProgress(null);
        setSecondsRemaining(null);
        setFinishingUp(false);
        return;
      }

      // 2. Create the blog post with whatever images made it through
      await createBlog({
        title: formState.title,
        description: formState.description,
        genre: formState.genre,
        content: formState.content,
        featured: String(formState.featured),
        images: imageUrls,
      });

      if (uploadErrors.length > 0) {
        // Post was created, but let the user know some images didn't make it.
        console.warn("Some images failed to upload:", uploadErrors);
      }

      router.push("/admin");
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || "Failed to create blog post");
      } else {
        setError("Something went wrong");
      }
    } finally {
      setSubmitting(false);
      setUploadProgress(null);
      setSecondsRemaining(null);
      setFinishingUp(false);
    }
  };

  const steps = [
    <div key={1}>
      <label className="text-sm font-medium">Title</label>
      <Input
        name="title"
        value={formState.title}
        onChange={handleChange}
        placeholder="Enter title"
      />
    </div>,
    <div key={2}>
      <label className="text-sm font-medium">Description</label>
      <textarea
        name="description"
        value={formState.description}
        onChange={handleChange}
        className="border-input bg-background min-h-30 w-full rounded-md border p-2 text-sm"
        placeholder="Enter description"
      />
    </div>,
    <div key={3}>
      <label className="text-sm font-medium">Genre</label>
      <select
        name="genre"
        value={formState.genre}
        onChange={handleChange}
        className="border-input bg-background w-full rounded-md border p-2 text-sm"
      >
        <option value="">Select a genre</option>
        {genreOptions.map((genre) => (
          <option key={genre} value={genre}>
            {genre.charAt(0).toUpperCase() + genre.slice(1)}
          </option>
        ))}
      </select>
    </div>,
    <div key={4}>
      <label className="text-sm font-medium">Content</label>
      <textarea
        name="content"
        value={formState.content}
        onChange={handleChange}
        className="border-input bg-background min-h-50 w-full rounded-md border p-2 text-sm"
        placeholder="Write your content..."
      />
    </div>,
    <div key={5}>
      <label className="flex items-center gap-2 text-sm font-medium">
        <Input
          type="checkbox"
          name="featured"
          checked={formState.featured}
          onChange={handleChange}
        />
        Featured Post
      </label>
    </div>,
    <FileDropZone
      key={6}
      fileType={[
        "image/svg+xml",
        "image/jpg",
        "image/jpeg",
        "image/png",
        "image/gif",
        "image/webp",
      ]}
      files={formState.images}
      setFiles={(files: File[]) =>
        setFormState((prev) => ({ ...prev, images: files }))
      }
    />,
  ];

  return (
    <div className="space-y-6">
      {error && <p className="text-sm text-red-500">{error}</p>}
      {uploadProgress !== null && (
        <div className="space-y-1">
          <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
            <div
              className="h-full bg-blue-500 transition-all"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {finishingUp
              ? "Finishing up on the server..."
              : (() => {
                  const label = formatTimeRemaining(secondsRemaining);
                  return `Uploading images... ${uploadProgress}%${
                    label ? ` \u2014 about ${label} remaining` : ""
                  }`;
                })()}
          </p>
        </div>
      )}
      <form
        onSubmit={async (e) => {
          if (step === steps.length - 1) {
            await handleSubmit(e);
          } else {
            e.preventDefault();
            setStep((s) => s + 1);
          }
        }}
      >
        <div className="space-y-2">{steps[step]}</div>
        <div className="mt-4 flex justify-between">
          {step > 0 ? (
            <Button type="button" onClick={() => setStep((s) => s - 1)}>
              Previous
            </Button>
          ) : (
            <div className="invisible">Previous</div>
          )}
          <ProgressIndicator steps={steps.length} currentStep={step} />
          <Button type="submit" disabled={submitting}>
            {step === steps.length - 1
              ? submitting
                ? "Submitting..."
                : "Submit"
              : "Next"}
          </Button>
        </div>
      </form>
    </div>
  );
}
