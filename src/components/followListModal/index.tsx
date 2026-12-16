import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/router";
import { Poppins } from "next/font/google";
import {
  Avatar,
  Box,
  Button,
  Flex,
  IconButton,
  Modal,
  ModalBody,
  ModalContent,
  ModalHeader,
  ModalOverlay,
  Spinner,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  useColorMode,
} from "@chakra-ui/react";
import { TbLock, TbX } from "react-icons/tb";

import {
  FollowStatus,
  followUser,
  getUserFollowers,
  getUserFollowing,
  removeFollower,
  SocialUserItem,
  unfollowUser,
} from "@api/social";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

interface FollowListModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetId: string;
  isOwnProfile: boolean;
  initialTab: "followers" | "following";
  followersCount: number;
  followingCount: number;
  onCountsChange: () => void;
}

function FollowListModal({
  isOpen,
  onClose,
  targetId,
  isOwnProfile,
  initialTab,
  followersCount,
  followingCount,
  onCountsChange,
}: FollowListModalProps) {
  const router = useRouter();
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";

  const [tabIndex, setTabIndex] = useState(initialTab === "followers" ? 0 : 1);
  const [followers, setFollowers] = useState<SocialUserItem[]>([]);
  const [following, setFollowing] = useState<SocialUserItem[]>([]);
  const [loadingFollowers, setLoadingFollowers] = useState(false);
  const [loadingFollowing, setLoadingFollowing] = useState(false);
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});

  const surfaceBg = isDark ? "#16161a" : "#ffffff";
  const borderCol = isDark ? "#2a2a2e" : "#e5e3dc";
  const fgCol = isDark ? "#f2f0ea" : "#141416";
  const mutedCol = isDark ? "#8e8c86" : "#6c757d";
  const hoverBg = isDark ? "whiteAlpha.100" : "blackAlpha.50";

  const loadFollowers = useCallback(async () => {
    if (!targetId) return;
    setLoadingFollowers(true);
    try {
      const res = await getUserFollowers(targetId);
      setFollowers(res.data);
    } catch {
      setFollowers([]);
    } finally {
      setLoadingFollowers(false);
    }
  }, [targetId]);

  const loadFollowing = useCallback(async () => {
    if (!targetId) return;
    setLoadingFollowing(true);
    try {
      const res = await getUserFollowing(targetId);
      setFollowing(res.data);
    } catch {
      setFollowing([]);
    } finally {
      setLoadingFollowing(false);
    }
  }, [targetId]);

  useEffect(() => {
    if (!isOpen) return;
    const nextIndex = initialTab === "followers" ? 0 : 1;
    setTabIndex(nextIndex);
    if (nextIndex === 0) {
      loadFollowers();
    } else {
      loadFollowing();
    }
  }, [isOpen, initialTab, loadFollowers, loadFollowing]);

  const handleToggleFollow = async (item: SocialUserItem) => {
    setBusyIds((prev) => ({ ...prev, [item.id]: true }));
    try {
      const summary =
        item.myFollowStatus === "none"
          ? await followUser(item.profileId)
          : await unfollowUser(item.profileId);

      const updateList = (list: SocialUserItem[]) =>
        list.map((u) =>
          u.id === item.id
            ? { ...u, myFollowStatus: summary.followStatus as FollowStatus }
            : u,
        );

      setFollowers(updateList);
      setFollowing(updateList);
      onCountsChange();
    } finally {
      setBusyIds((prev) => {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      });
    }
  };

  const handleRemoveFollower = async (item: SocialUserItem) => {
    setBusyIds((prev) => ({ ...prev, [`rm_${item.id}`]: true }));
    try {
      await removeFollower(item.id);
      setFollowers((prev) => prev.filter((u) => u.id !== item.id));
      onCountsChange();
    } finally {
      setBusyIds((prev) => {
        const copy = { ...prev };
        delete copy[`rm_${item.id}`];
        return copy;
      });
    }
  };

  const goToUser = (profileId: string) => {
    onClose();
    router.push(`/profile/${profileId}`);
  };

  const renderList = (
    items: SocialUserItem[],
    isLoading: boolean,
    emptyText: string,
    allowRemoveFollower: boolean,
  ) => {
    if (isLoading) {
      return (
        <Flex py={12} justify="center" align="center">
          <Spinner color="#FF5A4E" />
        </Flex>
      );
    }

    if (items.length === 0) {
      return (
        <Flex py={12} px={4} justify="center" textAlign="center">
          <Box fontSize="0.875rem" color={mutedCol}>
            {emptyText}
          </Box>
        </Flex>
      );
    }

    return (
      <Flex direction="column" gap={1} py={2}>
        {items.map((item) => {
          const isFollowBusy = Boolean(busyIds[item.id]);
          const isRemoveBusy = Boolean(busyIds[`rm_${item.id}`]);
          const isFollowingOrPending = item.myFollowStatus !== "none";

          return (
            <Flex
              key={item.id}
              align="center"
              gap={3}
              px={4}
              py={2.5}
              borderRadius="12px"
              _hover={{ bg: hoverBg }}
            >
              <Avatar
                size="sm"
                src={item.picture || undefined}
                name={item.displayName}
                cursor="pointer"
                onClick={() => goToUser(item.profileId)}
              />

              <Box flex={1} minW={0}>
                <Flex align="center" gap={1.5}>
                  <Box
                    as="button"
                    type="button"
                    fontSize="0.875rem"
                    fontWeight={600}
                    color={fgCol}
                    textAlign="left"
                    overflow="hidden"
                    textOverflow="ellipsis"
                    whiteSpace="nowrap"
                    onClick={() => goToUser(item.profileId)}
                  >
                    {item.displayName}
                  </Box>
                  {item.isPrivate && (
                    <Box
                      as={TbLock}
                      boxSize="13px"
                      color={mutedCol}
                      flexShrink={0}
                      title="Cuenta privada"
                    />
                  )}
                </Flex>
              </Box>

              {!item.isMe && (
                <Flex align="center" gap={1.5}>
                  <Button
                    type="button"
                    size="xs"
                    h="30px"
                    px={3.5}
                    borderRadius="full"
                    fontSize="0.78rem"
                    fontWeight={500}
                    isLoading={isFollowBusy}
                    onClick={() => handleToggleFollow(item)}
                    bg={isFollowingOrPending ? "transparent" : "#FF5A4E"}
                    color={isFollowingOrPending ? fgCol : "#ffffff"}
                    border="1px solid"
                    borderColor={isFollowingOrPending ? borderCol : "#FF5A4E"}
                    _hover={{
                      bg: isFollowingOrPending ? hoverBg : "#e64a3e",
                    }}
                  >
                    {item.myFollowStatus === "accepted"
                      ? "Siguiendo"
                      : item.myFollowStatus === "pending"
                        ? "Pendiente"
                        : "Seguir"}
                  </Button>

                  {allowRemoveFollower && (
                    <Button
                      type="button"
                      size="xs"
                      h="30px"
                      px={2.5}
                      borderRadius="full"
                      variant="ghost"
                      color={mutedCol}
                      fontSize="0.75rem"
                      fontWeight={500}
                      isLoading={isRemoveBusy}
                      onClick={() => handleRemoveFollower(item)}
                      _hover={{
                        bg: "rgba(255, 90, 78, 0.12)",
                        color: "#FF5A4E",
                      }}
                    >
                      Eliminar
                    </Button>
                  )}
                </Flex>
              )}
            </Flex>
          );
        })}
      </Flex>
    );
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} isCentered size="md">
      <ModalOverlay bg="blackAlpha.700" backdropFilter="blur(4px)" />
      <ModalContent
        className={poppins.className}
        bg={surfaceBg}
        color={fgCol}
        border="1px solid"
        borderColor={borderCol}
        borderRadius="20px"
        mx={3}
        maxH="80dvh"
        overflow="hidden"
      >
        <ModalHeader px={5} pt={4} pb={2}>
          <Flex align="center" justify="space-between">
            <Box fontSize="1rem" fontWeight={700}>
              Conexiones
            </Box>
            <IconButton
              type="button"
              aria-label="Cerrar"
              icon={<TbX size={18} aria-hidden="true" />}
              size="sm"
              variant="ghost"
              isRound
              color={mutedCol}
              onClick={onClose}
              _hover={{ color: fgCol, bg: hoverBg }}
            />
          </Flex>
        </ModalHeader>

        <ModalBody px={2} pt={0} pb={3} overflowY="auto">
          <Tabs
            index={tabIndex}
            variant="unstyled"
            onChange={(idx) => {
              setTabIndex(idx);
              if (idx === 0) loadFollowers();
              if (idx === 1) loadFollowing();
            }}
          >
            <TabList
              px={3}
              gap={6}
              borderBottom="1px solid"
              borderColor={borderCol}
            >
              <Tab
                px={0}
                pb={2.5}
                fontSize="0.85rem"
                color={mutedCol}
                borderBottom="2px solid transparent"
                _selected={{
                  color: fgCol,
                  borderBottomColor: "#FF5A4E",
                  fontWeight: 600,
                }}
              >
                Seguidores ({followersCount})
              </Tab>
              <Tab
                px={0}
                pb={2.5}
                fontSize="0.85rem"
                color={mutedCol}
                borderBottom="2px solid transparent"
                _selected={{
                  color: fgCol,
                  borderBottomColor: "#FF5A4E",
                  fontWeight: 600,
                }}
              >
                Siguiendo ({followingCount})
              </Tab>
            </TabList>

            <TabPanels>
              <TabPanel px={0} py={1}>
                {renderList(
                  followers,
                  loadingFollowers,
                  "Aún no tiene seguidores.",
                  isOwnProfile,
                )}
              </TabPanel>
              <TabPanel px={0} py={1}>
                {renderList(
                  following,
                  loadingFollowing,
                  "Aún no sigue a ninguna cuenta.",
                  false,
                )}
              </TabPanel>
            </TabPanels>
          </Tabs>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}

export default FollowListModal;
