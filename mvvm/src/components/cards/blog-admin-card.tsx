// src/components/cards/BlogCard.tsx (Client Component)
"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { cn, formatDateToMMDDYYYY } from "@/lib/utils";
import { Card } from "../ui/card";
import Image from "next/image";
import { Blog } from "@/models/blog/blogModel";
import { deleteBlog } from "@/lib/db/queries";
import { Button } from "../ui/button";

export default function BlogCard({
  blog,
  imageUrl,
  className = "",
  childProps = {},
  canEdit = false,
}: {
  blog: Blog;
  imageUrl?: string;
  className?: string;
  childProps?: {};
  canEdit?: boolean;
}) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    const confirmed = window.confirm(
      `Delete "${blog.title}"? This also removes its photos from Immich and can't be undone.`,
    );
    if (!confirmed) return;

    setDeleting(true);
    setError(null);
    try {
      await deleteBlog(blog.id);
      router.refresh();
    } catch (err) {
      console.error("Failed to delete blog post:", err);
      setError("Failed to delete post. Please try again.");
      setDeleting(false);
    }
  };

  console.log("childProps: ", childProps);
  return (
    <Card
      key={blog.id}
      className={cn(
        "text-black sm:transition-transform sm:duration-50 sm:hover:scale-[1.02]",
        className,
      )}
    >
      <div {...childProps} className="h-full flex flex-col">
        <div className="relative mb-4 h-32 w-full overflow-hidden rounded">
          <Image
            src={imageUrl || "/placeholder-img.png"}
            fill
            alt={blog.title}
            className="object-cover"
            sizes="(max-width: 768px) 100vw, 33vw"
          />
        </div>
        <div className="flex flex-col justify-between flex-1 p-2">
          <div>
            <h2 className="text-lg font-bold">{blog.title}</h2>
            <p className="text-sm text-gray-600 pb-2">{blog.description}</p>
          </div>
          {canEdit && (
            <div className="flex flex-col gap-1 pt-2 border-t border-black">
              <div className="flex flex-row justify-between items-center">
                <Button>
                  <Link
                    href={`/admin/blogs/${blog.id}`}
                    className="text-blue-700"
                  >
                    Edit
                  </Link>
                </Button>
                <div>{formatDateToMMDDYYYY(blog.createdAt)}</div>
                <div className="flex gap-3">
                  <Button
                    type="button"
                    onClick={handleDelete}
                    disabled={deleting}
                    className="text-red-600 disabled:opacity-50 hover:cursor-pointer"
                    variant="destructive"
                  >
                    {deleting ? "Deleting..." : "Delete"}
                  </Button>
                </div>
              </div>
              {error && <p className="text-xs text-red-500">{error}</p>}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
