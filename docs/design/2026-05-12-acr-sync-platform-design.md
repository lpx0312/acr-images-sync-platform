# ACR Images Sync Platform 设计文档

## 1. 概述

### 1.1 项目目标

构建一个开源的 Docker 镜像同步管理平台，用于管理从 Docker Hub 等源仓库同步镜像到阿里云 ACR 的过程。采用 Next.js + Supabase + Vercel 的无后端架构，通过 GitHub Actions 执行实际的镜像同步操作。

### 1.2 核心特性

- 开箱即用：首次访问自动进入设置向导
- 多 ACR 支持：可配置多个 ACR 仓库
- 镜像同步：支持单镜像和批量同步
- GitHub Actions 集成：通过 workflow_dispatch 触发同步
- 用户管理：基于角色的权限控制
- ACR 镜像管理：查看 ACR 中的镜像列表

### 1.3 技术栈

| 模块 | 技术 |
|------|------|
| 前端框架 | Next.js (App Router) |
| UI 库 | shadcn/ui + Tailwind CSS |
| 数据库 | Supabase (PostgreSQL) |
| 认证 | Supabase Auth |
| 部署 | Vercel |
| 镜像同步 | GitHub Actions (workflow_dispatch) |

## 2. 架构设计

### 2.1 系统架构

```mermaid
graph TB
    User["用户浏览器"] -->|访问| NextJS["Next.js (Vercel)"]
    NextJS -->|认证| SupabaseAuth["Supabase Auth"]
    NextJS -->|读写| SupabaseDB["Supabase DB"]
    NextJS -->|更新 images.txt| GitHubAPI["GitHub API"]
    NextJS -->|触发 workflow_dispatch| GitHubAPI
    GitHubAPI -->|触发| GHActions["GitHub Actions"]
    GHActions -->|sync.py| ACR["阿里云 ACR"]
    NextJS -->|查询镜像| ACRAPI["ACR Registry API"]
```

### 2.2 同步流程

1. 用户在前端填写镜像列表，选择目标 ACR
2. Next.js API 记录同步记录到 Supabase
3. Next.js API 通过 GitHub API 更新 images.txt（commit）
4. Next.js API 通过 GitHub API 触发 workflow_dispatch（传入 ACR 配置）
5. GitHub Actions 执行 sync.py 同步镜像
6. Next.js API 轮询 workflow run 状态，更新同步记录

### 2.3 GitHub Actions 微调

**关键变更：去掉 push 触发，只保留 workflow_dispatch。**

新增 inputs 参数：
- aliyun_registry
- aliyun_namespace
- aliyun_registry_user
- aliyun_registry_password

env 部分改为读取 inputs：
```yaml
env:
  ALIYUN_REGISTRY: "${{ github.event.inputs.aliyun_registry }}"
  ALIYUN_NAME_SPACE: "${{ github.event.inputs.aliyun_namespace }}"
  ALIYUN_REGISTRY_USER: "${{ github.event.inputs.aliyun_registry_user }}"
  ALIYUN_REGISTRY_PASSWORD: "${{ github.event.inputs.aliyun_registry_password }}"
```

sync.py 完全不改。

## 3. 数据库设计

### 3.1 表结构总览

| 表名 | 用途 |
|------|------|
| user_profiles | 用户角色权限 |
| system_configs | 系统配置（GitHub 等） |
| acr_registries | ACR 配置（支持多个） |
| sync_records | 镜像同步记录（每条镜像独立） |
| acr_images | ACR 镜像信息（repo + tag） |
| login_logs | 登录日志 |

### 3.2 user_profiles 表

