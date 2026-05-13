import { Octokit } from "octokit";
import { createAdminClient } from "@/lib/supabase/admin";
import { decrypt } from "@/lib/crypto";

export interface GitHubConfig {
  repo_url: string;
  username: string;
  token: string;
  email: string;
  branch: string;
  workflow_file: string;
}

export async function getGitHubConfig(): Promise<GitHubConfig> {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("system_configs")
    .select("config_key, config_value, is_encrypted")
    .in("config_key", [
      "repo_url",
      "username",
      "token",
      "email",
      "branch",
      "workflow_file",
    ])
    .in("config_group", ["github", "system"]);

  const config: Record<string, string> = {};
  for (const item of data || []) {
    if (item.is_encrypted && item.config_value) {
      config[item.config_key] = decrypt(item.config_value);
    } else {
      config[item.config_key] = item.config_value || "";
    }
  }

  return {
    repo_url: config.repo_url,
    username: config.username,
    token: config.token,
    email: config.email,
    branch: config.branch || "main",
    workflow_file: config.workflow_file || "sync.yml",
  };
}

export function getOwnerRepo(repoUrl: string): {
  owner: string;
  repo: string;
} {
  const match = repoUrl.match(/github\.com\/([^/]+)\/([^/]+)/);
  if (!match) throw new Error("Invalid GitHub repo URL");
  return { owner: match[1], repo: match[2].replace(".git", "") };
}

export class GitHubClient {
  private octokit: Octokit;
  private owner: string;
  private repo: string;
  private branch: string;
  private username: string;
  private email: string;

  constructor(config: GitHubConfig) {
    this.octokit = new Octokit({ auth: config.token });
    const { owner, repo } = getOwnerRepo(config.repo_url);
    this.owner = owner;
    this.repo = repo;
    this.branch = config.branch;
    this.username = config.username;
    this.email = config.email;
  }

  async updateImagesFile(images: string[]): Promise<void> {
    const content = images.join("\n") + "\n";
    const encodedContent = Buffer.from(content).toString("base64");

    let sha: string | undefined;
    try {
      const { data } = await this.octokit.rest.repos.getContent({
        owner: this.owner,
        repo: this.repo,
        path: "images.txt",
        ref: this.branch,
      });
      if ("sha" in data) sha = data.sha;
    } catch {
      // File doesn't exist yet, will create new
    }

    await this.octokit.rest.repos.createOrUpdateFileContents({
      owner: this.owner,
      repo: this.repo,
      path: "images.txt",
      message: `Update images.txt - ${new Date().toISOString()}`,
      content: encodedContent,
      branch: this.branch,
      sha,
      committer: { name: this.username, email: this.email },
    });
  }

  async triggerWorkflow(params: {
    aliyun_registry: string;
    aliyun_namespace: string;
    aliyun_registry_user: string;
    aliyun_registry_password: string;
    workflow_file: string;
  }): Promise<string> {
    await this.octokit.rest.actions.createWorkflowDispatch({
      owner: this.owner,
      repo: this.repo,
      workflow_id: params.workflow_file,
      ref: this.branch,
      inputs: {
        aliyun_registry: params.aliyun_registry,
        aliyun_namespace: params.aliyun_namespace,
        aliyun_registry_user: params.aliyun_registry_user,
        aliyun_registry_password: params.aliyun_registry_password,
      },
    });

    // Wait for workflow run to appear
    await new Promise((resolve) => setTimeout(resolve, 2000));

    const { data } = await this.octokit.rest.actions.listWorkflowRuns({
      owner: this.owner,
      repo: this.repo,
      workflow_id: params.workflow_file,
      per_page: 1,
    });

    return String(data.workflow_runs[0]?.id || "");
  }

  async getWorkflowRun(runId: string) {
    const { data } = await this.octokit.rest.actions.getWorkflowRun({
      owner: this.owner,
      repo: this.repo,
      run_id: parseInt(runId),
    });
    return {
      status: data.status || "unknown",
      conclusion: data.conclusion,
      html_url: data.html_url,
      created_at: data.created_at,
      updated_at: data.updated_at,
    };
  }

  async getWorkflowRuns(workflowId: string, perPage: number = 20) {
    const { data } = await this.octokit.rest.actions.listWorkflowRuns({
      owner: this.owner,
      repo: this.repo,
      workflow_id: workflowId,
      per_page: perPage,
    });
    return data.workflow_runs;
  }

  async getRateLimit() {
    const { data } = await this.octokit.rest.rateLimit.get();
    return {
      limit: data.rate.limit,
      remaining: data.rate.remaining,
      reset: data.rate.reset,
    };
  }
}
