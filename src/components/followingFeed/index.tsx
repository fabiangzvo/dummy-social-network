import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/router";
import { Poppins } from "next/font/google";
import { Box, Button, Flex, useDisclosure } from "@chakra-ui/react";
import { TbCompass, TbSquarePlus, TbUsers } from "react-icons/tb";

import { getFollowingFeed } from "@api/social";
import { Post } from "@/types/Post";
import { FetchDataInterface } from "@/types/Paginate";
import useDataFetch from "@hooks/useDataFetch";
import ListOfPosts from "@components/listOfPosts";
import LumaLogo from "@components/lumaLogo";
import CreatePostModal from "@components/createPostModal";

import styles from "@components/home/style.module.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

function FollowingFeed() {
  const router = useRouter();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [posts, setPosts] = useState<Post[]>([]);
  const [followingCount, setFollowingCount] = useState<number | null>(null);

  const fetchData = useCallback(async ({ page }: FetchDataInterface) => {
    const res = await getFollowingFeed(page, 20);
    setFollowingCount(res.followingCount);
    setPosts((prev) => (page === 0 ? res.data : [...prev, ...res.data]));
    return { total: res.total, page: res.page };
  }, []);

  const { ref, loading } = useDataFetch({ fetchData });

  useEffect(() => {
    const onPostCreated = (e: Event) => {
      const created = (e as CustomEvent<Post>).detail;
      if (created?.id) {
        setPosts((prev) =>
          prev.some((p) => p.id === created.id) ? prev : [created, ...prev],
        );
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

  const showEmptyState =
    !loading && followingCount !== null && posts.length === 0;

  return (
    <main className={`${styles.main} ${poppins.className}`}>
      <header className={styles.topBar}>
        <h1 className={styles.title}>
          <LumaLogo size={32} showWordmark wordmarkSize="inherit" />
        </h1>
      </header>

      {showEmptyState ? (
        <Flex
          direction="column"
          align="center"
          justify="center"
          flex={1}
          minH="72dvh"
          px={6}
          textAlign="center"
          gap={4}
        >
          <Flex
            w="64px"
            h="64px"
            borderRadius="full"
            align="center"
            justify="center"
            bg="rgba(255, 90, 78, 0.12)"
            border="1px solid rgba(255, 90, 78, 0.3)"
            color="#FF5A4E"
          >
            <TbUsers size={28} aria-hidden="true" />
          </Flex>

          <Box
            as="h2"
            fontSize="1.25rem"
            fontWeight={700}
            color="var(--home-fg)"
            letterSpacing="-0.02em"
          >
            {followingCount === 0
              ? "Aún no has seguido a nadie"
              : "Aún no hay publicaciones recientes"}
          </Box>

          <Box
            as="p"
            maxW="420px"
            fontSize="0.875rem"
            color="var(--home-muted)"
            lineHeight={1.6}
          >
            {followingCount === 0
              ? "Explora para descubrir personas increíbles o comparte tu propio contenido para darle vida a tu inicio."
              : "Las personas que sigues aún no han publicado fotos. Explora nuevas cuentas o comparte tu propio contenido."}
          </Box>

          <Flex gap={3} mt={1} flexWrap="wrap" justify="center">
            <Button
              type="button"
              onClick={() => router.push("/explore")}
              bg="#FF5A4E"
              color="#ffffff"
              borderRadius="full"
              h="40px"
              px={6}
              fontSize="0.875rem"
              fontWeight={500}
              leftIcon={<TbCompass size={18} aria-hidden="true" />}
              _hover={{ bg: "#e64a3e" }}
            >
              Explorar
            </Button>

            <Button
              type="button"
              onClick={onOpen}
              variant="outline"
              borderRadius="full"
              h="40px"
              px={5}
              fontSize="0.875rem"
              fontWeight={500}
              borderColor="var(--home-line)"
              color="var(--home-fg)"
              leftIcon={<TbSquarePlus size={18} aria-hidden="true" />}
              _hover={{
                bg: "transparent",
                borderColor: "var(--home-muted)",
              }}
            >
              Compartir foto
            </Button>
          </Flex>
        </Flex>
      ) : (
        <ListOfPosts
          items={posts}
          loading={loading}
          ref={ref}
          onLikeChange={handleLikeChange}
          onSaveChange={handleSaveChange}
        />
      )}

      {isOpen && <CreatePostModal isOpen={isOpen} onClose={onClose} />}
    </main>
  );
}

export default FollowingFeed;
