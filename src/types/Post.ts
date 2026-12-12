import { UserPreview } from "./User";

export interface Post {
  id: string;
  text: string;
  image: string;
  likes: number;
  dbLikes?: number;
  likedByMe?: boolean;
  savedByMe?: boolean;
  tags: Array<string>;
  publishDate: string;
  owner: UserPreview;
}
