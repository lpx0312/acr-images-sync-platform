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