```sql
CREATE TABLE user_profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 3.3 system_configs 表

```sql
CREATE TABLE system_configs (
  id BIGSERIAL PRIMARY KEY,
  config_key TEXT UNIQUE NOT NULL,
  config_value TEXT,
  description TEXT,
  is_encrypted BOOLEAN DEFAULT FALSE,
  config_group TEXT DEFAULT 'default',
  display_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

配置项说明：

| config_group | config_key | 说明 | is_encrypted |
|-------------|------------|------|--------------|
| github | repo_url | GitHub 仓库地址 | false |
| github | username | GitHub 用户名 | false |
| github | token | GitHub PAT | true |
| github | email | Git 提交邮箱 | false |
| github | branch | 工作分支 | false |
| system | workflow_file | workflow 文件名 | false |
| system | max_concurrent | 最大并发数 | false |
| system | retry_count | 重试次数 | false |

### 3.4 acr_registries 表

```sql
CREATE TABLE acr_registries (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  registry TEXT NOT NULL,
  namespace TEXT NOT NULL,
  username TEXT NOT NULL,
  password TEXT NOT NULL,
  auth_server TEXT,
  is_default BOOLEAN DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 3.5 sync_records 表

```sql
CREATE TABLE sync_records (
  id BIGSERIAL PRIMARY KEY,
  original_image TEXT NOT NULL,
  acr_image TEXT,
  tag TEXT,
  acr_registry_id BIGINT REFERENCES acr_registries(id),
  sync_status TEXT NOT NULL DEFAULT 'pending',
  error_message TEXT,
  github_run_id TEXT,
  github_action_url TEXT,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  duration INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_sync_records_status ON sync_records(sync_status);
CREATE INDEX idx_sync_records_acr ON sync_records(acr_registry_id);
```

### 3.6 acr_images 表

```sql
CREATE TABLE acr_images (
  id BIGSERIAL PRIMARY KEY,
  acr_registry_id BIGINT REFERENCES acr_registries(id),
  repo_name TEXT NOT NULL,
  tag TEXT NOT NULL,
  original_input TEXT,
  architectures TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_acr_images_repo ON acr_images(acr_registry_id, repo_name);
```

### 3.7 login_logs 表

```sql
CREATE TABLE login_logs (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  username TEXT NOT NULL,
  ip TEXT,
  user_agent TEXT,
  status TEXT NOT NULL,
  message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

## 4. 页面设计

### 4.1 /setup - 设置向导

步骤1: 创建管理员账号（用户名、密码）
步骤2: 配置 GitHub 仓库（URL、用户名、Token、邮箱、分支）
步骤3: 配置 ACR（名称、Registry、Namespace、用户名、密码，支持多个）
步骤4: 完成

### 4.2 /login - 登录页

用户名、密码、记住我

### 4.3 /sync - 镜像同步（主菜单）

- 同步总览卡片（成功/失败/待同步/总数）
- 单镜像同步：源地址 + ACR 选择 + 开始同步 + 模拟同步
- 批量同步：文本框（手动输入 + 文件导入）+ ACR 选择 + 批量同步 + 模拟同步
- 同步记录表（近期，可跳转 GitHub Actions）

### 4.4 /sync/history - 同步历史

- 筛选：状态、ACR、时间范围
- 搜索：镜像名
- 列：镜像地址、目标 ACR、状态、耗时、时间、GitHub Actions 链接

### 4.5 /images - 镜像列表

- ACR Tab 切换
- Repo 列表（搜索框 + 卡片/列表）
- Tag 列表（搜索框 + 架构 badge）

### 4.6 /github - GitHub Actions

- API 状态卡片（limit/remaining/reset）
- 运行记录表（可跳转 GitHub Actions）

### 4.7 /config - 系统配置

- GitHub 配置表单
- ACR 配置管理（列表 + 新增 + 编辑 + 测试连接）
- 系统配置

### 4.8 /users - 用户管理

- 用户列表（角色、状态、操作）
- 新增/编辑用户
- 登录日志

## 5. API 设计

### 5.1 API 路由

```
GET    /api/setup/status
POST   /api/setup/init

POST   /api/auth/login
GET    /api/auth/me
PUT    /api/auth/password
POST   /api/auth/logout

GET    /api/users
POST   /api/users
PUT    /api/users/:id
DELETE /api/users/:id
GET    /api/login-logs

POST   /api/sync/submit
POST   /api/sync/mock
GET    /api/sync/tasks
GET    /api/sync/tasks/:id

GET    /api/images/repos
GET    /api/images/tags
POST   /api/images/refresh

GET    /api/github/runs
GET    /api/github/runs/:id
GET    /api/github/rate-limit

GET/PUT /api/config/github
GET    /api/config/acrs
POST   /api/config/acrs
PUT    /api/config/acrs/:id
DELETE /api/config/acrs/:id
POST   /api/config/acrs/:id/test
GET/PUT /api/config/system
```

## 6. 安全设计

- 用户密码：Supabase Auth 管理（bcrypt）
- ACR 密码：AES-256 加密存储
- GitHub Token：AES-256 加密存储
- API 返回：不返回密码/Token 明文

环境变量（仅 3 个）：
```
NEXT_PUBLIC_SUPABASE_URL
SUPABASE_SERVICE_ROLE_KEY
ENCRYPTION_KEY
```

## 7. 项目目录结构

```
app/
  layout.tsx
  page.tsx
  login/page.tsx
  setup/page.tsx
  (authenticated)/
    layout.tsx
    sync/page.tsx
    sync/history/page.tsx
    images/page.tsx
    github/page.tsx
    config/page.tsx
    users/page.tsx
  api/
    setup/status/route.ts
    setup/init/route.ts
    auth/...
    sync/...
    images/...
    github/...
    config/...
components/
  ui/
  layout/
  sync/
  images/
  github/
  config/
lib/
  supabase/
  github/
  acr/
  crypto.ts
  utils.ts
middleware.ts
supabase/migrations/
```

## 8. 实施计划

1. 项目初始化 + 基础设施
2. 设置向导 + 用户管理
3. 系统配置
4. 镜像同步核心功能
5. 镜像管理 + GitHub Actions
6. 完善 + 部署

## 9. 已知限制

- ACR 镜像删除功能暂不实现（Vercel 无 skopeo）
- ACR 个人版无法列举所有 repo，通过同步时自动记录
- ACR 密码和 GitHub Token 需要加密存储
