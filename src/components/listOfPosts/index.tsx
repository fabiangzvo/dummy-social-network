import {
  forwardRef,
  ForwardedRef,
  useCallback,
  useMemo,
  useState,
} from "react";
import moment from "moment";

import { Post } from "@/types/Post";
import PostCard from "@components/postCard";
import Comments from "@components/comments";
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
  ref: ForwardedRef<HTMLDivElement>,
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

  const [activePostId, setActivePostId] = useState<string | null>(null);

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

  const activeIndex = useMemo(
    () =>
      activePostId ? items.findIndex((p) => p.id === activePostId) : -1,
    [activePostId, items],
  );

  const activePost = activeIndex >= 0 ? items[activeIndex] : null;

  const handleOpenPost = useCallback((postId: string) => {
    setActivePostId(postId);
  }, []);

  const handleClosePost = useCallback(() => {
    setActivePostId(null);
  }, []);

  const handlePrev = useCallback(() => {
    if (activeIndex > 0) {
      setActivePostId(items[activeIndex - 1].id);
    }
  }, [activeIndex, items]);

  const handleNext = useCallback(() => {
    if (activeIndex >= 0 && activeIndex < items.length - 1) {
      setActivePostId(items[activeIndex + 1].id);
    }
  }, [activeIndex, items]);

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
          style={{
            gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
          }}
        >
          {columns.map((col, colIndex) => (
            <div key={colIndex} className={styles.column}>
              {col.map((post) => (
                <PostCard
                  key={post.id}
                  {...post}
                  onOpenPost={handleOpenPost}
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

      {activePost && (
        <Comments
          isOpen
          onClose={handleClosePost}
          postId={activePost.id}
          image={activePost.image}
          description={activePost.text}
          name={`${activePost.owner?.firstName || ""} ${activePost.owner?.lastName || ""}`.trim()}
          photo={activePost.owner?.picture || ""}
          publishedAt={`Published: ${moment(activePost.publishDate).format("DD MMMM YYYY ")}`}
          tags={activePost.tags}
          likes={activePost.likes}
          initialLiked={Boolean(activePost.likedByMe)}
          initialSaved={Boolean(activePost.savedByMe)}
          ownerId={activePost.owner?.id || ""}
          hasPrev={activeIndex > 0}
          hasNext={activeIndex < items.length - 1}
          onPrev={handlePrev}
          onNext={handleNext}
          onLikeChange={(nextLikes, nextLiked) =>
            onLikeChange?.(activePost.id, nextLikes, nextLiked)
          }
          onSaveChange={(nextSaved) =>
            onSaveChange?.(activePost.id, nextSaved)
          }
          onPostDeleted={handleClosePost}
        />
      )}
    </section>
  );
});

ListOfPosts.displayName = "ListOfPosts";

export default ListOfPosts;
