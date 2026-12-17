import { memo, useCallback, useMemo } from "react";
import Image from "next/image";
import { useRouter } from "next/router";
import { FaHeart, FaRegHeart } from "react-icons/fa";
import moment from "moment";
import { Avatar, useDisclosure } from "@chakra-ui/react";
import cs from "classnames";

import { Post } from "@/types/Post";
import Comments from "@components/comments";

import styles from "./style.module.css";

interface PostCardProps extends Post {
  className?: string;
  likedByMe?: boolean;
  savedByMe?: boolean;
  onOpenPost?: (postId: string) => void;
  onLikeChange?: (postId: string, likes: number, likedByMe: boolean) => void;
  onSaveChange?: (postId: string, savedByMe: boolean) => void;
}

function PostCard(props: PostCardProps) {
  const {
    text,
    image,
    likes,
    owner,
    publishDate,
    tags,
    id,
    className,
    likedByMe = false,
    savedByMe = false,
    onOpenPost,
    onLikeChange,
    onSaveChange,
  } = props;

  const handleLikeChange = useCallback(
    (nextLikes: number, nextLiked: boolean) => {
      onLikeChange?.(id, nextLikes, nextLiked);
    },
    [id, onLikeChange]
  );

  const handleSaveChange = useCallback(
    (nextSaved: boolean) => {
      onSaveChange?.(id, nextSaved);
    },
    [id, onSaveChange]
  );

  const router = useRouter();
  const { isOpen, onToggle, onClose } = useDisclosure();

  const handleCardClick = useCallback(() => {
    if (onOpenPost) {
      onOpenPost(id);
    } else {
      onToggle();
    }
  }, [id, onOpenPost, onToggle]);

  const fullName = useMemo(
    () => `${owner.firstName} ${owner.lastName}`,
    [owner.firstName, owner.lastName]
  );

  const publish = useMemo(
    () =>
      isOpen
        ? `Published: ${moment(publishDate).format("DD MMMM YYYY ")}`
        : "",
    [isOpen, publishDate]
  );

  return (
    <>
      <article
        className={cs(styles.tile, className)}
        onClick={handleCardClick}
      >
        <Image
          className={styles.image}
          src={image}
          width={400}
          height={500}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1440px) 25vw, 20vw"
          alt={text}
        />

        <div className={styles.overlay}>
          <button
            type="button"
            className={styles.authorButton}
            onClick={(e) => {
              e.stopPropagation();
              router.push(`/profile/${owner.id}`);
            }}
          >
            <Avatar size="xs" name={fullName} src={owner.picture} />
            <span className={styles.authorName}>{owner.firstName}</span>
          </button>

          <span className={styles.likes}>
            {likedByMe ? (
              <FaHeart color="#FF5A4E" aria-hidden="true" />
            ) : (
              <FaRegHeart aria-hidden="true" />
            )}
            <span>{likes}</span>
          </span>
        </div>
      </article>

      {isOpen && (
        <Comments
          isOpen={isOpen}
          onClose={onClose}
          postId={id}
          image={image}
          description={text}
          name={fullName}
          photo={owner.picture}
          publishedAt={publish}
          tags={tags}
          likes={likes}
          initialLiked={likedByMe}
          initialSaved={savedByMe}
          ownerId={owner.id}
          onLikeChange={handleLikeChange}
          onSaveChange={handleSaveChange}
        />
      )}
    </>
  );
}

export default memo(PostCard);
