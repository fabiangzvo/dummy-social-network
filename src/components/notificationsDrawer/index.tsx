import { useState } from "react";
import { useRouter } from "next/router";
import { Poppins } from "next/font/google";
import {
  Avatar,
  Badge,
  Box,
  Button,
  Divider,
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerHeader,
  DrawerOverlay,
  Flex,
  IconButton,
  Spinner,
  Switch,
  useColorMode,
} from "@chakra-ui/react";
import {
  TbArrowLeft,
  TbBell,
  TbBellOff,
  TbChecks,
  TbHeart,
  TbMessageCircle,
  TbSettings,
  TbUserCheck,
  TbUserPlus,
  TbX,
} from "react-icons/tb";

import { NotificationItem, NotificationPreferences } from "@api/social";
import { useNotificationsStore } from "@store/notificationsStore";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

function formatRelativeEs(dateInput: string): string {
  const diffSec = Math.max(
    0,
    Math.floor((Date.now() - new Date(dateInput).getTime()) / 1000),
  );
  if (diffSec < 60) return "ahora";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `hace ${days} d`;
  const months = Math.floor(days / 30);
  return `hace ${months} mes${months > 1 ? "es" : ""}`;
}

function getNotificationMessage(item: NotificationItem): string {
  switch (item.type) {
    case "new_follower":
      return "comenzó a seguirte.";
    case "follow_accepted":
      return "aceptó tu solicitud de seguimiento.";
    case "follow_request":
      return "solicitó seguirte.";
    case "post_like":
      return "le dio Me gusta a tu foto.";
    case "post_comment":
      return item.commentText
        ? `comentó en tu foto: “${item.commentText}”`
        : "comentó en tu foto.";
    default:
      return "interactuó contigo.";
  }
}

interface NotificationsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

