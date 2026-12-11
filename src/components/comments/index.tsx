import { FormEvent, useCallback, useState } from "react";
import ImageComponent from "next/image";
import { Poppins } from "next/font/google";
import moment from "moment";
import { Avatar, useDisclosure, useToast } from "@chakra-ui/react";
import { TbArrowUp, TbHeart } from "react-icons/tb";

import Modal from "@components/modal";
import { getCommentsByPost } from "@api/comment";
import { addComment } from "@api/social";
import useDataFetch from "@hooks/useDataFetch";
import { FetchDataInterface } from "@/types/Paginate";
import { CommentList } from "@/types/Comments";
import UserInfo from "@components/userInfo";
import Loader from "@components/loader";

import styles from "./style.module.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

interface CommentsProps {
  onClose: () => void;
  isOpen: boolean;
  postId: string;
  image: string;
  description: string;
  name: string;
  photo: string;
  publishedAt: string;
  tags?: string[];
  likes?: number;
  ownerId?: string;
}

function Comments(props: CommentsProps) {
  const {
    isOpen,
    onClose,
    postId,
    image,
    description,
    name,
    photo,
    publishedAt,
    tags = [],
    likes = 0,
    ownerId = "",
  } = props;

  const [comments, setComments] = useState([] as CommentList);
  const [liked, setLiked] = useState(false);
  const [message, setMessage] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const toast = useToast();
  const {
    isOpen: isUserOpen,
    onOpen: onUserOpen,
    onClose: onUserClose,
  } = useDisclosure();

  const fetchData = useCallback(
    async ({ page }: FetchDataInterface) => {
      const {
        data,
        total,
        page: currentPage,
      } = await getCommentsByPost({
        postId,
        page,
      });

      setComments((prev) => [...prev, ...data]);

      return { total, page: currentPage };
    },
    [postId]
  );

  const { ref, loading, page } = useDataFetch({ fetchData });

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      const trimmed = message.trim();
      if (!trimmed) {
        setFormError("Escribe algo primero");
        return;
      }
      if (submitting) return;

      try {
        setSubmitting(true);
        setFormError("");
        const created = await addComment(postId, trimmed);
        setComments((prev) => [created, ...prev]);
        setMessage("");
      } catch {
        toast({
          title: "No se pudo enviar el comentario",
          status: "error",
          duration: 4000,
          isClosable: true,
        });
      } finally {
        setSubmitting(false);
      }
    },
    [message, postId, submitting, toast]
  );

  return (
    <>
      <Modal
        onClose={onClose}
        isOpen={isOpen}
        size="5xl"
        bodyId={styles.modalBody}
        modalContentId={`${styles.modalContent} ${poppins.className}`}
      >
        <div className={styles.gx}>
          <div className={styles.stage}>
            <div className={styles.imageBox}>
              <ImageComponent
                className={styles.image}
                src={image}
                width={900}
                height={900}
                sizes="(max-width: 768px) 100vw, 65vw"
                alt={description || postId}
                priority
              />
            </div>
          </div>

          <aside className={styles.sidebar}>
            <div className={styles.authorRow}>
              <button
                type="button"
                className={styles.authorTrigger}
                onClick={ownerId ? onUserOpen : undefined}
              >
                <Avatar size="sm" name={name} src={photo} />
                <div className={styles.authorMeta}>
                  <div className={styles.authorName}>{name}</div>
                  <div className={styles.authorDate}>
                    {publishedAt.replace("Published: ", "")}
                  </div>
                </div>
              </button>
            </div>

            <div className={styles.postTitle}>{description}</div>

            {tags.length > 0 && (
              <div className={styles.tags}>
                {tags.map((tag) => (
                  <span key={tag} className={styles.tag}>
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            <div className={styles.actionsBar}>
              <button
                type="button"
                className={
                  liked ? `${styles.likeBtn} ${styles.likeBtnActive}` : styles.likeBtn
                }
                onClick={() => setLiked((v) => !v)}
              >
                <TbHeart size={15} aria-hidden="true" />
                <span>{likes + (liked ? 1 : 0)}</span>
              </button>
            </div>

            <div className={styles.commentsLabel}>Comentarios</div>

            <div className={styles.thread}>
              {loading && page === 0 ? (
                <Loader />
              ) : comments.length === 0 ? (
                <div className={styles.emptyComments}>
                  Sin comentarios todavía.
                </div>
              ) : (
                comments.map((c) => {
                  const fullName = `${c.owner.firstName} ${c.owner.lastName}`;
                  return (
                    <div key={c.id} className={styles.commentRow}>
                      <Avatar
                        size="xs"
                        name={fullName}
                        src={c.owner.picture}
                      />
                      <div className={styles.commentBody}>
                        <span className={styles.commentAuthor}>
                          {fullName}
                        </span>{" "}
                        <span>{c.message}</span>
                        <div className={styles.commentDate}>
                          {moment(c.publishDate).format("DD MMM YYYY")}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={ref}>{loading && page !== 0 && <Loader />}</div>
            </div>

            <form className={styles.composer} onSubmit={handleSubmit}>
              <div className={styles.composerRow}>
                <input
                  className={styles.composerInput}
                  placeholder="Escribe un comentario"
                  value={message}
                  disabled={submitting}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (formError) setFormError("");
                  }}
                />
                <button
                  type="submit"
                  className={styles.sendBtn}
                  disabled={submitting}
                  aria-label="Enviar"
                >
                  <TbArrowUp size={16} aria-hidden="true" />
                </button>
              </div>
              {formError && <div className={styles.composerError}>{formError}</div>}
            </form>
          </aside>
        </div>
      </Modal>

      {ownerId && (
        <UserInfo isOpen={isUserOpen} onClose={onUserClose} userId={ownerId} />
      )}
    </>
  );
}

export default Comments;
