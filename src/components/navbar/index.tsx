import { useCallback, useEffect, useMemo } from "react";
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
import NotificationsDrawer from "@components/notificationsDrawer";
import { useNotificationsStore } from "@store/notificationsStore";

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
  const {
    isOpen: isNotifOpen,
    onOpen: onNotifOpen,
    onClose: onNotifClose,
  } = useDisclosure();
  const { colorMode, toggleColorMode } = useColorMode();
  const isDark = colorMode === "dark";
  const themeLabel = isDark ? "Modo claro" : "Modo oscuro";

  const unreadCount = useNotificationsStore((s) => s.unreadCount);
  const requestsCount = useNotificationsStore((s) => s.requests.length);
  const badgeCount = unreadCount || requestsCount;

  useEffect(() => {
    const refresh = () => {
      useNotificationsStore.getState().fetchNotifications(true);
    };
    refresh();

    const interval = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  const handleToggleNotifications = useCallback(() => {
    if (isNotifOpen) {
      onNotifClose();
    } else {
      useNotificationsStore.getState().fetchNotifications();
      onNotifOpen();
    }
  }, [isNotifOpen, onNotifClose, onNotifOpen]);

  const handleOpenCreate = useCallback(() => {
    onNotifClose();
    onOpen();
  }, [onNotifClose, onOpen]);

  const navigateTo = useCallback(
    (path: string) => {
      onNotifClose();
      if (router.pathname === path) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        router.push(path);
      }
    },
    [router, onNotifClose],
  );

  const renderedNavItems = useMemo(() => {
    const navItems = [
      {
        label: "Inicio",
        icon: TbHome,
        active: router.pathname === "/" && !isNotifOpen,
        onClick: () => navigateTo("/"),
      },
      {
        label: "Explorar",
        icon: TbCompass,
        active: router.pathname === "/explore" && !isNotifOpen,
        onClick: () => navigateTo("/explore"),
      },
      {
        label: "Crear publicación",
        icon: TbSquarePlus,
        onClick: handleOpenCreate,
      },
      {
        label: "Notificaciones",
        icon: TbBell,
        active: isNotifOpen,
        badge: badgeCount,
        onClick: handleToggleNotifications,
      },
    ];

    return navItems.map(({ label, icon: Icon, active, badge, onClick }) => (
      <Tooltip key={label} label={label} {...TOOLTIP_PROPS}>
        <button
          type="button"
          className={
            active ? `${styles.navBtn} ${styles.navBtnActive}` : styles.navBtn
          }
          aria-label={label}
          onClick={onClick}>
          <Icon size={20} aria-hidden="true" />
          {badge && badge > 0 ? (
            <span className={styles.notifBadge}>
              {badge > 9 ? "9+" : badge}
            </span>
          ) : null}
        </button>
      </Tooltip>
    ));
  }, [
    router.pathname,
    navigateTo,
    handleOpenCreate,
    isNotifOpen,
    badgeCount,
    handleToggleNotifications,
  ]);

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
      <NotificationsDrawer isOpen={isNotifOpen} onClose={onNotifClose} />
    </aside>
  );
}

export default Navbar;
