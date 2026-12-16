import axios from "axios";

import { Post } from "@/types/Post";

/**
 * Client for the app's own API (backed by Netlify Database).
 * Sends the Google/Facebook token stored at login so the server can
 * identify the user.
 */
const socialApi = axios.create({ baseURL: "/api" });

socialApi.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = window.localStorage.getItem("token");
    const provider = window.localStorage.getItem("login");
    if (token && provider) {
      config.headers.set("Authorization", `Bearer ${token}`);
      config.headers.set("X-Auth-Provider", provider);
    }
  }
  return config;
});

socialApi.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401 && typeof window !== "undefined") {
      window.dispatchEvent(new Event("auth:unauthorized"));
    }
    return Promise.reject(error);
  }
);

export interface PostStats {
  postId: string;
  likes: number;
  comments: number;
  shares: number;
  likedByMe: boolean;
  savedByMe: boolean;
}

export type ShareChannel = "link" | "facebook" | "whatsapp" | "x" | "email" | "other";

export const getMe = () => socialApi.get("/me").then((r) => r.data);
export const updateMe = (data: {
  bio?: string;
  firstName?: string;
  lastName?: string;
  displayName?: string;
  isPrivate?: boolean;
}) => socialApi.patch("/me", data).then((r) => r.data);

export const getPostStats = (postId: string) =>
  socialApi.get<PostStats>(`/posts/${postId}`).then((r) => r.data);

export const getBatchPostLikes = (postIds: string[]) =>
  socialApi
    .get<{
      counts: Record<string, number>;
      likedIds: string[];
      savedIds: string[];
    }>("/posts/likes", {
      params: { ids: postIds.join(",") },
    })
    .then((r) => r.data);

export const likePost = (postId: string) =>
  socialApi
    .post<{ postId: string; liked: boolean; likes?: number }>(`/posts/${postId}/like`)
    .then((r) => r.data);
export const unlikePost = (postId: string) =>
  socialApi
    .delete<{ postId: string; liked: boolean; likes?: number }>(`/posts/${postId}/like`)
    .then((r) => r.data);

export const savePost = (postId: string) => socialApi.post(`/posts/${postId}/save`).then((r) => r.data);
export const unsavePost = (postId: string) => socialApi.delete(`/posts/${postId}/save`).then((r) => r.data);

export const sharePost = (postId: string, channel: ShareChannel = "link") =>
  socialApi.post(`/posts/${postId}/share`, { channel }).then((r) => r.data);

export const getComments = (postId: string, page = 0, limit = 20) =>
  socialApi.get(`/posts/${postId}/comments`, { params: { page, limit } }).then((r) => r.data);
export const addComment = (postId: string, message: string) =>
  socialApi.post(`/posts/${postId}/comments`, { message }).then((r) => r.data);
export const editComment = (commentId: string, message: string) =>
  socialApi.patch(`/comments/${commentId}`, { message }).then((r) => r.data);
export const deleteComment = (commentId: string) => socialApi.delete(`/comments/${commentId}`);

export const getMyLikes = (page = 0) => socialApi.get("/me/likes", { params: { page } }).then((r) => r.data);
export const getMySaved = (page = 0) => socialApi.get("/me/saved", { params: { page } }).then((r) => r.data);
export const getMyShared = (page = 0) => socialApi.get("/me/shared", { params: { page } }).then((r) => r.data);

export const createPost = (data: {
  text: string;
  image: string;
  tags?: string[];
}) => socialApi.post<Post>("/posts", data).then((r) => r.data);

export type FollowStatus = "none" | "pending" | "accepted";

export interface UserSocialSummary {
  userId: string;
  profileId: string;
  isPrivate: boolean;
  isOwnProfile: boolean;
  followersCount: number;
  followingCount: number;
  followStatus: FollowStatus;
  followsMe: boolean;
  canViewContent: boolean;
}

export interface SocialUserItem {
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

export interface FollowRequestItem {
  actorId: string;
  profileId: string;
  displayName: string;
  picture: string | null;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  type: "new_follower" | "follow_request" | "follow_accepted";
  readAt: string | null;
  createdAt: string;
  actor: {
    id: string;
    profileId: string;
    displayName: string;
    picture: string | null;
  };
}

export const getUserSocial = (targetId: string) =>
  socialApi
    .get<UserSocialSummary>(`/users/${encodeURIComponent(targetId)}/social`)
    .then((r) => r.data);

export const followUser = (targetId: string) =>
  socialApi
    .post<UserSocialSummary>(`/users/${encodeURIComponent(targetId)}/follow`)
    .then((r) => r.data);

export const unfollowUser = (targetId: string) =>
  socialApi
    .delete<UserSocialSummary>(`/users/${encodeURIComponent(targetId)}/follow`)
    .then((r) => r.data);

export const getUserFollowers = (targetId: string, page = 0) =>
  socialApi
    .get<{ data: SocialUserItem[] }>(
      `/users/${encodeURIComponent(targetId)}/followers`,
      { params: { page } },
    )
    .then((r) => r.data);

export const getUserFollowing = (targetId: string, page = 0) =>
  socialApi
    .get<{ data: SocialUserItem[] }>(
      `/users/${encodeURIComponent(targetId)}/following`,
      { params: { page } },
    )
    .then((r) => r.data);

export const respondFollowRequest = (
  followerId: string,
  action: "accept" | "reject",
) =>
  socialApi
    .post<{ status: "accepted" | "rejected" }>(
      `/follows/requests/${encodeURIComponent(followerId)}`,
      { action },
    )
    .then((r) => r.data);

export const removeFollower = (followerId: string) =>
  socialApi
    .delete<{ removed: boolean }>(
      `/follows/followers/${encodeURIComponent(followerId)}`,
    )
    .then((r) => r.data);

export const getNotifications = () =>
  socialApi
    .get<{
      data: NotificationItem[];
      requests: FollowRequestItem[];
      unreadCount: number;
    }>("/notifications")
    .then((r) => r.data);

export const markNotificationsRead = (payload: { id?: string; all?: boolean }) =>
  socialApi.patch("/notifications/read", payload).then((r) => r.data);

export const getFollowingFeed = (page = 0, limit = 20) =>
  socialApi
    .get<{
      data: Post[];
      total: number;
      page: number;
      followingCount: number;
    }>("/feed/following", { params: { page, limit } })
    .then((r) => r.data);
