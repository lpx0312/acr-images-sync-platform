import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  try {
    const supabase = createAdminClient();
    const { count, error } = await supabase
      .from("user_profiles")
      .select("*", { count: "exact", head: true })
      .eq("role", "admin");

    if (error) {
      return NextResponse.json(
        { error: "Failed to check setup status" },
        { status: 500 }
      );
    }

    return NextResponse.json({ isSetup: (count ?? 0) > 0 });
  } catch (error) {
    console.error("Setup status error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
