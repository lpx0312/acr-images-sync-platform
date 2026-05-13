import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: NextRequest) {
  try {
    const supabase = createAdminClient();
    const { searchParams } = new URL(request.url);
    const repo = searchParams.get("repo");
    const acrId = searchParams.get("acr_id");
    const search = searchParams.get("search") || "";

    if (!repo) {
      return NextResponse.json({ error: "repo parameter is required" }, { status: 400 });
    }

    let query = supabase
      .from("acr_images")
      .select("id, repo_name, tag, original_input, architectures, created_at, updated_at, acr_registry_id, acr_registries(name, registry, namespace)")
      .eq("repo_name", repo)
      .order("tag");

    if (acrId) query = query.eq("acr_registry_id", parseInt(acrId));

    const { data, error } = await query;
    if (error) return NextResponse.json({ error: "Failed to fetch tags" }, { status: 500 });

    let tags = data || [];
    if (search) tags = tags.filter((t) => t.tag.toLowerCase().includes(search.toLowerCase()));

    return NextResponse.json(tags);
  } catch (error) {
    console.error("Tags GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
