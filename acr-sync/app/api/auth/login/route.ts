import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { loginSchema } from "@/lib/validators";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Validate input
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { username, password } = parsed.data;
    const email = `${username}@acr-sync.local`;

    // Create server client for auth operations (uses cookies)
    const supabase = await createClient();

    // Attempt to sign in
    const { data, error: signInError } =
      await supabase.auth.signInWithPassword({
        email,
        password,
      });

    if (signInError || !data.user) {
      // Insert failed login log using admin client
      const adminClient = createAdminClient();

      // Try to get user ID for the log (may not exist)
      const { data: existingUser } = await adminClient
        .from("user_profiles")
        .select("id")
        .eq("username", username)
        .single();

      await adminClient.from("login_logs").insert({
        user_id: existingUser?.id ?? "00000000-0000-0000-0000-000000000000",
        username,
        status: "failed",
        message: signInError?.message ?? "Invalid credentials",
      });

      return NextResponse.json(
        { error: "用户名或密码错误" },
        { status: 401 }
      );
    }

    // Check if user profile exists and is active
    const adminClient = createAdminClient();
    const { data: profile, error: profileError } = await adminClient
      .from("user_profiles")
      .select("*")
      .eq("id", data.user.id)
      .single();

    if (profileError || !profile) {
      // Sign out if profile not found
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "用户不存在或已被禁用" },
        { status: 403 }
      );
    }

    if (profile.status === "disabled") {
      // Sign out if user is disabled
      await supabase.auth.signOut();

      // Insert login log for disabled user attempt
      await adminClient.from("login_logs").insert({
        user_id: data.user.id,
        username,
        status: "failed",
        message: "Account is disabled",
      });

      return NextResponse.json(
        { error: "用户已被禁用，请联系管理员" },
        { status: 403 }
      );
    }

    // Insert success login log
    await adminClient.from("login_logs").insert({
      user_id: data.user.id,
      username,
      status: "success",
      message: "Login successful",
    });

    return NextResponse.json({
      success: true,
      user: {
        id: profile.id,
        username: profile.username,
        role: profile.role,
        status: profile.status,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
