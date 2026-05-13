import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  try {
    // Check if Supabase is configured
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!supabaseUrl || supabaseUrl === "your_supabase_url") {
      return NextResponse.json({ isSetup: false });
    }

    const supabase = createAdminClient();
    const { count, error } = await supabase
      .from("user_profiles")
      .select("*", { count: "exact", head: true })
      .eq("role", "admin");

    if (error) {
      // If we can't connect, system is not set up
      return NextResponse.json({ isSetup: false });
    }

    return NextResponse.json({ isSetup: (count ?? 0) > 0 });
  } catch (error) {
    // If anything fails, system is not set up
    return NextResponse.json({ isSetup: false });
  }
}
