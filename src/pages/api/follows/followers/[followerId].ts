import type { NextApiRequest, NextApiResponse } from "next";
import { and, eq } from "drizzle-orm";

import { db } from "../../../../../db";
import { follows } from "../../../../../db/schema";
import { methodNotAllowed, requireUser } from "@/server/auth";
import { resolveTargetUser } from "@/server/social";

// DELETE /api/follows/followers/[followerId] -> removes a follower from my own account
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "DELETE") return methodNotAllowed(res, ["DELETE"]);

  const me = await requireUser(req, res);
  if (!me) return;

  const rawFollowerId = String(req.query.followerId || "").trim();
  const follower = await resolveTargetUser(rawFollowerId, false);
  if (!follower) {
    return res.status(404).json({ error: "Follower not found" });
  }

  await db
    .delete(follows)
    .where(
      and(
        eq(follows.followerId, follower.id),
        eq(follows.followingId, me.id),
      ),
    );

  return res.status(200).json({ removed: true });
}
