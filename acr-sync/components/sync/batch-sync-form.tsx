"use client";

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Send, Play, Upload } from "lucide-react";
import { batchSyncSchema } from "@/lib/validators";
import { useRef, useState } from "react";

type BatchSyncFormValues = z.input<typeof batchSyncSchema>;

interface BatchSyncFormProps {
  acrRegistries: { id: number; name: string }[];
  onSuccess: () => void;
}

export function BatchSyncForm({
  acrRegistries,
  onSuccess,
}: BatchSyncFormProps) {
  const [mockLoading, setMockLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<BatchSyncFormValues>({
    resolver: zodResolver(batchSyncSchema) as any,
    defaultValues: {
      images: "",
      acr_registry_id: undefined as unknown as number,
    },
    mode: "onChange",
  });

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text) {
        const current = form.getValues("images");
        const newContent = current ? current + "\n" + text.trim() : text.trim();
        form.setValue("images", newContent);
      }
    };
    reader.readAsText(file);

    // Reset file input so the same file can be imported again
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (
    data: BatchSyncFormValues,
    isMock: boolean
  ) => {
    try {
      const url = isMock ? "/api/sync/mock" : "/api/sync/submit";
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, type: "batch" }),
      });

      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "操作失败");
      }

      toast.success(isMock ? "模拟同步已提交" : "批量同步任务已提交");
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
        <div className="flex items-center justify-between">
          <Label htmlFor="batch-images">镜像列表</Label>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.csv"
            className="hidden"
            onChange={handleFileImport}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload />
            导入文件
          </Button>
        </div>
        <Textarea
          id="batch-images"
          placeholder={"nginx:latest\nredis:7\nmysql:8.0"}
          rows={5}
          {...form.register("images")}
        />
        {form.formState.errors.images && (
          <p className="text-sm text-destructive">
            {form.formState.errors.images.message}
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
              批量同步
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
