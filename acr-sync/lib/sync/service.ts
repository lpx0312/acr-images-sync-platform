import { createAdminClient } from "@/lib/supabase/admin";
import { decrypt } from "@/lib/crypto";
import { GitHubClient, getGitHubConfig } from "@/lib/github/client";

export function parseImage(image: string): { name: string; tag: string } {
  const parts = image.split(":");
  return { name: parts[0], tag: parts[1] || "latest" };
}

export function getAcrImageName(originalImage: string, namespace: string): string {
  const { name, tag } = parseImage(originalImage);
  const simpleName = name.includes("/") ? name.split("/").slice(1).join("/") : name;
  return `${namespace}/${simpleName}:${tag}`;
}

export async function submitSyncTask(params: {
  images: string[];
  acr_registry_id: number;
}) {
  const supabase = createAdminClient();
  const { images, acr_registry_id } = params;

  // Validate ACR registry exists
  const { data: acr, error: acrError } = await supabase
    .from("acr_registries")
    .select("*")
    .eq("id", acr_registry_id)
    .single();

  if (acrError || !acr) {
    throw new Error("ACR not found");
  }

  // Get GitHub config and create client
  const githubConfig = await getGitHubConfig();
  const githubClient = new GitHubClient(githubConfig);

  // Create sync records
  const records = images.map((image) => {
    const { name, tag } = parseImage(image);
    const simpleName = name.includes("/") ? name.split("/").pop() : name;
    return {
      original_image: image,
      acr_image: `${acr.registry}/${acr.namespace}/${simpleName}:${tag}`,
      tag,
      acr_registry_id,
      sync_status: "pending",
    };
  });

  const { data: insertedRecords, error: insertError } = await supabase
    .from("sync_records")
    .insert(records)
    .select("id");

  if (insertError) {
    throw new Error("Failed to create sync records");
  }

  const taskIds = insertedRecords.map((r) => r.id);

  try {
    // Get existing images from database
    const { data: existingRecords } = await supabase
      .from("sync_records")
      .select("original_image")
      .in("sync_status", ["pending", "running", "success"]);

    const existingImages = (existingRecords || [])
      .map((r) => r.original_image)
      .filter(Boolean);
    const allImages = [...new Set([...existingImages, ...images])];

    // Update images.txt in GitHub repo
    await githubClient.updateImagesFile(allImages);

    // Trigger workflow
    const password = decrypt(acr.password);
    const runId = await githubClient.triggerWorkflow({
      aliyun_registry: acr.registry,
      aliyun_namespace: acr.namespace,
      aliyun_registry_user: acr.username,
      aliyun_registry_password: password,
      workflow_file: githubConfig.workflow_file,
    });

    const workflowUrl = `https://github.com/${githubClient["owner"]}/${githubClient["repo"]}/actions/runs/${runId}`;

    // Update records with running status
    await supabase
      .from("sync_records")
      .update({
        sync_status: "running",
        github_run_id: runId,
        github_action_url: workflowUrl,
        started_at: new Date().toISOString(),
      })
      .in("id", taskIds);
  } catch (error) {
    // Update records with failed status
    await supabase
      .from("sync_records")
      .update({
        sync_status: "failed",
        error_message: error instanceof Error ? error.message : "Unknown error",
      })
      .in("id", taskIds);
    throw error;
  }

  return { taskIds };
}

export async function mockSyncTask(params: {
  images: string[];
  acr_registry_id: number;
}) {
  const supabase = createAdminClient();
  const { images, acr_registry_id } = params;

  // Validate ACR registry exists
  const { data: acr } = await supabase
    .from("acr_registries")
    .select("namespace, registry")
    .eq("id", acr_registry_id)
    .single();

  if (!acr) {
    throw new Error("ACR not found");
  }

  // Create mock sync records
  const records = images.map((image) => {
    const { name, tag } = parseImage(image);
    const simpleName = name.includes("/") ? name.split("/").pop() : name;
    return {
      original_image: image,
      acr_image: `${acr.registry}/${acr.namespace}/${simpleName}:${tag}`,
      tag,
      acr_registry_id,
      sync_status: "success",
      started_at: new Date().toISOString(),
      completed_at: new Date().toISOString(),
      duration: Math.floor(Math.random() * 30) + 5,
    };
  });

  const { data: insertedRecords, error } = await supabase
    .from("sync_records")
    .insert(records)
    .select("id");

  if (error) {
    throw new Error("Failed to create mock records");
  }

  // Also create acr_images entries
  const imageRecords = records.map((r) => ({
    acr_registry_id,
    repo_name: r.acr_image.split(":")[0],
    tag: r.tag,
    original_input: r.original_image,
  }));

  await supabase.from("acr_images").insert(imageRecords);

  return { taskIds: insertedRecords.map((r) => r.id) };
}

export async function pollSyncStatus(): Promise<void> {
  const supabase = createAdminClient();

  // Get all running records
  const { data: runningRecords } = await supabase
    .from("sync_records")
    .select("id, github_run_id")
    .eq("sync_status", "running");

  if (!runningRecords || runningRecords.length === 0) return;

  // Get unique run IDs
  const runIds = [
    ...new Set(runningRecords.map((r) => r.github_run_id).filter(Boolean)),
  ];
  if (runIds.length === 0) return;

  try {
    const githubConfig = await getGitHubConfig();
    const githubClient = new GitHubClient(githubConfig);

    for (const runId of runIds) {
      try {
        const run = await githubClient.getWorkflowRun(runId!);

        if (run.status === "completed") {
          const newStatus =
            run.conclusion === "success" ? "success" : "failed";

          // Calculate duration
          const { data: record } = await supabase
            .from("sync_records")
            .select("started_at")
            .eq("github_run_id", runId)
            .limit(1)
            .single();

          const duration = record?.started_at
            ? Math.floor(
                (new Date(run.updated_at).getTime() -
                  new Date(record.started_at).getTime()) /
                  1000
              )
            : 0;

          // Update all records with this run ID
          await supabase
            .from("sync_records")
            .update({
              sync_status: newStatus,
              completed_at: run.updated_at,
              duration,
              github_action_url: run.html_url,
            })
            .eq("github_run_id", runId);

          // If success, update acr_images table
          if (newStatus === "success") {
            const { data: successRecords } = await supabase
              .from("sync_records")
              .select("acr_registry_id, acr_image, original_image, tag")
              .eq("github_run_id", runId);

            if (successRecords) {
              for (const r of successRecords) {
                await supabase.from("acr_images").upsert(
                  {
                    acr_registry_id: r.acr_registry_id,
                    repo_name: r.acr_image?.split(":")[0] || "",
                    tag: r.tag || "latest",
                    original_input: r.original_image,
                  },
                  { onConflict: "acr_registry_id,repo_name,tag" }
                );
              }
            }
          }
        }
      } catch (error) {
        console.error(`Error polling run ${runId}:`, error);
      }
    }
  } catch (error) {
    console.error("Error polling sync status:", error);
  }
}
