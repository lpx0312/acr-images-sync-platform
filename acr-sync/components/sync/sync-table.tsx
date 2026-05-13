"use client";

import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { ExternalLink } from "lucide-react";
import type { SyncRecord } from "@/types";

interface SyncTableProps {
  records: SyncRecord[];
  showAcr?: boolean;
  acrRegistries?: { id: number; name: string }[];
}

const statusConfig: Record<
  SyncRecord["sync_status"],
  { label: string; variant: "outline" | "secondary" | "default" | "destructive" }
> = {
  pending: { label: "待处理", variant: "outline" },
  running: { label: "运行中", variant: "secondary" },
  success: { label: "成功", variant: "default" },
  failed: { label: "失败", variant: "destructive" },
};

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}秒`;
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return remaining > 0 ? `${minutes}分${remaining}秒` : `${minutes}分`;
}

export function SyncTable({
  records,
  showAcr = false,
  acrRegistries = [],
}: SyncTableProps) {
  if (records.length === 0) {
    return (
      <div className="flex h-32 items-center justify-center text-muted-foreground">
        暂无同步记录
      </div>
    );
  }

  const getAcrName = (id: number) => {
    const acr = acrRegistries.find((r) => r.id === id);
    return acr?.name || `ACR #${id}`;
  };

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>镜像地址</TableHead>
          {showAcr && <TableHead>目标 ACR</TableHead>}
          <TableHead>状态</TableHead>
          <TableHead>耗时</TableHead>
          <TableHead>时间</TableHead>
          <TableHead className="w-[50px]">操作</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {records.map((record) => {
          const status = statusConfig[record.sync_status];
          return (
            <TableRow key={record.id}>
              <TableCell className="font-medium max-w-[300px] truncate">
                {record.original_image}
              </TableCell>
              {showAcr && (
                <TableCell>{getAcrName(record.acr_registry_id)}</TableCell>
              )}
              <TableCell>
                <Badge variant={status.variant}>{status.label}</Badge>
              </TableCell>
              <TableCell>
                {record.duration > 0
                  ? formatDuration(record.duration)
                  : "-"}
              </TableCell>
              <TableCell>
                {new Date(record.created_at).toLocaleString("zh-CN")}
              </TableCell>
              <TableCell>
                {record.github_action_url && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    render={
                      <a
                        href={record.github_action_url}
                        target="_blank"
                        rel="noopener noreferrer"
                      />
                    }
                  >
                    <ExternalLink />
                  </Button>
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
