import type { NextApiRequest, NextApiResponse } from "next";
import { and, eq } from "drizzle-orm";

import { db } from "../../../../../db";
import { follows, notifications } from "../../../../../db/schema";
import { methodNotAllowed, requireUser } from "@/server/auth";
import {
  createNotificationIfEnabled,
  getSocialSummary,
  resolveTargetUser,
} from "@/server/social";

// POST   /api/users/[targetId]/follow -> follow (or request to follow if private)
// DELETE /api/users/[targetId]/follow -> unfollow (or cancel pending request)
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "POST" && req.method !== "DELETE") {
    return methodNotAllowed(res, ["POST", "DELETE"]);
  }

  const me = await requireUser(req, res);
  if (!me) return;

  const targetId = String(req.query.targetId || "").trim();
  if (!targetId || targetId === "me") {
    return res.status(400).json({ error: "Invalid target user" });
  }

  const target = await resolveTargetUser(targetId, req.method === "POST");
  if (!target) {
    if (req.method === "DELETE") {
      return res.status(200).json({ followStatus: "none" });
    }
    return res.status(404).json({ error: "User not found" });
  }

  if (target.id === me.id) {
    return res.status(400).json({ error: "Cannot follow yourself" });
  }

  if (req.method === "POST") {
    const [existing] = await db
      .select()
      .from(follows)
      .where(
        and(
          eq(follows.followerId, me.id),
          eq(follows.followingId, target.id),
        ),
      )
      .limit(1);

    if (!existing) {
      const nextStatus = target.isPrivate ? "pending" : "accepted";
      await db.insert(follows).values({
        followerId: me.id,
        followingId: target.id,
        status: nextStatus,
      });

      await createNotificationIfEnabled({
        recipient: target,
        actorId: me.id,
        type: target.isPrivate ? "follow_request" : "new_follower",
      });
    }
  } else {
    await Promise.all([
      db
        .delete(follows)
        .where(
          and(
            eq(follows.followerId, me.id),
            eq(follows.followingId, target.id),
          ),
        ),
      db
        .delete(notifications)
        .where(
          and(
            eq(notifications.recipientId, target.id),
            eq(notifications.actorId, me.id),
            eq(notifications.type, "follow_request"),
          ),
        ),
    ]);
  }

  const summary = await getSocialSummary(target, me);
  return res.status(200).json(summary);
}
