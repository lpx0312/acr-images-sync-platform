import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncImageSchema, batchSyncSchema } from "@/lib/validators";
import { submitSyncTask } from "@/lib/sync/service";

export async function POST(request: Request) {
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

    const body = await request.json();
    const { type } = body;

    let images: string[];
    let acr_registry_id: number;

    if (type === "batch") {
      // Batch mode: parse multiple images from textarea
      const parsed = batchSyncSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Validation failed", details: parsed.error.flatten() },
          { status: 400 }
        );
      }

      const { images: imagesText, acr_registry_id: registryId } = parsed.data;
      images = imagesText
        .split("\n")
        .map((line: string) => line.trim())
        .filter((line: string) => line.length > 0);
      acr_registry_id = registryId;
    } else {
      // Single mode
      const parsed = syncImageSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Validation failed", details: parsed.error.flatten() },
          { status: 400 }
        );
      }

      images = [parsed.data.image];
      acr_registry_id = parsed.data.acr_registry_id;
    }

    if (images.length === 0) {
      return NextResponse.json(
        { error: "No valid images provided" },
        { status: 400 }
      );
    }

    // Submit sync task
    const result = await submitSyncTask({ images, acr_registry_id });

    return NextResponse.json({
      message: `Sync task submitted for ${images.length} image(s)`,
      taskIds: result.taskIds,
    });
  } catch (error) {
    console.error("Submit sync task error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Internal server error",
      },
      { status: 500 }
    );
  }
}
