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
  useColorMode,
} from "@chakra-ui/react";
import { TbBell, TbChecks, TbX } from "react-icons/tb";

import { NotificationItem } from "@api/social";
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

function getNotificationMessage(type: NotificationItem["type"]): string {
  switch (type) {
    case "new_follower":
      return "comenzó a seguirte.";
    case "follow_accepted":
      return "aceptó tu solicitud de seguimiento.";
    case "follow_request":
      return "solicitó seguirte.";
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

  const items = useNotificationsStore((s) => s.items);
  const requests = useNotificationsStore((s) => s.requests);
  const unreadCount = useNotificationsStore((s) => s.unreadCount);
  const loading = useNotificationsStore((s) => s.loading);
  const processingActors = useNotificationsStore((s) => s.processingActors);
  const markAllRead = useNotificationsStore((s) => s.markAllRead);
  const markOneRead = useNotificationsStore((s) => s.markOneRead);
  const handleRequest = useNotificationsStore((s) => s.handleRequest);

  const surfaceBg = isDark ? "#141417" : "#ffffff";
  const borderCol = isDark ? "#2a2a2e" : "#e5e3dc";
  const fgCol = isDark ? "#f2f0ea" : "#141416";
  const mutedCol = isDark ? "#8e8c86" : "#6c757d";
  const hoverBg = isDark ? "whiteAlpha.100" : "blackAlpha.50";

  const goToProfile = (profileId: string) => {
    onClose();
    router.push(`/profile/${profileId}`);
  };

  const isEmpty = !loading && requests.length === 0 && items.length === 0;

  return (
    <Drawer
      isOpen={isOpen}
      placement="left"
      onClose={onClose}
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
        maxW={{ base: "100vw", sm: "380px" }}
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

            <Flex align="center" gap={1}>
              {unreadCount > 0 && (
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
                  Marcar leídas
                </Button>
              )}
              <IconButton
                type="button"
                aria-label="Cerrar notificaciones"
                icon={<TbX size={18} aria-hidden="true" />}
                size="sm"
                variant="ghost"
                isRound
                color={mutedCol}
                onClick={onClose}
                _hover={{ color: fgCol, bg: hoverBg }}
              />
            </Flex>
          </Flex>
        </DrawerHeader>

        <DrawerBody px={0} py={2}>
          {loading && requests.length === 0 && items.length === 0 ? (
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
                Sin notificaciones por ahora
              </Box>
              <Box fontSize="0.8125rem" color={mutedCol} maxW="260px">
                Aquí verás cuando alguien te siga, te envíe solicitud o acepte
                la tuya.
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
                          onClick={() => {
                            if (isUnread) markOneRead(item.id);
                            goToProfile(item.actor.profileId);
                          }}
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
                              {getNotificationMessage(item.type)}
                            </Box>
                            <Box fontSize="0.75rem" color={mutedCol} mt={0.5}>
                              {formatRelativeEs(item.createdAt)}
                            </Box>
                          </Box>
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
