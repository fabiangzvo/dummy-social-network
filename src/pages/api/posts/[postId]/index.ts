import type { NextApiRequest, NextApiResponse } from "next";
import { and, count, eq } from "drizzle-orm";

import { db } from "../../../../../db";
import {
  comments,
  notifications,
  postLikes,
  postMetadata,
  postShares,
  savedPosts,
} from "../../../../../db/schema";
import { getCurrentUser, methodNotAllowed, requireUser } from "@/server/auth";
import { fetchDummyApiPost } from "@/server/social";
import { Post } from "@/types/Post";

// GET    /api/posts/:postId -> counters + likedByMe / savedByMe
// PUT    /api/posts/:postId -> edit own post text & tags in DummyAPI
// DELETE /api/posts/:postId -> delete own post in DummyAPI + clean up DB rows
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  const postId = String(req.query.postId || "").trim();
  if (!postId) return res.status(400).json({ error: "postId is required" });

  if (req.method === "GET") {
    const [[likes], [commentsCount], [shares], user] = await Promise.all([
      db
        .select({ n: count() })
        .from(postLikes)
        .where(eq(postLikes.postId, postId)),
      db
        .select({ n: count() })
        .from(comments)
        .where(eq(comments.postId, postId)),
      db
        .select({ n: count() })
        .from(postShares)
        .where(eq(postShares.postId, postId)),
      getCurrentUser(req),
    ]);

    let likedByMe = false;
    let savedByMe = false;
    if (user) {
      const [[liked], [saved]] = await Promise.all([
        db
          .select({ n: count() })
          .from(postLikes)
          .where(
            and(eq(postLikes.postId, postId), eq(postLikes.userId, user.id)),
          ),
        db
          .select({ n: count() })
          .from(savedPosts)
          .where(
            and(eq(savedPosts.postId, postId), eq(savedPosts.userId, user.id)),
          ),
      ]);
      likedByMe = liked.n > 0;
      savedByMe = saved.n > 0;
    }

    return res.status(200).json({
      postId,
      likes: likes.n,
      comments: commentsCount.n,
      shares: shares.n,
      likedByMe,
      savedByMe,
    });
  }

  if (req.method !== "PUT" && req.method !== "DELETE") {
    return methodNotAllowed(res, ["GET", "PUT", "DELETE"]);
  }

  const user = await requireUser(req, res);
  if (!user) return;

  const host = process.env.NEXT_PUBLIC_DUMMY_API_HOST;
  const appId = process.env.NEXT_PUBLIC_DUMMY_APP_ID;
  if (!host || !appId) {
    return res.status(500).json({ error: "dummy-api is not configured" });
  }

  const existing = await fetchDummyApiPost(postId);
  if (!existing) {
    return res.status(404).json({ error: "Post not found" });
  }

  if (!user.dummyUserId || existing.owner?.id !== user.dummyUserId) {
    return res.status(403).json({ error: "Forbidden: not post owner" });
  }

  const baseUrl = host.replace(/\/$/, "");

  if (req.method === "PUT") {
    const rawText =
      typeof req.body?.text === "string" ? req.body.text.trim() : "";
    if (rawText.length < 6 || rawText.length > 50) {
      return res
        .status(400)
        .json({ error: "text must be between 6 and 50 characters" });
    }

    const tags = Array.isArray(req.body?.tags)
      ? req.body.tags
          .map((t: unknown) =>
            String(t || "")
              .replace(/^#/, "")
              .trim()
              .toLowerCase(),
          )
          .filter(Boolean)
          .slice(0, 12)
      : existing.tags || [];

    const putRes = await fetch(
      `${baseUrl}/post/${encodeURIComponent(postId)}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "app-id": appId,
        },
        body: JSON.stringify({ text: rawText, tags }),
      },
    );

    if (!putRes.ok) {
      return res.status(502).json({ error: "Failed to update post" });
    }

    const updated = (await putRes.json()) as Post;
    return res.status(200).json(updated);
  }

  // DELETE
  const delRes = await fetch(`${baseUrl}/post/${encodeURIComponent(postId)}`, {
    method: "DELETE",
    headers: { "app-id": appId },
  });

  if (!delRes.ok && delRes.status !== 404) {
    return res.status(502).json({ error: "Failed to delete post" });
  }

  await Promise.all([
    db.delete(postLikes).where(eq(postLikes.postId, postId)),
    db.delete(savedPosts).where(eq(savedPosts.postId, postId)),
    db.delete(comments).where(eq(comments.postId, postId)),
    db.delete(postShares).where(eq(postShares.postId, postId)),
    db.delete(notifications).where(eq(notifications.postId, postId)),
    db.delete(postMetadata).where(eq(postMetadata.postId, postId)),
  ]);

  return res.status(200).json({ deleted: true, image: existing.image });
}
