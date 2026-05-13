"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { RepoList } from "@/components/images/repo-list";
import { TagList } from "@/components/images/tag-list";
import { Search } from "lucide-react";
import type { AcrImage } from "@/types";

interface RepoInfo {
  repo_name: string;
  acr_registry_id: number;
  acr_name: string;
  tag_count: number;
}

interface AcrRegistry {
  id: number;
  name: string;
}

export default function ImagesPage() {
  const [repos, setRepos] = useState<RepoInfo[]>([]);
  const [acrRegistries, setAcrRegistries] = useState<AcrRegistry[]>([]);
  const [tags, setTags] = useState<AcrImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedRepo, setSelectedRepo] = useState<{
    name: string;
    acrId: number;
  } | null>(null);
  const [activeTab, setActiveTab] = useState("all");

  const fetchAcrRegistries = useCallback(async () => {
    try {
      const response = await fetch("/api/config/acrs");
      if (!response.ok) throw new Error("Failed to fetch ACR registries");
      const data = await response.json();
      setAcrRegistries(
        (data.registries || []).map((r: { id: number; name: string }) => ({
          id: r.id,
          name: r.name,
        }))
      );
    } catch {
      // silently fail
    }
  }, []);

  const fetchRepos = useCallback(async () => {
    try {
      const response = await fetch("/api/images/repos");
      if (!response.ok) throw new Error("Failed to fetch repos");
      const data = await response.json();
      setRepos(data.repos || []);
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchTags = useCallback(async (repoName: string, acrRegistryId: number) => {
    try {
      const params = new URLSearchParams({
        repo: repoName,
        acr_id: String(acrRegistryId),
      });
      const response = await fetch(`/api/images/tags?${params}`);
      if (!response.ok) throw new Error("Failed to fetch tags");
      const data = await response.json();
      setTags(data.tags || []);
    } catch {
      // silently fail
    }
  }, []);

  useEffect(() => {
    fetchAcrRegistries();
    fetchRepos();
  }, [fetchAcrRegistries, fetchRepos]);

  useEffect(() => {
    if (selectedRepo) {
      fetchTags(selectedRepo.name, selectedRepo.acrId);
    }
  }, [selectedRepo, fetchTags]);

  const handleSelectRepo = (repoName: string, acrRegistryId: number) => {
    setSelectedRepo({ name: repoName, acrId: acrRegistryId });
  };

  const handleBack = () => {
    setSelectedRepo(null);
    setTags([]);
  };

  const filteredRepos = repos.filter((repo) => {
    const matchesSearch = repo.repo_name
      .toLowerCase()
      .includes(search.toLowerCase());
    const matchesTab =
      activeTab === "all" || String(repo.acr_registry_id) === activeTab;
    return matchesSearch && matchesTab;
  });

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">镜像列表</h2>
          <p className="text-muted-foreground">查看 ACR 中的镜像仓库和标签</p>
        </div>
        <div className="flex h-64 items-center justify-center text-muted-foreground">
          加载中...
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">镜像列表</h2>
        <p className="text-muted-foreground">查看 ACR 中的镜像仓库和标签</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {selectedRepo ? selectedRepo.name : "镜像仓库"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {selectedRepo ? (
            <TagList
              repoName={selectedRepo.name}
              tags={tags}
              onBack={handleBack}
            />
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="搜索镜像仓库..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-8"
                  />
                </div>
              </div>

              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList>
                  <TabsTrigger value="all">全部 ACR</TabsTrigger>
                  {acrRegistries.map((acr) => (
                    <TabsTrigger key={acr.id} value={String(acr.id)}>
                      {acr.name}
                    </TabsTrigger>
                  ))}
                </TabsList>

                <TabsContent value={activeTab}>
                  <RepoList
                    repos={filteredRepos}
                    onSelect={handleSelectRepo}
                  />
                </TabsContent>
              </Tabs>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
