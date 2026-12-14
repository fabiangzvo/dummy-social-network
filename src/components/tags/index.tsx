import { MouseEventHandler } from "react";
import { Box } from "@chakra-ui/react";

import ListOfTags from "@components/listOfTags";
import { useTagsStore } from "@store/tagsStore";

import style from "./style.module.css";

interface TagsProps {
  onClick?: MouseEventHandler<HTMLElement>;
  isSelectedTag?: boolean;
  selectedTag?: string;
  onApplyTag?: (tag: string) => void;
  onClose?: () => void;
}

function Tags(props: TagsProps) {
  const {
    onClick,
    isSelectedTag = false,
    selectedTag = "",
    onApplyTag,
    onClose,
  } = props;

  const { tags, loading } = useTagsStore();

  return (
    <Box className={style.container}>
      <ListOfTags
        items={tags}
        loading={loading}
        onClick={onClick}
        isSelectedTag={isSelectedTag}
        selectedTag={selectedTag}
        onApplyTag={onApplyTag}
        onClose={onClose}
      />
    </Box>
  );
}

export default Tags;
