import { forwardRef, ForwardedRef, useMemo } from "react";

import { Post } from "@/types/Post";
import PostCard from "@components/postCard";
import Loader from "@components/loader";
import NoResultsFound from "@components/noResultsFound";
import { useMediaQuery } from "@hooks/useMediaQuery";

import styles from "./style.module.css";

interface ListOfPostsProps {
  items: Array<Post>;
  loading: boolean;
  activeTag?: string;
  onClearFilter?: () => void;
  onSelectTag?: (tag: string) => void;
  onLikeChange?: (postId: string, dbLikes: number, likedByMe: boolean) => void;
  onSaveChange?: (postId: string, savedByMe: boolean) => void;
}

const ListOfPosts = forwardRef(function (
  props: ListOfPostsProps,
  ref: ForwardedRef<HTMLDivElement>
) {
  const {
    items,
    loading,
    activeTag,
    onClearFilter,
    onSelectTag,
    onLikeChange,
    onSaveChange,
  } = props;

  const isSm = useMediaQuery("(max-width: 640px)");
  const isLg = useMediaQuery("(max-width: 1024px)");
  const isXl = useMediaQuery("(max-width: 1440px)");
  const columnCount = isSm ? 1 : isLg ? 2 : isXl ? 4 : 5;

  const isEmpty = items.length < 1 && !loading;

  const columns = useMemo(() => {
    const cols: Post[][] = Array.from({ length: columnCount }, () => []);
    items.forEach((post, index) => {
      cols[index % columnCount].push(post);
    });
    return cols;
  }, [items, columnCount]);

  return (
    <section className={styles.wrapper} aria-label="Publicaciones">
      {isEmpty ? (
        <NoResultsFound
          tag={activeTag}
          onClearFilter={onClearFilter}
          onSelectTag={onSelectTag}
        />
      ) : (
        <div
          className={styles.masonry}
          style={{ gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))` }}
        >
          {columns.map((col, colIndex) => (
            <div key={colIndex} className={styles.column}>
              {col.map((post) => (
                <PostCard
                  key={post.id}
                  {...post}
                  onLikeChange={onLikeChange}
                  onSaveChange={onSaveChange}
                />
              ))}
            </div>
          ))}
        </div>
      )}
      <div ref={ref} className={styles.loader}>
        {loading && <Loader />}
      </div>
    </section>
  );
});

ListOfPosts.displayName = "ListOfPosts";

export default ListOfPosts;
