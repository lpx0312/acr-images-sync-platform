"use client";

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Send, Play } from "lucide-react";
import { syncImageSchema } from "@/lib/validators";
import { useState } from "react";

type SingleSyncFormValues = z.input<typeof syncImageSchema>;

interface SingleSyncFormProps {
  acrRegistries: { id: number; name: string }[];
  onSuccess: () => void;
}

export function SingleSyncForm({
  acrRegistries,
  onSuccess,
}: SingleSyncFormProps) {
  const [mockLoading, setMockLoading] = useState(false);

  const form = useForm<SingleSyncFormValues>({
    resolver: zodResolver(syncImageSchema) as any,
    defaultValues: {
      image: "",
      acr_registry_id: undefined as unknown as number,
    },
    mode: "onChange",
  });

  const handleSubmit = async (
    data: SingleSyncFormValues,
    isMock: boolean
  ) => {
    try {
      const url = isMock ? "/api/sync/mock" : "/api/sync/submit";
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, type: "single" }),
      });

      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "操作失败");
      }

      toast.success(isMock ? "模拟同步已提交" : "同步任务已提交");
      form.reset();
      onSuccess();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "操作失败");
    }
  };

  const handleMock = async () => {
    const valid = await form.trigger();
    if (!valid) return;
    setMockLoading(true);
    try {
      await handleSubmit(form.getValues(), true);
    } finally {
      setMockLoading(false);
    }
  };

  return (
    <form
      onSubmit={form.handleSubmit((data) => handleSubmit(data, false))}
      className="space-y-4"
    >
      <div className="space-y-2">
        <Label htmlFor="single-image">镜像地址</Label>
        <Input
          id="single-image"
          placeholder="nginx:latest"
          {...form.register("image")}
        />
        {form.formState.errors.image && (
          <p className="text-sm text-destructive">
            {form.formState.errors.image.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label>目标 ACR</Label>
        <Controller
          control={form.control}
          name="acr_registry_id"
          render={({ field }) => (
            <Select
              value={field.value != null ? String(field.value) : undefined}
              onValueChange={(val) => field.onChange(val != null ? Number(val) : undefined)}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="选择 ACR" />
              </SelectTrigger>
              <SelectContent>
                {acrRegistries.map((acr) => (
                  <SelectItem key={acr.id} value={String(acr.id)}>
                    {acr.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        {form.formState.errors.acr_registry_id && (
          <p className="text-sm text-destructive">
            {form.formState.errors.acr_registry_id.message}
          </p>
        )}
      </div>

      <div className="flex gap-2">
        <Button
          type="submit"
          className="flex-1 bg-green-600 hover:bg-green-700"
          disabled={form.formState.isSubmitting}
        >
          {form.formState.isSubmitting ? (
            <>
              <Loader2 className="animate-spin" />
              提交中...
            </>
          ) : (
            <>
              <Send />
              开始同步
            </>
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="flex-1"
          disabled={mockLoading}
          onClick={handleMock}
        >
          {mockLoading ? (
            <>
              <Loader2 className="animate-spin" />
              提交中...
            </>
          ) : (
            <>
              <Play />
              模拟同步
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
