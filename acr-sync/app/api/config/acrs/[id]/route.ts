import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { encrypt } from "@/lib/crypto";
import { acrRegistrySchema } from "@/lib/validators";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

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

    // Check if registry exists
    const { data: existing, error: fetchError } = await adminClient
      .from("acr_registries")
      .select("id")
      .eq("id", id)
      .single();

    if (fetchError || !existing) {
      return NextResponse.json(
        { error: "ACR registry not found" },
        { status: 404 }
      );
    }

    // If is_default, unset other defaults first
    if (is_default) {
      const { error: unsetError } = await adminClient
        .from("acr_registries")
        .update({ is_default: false })
        .eq("is_default", true)
        .neq("id", id);

      if (unsetError) {
        console.error("Failed to unset default registries:", unsetError);
        return NextResponse.json(
          { error: "Failed to update default registry" },
          { status: 500 }
        );
      }
    }

    // Build update data
    const updateData: Record<string, unknown> = {
      name,
      registry,
      namespace,
      username,
      auth_server: auth_server || null,
      is_default,
      updated_at: new Date().toISOString(),
    };

    // Only update password if it doesn't contain masked characters
    if (!password.includes("****")) {
      updateData.password = encrypt(password);
    }

    // Update registry
    const { data: updated, error: updateError } = await adminClient
      .from("acr_registries")
      .update(updateData)
      .eq("id", id)
      .select("id, name, registry, namespace, username, auth_server, is_default, status, created_at, updated_at")
      .single();

    if (updateError) {
      console.error("Failed to update ACR registry:", updateError);
      return NextResponse.json(
        { error: "Failed to update ACR registry" },
        { status: 500 }
      );
    }

    return NextResponse.json({ registry: updated });
  } catch (error) {
    console.error("Update ACR registry error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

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

    // Check if registry exists
    const { data: existing, error: fetchError } = await adminClient
      .from("acr_registries")
      .select("id")
      .eq("id", id)
      .single();

    if (fetchError || !existing) {
      return NextResponse.json(
        { error: "ACR registry not found" },
        { status: 404 }
      );
    }

    // Delete registry
    const { error: deleteError } = await adminClient
      .from("acr_registries")
      .delete()
      .eq("id", id);

    if (deleteError) {
      console.error("Failed to delete ACR registry:", deleteError);
      return NextResponse.json(
        { error: "Failed to delete ACR registry" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete ACR registry error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
