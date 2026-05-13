"use client";

import type { UseFormReturn } from "react-hook-form";
import { useFieldArray } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";

interface StepAcrProps {
  form: UseFormReturn<any>;
}

export function StepAcr({ form }: StepAcrProps) {
  const {
    register,
    control,
    formState: { errors },
  } = form;

  const { fields, append, remove } = useFieldArray({
    control,
    name: "acr",
  });

  const acrErrors = errors.acr as
    | Record<string, Record<string, { message?: string }>>
    | undefined;

  return (
    <div className="space-y-6">
      {fields.map((field, index) => (
        <div
          key={field.id}
          className="relative space-y-4 rounded-lg border border-border p-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-medium">ACR #{index + 1}</h4>
            {fields.length > 1 && (
              <Button
                type="button"
                variant="destructive"
                size="icon-sm"
                onClick={() => remove(index)}
              >
                <Trash2 />
              </Button>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={`acr.${index}.name`}>名称</Label>
              <Input
                id={`acr.${index}.name`}
                placeholder="My ACR"
                {...register(`acr.${index}.name`)}
              />
              {acrErrors?.[index]?.name && (
                <p className="text-sm text-destructive">
                  {acrErrors[index].name.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor={`acr.${index}.registry`}>Registry</Label>
              <Input
                id={`acr.${index}.registry`}
                placeholder="registry.cn-hangzhou.aliyuncs.com"
                {...register(`acr.${index}.registry`)}
              />
              {acrErrors?.[index]?.registry && (
                <p className="text-sm text-destructive">
                  {acrErrors[index].registry.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor={`acr.${index}.namespace`}>Namespace</Label>
              <Input
                id={`acr.${index}.namespace`}
                placeholder="my-namespace"
                {...register(`acr.${index}.namespace`)}
              />
              {acrErrors?.[index]?.namespace && (
                <p className="text-sm text-destructive">
                  {acrErrors[index].namespace.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor={`acr.${index}.username`}>用户名</Label>
              <Input
                id={`acr.${index}.username`}
                placeholder="ACR 用户名"
                {...register(`acr.${index}.username`)}
              />
              {acrErrors?.[index]?.username && (
                <p className="text-sm text-destructive">
                  {acrErrors[index].username.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor={`acr.${index}.password`}>密码</Label>
              <Input
                id={`acr.${index}.password`}
                type="password"
                placeholder="ACR 密码"
                {...register(`acr.${index}.password`)}
              />
              {acrErrors?.[index]?.password && (
                <p className="text-sm text-destructive">
                  {acrErrors[index].password.message}
                </p>
              )}
            </div>

            <div className="flex items-end gap-2 pb-1">
              <input
                type="checkbox"
                id={`acr.${index}.is_default`}
                className="h-4 w-4 rounded border-input"
                {...register(`acr.${index}.is_default`)}
              />
              <Label htmlFor={`acr.${index}.is_default`}>设为默认</Label>
            </div>
          </div>
        </div>
      ))}

      <Button
        type="button"
        variant="outline"
        onClick={() =>
          append({
            name: "",
            registry: "",
            namespace: "",
            username: "",
            password: "",
            is_default: false,
          })
        }
      >
        <Plus />
        添加 ACR
      </Button>
    </div>
  );
}
