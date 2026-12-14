import { useState, MouseEventHandler, useEffect } from "react";
import { Box } from "@chakra-ui/react";

import { getTags } from "@api/tag";
import ListOfTags from "@components/listOfTags";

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

  const [tags, setTags] = useState([] as string[]);
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    async function getInitialData() {
      setLoading(true);
      const { data } = await getTags({});

      const cleanTagRegex = /^[\p{Script=Latin}0-9_\s-]{2,30}$/u;

      const listOfTags = data.reduce(
        (tagList: Array<string>, currentValue: string) => {
          const tag =
            typeof currentValue === "string" ? currentValue.trim() : "";
          if (!tag || !cleanTagRegex.test(tag)) return tagList;

          return [...tagList, tag];
        },
        [],
      );

      setTags(listOfTags);

      setLoading(false);
    }

    getInitialData();
  }, []);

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
