"use client";

import { CheckCircle2 } from "lucide-react";

export function StepComplete() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-8">
      <CheckCircle2 className="h-16 w-16 text-green-500" />
      <h3 className="text-xl font-semibold">配置完成</h3>
      <p className="text-center text-muted-foreground">
        所有配置已完成，点击下方按钮提交并进入系统。
      </p>
    </div>
  );
}
