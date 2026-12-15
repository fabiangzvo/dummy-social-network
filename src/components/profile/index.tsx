import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/router";
import { Poppins } from "next/font/google";
import moment from "moment";
import {
  Avatar,
  Box,
  Button,
  Flex,
  HStack,
  IconButton,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Tag,
  TagLabel,
  TagLeftIcon,
  Wrap,
} from "@chakra-ui/react";
import {
  TbArrowLeft,
  TbCake,
  TbCalendar,
  TbDots,
  TbMail,
  TbMapPin,
  TbPhone,
  TbUser,
} from "react-icons/tb";

import { getUserById } from "@api/user";
import { getPostById, getPostsByUser } from "@api/post";
import { getBatchPostLikes, getMe, getMyLikes, getMySaved } from "@api/social";
import { UserFull } from "@/types/User";
import { Post } from "@/types/Post";
import { FetchDataInterface } from "@/types/Paginate";
import useDataFetch from "@hooks/useDataFetch";
import ListOfPosts from "@components/listOfPosts";
import Loader from "@components/loader";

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
  const isOwnProfile = userId === "me";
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
  const [following, setFollowing] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setLoadingUser(true);
    setPosts([]);

    async function loadProfile() {
      try {
        if (userId === "me") {
          const me = await getMe();
          if (cancelled) return;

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
          const data = await getUserById(userId);
          if (!cancelled) setUser(data);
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
      if (!resolvedUserId) return { total: 0, page: 0 };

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
          const { counts, likedIds, savedIds } = await getBatchPostLikes(
            data.map((p) => p.id),
          );
          const likedSet = new Set(likedIds);
          const savedSet = new Set(savedIds);
          enriched = data.map((post) => ({
            ...post,
            dbLikes: counts[post.id] ?? 0,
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
    [resolvedUserId],
  );

  const { ref, loading, reset } = useDataFetch({ fetchData });

  useEffect(() => {
    if (resolvedUserId) {
      reset();
    }
  }, [resolvedUserId, reset]);

  const handleLikeChange = useCallback(
    (postId: string, dbLikes: number, likedByMe: boolean) => {
      const updateLike = (list: Post[]) =>
        list.map((post) =>
          post.id === postId ? { ...post, dbLikes, likedByMe } : post,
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
            const { counts, likedIds, savedIds } = await getBatchPostLikes(
              loaded.map((p) => p.id),
            );
            const likedSet = new Set(likedIds);
            const savedSet = new Set(savedIds);
            enriched = loaded.map((post) => ({
              ...post,
              dbLikes: counts[post.id] ?? 0,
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

  if (loadingUser && !user) {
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

          <HStack ml="auto" spacing={2} pt={3}>
            <Button
              height="36px"
              px={5}
              rounded="full"
              fontSize="13px"
              fontWeight={500}
              aria-pressed={following}
              onClick={() => setFollowing((v) => !v)}
              bg={following ? "transparent" : "var(--prof-accent)"}
              color={following ? "var(--prof-fg)" : "white"}
              border="1px solid"
              borderColor={
                following ? "var(--prof-line)" : "var(--prof-accent)"
              }
              _hover={{
                bg: following ? "whiteAlpha.100" : "var(--prof-accent)",
                opacity: following ? 1 : 0.9,
              }}>
              {following ? "Siguiendo" : "Seguir"}
            </Button>
            <IconButton
              aria-label="Enviar mensaje"
              icon={<TbMail size={16} aria-hidden="true" />}
              size="sm"
              w="36px"
              h="36px"
              isRound
              variant="outline"
              borderColor="var(--prof-line)"
              color="var(--prof-fg)"
              _hover={{ bg: "whiteAlpha.100" }}
            />
            <IconButton
              aria-label="Más opciones"
              icon={<TbDots size={16} aria-hidden="true" />}
              size="sm"
              w="36px"
              h="36px"
              isRound
              variant="outline"
              borderColor="var(--prof-line)"
              color="var(--prof-fg)"
              _hover={{ bg: "whiteAlpha.100" }}
            />
          </HStack>
        </Flex>

        <h1 className={styles.name}>{fullName}</h1>
        {user?.email && <p className={styles.email}>{user.email}</p>}

        <Wrap spacing={6} my={4}>
          <Box>
            <span className={styles.statValue}>
              {totalPosts || posts.length}
            </span>{" "}
            <span className={styles.statLabel}>fotos</span>
          </Box>
          <Box>
            <span className={styles.statValue}>
              {following ? "1,201" : "1.2k"}
            </span>{" "}
            <span className={styles.statLabel}>seguidores</span>
          </Box>
          <Box>
            <span className={styles.statValue}>318</span>{" "}
            <span className={styles.statLabel}>siguiendo</span>
          </Box>
        </Wrap>

        {infoPills.length > 0 && (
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

        <Tabs
          isLazy
          variant="unstyled"
          onChange={(index) => {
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
      </Box>
    </Box>
  );
}

export default Profile;
