import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: NextRequest) {
  try {
    const supabase = createAdminClient();
    const { searchParams } = new URL(request.url);
    const acrId = searchParams.get("acr_id");
    const search = searchParams.get("search") || "";

    let query = supabase
      .from("acr_images")
      .select("repo_name, acr_registry_id, acr_registries(name, registry, namespace)")
      .order("repo_name");

    if (acrId) query = query.eq("acr_registry_id", parseInt(acrId));

    const { data, error } = await query;
    if (error) return NextResponse.json({ error: "Failed to fetch repos" }, { status: 500 });

    const repoMap = new Map<string, any>();
    for (const item of data || []) {
      const key = `${item.acr_registry_id}:${item.repo_name}`;
      if (!repoMap.has(key)) {
        repoMap.set(key, {
          repo_name: item.repo_name,
          acr_registry_id: item.acr_registry_id,
          acr_registries: item.acr_registries,
          tag_count: 0,
        });
      }
      repoMap.get(key).tag_count++;
    }

    let repos = Array.from(repoMap.values());
    if (search) repos = repos.filter((r) => r.repo_name.toLowerCase().includes(search.toLowerCase()));

    return NextResponse.json(repos);
  } catch (error) {
    console.error("Repos GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
