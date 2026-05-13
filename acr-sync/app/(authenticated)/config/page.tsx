"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GithubForm } from "@/components/config/github-form";
import { AcrList } from "@/components/config/acr-list";
import { SystemForm } from "@/components/config/system-form";

export default function ConfigPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">系统配置</h2>
        <p className="text-muted-foreground">
          管理 GitHub、ACR 和系统参数配置
        </p>
      </div>

      <Tabs defaultValue="github">
        <TabsList>
          <TabsTrigger value="github">GitHub 配置</TabsTrigger>
          <TabsTrigger value="acr">ACR 配置</TabsTrigger>
          <TabsTrigger value="system">系统配置</TabsTrigger>
        </TabsList>

        <TabsContent value="github" className="mt-4">
          <GithubForm />
        </TabsContent>

        <TabsContent value="acr" className="mt-4">
          <AcrList />
        </TabsContent>

        <TabsContent value="system" className="mt-4">
          <SystemForm />
        </TabsContent>
      </Tabs>
    </div>
  );
}
