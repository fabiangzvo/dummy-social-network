import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/router";
import { Poppins } from "next/font/google";
import moment from "moment";
import {
  Avatar,
  Box,
  Button,
  Flex,
  IconButton,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Tag,
  TagLabel,
  TagLeftIcon,
  useDisclosure,
  useToast,
  Wrap,
} from "@chakra-ui/react";
import {
  TbArrowLeft,
  TbCake,
  TbCalendar,
  TbClock,
  TbEdit,
  TbLock,
  TbMapPin,
  TbPhone,
  TbUser,
  TbUserCheck,
} from "react-icons/tb";

import { getUserById } from "@api/user";
import { getPostById, getPostsByUser } from "@api/post";
import {
  followUser,
  getBatchPostLikes,
  getMe,
  getMyLikes,
  getMySaved,
  getUserSocial,
  unfollowUser,
  UserSocialSummary,
} from "@api/social";
import { UserFull } from "@/types/User";
import { Post } from "@/types/Post";
import { FetchDataInterface } from "@/types/Paginate";
import useDataFetch from "@hooks/useDataFetch";
import ListOfPosts from "@components/listOfPosts";
import Loader from "@components/loader";
import FollowListModal from "@components/followListModal";
import EditProfileModal from "@components/editProfileModal";

import styles from "./style.module.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

interface ProfileProps {
  userId: string;
}

