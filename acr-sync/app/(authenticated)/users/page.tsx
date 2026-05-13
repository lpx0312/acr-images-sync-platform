"use client";

import { useState, useEffect, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UserTable } from "@/components/users/user-table";
import { UserForm } from "@/components/users/user-form";
import { LoginLogTable } from "@/components/users/login-log-table";
import { Plus, Search } from "lucide-react";
import type { UserProfile, LoginLog } from "@/types";

export default function UsersPage() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [logs, setLogs] = useState<LoginLog[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [logsLoading, setLogsLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);

      const response = await fetch(`/api/users?${params}`);
      if (!response.ok) throw new Error("Failed to fetch users");

      const data = await response.json();
      setUsers(data.users);
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, [search]);

  const fetchLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const response = await fetch("/api/login-logs");
      if (!response.ok) throw new Error("Failed to fetch logs");

      const data = await response.json();
      setLogs(data.logs);
    } catch {
      // silently fail
    } finally {
      setLogsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleEdit = (user: UserProfile) => {
    setEditingUser(user);
    setFormOpen(true);
  };

  const handleFormClose = (open: boolean) => {
    setFormOpen(open);
    if (!open) setEditingUser(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">用户管理</h2>
        <p className="text-muted-foreground">管理系统用户和查看登录日志</p>
      </div>

      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">用户列表</TabsTrigger>
          <TabsTrigger value="logs">登录日志</TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="space-y-4">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="搜索用户名..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8"
              />
            </div>
            <Button
              className="bg-green-600 hover:bg-green-700"
              onClick={() => {
                setEditingUser(null);
                setFormOpen(true);
              }}
            >
              <Plus />
              新增用户
            </Button>
          </div>

          {loading ? (
            <div className="flex h-32 items-center justify-center text-muted-foreground">
              加载中...
            </div>
          ) : (
            <UserTable
              users={users}
              onEdit={handleEdit}
              onRefresh={fetchUsers}
            />
          )}
        </TabsContent>

        <TabsContent value="logs">
          {logsLoading ? (
            <div className="flex h-32 items-center justify-center text-muted-foreground">
              加载中...
            </div>
          ) : (
            <LoginLogTable logs={logs} />
          )}
        </TabsContent>
      </Tabs>

      <UserForm
        open={formOpen}
        onOpenChange={handleFormClose}
        user={editingUser}
        onSuccess={fetchUsers}
      />
    </div>
  );
}
