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
