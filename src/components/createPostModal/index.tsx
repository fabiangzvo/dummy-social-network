import {
  ChangeEvent,
  DragEvent,
  FormEvent,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Poppins } from "next/font/google";
import { Avatar, useToast } from "@chakra-ui/react";
import {
  TbCalendar,
  TbHeart,
  TbPhotoUp,
  TbSend,
  TbX,
} from "react-icons/tb";
import _get from "lodash.get";

import Modal from "@components/modal";
import { UserInfoContext } from "@context/googleUserInfo";
import { uploadPostImage } from "@shared/firebase";
import { createPost } from "@api/social";

import styles from "./style.module.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

const SUGGESTED_TAGS = ["dog", "cat", "animal", "nature", "puppy", "husky"];
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

interface CreatePostModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function CreatePostModal({ isOpen, onClose }: CreatePostModalProps) {
  const { user } = useContext(UserInfoContext);
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  const [title, setTitle] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const picture = useMemo(() => {
    if (!user) return "";
    return (_get(user, "picture.data.url", "") ||
      _get(user, "picture", "")) as string;
  }, [user]);

  useEffect(() => {
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  const resetForm = useCallback(() => {
    setFile(null);
    setPreviewUrl("");
    setUrlInput("");
    setIsDragging(false);
    setTitle("");
    setTagInput("");
    setTags([]);
  }, []);

  const handleClose = useCallback(() => {
    if (submitting) return;
    resetForm();
    onClose();
  }, [onClose, resetForm, submitting]);

  const handleFileSelected = useCallback(
    (selected: File | undefined) => {
      if (!selected) return;
      if (!ALLOWED_TYPES.has(selected.type)) {
        toast({
          title: "Formato no válido",
          description: "Usa una imagen JPG, PNG o WebP.",
          status: "warning",
          duration: 3500,
          isClosable: true,
        });
        return;
      }
      if (selected.size > MAX_SIZE_BYTES) {
        toast({
          title: "Imagen muy pesada",
          description: "El tamaño máximo permitido es 5 MB.",
          status: "warning",
          duration: 3500,
          isClosable: true,
        });
        return;
      }
      setFile(selected);
      setUrlInput("");
    },
    [toast]
  );

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragging(false);
      handleFileSelected(e.dataTransfer.files?.[0]);
    },
    [handleFileSelected]
  );

