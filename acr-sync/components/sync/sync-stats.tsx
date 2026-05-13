"use client";

import { Card, CardContent } from "@/components/ui/card";
import {
  CheckCircle2,
  XCircle,
  Clock,
  Layers,
} from "lucide-react";

interface SyncStatsProps {
  success: number;
  failed: number;
  pending: number;
  total: number;
}

const statItems = [
  {
    key: "success" as const,
    label: "成功",
    icon: CheckCircle2,
    color: "text-green-500",
    bgColor: "bg-green-500/10",
  },
  {
    key: "failed" as const,
    label: "失败",
    icon: XCircle,
    color: "text-red-500",
    bgColor: "bg-red-500/10",
  },
  {
    key: "pending" as const,
    label: "待处理",
    icon: Clock,
    color: "text-yellow-500",
    bgColor: "bg-yellow-500/10",
  },
  {
    key: "total" as const,
    label: "总计",
    icon: Layers,
    color: "text-blue-500",
    bgColor: "bg-blue-500/10",
  },
];

export function SyncStats({ success, failed, pending, total }: SyncStatsProps) {
  const values = { success, failed, pending, total };

  return (
    <div className="grid gap-4 md:grid-cols-4">
      {statItems.map((item) => {
        const Icon = item.icon;
        return (
          <Card key={item.key}>
            <CardContent className="flex items-center gap-4">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-lg ${item.bgColor}`}
              >
                <Icon className={`h-5 w-5 ${item.color}`} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{item.label}</p>
                <p className="text-2xl font-bold">{values[item.key]}</p>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
