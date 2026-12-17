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
  TbCamera,
  TbHeart,
  TbPhotoUp,
  TbRotateClockwise2,
  TbSend,
  TbSparkles,
  TbX,
} from "react-icons/tb";
import _get from "lodash.get";

import Modal from "@components/modal";
import { UserInfoContext } from "@context/googleUserInfo";
import { uploadPostImage } from "@shared/firebase";
import {
  AspectPreset,
  extractDominantPalette,
  extractExifFromFile,
  processImageForUpload,
} from "@shared/imageTools";
import { createPost, PostExifData } from "@api/social";

import styles from "./style.module.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

const SUGGESTED_TAGS = ["dog", "cat", "animal", "nature", "puppy", "husky"];
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_SIZE_BYTES = 12 * 1024 * 1024;
const ASPECT_OPTIONS: Array<{ value: AspectPreset; label: string }> = [
  { value: "original", label: "Original" },
  { value: "1:1", label: "1:1" },
  { value: "4:5", label: "4:5" },
  { value: "16:9", label: "16:9" },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

interface CreatePostModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function CreatePostModal({ isOpen, onClose }: CreatePostModalProps) {
  const { user } = useContext(UserInfoContext);
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [rawFile, setRawFile] = useState<File | null>(null);
  const [processedFile, setProcessedFile] = useState<File | null>(null);
  const [processedDims, setProcessedDims] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [rawExif, setRawExif] = useState<PostExifData | null>(null);
  const [aspect, setAspect] = useState<AspectPreset>("original");
  const [rotation, setRotation] = useState(0);
  const [processingImage, setProcessingImage] = useState(false);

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
    if (!rawFile) return;
    let cancelled = false;
    setProcessingImage(true);

    processImageForUpload(rawFile, { aspect, rotation })
      .then(({ file: webpFile, width, height }) => {
        if (cancelled) return;
        setProcessedFile(webpFile);
        setProcessedDims({ width, height });
        const nextUrl = URL.createObjectURL(webpFile);
        setPreviewUrl((prev) => {
          if (prev.startsWith("blob:")) URL.revokeObjectURL(prev);
          return nextUrl;
        });
      })
      .catch(() => {
        if (cancelled) return;
        setProcessedFile(rawFile);
        const fallbackUrl = URL.createObjectURL(rawFile);
        setPreviewUrl((prev) => {
          if (prev.startsWith("blob:")) URL.revokeObjectURL(prev);
          return fallbackUrl;
        });
      })
      .finally(() => {
        if (!cancelled) setProcessingImage(false);
      });

    return () => {
      cancelled = true;
    };
  }, [rawFile, aspect, rotation]);

  useEffect(() => {
    return () => {
      if (previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const resetForm = useCallback(() => {
    setRawFile(null);
    setProcessedFile(null);
    setProcessedDims(null);
    setRawExif(null);
    setAspect("original");
    setRotation(0);
    setPreviewUrl((prev) => {
      if (prev.startsWith("blob:")) URL.revokeObjectURL(prev);
      return "";
    });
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
    async (selected: File | undefined) => {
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
          description: "El tamaño máximo permitido es 12 MB.",
          status: "warning",
          duration: 3500,
          isClosable: true,
        });
        return;
      }
      setAspect("original");
      setRotation(0);
      setUrlInput("");
      setRawFile(selected);
      const exif = await extractExifFromFile(selected);
      setRawExif(exif);
    },
    [toast],
  );

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragging(false);
      handleFileSelected(e.dataTransfer.files?.[0]);
    },
    [handleFileSelected],
  );

  const handleUseUrl = useCallback(() => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error("invalid protocol");
      }
      setRawFile(null);
      setProcessedFile(null);
      setProcessedDims(null);
      setRawExif(null);
      setPreviewUrl((prev) => {
        if (prev.startsWith("blob:")) URL.revokeObjectURL(prev);
        return trimmed;
      });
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

      const uploadTarget = processedFile || rawFile;

      if (!uploadTarget && !previewUrl) {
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

      if (submitting || processingImage) return;
      setSubmitting(true);

      try {
        const [imageUrl, palette] = await Promise.all([
          uploadTarget
            ? uploadPostImage(uploadTarget)
            : Promise.resolve(previewUrl),
          extractDominantPalette(previewUrl, 5),
        ]);

        const exifPayload: PostExifData | null =
          rawExif || processedDims
            ? {
                ...(rawExif || {}),
                ...(processedDims
                  ? {
                      width: processedDims.width,
                      height: processedDims.height,
                    }
                  : {}),
              }
            : null;

        const created = await createPost({
          text: trimmedTitle,
          image: imageUrl,
          tags,
          exif: exifPayload,
          palette,
        });

        window.dispatchEvent(
          new CustomEvent("post:created", { detail: created }),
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
          description:
            "Verifica tu conexión o configuración e intenta de nuevo.",
          status: "error",
          duration: 4500,
          isClosable: true,
        });
      } finally {
        setSubmitting(false);
      }
    },
    [
      onClose,
      previewUrl,
      processedDims,
      processedFile,
      processingImage,
      rawExif,
      rawFile,
      resetForm,
      submitting,
      tags,
      title,
      toast,
    ],
  );

  const savedPercent =
    rawFile && processedFile && rawFile.size > processedFile.size
      ? Math.round((1 - processedFile.size / rawFile.size) * 100)
      : 0;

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
              <div className={styles.editorStage}>
                <div className={styles.previewBadgesRow}>
                  {processedFile && (
                    <span className={styles.webpBadge}>
                      <TbSparkles size={12} aria-hidden="true" />
                      <span>
                        WebP · {formatBytes(processedFile.size)}
                        {savedPercent > 0 ? ` (-${savedPercent}%)` : ""}
                      </span>
                    </span>
                  )}
                  {rawExif?.camera && (
                    <span className={styles.webpBadge}>
                      <TbCamera size={12} aria-hidden="true" />
                      <span>{rawExif.camera}</span>
                    </span>
                  )}
                </div>

                <div className={styles.previewWrap}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="Vista previa de la publicación"
                    className={styles.previewImg}
                    style={{ opacity: processingImage ? 0.65 : 1 }}
                  />
                </div>

                <div className={styles.editorToolbar}>
                  {rawFile && (
                    <>
                      <div className={styles.aspectGroup}>
                        {ASPECT_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            className={
                              aspect === opt.value
                                ? `${styles.aspectBtn} ${styles.aspectBtnActive}`
                                : styles.aspectBtn
                            }
                            onClick={() => setAspect(opt.value)}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        className={styles.toolIconBtn}
                        title="Rotar 90°"
                        aria-label="Rotar 90 grados"
                        onClick={() => setRotation((r) => (r + 90) % 360)}
                      >
                        <TbRotateClockwise2 size={15} aria-hidden="true" />
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    className={styles.changeBtnInline}
                    onClick={() => {
                      setRawFile(null);
                      setProcessedFile(null);
                      setProcessedDims(null);
                      setRawExif(null);
                      setPreviewUrl((prev) => {
                        if (prev.startsWith("blob:")) URL.revokeObjectURL(prev);
                        return "";
                      });
                    }}
                  >
                    Cambiar foto
                  </button>
                </div>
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
                <p className={styles.dropHint}>
                  JPG, PNG o WebP · optimización automática a WebP
                </p>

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
              <div className={styles.authorName}>
                {user?.name || "Usuario"}
              </div>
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
              disabled={submitting || processingImage}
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
