import { TbPhotoSearch } from "react-icons/tb";

import styles from "./style.module.css";

const POPULAR_TAGS = ["dog", "animal", "golden retriever"];

interface ResultsNotFoundProps {
  tag?: string;
  onClearFilter?: () => void;
  onSelectTag?: (tag: string) => void;
}

function ResultsNotFound(props: ResultsNotFoundProps) {
  const { tag, onClearFilter, onSelectTag } = props;

  return (
    <div className={styles.container}>
      <div className={styles.iconCircle} aria-hidden="true">
        <TbPhotoSearch size={28} />
      </div>

      <h2 className={styles.title}>
        {tag ? (
          <>
            No encontramos nada para{" "}
            <span className={styles.tagHighlight}>#{tag}</span>
          </>
        ) : (
          "No encontramos publicaciones"
        )}
      </h2>

      <p className={styles.description}>
        Prueba con otra etiqueta o quita el filtro para ver todas las fotos.
      </p>

      {tag && onClearFilter && (
        <button
          type="button"
          className={styles.clearButton}
          onClick={onClearFilter}
        >
          Quitar filtro
        </button>
      )}

      {onSelectTag && (
        <div className={styles.popularSection}>
          <span className={styles.popularLabel}>Etiquetas populares</span>
          <div className={styles.popularTags}>
            {POPULAR_TAGS.map((popular) => (
              <button
                key={popular}
                type="button"
                className={styles.popularChip}
                onClick={() => onSelectTag(popular)}
              >
                #{popular}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default ResultsNotFound;
