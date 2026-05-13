"use client";

import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardAction,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Plus, Pencil, Trash2, TestTube, Loader2, Star } from "lucide-react";
import { AcrForm } from "./acr-form";
import type { AcrRegistry } from "@/types";

export function AcrList() {
  const [acrs, setAcrs] = useState<AcrRegistry[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editingAcr, setEditingAcr] = useState<AcrRegistry | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingAcr, setDeletingAcr] = useState<AcrRegistry | null>(null);
  const [testingId, setTestingId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchAcrs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/config/acrs");
      if (!res.ok) throw new Error("Failed to fetch ACRs");
      const data = await res.json();
      setAcrs(data.registries || data.acrs || []);
    } catch {
      toast.error("获取 ACR 列表失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAcrs();
  }, [fetchAcrs]);

  const handleEdit = (acr: AcrRegistry) => {
    setEditingAcr(acr);
    setFormOpen(true);
  };

  const handleFormClose = (open: boolean) => {
    setFormOpen(open);
    if (!open) setEditingAcr(null);
  };

  const handleDeleteClick = (acr: AcrRegistry) => {
    setDeletingAcr(acr);
    setDeleteDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!deletingAcr) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/config/acrs/${deletingAcr.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const result = await res.json();
        throw new Error(result.error || "删除失败");
      }
      toast.success("ACR 删除成功");
      setDeleteDialogOpen(false);
      setDeletingAcr(null);
      fetchAcrs();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "删除失败");
    } finally {
      setDeleting(false);
    }
  };

  const handleTest = async (acr: AcrRegistry) => {
    setTestingId(acr.id);
    try {
      const res = await fetch(`/api/config/acrs/${acr.id}/test`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(`连接测试成功: ${acr.name}`);
      } else {
        toast.error(`连接测试失败: ${data.error || "未知错误"}`);
      }
    } catch {
      toast.error("连接测试失败");
    } finally {
      setTestingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex h-40 items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        加载中...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">
          共 {acrs.length} 个 ACR 配置
        </p>
        <Button
          className="bg-green-600 hover:bg-green-700"
          onClick={() => {
            setEditingAcr(null);
            setFormOpen(true);
          }}
        >
          <Plus />
          新增 ACR
        </Button>
      </div>

      {acrs.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
          暂无 ACR 配置，请点击上方按钮添加
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {acrs.map((acr) => (
            <Card key={acr.id}>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-base">{acr.name}</CardTitle>
                  {acr.is_default && (
                    <Badge variant="default" className="bg-yellow-500 text-white">
                      <Star className="h-3 w-3" />
                      默认
                    </Badge>
                  )}
                  <Badge
                    variant={acr.status === "active" ? "default" : "secondary"}
                  >
                    {acr.status === "active" ? "启用" : "禁用"}
                  </Badge>
                </div>
                <CardAction>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleTest(acr)}
                      disabled={testingId === acr.id}
                      title="测试连接"
                    >
                      {testingId === acr.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <TestTube className="h-4 w-4" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleEdit(acr)}
                      title="编辑"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleDeleteClick(acr)}
                      title="删除"
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </CardAction>
              </CardHeader>
              <CardContent>
                <div className="space-y-1 text-sm text-muted-foreground">
                  <p>
                    <span className="font-medium text-foreground">Registry:</span>{" "}
                    {acr.registry}
                  </p>
                  <p>
                    <span className="font-medium text-foreground">Namespace:</span>{" "}
                    {acr.namespace}
                  </p>
                  {acr.auth_server && (
                    <p>
                      <span className="font-medium text-foreground">Auth Server:</span>{" "}
                      {acr.auth_server}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <AcrForm
        open={formOpen}
        onOpenChange={handleFormClose}
        acr={editingAcr}
        onSuccess={fetchAcrs}
      />

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除</DialogTitle>
            <DialogDescription>
              确定要删除 ACR &quot;{deletingAcr?.name}&quot; 吗？此操作不可撤销。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
            >
              取消
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  删除中...
                </>
              ) : (
                "删除"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
