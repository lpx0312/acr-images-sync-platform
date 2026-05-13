"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ArrowLeft } from "lucide-react";
import type { AcrImage } from "@/types";

interface TagListProps {
  repoName: string;
  tags: AcrImage[];
  onBack: () => void;
}

const archColors: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  amd64: "default",
  arm64: "secondary",
};

export function TagList({ repoName, tags, onBack }: TagListProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon-sm" onClick={onBack}>
          <ArrowLeft />
        </Button>
        <h3 className="text-lg font-semibold">{repoName}</h3>
      </div>

      {tags.length === 0 ? (
        <div className="flex h-32 items-center justify-center text-muted-foreground">
          暂无标签
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>标签</TableHead>
              <TableHead>架构</TableHead>
              <TableHead>创建时间</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tags.map((tag) => (
              <TableRow key={tag.id}>
                <TableCell className="font-mono">{tag.tag}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {tag.architectures
                      ? tag.architectures.split(",").map((arch) => (
                          <Badge
                            key={arch}
                            variant={archColors[arch.trim()] || "outline"}
                          >
                            {arch.trim()}
                          </Badge>
                        ))
                      : "-"}
                  </div>
                </TableCell>
                <TableCell>
                  {new Date(tag.created_at).toLocaleString("zh-CN")}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
