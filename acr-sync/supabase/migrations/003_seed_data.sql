-- Insert default system configs
INSERT INTO system_configs (config_key, config_value, description, is_encrypted, config_group, display_order)
VALUES
  ('repo_url', '', 'GitHub 仓库地址', false, 'github', 1),
  ('username', '', 'GitHub 用户名', false, 'github', 2),
  ('token', '', 'GitHub PAT', true, 'github', 3),
  ('email', '', 'Git 提交邮箱', false, 'github', 4),
  ('branch', 'main', '工作分支', false, 'github', 5),
  ('workflow_file', 'sync.yml', 'Workflow 文件名', false, 'system', 1),
  ('max_concurrent', '3', '最大并发数', false, 'system', 2),
  ('retry_count', '3', '重试次数', false, 'system', 3)
ON CONFLICT (config_key) DO NOTHING;