function Profile({ userId }: ProfileProps) {
  const router = useRouter();
  const toast = useToast();
  const isOwnProfileRoute = userId === "me";
  const [resolvedUserId, setResolvedUserId] = useState(
    userId === "me" ? "" : userId,
  );
  const [user, setUser] = useState<UserFull | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [posts, setPosts] = useState<Post[]>([]);
  const [totalPosts, setTotalPosts] = useState(0);
  const [savedPosts, setSavedPosts] = useState<Post[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [likedPosts, setLikedPosts] = useState<Post[]>([]);
  const [loadingLiked, setLoadingLiked] = useState(false);
  const [social, setSocial] = useState<UserSocialSummary | null>(null);
  const [followBusy, setFollowBusy] = useState(false);
  const [followModalTab, setFollowModalTab] = useState<
    "followers" | "following"
  >("followers");
  const {
    isOpen: isFollowListOpen,
    onOpen: onFollowListOpen,
    onClose: onFollowListClose,
  } = useDisclosure();
  const {
    isOpen: isEditOpen,
    onOpen: onEditOpen,
    onClose: onEditClose,
  } = useDisclosure();
  const [tabIndex, setTabIndex] = useState(0);

  const isOwnProfile = isOwnProfileRoute || Boolean(social?.isOwnProfile);
  const canViewContent = social ? social.canViewContent : isOwnProfileRoute;

  const refreshSocial = useCallback(async () => {
    if (!userId) return;
    try {
      const summary = await getUserSocial(userId);
      setSocial(summary);
    } catch {
      // ignore social summary errors
    }
  }, [userId]);

  useEffect(() => {
    const onSocialUpdated = () => {
      refreshSocial();
    };
    const onPostUpdated = (e: Event) => {
      const updated = (e as CustomEvent<Post>).detail;
      if (!updated?.id) return;
      const patch = (list: Post[]) =>
        list.map((p) =>
          p.id === updated.id
            ? { ...p, text: updated.text, tags: updated.tags }
            : p,
        );
      setPosts(patch);
      setSavedPosts(patch);
      setLikedPosts(patch);
    };
    const onPostDeleted = (e: Event) => {
      const { postId } = (e as CustomEvent<{ postId: string }>).detail || {};
      if (!postId) return;
      const remove = (list: Post[]) => list.filter((p) => p.id !== postId);
      setPosts(remove);
      setSavedPosts(remove);
      setLikedPosts(remove);
      setTotalPosts((prev) => Math.max(0, prev - 1));
    };

    window.addEventListener("social:updated", onSocialUpdated);
    window.addEventListener("post:updated", onPostUpdated);
    window.addEventListener("post:deleted", onPostDeleted);
    return () => {
      window.removeEventListener("social:updated", onSocialUpdated);
      window.removeEventListener("post:updated", onPostUpdated);
      window.removeEventListener("post:deleted", onPostDeleted);
    };
  }, [refreshSocial]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setTabIndex(0);
    setLoadingUser(true);
    setPosts([]);
    setSocial(null);

    async function loadProfile() {
      try {
        const socialPromise = getUserSocial(userId).catch(() => null);

        if (userId === "me") {
          const [me, summary] = await Promise.all([getMe(), socialPromise]);
          if (cancelled) return;
          if (summary) setSocial(summary);

          if (me?.dummyUserId) {
            setResolvedUserId(me.dummyUserId);
            const dummyUser = await getUserById(me.dummyUserId);
            if (!cancelled) setUser(dummyUser);
          } else {
            setResolvedUserId("");
            setUser({
              id: me?.id || "",
              title: "",
              firstName: me?.firstName || me?.displayName || "Usuario",
              lastName: me?.lastName || "",
              picture: me?.picture || "",
              gender: "",
              email: me?.email || "",
              dateOfBirth: undefined as unknown as Date,
              registerDate: me?.createdAt || "",
              phone: "",
              location: {
                street: "",
                city: "",
                state: "",
                country: "",
                timezone: "",
              },
            });
          }
        } else {
          setResolvedUserId(userId);
          const [data, summary] = await Promise.all([
            getUserById(userId),
            socialPromise,
          ]);
          if (!cancelled) {
            setUser(data);
            if (summary) setSocial(summary);
          }
        }
      } catch {
        // ignore fetch errors
      } finally {
        if (!cancelled) setLoadingUser(false);
      }
    }

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const fetchData = useCallback(
    async ({ page }: FetchDataInterface) => {
      if (!resolvedUserId || !canViewContent) return { total: 0, page: 0 };

      const {
        data,
        page: currentPage,
        total,
      } = await getPostsByUser({
        userId: resolvedUserId,
        page,
      });

      setTotalPosts(total);

      let enriched = data;
      if (data.length > 0) {
        try {
          const { likedIds, savedIds } = await getBatchPostLikes(
            data.map((p) => p.id),
          );
          const likedSet = new Set(likedIds);
          const savedSet = new Set(savedIds);
          enriched = data.map((post) => ({
            ...post,
            likedByMe: likedSet.has(post.id),
            savedByMe: savedSet.has(post.id),
          }));
        } catch {
          // Keep DummyAPI likes if batch lookup fails
        }
      }

      setPosts((prev) => [...prev, ...enriched]);

      return { total, page: currentPage };
    },
    [resolvedUserId, canViewContent],
  );

  const { ref, loading, reset } = useDataFetch({ fetchData });

  useEffect(() => {
    if (resolvedUserId && canViewContent) {
      setPosts([]);
      reset();
    }
  }, [resolvedUserId, canViewContent, reset]);

  const handleLikeChange = useCallback(
    (postId: string, likes: number, likedByMe: boolean) => {
      const updateLike = (list: Post[]) =>
        list.map((post) =>
          post.id === postId ? { ...post, likes, likedByMe } : post,
        );

      setPosts(updateLike);
      setSavedPosts(updateLike);
      setLikedPosts((prev) =>
        likedByMe
          ? updateLike(prev)
          : prev.filter((post) => post.id !== postId),
      );
    },
    [],
  );

  const handleSaveChange = useCallback((postId: string, savedByMe: boolean) => {
    const updateSave = (list: Post[]) =>
      list.map((post) => (post.id === postId ? { ...post, savedByMe } : post));

    setPosts(updateSave);
    setLikedPosts(updateSave);
    setSavedPosts((prev) =>
      savedByMe ? updateSave(prev) : prev.filter((post) => post.id !== postId),
    );
  }, []);

  const fetchCollectionPosts = useCallback(
    async (
      fetcher: (page?: number) => Promise<{ data?: Array<{ postId: string }> }>,
      setItems: (items: Post[]) => void,
      setLoading: (v: boolean) => void,
    ) => {
      setLoading(true);
      try {
        const res = await fetcher(0);
        const rows = res?.data ?? [];
        if (rows.length === 0) {
          setItems([]);
          return;
        }

        const settled = await Promise.allSettled(
          rows.map((r) => getPostById(r.postId)),
        );
        const loaded = settled
          .filter(
            (item): item is PromiseFulfilledResult<Post> =>
              item.status === "fulfilled",
          )
          .map((item) => item.value);

        let enriched = loaded;
        if (loaded.length > 0) {
          try {
            const { likedIds, savedIds } = await getBatchPostLikes(
              loaded.map((p) => p.id),
            );
            const likedSet = new Set(likedIds);
            const savedSet = new Set(savedIds);
            enriched = loaded.map((post) => ({
              ...post,
              likedByMe: likedSet.has(post.id),
              savedByMe: savedSet.has(post.id),
            }));
          } catch {
            // fallback to post likes
          }
        }

        setItems(enriched);
      } catch {
        // ignore collection fetch errors
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const loadSavedPosts = useCallback(() => {
    if (loadingSaved) return;
    fetchCollectionPosts(getMySaved, setSavedPosts, setLoadingSaved);
  }, [fetchCollectionPosts, loadingSaved]);

  const loadLikedPosts = useCallback(() => {
    if (loadingLiked) return;
    fetchCollectionPosts(getMyLikes, setLikedPosts, setLoadingLiked);
  }, [fetchCollectionPosts, loadingLiked]);

  const handleFollowAction = useCallback(async () => {
    const target = resolvedUserId || userId;
    if (!target || followBusy) return;
    setFollowBusy(true);
    try {
      const currentStatus = social?.followStatus ?? "none";
      const updated =
        currentStatus === "none"
          ? await followUser(target)
          : await unfollowUser(target);
      setSocial(updated);
    } catch {
      toast({
        title: "No se pudo actualizar el seguimiento",
        status: "error",
        duration: 3000,
      });
    } finally {
      setFollowBusy(false);
    }
  }, [resolvedUserId, userId, followBusy, social?.followStatus, toast]);

  const handleProfileSaved = useCallback(
    (updatedUser: UserFull | null, nextIsPrivate: boolean) => {
      if (updatedUser) {
        setUser(updatedUser);
      }
      setSocial((prev) =>
        prev ? { ...prev, isPrivate: nextIsPrivate } : prev,
      );
      refreshSocial();
    },
    [refreshSocial],
  );

  const openFollowModal = useCallback(
    (tab: "followers" | "following") => {
      if (!canViewContent) return;
      setFollowModalTab(tab);
      onFollowListOpen();
    },
    [canViewContent, onFollowListOpen],
  );

  if (loadingUser) {
    return (
      <Box as="main" className={`${styles.page} ${poppins.className}`}>
        <Flex minH="80dvh" align="center" justify="center">
          <Loader />
        </Flex>
      </Box>
    );
  }

  const fullName = user ? `${user.firstName} ${user.lastName}` : "Usuario";

  const infoPills = user
    ? [
        user.location?.city || user.location?.country
          ? {
              key: "loc",
              Icon: TbMapPin,
              label: [user.location.city, user.location.country]
                .filter(Boolean)
                .join(", "),
            }
          : null,
        user.dateOfBirth
          ? {
              key: "dob",
              Icon: TbCake,
              label: moment(user.dateOfBirth).format("DD MMM"),
            }
          : null,
        user.phone
          ? {
              key: "phone",
              Icon: TbPhone,
              label: user.phone,
            }
          : null,
        user.gender
          ? {
              key: "gender",
              Icon: TbUser,
              label:
                user.gender === "female"
                  ? "Femenino"
                  : user.gender === "male"
                    ? "Masculino"
                    : user.gender === "other"
                      ? "Otro"
                      : user.gender,
            }
          : null,
        user.registerDate
          ? {
              key: "register",
              Icon: TbCalendar,
              label: `Desde ${moment(user.registerDate).format("MMM YYYY")}`,
            }
          : null,
      ].filter((item): item is NonNullable<typeof item> => item !== null)
    : [];

  return (
    <Box as="main" className={`${styles.page} ${poppins.className}`}>
      <Box className={styles.cover}>
        <IconButton
          aria-label="Volver"
          icon={<TbArrowLeft size={18} aria-hidden="true" />}
          onClick={() => router.back()}
          position="absolute"
          top="14px"
          left="14px"
          size="sm"
          isRound
          bg="blackAlpha.600"
          color="white"
          _hover={{ bg: "blackAlpha.700" }}
        />
      </Box>

      <Box px={{ base: 4, md: 8 }} pb={10}>
        <Flex align="flex-end" gap="14px">
          <Avatar
            className={styles.avatar}
            w="96px"
            h="96px"
            size="xl"
            name={fullName}
            src={user?.picture}
          />

          {isOwnProfile ? (
            <Button
              type="button"
              ml="auto"
              mt={3}
              h="36px"
              px={4}
              borderRadius="10px"
              variant="outline"
              borderColor="var(--prof-line)"
              bg="transparent"
              color="var(--prof-fg)"
              fontSize="13px"
              fontWeight={500}
              leftIcon={<TbEdit size={15} aria-hidden="true" />}
              onClick={onEditOpen}
              _hover={{
                bg: "whiteAlpha.100",
                borderColor: "var(--prof-muted)",
              }}
            >
              Editar perfil
            </Button>
          ) : (
            <Button
              ml="auto"
              mt={3}
              height="36px"
              px={5}
              rounded="full"
              fontSize="13px"
              fontWeight={500}
              isLoading={followBusy}
              aria-pressed={social?.followStatus === "accepted"}
              onClick={handleFollowAction}
              leftIcon={
                social?.followStatus === "pending" ? (
                  <TbClock size={15} aria-hidden="true" />
                ) : undefined
              }
              bg={
                !social || social.followStatus === "none"
                  ? "var(--prof-accent)"
                  : "transparent"
              }
              color={
                !social || social.followStatus === "none"
                  ? "#ffffff"
                  : "var(--prof-fg)"
              }
              border="1px solid"
              borderColor={
                !social || social.followStatus === "none"
                  ? "var(--prof-accent)"
                  : "var(--prof-line)"
              }
              _hover={{
                bg:
                  !social || social.followStatus === "none"
                    ? "var(--prof-accent)"
                    : "whiteAlpha.100",
                opacity: !social || social.followStatus === "none" ? 0.9 : 1,
              }}
            >
              {social?.followStatus === "accepted"
                ? "Siguiendo"
                : social?.followStatus === "pending"
                  ? "Pendiente"
                  : "Seguir"}
            </Button>
          )}
        </Flex>

        <Flex align="center" gap={2.5} flexWrap="wrap">
          <h1 className={styles.name}>{fullName}</h1>
          {social?.isPrivate && (
            <Tag
              size="sm"
              h="24px"
              px="10px"
              rounded="full"
              bg="rgba(255, 90, 78, 0.12)"
              color="var(--prof-accent)"
              boxShadow="inset 0 0 0 1px rgba(255, 90, 78, 0.3)"
              fontSize="12px"
              fontWeight={500}
              mt="14px"
            >
              <TagLeftIcon as={TbLock} boxSize="13px" />
              <TagLabel>Privado</TagLabel>
            </Tag>
          )}
          {!isOwnProfile && social?.followsMe && (
            <Tag
              size="sm"
              h="24px"
              px="10px"
              rounded="full"
              bg="transparent"
              color="var(--prof-pill)"
              boxShadow="inset 0 0 0 1px var(--prof-line)"
              fontSize="12px"
              fontWeight={500}
              mt="14px"
            >
              <TagLeftIcon
                as={TbUserCheck}
                boxSize="13px"
                color="var(--prof-muted)"
              />
              <TagLabel>Te sigue</TagLabel>
            </Tag>
          )}
        </Flex>
        {canViewContent && user?.email && (
          <p className={styles.email}>{user.email}</p>
        )}

        <Wrap spacing={6} my={4}>
          <Box>
            <span className={styles.statValue}>
              {canViewContent ? totalPosts || posts.length : "—"}
            </span>{" "}
            <span className={styles.statLabel}>fotos</span>
          </Box>
          <Box
            as="button"
            type="button"
            disabled={!canViewContent}
            onClick={() => openFollowModal("followers")}
            cursor={canViewContent ? "pointer" : "default"}
            _hover={canViewContent ? { opacity: 0.8 } : undefined}
          >
            <span className={styles.statValue}>
              {social?.followersCount ?? 0}
            </span>{" "}
            <span className={styles.statLabel}>seguidores</span>
          </Box>
          <Box
            as="button"
            type="button"
            disabled={!canViewContent}
            onClick={() => openFollowModal("following")}
            cursor={canViewContent ? "pointer" : "default"}
            _hover={canViewContent ? { opacity: 0.8 } : undefined}
          >
            <span className={styles.statValue}>
              {social?.followingCount ?? 0}
            </span>{" "}
            <span className={styles.statLabel}>siguiendo</span>
          </Box>
        </Wrap>

        {canViewContent && infoPills.length > 0 && (
          <Wrap spacing="6px" mb="18px">
            {infoPills.map(({ key, Icon, label }) => (
              <Tag
                key={key}
                size="md"
                rounded="full"
                variant="outline"
                bg="transparent"
                borderColor="var(--prof-line)"
                color="var(--prof-pill)"
                boxShadow="inset 0 0 0 1px var(--prof-line)"
                fontSize="12px">
                <TagLeftIcon as={Icon} boxSize="14px" />
                <TagLabel>{label}</TagLabel>
              </Tag>
            ))}
          </Wrap>
        )}

        {!canViewContent ? (
          <Flex
            direction="column"
            align="center"
            justify="center"
            py={16}
            px={6}
            mt={4}
            borderRadius="20px"
            border="1px solid"
            borderColor="var(--prof-line)"
            textAlign="center"
            gap={3}
          >
            <Flex
              w="56px"
              h="56px"
              borderRadius="full"
              align="center"
              justify="center"
              bg="rgba(255, 90, 78, 0.12)"
              border="1px solid rgba(255, 90, 78, 0.3)"
              color="var(--prof-accent)"
            >
              <TbLock size={24} aria-hidden="true" />
            </Flex>
            <Box fontSize="1.05rem" fontWeight={700} color="var(--prof-fg)">
              Esta cuenta es privada
            </Box>
            <Box
              fontSize="0.85rem"
              color="var(--prof-muted)"
              maxW="360px"
              lineHeight={1.6}
            >
              {social?.followStatus === "pending"
                ? "Solicitud enviada. Podrás ver sus fotos y conexiones cuando acepte tu solicitud."
                : "Sigue a esta cuenta para ver sus fotos y conexiones."}
            </Box>
          </Flex>
        ) : (
        <Tabs
          isLazy
          index={tabIndex}
          variant="unstyled"
          onChange={(index) => {
            setTabIndex(index);
            if (index === 0 && resolvedUserId) {
              setPosts([]);
              reset();
            }
            if (!isOwnProfile) return;
            if (index === 1) loadSavedPosts();
            if (index === 2) loadLikedPosts();
          }}>
          <TabList
            gap="20px"
            borderBottom="1px solid"
            borderColor="var(--prof-line)"
            mb={3}>
            <Tab
              px={0}
              pb="10px"
              fontSize="14px"
              color="var(--prof-muted)"
              borderBottom="2px solid transparent"
              _selected={{
                color: "var(--prof-fg)",
                borderBottomColor: "var(--prof-accent)",
                fontWeight: 500,
              }}>
              Fotos
            </Tab>
            {isOwnProfile ? (
              <Tab
                px={0}
                pb="10px"
                fontSize="14px"
                color="var(--prof-muted)"
                borderBottom="2px solid transparent"
                _selected={{
                  color: "var(--prof-fg)",
                  borderBottomColor: "var(--prof-accent)",
                  fontWeight: 500,
                }}>
                Guardados
              </Tab>
            ) : null}
            {isOwnProfile ? (
              <Tab
                px={0}
                pb="10px"
                fontSize="14px"
                color="var(--prof-muted)"
                borderBottom="2px solid transparent"
                _selected={{
                  color: "var(--prof-fg)",
                  borderBottomColor: "var(--prof-accent)",
                  fontWeight: 500,
                }}>
                Me gusta
              </Tab>
            ) : null}
          </TabList>

          <TabPanels>
            <TabPanel px={0} pt={0}>
              <ListOfPosts
                items={posts}
                loading={loading}
                ref={ref}
                onLikeChange={handleLikeChange}
                onSaveChange={handleSaveChange}
              />
            </TabPanel>
            {isOwnProfile ? (
              <TabPanel px={0} pt={0}>
                <ListOfPosts
                  items={savedPosts}
                  loading={loadingSaved}
                  onLikeChange={handleLikeChange}
                  onSaveChange={handleSaveChange}
                />
              </TabPanel>
            ) : null}
            {isOwnProfile ? (
              <TabPanel px={0} pt={0}>
                <ListOfPosts
                  items={likedPosts}
                  loading={loadingLiked}
                  onLikeChange={handleLikeChange}
                  onSaveChange={handleSaveChange}
                />
              </TabPanel>
            ) : null}
          </TabPanels>
        </Tabs>
        )}

        <FollowListModal
          isOpen={isFollowListOpen}
          onClose={onFollowListClose}
          targetId={isOwnProfile ? "me" : resolvedUserId || userId}
          isOwnProfile={isOwnProfile}
          initialTab={followModalTab}
          followersCount={social?.followersCount ?? 0}
          followingCount={social?.followingCount ?? 0}
          onCountsChange={refreshSocial}
        />

        {isOwnProfile && (
          <EditProfileModal
            isOpen={isEditOpen}
            onClose={onEditClose}
            user={user}
            dummyUserId={resolvedUserId}
            initialIsPrivate={Boolean(social?.isPrivate)}
            onSaved={handleProfileSaved}
          />
        )}
      </Box>
    </Box>
  );
}

export default Profile;
