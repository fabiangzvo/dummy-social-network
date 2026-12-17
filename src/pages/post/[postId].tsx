import { useCallback, useContext, useEffect, useState } from "react";
import type { GetServerSideProps } from "next";
import Head from "next/head";
import { useRouter } from "next/router";
import moment from "moment";
import { Box, Button, Flex } from "@chakra-ui/react";
import { TbCompass } from "react-icons/tb";

import { Post } from "@/types/Post";
import { fetchDummyApiPost } from "@/server/social";
import { getPostStats } from "@api/social";
import { AuthContext } from "@context/AuthContext";
import Navbar from "@components/navbar";
import Comments from "@components/comments";
import LumaLogo from "@components/lumaLogo";

interface PostDetailPageProps {
  post: Post | null;
  origin: string;
}

export const getServerSideProps: GetServerSideProps<
  PostDetailPageProps
> = async (ctx) => {
  const postId =
    typeof ctx.params?.postId === "string" ? ctx.params.postId : "";
  const post = postId ? await fetchDummyApiPost(postId) : null;

  const proto =
    (ctx.req.headers["x-forwarded-proto"] as string)?.split(",")[0] || "https";
  const host = ctx.req.headers.host || "localhost:3000";
  const origin = `${proto}://${host}`;

  return {
    props: {
      post,
      origin,
    },
  };
};

export default function PostDetailPage({ post, origin }: PostDetailPageProps) {
  const router = useRouter();
  const { isAuthenticated } = useContext(AuthContext);
  const [currentPost, setCurrentPost] = useState<Post | null>(post);
  const [likedByMe, setLikedByMe] = useState(false);
  const [savedByMe, setSavedByMe] = useState(false);
  const [statsReady, setStatsReady] = useState(false);

  useEffect(() => {
    setCurrentPost(post);
  }, [post]);

  useEffect(() => {
    if (!post?.id) return;
    let cancelled = false;
    getPostStats(post.id)
      .then((stats) => {
        if (cancelled) return;
        setLikedByMe(stats.likedByMe);
        setSavedByMe(stats.savedByMe);
        setStatsReady(true);
      })
      .catch(() => {
        if (!cancelled) setStatsReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [post?.id, isAuthenticated]);

  const handleClose = useCallback(() => {
    if (typeof window !== "undefined" && window.history.length > 2) {
      router.back();
    } else {
      router.push(isAuthenticated ? "/explore" : "/");
    }
  }, [router, isAuthenticated]);

  const ownerName = currentPost?.owner
    ? `${currentPost.owner.firstName || ""} ${currentPost.owner.lastName || ""}`.trim() ||
      "Creador"
    : "Creador";

  const ogTitle = currentPost
    ? `${currentPost.text || "Fotografía"} · ${ownerName} en Luma`
    : "Publicación · Luma";
  const ogDescription = currentPost
    ? `Fotografía compartida por ${ownerName} en Luma.`
    : "Descubre y comparte fotografía en Luma.";
  const ogUrl = currentPost ? `${origin}/post/${currentPost.id}` : origin;

  return (
    <>
      <Head>
        <title>{ogTitle}</title>
        <meta name="description" content={ogDescription} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/svg+xml" href="/luma-logo.svg" />

        <meta property="og:site_name" content="Luma" />
        <meta property="og:type" content="article" />
        <meta property="og:title" content={ogTitle} />
        <meta property="og:description" content={ogDescription} />
        <meta property="og:url" content={ogUrl} />
        {currentPost?.image && (
          <meta property="og:image" content={currentPost.image} />
        )}

        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={ogTitle} />
        <meta name="twitter:description" content={ogDescription} />
        {currentPost?.image && (
          <meta name="twitter:image" content={currentPost.image} />
        )}
      </Head>

      {isAuthenticated && <Navbar />}

      <div className={isAuthenticated ? "app-shell" : undefined}>
        {!currentPost ? (
          <Flex
            direction="column"
            align="center"
            justify="center"
            minH="90dvh"
            px={6}
            gap={4}
            textAlign="center"
          >
            <LumaLogo size={36} showWordmark />
            <Box fontSize="1.15rem" fontWeight={700}>
              Esta publicación ya no está disponible
            </Box>
            <Button
              type="button"
              onClick={() => router.push(isAuthenticated ? "/explore" : "/")}
              bg="#FF5A4E"
              color="#ffffff"
              borderRadius="full"
              px={6}
              leftIcon={<TbCompass size={18} aria-hidden="true" />}
              _hover={{ bg: "#e64a3e" }}
            >
              {isAuthenticated ? "Ir a Explorar" : "Ir a Luma"}
            </Button>
          </Flex>
        ) : (
          statsReady && (
            <Comments
              key={`${currentPost.id}-${likedByMe}-${savedByMe}`}
              isOpen
              asPage
              onClose={handleClose}
              postId={currentPost.id}
              image={currentPost.image}
              description={currentPost.text}
              name={ownerName}
              photo={currentPost.owner?.picture || ""}
              publishedAt={`Published: ${moment(currentPost.publishDate).format("DD MMMM YYYY")}`}
              tags={currentPost.tags}
              likes={currentPost.likes}
              initialLiked={likedByMe}
              initialSaved={savedByMe}
              ownerId={currentPost.owner?.id || ""}
              onLikeChange={(likes) =>
                setCurrentPost((prev) => (prev ? { ...prev, likes } : prev))
              }
              onPostDeleted={() => router.push(isAuthenticated ? "/explore" : "/")}
            />
          )
        )}
      </div>
    </>
  );
}
