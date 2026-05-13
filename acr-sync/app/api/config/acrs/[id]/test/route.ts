import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { decrypt } from "@/lib/crypto";

export async function POST(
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

    const adminClient = createAdminClient();

    // Fetch registry
    const { data: registry, error: fetchError } = await adminClient
      .from("acr_registries")
      .select("id, registry, namespace, username, password, auth_server")
      .eq("id", id)
      .single();

    if (fetchError || !registry) {
      return NextResponse.json(
        { error: "ACR registry not found" },
        { status: 404 }
      );
    }

    // Decrypt password
    let password: string;
    try {
      password = decrypt(registry.password);
    } catch {
      return NextResponse.json(
        { error: "Failed to decrypt password" },
        { status: 500 }
      );
    }

    // Determine auth server URL
    const authServer =
      registry.auth_server ||
      `https://${registry.registry}/v2/token`;

    // Try to fetch ACR token from auth server
    try {
      const authHeader = Buffer.from(
        `${registry.username}:${password}`
      ).toString("base64");

      const response = await fetch(authServer, {
        method: "GET",
        headers: {
          Authorization: `Basic ${authHeader}`,
        },
        signal: AbortSignal.timeout(10000),
      });

      if (response.ok) {
        return NextResponse.json({
          success: true,
          message: "Connection successful",
        });
      }

      // Try alternative: docker v2 auth
      const v2Response = await fetch(
        `https://${registry.registry}/v2/`,
        {
          method: "GET",
          headers: {
            Authorization: `Basic ${authHeader}`,
          },
          signal: AbortSignal.timeout(10000),
        }
      );

      if (v2Response.ok || v2Response.status === 401) {
        return NextResponse.json({
          success: true,
          message: "Connection successful (v2 endpoint reachable)",
        });
      }

      return NextResponse.json({
        success: false,
        message: `Connection failed: HTTP ${response.status}`,
      });
    } catch (fetchError) {
      return NextResponse.json({
        success: false,
        message: `Connection failed: ${
          fetchError instanceof Error ? fetchError.message : "Unknown error"
        }`,
      });
    }
  } catch (error) {
    console.error("Test ACR connection error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
