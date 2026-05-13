"use client";

import type { UseFormReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface StepGithubProps {
  form: UseFormReturn<any>;
}

export function StepGithub({ form }: StepGithubProps) {
  const {
    register,
    formState: { errors },
  } = form;

  const githubErrors = errors.github as
    | Record<string, { message?: string }>
    | undefined;

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="github.repo_url">仓库地址</Label>
        <Input
          id="github.repo_url"
          placeholder="https://github.com/username/repo"
          {...register("github.repo_url")}
        />
        {githubErrors?.repo_url && (
          <p className="text-sm text-destructive">
            {githubErrors.repo_url.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="github.username">GitHub 用户名</Label>
        <Input
          id="github.username"
          placeholder="请输入 GitHub 用户名"
          {...register("github.username")}
        />
        {githubErrors?.username && (
          <p className="text-sm text-destructive">
            {githubErrors.username.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="github.email">邮箱</Label>
        <Input
          id="github.email"
          type="email"
          placeholder="your@email.com"
          {...register("github.email")}
        />
        {githubErrors?.email && (
          <p className="text-sm text-destructive">
            {githubErrors.email.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="github.token">Personal Access Token</Label>
        <Input
          id="github.token"
          type="password"
          placeholder="ghp_xxxx"
          {...register("github.token")}
        />
        {githubErrors?.token && (
          <p className="text-sm text-destructive">
            {githubErrors.token.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="github.branch">分支</Label>
        <Input
          id="github.branch"
          placeholder="main"
          {...register("github.branch")}
        />
        {githubErrors?.branch && (
          <p className="text-sm text-destructive">
            {githubErrors.branch.message}
          </p>
        )}
      </div>
    </div>
  );
}
