import { useCallback, useEffect, useState } from "react";
import { Albert_Sans } from "next/font/google";

import { getPosts, getPostsByTag } from "@api/post";
import { getBatchPostLikes } from "@api/social";
import { Post } from "@/types/Post";
import { FetchDataInterface } from "@/types/Paginate";
import useDataFetch from "@hooks/useDataFetch";
import Tags from "@components/tags";
import ListOfPosts from "@components/listOfPosts";
import { PaginateApiResponse } from "@/types/Paginate";

const AlbertSans = Albert_Sans({
  subsets: ["latin"],
  variable: "--albert-sans",
});

function Home() {
  const [posts, setPosts] = useState([] as Post[]);
  const [tag, setTag] = useState("");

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
          const { counts, likedIds, savedIds } = await getBatchPostLikes(
            data.map((p) => p.id)
          );
          const likedSet = new Set(likedIds);
          const savedSet = new Set(savedIds);
          enriched = data.map((post) => ({
            ...post,
            dbLikes: counts[post.id] ?? 0,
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
    [tag]
  );

  const handleLikeChange = useCallback(
    (postId: string, dbLikes: number, likedByMe: boolean) => {
      setPosts((prev) =>
        prev.map((post) =>
          post.id === postId ? { ...post, dbLikes, likedByMe } : post
        )
      );
    },
    []
  );

  const handleSaveChange = useCallback(
    (postId: string, savedByMe: boolean) => {
      setPosts((prev) =>
        prev.map((post) =>
          post.id === postId ? { ...post, savedByMe } : post
        )
      );
    },
    []
  );

  const { ref, loading, reset } = useDataFetch({ fetchData });

  useEffect(() => {
    if (tag) {
      reset();
      setPosts([]);
    }
  }, [tag, reset]);

  useEffect(() => {
    if (posts.length > 0) {
      document.getElementById("tag-focus")?.focus;
    }
  }, [posts.length]);

  const handleClick = useCallback<React.MouseEventHandler<HTMLSpanElement>>(
    (event) => {
      event.preventDefault();
      const value = event.currentTarget.innerText;

      if (value === "clean filter") {
        setTag("");
        reset();
        setPosts([]);

        return;
      }

      setTag(value);
    },
    [reset]
  );

  return (
    <main id="main" className={AlbertSans.className}>
      <Tags isSelectedTag={!!tag} onClick={handleClick} />
      <ListOfPosts
        items={posts}
        loading={loading}
        ref={ref}
        onLikeChange={handleLikeChange}
        onSaveChange={handleSaveChange}
      />
    </main>
  );
}

export default Home;
