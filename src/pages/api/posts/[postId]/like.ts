import type { NextApiRequest, NextApiResponse } from "next";
import { and, eq } from "drizzle-orm";

import { db } from "../../../../../db";
import { notifications, postLikes } from "../../../../../db/schema";
import { methodNotAllowed, requireUser } from "@/server/auth";
import { createNotificationIfEnabled, resolveTargetUser } from "@/server/social";
import { Post } from "@/types/Post";

async function updateDummyApiPostLikes(
  postId: string,
  delta: number
): Promise<{ likes?: number; post?: Post }> {
  if (delta === 0) return {};

  const host = process.env.NEXT_PUBLIC_DUMMY_API_HOST;
  const appId = process.env.NEXT_PUBLIC_DUMMY_APP_ID;
  if (!host || !appId) return {};

  const baseUrl = host.replace(/\/$/, "");
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json",
    "app-id": appId,
  };

  try {
    const getRes = await fetch(`${baseUrl}/post/${postId}`, { headers });
    if (!getRes.ok) return {};

    const current = (await getRes.json()) as Post;
    const nextLikes = Math.max(0, Number(current?.likes || 0) + delta);

    const putRes = await fetch(`${baseUrl}/post/${postId}`, {
      method: "PUT",
      headers,
      body: JSON.stringify({ likes: nextLikes }),
    });

    if (!putRes.ok) {
      console.error("dummy-api PUT /post/:id error:", putRes.status, await putRes.text());
      return { post: current };
    }

    const updated = (await putRes.json()) as Post;
    return {
      likes: typeof updated?.likes === "number" ? updated.likes : nextLikes,
      post: updated?.id ? updated : current,
    };
  } catch (err) {
    console.error("dummy-api PUT /post/:id failed:", err);
    return {};
  }
}

// POST /api/posts/:postId/like   -> like
// DELETE /api/posts/:postId/like -> remove like
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST" && req.method !== "DELETE")
    return methodNotAllowed(res, ["POST", "DELETE"]);

  const user = await requireUser(req, res);
  if (!user) return;

  const postId = String(req.query.postId);

  if (req.method === "POST") {
    const inserted = await db
      .insert(postLikes)
      .values({ userId: user.id, postId })
      .onConflictDoNothing()
      .returning({ postId: postLikes.postId });

    const { likes, post } = await updateDummyApiPostLikes(
      postId,
      inserted.length > 0 ? 1 : 0
    );

    if (inserted.length > 0 && post?.owner?.id) {
      const ownerUser = await resolveTargetUser(post.owner.id, false);
      if (ownerUser) {
        await createNotificationIfEnabled({
          recipient: ownerUser,
          actorId: user.id,
          type: "post_like",
          postId,
          postImage: post.image || null,
        });
      }
    }

    return res.status(200).json({
      postId,
      liked: true,
      ...(typeof likes === "number" ? { likes } : {}),
    });
  }

  const deleted = await db
    .delete(postLikes)
    .where(and(eq(postLikes.userId, user.id), eq(postLikes.postId, postId)))
    .returning({ postId: postLikes.postId });

  if (deleted.length > 0) {
    await db
      .delete(notifications)
      .where(
        and(
          eq(notifications.actorId, user.id),
          eq(notifications.postId, postId),
          eq(notifications.type, "post_like"),
        ),
      );
  }

  const { likes } = await updateDummyApiPostLikes(
    postId,
    deleted.length > 0 ? -1 : 0
  );

  return res.status(200).json({
    postId,
    liked: false,
    ...(typeof likes === "number" ? { likes } : {}),
  });
}
