"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SyncTable } from "@/components/sync/sync-table";
import { Search, ChevronLeft, ChevronRight } from "lucide-react";
import type { SyncRecord } from "@/types";

const PAGE_SIZE = 20;

const statusOptions = [
  { value: "", label: "全部状态" },
  { value: "pending", label: "待处理" },
  { value: "running", label: "运行中" },
  { value: "success", label: "成功" },
  { value: "failed", label: "失败" },
];

export default function SyncHistoryPage() {
  const [records, setRecords] = useState<SyncRecord[]>([]);
  const [acrRegistries, setAcrRegistries] = useState<
    { id: number; name: string }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [acrId, setAcrId] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const fetchAcrRegistries = useCallback(async () => {
    try {
      const response = await fetch("/api/config/acrs");
      if (!response.ok) throw new Error("Failed to fetch ACR registries");
      const data = await response.json();
      setAcrRegistries(
        (data.acrs || []).map((r: { id: number; name: string }) => ({
          id: r.id,
          name: r.name,
        }))
      );
    } catch {
      // silently fail
    }
  }, []);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", String(PAGE_SIZE));
      if (status) params.set("status", status);
      if (acrId) params.set("acr_registry_id", acrId);
      if (search) params.set("search", search);

      const response = await fetch(`/api/sync/tasks?${params}`);
      if (!response.ok) throw new Error("Failed to fetch records");

      const data = await response.json();
      setRecords(data.tasks || data.records || []);
      setTotal(data.total || 0);
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, [page, status, acrId, search]);

  useEffect(() => {
    fetchAcrRegistries();
  }, [fetchAcrRegistries]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [status, acrId, search]);

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">同步历史</h2>
        <p className="text-muted-foreground">查看所有同步任务记录</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="搜索镜像地址..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8"
              />
            </div>

            <Select
              value={status || null}
              onValueChange={(v) => setStatus(v === "__all__" ? "" : (v as string))}
            >
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="全部状态" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">全部状态</SelectItem>
                {statusOptions.slice(1).map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={acrId || null}
              onValueChange={(v) => setAcrId(v === "__all__" ? "" : (v as string))}
            >
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="全部 ACR" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">全部 ACR</SelectItem>
                {acrRegistries.map((acr) => (
                  <SelectItem key={acr.id} value={String(acr.id)}>
                    {acr.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex h-32 items-center justify-center text-muted-foreground">
              加载中...
            </div>
          ) : (
            <>
              <SyncTable
                records={records}
                showAcr
                acrRegistries={acrRegistries}
              />

              {totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">
                    共 {total} 条记录，第 {page}/{totalPages} 页
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                    >
                      <ChevronLeft />
                      上一页
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      下一页
                      <ChevronRight />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
