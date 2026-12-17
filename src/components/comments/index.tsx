import {
  FormEvent,
  MouseEvent as ReactMouseEvent,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  WheelEvent,
} from "react";
import ImageComponent from "next/image";
import { useRouter } from "next/router";
import { Poppins } from "next/font/google";
import moment from "moment";
import {
  Avatar,
  Box,
  Button,
  Flex,
  IconButton,
  Menu,
  MenuButton,
  MenuItem,
  MenuList,
  Portal,
  useToast,
} from "@chakra-ui/react";
import {
  TbArrowsMaximize,
  TbArrowLeft,
  TbArrowUp,
  TbBookmark,
  TbBookmarkFilled,
  TbBrandWhatsapp,
  TbChevronLeft,
  TbChevronRight,
  TbDots,
  TbEdit,
  TbHeart,
  TbHeartFilled,
  TbLink,
  TbShare3,
  TbTrash,
  TbX,
  TbZoomIn,
  TbZoomOut,
  TbZoomReset,
} from "react-icons/tb";

import Modal from "@components/modal";
import { AuthContext } from "@context/AuthContext";
import { getCommentsByPost } from "@api/comment";
import {
  addComment,
  deleteComment,
  deletePost,
  getMe,
  likePost,
  savePost,
  sharePost,
  unlikePost,
  unsavePost,
  updatePost,
} from "@api/social";
import { deletePostImageByUrl } from "@shared/firebase";
import useDataFetch from "@hooks/useDataFetch";
import { FetchDataInterface } from "@/types/Paginate";
import { CommentList } from "@/types/Comments";
import Loader from "@components/loader";

import styles from "./style.module.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

let cachedViewerPromise: Promise<{ id: string; dummyUserId: string } | null> | null =
  null;

function getCachedViewer() {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (!window.localStorage.getItem("token")) return Promise.resolve(null);
  if (!cachedViewerPromise) {
    cachedViewerPromise = getMe()
      .then((me) =>
        me ? { id: String(me.id || ""), dummyUserId: String(me.dummyUserId || "") } : null,
      )
      .catch(() => {
        cachedViewerPromise = null;
        return null;
      });
  }
  return cachedViewerPromise;
}

interface CommentsProps {
  onClose: () => void;
  isOpen: boolean;
  asPage?: boolean;
  postId: string;
  image: string;
  description: string;
  name: string;
  photo: string;
  publishedAt: string;
  tags?: string[];
  likes?: number;
  initialLiked?: boolean;
  initialSaved?: boolean;
  ownerId?: string;
  hasPrev?: boolean;
  hasNext?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
  onLikeChange?: (likes: number, likedByMe: boolean) => void;
  onSaveChange?: (savedByMe: boolean) => void;
  onPostDeleted?: () => void;
}

interface CommentsPanelProps extends CommentsProps {
  onOpenLightbox: () => void;
}