function NotificationsDrawer({ isOpen, onClose }: NotificationsDrawerProps) {
  const router = useRouter();
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";
  const [showSettings, setShowSettings] = useState(false);

  const items = useNotificationsStore((s) => s.items);
  const requests = useNotificationsStore((s) => s.requests);
  const unreadCount = useNotificationsStore((s) => s.unreadCount);
  const preferences = useNotificationsStore((s) => s.preferences);
  const savingPreferences = useNotificationsStore((s) => s.savingPreferences);
  const loading = useNotificationsStore((s) => s.loading);
  const processingActors = useNotificationsStore((s) => s.processingActors);
  const markAllRead = useNotificationsStore((s) => s.markAllRead);
  const markOneRead = useNotificationsStore((s) => s.markOneRead);
  const updatePreferences = useNotificationsStore((s) => s.updatePreferences);
  const handleRequest = useNotificationsStore((s) => s.handleRequest);

  const surfaceBg = isDark ? "#141417" : "#ffffff";
  const cardBg = isDark ? "#1a1a1f" : "#f8f7f4";
  const borderCol = isDark ? "#2a2a2e" : "#e5e3dc";
  const fgCol = isDark ? "#f2f0ea" : "#141416";
  const mutedCol = isDark ? "#8e8c86" : "#6c757d";
  const hoverBg = isDark ? "whiteAlpha.100" : "blackAlpha.50";

  const handleCloseDrawer = () => {
    setShowSettings(false);
    onClose();
  };

  const goToProfile = (profileId: string) => {
    handleCloseDrawer();
    router.push(`/profile/${profileId}`);
  };

  const handleItemClick = (item: NotificationItem) => {
    if (!item.readAt) markOneRead(item.id);
    if (
      (item.type === "post_like" || item.type === "post_comment") &&
      item.postId
    ) {
      handleCloseDrawer();
      router.push(`/post/${item.postId}`);
      return;
    }
    goToProfile(item.actor.profileId);
  };

  const allMuted =
    !preferences.notifyLikes &&
    !preferences.notifyComments &&
    !preferences.notifyFollows &&
    !preferences.notifyFollowRequests;

  const handleToggleAll = () => {
    const nextVal = allMuted;
    updatePreferences({
      notifyLikes: nextVal,
      notifyComments: nextVal,
      notifyFollows: nextVal,
      notifyFollowRequests: nextVal,
    });
  };

  const preferenceRows: Array<{
    key: keyof NotificationPreferences;
    title: string;
    description: string;
    Icon: typeof TbHeart;
  }> = [
    {
      key: "notifyLikes",
      title: "Me gusta",
      description: "Cuando alguien le da Me gusta a tus fotos.",
      Icon: TbHeart,
    },
    {
      key: "notifyComments",
      title: "Comentarios",
      description: "Cuando alguien comenta en tus publicaciones.",
      Icon: TbMessageCircle,
    },
    {
      key: "notifyFollows",
      title: "Nuevos seguidores",
      description: "Cuando alguien te sigue o acepta tu solicitud.",
      Icon: TbUserCheck,
    },
    {
      key: "notifyFollowRequests",
      title: "Solicitudes de seguimiento",
      description: "Cuando alguien solicita seguir tu cuenta privada.",
      Icon: TbUserPlus,
    },
  ];

  const isEmpty = !loading && requests.length === 0 && items.length === 0;

  return (
    <Drawer
      isOpen={isOpen}
      placement="left"
      onClose={handleCloseDrawer}
      size="sm"
      trapFocus={false}
    >
      <DrawerOverlay
        bg="blackAlpha.600"
        backdropFilter="blur(3px)"
        sx={{
          left: "56px",
          top: 0,
          width: "calc(100vw - 56px)",
          height: "100dvh",
          "@media (max-width: 640px)": {
            left: 0,
            top: "52px",
            width: "100vw",
            height: "calc(100dvh - 52px)",
          },
        }}
      />
      <DrawerContent
        className={poppins.className}
        bg={surfaceBg}
        color={fgCol}
        borderRight="1px solid"
        borderColor={borderCol}
        maxW={{ base: "100vw", sm: "390px" }}
        containerProps={{
          sx: {
            left: "56px",
            top: 0,
            width: "calc(100vw - 56px)",
            height: "100dvh",
            "@media (max-width: 640px)": {
              left: 0,
              top: "52px",
              width: "100vw",
              height: "calc(100dvh - 52px)",
            },
          },
        }}
      >
        <DrawerHeader
          px={5}
          py={4}
          borderBottom="1px solid"
          borderColor={borderCol}
        >
          <Flex align="center" justify="space-between" gap={2}>
            {showSettings ? (
              <Flex align="center" gap={2}>
                <IconButton
                  type="button"
                  aria-label="Volver a notificaciones"
                  icon={<TbArrowLeft size={18} aria-hidden="true" />}
                  size="sm"
                  variant="ghost"
                  isRound
                  color={mutedCol}
                  onClick={() => setShowSettings(false)}
                  _hover={{ color: fgCol, bg: hoverBg }}
                />
                <Box as="span" fontSize="1.05rem" fontWeight={700}>
                  Configurar notificaciones
                </Box>
              </Flex>
            ) : (
              <Flex align="center" gap={2}>
                <Box as="span" fontSize="1.125rem" fontWeight={700}>
                  Notificaciones
                </Box>
                {(unreadCount > 0 || requests.length > 0) && (
                  <Badge
                    bg="#FF5A4E"
                    color="#ffffff"
                    borderRadius="full"
                    px={2}
                    py={0.5}
                    fontSize="0.7rem"
                  >
                    {unreadCount || requests.length}
                  </Badge>
                )}
              </Flex>
            )}

            <Flex align="center" gap={1}>
              {!showSettings && unreadCount > 0 && (
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  color={mutedCol}
                  fontWeight={500}
                  leftIcon={<TbChecks size={14} aria-hidden="true" />}
                  onClick={markAllRead}
                  _hover={{ color: fgCol, bg: hoverBg }}
                >
                  Leídas
                </Button>
              )}
              {!showSettings && (
                <IconButton
                  type="button"
                  aria-label="Configurar notificaciones"
                  title="Configurar notificaciones"
                  icon={<TbSettings size={18} aria-hidden="true" />}
                  size="sm"
                  variant="ghost"
                  isRound
                  color={mutedCol}
                  onClick={() => setShowSettings(true)}
                  _hover={{ color: fgCol, bg: hoverBg }}
                />
              )}
              <IconButton
                type="button"
                aria-label="Cerrar notificaciones"
                icon={<TbX size={18} aria-hidden="true" />}
                size="sm"
                variant="ghost"
                isRound
                color={mutedCol}
                onClick={handleCloseDrawer}
                _hover={{ color: fgCol, bg: hoverBg }}
              />
            </Flex>
          </Flex>
        </DrawerHeader>

        <DrawerBody px={0} py={2}>
          {showSettings ? (
            <Flex direction="column" px={4} py={3} gap={3.5}>
              <Box fontSize="0.8rem" color={mutedCol} px={1}>
                Elige qué notificaciones quieres recibir en Luma. Los cambios se
                guardan al instante.
              </Box>

              <Flex
                align="center"
                justify="space-between"
                gap={3}
                p={3.5}
                borderRadius="14px"
                border="1px solid"
                borderColor={allMuted ? "rgba(255, 90, 78, 0.45)" : borderCol}
                bg={allMuted ? "rgba(255, 90, 78, 0.08)" : cardBg}
              >
                <Flex align="center" gap={3}>
                  <Box
                    as={TbBellOff}
                    boxSize="18px"
                    color={allMuted ? "#FF5A4E" : mutedCol}
                    flexShrink={0}
                  />
                  <Box>
                    <Box fontSize="0.85rem" fontWeight={600} color={fgCol}>
                      Silenciar todas
                    </Box>
                    <Box fontSize="0.75rem" color={mutedCol}>
                      Desactiva todas las notificaciones a la vez.
                    </Box>
                  </Box>
                </Flex>

                <Switch
                  size="md"
                  isChecked={allMuted}
                  isDisabled={savingPreferences}
                  onChange={handleToggleAll}
                  aria-label="Silenciar todas las notificaciones"
                  sx={{
                    "span.chakra-switch__track[data-checked]": {
                      bg: "#FF5A4E",
                    },
                  }}
                />
              </Flex>

              <Divider borderColor={borderCol} />

              <Flex direction="column" gap={2.5}>
                {preferenceRows.map(({ key, title, description, Icon }) => (
                  <Flex
                    key={key}
                    align="center"
                    justify="space-between"
                    gap={3}
                    p={3.5}
                    borderRadius="14px"
                    border="1px solid"
                    borderColor={borderCol}
                    bg={cardBg}
                  >
                    <Flex align="center" gap={3} minW={0}>
                      <Box
                        as={Icon}
                        boxSize="18px"
                        color={preferences[key] ? "#FF5A4E" : mutedCol}
                        flexShrink={0}
                      />
                      <Box minW={0}>
                        <Box fontSize="0.85rem" fontWeight={600} color={fgCol}>
                          {title}
                        </Box>
                        <Box fontSize="0.75rem" color={mutedCol}>
                          {description}
                        </Box>
                      </Box>
                    </Flex>

                    <Switch
                      size="md"
                      isChecked={preferences[key]}
                      isDisabled={savingPreferences}
                      onChange={(e) =>
                        updatePreferences({ [key]: e.target.checked })
                      }
                      aria-label={title}
                      sx={{
                        "span.chakra-switch__track[data-checked]": {
                          bg: "#FF5A4E",
                        },
                      }}
                    />
                  </Flex>
                ))}
              </Flex>
            </Flex>
          ) : loading && requests.length === 0 && items.length === 0 ? (
            <Flex py={16} justify="center" align="center">
              <Spinner color="#FF5A4E" />
            </Flex>
          ) : isEmpty ? (
            <Flex
              direction="column"
              align="center"
              justify="center"
              py={20}
              px={6}
              textAlign="center"
              gap={3}
            >
              <Flex
                w="52px"
                h="52px"
                borderRadius="full"
                align="center"
                justify="center"
                bg="rgba(255, 90, 78, 0.12)"
                color="#FF5A4E"
              >
                <TbBell size={24} aria-hidden="true" />
              </Flex>
              <Box fontWeight={600} fontSize="0.95rem">
                {allMuted
                  ? "Notificaciones silenciadas"
                  : "Sin notificaciones por ahora"}
              </Box>
              <Box fontSize="0.8125rem" color={mutedCol} maxW="260px">
                {allMuted
                  ? "Tienes todas las notificaciones desactivadas. Puedes reactivarlas desde el ícono de ajustes."
                  : "Aquí verás cuando interactúen con tus fotos o con tu perfil."}
              </Box>
            </Flex>
          ) : (
            <Flex direction="column">
              {requests.length > 0 && (
                <Box px={4} py={3}>
                  <Flex align="center" justify="space-between" mb={3}>
                    <Box
                      fontSize="0.75rem"
                      fontWeight={600}
                      textTransform="uppercase"
                      letterSpacing="0.05em"
                      color={mutedCol}
                    >
                      Solicitudes de seguimiento ({requests.length})
                    </Box>
                  </Flex>

                  <Flex direction="column" gap={3}>
                    {requests.map((req) => {
                      const busy = Boolean(processingActors[req.actorId]);
                      return (
                        <Flex
                          key={req.actorId}
                          direction="column"
                          gap={2.5}
                          p={3}
                          borderRadius="14px"
                          border="1px solid"
                          borderColor={borderCol}
                          bg={isDark ? "whiteAlpha.50" : "blackAlpha.50"}
                        >
                          <Flex align="center" gap={3}>
                            <Avatar
                              size="sm"
                              src={req.picture || undefined}
                              name={req.displayName}
                              cursor="pointer"
                              onClick={() => goToProfile(req.profileId)}
                            />
                            <Box flex={1} minW={0}>
                              <Box
                                as="button"
                                type="button"
                                textAlign="left"
                                fontSize="0.85rem"
                                fontWeight={600}
                                color={fgCol}
                                display="block"
                                maxW="100%"
                                overflow="hidden"
                                textOverflow="ellipsis"
                                whiteSpace="nowrap"
                                onClick={() => goToProfile(req.profileId)}
                              >
                                {req.displayName}
                              </Box>
                              <Box fontSize="0.75rem" color={mutedCol}>
                                Solicitó seguirte ·{" "}
                                {formatRelativeEs(req.createdAt)}
                              </Box>
                            </Box>
                          </Flex>

                          <Flex gap={2}>
                            <Button
                              type="button"
                              size="sm"
                              flex={1}
                              h="32px"
                              borderRadius="full"
                              bg="#FF5A4E"
                              color="#ffffff"
                              fontSize="0.8rem"
                              fontWeight={500}
                              isLoading={busy}
                              onClick={() =>
                                handleRequest(req.actorId, "accept")
                              }
                              _hover={{ bg: "#e64a3e" }}
                            >
                              Aceptar
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              flex={1}
                              h="32px"
                              borderRadius="full"
                              variant="outline"
                              borderColor={borderCol}
                              color={fgCol}
                              fontSize="0.8rem"
                              fontWeight={500}
                              isDisabled={busy}
                              onClick={() =>
                                handleRequest(req.actorId, "reject")
                              }
                              _hover={{ bg: hoverBg }}
                            >
                              Rechazar
                            </Button>
                          </Flex>
                        </Flex>
                      );
                    })}
                  </Flex>
                </Box>
              )}

              {requests.length > 0 && items.length > 0 && (
                <Divider borderColor={borderCol} my={1} />
              )}

              {items.length > 0 && (
                <Box py={2}>
                  <Box
                    px={5}
                    pb={2}
                    fontSize="0.75rem"
                    fontWeight={600}
                    textTransform="uppercase"
                    letterSpacing="0.05em"
                    color={mutedCol}
                  >
                    Actividad
                  </Box>

                  <Flex direction="column">
                    {items.map((item) => {
                      const isUnread = !item.readAt;
                      return (
                        <Flex
                          key={item.id}
                          as="button"
                          type="button"
                          align="center"
                          gap={3}
                          px={5}
                          py={3}
                          w="100%"
                          textAlign="left"
                          bg={
                            isUnread
                              ? "rgba(255, 90, 78, 0.07)"
                              : "transparent"
                          }
                          transition="background-color 0.15s ease"
                          _hover={{ bg: hoverBg }}
                          onClick={() => handleItemClick(item)}
                        >
                          <Avatar
                            size="sm"
                            src={item.actor.picture || undefined}
                            name={item.actor.displayName}
                          />
                          <Box flex={1} minW={0} fontSize="0.84rem">
                            <Box as="span" fontWeight={600} color={fgCol}>
                              {item.actor.displayName}
                            </Box>{" "}
                            <Box as="span" color={fgCol}>
                              {getNotificationMessage(item)}
                            </Box>
                            <Box fontSize="0.75rem" color={mutedCol} mt={0.5}>
                              {formatRelativeEs(item.createdAt)}
                            </Box>
                          </Box>

                          {item.postImage && (
                            <Box
                              as="img"
                              src={item.postImage}
                              alt="Miniatura de publicación"
                              w="40px"
                              h="40px"
                              borderRadius="8px"
                              objectFit="cover"
                              flexShrink={0}
                              border="1px solid"
                              borderColor={borderCol}
                            />
                          )}

                          {isUnread && (
                            <Box
                              w="8px"
                              h="8px"
                              borderRadius="full"
                              bg="#FF5A4E"
                              flexShrink={0}
                            />
                          )}
                        </Flex>
                      );
                    })}
                  </Flex>
                </Box>
              )}
            </Flex>
          )}
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );
}

export default NotificationsDrawer;
