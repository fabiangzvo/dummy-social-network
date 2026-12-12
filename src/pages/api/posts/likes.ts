import type { NextApiRequest, NextApiResponse } from "next";
import { and, count, eq, inArray } from "drizzle-orm";

import { db } from "../../../../db";
import { postLikes, savedPosts } from "../../../../db/schema";
import { getCurrentUser, methodNotAllowed } from "@/server/auth";

// GET /api/posts/likes?ids=id1,id2,...
// Batch-fetches DB like counts and whether the current user liked/saved each post.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") return methodNotAllowed(res, ["GET"]);

  const rawIds = String(req.query.ids || "");
  const ids = Array.from(
    new Set(
      rawIds
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
    )
  ).slice(0, 100);

  if (ids.length === 0) {
    return res.status(200).json({ counts: {}, likedIds: [], savedIds: [] });
  }

  const [rows, user] = await Promise.all([
    db
      .select({ postId: postLikes.postId, n: count() })
      .from(postLikes)
      .where(inArray(postLikes.postId, ids))
      .groupBy(postLikes.postId),
    getCurrentUser(req),
  ]);

  const counts: Record<string, number> = {};
  for (const row of rows) {
    counts[row.postId] = row.n;
  }

  let likedIds: string[] = [];
  let savedIds: string[] = [];
  if (user) {
    const [likedRows, savedRows] = await Promise.all([
      db
        .select({ postId: postLikes.postId })
        .from(postLikes)
        .where(and(eq(postLikes.userId, user.id), inArray(postLikes.postId, ids))),
      db
        .select({ postId: savedPosts.postId })
        .from(savedPosts)
        .where(and(eq(savedPosts.userId, user.id), inArray(savedPosts.postId, ids))),
    ]);
    likedIds = likedRows.map((r) => r.postId);
    savedIds = savedRows.map((r) => r.postId);
  }

  return res.status(200).json({ counts, likedIds, savedIds });
}
