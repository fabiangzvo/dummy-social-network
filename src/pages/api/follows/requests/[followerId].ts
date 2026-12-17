import type { NextApiRequest, NextApiResponse } from "next";
import { and, eq } from "drizzle-orm";

import { db } from "../../../../../db";
import { follows, notifications } from "../../../../../db/schema";
import { methodNotAllowed, requireUser } from "@/server/auth";
import {
  createNotificationIfEnabled,
  resolveTargetUser,
} from "@/server/social";

// POST /api/follows/requests/[followerId]  body: { action: "accept" | "reject" }
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "POST") return methodNotAllowed(res, ["POST"]);

  const me = await requireUser(req, res);
  if (!me) return;

  const rawFollowerId = String(req.query.followerId || "").trim();
  const action = req.body?.action;

  if (!rawFollowerId || (action !== "accept" && action !== "reject")) {
    return res
      .status(400)
      .json({ error: "Valid followerId and action ('accept' | 'reject') required" });
  }

  const follower = await resolveTargetUser(rawFollowerId, false);
  if (!follower) {
    return res.status(404).json({ error: "Requester not found" });
  }

  const [pending] = await db
    .select()
    .from(follows)
    .where(
      and(
        eq(follows.followerId, follower.id),
        eq(follows.followingId, me.id),
        eq(follows.status, "pending"),
      ),
    )
    .limit(1);

  if (!pending) {
    return res.status(404).json({ error: "Follow request not found" });
  }

  if (action === "accept") {
    await Promise.all([
      db
        .update(follows)
        .set({ status: "accepted", updatedAt: new Date() })
        .where(
          and(
            eq(follows.followerId, follower.id),
            eq(follows.followingId, me.id),
          ),
        ),
      db
        .update(notifications)
        .set({ type: "new_follower", readAt: new Date() })
        .where(
          and(
            eq(notifications.recipientId, me.id),
            eq(notifications.actorId, follower.id),
            eq(notifications.type, "follow_request"),
          ),
        ),
      createNotificationIfEnabled({
        recipient: follower,
        actorId: me.id,
        type: "follow_accepted",
      }),
    ]);

    return res.status(200).json({ status: "accepted" });
  }

  await Promise.all([
    db
      .delete(follows)
      .where(
        and(
          eq(follows.followerId, follower.id),
          eq(follows.followingId, me.id),
        ),
      ),
    db
      .delete(notifications)
      .where(
        and(
          eq(notifications.recipientId, me.id),
          eq(notifications.actorId, follower.id),
          eq(notifications.type, "follow_request"),
        ),
      ),
  ]);

  return res.status(200).json({ status: "rejected" });
}
