export type { User, UserListResponse, UserStats } from "./schemas";

export type UserId = string | number;

export type QueryParams = Record<string, string | number | boolean | undefined | null>;
