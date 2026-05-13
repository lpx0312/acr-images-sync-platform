import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { encrypt, maskSensitive } from "@/lib/crypto";
import { acrRegistrySchema } from "@/lib/validators";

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

    // Fetch all ACR registries
    const { data: registries, error: queryError } = await adminClient
      .from("acr_registries")
      .select("id, name, registry, namespace, username, password, auth_server, is_default, status, created_at, updated_at")
      .order("created_at", { ascending: false });

    if (queryError) {
      console.error("Failed to fetch ACR registries:", queryError);
      return NextResponse.json(
        { error: "Failed to fetch ACR registries" },
        { status: 500 }
      );
    }

    // Mask passwords
    const maskedRegistries = (registries ?? []).map((r) => ({
      ...r,
      password: r.password ? maskSensitive(r.password) : "",
    }));

    return NextResponse.json({ registries: maskedRegistries });
  } catch (error) {
    console.error("List ACR registries error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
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
    const parsed = acrRegistrySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { name, registry, namespace, username, password, auth_server, is_default } = parsed.data;

    // If is_default, unset other defaults first
    if (is_default) {
      const { error: unsetError } = await adminClient
        .from("acr_registries")
        .update({ is_default: false })
        .eq("is_default", true);

      if (unsetError) {
        console.error("Failed to unset default registries:", unsetError);
        return NextResponse.json(
          { error: "Failed to update default registry" },
          { status: 500 }
        );
      }
    }

    // Insert new ACR registry
    const { data: newRegistry, error: insertError } = await adminClient
      .from("acr_registries")
      .insert({
        name,
        registry,
        namespace,
        username,
        password: encrypt(password),
        auth_server: auth_server || null,
        is_default,
        status: "active",
      })
      .select("id, name, registry, namespace, username, auth_server, is_default, status, created_at, updated_at")
      .single();

    if (insertError) {
      console.error("Failed to create ACR registry:", insertError);
      return NextResponse.json(
        { error: "Failed to create ACR registry" },
        { status: 500 }
      );
    }

    return NextResponse.json({ registry: newRegistry }, { status: 201 });
  } catch (error) {
    console.error("Create ACR registry error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
