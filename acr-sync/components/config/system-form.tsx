"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Loader2, Save } from "lucide-react";
import { systemConfigSchema } from "@/lib/validators";
import type { z } from "zod";

type SystemConfigForm = z.input<typeof systemConfigSchema>;

export function SystemForm() {
  const [loading, setLoading] = useState(true);

  const form = useForm<SystemConfigForm>({
    resolver: zodResolver(systemConfigSchema) as any,
    defaultValues: {
      workflow_file: "",
      max_concurrent: 3,
      retry_count: 2,
    },
  });

  useEffect(() => {
    async function fetchConfig() {
      try {
        const res = await fetch("/api/config/system");
        if (!res.ok) throw new Error("Failed to fetch system config");
        const data = await res.json();
        form.reset({
          workflow_file: data.workflow_file || "",
          max_concurrent: data.max_concurrent ?? 3,
          retry_count: data.retry_count ?? 2,
        });
      } catch {
        toast.error("获取系统配置失败");
      } finally {
        setLoading(false);
      }
    }
    fetchConfig();
  }, [form]);

  const onSubmit = async (data: SystemConfigForm) => {
    try {
      const res = await fetch("/api/config/system", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const result = await res.json();
        throw new Error(result.error || "保存失败");
      }

      toast.success("系统配置保存成功");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "保存失败");
    }
  };

  if (loading) {
    return (
      <div className="flex h-40 items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        加载中...
      </div>
    );
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 max-w-lg">
      <div className="space-y-2">
        <Label htmlFor="workflow_file">Workflow 文件</Label>
        <Input
          id="workflow_file"
          placeholder="sync-image.yml"
          {...form.register("workflow_file")}
        />
        {form.formState.errors.workflow_file && (
          <p className="text-sm text-destructive">
            {form.formState.errors.workflow_file.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="max_concurrent">最大并发数</Label>
        <Input
          id="max_concurrent"
          type="number"
          min={1}
          max={10}
          {...form.register("max_concurrent")}
        />
        {form.formState.errors.max_concurrent && (
          <p className="text-sm text-destructive">
            {form.formState.errors.max_concurrent.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="retry_count">重试次数</Label>
        <Input
          id="retry_count"
          type="number"
          min={0}
          max={5}
          {...form.register("retry_count")}
        />
        {form.formState.errors.retry_count && (
          <p className="text-sm text-destructive">
            {form.formState.errors.retry_count.message}
          </p>
        )}
      </div>

      <Button
        type="submit"
        className="bg-green-600 hover:bg-green-700"
        disabled={form.formState.isSubmitting}
      >
        {form.formState.isSubmitting ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            保存中...
          </>
        ) : (
          <>
            <Save />
            保存配置
          </>
        )}
      </Button>
    </form>
  );
}
