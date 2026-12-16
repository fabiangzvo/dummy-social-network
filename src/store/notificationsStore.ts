import { create } from "zustand";

import {
  FollowRequestItem,
  getNotifications,
  markNotificationsRead,
  NotificationItem,
  respondFollowRequest,
} from "@api/social";

interface NotificationsState {
  items: NotificationItem[];
  requests: FollowRequestItem[];
  unreadCount: number;
  loading: boolean;
  processingActors: Record<string, boolean>;
  fetchNotifications: (silent?: boolean) => Promise<void>;
  markAllRead: () => Promise<void>;
  markOneRead: (id: string) => Promise<void>;
  handleRequest: (
    actorId: string,
    action: "accept" | "reject",
  ) => Promise<void>;
}

export const useNotificationsStore = create<NotificationsState>((set, get) => ({
  items: [],
  requests: [],
  unreadCount: 0,
  loading: false,
  processingActors: {},

  fetchNotifications: async (silent = false) => {
    if (!silent) set({ loading: true });
    try {
      const res = await getNotifications();
      set({
        items: res.data,
        requests: res.requests,
        unreadCount: res.unreadCount,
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
