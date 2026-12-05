import { BlogPostInput } from "../models/blogPostModel.js";
import { db } from "../lib/prisma.js";
import {
  addAssetToAlbum,
  createPublicAlbum,
  deleteImmichAlbum,
  deleteImmichAssets,
} from "./immichService.js";

export async function getAllBlogPosts() {
  return await db.blogPost.findMany({
    orderBy: {
      createdAt: "desc",
    },
    include: {
      blogPostImages: {
        include: {
          image: true, // Include the associated image through the join table
        },
      },
    },
  });
}

export const getFeaturedBlogs = async () => {
  return await db.blogPost.findMany({
    where: {
      featured: "true", // If 'featured' is a string (e.g., "true" instead of boolean)
    },
    orderBy: {
      createdAt: "desc",
    },
    include: {
      // Include related images through the BlogPostImage model
      blogPostImages: {
        include: {
          image: true, // Assuming your BlogPostImage model has a relation to the Image model
        },
      },
    },
  });
};

// Get a single blog post by ID
export const getBlogPostById = async (id: string) => {
  console.log("returning blog fetch...");
  return await db.blogPost.findUnique({
    where: { id },
    include: {
      blogPostImages: true,
    },
  });
};

export async function createBlogPost(input: BlogPostInput) {
  const { title, description, genre, content, featured, images } = input;

  // Create a public Immich album for this blog post
  const { albumId, shareToken } = await createPublicAlbum(title);

  // Add all images to the album
  if (images?.length) {
    await Promise.all(
      images.map((image) => addAssetToAlbum(albumId, image.id)),
    );
  }

  const blogPost = await db.blogPost.create({
    data: {
      title,
      description,
      genre,
      content,
      featured,
      immichAlbumId: albumId,
      immichShareToken: shareToken,
      blogPostImages: {
        create: images?.map((image) => ({
          image: {
            connectOrCreate: {
              where: { id: image.id },
              create: { id: image.id, status: image.status },
            },
          },
        })),
      },
    },
    include: {
      blogPostImages: { include: { image: true } },
    },
  });

  return {
    ...blogPost,
    images: blogPost.blogPostImages.map((bpImage: any) => bpImage.image),
  };
}

// Delete a blog post by ID, along with everything that references it —
// its comments (and their likes/notifications), its image links, any
// images that end up orphaned as a result, and the corresponding Immich
// album/assets. Without this, deleting a post with images or comments
// would fail outright on a foreign key constraint, and even a bare post
// with no children would leave its photos orphaned in Immich forever.
export async function deleteBlogPost(id: string) {
  const blogPost = await db.blogPost.findUnique({
    where: { id },
    include: { blogPostImages: true },
  });

  if (!blogPost) {
    throw new Error("Blog post not found");
  }

  const imageIds = blogPost.blogPostImages.map((bpi) => bpi.imageId);

  // Only delete Immich assets that aren't referenced by any other blog
  // post, in case an image was ever reused/shared across posts.
  const orphanImageIds: string[] = [];
  for (const imageId of imageIds) {
    const otherRefs = await db.blogPostImage.count({
      where: { imageId, blogPostId: { not: id } },
    });
    if (otherRefs === 0) orphanImageIds.push(imageId);
  }

  // Clean up Immich first, best-effort. A failure here shouldn't block
  // deleting the post itself — a stray orphaned asset is recoverable later
  // (e.g. via Immich's duplicate/orphan tools), but a post stuck because
  // Immich hiccuped isn't a good tradeoff.
  if (blogPost.immichAlbumId) {
    try {
      await deleteImmichAlbum(blogPost.immichAlbumId);
    } catch (err) {
      console.error(
        `Failed to delete Immich album ${blogPost.immichAlbumId}:`,
        err,
      );
    }
  }

  if (orphanImageIds.length > 0) {
    try {
      await deleteImmichAssets(orphanImageIds);
    } catch (err) {
      console.error(
        `Failed to delete Immich assets [${orphanImageIds.join(", ")}]:`,
        err,
      );
    }
  }

  // Comments carry postId directly (even replies), so this is a flat
  // lookup rather than needing to walk the reply tree.
  const comments = await db.comment.findMany({
    where: { postId: id },
    select: { id: true },
  });
  const commentIds = comments.map((c) => c.id);

  // Everything below is DB-only, so it can be a single atomic transaction.
  await db.$transaction([
    // Notifications reference comments without cascade, so they have to go
    // first or the comment delete below will hit the same FK problem.
    db.notification.deleteMany({
      where: {
        OR: [
          { commentId: { in: commentIds } },
          { replyId: { in: commentIds } },
        ],
      },
    }),
    // Likes cascade automatically (onDelete: Cascade on Comment), so no
    // separate deleteMany needed for those.
    db.comment.deleteMany({ where: { postId: id } }),
    db.blogPostImage.deleteMany({ where: { blogPostId: id } }),
    db.image.deleteMany({ where: { id: { in: orphanImageIds } } }),
    db.blogPost.delete({ where: { id } }),
  ]);
}
