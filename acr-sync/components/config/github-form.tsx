"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Loader2, Save, TestTube } from "lucide-react";
import { githubConfigSchema } from "@/lib/validators";
import type { z } from "zod";

type GithubConfigForm = z.input<typeof githubConfigSchema>;

export function GithubForm() {
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);

  const form = useForm<GithubConfigForm>({
    resolver: zodResolver(githubConfigSchema) as any,
    defaultValues: {
      repo_url: "",
      username: "",
      token: "",
      email: "",
      branch: "main",
    },
  });

  useEffect(() => {
    async function fetchConfig() {
      try {
        const res = await fetch("/api/config/github");
        if (!res.ok) throw new Error("Failed to fetch github config");
        const data = await res.json();
        form.reset({
          repo_url: data.repo_url || "",
          username: data.username || "",
          token: data.token || "",
          email: data.email || "",
          branch: data.branch || "main",
        });
      } catch {
        toast.error("获取 GitHub 配置失败");
      } finally {
        setLoading(false);
      }
    }
    fetchConfig();
  }, [form]);

  const onSubmit = async (data: GithubConfigForm) => {
    try {
      const res = await fetch("/api/config/github", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const result = await res.json();
        throw new Error(result.error || "保存失败");
      }

      toast.success("GitHub 配置保存成功");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "保存失败");
    }
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      const res = await fetch("/api/config/github/test", {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(`连接测试成功: ${data.message}`);
      } else {
        toast.error(`连接测试失败: ${data.error || data.message || "未知错误"}`);
      }
    } catch {
      toast.error("连接测试失败");
    } finally {
      setTesting(false);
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
        <Label htmlFor="repo_url">仓库地址</Label>
        <Input
          id="repo_url"
          placeholder="https://github.com/owner/repo"
          {...form.register("repo_url")}
        />
        {form.formState.errors.repo_url && (
          <p className="text-sm text-destructive">
            {form.formState.errors.repo_url.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="username">用户名</Label>
        <Input
          id="username"
          placeholder="GitHub 用户名"
          {...form.register("username")}
        />
        {form.formState.errors.username && (
          <p className="text-sm text-destructive">
            {form.formState.errors.username.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="email">邮箱</Label>
        <Input
          id="email"
          type="email"
          placeholder="your@email.com"
          {...form.register("email")}
        />
        {form.formState.errors.email && (
          <p className="text-sm text-destructive">
            {form.formState.errors.email.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="token">Token</Label>
        <Input
          id="token"
          type="password"
          placeholder={form.getValues("token")?.includes("****") ? "留空则不更新" : "GitHub Personal Access Token"}
          {...form.register("token")}
        />
        {form.formState.errors.token && (
          <p className="text-sm text-destructive">
            {form.formState.errors.token.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="branch">分支</Label>
        <Input
          id="branch"
          placeholder="main"
          {...form.register("branch")}
        />
        {form.formState.errors.branch && (
          <p className="text-sm text-destructive">
            {form.formState.errors.branch.message}
          </p>
        )}
      </div>

      <div className="flex gap-2">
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
        <Button
          type="button"
          variant="outline"
          onClick={handleTest}
          disabled={testing}
        >
          {testing ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              测试中...
            </>
          ) : (
            <>
              <TestTube />
              测试连接
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
