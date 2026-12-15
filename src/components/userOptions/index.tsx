import { useContext, useCallback, useMemo } from "react";
import { useRouter } from "next/router";
import { Poppins } from "next/font/google";
import {
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  Avatar,
  Tooltip,
  useColorMode,
} from "@chakra-ui/react";
import { HiChevronDown } from "react-icons/hi";
import { TbLogout, TbMoon, TbSun } from "react-icons/tb";
import { googleLogout } from "@react-oauth/google";
import _get from "lodash.get";

import Text from "@components/text";
import SwitchTheme from "@components/switchTheme";
import { UserInfoContext } from "@context/googleUserInfo";
import { AuthContext } from "@context/AuthContext";
import { useMediaQuery } from "@hooks/useMediaQuery";

import styles from "./style.module.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

interface UserOptionsProps {
  compact?: boolean;
}

function UserOptions({ compact = false }: UserOptionsProps) {
  const router = useRouter();
  const { user } = useContext(UserInfoContext);
  const { logout } = useContext(AuthContext);
  const { colorMode } = useColorMode();

  const isLg = useMediaQuery("(max-width: 1024px)");

  const { picture } = useMemo(() => {
    if (!user) return { picture: "" };

    const picture = (_get(user, "picture.data.url", "") ||
      _get(user, "picture", "")) as string;

    return { picture };
  }, [user]);

  const handleClick = useCallback(() => {
    logout();

    googleLogout();
  }, [logout]);

  const isDark = colorMode === "dark";

  return (
    <Menu placement={compact ? "right-end" : "bottom-end"} offset={[0, 10]}>
      {({ isOpen }) => (
        <>
          <Tooltip
            label={user?.name || "Mi cuenta"}
            placement="right"
            hasArrow
            openDelay={200}
            gutter={12}
            borderRadius="md"
            px="10px"
            py="5px"
            fontSize="xs"
            fontWeight={500}
            isDisabled={!compact || isOpen}
          >
            <MenuButton
              as="button"
              className={styles.trigger}
              aria-label="Opciones de usuario"
            >
              {compact ? (
                <Avatar size="sm" src={picture} name={user?.name} />
              ) : (
                <div className={styles.container}>
                  {!isLg && (
                    <div className={styles.content}>
                      <Text className={styles.name} fontSize="xl">
                        {user?.name}
                      </Text>
                      <Text fontSize="md">{user?.email}</Text>
                    </div>
                  )}
                  &emsp;
                  <Avatar src={picture} name={user?.name} />
                  &emsp;
                  <HiChevronDown size="2em" />
                </div>
              )}
            </MenuButton>
          </Tooltip>

          <MenuList className={`${styles.menuList} ${poppins.className}`}>
            <MenuItem
              onClick={() => router.push("/profile/me")}
              className={styles.profileHeader}
            >
              <Avatar size="sm" src={picture} name={user?.name} />
              <div className={styles.profileMeta}>
                <div className={styles.profileName}>{user?.name || "Usuario"}</div>
                {user?.email && <div className={styles.profileEmail}>{user.email}</div>}
              </div>
            </MenuItem>

            <div className={styles.divider} />

            <div className={styles.themeRow}>
              <span className={styles.themeLabel}>
                {isDark ? (
                  <TbMoon size={16} aria-hidden="true" />
                ) : (
                  <TbSun size={16} aria-hidden="true" />
                )}
                <span>{isDark ? "Modo oscuro" : "Modo claro"}</span>
              </span>
              <SwitchTheme />
            </div>

            <div className={styles.divider} />

            <MenuItem onClick={handleClick} className={styles.logoutItem}>
              <TbLogout size={16} aria-hidden="true" />
              <span>Cerrar sesión</span>
            </MenuItem>
          </MenuList>
        </>
      )}
    </Menu>
  );
}

export default UserOptions;
