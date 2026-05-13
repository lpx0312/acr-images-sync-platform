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
-- Enable RLS
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE acr_registries ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE acr_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE login_logs ENABLE ROW LEVEL SECURITY;

-- Helper: check if current user is admin
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM user_profiles
    WHERE id = auth.uid() AND role = 'admin' AND status = 'active'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Helper: check if current user is active
CREATE OR REPLACE FUNCTION is_active_user()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM user_profiles
    WHERE id = auth.uid() AND status = 'active'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- user_profiles policies
CREATE POLICY "Admin can view all profiles"
  ON user_profiles FOR SELECT
  USING (is_admin());

CREATE POLICY "Users can view own profile"
  ON user_profiles FOR SELECT
  USING (id = auth.uid());

CREATE POLICY "Admin can insert profiles"
  ON user_profiles FOR INSERT
  WITH CHECK (is_admin());

CREATE POLICY "Admin can update all profiles"
  ON user_profiles FOR UPDATE
  USING (is_admin());

CREATE POLICY "Admin can delete profiles"
  ON user_profiles FOR DELETE
  USING (is_admin());

-- system_configs policies
CREATE POLICY "Active users can view configs"
  ON system_configs FOR SELECT
  USING (is_active_user());

CREATE POLICY "Admin can manage configs"
  ON system_configs FOR ALL
  USING (is_admin());

-- acr_registries policies
CREATE POLICY "Active users can view ACR registries"
  ON acr_registries FOR SELECT
  USING (is_active_user());

CREATE POLICY "Admin can manage ACR registries"
  ON acr_registries FOR ALL
  USING (is_admin());

-- sync_records policies
CREATE POLICY "Active users can view sync records"
  ON sync_records FOR SELECT
  USING (is_active_user());

CREATE POLICY "Active users can create sync records"
  ON sync_records FOR INSERT
  WITH CHECK (is_active_user());

CREATE POLICY "Admin can update sync records"
  ON sync_records FOR UPDATE
  USING (is_admin());

-- acr_images policies
CREATE POLICY "Active users can view ACR images"
  ON acr_images FOR SELECT
  USING (is_active_user());

CREATE POLICY "Service role can manage ACR images"
  ON acr_images FOR ALL
  USING (true);

-- login_logs policies
CREATE POLICY "Admin can view all login logs"
  ON login_logs FOR SELECT
  USING (is_admin());

CREATE POLICY "System can insert login logs"
  ON login_logs FOR INSERT
  WITH CHECK (true);
-- Insert default system configs (config_key must match API queries)
INSERT INTO system_configs (config_key, config_value, description, is_encrypted, config_group, display_order)
VALUES
  ('github_repo_url', '', 'GitHub 仓库地址', false, 'github', 1),
  ('github_username', '', 'GitHub 用户名', false, 'github', 2),
  ('github_token', '', 'GitHub PAT', true, 'github', 3),
  ('github_email', '', 'Git 提交邮箱', false, 'github', 4),
  ('github_branch', 'main', '工作分支', false, 'github', 5),
  ('workflow_file', 'sync.yml', 'Workflow 文件名', false, 'system', 1),
  ('max_concurrent', '3', '最大并发数', false, 'system', 2),
  ('retry_count', '3', '重试次数', false, 'system', 3)
ON CONFLICT (config_key) DO NOTHING;
