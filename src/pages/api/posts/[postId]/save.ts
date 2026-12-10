import type { NextApiRequest, NextApiResponse } from "next";
import { and, eq } from "drizzle-orm";

import { db } from "../../../../../db";
import { savedPosts } from "../../../../../db/schema";
import { methodNotAllowed, requireUser } from "@/server/auth";

// POST /api/posts/:postId/save   -> save
// DELETE /api/posts/:postId/save -> remove from saved
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST" && req.method !== "DELETE")
    return methodNotAllowed(res, ["POST", "DELETE"]);

  const user = await requireUser(req, res);
  if (!user) return;

  const postId = String(req.query.postId);

  if (req.method === "POST") {
    await db.insert(savedPosts).values({ userId: user.id, postId }).onConflictDoNothing();
    return res.status(200).json({ postId, saved: true });
  }

  await db
    .delete(savedPosts)
    .where(and(eq(savedPosts.userId, user.id), eq(savedPosts.postId, postId)));
  return res.status(200).json({ postId, saved: false });
}
