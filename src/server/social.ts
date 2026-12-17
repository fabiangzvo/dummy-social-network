import { and, count, desc, eq, inArray } from "drizzle-orm";

import { db } from "../../db";
import { follows, notifications, User, users } from "../../db/schema";
import { Post } from "@/types/Post";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type FollowStatus = "none" | "pending" | "accepted";

export interface SocialUserPreview {
  id: string;
  profileId: string;
  dummyUserId: string | null;
  firstName: string | null;
  lastName: string | null;
  displayName: string;
  picture: string | null;
  isPrivate: boolean;
  myFollowStatus: FollowStatus;
  isMe: boolean;
}

export type NotificationType =
  | "new_follower"
  | "follow_request"
  | "follow_accepted"
  | "post_like"
  | "post_comment";

export function isNotificationEnabledForUser(
  recipient: Pick<
    User,
    | "notifyLikes"
    | "notifyComments"
    | "notifyFollows"
    | "notifyFollowRequests"
  >,
  type: NotificationType,
): boolean {
  switch (type) {
    case "post_like":
      return recipient.notifyLikes;
    case "post_comment":
      return recipient.notifyComments;
    case "new_follower":
    case "follow_accepted":
      return recipient.notifyFollows;
    case "follow_request":
      return recipient.notifyFollowRequests;
    default:
      return true;
  }
}

export async function createNotificationIfEnabled(params: {
  recipient: User;
  actorId: string;
  type: NotificationType;
  postId?: string | null;
  postImage?: string | null;
  commentText?: string | null;
}): Promise<void> {
  const { recipient, actorId, type, postId, postImage, commentText } = params;
  if (recipient.id === actorId) return;
  if (!isNotificationEnabledForUser(recipient, type)) return;

  await db.insert(notifications).values({
    recipientId: recipient.id,
    actorId,
    type,
    postId: postId ?? null,
    postImage: postImage ?? null,
    commentText: commentText ?? null,
  });
}

