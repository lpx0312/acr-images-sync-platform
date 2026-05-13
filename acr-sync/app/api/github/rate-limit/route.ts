import { NextResponse } from "next/server";
import { GitHubClient, getGitHubConfig } from "@/lib/github/client";

export async function GET() {
  try {
    const config = await getGitHubConfig();
    const client = new GitHubClient(config);
    const rateLimit = await client.getRateLimit();

    return NextResponse.json(rateLimit);
  } catch (error) {
    console.error("GitHub rate limit GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
