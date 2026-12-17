import type { NextApiRequest, NextApiResponse } from "next";
import { and, eq } from "drizzle-orm";

import { db } from "../../../../db";
import { follows, notifications, users } from "../../../../db/schema";
import { methodNotAllowed, requireUser } from "@/server/auth";

// GET  /api/me  -> signs the user in (creates the row on first visit) and returns it
// PATCH /api/me -> updates editable profile fields (bio, displayName, isPrivate)
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET" && req.method !== "PATCH")
    return methodNotAllowed(res, ["GET", "PATCH"]);

  const user = await requireUser(req, res);
  if (!user) return;

  if (req.method === "GET") return res.status(200).json(user);

  const {
    bio,
    displayName,
    firstName,
    lastName,
    isPrivate,
    notifyLikes,
    notifyComments,
    notifyFollows,
    notifyFollowRequests,
  } = req.body ?? {};
  const switchingToPublic = user.isPrivate && isPrivate === false;

  const [updated] = await db
    .update(users)
    .set({
      ...(typeof bio === "string" ? { bio: bio.slice(0, 500) } : {}),
      ...(typeof firstName === "string" && firstName.trim()
        ? { firstName: firstName.trim().slice(0, 50) }
        : {}),
      ...(typeof lastName === "string" && lastName.trim()
        ? { lastName: lastName.trim().slice(0, 50) }
        : {}),
      ...(typeof displayName === "string" && displayName.trim()
        ? { displayName: displayName.trim().slice(0, 100) }
        : {}),
      ...(typeof isPrivate === "boolean" ? { isPrivate } : {}),
      ...(typeof notifyLikes === "boolean" ? { notifyLikes } : {}),
      ...(typeof notifyComments === "boolean" ? { notifyComments } : {}),
      ...(typeof notifyFollows === "boolean" ? { notifyFollows } : {}),
      ...(typeof notifyFollowRequests === "boolean"
        ? { notifyFollowRequests }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id))
    .returning();

  // When switching from private -> public, auto-accept pending follow requests
  if (switchingToPublic) {
    const accepted = await db
      .update(follows)
      .set({ status: "accepted", updatedAt: new Date() })
      .where(
        and(eq(follows.followingId, user.id), eq(follows.status, "pending")),
      )
      .returning({ followerId: follows.followerId });

    if (accepted.length > 0) {
      await Promise.all([
        db
          .update(notifications)
          .set({ type: "new_follower", readAt: new Date() })
          .where(
            and(
              eq(notifications.recipientId, user.id),
              eq(notifications.type, "follow_request"),
            ),
          ),
        db.insert(notifications).values(
          accepted.map((r) => ({
            recipientId: r.followerId,
            actorId: user.id,
            type: "follow_accepted",
          })),
        ),
      ]);
    }
  }

  return res.status(200).json(updated);
}
