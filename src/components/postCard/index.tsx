import { useMemo } from "react";
import Image from "next/image";
import { FaRegHeart } from "react-icons/fa";
import moment from "moment";
import { Avatar, useDisclosure } from "@chakra-ui/react";
import cs from "classnames";

import { Post } from "@/types/Post";
import Comments from "@components/comments";
import UserInfo from "@components/userInfo";

import styles from "./style.module.css";

interface PostCardProps extends Post {
  className?: string;
}

function PostCard(props: PostCardProps) {
  const { text, image, likes, owner, publishDate, id, className } = props;

  const { isOpen, onToggle, onClose } = useDisclosure();
  const {
    isOpen: isUserOpen,
    onOpen: onUserOpen,
    onClose: onUserClose,
  } = useDisclosure();

  const { fullName, publish } = useMemo(() => {
    const fullName = `${owner.firstName} ${owner.lastName}`;
    const publish = `Published: ${moment(publishDate).format("DD MMMM YYYY ")}`;

    return { fullName, publish };
  }, [owner.firstName, owner.lastName, publishDate]);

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
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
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
            <FaRegHeart aria-hidden="true" />
            <span>{likes}</span>
          </span>
        </div>
      </article>

      <Comments
        isOpen={isOpen}
        onClose={onClose}
        postId={id}
        image={image}
        description={text}
        name={fullName}
        photo={owner.picture}
        publishedAt={publish}
      />
      <UserInfo isOpen={isUserOpen} onClose={onUserClose} userId={owner.id} />
    </>
  );
}

export default PostCard;
