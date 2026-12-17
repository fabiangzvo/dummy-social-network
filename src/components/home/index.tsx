import { useCallback, useEffect, useState } from "react";
import { Poppins } from "next/font/google";
import {
  Box,
  Button,
  Divider,
  Flex,
  IconButton,
  Kbd,
  Tag,
  TagLabel,
  useDisclosure,
} from "@chakra-ui/react";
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
    const onPostUpdated = (e: Event) => {
      const updated = (e as CustomEvent<Post>).detail;
      if (!updated?.id) return;
      setPosts((prev) =>
        prev.map((p) =>
          p.id === updated.id
            ? { ...p, text: updated.text, tags: updated.tags }
            : p,
        ),
      );
    };
    const onPostDeleted = (e: Event) => {
      const { postId } = (e as CustomEvent<{ postId: string }>).detail || {};
      if (!postId) return;
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    };

    window.addEventListener("post:created", onPostCreated);
    window.addEventListener("post:updated", onPostUpdated);
    window.addEventListener("post:deleted", onPostDeleted);
    return () => {
      window.removeEventListener("post:created", onPostCreated);
      window.removeEventListener("post:updated", onPostUpdated);
      window.removeEventListener("post:deleted", onPostDeleted);
    };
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

        <Flex ms="auto" align="center" gap="6px">
          {tag ? (
            <Tag
              h="34px"
              pl="12px"
              pr="6px"
              borderRadius="full"
              border="1px solid rgba(255, 90, 78, 0.35)"
              bg="rgba(255, 90, 78, 0.12)"
              gap="6px"
              transition="border-color 0.15s ease, background-color 0.15s ease"
              _hover={{
                borderColor: "rgba(255, 90, 78, 0.55)",
                bg: "rgba(255, 90, 78, 0.16)",
              }}
            >
              <Button
                type="button"
                variant="unstyled"
                h="auto"
                minW="auto"
                display="inline-flex"
                alignItems="center"
                gap="4px"
                fontSize="0.8125rem"
                fontWeight={500}
                color="var(--home-fg)"
                onClick={handleOpenSearch}
                title="Cambiar etiqueta"
              >
                <Box as={TbFilter} boxSize="14px" color="#ff5a4e" aria-hidden="true" />
                <Box as="span" color="#ff5a4e">
                  #
                </Box>
                <TagLabel color="var(--home-fg)">{tag}</TagLabel>
              </Button>
              <Divider
                orientation="vertical"
                h="14px"
                borderColor="rgba(255, 90, 78, 0.28)"
                mx="2px"
              />
              <IconButton
                type="button"
                aria-label="Quitar filtro"
                icon={<TbX size={13} aria-hidden="true" />}
                onClick={clearTag}
                variant="ghost"
                isRound
                minW="22px"
                w="22px"
                h="22px"
                p={0}
                color="#ff5a4e"
                _hover={{
                  bg: "#ff5a4e",
                  color: "#ffffff",
                }}
              />
            </Tag>
          ) : (
            <Button
              type="button"
              variant="outline"
              h="34px"
              px="12px"
              borderRadius="full"
              borderColor="var(--home-line)"
              bg="transparent"
              color="var(--home-muted)"
              fontSize="0.8125rem"
              fontWeight={400}
              gap="8px"
              onClick={handleOpenSearch}
              _hover={{
                bg: "transparent",
                borderColor: "var(--home-muted)",
                color: "var(--home-fg)",
              }}
            >
              <TbSearch size={15} aria-hidden="true" />
              <Box as="span">Buscar o filtrar</Box>
              <Kbd
                fontSize="0.6875rem"
                borderColor="var(--home-line)"
                bg="transparent"
                color="inherit"
                fontWeight={400}
                px="5px"
                py={0}
              >
                ⌘K
              </Kbd>
            </Button>
          )}
        </Flex>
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
