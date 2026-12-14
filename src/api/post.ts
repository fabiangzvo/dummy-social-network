import { Post } from "@/types/Post";
import { PaginateApiResponse, Pagination } from "@/types/Paginate";

import api from "./axiosConfig";

interface PostByTagInterface extends Pagination {
  tagId: string;
}

interface PostByUserInterface extends Pagination {
  userId: string;
}

async function getPosts({
  page = 0,
  limit = 20,
}: Pagination): Promise<PaginateApiResponse<Post>> {
  const { data } = await api.get<PaginateApiResponse<Post>>("/post", {
    params: { limit, page },
  });

  return data;
}

async function getPostsByTag({
  page = 0,
  limit = 20,
  tagId,
}: PostByTagInterface): Promise<PaginateApiResponse<Post>> {
  const { data } = await api.get<PaginateApiResponse<Post>>(
    `/tag/${tagId}/post`,
    {
      params: { limit, page },
    }
  );

  return data;
}

async function getPostsByUser({
  page = 0,
  limit = 20,
  userId,
}: PostByUserInterface): Promise<PaginateApiResponse<Post>> {
  const { data } = await api.get<PaginateApiResponse<Post>>(
    `/user/${userId}/post`,
    {
      params: { limit, page },
    }
  );

  return data;
}

async function getPostById(postId: string): Promise<Post> {
  const { data } = await api.get<Post>(`/post/${postId}`);

  return data;
}

export { getPosts, getPostsByTag, getPostsByUser, getPostById };
