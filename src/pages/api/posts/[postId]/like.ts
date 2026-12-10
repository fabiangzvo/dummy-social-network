import type { NextApiRequest, NextApiResponse } from "next";
import { and, eq } from "drizzle-orm";

import { db } from "../../../../../db";
import { postLikes } from "../../../../../db/schema";
import { methodNotAllowed, requireUser } from "@/server/auth";

// POST /api/posts/:postId/like   -> like
// DELETE /api/posts/:postId/like -> remove like
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST" && req.method !== "DELETE")
    return methodNotAllowed(res, ["POST", "DELETE"]);

  const user = await requireUser(req, res);
  if (!user) return;

  const postId = String(req.query.postId);

  if (req.method === "POST") {
    await db.insert(postLikes).values({ userId: user.id, postId }).onConflictDoNothing();
    return res.status(200).json({ postId, liked: true });
  }

  await db
    .delete(postLikes)
    .where(and(eq(postLikes.userId, user.id), eq(postLikes.postId, postId)));
  return res.status(200).json({ postId, liked: false });
}
