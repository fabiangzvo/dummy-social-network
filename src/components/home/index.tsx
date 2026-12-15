import { useCallback, useEffect, useState } from "react";
import { Poppins } from "next/font/google";
import { useDisclosure } from "@chakra-ui/react";
import { TbFilter, TbSearch, TbX } from "react-icons/tb";

import { getPosts, getPostsByTag } from "@api/post";
import { getBatchPostLikes } from "@api/social";
import { Post } from "@/types/Post";
import { FetchDataInterface, PaginateApiResponse } from "@/types/Paginate";
import useDataFetch from "@hooks/useDataFetch";
import Tags from "@components/tags";
import Modal from "@components/modal";
import ListOfPosts from "@components/listOfPosts";
import { useTagsStore } from "@store/tagsStore";

import styles from "./style.module.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

function Home() {
  const [posts, setPosts] = useState([] as Post[]);
  const [tag, setTag] = useState("");
  const { isOpen, onOpen, onClose } = useDisclosure();

  const handleOpenSearch = useCallback(() => {
    useTagsStore.getState().fetchTags();
    onOpen();
  }, [onOpen]);

  const fetchData = useCallback(
    async ({ page }: FetchDataInterface) => {
      let response: PaginateApiResponse<Post>;

      if (tag) {
        response = await getPostsByTag({
          page,
          tagId: tag,
        });
      } else {
        response = await getPosts({
          page,
        });
      }

      const { data, page: currentPage, total } = response;

      let enriched = data;
      if (data.length > 0) {
        try {
          const { likedIds, savedIds } = await getBatchPostLikes(
            data.map((p) => p.id),
          );
          const likedSet = new Set(likedIds);
          const savedSet = new Set(savedIds);
          enriched = data.map((post) => ({
            ...post,
            likedByMe: likedSet.has(post.id),
            savedByMe: savedSet.has(post.id),
          }));
        } catch {
          // Keep DummyAPI likes if batch likes lookup fails
        }
      }

      setPosts((prev) => [...prev, ...enriched]);

      return { total, page: currentPage };
    },
    [tag],
  );

  const handleLikeChange = useCallback(
    (postId: string, likes: number, likedByMe: boolean) => {
      setPosts((prev) =>
        prev.map((post) =>
          post.id === postId ? { ...post, likes, likedByMe } : post,
        ),
      );
    },
    [],
  );

  const handleSaveChange = useCallback((postId: string, savedByMe: boolean) => {
    setPosts((prev) =>
      prev.map((post) => (post.id === postId ? { ...post, savedByMe } : post)),
    );
  }, []);

  const { ref, loading, reset } = useDataFetch({ fetchData });

  useEffect(() => {
    if (tag) {
      reset();
      setPosts([]);
    }
  }, [tag, reset]);

  useEffect(() => {
    const onPostCreated = (e: Event) => {
      const created = (e as CustomEvent<Post>).detail;
      if (created?.id) {
        setPosts((prev) => [created, ...prev]);
      }
    };
    window.addEventListener("post:created", onPostCreated);
    return () => window.removeEventListener("post:created", onPostCreated);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        handleOpenSearch();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleOpenSearch]);

  const clearTag = useCallback(() => {
    setTag("");
    reset();
    setPosts([]);
  }, [reset]);

  const handleApplyTag = useCallback(
    (nextTag: string) => {
      if (!nextTag) {
        clearTag();
      } else {
        setTag(nextTag);
      }
      onClose();
    },
    [clearTag, onClose],
  );

  return (
    <main className={`${styles.main} ${poppins.className}`}>
      <header className={styles.topBar}>
        <h1 className={styles.title}>Explorar</h1>

        <div className={styles.searchActions}>
          <button
            type="button"
            className={
              tag
                ? `${styles.searchBtn} ${styles.searchBtnActive}`
                : styles.searchBtn
            }
            onClick={handleOpenSearch}>
            {tag ? (
              <>
                <TbFilter size={15} aria-hidden="true" />
                <span>#{tag}</span>
              </>
            ) : (
              <>
                <TbSearch size={15} aria-hidden="true" />
                <span>Buscar o filtrar</span>
                <kbd className={styles.kbd}>⌘K</kbd>
              </>
            )}
          </button>

          {tag && (
            <button
              type="button"
              className={styles.clearBtn}
              aria-label="Quitar filtros"
              onClick={clearTag}>
              <TbX size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      <ListOfPosts
        items={posts}
        loading={loading}
        ref={ref}
        activeTag={tag}
        onClearFilter={clearTag}
        onSelectTag={setTag}
        onLikeChange={handleLikeChange}
        onSaveChange={handleSaveChange}
      />

      <Modal
        isOpen={isOpen}
        onClose={onClose}
        size="md"
        hideCloseButton
        modalContentId={`${styles.paletteModal} ${poppins.className}`}
        bodyId={styles.paletteBody}>
        <Tags
          isSelectedTag={!!tag}
          selectedTag={tag}
          onApplyTag={handleApplyTag}
          onClose={onClose}
        />
      </Modal>
    </main>
  );
}

export default Home;
