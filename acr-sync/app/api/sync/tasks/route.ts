import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  try {
    // Verify authentication
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const pageSize = parseInt(searchParams.get("pageSize") || "20");
    const status = searchParams.get("status");
    const acrId = searchParams.get("acr_id");
    const search = searchParams.get("search");

    const adminClient = createAdminClient();

    // Build query
    let query = adminClient
      .from("sync_records")
      .select("*, acr_registries(name, registry, namespace)", { count: "exact" });

    // Apply filters
    if (status) {
      query = query.eq("sync_status", status);
    }
    if (acrId) {
      query = query.eq("acr_registry_id", parseInt(acrId));
    }
    if (search) {
      query = query.or(
        `original_image.ilike.%${search}%,acr_image.ilike.%${search}%`
      );
    }

    // Apply pagination
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    const { data: records, error: queryError, count } = await query
      .order("created_at", { ascending: false })
      .range(from, to);

    if (queryError) {
      console.error("Failed to fetch sync records:", queryError);
      return NextResponse.json(
        { error: "Failed to fetch sync records" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      records: records || [],
      total: count || 0,
      page,
      pageSize,
      totalPages: Math.ceil((count || 0) / pageSize),
    });
  } catch (error) {
    console.error("List sync tasks error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
