import { forwardRef, ForwardedRef, useMemo } from "react";

import { Post } from "@/types/Post";
import PostCard from "@components/postCard";
import Loader from "@components/loader";
import NoResultsFound from "@components/noResultsFound";

import styles from "./style.module.css";

interface ListOfPostsProps {
  items: Array<Post>;
  loading: boolean;
}

const ListOfPosts = forwardRef(function (
  props: ListOfPostsProps,
  ref: ForwardedRef<HTMLDivElement>
) {
  const { items, loading } = props;

  const isEmpty = items.length < 1 && !loading;

  const posts = useMemo(
    () => items.map((post) => <PostCard key={post.id} {...post} />),
    [items]
  );

  return (
    <section className={styles.wrapper} aria-label="Publicaciones">
      {isEmpty ? (
        <NoResultsFound />
      ) : (
        <div className={styles.masonry}>{posts}</div>
      )}
      <div ref={ref} className={styles.loader}>
        {loading && <Loader />}
      </div>
    </section>
  );
});

ListOfPosts.displayName = "ListOfPosts";

export default ListOfPosts;
