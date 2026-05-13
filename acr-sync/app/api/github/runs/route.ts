import { NextRequest, NextResponse } from "next/server";
import { GitHubClient, getGitHubConfig } from "@/lib/github/client";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const perPage = parseInt(searchParams.get("perPage") || "20");

    const config = await getGitHubConfig();
    const client = new GitHubClient(config);
    const runs = await client.getWorkflowRuns(config.workflow_file, perPage);

    return NextResponse.json(runs);
  } catch (error) {
    console.error("GitHub runs GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
