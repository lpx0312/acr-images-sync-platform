import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { SetupWizard } from "@/components/setup/setup-wizard";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const supabase = createAdminClient();
  const { count } = await supabase
    .from("user_profiles")
    .select("*", { count: "exact", head: true })
    .eq("role", "admin");

  if ((count ?? 0) > 0) {
    redirect("/login");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <SetupWizard />
    </div>
  );
}