function CommentsPanel(props: CommentsPanelProps) {
  const {
    onClose,
    asPage = false,
    postId,
    image,
    description,
    name,
    photo,
    publishedAt,
    tags = [],
    likes = 0,
    initialLiked = false,
    initialSaved = false,
    ownerId = "",
    hasPrev = false,
    hasNext = false,
    onPrev,
    onNext,
    onLikeChange,
    onSaveChange,
    onPostDeleted,
    onOpenLightbox,
  } = props;

  const router = useRouter();
  const toast = useToast();
  const { isAuthenticated } = useContext(AuthContext);

  const [viewer, setViewer] = useState<{
    id: string;
    dummyUserId: string;
  } | null>(null);

  const [comments, setComments] = useState([] as CommentList);
  const [liked, setLiked] = useState(initialLiked);
  const [saved, setSaved] = useState(initialSaved);
  const [likeCount, setLikeCount] = useState(likes);
  const [currentTitle, setCurrentTitle] = useState(description);
  const [currentTags, setCurrentTags] = useState<string[]>(tags);

  const [isEditingPost, setIsEditingPost] = useState(false);
  const [editTitle, setEditTitle] = useState(description);
  const [editTagInput, setEditTagInput] = useState("");
  const [editTags, setEditTags] = useState<string[]>(tags);
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeletePost, setConfirmDeletePost] = useState(false);
  const [deletingPost, setDeletingPost] = useState(false);
  const [deletingCommentIds, setDeletingCommentIds] = useState<
    Record<string, boolean>
  >({});

  const [message, setMessage] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getCachedViewer().then((me) => {
      if (!cancelled) setViewer(me);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const isPostOwner = Boolean(
    viewer?.dummyUserId && ownerId && viewer.dummyUserId === ownerId,
  );

  const handleToggleLike = useCallback(async () => {
    if (!isAuthenticated) return;
    const next = !liked;
    const prevCount = likeCount;
    const optimisticCount = Math.max(0, prevCount + (next ? 1 : -1));
    setLiked(next);
    setLikeCount(optimisticCount);
    onLikeChange?.(optimisticCount, next);

    try {
      const res = next ? await likePost(postId) : await unlikePost(postId);
      if (typeof res?.likes === "number") {
        setLikeCount(res.likes);
        onLikeChange?.(res.likes, next);
      }
    } catch {
      setLiked(!next);
      setLikeCount(prevCount);
      onLikeChange?.(prevCount, !next);
      toast({
        title: "No se pudo actualizar el me gusta",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  }, [isAuthenticated, likeCount, liked, onLikeChange, postId, toast]);

  const handleToggleSave = useCallback(async () => {
    if (!isAuthenticated) return;
    const next = !saved;
    setSaved(next);
    onSaveChange?.(next);

    try {
      if (next) {
        await savePost(postId);
      } else {
        await unsavePost(postId);
      }
    } catch {
      setSaved(!next);
      onSaveChange?.(!next);
      toast({
        title: "No se pudo guardar la publicación",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  }, [isAuthenticated, onSaveChange, postId, saved, toast]);

  const handleShare = useCallback(
    async (channel: "link" | "whatsapp") => {
      const shareUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}/post/${postId}`
          : `/post/${postId}`;
      const shareText = `${currentTitle || "Mira esta foto"} en Luma`;

      if (isAuthenticated) {
        sharePost(postId, channel).catch(() => {});
      }

      if (channel === "link") {
        try {
          await navigator.clipboard.writeText(shareUrl);
          toast({
            title: "Enlace copiado",
            description: "Listo para compartir.",
            status: "success",
            duration: 2500,
          });
        } catch {
          toast({
            title: shareUrl,
            status: "info",
            duration: 4000,
          });
        }
        return;
      }

      if (channel === "whatsapp") {
        window.open(
          `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`,
          "_blank",
          "noopener,noreferrer",
        );
      }
    },
    [isAuthenticated, postId, currentTitle, toast],
  );

  const handleStartEdit = () => {
    setEditTitle(currentTitle);
    setEditTags(currentTags);
    setEditTagInput("");
    setIsEditingPost(true);
  };

  const handleAddEditTag = (raw: string) => {
    const clean = raw.replace(/^#/, "").trim().toLowerCase();
    if (!clean) return;
    setEditTags((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setEditTagInput("");
  };

  const handleSavePostEdit = async () => {
    const cleanText = editTitle.trim();
    if (cleanText.length < 6 || cleanText.length > 50) {
      toast({
        title: "Título inválido",
        description: "Debe tener entre 6 y 50 caracteres.",
        status: "warning",
        duration: 3000,
      });
      return;
    }

    setSavingEdit(true);
    try {
      const pendingTag = editTagInput.replace(/^#/, "").trim().toLowerCase();
      const finalTags =
        pendingTag && !editTags.includes(pendingTag)
          ? [...editTags, pendingTag]
          : editTags;

      const updated = await updatePost(postId, {
        text: cleanText,
        tags: finalTags,
      });
      setCurrentTitle(updated.text || cleanText);
      setCurrentTags(updated.tags || finalTags);
      setIsEditingPost(false);
      window.dispatchEvent(
        new CustomEvent("post:updated", { detail: updated }),
      );
      toast({
        title: "Publicación actualizada",
        status: "success",
        duration: 2500,
      });
    } catch {
      toast({
        title: "No se pudo actualizar la publicación",
        status: "error",
        duration: 3000,
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDeletePost = async () => {
    if (deletingPost) return;
    setDeletingPost(true);
    try {
      const res = await deletePost(postId);
      await deletePostImageByUrl(res.image || image);
      window.dispatchEvent(
        new CustomEvent("post:deleted", { detail: { postId } }),
      );
      toast({
        title: "Publicación eliminada",
        status: "success",
        duration: 2500,
      });
      onPostDeleted?.();
      onClose();
    } catch {
      toast({
        title: "No se pudo eliminar la publicación",
        status: "error",
        duration: 3000,
      });
    } finally {
      setDeletingPost(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    setDeletingCommentIds((prev) => ({ ...prev, [commentId]: true }));
    try {
      await deleteComment(commentId, postId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      toast({
        title: "Comentario eliminado",
        status: "success",
        duration: 2000,
      });
    } catch {
      toast({
        title: "No se pudo eliminar el comentario",
        status: "error",
        duration: 3000,
      });
    } finally {
      setDeletingCommentIds((prev) => {
        const copy = { ...prev };
        delete copy[commentId];
        return copy;
      });
    }
  };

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
    [postId],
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
    [message, postId, submitting, toast],
  );

  return (
    <div className={asPage ? `${styles.gx} ${styles.gxPage}` : styles.gx}>
      <div className={styles.stage}>
        {asPage && (
          <div className={styles.pageStageBar}>
            <button
              type="button"
              className={styles.backBtn}
              aria-label="Volver"
              onClick={onClose}
            >
              <TbArrowLeft size={16} aria-hidden="true" />
              <span>Volver</span>
            </button>
          </div>
        )}

        <div className={styles.imageBox}>
          <ImageComponent
            className={styles.image}
            src={image}
            width={900}
            height={900}
            sizes="(max-width: 768px) 100vw, 65vw"
            alt={currentTitle || postId}
            priority
            onClick={onOpenLightbox}
            style={{ cursor: "zoom-in" }}
          />

          {hasPrev && onPrev && (
            <button
              type="button"
              className={`${styles.stageNavBtn} ${styles.stageNavPrev}`}
              aria-label="Foto anterior"
              title="Anterior (←)"
              onClick={onPrev}
            >
              <TbChevronLeft size={20} aria-hidden="true" />
            </button>
          )}

          {hasNext && onNext && (
            <button
              type="button"
              className={`${styles.stageNavBtn} ${styles.stageNavNext}`}
              aria-label="Siguiente foto"
              title="Siguiente (→)"
              onClick={onNext}
            >
              <TbChevronRight size={20} aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            className={styles.zoomTrigger}
            aria-label="Abrir en pantalla completa con zoom"
            title="Pantalla completa y zoom"
            onClick={onOpenLightbox}
          >
            <TbArrowsMaximize size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <aside className={styles.sidebar}>
        <div className={styles.authorRow}>
          <button
            type="button"
            className={styles.authorTrigger}
            onClick={
              ownerId
                ? () => {
                    if (!asPage) onClose();
                    router.push(`/profile/${ownerId}`);
                  }
                : undefined
            }
          >
            <Avatar size="sm" name={name} src={photo} />
            <div className={styles.authorMeta}>
              <div className={styles.authorName}>{name}</div>
              <div className={styles.authorDate}>
                {publishedAt.replace("Published: ", "")}
              </div>
            </div>
          </button>

          <Flex align="center" gap={1} flexShrink={0}>
            {isPostOwner && (
              <Menu placement="bottom-end">
                <MenuButton
                  as={IconButton}
                  aria-label="Opciones de publicación"
                  icon={<TbDots size={17} aria-hidden="true" />}
                  size="sm"
                  variant="ghost"
                  isRound
                  color="var(--gx-muted)"
                  _hover={{ color: "var(--gx-fg)", bg: "whiteAlpha.100" }}
                />
                <MenuList
                  bg="var(--gx-panel)"
                  borderColor="var(--gx-line)"
                  minW="175px"
                  p={1.5}
                  borderRadius="12px"
                  fontSize="13px"
                >
                  <MenuItem
                    borderRadius="8px"
                    bg="transparent"
                    color="var(--gx-fg)"
                    icon={<TbEdit size={15} />}
                    _hover={{ bg: "whiteAlpha.100" }}
                    onClick={handleStartEdit}
                  >
                    Editar publicación
                  </MenuItem>
                  <MenuItem
                    borderRadius="8px"
                    bg="transparent"
                    color="#FF5A4E"
                    icon={<TbTrash size={15} />}
                    _hover={{ bg: "rgba(255, 90, 78, 0.12)" }}
                    onClick={() => setConfirmDeletePost(true)}
                  >
                    Eliminar publicación
                  </MenuItem>
                </MenuList>
              </Menu>
            )}

            {!asPage && (
              <IconButton
                type="button"
                aria-label="Cerrar"
                icon={<TbX size={18} aria-hidden="true" />}
                size="sm"
                variant="ghost"
                isRound
                color="var(--gx-muted)"
                onClick={onClose}
                _hover={{ color: "var(--gx-fg)", bg: "whiteAlpha.100" }}
              />
            )}
          </Flex>
        </div>

            {confirmDeletePost && (
              <Box
                mx="14px"
                mb="10px"
                p="10px"
                borderRadius="10px"
                border="1px solid rgba(255, 90, 78, 0.35)"
                bg="rgba(255, 90, 78, 0.1)"
              >
                <Box fontSize="12.5px" fontWeight={500} mb={2}>
                  ¿Eliminar esta publicación permanentemente?
                </Box>
                <Flex gap={2}>
                  <Button
                    type="button"
                    size="xs"
                    bg="#FF5A4E"
                    color="#ffffff"
                    borderRadius="full"
                    px={3}
                    isLoading={deletingPost}
                    onClick={handleConfirmDeletePost}
                    _hover={{ bg: "#e64a3e" }}
                  >
                    Sí, eliminar
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    borderRadius="full"
                    borderColor="var(--gx-line)"
                    color="var(--gx-fg)"
                    isDisabled={deletingPost}
                    onClick={() => setConfirmDeletePost(false)}
                  >
                    Cancelar
                  </Button>
                </Flex>
              </Box>
            )}

            {isEditingPost ? (
              <Box px="14px" pb="12px">
                <input
                  className={styles.composerInput}
                  style={{ width: "100%", marginBottom: "8px" }}
                  value={editTitle}
                  maxLength={50}
                  placeholder="Título (6-50 caracteres)"
                  onChange={(e) => setEditTitle(e.target.value)}
                />
                <input
                  className={styles.composerInput}
                  style={{ width: "100%", marginBottom: "8px" }}
                  value={editTagInput}
                  placeholder="Agregar etiqueta y presiona Enter"
                  onChange={(e) => setEditTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      handleAddEditTag(editTagInput);
                    }
                  }}
                />
                {editTags.length > 0 && (
                  <Flex gap={1.5} flexWrap="wrap" mb={2.5}>
                    {editTags.map((t) => (
                      <Box
                        as="button"
                        key={t}
                        type="button"
                        px={2}
                        py={0.5}
                        fontSize="11.5px"
                        borderRadius="full"
                        bg="rgba(255, 90, 78, 0.14)"
                        color="#FF5A4E"
                        onClick={() =>
                          setEditTags((prev) => prev.filter((x) => x !== t))
                        }
                      >
                        #{t} ×
                      </Box>
                    ))}
                  </Flex>
                )}
                <Flex gap={2}>
                  <Button
                    type="button"
                    size="xs"
                    bg="#FF5A4E"
                    color="#ffffff"
                    borderRadius="full"
                    px={3.5}
                    isLoading={savingEdit}
                    onClick={handleSavePostEdit}
                    _hover={{ bg: "#e64a3e" }}
                  >
                    Guardar
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    borderRadius="full"
                    borderColor="var(--gx-line)"
                    color="var(--gx-fg)"
                    isDisabled={savingEdit}
                    onClick={() => setIsEditingPost(false)}
                  >
                    Cancelar
                  </Button>
                </Flex>
              </Box>
            ) : (
              <>
                <div className={styles.postTitle}>{currentTitle}</div>

                {currentTags.length > 0 && (
                  <div className={styles.tags}>
                    {currentTags.map((tag) => (
                      <span key={tag} className={styles.tag}>
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}

            <div className={styles.actionsBar}>
              {isAuthenticated ? (
                <button
                  type="button"
                  className={
                    liked
                      ? `${styles.likeBtn} ${styles.likeBtnActive}`
                      : styles.likeBtn
                  }
                  aria-pressed={liked}
                  onClick={handleToggleLike}
                >
                  {liked ? (
                    <TbHeartFilled size={15} aria-hidden="true" />
                  ) : (
                    <TbHeart size={15} aria-hidden="true" />
                  )}
                  <span>{likeCount}</span>
                </button>
              ) : (
                <span className={styles.likeStatic} aria-label="Me gusta">
                  <TbHeart size={15} aria-hidden="true" />
                  <span>{likeCount}</span>
                </span>
              )}

              <Menu placement="bottom">
                <MenuButton
                  as={IconButton}
                  type="button"
                  icon={<TbShare3 size={16} aria-hidden="true" />}
                  variant="unstyled"
                  minW="32px"
                  w="32px"
                  h="32px"
                  display="inline-flex"
                  alignItems="center"
                  justifyContent="center"
                  className={styles.shareBtn}
                  aria-label="Compartir publicación"
                  title="Compartir"
                />
                <MenuList
                  bg="var(--gx-panel)"
                  borderColor="var(--gx-line)"
                  minW="190px"
                  p={1.5}
                  borderRadius="12px"
                  fontSize="13px"
                >
                  <MenuItem
                    borderRadius="8px"
                    bg="transparent"
                    color="var(--gx-fg)"
                    icon={<TbLink size={15} />}
                    _hover={{ bg: "whiteAlpha.100" }}
                    onClick={() => handleShare("link")}
                  >
                    Copiar enlace
                  </MenuItem>
                  <MenuItem
                    borderRadius="8px"
                    bg="transparent"
                    color="var(--gx-fg)"
                    icon={<TbBrandWhatsapp size={15} />}
                    _hover={{ bg: "whiteAlpha.100" }}
                    onClick={() => handleShare("whatsapp")}
                  >
                    WhatsApp
                  </MenuItem>
                </MenuList>
              </Menu>

              {isAuthenticated && (
                <button
                  type="button"
                  className={
                    saved
                      ? `${styles.saveBtn} ${styles.likeBtnActive}`
                      : styles.saveBtn
                  }
                  aria-label={saved ? "Quitar de guardados" : "Guardar"}
                  aria-pressed={saved}
                  onClick={handleToggleSave}
                >
                  {saved ? (
                    <TbBookmarkFilled size={15} aria-hidden="true" />
                  ) : (
                    <TbBookmark size={15} aria-hidden="true" />
                  )}
                </button>
              )}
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
                  const fullName =
                    [c.owner?.firstName, c.owner?.lastName]
                      .filter(Boolean)
                      .join(" ") || "Anónimo";
                  const isMyComment = Boolean(
                    viewer &&
                      c.owner?.id &&
                      (c.owner.id === viewer.dummyUserId ||
                        c.owner.id === viewer.id),
                  );
                  const canDeleteComment = isPostOwner || isMyComment;

                  return (
                    <div key={c.id} className={styles.commentRow}>
                      <Avatar
                        size="xs"
                        name={fullName}
                        src={c.owner?.picture}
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
                      {canDeleteComment && (
                        <button
                          type="button"
                          className={styles.deleteCommentBtn}
                          aria-label="Eliminar comentario"
                          title="Eliminar comentario"
                          disabled={Boolean(deletingCommentIds[c.id])}
                          onClick={() => handleDeleteComment(c.id)}
                        >
                          <TbTrash size={13} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={ref}>{loading && page !== 0 && <Loader />}</div>
            </div>

            {isAuthenticated ? (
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
                {formError && (
                  <div className={styles.composerError}>{formError}</div>
                )}
              </form>
            ) : (
              <div className={styles.composerGuest}>
                <span>Inicia sesión para dar me gusta, guardar o comentar.</span>
                <button
                  type="button"
                  className={styles.guestLoginBtn}
                  onClick={() => router.push("/")}
                >
                  Iniciar sesión
                </button>
              </div>
            )}
          </aside>
        </div>
  );
}

function Comments(props: CommentsProps) {
  const {
    isOpen,
    onClose,
    asPage = false,
    postId,
    image,
    description,
    hasPrev = false,
    hasNext = false,
    onPrev,
    onNext,
  } = props;

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragStartRef = useRef<{
    x: number;
    y: number;
    panX: number;
    panY: number;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tagName = target?.tagName?.toLowerCase();
      if (
        tagName === "input" ||
        tagName === "textarea" ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.key === "Escape" && lightboxOpen) {
        e.preventDefault();
        e.stopPropagation();
        setLightboxOpen(false);
        setZoom(1);
        setPan({ x: 0, y: 0 });
        return;
      }

      if (e.key === "ArrowLeft" && hasPrev && onPrev) {
        e.preventDefault();
        setZoom(1);
        setPan({ x: 0, y: 0 });
        onPrev();
      } else if (e.key === "ArrowRight" && hasNext && onNext) {
        e.preventDefault();
        setZoom(1);
        setPan({ x: 0, y: 0 });
        onNext();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, lightboxOpen, hasPrev, hasNext, onPrev, onNext]);

  const openLightbox = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setLightboxOpen(true);
  }, []);

  const adjustZoom = (delta: number) => {
    setZoom((prev) => {
      const next = Math.min(3, Math.max(1, Number((prev + delta).toFixed(2))));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handleWheelZoom = (e: WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    adjustZoom(e.deltaY < 0 ? 0.25 : -0.25);
  };

  const handleMouseDown = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    e.preventDefault();
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  const handleMouseMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (!dragStartRef.current || zoom <= 1) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan({
      x: dragStartRef.current.panX + dx,
      y: dragStartRef.current.panY + dy,
    });
  };

  const handleMouseUp = () => {
    dragStartRef.current = null;
  };

  const panel = (
    <CommentsPanel
      key={postId}
      {...props}
      onOpenLightbox={openLightbox}
    />
  );

  return (
    <>
      {asPage ? (
        <main className={`${styles.pageView} ${poppins.className}`}>
          {panel}
        </main>
      ) : (
        <Modal
          onClose={onClose}
          isOpen={isOpen}
          size="5xl"
          hideCloseButton
          bodyId={styles.modalBody}
          modalContentId={`${styles.modalContent} ${poppins.className}`}
        >
          {panel}
        </Modal>
      )}

      {lightboxOpen && (
        <Portal>
          <div
            className={`${styles.lightbox} ${poppins.className}`}
            onWheel={handleWheelZoom}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
          >
            <div className={styles.lightboxToolbar}>
              <button
                type="button"
                className={styles.lightboxToolBtn}
                aria-label="Alejar"
                onClick={() => adjustZoom(-0.5)}
              >
                <TbZoomOut size={18} aria-hidden="true" />
              </button>
              <span className={styles.lightboxZoomLabel}>
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                className={styles.lightboxToolBtn}
                aria-label="Acercar"
                onClick={() => adjustZoom(0.5)}
              >
                <TbZoomIn size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={styles.lightboxToolBtn}
                aria-label="Restablecer zoom"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
              >
                <TbZoomReset size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={styles.lightboxToolBtn}
                aria-label="Cerrar pantalla completa"
                onClick={() => setLightboxOpen(false)}
              >
                <TbX size={18} aria-hidden="true" />
              </button>
            </div>

            {hasPrev && onPrev && (
              <button
                type="button"
                className={`${styles.stageNavBtn} ${styles.stageNavPrev}`}
                aria-label="Foto anterior"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                  onPrev();
                }}
              >
                <TbChevronLeft size={24} aria-hidden="true" />
              </button>
            )}

            {hasNext && onNext && (
              <button
                type="button"
                className={`${styles.stageNavBtn} ${styles.stageNavNext}`}
                aria-label="Siguiente foto"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                  onNext();
                }}
              >
                <TbChevronRight size={24} aria-hidden="true" />
              </button>
            )}

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image}
              alt={description || postId}
              className={styles.lightboxImage}
              draggable={false}
              onDoubleClick={() => {
                if (zoom > 1) {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                } else {
                  setZoom(2);
                }
              }}
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                cursor: zoom > 1 ? "grab" : "zoom-in",
              }}
            />
          </div>
        </Portal>
      )}
    </>
  );
}

export default Comments;
