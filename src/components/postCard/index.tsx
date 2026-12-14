import { memo, useCallback, useMemo } from "react";
import Image from "next/image";
import { FaHeart, FaRegHeart } from "react-icons/fa";
import moment from "moment";
import { Avatar, useDisclosure } from "@chakra-ui/react";
import cs from "classnames";

import { Post } from "@/types/Post";
import Comments from "@components/comments";
import UserInfo from "@components/userInfo";

import styles from "./style.module.css";

interface PostCardProps extends Post {
  className?: string;
  dbLikes?: number;
  likedByMe?: boolean;
  savedByMe?: boolean;
  onLikeChange?: (postId: string, dbLikes: number, likedByMe: boolean) => void;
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
    dbLikes = 0,
    likedByMe = false,
    savedByMe = false,
    onLikeChange,
    onSaveChange,
  } = props;

  const handleLikeChange = useCallback(
    (nextDbLikes: number, nextLiked: boolean) => {
      onLikeChange?.(id, nextDbLikes, nextLiked);
    },
    [id, onLikeChange]
  );

  const handleSaveChange = useCallback(
    (nextSaved: boolean) => {
      onSaveChange?.(id, nextSaved);
    },
    [id, onSaveChange]
  );

  const { isOpen, onToggle, onClose } = useDisclosure();
  const {
    isOpen: isUserOpen,
    onOpen: onUserOpen,
    onClose: onUserClose,
  } = useDisclosure();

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
        onClick={onToggle}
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
              onUserOpen();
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
            <span>{likes + dbLikes}</span>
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
          initialDbLikes={dbLikes}
          initialLiked={likedByMe}
          initialSaved={savedByMe}
          ownerId={owner.id}
          onLikeChange={handleLikeChange}
          onSaveChange={handleSaveChange}
        />
      )}
      {isUserOpen && (
        <UserInfo isOpen={isUserOpen} onClose={onUserClose} userId={owner.id} />
      )}
    </>
  );
}

export default memo(PostCard);
