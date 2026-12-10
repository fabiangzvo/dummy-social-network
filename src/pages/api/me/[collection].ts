import type { NextApiRequest, NextApiResponse } from "next";
import { desc, eq } from "drizzle-orm";

import { db } from "../../../../db";
import { postLikes, postShares, savedPosts } from "../../../../db/schema";
import { methodNotAllowed, parsePagination, requireUser } from "@/server/auth";

// GET /api/me/likes | /api/me/saved | /api/me/shared
// Lists the posts the signed-in user liked, saved or shared, newest first.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") return methodNotAllowed(res, ["GET"]);

  const user = await requireUser(req, res);
  if (!user) return;

  const { page, limit, offset } = parsePagination(req);
  const collection = String(req.query.collection);

  let data;
  if (collection === "likes") {
    data = await db
      .select({ postId: postLikes.postId, createdAt: postLikes.createdAt })
      .from(postLikes)
      .where(eq(postLikes.userId, user.id))
      .orderBy(desc(postLikes.createdAt))
      .limit(limit)
      .offset(offset);
  } else if (collection === "saved") {
    data = await db
      .select({ postId: savedPosts.postId, createdAt: savedPosts.createdAt })
      .from(savedPosts)
      .where(eq(savedPosts.userId, user.id))
      .orderBy(desc(savedPosts.createdAt))
      .limit(limit)
      .offset(offset);
  } else if (collection === "shared") {
    data = await db
      .select({
        id: postShares.id,
        postId: postShares.postId,
        channel: postShares.channel,
        createdAt: postShares.createdAt,
      })
      .from(postShares)
      .where(eq(postShares.userId, user.id))
      .orderBy(desc(postShares.createdAt))
      .limit(limit)
      .offset(offset);
  } else {
    return res.status(404).json({ error: "Not found" });
  }

  return res.status(200).json({ page, limit, data });
}