  const handleUseUrl = useCallback(() => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error("invalid protocol");
      }
      setFile(null);
      setPreviewUrl(trimmed);
    } catch {
      toast({
        title: "URL inválida",
        description: "Ingresa una URL válida que empiece con https://",
        status: "warning",
        duration: 3500,
        isClosable: true,
      });
    }
  }, [toast, urlInput]);

  const addTag = useCallback((raw: string) => {
    const clean = raw.replace(/^#/, "").trim().toLowerCase();
    if (!clean) return;
    setTags((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setTagInput("");
  }, []);

  const removeTag = useCallback((target: string) => {
    setTags((prev) => prev.filter((t) => t !== target));
  }, []);

  const handlePublish = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      const trimmedTitle = title.trim();

      if (!file && !previewUrl) {
        toast({
          title: "Falta la imagen",
          description: "Sube una foto o pega una URL primero.",
          status: "warning",
          duration: 3500,
          isClosable: true,
        });
        return;
      }

      if (trimmedTitle.length < 6 || trimmedTitle.length > 50) {
        toast({
          title: "Título inválido",
          description: "El título debe tener entre 6 y 50 caracteres.",
          status: "warning",
          duration: 3500,
          isClosable: true,
        });
        return;
      }

      if (submitting) return;
      setSubmitting(true);

      try {
        const imageUrl = file ? await uploadPostImage(file) : previewUrl;
        const created = await createPost({
          text: trimmedTitle,
          image: imageUrl,
          tags,
        });

        window.dispatchEvent(
          new CustomEvent("post:created", { detail: created })
        );

        toast({
          title: "Publicación creada",
          status: "success",
          duration: 3000,
          isClosable: true,
        });

        resetForm();
        onClose();
      } catch {
        toast({
          title: "No se pudo publicar",
          description: "Verifica tu conexión o configuración e intenta de nuevo.",
          status: "error",
          duration: 4500,
          isClosable: true,
        });
      } finally {
        setSubmitting(false);
      }
    },
    [file, onClose, previewUrl, resetForm, submitting, tags, title, toast]
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      hideCloseButton
      size="4xl"
      modalContentId={`${styles.modalContent} ${poppins.className}`}
      bodyId={styles.modalBody}
    >
      <form className={styles.layout} onSubmit={handlePublish}>
        <div className={styles.mediaPane}>
          <div
            className={
              isDragging
                ? `${styles.dropzone} ${styles.dropzoneActive}`
                : styles.dropzone
            }
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                handleFileSelected(e.target.files?.[0])
              }
            />

            {previewUrl ? (
              <div className={styles.previewWrap}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Vista previa de la publicación"
                  className={styles.previewImg}
                />
                <button
                  type="button"
                  className={styles.changeBtn}
                  onClick={() => {
                    setFile(null);
                    setPreviewUrl("");
                  }}
                >
                  Cambiar foto
                </button>
              </div>
            ) : (
              <>
                <div className={styles.iconCircle} aria-hidden="true">
                  <TbPhotoUp size={26} />
                </div>
                <p className={styles.dropTitle}>Arrastra tu foto aquí</p>
                <p className={styles.dropSub}>
                  o{" "}
                  <button
                    type="button"
                    className={styles.pickLink}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    selecciónala desde tu equipo
                  </button>
                </p>
                <p className={styles.dropHint}>JPG, PNG o WebP · máximo 5 MB</p>

                <div className={styles.orRow}>
                  <span className={styles.orLine} />
                  <span className={styles.orText}>o</span>
                  <span className={styles.orLine} />
                </div>

                <div className={styles.urlRow}>
                  <input
                    type="url"
                    className={styles.urlInput}
                    placeholder="Pega la URL de una imagen"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleUseUrl();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className={styles.useUrlBtn}
                    onClick={handleUseUrl}
                  >
                    Usar
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        <div className={styles.sidebar}>
          <div className={styles.header}>
            <Avatar size="sm" name={user?.name || "Usuario"} src={picture} />
            <div className={styles.headerMeta}>
              <div className={styles.authorName}>{user?.name || "Usuario"}</div>
              <div className={styles.authorSub}>Nueva publicación</div>
            </div>
            <button
              type="button"
              className={styles.closeBtn}
              aria-label="Cerrar"
              onClick={handleClose}
            >
              <TbX size={18} aria-hidden="true" />
            </button>
          </div>

          <div className={styles.titleBlock}>
            <textarea
              className={styles.titleInput}
              placeholder="Escribe un título para tu foto"
              maxLength={50}
              rows={2}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <div className={styles.counter}>{title.length}/50</div>
          </div>

          <div className={styles.tagInputRow}>
            <span className={styles.hashIcon} aria-hidden="true">
              #
            </span>
            <input
              type="text"
              className={styles.tagInput}
              placeholder="Agregar etiqueta"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") {
                  e.preventDefault();
                  addTag(tagInput);
                }
              }}
            />
          </div>

          {tags.length > 0 && (
            <div className={styles.selectedTags}>
              {tags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={styles.selectedTagChip}
                  onClick={() => removeTag(tag)}
                >
                  <span>#{tag}</span>
                  <TbX size={12} aria-hidden="true" />
                </button>
              ))}
            </div>
          )}

          <div className={styles.suggestedBlock}>
            <div className={styles.suggestedLabel}>Sugeridas</div>
            <div className={styles.suggestedGrid}>
              {SUGGESTED_TAGS.filter((t) => !tags.includes(t)).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={styles.suggestedChip}
                  onClick={() => addTag(tag)}
                >
                  + {tag}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.footer}>
            <div className={styles.metaHint}>
              <TbHeart size={14} aria-hidden="true" />
              <span>0 ·</span>
              <TbCalendar size={14} aria-hidden="true" />
              <span>Se fecha al publicar</span>
            </div>

            <button
              type="submit"
              className={styles.publishBtn}
              disabled={submitting}
            >
              <TbSend size={16} aria-hidden="true" />
              <span>{submitting ? "Publicando..." : "Publicar"}</span>
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export default CreatePostModal;
