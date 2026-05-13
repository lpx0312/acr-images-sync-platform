"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Activity } from "lucide-react";

interface RateLimitData {
  remaining: number;
  limit: number;
  reset: number;
}

interface RateLimitCardProps {
  data: RateLimitData | null;
  loading?: boolean;
}

export function RateLimitCard({ data, loading }: RateLimitCardProps) {
  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            GitHub API 状态
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex h-16 items-center justify-center text-muted-foreground">
            加载中...
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            GitHub API 状态
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex h-16 items-center justify-center text-muted-foreground">
            无法获取 API 状态
          </div>
        </CardContent>
      </Card>
    );
  }

  const usagePercent = ((data.limit - data.remaining) / data.limit) * 100;
  const resetTime = new Date(data.reset * 1000).toLocaleString("zh-CN");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Activity className="h-5 w-5" />
          GitHub API 状态
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-muted-foreground">剩余请求</span>
          <span className="text-2xl font-bold">
            {data.remaining}{" "}
            <span className="text-sm font-normal text-muted-foreground">
              / {data.limit}
            </span>
          </span>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${usagePercent}%` }}
          />
        </div>

        <div className="flex items-baseline justify-between text-sm">
          <span className="text-muted-foreground">重置时间</span>
          <span>{resetTime}</span>
        </div>
      </CardContent>
    </Card>
  );
}
