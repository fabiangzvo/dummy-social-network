import type { NextApiRequest, NextApiResponse } from "next";
import { count, desc, eq } from "drizzle-orm";

import { db } from "../../../../../db";
import { comments, users } from "../../../../../db/schema";
import { methodNotAllowed, parsePagination, requireUser } from "@/server/auth";
import {
  createNotificationIfEnabled,
  fetchDummyApiPost,
  resolveTargetUser,
} from "@/server/social";

async function createDummyApiComment(
  postId: string,
  ownerId: string,
  message: string,
): Promise<string | null> {
  const host = process.env.NEXT_PUBLIC_DUMMY_API_HOST;
  const appId = process.env.NEXT_PUBLIC_DUMMY_APP_ID;
  if (!host || !appId || !ownerId) return null;

  try {
    const res = await fetch(`${host.replace(/\/$/, "")}/comment/create`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "app-id": appId,
      },
      body: JSON.stringify({
        message,
        owner: ownerId,
        post: postId,
      }),
    });

    if (!res.ok) {
      console.error(
        "dummy-api /comment/create error:",
        res.status,
        await res.text(),
      );
      return null;
    }

    const created = (await res.json()) as { id?: string };
    return created?.id || null;
  } catch (err) {
    console.error("dummy-api /comment/create failed:", err);
    return null;
  }
}

// GET  /api/posts/:postId/comments?page=0&limit=20 -> comments with their author
// POST /api/posts/:postId/comments  body: { message } -> new comment
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  const postId = String(req.query.postId);

  if (req.method === "GET") {
    const { page, limit, offset } = parsePagination(req);
    const [rows, [{ total }]] = await Promise.all([
      db
        .select({
          id: comments.id,
          message: comments.message,
          post: comments.postId,
          publishDate: comments.createdAt,
          owner: {
            id: users.id,
            firstName: users.firstName,
            lastName: users.lastName,
            displayName: users.displayName,
            picture: users.picture,
          },
        })
        .from(comments)
        .innerJoin(users, eq(comments.userId, users.id))
        .where(eq(comments.postId, postId))
        .orderBy(desc(comments.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ total: count() })
        .from(comments)
        .where(eq(comments.postId, postId)),
    ]);
    return res.status(200).json({ total, page, limit, data: rows });
  }

  if (req.method === "POST") {
    const user = await requireUser(req, res);
    if (!user) return;

    const message =
      typeof req.body?.message === "string" ? req.body.message.trim() : "";
    if (!message) return res.status(400).json({ error: "message is required" });
    if (message.length > 2000)
      return res.status(400).json({ error: "message is too long" });

    const [dummyCommentId, post] = await Promise.all([
      user.dummyUserId
        ? createDummyApiComment(postId, user.dummyUserId, message)
        : Promise.resolve(null),
      fetchDummyApiPost(postId),
    ]);

    const [comment] = await db
      .insert(comments)
      .values({ userId: user.id, postId, message })
      .returning();

    if (post?.owner?.id) {
      const ownerUser = await resolveTargetUser(post.owner.id, false);
      if (ownerUser) {
        await createNotificationIfEnabled({
          recipient: ownerUser,
          actorId: user.id,
          type: "post_comment",
          postId,
          postImage: post.image || null,
          commentText: message.slice(0, 120),
        });
      }
    }

    return res.status(201).json({
      id: dummyCommentId || comment.id,
      message: comment.message,
      post: comment.postId,
      publishDate: comment.createdAt,
      owner: {
        id: user.dummyUserId || user.id,
        title: "",
        firstName: user.firstName || user.displayName || "Usuario",
        lastName: user.lastName || "",
        picture: user.picture || "",
      },
    });
  }

  return methodNotAllowed(res, ["GET", "POST"]);
}
