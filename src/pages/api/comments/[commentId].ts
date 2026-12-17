import type { NextApiRequest, NextApiResponse } from "next";
import { and, eq } from "drizzle-orm";

import { db } from "../../../../db";
import { comments } from "../../../../db/schema";
import { methodNotAllowed, requireUser } from "@/server/auth";
import { fetchDummyApiPost } from "@/server/social";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// PATCH  /api/comments/:commentId  body: { message } -> edit own comment
// DELETE /api/comments/:commentId?postId=...         -> delete own comment OR comment on own post
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "PATCH" && req.method !== "DELETE") {
    return methodNotAllowed(res, ["PATCH", "DELETE"]);
  }

  const user = await requireUser(req, res);
  if (!user) return;

  const id = String(req.query.commentId || "").trim();
  const postId = String(req.query.postId || "").trim();
  if (!id) return res.status(400).json({ error: "commentId is required" });

  if (req.method === "DELETE") {
    const isUuid = UUID_REGEX.test(id);
    let authorized = false;

    if (postId && user.dummyUserId) {
      const post = await fetchDummyApiPost(postId);
      if (post?.owner?.id === user.dummyUserId) {
        authorized = true;
      }
    }

    if (isUuid) {
      const [row] = await db
        .select()
        .from(comments)
        .where(eq(comments.id, id))
        .limit(1);
      if (row && (authorized || row.userId === user.id)) {
        await db.delete(comments).where(eq(comments.id, id));
        return res.status(200).json({ deleted: true });
      }
      if (!authorized) {
        return res.status(403).json({ error: "Forbidden" });
      }
    }

    const host = process.env.NEXT_PUBLIC_DUMMY_API_HOST;
    const appId = process.env.NEXT_PUBLIC_DUMMY_APP_ID;
    if (host && appId) {
      const baseUrl = host.replace(/\/$/, "");
      if (!authorized && postId && user.dummyUserId) {
        // Check DummyAPI post comments page to confirm ownership of this comment
        try {
          const listRes = await fetch(
            `${baseUrl}/post/${encodeURIComponent(postId)}/comment?limit=50`,
            { headers: { "app-id": appId } },
          );
          if (listRes.ok) {
            const body = (await listRes.json()) as {
              data?: Array<{ id: string; owner?: { id?: string } }>;
            };
            const found = body.data?.find((c) => c.id === id);
            if (found?.owner?.id === user.dummyUserId) {
              authorized = true;
            }
          }
        } catch {
          // ignore
        }
      }

      if (!authorized) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const delRes = await fetch(
        `${baseUrl}/comment/${encodeURIComponent(id)}`,
        {
          method: "DELETE",
          headers: { "app-id": appId },
        },
      );

      if (!delRes.ok && delRes.status !== 404) {
        return res.status(502).json({ error: "Failed to delete comment" });
      }
    }

    return res.status(200).json({ deleted: true });
  }

  // PATCH (local DB comments)
  if (!UUID_REGEX.test(id)) {
    return res.status(400).json({ error: "Cannot edit external comment" });
  }

  const message =
    typeof req.body?.message === "string" ? req.body.message.trim() : "";
  if (!message) return res.status(400).json({ error: "message is required" });

  const [updated] = await db
    .update(comments)
    .set({ message: message.slice(0, 2000), updatedAt: new Date() })
    .where(and(eq(comments.id, id), eq(comments.userId, user.id)))
    .returning();
  if (!updated) return res.status(404).json({ error: "Comment not found" });
  return res.status(200).json(updated);
}
