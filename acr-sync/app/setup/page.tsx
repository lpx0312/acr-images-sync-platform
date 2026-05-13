export default function SetupPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="w-full max-w-2xl space-y-6 text-center">
        <h1 className="text-3xl font-bold">初始化设置</h1>
        <p className="text-muted-foreground">
          首次使用需要完成基本配置
        </p>
        <div className="rounded-lg border border-border p-8 text-muted-foreground">
          设置向导将在 Phase 3 实现
        </div>
      </div>
    </div>
  );
}
