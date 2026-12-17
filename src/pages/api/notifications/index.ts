import type { NextApiRequest, NextApiResponse } from "next";
import { and, desc, eq } from "drizzle-orm";

import { db } from "../../../../db";
import { follows, notifications, users } from "../../../../db/schema";
import { methodNotAllowed, requireUser } from "@/server/auth";
import {
  isNotificationEnabledForUser,
  NotificationType,
  toUserDisplayName,
} from "@/server/social";

// GET /api/notifications
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "GET") return methodNotAllowed(res, ["GET"]);

  const me = await requireUser(req, res);
  if (!me) return;

  const limit = Math.min(60, Math.max(1, Number(req.query.limit) || 40));

  const [notifRows, pendingRows] = await Promise.all([
    db
      .select({
        notification: notifications,
        actor: users,
      })
      .from(notifications)
      .innerJoin(users, eq(notifications.actorId, users.id))
      .where(eq(notifications.recipientId, me.id))
      .orderBy(desc(notifications.createdAt))
      .limit(limit),
    db
      .select({
        follow: follows,
        actor: users,
      })
      .from(follows)
      .innerJoin(users, eq(follows.followerId, users.id))
      .where(
        and(eq(follows.followingId, me.id), eq(follows.status, "pending")),
      )
      .orderBy(desc(follows.createdAt)),
  ]);

  const pendingActorIds = new Set(pendingRows.map((r) => r.actor.id));

  const requests = me.notifyFollowRequests
    ? pendingRows.map(({ follow, actor }) => ({
        actorId: actor.id,
        profileId: actor.dummyUserId || actor.id,
        displayName: toUserDisplayName(actor),
        picture: actor.picture,
        createdAt: follow.createdAt,
      }))
    : [];

  const visibleNotifs = notifRows.filter(({ notification }) =>
    isNotificationEnabledForUser(me, notification.type as NotificationType),
  );

  const unreadCount = visibleNotifs.filter(
    ({ notification }) => !notification.readAt,
  ).length;

  const data = visibleNotifs
    .filter(
      ({ notification, actor }) =>
        !(
          notification.type === "follow_request" &&
          pendingActorIds.has(actor.id)
        ),
    )
    .map(({ notification, actor }) => ({
      id: notification.id,
      type: notification.type as NotificationType,
      postId: notification.postId,
      postImage: notification.postImage,
      commentText: notification.commentText,
      readAt: notification.readAt,
      createdAt: notification.createdAt,
      actor: {
        id: actor.id,
        profileId: actor.dummyUserId || actor.id,
        displayName: toUserDisplayName(actor),
        picture: actor.picture,
      },
    }));

  return res.status(200).json({
    data,
    requests,
    unreadCount,
    preferences: {
      notifyLikes: me.notifyLikes,
      notifyComments: me.notifyComments,
      notifyFollows: me.notifyFollows,
      notifyFollowRequests: me.notifyFollowRequests,
    },
  });
}
