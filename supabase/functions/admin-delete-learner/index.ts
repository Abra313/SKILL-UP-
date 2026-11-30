import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import {
  enforceUserRateLimit,
  HttpError,
} from "../_shared/dropbox-api.ts";

function respond(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", {
      headers: { ...corsHeaders, "Access-Control-Allow-Methods": "POST, OPTIONS" },
    });
  }
  if (request.method !== "POST") {
    return respond({ error: "Method not allowed." }, 405);
  }

  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return respond({ error: "Sign in as an administrator to continue." }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ||
    Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return respond({
      error: "Learner account deletion is not configured for this project.",
    }, 500);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userResult, error: authError } = await userClient.auth
    .getUser();
  const caller = userResult?.user;
  if (authError || !caller) {
    return respond({ error: "Your session is invalid. Sign in again." }, 401);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: callerProfile, error: callerProfileError } = await adminClient
    .from("profiles")
    .select("role")
    .eq("id", caller.id)
    .maybeSingle();
  if (callerProfileError) {
    return respond({ error: "Could not verify your administrator role." }, 500);
  }
  if (callerProfile?.role !== "admin") {
    return respond({
      error: "Only administrators can delete learner accounts.",
    }, 403);
  }
  try {
    await enforceUserRateLimit(caller.id, "admin-delete-learner");
  } catch (error) {
    if (error instanceof HttpError) {
      return respond({ error: error.message }, error.status);
    }
    throw error;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respond({ error: "The learner account selection is invalid." }, 400);
  }
  const userId = body && typeof body === "object" && "userId" in body
    ? (body as { userId?: unknown }).userId
    : null;
  if (
    typeof userId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      .test(userId)
  ) {
    return respond({ error: "The learner account selection is invalid." }, 400);
  }
  if (userId === caller.id) {
    return respond({
      error: "You cannot delete your own administrator account here.",
    }, 400);
  }

  const { data: targetProfile, error: targetProfileError } = await adminClient
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (targetProfileError) {
    return respond({ error: "Could not verify the selected account." }, 500);
  }
  if (!targetProfile || !["learner", "user"].includes(targetProfile.role)) {
    return respond({ error: "Only learner accounts can be deleted." }, 404);
  }

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(
    userId,
  );
  if (deleteError) {
    console.error("Could not delete learner account:", deleteError.message);
    return respond({
      error: "The learner account could not be deleted. Please try again.",
    }, 500);
  }
  return respond({ deleted: true });
});
