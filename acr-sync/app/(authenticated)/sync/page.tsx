"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SyncStats } from "@/components/sync/sync-stats";
import { SingleSyncForm } from "@/components/sync/single-sync-form";
import { BatchSyncForm } from "@/components/sync/batch-sync-form";
import { SyncTable } from "@/components/sync/sync-table";
import type { SyncRecord } from "@/types";

interface SyncStatsData {
  success: number;
  failed: number;
  pending: number;
  total: number;
}

export default function SyncPage() {
  const [stats, setStats] = useState<SyncStatsData>({
    success: 0,
    failed: 0,
    pending: 0,
    total: 0,
  });
  const [records, setRecords] = useState<SyncRecord[]>([]);
  const [acrRegistries, setAcrRegistries] = useState<
    { id: number; name: string }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchAcrRegistries = useCallback(async () => {
    try {
      const response = await fetch("/api/config/acrs");
      if (!response.ok) throw new Error("Failed to fetch ACR registries");
      const data = await response.json();
      setAcrRegistries(
        (data.registries || data.acrs || []).map((r: { id: number; name: string }) => ({
          id: r.id,
          name: r.name,
        }))
      );
    } catch {
      // silently fail
    }
  }, []);

  const fetchSyncData = useCallback(async () => {
    try {
      const [statsRes, recordsRes] = await Promise.all([
        fetch("/api/sync/poll"),
        fetch("/api/sync/tasks?limit=10"),
      ]);

      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(
          statsData.stats || {
            success: statsData.success || 0,
            failed: statsData.failed || 0,
            pending: statsData.pending || 0,
            total: statsData.total || 0,
          }
        );
      }

      if (recordsRes.ok) {
        const recordsData = await recordsRes.json();
        setRecords(recordsData.tasks || recordsData.records || []);
      }
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAcrRegistries();
    fetchSyncData();

    // Poll every 10 seconds
    intervalRef.current = setInterval(() => {
      fetchSyncData();
    }, 10000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [fetchAcrRegistries, fetchSyncData]);

  const handleSuccess = () => {
    fetchSyncData();
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">镜像同步</h2>
          <p className="text-muted-foreground">
            同步 Docker 镜像到阿里云 ACR
          </p>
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
        <h2 className="text-2xl font-bold tracking-tight">镜像同步</h2>
        <p className="text-muted-foreground">
          同步 Docker 镜像到阿里云 ACR
        </p>
      </div>

      <SyncStats
        success={stats.success}
        failed={stats.failed}
        pending={stats.pending}
        total={stats.total}
      />

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>单个同步</CardTitle>
          </CardHeader>
          <CardContent>
            <SingleSyncForm
              acrRegistries={acrRegistries}
              onSuccess={handleSuccess}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>批量同步</CardTitle>
          </CardHeader>
          <CardContent>
            <BatchSyncForm
              acrRegistries={acrRegistries}
              onSuccess={handleSuccess}
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>最近同步记录</CardTitle>
        </CardHeader>
        <CardContent>
          <SyncTable records={records} acrRegistries={acrRegistries} />
        </CardContent>
      </Card>
    </div>
  );
}
