"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RateLimitCard } from "@/components/github/rate-limit-card";
import { RunsTable } from "@/components/github/runs-table";
import { GitBranch } from "lucide-react";

interface RateLimitData {
  remaining: number;
  limit: number;
  reset: number;
}

interface WorkflowRun {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  started_at: string;
  updated_at: string;
  html_url: string;
}

export default function GitHubPage() {
  const [rateLimit, setRateLimit] = useState<RateLimitData | null>(null);
  const [runs, setRuns] = useState<WorkflowRun[]>([]);
  const [loading, setLoading] = useState(true);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const [rateLimitRes, runsRes] = await Promise.all([
        fetch("/api/github/rate-limit"),
        fetch("/api/github/runs"),
      ]);

      if (rateLimitRes.ok) {
        const data = await rateLimitRes.json();
        setRateLimit(data.rate_limit || data);
      }

      if (runsRes.ok) {
        const data = await runsRes.json();
        setRuns(data.runs || []);
      }
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();

    // Auto-refresh every 60 seconds
    intervalRef.current = setInterval(() => {
      fetchData();
    }, 60000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [fetchData]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">GitHub Actions</h2>
          <p className="text-muted-foreground">查看 GitHub Actions 运行状态</p>
        </div>
        <div className="flex h-64 items-center justify-center text-muted-foreground">
          加载中...
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">GitHub Actions</h2>
        <p className="text-muted-foreground">查看 GitHub Actions 运行状态</p>
      </div>

      <RateLimitCard data={rateLimit} />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GitBranch className="h-5 w-5" />
            运行记录
          </CardTitle>
        </CardHeader>
        <CardContent>
          <RunsTable runs={runs} />
        </CardContent>
      </Card>
    </div>
  );
}
