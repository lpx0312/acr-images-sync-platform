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
import type { LoginLog } from "@/types";

interface LoginLogTableProps {
  logs: LoginLog[];
}

export function LoginLogTable({ logs }: LoginLogTableProps) {
  if (logs.length === 0) {
    return (
      <div className="flex h-32 items-center justify-center text-muted-foreground">
        暂无登录日志
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>用户名</TableHead>
          <TableHead>状态</TableHead>
          <TableHead>IP 地址</TableHead>
          <TableHead>消息</TableHead>
          <TableHead>登录时间</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {logs.map((log) => (
          <TableRow key={log.id}>
            <TableCell className="font-medium">{log.username}</TableCell>
            <TableCell>
              <Badge
                variant={log.status === "success" ? "default" : "destructive"}
              >
                {log.status === "success" ? "成功" : "失败"}
              </Badge>
            </TableCell>
            <TableCell>{log.ip ?? "-"}</TableCell>
            <TableCell className="max-w-[200px] truncate">
              {log.message ?? "-"}
            </TableCell>
            <TableCell>
              {new Date(log.created_at).toLocaleString("zh-CN")}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
