import {
  createClient,
  type SupabaseClient,
  type User,
} from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "./cors.ts";

declare const Deno: {
  env: {
    get(name: string): string | undefined;
  };
};

export { corsHeaders } from "./cors.ts";

export class HttpError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
  }
}

export function respond(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export function serviceClient(): SupabaseClient {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) {
    throw new HttpError(
      "Supabase service credentials are not configured.",
      500,
    );
  }
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function enforceUserRateLimit(
  userId: string,
  functionName: string,
  maxRequests = 10,
  windowSeconds = 60,
) {
  const { data, error } = await serviceClient().rpc(
    "consume_edge_function_rate_limit",
    {
      p_function_name: functionName,
      p_user_id: userId,
      p_max_requests: maxRequests,
      p_window_seconds: windowSeconds,
    },
  );
  if (error) {
    console.error("Could not verify Edge Function rate limit:", error.message);
    throw new HttpError("Request limits are unavailable. Try again shortly.", 503);
  }
  if (data !== true) {
    throw new HttpError("Too many requests. Wait one minute and try again.", 429);
  }
}

export async function authenticatedClient(
  request: Request,
): Promise<{ client: SupabaseClient; user: User }> {
  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    throw new HttpError("Sign in to continue.", 401);
  }
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_ANON_KEY") ||
    Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (!url || !key) {
    throw new HttpError("Supabase authentication is not configured.", 500);
  }
  const client = createClient(url, key, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) {
    throw new HttpError(
      "Your session is invalid or expired. Sign in again.",
      401,
    );
  }
  const functionName = new URL(request.url).pathname.split("/").filter(Boolean)
    .pop();
  if (!functionName) {
    throw new HttpError("Could not determine the requested function.", 400);
  }
  await enforceUserRateLimit(data.user.id, functionName);
  return { client, user: data.user };
}

export async function requireAdmin(client: SupabaseClient, userId: string) {
  const { data, error } = await client.from("profiles").select("role").eq(
    "id",
    userId,
  ).maybeSingle();
  if (error) throw new HttpError("Could not verify administrator access.", 500);
  if (data?.role !== "admin") {
    throw new HttpError("Administrator access is required.", 403);
  }
}

export async function requireCourseListingAccess(
  client: SupabaseClient,
  courseId: string,
) {
  const { data, error } = await client.rpc("can_list_dropbox_course", {
    p_course_id: courseId,
  });
  if (error) throw new HttpError("Could not verify course visibility.", 500);
  if (data !== true) {
    throw new HttpError("This course is not available for preview.", 404);
  }
}

export async function requireLessonAccess(
  client: SupabaseClient,
  courseId: string,
  lessonId: string,
) {
  const { data, error } = await client.rpc("can_access_dropbox_lesson", {
    p_course_id: courseId,
    p_lesson_id: lessonId,
  });
  if (error) throw new HttpError("Could not verify lesson access.", 500);
  if (data !== true) {
    throw new HttpError(
      "Purchase course access to continue beyond the free first video.",
      403,
    );
  }
}

export function contentRoot() {
  const value = Deno.env.get("DROPBOX_CONTENT_ROOT")?.trim() || "Skill up";
  return `/${value.split("/").filter(Boolean).join("/")}`;
}

async function fetchWithRetry(url: string, init: RequestInit, label: string) {
  let response: Response | null = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    response = await fetch(url, init);
    if (response.status !== 429 && response.status < 500) break;
    if (attempt === 3) break;
    const retryAfter = Number(response.headers.get("Retry-After"));
    const delay = Number.isFinite(retryAfter) && retryAfter > 0
      ? Math.min(retryAfter * 1000, 10000)
      : Math.min(500 * (2 ** attempt), 8000);
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
  if (!response) throw new Error(`${label} did not return a response.`);
  return response;
}

export async function dropboxAccessToken(
  admin: SupabaseClient = serviceClient(),
) {
  const appKey = Deno.env.get("DROPBOX_APP_KEY");
  const appSecret = Deno.env.get("DROPBOX_APP_SECRET");
  if (!appKey || !appSecret) {
    throw new HttpError(
      "DROPBOX_APP_KEY and DROPBOX_APP_SECRET are not configured.",
      500,
    );
  }
  const { data: connection, error } = await admin.from("dropbox_connections")
    .select("refresh_token").eq("singleton", true).maybeSingle();
  if (error) throw new HttpError("Could not load the Dropbox connection.", 500);
  const refreshToken = connection?.refresh_token ||
    Deno.env.get("DROPBOX_REFRESH_TOKEN");
  if (!refreshToken) {
    throw new HttpError(
      "Dropbox is not connected. Complete Dropbox OAuth first.",
      409,
    );
  }
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });
  const response = await fetchWithRetry(
    "https://api.dropbox.com/oauth2/token",
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${btoa(`${appKey}:${appSecret}`)}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    },
    "Dropbox token refresh",
  );
  if (!response.ok) {
    let providerError = "";
    try {
      const details = await response.json();
      providerError = typeof details?.error === "string" ? details.error : "";
    } catch {}
    if (providerError === "invalid_grant") {
      await admin.from("dropbox_connections").update({
        refresh_token: null,
        last_error: "Dropbox authorization was revoked or expired.",
        updated_at: new Date().toISOString(),
      }).eq("singleton", true);
      throw new HttpError(
        "Dropbox authorization was revoked or the refresh token expired. Reconnect Dropbox.",
        502,
      );
    }
    throw new HttpError(
      "Dropbox authentication failed. Verify the app credentials and refresh token.",
      502,
    );
  }
  const data = await response.json();
  if (typeof data?.access_token !== "string" || !data.access_token) {
    throw new HttpError("Dropbox returned an invalid access token.", 502);
  }
  return data.access_token as string;
}

export async function dropboxApi<T>(
  accessToken: string,
  endpoint: string,
  body: Record<string, unknown>,
): Promise<T> {
  const response = await fetchWithRetry(
    `https://api.dropboxapi.com/2/${endpoint}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
    `Dropbox ${endpoint}`,
  );
  if (!response.ok) {
    if (response.status === 401) {
      throw new HttpError(
        "Dropbox authorization expired. Reconnect Dropbox.",
        502,
      );
    }
    if (response.status === 409) {
      throw new HttpError(
        "Dropbox could not find the requested folder or file.",
        409,
      );
    }
    if (response.status === 429) {
      throw new HttpError("Dropbox rate limit reached. Retry shortly.", 503);
    }
    throw new HttpError(
      `Dropbox request failed with HTTP ${response.status}.`,
      502,
    );
  }
  return await response.json() as T;
}

export function errorResponse(error: unknown) {
  if (error instanceof HttpError) {
    return respond({ error: error.message }, error.status);
  }
  console.error("Dropbox function failed:", error);
  return respond(
    { error: "The Dropbox operation could not be completed." },
    500,
  );
}
