import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { systemConfigSchema } from "@/lib/validators";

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

    // Fetch system configs
    const { data: configs, error: queryError } = await adminClient
      .from("system_configs")
      .select("config_key, config_value")
      .eq("config_group", "system");

    if (queryError) {
      console.error("Failed to fetch system config:", queryError);
      return NextResponse.json(
        { error: "Failed to fetch system config" },
        { status: 500 }
      );
    }

    // Build config object
    const configMap = new Map(
      (configs ?? []).map((c) => [c.config_key, c.config_value])
    );

    return NextResponse.json({
      workflow_file: configMap.get("workflow_file") ?? "",
      max_concurrent: parseInt(configMap.get("max_concurrent") ?? "3", 10),
      retry_count: parseInt(configMap.get("retry_count") ?? "1", 10),
    });
  } catch (error) {
    console.error("Get system config error:", error);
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
    const parsed = systemConfigSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { workflow_file, max_concurrent, retry_count } = parsed.data;

    // Upsert system configs
    const configs = [
      {
        config_key: "workflow_file",
        config_value: workflow_file,
        is_encrypted: false,
        config_group: "system",
      },
      {
        config_key: "max_concurrent",
        config_value: String(max_concurrent),
        is_encrypted: false,
        config_group: "system",
      },
      {
        config_key: "retry_count",
        config_value: String(retry_count),
        is_encrypted: false,
        config_group: "system",
      },
    ];

    for (const config of configs) {
      const { error: configError } = await adminClient
        .from("system_configs")
        .upsert(config, { onConflict: "config_key" });

      if (configError) {
        console.error("Failed to update system config:", configError);
        return NextResponse.json(
          { error: "Failed to update system config" },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Update system config error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