export async function fetchDummyApiPost(postId: string): Promise<Post | null> {
  const host = process.env.NEXT_PUBLIC_DUMMY_API_HOST;
  const appId = process.env.NEXT_PUBLIC_DUMMY_APP_ID;
  if (!host || !appId || !postId) return null;

  try {
    const res = await fetch(
      `${host.replace(/\/$/, "")}/post/${encodeURIComponent(postId)}`,
      {
        headers: { "app-id": appId },
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as Post;
    return data?.id ? data : null;
  } catch {
    return null;
  }
}

export function toUserDisplayName(u: {
  displayName?: string | null;
  firstName?: string | null;
  lastName?: string | null;
}): string {
  const full = [u.firstName, u.lastName].filter(Boolean).join(" ").trim();
  return full || u.displayName || "Usuario";
}

interface DummyUserResponse {
  id: string;
  firstName?: string;
  lastName?: string;
  picture?: string;
  email?: string;
}

async function fetchDummyApiUser(
  dummyUserId: string,
): Promise<DummyUserResponse | null> {
  const host = process.env.NEXT_PUBLIC_DUMMY_API_HOST;
  const appId = process.env.NEXT_PUBLIC_DUMMY_APP_ID;
  if (!host || !appId) return null;

  try {
    const res = await fetch(
      `${host.replace(/\/$/, "")}/user/${encodeURIComponent(dummyUserId)}`,
      {
        headers: { "app-id": appId },
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as DummyUserResponse;
    return data?.id ? data : null;
  } catch {
    return null;
  }
}

/**
 * Resolves a profile identifier (`dummyUserId` or `users.id` UUID) to a `users` row.
 * When `createShadowIfDummy` is true and the ID belongs to a DummyAPI seed user who has
 * not signed in to Luma yet, a shadow `users` row is upserted so relational FKs work.
 */
export async function resolveTargetUser(
  targetId: string,
  createShadowIfDummy = false,
): Promise<User | null> {
  const cleanId = targetId.trim();
  if (!cleanId) return null;

  const [byDummy] = await db
    .select()
    .from(users)
    .where(eq(users.dummyUserId, cleanId))
    .limit(1);
  if (byDummy) return byDummy;

  if (UUID_REGEX.test(cleanId)) {
    const [byUuid] = await db
      .select()
      .from(users)
      .where(eq(users.id, cleanId))
      .limit(1);
    if (byUuid) return byUuid;
  }

  if (!createShadowIfDummy) return null;

  const dummyUser = await fetchDummyApiUser(cleanId);
  if (!dummyUser) return null;

  const displayName = [dummyUser.firstName, dummyUser.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();

  const [created] = await db
    .insert(users)
    .values({
      provider: "dummy",
      providerUserId: dummyUser.id,
      dummyUserId: dummyUser.id,
      email: dummyUser.email || null,
      firstName: dummyUser.firstName || null,
      lastName: dummyUser.lastName || null,
      displayName: displayName || "Usuario",
      picture: dummyUser.picture || null,
      isPrivate: false,
    })
    .onConflictDoUpdate({
      target: [users.provider, users.providerUserId],
      set: {
        dummyUserId: dummyUser.id,
        firstName: dummyUser.firstName || null,
        lastName: dummyUser.lastName || null,
        displayName: displayName || "Usuario",
        picture: dummyUser.picture || null,
        updatedAt: new Date(),
      },
    })
    .returning();

  return created ?? null;
}

export async function getSocialSummary(
  target: User,
  viewer: User | null,
): Promise<{
  userId: string;
  profileId: string;
  isPrivate: boolean;
  isOwnProfile: boolean;
  followersCount: number;
  followingCount: number;
  followStatus: FollowStatus;
  followsMe: boolean;
  canViewContent: boolean;
}> {
  const isOwnProfile = Boolean(viewer && viewer.id === target.id);

  const [followersAgg, followingAgg, viewerRel, reverseRel] = await Promise.all([
    db
      .select({ n: count() })
      .from(follows)
      .where(
        and(eq(follows.followingId, target.id), eq(follows.status, "accepted")),
      ),
    db
      .select({ n: count() })
      .from(follows)
      .where(
        and(eq(follows.followerId, target.id), eq(follows.status, "accepted")),
      ),
    viewer && !isOwnProfile
      ? db
          .select()
          .from(follows)
          .where(
            and(
              eq(follows.followerId, viewer.id),
              eq(follows.followingId, target.id),
            ),
          )
          .limit(1)
          .then((rows) => rows[0])
      : Promise.resolve(undefined),
    viewer && !isOwnProfile
      ? db
          .select()
          .from(follows)
          .where(
            and(
              eq(follows.followerId, target.id),
              eq(follows.followingId, viewer.id),
              eq(follows.status, "accepted"),
            ),
          )
          .limit(1)
          .then((rows) => rows[0])
      : Promise.resolve(undefined),
  ]);

  const followStatus: FollowStatus =
    viewerRel?.status === "accepted"
      ? "accepted"
      : viewerRel?.status === "pending"
        ? "pending"
        : "none";

  const canViewContent =
    isOwnProfile || !target.isPrivate || followStatus === "accepted";

  return {
    userId: target.id,
    profileId: target.dummyUserId || target.id,
    isPrivate: target.isPrivate,
    isOwnProfile,
    followersCount: followersAgg[0]?.n ?? 0,
    followingCount: followingAgg[0]?.n ?? 0,
    followStatus,
    followsMe: Boolean(reverseRel),
    canViewContent,
  };
}

export async function listFollowRelation(params: {
  target: User;
  viewer: User | null;
  relation: "followers" | "following";
  page?: number;
  limit?: number;
}): Promise<SocialUserPreview[]> {
  const { target, viewer, relation, page = 0, limit = 30 } = params;

  const rows =
    relation === "followers"
      ? await db
          .select({ user: users })
          .from(follows)
          .innerJoin(users, eq(follows.followerId, users.id))
          .where(
            and(
              eq(follows.followingId, target.id),
              eq(follows.status, "accepted"),
            ),
          )
          .orderBy(desc(follows.createdAt))
          .limit(limit)
          .offset(page * limit)
      : await db
          .select({ user: users })
          .from(follows)
          .innerJoin(users, eq(follows.followingId, users.id))
          .where(
            and(
              eq(follows.followerId, target.id),
              eq(follows.status, "accepted"),
            ),
          )
          .orderBy(desc(follows.createdAt))
          .limit(limit)
          .offset(page * limit);

  const relatedUsers = rows.map((r) => r.user);
  if (relatedUsers.length === 0) return [];

  const statusByUserId = new Map<string, FollowStatus>();
  if (viewer) {
    const ids = relatedUsers.map((u) => u.id);
    const myFollows = await db
      .select({
        followingId: follows.followingId,
        status: follows.status,
      })
      .from(follows)
      .where(
        and(eq(follows.followerId, viewer.id), inArray(follows.followingId, ids)),
      );

    for (const row of myFollows) {
      statusByUserId.set(
        row.followingId,
        row.status === "pending" ? "pending" : "accepted",
      );
    }
  }

  return relatedUsers.map((u) => ({
    id: u.id,
    profileId: u.dummyUserId || u.id,
    dummyUserId: u.dummyUserId,
    firstName: u.firstName,
    lastName: u.lastName,
    displayName: toUserDisplayName(u),
    picture: u.picture,
    isPrivate: u.isPrivate,
    myFollowStatus: statusByUserId.get(u.id) ?? "none",
    isMe: Boolean(viewer && viewer.id === u.id),
  }));
}
