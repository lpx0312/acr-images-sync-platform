# ACR Images Sync Platform

Docker 镜像同步管理平台 -- 将公共 Docker 镜像同步到阿里云容器镜像服务 (ACR)。

## 功能特性

- **镜像同步**: 支持单个和批量 Docker 镜像同步到 ACR
- **多 ACR 支持**: 可配置多个 ACR 注册表，灵活选择目标
- **GitHub Actions 集成**: 通过 GitHub Actions 自动触发同步任务
- **任务管理**: 查看同步任务状态、历史记录和日志
- **镜像浏览**: 浏览 ACR 中的镜像仓库和标签
- **用户管理**: 多用户支持，角色权限控制（管理员/普通用户）
- **系统配置**: 灵活的系统参数配置
- **操作日志**: 记录用户登录和操作行为

## 技术栈

| 类别 | 技术 |
|------|------|
| 框架 | Next.js 16 (App Router) |
| UI | Tailwind CSS 4 + shadcn/ui (base-ui) |
| 数据库 | Supabase (PostgreSQL) |
| 认证 | Supabase Auth |
| GitHub | Octokit |
| 表单 | React Hook Form + Zod |
| 图标 | Lucide React |
| 通知 | Sonner |

## 快速开始

### 前置条件

- Node.js 18+
- Supabase 项目
- GitHub 仓库（用于触发 Actions）

### 1. 克隆项目

```bash
git clone <your-repo-url>
cd acr-sync
```

### 2. 安装依赖

```bash
npm install
```

### 3. 配置环境变量

复制环境变量模板：

```bash
cp .env.example .env.local
```

编辑 `.env.local`，填入实际值：

| 变量名 | 说明 |
|--------|------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 项目 URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase 匿名密钥 |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase 服务端密钥 |
| `ENCRYPTION_KEY` | 32 位加密密钥（用于加密存储 ACR 密码和 Token） |

### 4. 配置 Supabase

在 Supabase 控制台的 SQL Editor 中执行数据库迁移脚本来创建所需表和函数。

### 5. 启动开发服务器

```bash
npm run dev
```

访问 http://localhost:3000，首次访问会引导进入初始化设置流程。

## 项目结构

```
app/
  (authenticated)/     # 需要认证的页面
    config/            # 系统配置
    github/            # GitHub Actions 管理
    images/            # 镜像浏览
    sync/              # 镜像同步
    users/             # 用户管理
  api/                 # API 路由
    auth/              # 认证相关
    config/            # 配置管理
    github/            # GitHub 集成
    images/            # 镜像查询
    setup/             # 初始化设置
    sync/              # 同步任务
    users/             # 用户管理
  login/               # 登录页
  setup/               # 初始化设置页
components/
  layout/              # 布局组件（Header, Sidebar, UserNav）
  ui/                  # UI 组件（shadcn/ui）
lib/
  supabase/            # Supabase 客户端
  sync/                # 同步服务逻辑
  github/              # GitHub 客户端
  validators.ts        # Zod 验证器
  crypto.ts            # 加密工具
  env.ts               # 环境变量检查
```

## 部署

### Vercel 部署

1. Fork 项目到你的 GitHub
2. 在 [Vercel](https://vercel.com) 中导入项目
3. 配置环境变量
4. 部署

### GitHub Actions 配置

本项目依赖 GitHub Actions 来执行实际的镜像同步操作。请在你的 GitHub 仓库中配置以下 Secrets：

- `ACR_REGISTRY`: ACR 注册表地址
- `ACR_USERNAME`: ACR 用户名
- `ACR_PASSWORD`: ACR 密码

## 环境变量

| 变量名 | 必填 | 说明 |
|--------|------|------|
| `NEXT_PUBLIC_SUPABASE_URL` | 是 | Supabase 项目 URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 是 | Supabase 匿名密钥 |
| `SUPABASE_SERVICE_ROLE_KEY` | 是 | Supabase 服务端密钥 |
| `ENCRYPTION_KEY` | 是 | 32 位加密密钥 |

## 开发命令

```bash
npm run dev      # 启动开发服务器
npm run build    # 构建生产版本
npm run start    # 启动生产服务器
npm run lint     # 运行 ESLint
```

## License

MIT
