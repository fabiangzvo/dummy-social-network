import { useCallback, useMemo } from "react";
import { useRouter } from "next/router";
import { Tooltip, useColorMode, useDisclosure } from "@chakra-ui/react";
import {
  TbBell,
  TbCompass,
  TbHome,
  TbMoon,
  TbSquarePlus,
  TbSun,
} from "react-icons/tb";

import UserOptions from "@components/userOptions";
import CreatePostModal from "@components/createPostModal";

import styles from "./style.module.css";

const TOOLTIP_PROPS = {
  placement: "right" as const,
  hasArrow: true,
  openDelay: 200,
  gutter: 12,
  borderRadius: "md",
  px: "10px",
  py: "5px",
  fontSize: "xs",
  fontWeight: 500,
};

function Navbar() {
  const router = useRouter();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { colorMode, toggleColorMode } = useColorMode();
  const isDark = colorMode === "dark";
  const themeLabel = isDark ? "Modo claro" : "Modo oscuro";

  const navigateTo = useCallback(
    (path: string) => {
      if (router.pathname === path) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        router.push(path);
      }
    },
    [router],
  );

  const renderedNavItems = useMemo(() => {
    const navItems = [
      {
        label: "Inicio",
        icon: TbHome,
        active: router.pathname === "/",
        onClick: () => navigateTo("/"),
      },
      {
        label: "Explorar",
        icon: TbCompass,
        active: router.pathname === "/explore",
        onClick: () => navigateTo("/explore"),
      },
      {
        label: "Crear publicación",
        icon: TbSquarePlus,
        onClick: onOpen,
      },
      {
        label: "Notificaciones",
        icon: TbBell,
      },
    ];

    return navItems.map(({ label, icon: Icon, active, onClick }) => (
      <Tooltip key={label} label={label} {...TOOLTIP_PROPS}>
        <button
          type="button"
          className={
            active ? `${styles.navBtn} ${styles.navBtnActive}` : styles.navBtn
          }
          aria-label={label}
          onClick={onClick}>
          <Icon size={20} aria-hidden="true" />
        </button>
      </Tooltip>
    ));
  }, [router.pathname, navigateTo, onOpen]);

  return (
    <aside className={styles.rail} aria-label="Navegación principal">
      <nav className={styles.navIcons}>{renderedNavItems}</nav>

      <div className={styles.railBottom}>
        <Tooltip label={themeLabel} {...TOOLTIP_PROPS}>
          <button
            type="button"
            className={styles.navBtn}
            aria-label={themeLabel}
            onClick={toggleColorMode}>
            {isDark ? (
              <TbSun size={20} aria-hidden="true" />
            ) : (
              <TbMoon size={20} aria-hidden="true" />
            )}
          </button>
        </Tooltip>
        <UserOptions compact />
      </div>

      {isOpen && <CreatePostModal isOpen={isOpen} onClose={onClose} />}
    </aside>
  );
}

export default Navbar;
