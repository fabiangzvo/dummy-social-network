import type { NextApiRequest, NextApiResponse } from "next";
import { and, eq } from "drizzle-orm";

import { db } from "../../../../db";
import { comments } from "../../../../db/schema";
import { methodNotAllowed, requireUser } from "@/server/auth";

// PATCH  /api/comments/:commentId  body: { message } -> edit own comment
// DELETE /api/comments/:commentId                   -> delete own comment
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "PATCH" && req.method !== "DELETE")
    return methodNotAllowed(res, ["PATCH", "DELETE"]);

  const user = await requireUser(req, res);
  if (!user) return;

  const id = String(req.query.commentId);
  const ownComment = and(eq(comments.id, id), eq(comments.userId, user.id));

  if (req.method === "DELETE") {
    const deleted = await db.delete(comments).where(ownComment).returning({ id: comments.id });
    if (!deleted.length) return res.status(404).json({ error: "Comment not found" });
    return res.status(204).end();
  }

  const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
  if (!message) return res.status(400).json({ error: "message is required" });

  const [updated] = await db
    .update(comments)
    .set({ message: message.slice(0, 2000), updatedAt: new Date() })
    .where(ownComment)
    .returning();
  if (!updated) return res.status(404).json({ error: "Comment not found" });
  return res.status(200).json(updated);
}
