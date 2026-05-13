import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { pollSyncStatus } from "@/lib/sync/service";

export async function POST() {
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

    // Poll sync status
    await pollSyncStatus();

    return NextResponse.json({ message: "Sync status polled successfully" });
  } catch (error) {
    console.error("Poll sync status error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
