-- user_profiles: 用户角色权限
CREATE TABLE user_profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- system_configs: 系统配置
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

-- acr_registries: ACR 仓库配置
CREATE TABLE acr_registries (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  registry TEXT NOT NULL,
  namespace TEXT NOT NULL,
  username TEXT NOT NULL,
  password TEXT NOT NULL,
  auth_server TEXT,
  is_default BOOLEAN DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- sync_records: 镜像同步记录
CREATE TABLE sync_records (
  id BIGSERIAL PRIMARY KEY,
  original_image TEXT NOT NULL,
  acr_image TEXT,
  tag TEXT,
  acr_registry_id BIGINT REFERENCES acr_registries(id),
  sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'running', 'success', 'failed')),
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
CREATE INDEX idx_sync_records_created ON sync_records(created_at DESC);

-- acr_images: ACR 镜像信息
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
CREATE INDEX idx_acr_images_tag ON acr_images(repo_name, tag);

-- login_logs: 登录日志
CREATE TABLE login_logs (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  username TEXT NOT NULL,
  ip TEXT,
  user_agent TEXT,
  status TEXT NOT NULL CHECK (status IN ('success', 'failed')),
  message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_login_logs_user ON login_logs(user_id);
CREATE INDEX idx_login_logs_created ON login_logs(created_at DESC);

-- Auto-update updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_user_profiles_updated_at
  BEFORE UPDATE ON user_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_system_configs_updated_at
  BEFORE UPDATE ON system_configs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_acr_registries_updated_at
  BEFORE UPDATE ON acr_registries
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_acr_images_updated_at
  BEFORE UPDATE ON acr_images
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
