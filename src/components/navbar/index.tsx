import { TbBell, TbCompass, TbHome, TbSquarePlus } from "react-icons/tb";

import UserOptions from "@components/userOptions";

import styles from "./style.module.css";

function Navbar() {
  return (
    <aside className={styles.rail} aria-label="Navegación principal">
      <div className={styles.brandDot} aria-hidden="true" />

      <nav className={styles.navIcons}>
        <button
          type="button"
          className={`${styles.navBtn} ${styles.navBtnActive}`}
          aria-label="Inicio"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        >
          <TbHome size={20} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={styles.navBtn}
          aria-label="Explorar"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        >
          <TbCompass size={20} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={styles.navBtn}
          aria-label="Crear publicación"
        >
          <TbSquarePlus size={20} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={styles.navBtn}
          aria-label="Notificaciones"
        >
          <TbBell size={20} aria-hidden="true" />
        </button>
      </nav>

      <div className={styles.railBottom}>
        <UserOptions compact />
      </div>
    </aside>
  );
}

export default Navbar;
