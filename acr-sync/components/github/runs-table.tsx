"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ExternalLink } from "lucide-react";

interface WorkflowRun {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  started_at: string;
  updated_at: string;
  html_url: string;
}

interface RunsTableProps {
  runs: WorkflowRun[];
}

const statusConfig: Record<
  string,
  { label: string; variant: "default" | "secondary" | "destructive" | "outline" }
> = {
  success: { label: "成功", variant: "default" },
  failure: { label: "失败", variant: "destructive" },
  cancelled: { label: "已取消", variant: "outline" },
  in_progress: { label: "运行中", variant: "secondary" },
  queued: { label: "排队中", variant: "outline" },
  pending: { label: "等待中", variant: "outline" },
};

function formatDuration(startedAt: string, updatedAt: string): string {
  const start = new Date(startedAt).getTime();
  const end = new Date(updatedAt).getTime();
  const seconds = Math.floor((end - start) / 1000);

  if (seconds < 60) return `${seconds}秒`;
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return remaining > 0 ? `${minutes}分${remaining}秒` : `${minutes}分`;
}

export function RunsTable({ runs }: RunsTableProps) {
  if (runs.length === 0) {
    return (
      <div className="flex h-32 items-center justify-center text-muted-foreground">
        暂无运行记录
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>工作流</TableHead>
          <TableHead>状态</TableHead>
          <TableHead>耗时</TableHead>
          <TableHead>触发时间</TableHead>
          <TableHead className="w-[50px]">操作</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {runs.map((run) => {
          const status = statusConfig[run.conclusion || run.status] || {
            label: run.conclusion || run.status,
            variant: "outline" as const,
          };
          return (
            <TableRow key={run.id}>
              <TableCell className="font-medium max-w-[300px] truncate">
                {run.name}
              </TableCell>
              <TableCell>
                <Badge variant={status.variant}>{status.label}</Badge>
              </TableCell>
              <TableCell>
                {formatDuration(run.started_at, run.updated_at)}
              </TableCell>
              <TableCell>
                {new Date(run.started_at).toLocaleString("zh-CN")}
              </TableCell>
              <TableCell>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  render={
                    <a
                      href={run.html_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    />
                  }
                >
                  <ExternalLink />
                </Button>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
