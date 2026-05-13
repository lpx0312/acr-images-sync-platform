"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Container } from "lucide-react";

interface RepoInfo {
  repo_name: string;
  acr_registry_id: number;
  acr_name: string;
  tag_count: number;
}

interface RepoListProps {
  repos: RepoInfo[];
  onSelect: (repoName: string, acrRegistryId: number) => void;
}

export function RepoList({ repos, onSelect }: RepoListProps) {
  if (repos.length === 0) {
    return (
      <div className="flex h-32 items-center justify-center text-muted-foreground">
        暂无镜像仓库
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {repos.map((repo) => (
        <Card
          key={`${repo.repo_name}-${repo.acr_registry_id}`}
          className="cursor-pointer transition-colors hover:bg-accent"
          onClick={() => onSelect(repo.repo_name, repo.acr_registry_id)}
        >
          <CardContent className="flex items-start gap-3">
            <Container className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium" title={repo.repo_name}>
                {repo.repo_name}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {repo.acr_name}
              </p>
              <div className="mt-2">
                <Badge variant="secondary">
                  {repo.tag_count} 个标签
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
