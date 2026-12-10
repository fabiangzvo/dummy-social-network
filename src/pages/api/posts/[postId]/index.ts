import type { NextApiRequest, NextApiResponse } from "next";
import { and, count, eq } from "drizzle-orm";

import { db } from "../../../../../db";
import { comments, postLikes, postShares, savedPosts } from "../../../../../db/schema";
import { getCurrentUser, methodNotAllowed } from "@/server/auth";

// GET /api/posts/:postId
// Counters for a post, plus whether the signed-in user liked/saved it.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") return methodNotAllowed(res, ["GET"]);

  const postId = String(req.query.postId);

  const [[likes], [commentsCount], [shares], user] = await Promise.all([
    db.select({ n: count() }).from(postLikes).where(eq(postLikes.postId, postId)),
    db.select({ n: count() }).from(comments).where(eq(comments.postId, postId)),
    db.select({ n: count() }).from(postShares).where(eq(postShares.postId, postId)),
    getCurrentUser(req),
  ]);

  let likedByMe = false;
  let savedByMe = false;
  if (user) {
    const [[liked], [saved]] = await Promise.all([
      db
        .select({ n: count() })
        .from(postLikes)
        .where(and(eq(postLikes.postId, postId), eq(postLikes.userId, user.id))),
      db
        .select({ n: count() })
        .from(savedPosts)
        .where(and(eq(savedPosts.postId, postId), eq(savedPosts.userId, user.id))),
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
