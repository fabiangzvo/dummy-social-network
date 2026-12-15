import { useRouter } from "next/router";
import { useDisclosure } from "@chakra-ui/react";
import { TbBell, TbCompass, TbHome, TbSquarePlus } from "react-icons/tb";

import UserOptions from "@components/userOptions";
import CreatePostModal from "@components/createPostModal";

import styles from "./style.module.css";

function Navbar() {
  const router = useRouter();
  const { isOpen, onOpen, onClose } = useDisclosure();

  const goHome = () => {
    if (router.pathname === "/") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      router.push("/");
    }
  };

  return (
    <aside className={styles.rail} aria-label="Navegación principal">
      <nav className={styles.navIcons}>
        <button
          type="button"
          className={
            router.pathname === "/"
              ? `${styles.navBtn} ${styles.navBtnActive}`
              : styles.navBtn
          }
          aria-label="Inicio"
          onClick={goHome}
        >
          <TbHome size={20} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={styles.navBtn}
          aria-label="Explorar"
          onClick={goHome}
        >
          <TbCompass size={20} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={styles.navBtn}
          aria-label="Crear publicación"
          onClick={onOpen}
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

      {isOpen && <CreatePostModal isOpen={isOpen} onClose={onClose} />}
    </aside>
  );
}

export default Navbar;
