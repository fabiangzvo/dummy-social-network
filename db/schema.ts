import {
  pgTable,
  uuid,
  text,
  boolean,
  timestamp,
  primaryKey,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/**
 * Users of the social network. A row is created the first time someone
 * signs in with Google or Facebook and is identified by the pair
 * (provider, provider_user_id).
 */
export const users = pgTable(
  "users",
  {
    id: uuid().primaryKey().defaultRandom(),
    provider: text().notNull(), // "google" | "facebook"
    providerUserId: text("provider_user_id").notNull(),
    dummyUserId: text("dummy_user_id"),
    email: text(),
    firstName: text("first_name"),
    lastName: text("last_name"),
    displayName: text("display_name"),
    picture: text(),
    bio: text(),
    isPrivate: boolean("is_private").notNull().default(false),
    notifyLikes: boolean("notify_likes").notNull().default(true),
    notifyComments: boolean("notify_comments").notNull().default(true),
    notifyFollows: boolean("notify_follows").notNull().default(true),
    notifyFollowRequests: boolean("notify_follow_requests")
      .notNull()
      .default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("users_provider_identity_idx").on(t.provider, t.providerUserId),
    index("users_email_idx").on(t.email),
    index("users_dummy_user_id_idx").on(t.dummyUserId),
  ]
);

/**
 * Comments written by users on posts. `post_id` is the id of the post in
 * the feed (posts currently come from the external dummy API).
 */
export const comments = pgTable(
  "comments",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    postId: text("post_id").notNull(),
    message: text().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("comments_post_created_idx").on(t.postId, t.createdAt),
    index("comments_user_idx").on(t.userId),
  ]
);

/** Posts a user has liked. One like per user and post. */
export const postLikes = pgTable(
  "post_likes",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    postId: text("post_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.postId] }),
    index("post_likes_post_idx").on(t.postId),
  ]
);

/** Posts a user has saved (bookmarks). One save per user and post. */
export const savedPosts = pgTable(
  "saved_posts",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    postId: text("post_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.postId] }),
    index("saved_posts_post_idx").on(t.postId),
  ]
);

/**
 * Every time a user shares a post. A post can be shared several times
 * (e.g. to different networks), so each share is its own row.
 */
export const postShares = pgTable(
  "post_shares",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    postId: text("post_id").notNull(),
    channel: text().notNull().default("link"), // "link" | "facebook" | "whatsapp" | "x" | ...
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("post_shares_post_idx").on(t.postId),
    index("post_shares_user_created_idx").on(t.userId, t.createdAt),
  ]
);

/**
 * Directed follow relationships between users.
 * `status` is "accepted" immediately for public accounts, or "pending" for private accounts.
 */
export const follows = pgTable(
  "follows",
  {
    followerId: uuid("follower_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    followingId: uuid("following_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: text().notNull().default("accepted"), // "accepted" | "pending"
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.followerId, t.followingId] }),
    index("follows_following_status_idx").on(t.followingId, t.status),
    index("follows_follower_status_idx").on(t.followerId, t.status),
  ]
);

/**
 * In-app social notifications:
 * "new_follower" | "follow_request" | "follow_accepted" | "post_like" | "post_comment"
 */
export const notifications = pgTable(
  "notifications",
  {
    id: uuid().primaryKey().defaultRandom(),
    recipientId: uuid("recipient_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text().notNull(),
    postId: text("post_id"),
    postImage: text("post_image"),
    commentText: text("comment_text"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("notifications_recipient_created_idx").on(t.recipientId, t.createdAt),
    index("notifications_recipient_read_idx").on(t.recipientId, t.readAt),
  ]
);

/**
 * Photographic metadata (EXIF & dominant color palette) associated with a post.
 */
export const postMetadata = pgTable("post_metadata", {
  postId: text("post_id").primaryKey(),
  exifJson: text("exif_json"), // JSON: { camera?, lens?, aperture?, shutter?, iso?, focalLength?, width?, height? }
  paletteJson: text("palette_json"), // JSON: string[] of hex colors
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type CommentRow = typeof comments.$inferSelect;
export type PostLike = typeof postLikes.$inferSelect;
export type SavedPost = typeof savedPosts.$inferSelect;
export type PostShare = typeof postShares.$inferSelect;
export type FollowRow = typeof follows.$inferSelect;
export type NotificationRow = typeof notifications.$inferSelect;
export type PostMetadataRow = typeof postMetadata.$inferSelect;
