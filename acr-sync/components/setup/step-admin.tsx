"use client";

import type { UseFormReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface StepAdminProps {
  form: UseFormReturn<any>;
}

export function StepAdmin({ form }: StepAdminProps) {
  const {
    register,
    formState: { errors },
  } = form;

  const adminErrors = errors.admin as
    | Record<string, { message?: string }>
    | undefined;

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="admin.username">用户名</Label>
        <Input
          id="admin.username"
          placeholder="请输入管理员用户名"
          {...register("admin.username")}
        />
        {adminErrors?.username && (
          <p className="text-sm text-destructive">
            {adminErrors.username.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="admin.password">密码</Label>
        <Input
          id="admin.password"
          type="password"
          placeholder="请输入密码（至少 6 位）"
          {...register("admin.password")}
        />
        {adminErrors?.password && (
          <p className="text-sm text-destructive">
            {adminErrors.password.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="admin.confirmPassword">确认密码</Label>
        <Input
          id="admin.confirmPassword"
          type="password"
          placeholder="请再次输入密码"
          {...register("admin.confirmPassword")}
        />
        {adminErrors?.confirmPassword && (
          <p className="text-sm text-destructive">
            {adminErrors.confirmPassword.message}
          </p>
        )}
      </div>
    </div>
  );
}
