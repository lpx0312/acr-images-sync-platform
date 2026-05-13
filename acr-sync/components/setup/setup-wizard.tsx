"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StepAdmin } from "./step-admin";
import { StepGithub } from "./step-github";
import { StepAcr } from "./step-acr";
import { StepComplete } from "./step-complete";
import { Loader2 } from "lucide-react";

const setupSchema = z
  .object({
    admin: z.object({
      username: z
        .string()
        .min(2, "用户名至少 2 个字符")
        .regex(/^[a-zA-Z0-9_]+$/, "用户名只能包含字母、数字和下划线"),
      password: z.string().min(6, "密码至少 6 位"),
      confirmPassword: z.string().min(1, "请确认密码"),
    }),
    github: z.object({
      repo_url: z.string().min(1, "仓库地址不能为空"),
      username: z.string().min(1, "用户名不能为空"),
      token: z.string().min(1, "Token 不能为空"),
      email: z.string().email("请输入有效的邮箱地址"),
      branch: z.string().min(1, "分支不能为空"),
    }),
    acr: z
      .array(
        z.object({
          name: z.string().min(1, "名称不能为空"),
          registry: z.string().min(1, "Registry 不能为空"),
          namespace: z.string().min(1, "Namespace 不能为空"),
          username: z.string().min(1, "用户名不能为空"),
          password: z.string().min(1, "密码不能为空"),
          is_default: z.boolean(),
        })
      )
      .min(1, "至少配置一个 ACR"),
  })
  .refine((data) => data.admin.password === data.admin.confirmPassword, {
    message: "两次密码不一致",
    path: ["admin.confirmPassword"],
  });

type SetupFormValues = z.infer<typeof setupSchema>;

const steps = [
  { title: "管理员账号", description: "创建管理员账号" },
  { title: "GitHub 配置", description: "配置 GitHub 仓库信息" },
  { title: "ACR 配置", description: "配置阿里云 ACR 仓库" },
  { title: "完成", description: "确认配置信息" },
];

export function SetupWizard() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<SetupFormValues>({
    resolver: zodResolver(setupSchema),
    defaultValues: {
      admin: {
        username: "",
        password: "",
        confirmPassword: "",
      },
      github: {
        repo_url: "",
        username: "",
        token: "",
        email: "",
        branch: "main",
      },
      acr: [
        {
          name: "",
          registry: "",
          namespace: "",
          username: "",
          password: "",
          is_default: true,
        },
      ],
    },
  });

  const validateStep = async (step: number): Promise<boolean> => {
    const fieldMap: Record<number, string[]> = {
      0: ["admin"],
      1: ["github"],
      2: ["acr"],
    };

    const fields = fieldMap[step];
    if (!fields) return true;

    const result = await form.trigger(fields as any);
    return result;
  };

  const handleNext = async () => {
    const valid = await validateStep(currentStep);
    if (!valid) return;
    setCurrentStep((prev) => Math.min(prev + 1, steps.length - 1));
  };

  const handlePrevious = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 0));
  };

  const onSubmit = async (data: SetupFormValues) => {
    setIsSubmitting(true);
    try {
      const { confirmPassword, ...adminData } = data.admin;
      const response = await fetch("/api/setup/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          admin: adminData,
          github: data.github,
          acr: data.acr,
        }),
      });

      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "初始化失败");
      }

      toast.success("初始化成功");
      router.push("/login");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "初始化失败，请稍后重试"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStep = () => {
    switch (currentStep) {
      case 0:
        return <StepAdmin form={form} />;
      case 1:
        return <StepGithub form={form} />;
      case 2:
        return <StepAcr form={form} />;
      case 3:
        return <StepComplete />;
      default:
        return null;
    }
  };

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle>系统初始化</CardTitle>
        <CardDescription>完成以下步骤来配置系统</CardDescription>

        {/* Step indicator */}
        <div className="flex items-center gap-2 pt-4">
          {steps.map((step, index) => (
            <div key={step.title} className="flex items-center">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium ${
                  index <= currentStep
                    ? "bg-green-600 text-white"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {index + 1}
              </div>
              {index < steps.length - 1 && (
                <div
                  className={`mx-2 h-px w-8 ${
                    index < currentStep ? "bg-green-600" : "bg-muted"
                  }`}
                />
              )}
            </div>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          {steps[currentStep].title} - {steps[currentStep].description}
        </p>
      </CardHeader>

      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {renderStep()}

          <div className="flex justify-between pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={handlePrevious}
              disabled={currentStep === 0}
            >
              上一步
            </Button>

            {currentStep < steps.length - 1 ? (
              <Button
                type="button"
                className="bg-green-600 hover:bg-green-700"
                onClick={handleNext}
              >
                下一步
              </Button>
            ) : (
              <Button
                type="submit"
                className="bg-green-600 hover:bg-green-700"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    提交中...
                  </>
                ) : (
                  "提交"
                )}
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
