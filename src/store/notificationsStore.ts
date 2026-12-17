import { create } from "zustand";

import {
  FollowRequestItem,
  getNotifications,
  markNotificationsRead,
  NotificationItem,
  NotificationPreferences,
  respondFollowRequest,
  updateMe,
} from "@api/social";

const DEFAULT_PREFERENCES: NotificationPreferences = {
  notifyLikes: true,
  notifyComments: true,
  notifyFollows: true,
  notifyFollowRequests: true,
};

interface NotificationsState {
  items: NotificationItem[];
  requests: FollowRequestItem[];
  unreadCount: number;
  preferences: NotificationPreferences;
  savingPreferences: boolean;
  loading: boolean;
  lastFetchedPath: string | null;
  processingActors: Record<string, boolean>;
  fetchNotifications: (silent?: boolean) => Promise<void>;
  fetchForPath: (path: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  markOneRead: (id: string) => Promise<void>;
  updatePreferences: (patch: Partial<NotificationPreferences>) => Promise<void>;
  handleRequest: (
    actorId: string,
    action: "accept" | "reject",
  ) => Promise<void>;
}

export const useNotificationsStore = create<NotificationsState>((set, get) => ({
  items: [],
  requests: [],
  unreadCount: 0,
  preferences: DEFAULT_PREFERENCES,
  savingPreferences: false,
  loading: false,
  lastFetchedPath: null,
  processingActors: {},

  fetchForPath: async (path: string) => {
    if (get().lastFetchedPath === path) return;
    set({ lastFetchedPath: path });
    await get().fetchNotifications(true);
  },

  fetchNotifications: async (silent = false) => {
    if (!silent) set({ loading: true });
    try {
      const res = await getNotifications();
      set({
        items: res.data,
        requests: res.requests,
        unreadCount: res.unreadCount,
        ...(res.preferences ? { preferences: res.preferences } : {}),
      });
    } catch {
      // Ignore background polling errors
    } finally {
      if (!silent) set({ loading: false });
    }
  },

  markAllRead: async () => {
    const nowIso = new Date().toISOString();
    set((state) => ({
      unreadCount: 0,
      items: state.items.map((item) =>
        item.readAt ? item : { ...item, readAt: nowIso },
      ),
    }));
    try {
      await markNotificationsRead({ all: true });
    } catch {
      await get().fetchNotifications(true);
    }
  },

  markOneRead: async (id: string) => {
    const target = get().items.find((i) => i.id === id);
    if (!target || target.readAt) return;
    const nowIso = new Date().toISOString();
    set((state) => ({
      unreadCount: Math.max(0, state.unreadCount - 1),
      items: state.items.map((item) =>
        item.id === id ? { ...item, readAt: nowIso } : item,
      ),
    }));
    try {
      await markNotificationsRead({ id });
    } catch {
      // ignore
    }
  },

  updatePreferences: async (patch: Partial<NotificationPreferences>) => {
    const prev = get().preferences;
    const next = { ...prev, ...patch };
    set({ preferences: next, savingPreferences: true });
    try {
      await updateMe(patch);
      await get().fetchNotifications(true);
    } catch {
      set({ preferences: prev });
    } finally {
      set({ savingPreferences: false });
    }
  },

  handleRequest: async (actorId: string, action: "accept" | "reject") => {
    set((state) => ({
      processingActors: { ...state.processingActors, [actorId]: true },
    }));
    try {
      await respondFollowRequest(actorId, action);
      await get().fetchNotifications(true);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("social:updated"));
      }
    } finally {
      set((state) => {
        const next = { ...state.processingActors };
        delete next[actorId];
        return { processingActors: next };
      });
    }
  },
}));
