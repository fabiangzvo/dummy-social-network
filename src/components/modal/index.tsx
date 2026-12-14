import { ReactNode } from "react";
import {
  Modal as ChakraModal,
  ModalOverlay,
  ModalBody,
  ModalCloseButton,
  ModalContent,
} from "@chakra-ui/react";

interface ModalProps {
  onClose: () => void;
  isOpen: boolean;
  children: ReactNode;
  bodyId?: string;
  size?: string;
  modalContentId?: string;
  hideCloseButton?: boolean;
}

function Modal(props: ModalProps) {
  const {
    children,
    isOpen,
    onClose,
    bodyId,
    size = "4xl",
    modalContentId,
    hideCloseButton = false,
  } = props;

  return (
    <ChakraModal
      isCentered
      onClose={onClose}
      isOpen={isOpen}
      motionPreset="slideInBottom"
      size={size}
    >
      <ModalOverlay />
      <ModalContent className={modalContentId}>
        {!hideCloseButton && <ModalCloseButton />}
        <ModalBody id={bodyId}>{children}</ModalBody>
      </ModalContent>
    </ChakraModal>
  );
}

export default Modal;
