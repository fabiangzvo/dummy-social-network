import { MouseEventHandler, useEffect, useMemo, useRef, useState } from "react";
import { TbSearch } from "react-icons/tb";

import Loader from "@components/loader";

import styles from "./style.module.css";

const POPULAR_TAGS = ["dog", "nature", "winter", "pet"];

interface ListOfTagsProps {
  items: Array<string>;
  loading: boolean;
  onClick?: MouseEventHandler<HTMLElement>;
  isSelectedTag?: boolean;
  selectedTag?: string;
  onApplyTag?: (tag: string) => void;
  onClose?: () => void;
}

function ListOfTags(props: ListOfTagsProps): JSX.Element {
  const {
    items,
    loading,
    selectedTag = "",
    onApplyTag,
    onClose,
  } = props;

  const [query, setQuery] = useState("");
  const [draftTag, setDraftTag] = useState(selectedTag);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftTag(selectedTag);
  }, [selectedTag]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const normalizedQuery = query.trim().toLowerCase();

  const { matches, popularList, otherList } = useMemo(() => {
    const sortAlphaFirst = (a: string, b: string) => {
      const aDigit = /^\d/.test(a);
      const bDigit = /^\d/.test(b);
      if (aDigit !== bDigit) return aDigit ? 1 : -1;
      return a.localeCompare(b);
    };

    const cleanItems = Array.from(new Set(items)).sort(sortAlphaFirst);
    const popularSet = new Set(POPULAR_TAGS);

    const matches = normalizedQuery
      ? cleanItems.filter((tag) => tag.toLowerCase().includes(normalizedQuery))
      : [];

    const popularList = POPULAR_TAGS.filter(
      (tag) => cleanItems.includes(tag) || items.length === 0
    );
    const otherList = cleanItems.filter((tag) => !popularSet.has(tag));

    return { matches, popularList, otherList };
  }, [items, normalizedQuery]);

  const handleApply = () => {
    onApplyTag?.(draftTag);
  };

  const renderSection = (title: string, list: string[]) => {
    if (list.length === 0) return null;
    return (
      <div className={styles.section}>
        <div className={styles.sectionTitle}>{title}</div>
        <div className={styles.chips}>
          {list.map((tag) => {
            const isActive = draftTag === tag;
            return (
              <button
                key={tag}
                type="button"
                className={
                  isActive ? `${styles.chip} ${styles.chipActive}` : styles.chip
                }
                aria-pressed={isActive}
                onClick={() => setDraftTag((prev) => (prev === tag ? "" : tag))}
              >
                #{tag}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className={styles.palette}>
      <div className={styles.searchBar}>
        <TbSearch className={styles.searchIcon} size={18} aria-hidden="true" />
        <input
          ref={inputRef}
          className={styles.input}
          placeholder="Busca etiquetas, personas o fotos"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleApply();
            }
          }}
        />
        <button
          type="button"
          className={styles.escBadge}
          onClick={onClose}
          aria-label="Cerrar búsqueda"
        >
          esc
        </button>
      </div>

      <div className={styles.results}>
        {loading ? (
          <div className={styles.loaderWrap}>
            <Loader />
          </div>
        ) : normalizedQuery ? (
          matches.length > 0 ? (
            renderSection("Resultados", matches)
          ) : (
            <div className={styles.empty}>
              Sin coincidencias. Prueba otra palabra.
            </div>
          )
        ) : (
          <>
            {renderSection("Populares", popularList)}
            {renderSection("Todas", otherList)}
          </>
        )}
      </div>

      <div className={styles.footer}>
        <span className={styles.status}>
          {draftTag ? `#${draftTag} seleccionada` : "↵ para aplicar"}
        </span>
        <button
          type="button"
          className={styles.clearBtn}
          onClick={() => {
            setDraftTag("");
            setQuery("");
          }}
        >
          Limpiar
        </button>
        <button
          type="button"
          className={styles.applyBtn}
          onClick={handleApply}
        >
          Aplicar
        </button>
      </div>
    </div>
  );
}

export default ListOfTags;
