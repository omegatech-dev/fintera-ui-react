import { z } from "zod";
import { apiClient } from "../../lib/apiClient";

export type LoginCredentials = {
  email: string;
  password: string;
};

const sessionUserIdSchema = z.union([z.string(), z.number()]);

const sessionUserSchema = z
  .looseObject({
    id: sessionUserIdSchema.optional(),
    ID: sessionUserIdSchema.optional(),
    role: z.string().optional(),
    email: z.string().nullable().optional(),
    full_name: z.string().nullable().optional(),
  })
  .superRefine((user, ctx) => {
    if (user.id === undefined && user.ID === undefined) {
      ctx.addIssue({
        code: "custom",
        message: "User id is required",
        path: ["id"],
      });
    }
    if (user.role === undefined) {
      ctx.addIssue({
        code: "custom",
        message: "User role is required",
        path: ["role"],
      });
    }
  });

export const authSessionSchema = z.looseObject({
  token: z.string(),
  refresh_token: z.string().nullable().optional(),
  user: sessionUserSchema,
});

export const authMessageResponseSchema = z.looseObject({
  message: z.string(),
});

export type AuthSession = z.infer<typeof authSessionSchema>;
export type AuthMessageResponse = z.infer<typeof authMessageResponseSchema>;

export const authApi = {
  login: (credentials: LoginCredentials): Promise<AuthSession> =>
    apiClient.post("/api/v1/auth/login", credentials, {
      schema: authSessionSchema,
    }),
  refresh: (refreshToken: string): Promise<AuthSession> =>
    apiClient.post(
      "/api/v1/auth/refresh",
      { refresh_token: refreshToken },
      { schema: authSessionSchema }
    ),
  logout: (): Promise<AuthMessageResponse> =>
    apiClient.post("/api/v1/auth/logout", undefined, {
      schema: authMessageResponseSchema,
    }),
  impersonate: (userId: string | number): Promise<AuthSession> =>
    apiClient.post(`/api/v1/users/${userId}/impersonate`, undefined, {
      schema: authSessionSchema,
    }),
};
