import { FormEvent, useEffect, useState } from "react";
import { Poppins } from "next/font/google";
import moment from "moment";
import {
  Avatar,
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  IconButton,
  Input,
  InputGroup,
  InputLeftElement,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Select,
  SimpleGrid,
  Switch,
  useColorMode,
  useToast,
} from "@chakra-ui/react";
import { TbLock, TbX } from "react-icons/tb";

import { UserFull } from "@/types/User";
import { UpdateDummyUserPayload, updateUserById } from "@api/user";
import { updateMe } from "@api/social";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

type TitleValue = "mr" | "ms" | "mrs" | "miss" | "dr" | "";
type GenderValue = "male" | "female" | "other" | "";

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserFull | null;
  dummyUserId: string;
  initialIsPrivate: boolean;
  onSaved: (updatedUser: UserFull | null, nextIsPrivate: boolean) => void;
}

function toDateInputValue(value?: Date | string): string {
  if (!value) return "";
  const parsed = moment.utc(value);
  return parsed.isValid() ? parsed.format("YYYY-MM-DD") : "";
}

function EditProfileModal({
  isOpen,
  onClose,
  user,
  dummyUserId,
  initialIsPrivate,
  onSaved,
}: EditProfileModalProps) {
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";
  const toast = useToast();

  const [title, setTitle] = useState<TitleValue>("");
  const [gender, setGender] = useState<GenderValue>("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [phone, setPhone] = useState("");
  const [isPrivate, setIsPrivate] = useState(initialIsPrivate);
  const [saving, setSaving] = useState(false);
  const [providerLabel, setProviderLabel] = useState("Google");

  useEffect(() => {
    if (!isOpen) return;
    setTitle((user?.title as TitleValue) || "");
    setGender((user?.gender as GenderValue) || "");
    setFirstName(user?.firstName || "");
    setLastName(user?.lastName || "");
    setDateOfBirth(toDateInputValue(user?.dateOfBirth));
    setPhone(user?.phone || "");
    setIsPrivate(initialIsPrivate);

    if (typeof window !== "undefined") {
      const login = window.localStorage.getItem("login");
      setProviderLabel(login === "facebook" ? "Facebook" : "Google");
    }
  }, [isOpen, user, initialIsPrivate]);

  const surfaceBg = isDark ? "#18181b" : "#ffffff";
  const borderCol = isDark ? "#2a2a2e" : "#e5e3dc";
  const inputBg = isDark ? "#121215" : "#fafafa";
  const disabledBg = isDark ? "#222226" : "#f1f0ec";
  const fgCol = isDark ? "#f2f0ea" : "#141416";
  const mutedCol = isDark ? "#8e8c86" : "#6c757d";
  const hoverBg = isDark ? "whiteAlpha.100" : "blackAlpha.50";

  const labelProps = {
    fontSize: "0.75rem",
    fontWeight: 500,
    color: mutedCol,
    mb: 1.5,
  };

  const inputProps = {
    h: "40px",
    bg: inputBg,
    borderColor: borderCol,
    borderRadius: "10px",
    fontSize: "0.875rem",
    color: fgCol,
    _hover: { borderColor: mutedCol },
    _focusVisible: {
      borderColor: "#FF5A4E",
      boxShadow: "0 0 0 1px #FF5A4E",
    },
  };

  const fullName = `${firstName} ${lastName}`.trim() || "Usuario";
  const maxDate = moment().format("YYYY-MM-DD");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanFirst = firstName.trim();
    const cleanLast = lastName.trim();

    if (cleanFirst.length < 2 || cleanFirst.length > 50) {
      toast({
        title: "Nombre inválido",
        description: "El nombre debe tener entre 2 y 50 caracteres.",
        status: "warning",
        duration: 3500,
      });
      return;
    }

    if (cleanLast.length < 2 || cleanLast.length > 50) {
      toast({
        title: "Apellido inválido",
        description: "El apellido debe tener entre 2 y 50 caracteres.",
        status: "warning",
        duration: 3500,
      });
      return;
    }

    setSaving(true);
    try {
      const dummyPayload: UpdateDummyUserPayload = {
        title,
        firstName: cleanFirst,
        lastName: cleanLast,
        gender,
        phone: phone.trim(),
        ...(dateOfBirth
          ? {
              dateOfBirth: new Date(
                `${dateOfBirth}T00:00:00.000Z`,
              ).toISOString(),
            }
          : {}),
      };

      const [updatedDummy] = await Promise.all([
        dummyUserId
          ? updateUserById(dummyUserId, dummyPayload)
          : Promise.resolve(null),
        updateMe({
          firstName: cleanFirst,
          lastName: cleanLast,
          displayName: `${cleanFirst} ${cleanLast}`.trim(),
          isPrivate,
        }),
      ]);

      const mergedUser: UserFull | null =
        updatedDummy ||
        (user
          ? {
              ...user,
              title,
              firstName: cleanFirst,
              lastName: cleanLast,
              gender,
              phone: phone.trim(),
              dateOfBirth: dateOfBirth
                ? new Date(`${dateOfBirth}T00:00:00.000Z`)
                : user.dateOfBirth,
            }
          : null);

      onSaved(mergedUser, isPrivate);
      toast({
        title: "Perfil actualizado",
        status: "success",
        duration: 3000,
      });
      onClose();
    } catch {
      toast({
        title: "No se pudo guardar los cambios",
        description: "Verifica los datos e inténtalo de nuevo.",
        status: "error",
        duration: 3500,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} isCentered size="lg">
      <ModalOverlay bg="blackAlpha.700" backdropFilter="blur(4px)" />
      <ModalContent
        as="form"
        onSubmit={handleSubmit}
        className={poppins.className}
        bg={surfaceBg}
        color={fgCol}
        border="1px solid"
        borderColor={borderCol}
        borderRadius="18px"
        mx={3}
        maxW="540px"
        maxH="90dvh"
        overflow="hidden"
      >
        <ModalHeader
          px={6}
          py={4}
          borderBottom="1px solid"
          borderColor={borderCol}
        >
          <Flex align="center" justify="space-between">
            <Box as="span" fontSize="1.05rem" fontWeight={600}>
              Editar perfil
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

        <ModalBody px={6} py={5} overflowY="auto">
          <Flex direction="column" gap={5}>
            <Flex align="center" gap={3.5}>
              <Avatar
                w="52px"
                h="52px"
                name={fullName}
                src={user?.picture || undefined}
              />
              <Box>
                <Box fontSize="0.875rem" fontWeight={500} color={fgCol}>
                  Foto de perfil
                </Box>
                <Flex
                  align="center"
                  gap={1.5}
                  mt={0.5}
                  fontSize="0.75rem"
                  color={mutedCol}
                >
                  <Box as={TbLock} boxSize="13px" flexShrink={0} />
                  <Box as="span">
                    Viene de tu cuenta de {providerLabel} y no se puede cambiar
                  </Box>
                </Flex>
              </Box>
            </Flex>

            <Box>
              <Box fontSize="0.85rem" fontWeight={600} mb={3} color={fgCol}>
                Datos personales
              </Box>

              <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3.5}>
                <FormControl>
                  <FormLabel {...labelProps}>Título</FormLabel>
                  <Select
                    {...inputProps}
                    value={title}
                    onChange={(e) => setTitle(e.target.value as TitleValue)}
                  >
                    <option value="">Sin título</option>
                    <option value="mr">Sr. (mr)</option>
                    <option value="ms">Sra. / Srta. (ms)</option>
                    <option value="mrs">Sra. (mrs)</option>
                    <option value="miss">Srta. (miss)</option>
                    <option value="dr">Dr. (dr)</option>
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel {...labelProps}>Género</FormLabel>
                  <Select
                    {...inputProps}
                    value={gender}
                    onChange={(e) => setGender(e.target.value as GenderValue)}
                  >
                    <option value="">Sin especificar</option>
                    <option value="male">Masculino</option>
                    <option value="female">Femenino</option>
                    <option value="other">Otro</option>
                  </Select>
                </FormControl>

                <FormControl isRequired>
                  <FormLabel {...labelProps}>Nombre</FormLabel>
                  <Input
                    {...inputProps}
                    value={firstName}
                    minLength={2}
                    maxLength={50}
                    onChange={(e) => setFirstName(e.target.value)}
                  />
                </FormControl>

                <FormControl isRequired>
                  <FormLabel {...labelProps}>Apellido</FormLabel>
                  <Input
                    {...inputProps}
                    value={lastName}
                    minLength={2}
                    maxLength={50}
                    onChange={(e) => setLastName(e.target.value)}
                  />
                </FormControl>

                <FormControl>
                  <FormLabel {...labelProps}>Fecha de nacimiento</FormLabel>
                  <Input
                    {...inputProps}
                    type="date"
                    min="1900-01-01"
                    max={maxDate}
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                  />
                </FormControl>

                <FormControl>
                  <FormLabel {...labelProps}>Teléfono</FormLabel>
                  <Input
                    {...inputProps}
                    type="tel"
                    placeholder="+57 300 123 4567"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </FormControl>
              </SimpleGrid>

              <FormControl mt={3.5}>
                <FormLabel {...labelProps}>Email</FormLabel>
                <InputGroup>
                  <InputLeftElement pointerEvents="none" h="40px" color={mutedCol}>
                    <TbLock size={15} aria-hidden="true" />
                  </InputLeftElement>
                  <Input
                    h="40px"
                    pl="36px"
                    bg={disabledBg}
                    borderColor={borderCol}
                    borderRadius="10px"
                    fontSize="0.875rem"
                    color={mutedCol}
                    value={user?.email || ""}
                    isReadOnly
                    isDisabled
                    _disabled={{
                      opacity: 1,
                      cursor: "not-allowed",
                      bg: disabledBg,
                      color: mutedCol,
                    }}
                  />
                </InputGroup>
              </FormControl>
            </Box>

            <Box>
              <Box fontSize="0.85rem" fontWeight={600} mb={2.5} color={fgCol}>
                Privacidad
              </Box>

              <Flex
                align="center"
                justify="space-between"
                gap={3}
                px={4}
                py={3.5}
                borderRadius="12px"
                border="1px solid"
                borderColor={borderCol}
                bg={inputBg}
              >
                <Flex align="center" gap={3}>
                  <Box as={TbLock} boxSize="18px" color={mutedCol} flexShrink={0} />
                  <Box>
                    <Box fontSize="0.85rem" fontWeight={500} color={fgCol}>
                      Cuenta privada
                    </Box>
                    <Box fontSize="0.75rem" color={mutedCol}>
                      Solo tus seguidores aprobados ven tus fotos.
                    </Box>
                  </Box>
                </Flex>

                <Switch
                  size="md"
                  isChecked={isPrivate}
                  onChange={(e) => setIsPrivate(e.target.checked)}
                  aria-label="Cuenta privada"
                  sx={{
                    "span.chakra-switch__track[data-checked]": {
                      bg: "#FF5A4E",
                    },
                  }}
                />
              </Flex>
            </Box>
          </Flex>
        </ModalBody>

        <ModalFooter
          px={6}
          py={3.5}
          borderTop="1px solid"
          borderColor={borderCol}
          gap={2.5}
        >
          <Button
            type="button"
            variant="outline"
            h="38px"
            px={4}
            borderRadius="10px"
            borderColor={borderCol}
            color={fgCol}
            fontSize="0.85rem"
            fontWeight={500}
            isDisabled={saving}
            onClick={onClose}
            _hover={{ bg: hoverBg }}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            h="38px"
            px={5}
            borderRadius="10px"
            bg={isDark ? "#f2f0ea" : "#141416"}
            color={isDark ? "#141416" : "#ffffff"}
            fontSize="0.85rem"
            fontWeight={600}
            isLoading={saving}
            _hover={{ opacity: 0.9 }}
          >
            Guardar cambios
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

export default EditProfileModal;
