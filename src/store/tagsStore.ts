import { create } from "zustand";

import { getTags } from "@api/tag";

const CLEAN_TAG_REGEX = /^[\p{Script=Latin}0-9_\s-]{2,30}$/u;

function sortAlphaFirst(a: string, b: string): number {
  const aDigit = /^\d/.test(a);
  const bDigit = /^\d/.test(b);
  if (aDigit !== bDigit) return aDigit ? 1 : -1;
  return a.localeCompare(b);
}

interface TagsState {
  tags: string[];
  loading: boolean;
  loaded: boolean;
  fetchTags: () => Promise<void>;
}

export const useTagsStore = create<TagsState>((set, get) => ({
  tags: [],
  loading: false,
  loaded: false,
  fetchTags: async () => {
    if (get().loaded || get().loading) return;

    set({ loading: true });
    try {
      const { data } = await getTags({});
      const uniqueTags = new Set<string>();

      for (const raw of data) {
        const tag = typeof raw === "string" ? raw.trim() : "";
        if (tag && CLEAN_TAG_REGEX.test(tag)) {
          uniqueTags.add(tag);
        }
      }

      const sortedTags = Array.from(uniqueTags).sort(sortAlphaFirst);
      set({ tags: sortedTags, loaded: true, loading: false });
    } catch {
      set({ loading: false });
    }
  },
}));
