"use client";

import { useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Loader2 } from "lucide-react";
import { acrRegistrySchema } from "@/lib/validators";
import type { z } from "zod";
import type { AcrRegistry } from "@/types";

type AcrFormValues = z.input<typeof acrRegistrySchema>;

interface AcrFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  acr?: AcrRegistry | null;
  onSuccess: () => void;
}

export function AcrForm({ open, onOpenChange, acr, onSuccess }: AcrFormProps) {
  const isEdit = !!acr;

  const form = useForm<AcrFormValues>({
    resolver: zodResolver(acrRegistrySchema) as any,
    defaultValues: {
      name: "",
      registry: "",
      namespace: "",
      username: "",
      password: "",
      auth_server: "",
      is_default: false,
    },
  });

  useEffect(() => {
    if (open) {
      if (acr) {
        form.reset({
          name: acr.name,
          registry: acr.registry,
          namespace: acr.namespace,
          username: acr.username,
          password: acr.password,
          auth_server: acr.auth_server || "",
          is_default: acr.is_default,
        });
      } else {
        form.reset({
          name: "",
          registry: "",
          namespace: "",
          username: "",
          password: "",
          auth_server: "",
          is_default: false,
        });
      }
    }
  }, [open, acr, form]);

  const onSubmit = async (data: AcrFormValues) => {
    try {
      const url = isEdit ? `/api/config/acrs/${acr!.id}` : "/api/config/acrs";
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const result = await res.json();
        throw new Error(result.error || "操作失败");
      }

      toast.success(isEdit ? "ACR 更新成功" : "ACR 创建成功");
      onOpenChange(false);
      onSuccess();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "操作失败");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "编辑 ACR" : "新增 ACR"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">名称</Label>
            <Input
              id="name"
              placeholder="ACR 名称"
              {...form.register("name")}
            />
            {form.formState.errors.name && (
              <p className="text-sm text-destructive">
                {form.formState.errors.name.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="registry">Registry</Label>
            <Input
              id="registry"
              placeholder="registry.cn-hangzhou.aliyuncs.com"
              {...form.register("registry")}
            />
            {form.formState.errors.registry && (
              <p className="text-sm text-destructive">
                {form.formState.errors.registry.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="namespace">Namespace</Label>
            <Input
              id="namespace"
              placeholder="命名空间"
              {...form.register("namespace")}
            />
            {form.formState.errors.namespace && (
              <p className="text-sm text-destructive">
                {form.formState.errors.namespace.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="username">用户名</Label>
            <Input
              id="username"
              placeholder="ACR 用户名"
              {...form.register("username")}
            />
            {form.formState.errors.username && (
              <p className="text-sm text-destructive">
                {form.formState.errors.username.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">密码</Label>
            <Input
              id="password"
              type="password"
              placeholder="ACR 密码"
              {...form.register("password")}
            />
            {form.formState.errors.password && (
              <p className="text-sm text-destructive">
                {form.formState.errors.password.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="auth_server">认证服务器 (可选)</Label>
            <Input
              id="auth_server"
              placeholder="留空使用默认"
              {...form.register("auth_server")}
            />
          </div>

          <div className="flex items-center gap-2">
            <Controller
              control={form.control}
              name="is_default"
              render={({ field }) => (
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
            <Label>设为默认 ACR</Label>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              取消
            </Button>
            <Button
              type="submit"
              className="bg-green-600 hover:bg-green-700"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  提交中...
                </>
              ) : isEdit ? (
                "保存"
              ) : (
                "创建"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
