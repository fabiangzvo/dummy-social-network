import type { NextApiRequest, NextApiResponse } from "next";
import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../../db";
import { follows, postLikes, savedPosts, users } from "../../../../db/schema";
import { methodNotAllowed, requireUser } from "@/server/auth";
import { Post } from "@/types/Post";

interface DummyPaginatedPosts {
  data?: Post[];
}

async function fetchUserPostsFromDummyApi(dummyUserId: string): Promise<Post[]> {
  const host = process.env.NEXT_PUBLIC_DUMMY_API_HOST;
  const appId = process.env.NEXT_PUBLIC_DUMMY_APP_ID;
  if (!host || !appId) return [];

  try {
    const res = await fetch(
      `${host.replace(/\/$/, "")}/user/${encodeURIComponent(dummyUserId)}/post?limit=25`,
      {
        headers: { "app-id": appId },
      },
    );
    if (!res.ok) return [];
    const body = (await res.json()) as DummyPaginatedPosts;
    return Array.isArray(body?.data) ? body.data : [];
  } catch {
    return [];
  }
}

// GET /api/feed/following?page=0&limit=20
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "GET") return methodNotAllowed(res, ["GET"]);

  const me = await requireUser(req, res);
  if (!me) return;

  const page = Math.max(0, Number(req.query.page) || 0);
  const limit = Math.min(40, Math.max(1, Number(req.query.limit) || 20));

  const followedRows = await db
    .select({
      id: users.id,
      dummyUserId: users.dummyUserId,
    })
    .from(follows)
    .innerJoin(users, eq(follows.followingId, users.id))
    .where(and(eq(follows.followerId, me.id), eq(follows.status, "accepted")));

  const followingCount = followedRows.length;
  const dummyIds = Array.from(
    new Set(
      [me.dummyUserId, ...followedRows.map((r) => r.dummyUserId)].filter(
        (id): id is string => Boolean(id),
      ),
    ),
  );

  if (dummyIds.length === 0) {
    return res.status(200).json({
      data: [],
      total: 0,
      page,
      followingCount,
    });
  }

  const results = await Promise.all(dummyIds.map(fetchUserPostsFromDummyApi));
  const byId = new Map<string, Post>();
  for (const list of results) {
    for (const post of list) {
      if (post?.id && !byId.has(post.id)) {
        byId.set(post.id, post);
      }
    }
  }

  const allPosts = Array.from(byId.values()).sort((a, b) => {
    const ta = new Date(a.publishDate).getTime() || 0;
    const tb = new Date(b.publishDate).getTime() || 0;
    return tb - ta;
  });

  const total = allPosts.length;
  const slice = allPosts.slice(page * limit, (page + 1) * limit);

  if (slice.length === 0) {
    return res.status(200).json({
      data: [],
      total,
      page,
      followingCount,
    });
  }

  const sliceIds = slice.map((p) => p.id);
  const [likedRows, savedRows] = await Promise.all([
    db
      .select({ postId: postLikes.postId })
      .from(postLikes)
      .where(
        and(eq(postLikes.userId, me.id), inArray(postLikes.postId, sliceIds)),
      ),
    db
      .select({ postId: savedPosts.postId })
      .from(savedPosts)
      .where(
        and(eq(savedPosts.userId, me.id), inArray(savedPosts.postId, sliceIds)),
      ),
  ]);

  const likedSet = new Set(likedRows.map((r) => r.postId));
  const savedSet = new Set(savedRows.map((r) => r.postId));

  const enriched = slice.map((post) => ({
    ...post,
    likedByMe: likedSet.has(post.id),
    savedByMe: savedSet.has(post.id),
  }));

  return res.status(200).json({
    data: enriched,
    total,
    page,
    followingCount,
  });
}
