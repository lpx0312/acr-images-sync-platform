import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { encrypt, maskSensitive } from "@/lib/crypto";
import { githubConfigSchema } from "@/lib/validators";

export async function GET() {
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

    // Build config object
    const configMap = new Map(
      (configs ?? []).map((c) => [c.config_key, c])
    );

    const repoUrl = configMap.get("github_repo_url")?.config_value ?? "";
    const username = configMap.get("github_username")?.config_value ?? "";
    const tokenValue = configMap.get("github_token")?.config_value ?? "";
    const email = configMap.get("github_email")?.config_value ?? "";
    const branch = configMap.get("github_branch")?.config_value ?? "main";

    return NextResponse.json({
      repo_url: repoUrl,
      username,
      token: tokenValue ? maskSensitive(tokenValue) : "",
      email,
      branch,
    });
  } catch (error) {
    console.error("Get github config error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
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

    // Check if user is admin
    const adminClient = createAdminClient();
    const { data: currentProfile } = await adminClient
      .from("user_profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (currentProfile?.role !== "admin") {
      return NextResponse.json(
        { error: "Forbidden: admin access required" },
        { status: 403 }
      );
    }

    // Validate input
    const body = await request.json();
    const parsed = githubConfigSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { repo_url, username, token, email, branch } = parsed.data;

    // Check if token contains masked characters, skip update if so
    const configsToUpdate = [
      {
        config_key: "github_repo_url",
        config_value: repo_url,
        is_encrypted: false,
        config_group: "github",
      },
      {
        config_key: "github_username",
        config_value: username,
        is_encrypted: false,
        config_group: "github",
      },
      {
        config_key: "github_email",
        config_value: email,
        is_encrypted: false,
        config_group: "github",
      },
      {
        config_key: "github_branch",
        config_value: branch,
        is_encrypted: false,
        config_group: "github",
      },
    ];

    // Only update token if it doesn't contain masked characters
    if (!token.includes("****")) {
      configsToUpdate.push({
        config_key: "github_token",
        config_value: encrypt(token),
        is_encrypted: true,
        config_group: "github",
      });
    }

    // Upsert configs
    for (const config of configsToUpdate) {
      const { error: configError } = await adminClient
        .from("system_configs")
        .upsert(config, { onConflict: "config_key" });

      if (configError) {
        console.error("Failed to update system config:", configError);
        return NextResponse.json(
          { error: "Failed to update github config" },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Update github config error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
