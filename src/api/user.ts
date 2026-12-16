import { UserFull } from "@/types/User";

import api from "./axiosConfig";

export interface UpdateDummyUserPayload {
  title?: "mr" | "ms" | "mrs" | "miss" | "dr" | "";
  firstName?: string;
  lastName?: string;
  gender?: "male" | "female" | "other" | "";
  dateOfBirth?: string;
  phone?: string;
}

async function getUserById(userId: string): Promise<UserFull> {
  const { data } = await api.get<UserFull>(`/user/${userId}`);

  return data;
}

async function updateUserById(
  userId: string,
  payload: UpdateDummyUserPayload,
): Promise<UserFull> {
  const { data } = await api.put<UserFull>(`/user/${userId}`, payload);

  return data;
}

export { getUserById, updateUserById };
