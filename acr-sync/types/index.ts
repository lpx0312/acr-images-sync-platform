export interface UserProfile {
  id: string;
  username: string;
  role: "admin" | "user";
  status: "active" | "disabled";
  created_at: string;
  updated_at: string;
}

export interface SystemConfig {
  id: number;
  config_key: string;
  config_value: string | null;
  description: string | null;
  is_encrypted: boolean;
  config_group: string;
  display_order: number;
}

export interface AcrRegistry {
  id: number;
  name: string;
  registry: string;
  namespace: string;
  username: string;
  password: string;
  auth_server: string | null;
  is_default: boolean;
  status: "active" | "disabled";
  created_at: string;
  updated_at: string;
}

export interface SyncRecord {
  id: number;
  original_image: string;
  acr_image: string | null;
  tag: string | null;
  acr_registry_id: number;
  sync_status: "pending" | "running" | "success" | "failed";
  error_message: string | null;
  github_run_id: string | null;
  github_action_url: string | null;
  started_at: string | null;
  completed_at: string | null;
  duration: number;
  created_at: string;
}

export interface AcrImage {
  id: number;
  acr_registry_id: number;
  repo_name: string;
  tag: string;
  original_input: string | null;
  architectures: string | null;
  created_at: string;
  updated_at: string;
}

export interface LoginLog {
  id: number;
  user_id: string;
  username: string;
  ip: string | null;
  user_agent: string | null;
  status: "success" | "failed";
  message: string | null;
  created_at: string;
}
