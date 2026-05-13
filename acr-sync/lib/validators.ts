import { z } from "zod";

export const loginSchema = z.object({
  username: z.string().min(1, "用户名不能为空"),
  password: z.string().min(6, "密码至少 6 位"),
});

export const createUserSchema = z.object({
  username: z
    .string()
    .min(2, "用户名至少 2 个字符")
    .max(50, "用户名最多 50 个字符")
    .regex(/^[a-zA-Z0-9_]+$/, "用户名只能包含字母、数字和下划线"),
  password: z.string().min(6, "密码至少 6 位").max(100, "密码最多 100 个字符"),
  role: z.enum(["admin", "user"]).default("user"),
});

export const updateUserSchema = z.object({
  username: z
    .string()
    .min(2, "用户名至少 2 个字符")
    .max(50, "用户名最多 50 个字符")
    .regex(/^[a-zA-Z0-9_]+$/, "用户名只能包含字母、数字和下划线")
    .optional(),
  role: z.enum(["admin", "user"]).optional(),
  status: z.enum(["active", "disabled"]).optional(),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "当前密码不能为空"),
    newPassword: z.string().min(6, "新密码至少 6 位").max(100, "新密码最多 100 个字符"),
    confirmPassword: z.string().min(1, "确认密码不能为空"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "两次密码不一致",
    path: ["confirmPassword"],
  });

export const githubConfigSchema = z.object({
  repo_url: z
    .string()
    .min(1, "仓库地址不能为空")
    .regex(/^https:\/\/github\.com\/.+\/.+$/, "请输入有效的 GitHub 仓库地址"),
  username: z.string().min(1, "用户名不能为空"),
  token: z.string().min(1, "Token 不能为空"),
  email: z.string().email("请输入有效的邮箱地址"),
  branch: z.string().min(1, "分支不能为空").default("main"),
});

export const acrRegistrySchema = z.object({
  name: z.string().min(1, "名称不能为空").max(100, "名称最多 100 个字符"),
  registry: z
    .string()
    .min(1, "Registry 不能为空")
    .regex(/^[a-zA-Z0-9.-]+$/, "请输入有效的 Registry 地址"),
  namespace: z.string().min(1, "Namespace 不能为空"),
  username: z.string().min(1, "用户名不能为空"),
  password: z.string().min(1, "密码不能为空"),
  auth_server: z.string().optional(),
  is_default: z.boolean().default(false),
});

export const systemConfigSchema = z.object({
  workflow_file: z.string().min(1, "Workflow 文件名不能为空"),
  max_concurrent: z.coerce.number().int("必须是整数").min(1, "最小为 1").max(10, "最大为 10"),
  retry_count: z.coerce.number().int("必须是整数").min(0, "最小为 0").max(5, "最大为 5"),
});

export const syncImageSchema = z.object({
  image: z
    .string()
    .min(1, "镜像地址不能为空")
    .regex(/^[a-zA-Z0-9._\-\/:]+(:[a-zA-Z0-9._\-]+)?$/, "请输入有效的镜像地址"),
  acr_registry_id: z.coerce.number().int().min(1, "请选择 ACR"),
});

export const batchSyncSchema = z.object({
  images: z.string().min(1, "镜像列表不能为空"),
  acr_registry_id: z.coerce.number().int().min(1, "请选择 ACR"),
});

export const setupInitSchema = z.object({
  admin: z.object({
    username: z
      .string()
      .min(2, "用户名至少 2 个字符")
      .max(50)
      .regex(/^[a-zA-Z0-9_]+$/, "用户名只能包含字母、数字和下划线"),
    password: z.string().min(6, "密码至少 6 位").max(100),
  }),
  github: z.object({
    repo_url: z.string().min(1, "仓库地址不能为空"),
    username: z.string().min(1, "用户名不能为空"),
    token: z.string().min(1, "Token 不能为空"),
    email: z.string().email("请输入有效的邮箱地址"),
    branch: z.string().default("main"),
  }),
  acr: z
    .array(
      z.object({
        name: z.string().min(1, "名称不能为空"),
        registry: z.string().min(1, "Registry 不能为空"),
        namespace: z.string().min(1, "Namespace 不能为空"),
        username: z.string().min(1, "用户名不能为空"),
        password: z.string().min(1, "密码不能为空"),
        is_default: z.boolean().default(false),
      })
    )
    .min(1, "至少配置一个 ACR"),
});
