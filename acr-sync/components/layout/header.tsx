import { UserNav } from "@/components/layout/user-nav";

interface HeaderProps {
  username: string;
}

export function Header({ username }: HeaderProps) {
  return (
    <header className="flex h-16 items-center justify-between border-b border-border bg-card px-6">
      <div>
        <h1 className="text-lg font-semibold">ACR Images Sync Platform</h1>
      </div>
      <UserNav username={username} />
    </header>
  );
}
