import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { encrypt } from "@/lib/crypto";
import { setupInitSchema } from "@/lib/validators";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Validate input
    const parsed = setupInitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { admin, github, acr } = parsed.data;
    const supabase = createAdminClient();

    // Check if admin already exists
    const { count, error: countError } = await supabase
      .from("user_profiles")
      .select("*", { count: "exact", head: true })
      .eq("role", "admin");

    if (countError) {
      console.error("Failed to check existing admin:", countError);
      return NextResponse.json(
        { error: "Failed to check existing admin" },
        { status: 500 }
      );
    }

    if ((count ?? 0) > 0) {
      return NextResponse.json(
        { error: "Admin already exists, setup is already completed" },
        { status: 409 }
      );
    }

    // Create Supabase Auth user
    const email = `${admin.username}@acr-sync.local`;

    // Check if auth user already exists (from previous failed attempt)
    const { data: existingUsers } = await supabase.auth.admin.listUsers();
    const existingUser = existingUsers?.users?.find((u) => u.email === email);

    let authUserId: string;

    if (existingUser) {
      // Reuse existing auth user
      authUserId = existingUser.id;
      // Update password
      await supabase.auth.admin.updateUserById(authUserId, {
        password: admin.password,
      });
    } else {
      const { data: authUser, error: authError } =
        await supabase.auth.admin.createUser({
          email,
          password: admin.password,
          email_confirm: true,
        });

      if (authError || !authUser.user) {
        console.error("Failed to create auth user:", JSON.stringify(authError));
        return NextResponse.json(
          { error: `Failed to create admin user: ${authError?.message || "unknown error"}` },
          { status: 500 }
        );
      }

      authUserId = authUser.user.id;
    }

    // Create user_profiles record
    const { error: profileError } = await supabase
      .from("user_profiles")
      .insert({
        id: authUserId,
        username: admin.username,
        role: "admin",
        status: "active",
      });

    if (profileError) {
      console.error("Failed to create user profile:", JSON.stringify(profileError));
      // Cleanup: delete the auth user if profile creation fails (only if we created it)
      if (!existingUser) {
        await supabase.auth.admin.deleteUser(authUserId);
      }
      return NextResponse.json(
        { error: "Failed to create user profile" },
        { status: 500 }
      );
    }

    // Update system_configs for GitHub settings
    const githubConfigs = [
      {
        config_key: "github_repo_url",
        config_value: github.repo_url,
        is_encrypted: false,
        config_group: "github",
      },
      {
        config_key: "github_username",
        config_value: github.username,
        is_encrypted: false,
        config_group: "github",
      },
      {
        config_key: "github_token",
        config_value: encrypt(github.token),
        is_encrypted: true,
        config_group: "github",
      },
      {
        config_key: "github_email",
        config_value: github.email,
        is_encrypted: false,
        config_group: "github",
      },
      {
        config_key: "github_branch",
        config_value: github.branch,
        is_encrypted: false,
        config_group: "github",
      },
    ];

    for (const config of githubConfigs) {
      const { error: configError } = await supabase
        .from("system_configs")
        .upsert(config, { onConflict: "config_key" });

      if (configError) {
        console.error("Failed to update system config:", configError);
        return NextResponse.json(
          { error: "Failed to update system configuration" },
          { status: 500 }
        );
      }
    }

    // Insert ACR registries
    const acrRecords = acr.map((item) => ({
      name: item.name,
      registry: item.registry,
      namespace: item.namespace,
      username: item.username,
      password: encrypt(item.password),
      is_default: item.is_default,
      status: "active" as const,
    }));

    const { error: acrError } = await supabase
      .from("acr_registries")
      .insert(acrRecords);

    if (acrError) {
      console.error("Failed to insert ACR registries:", acrError);
      return NextResponse.json(
        { error: "Failed to create ACR registries" },
        { status: 500 }
      );
    }

    // Insert login log
    const { error: logError } = await supabase.from("login_logs").insert({
      user_id: authUserId,
      username: admin.username,
      status: "success",
      message: "Initial setup completed",
    });

    if (logError) {
      console.error("Failed to insert login log:", logError);
      // Non-critical error, don't return failure
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Setup init error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
