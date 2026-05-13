import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { decrypt } from "@/lib/crypto";
import { Octokit } from "octokit";

export async function POST() {
  try {
    // Verify authentication
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Not authenticated" },
        { status: 401 }
      );
    }

    const adminClient = createAdminClient();

    // Fetch github configs
    const { data: configs, error: queryError } = await adminClient
      .from("system_configs")
      .select("config_key, config_value, is_encrypted")
      .eq("config_group", "github");

    if (queryError) {
      console.error("Failed to fetch github config:", queryError);
      return NextResponse.json(
        { error: "Failed to fetch github config" },
        { status: 500 }
      );
    }

    // Build config map
    const configMap = new Map(
      (configs ?? []).map((c) => [c.config_key, c])
    );

    const repoUrl = configMap.get("github_repo_url")?.config_value ?? "";
    const tokenValue = configMap.get("github_token")?.config_value ?? "";

    if (!repoUrl || !tokenValue) {
      return NextResponse.json(
        { error: "GitHub 配置不完整，请先配置仓库地址和 Token" },
        { status: 400 }
      );
    }

    // Decrypt token
    let token: string;
    try {
      token = decrypt(tokenValue);
    } catch {
      return NextResponse.json(
        { error: "Token 解密失败" },
        { status: 500 }
      );
    }

    // Parse repo URL to extract owner and repo
    const urlMatch = repoUrl.match(/github\.com\/([^/]+)\/([^/.]+)/);
    if (!urlMatch) {
      return NextResponse.json(
        { error: "无法解析仓库地址，请使用 https://github.com/owner/repo 格式" },
        { status: 400 }
      );
    }

    const [, owner, repo] = urlMatch;

    // Test connection using Octokit
    try {
      const octokit = new Octokit({ auth: token });

      // Try to get the repo info - this verifies both the token and repo access
      const { data: repoData } = await octokit.rest.repos.get({
        owner,
        repo,
      });

      return NextResponse.json({
        success: true,
        message: `连接成功: ${repoData.full_name} (${repoData.private ? "私有仓库" : "公开仓库"})`,
      });
    } catch (fetchError: unknown) {
      const octokitError = fetchError as { status?: number; message?: string };

      if (octokitError.status === 401) {
        return NextResponse.json({
          success: false,
          message: "认证失败: Token 无效或已过期",
        });
      }

      if (octokitError.status === 404) {
        return NextResponse.json({
          success: false,
          message: "仓库不存在或 Token 没有访问权限",
        });
      }

      return NextResponse.json({
        success: false,
        message: `连接失败: ${octokitError.message || "未知错误"}`,
      });
    }
  } catch (error) {
    console.error("Test GitHub connection error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
