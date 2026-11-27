import {
  authenticatedClient,
  corsHeaders,
  errorResponse,
  requireAdmin,
  serviceClient,
} from "../_shared/dropbox-api.ts";

declare const Deno: {
  env: {
    get(name: string): string | undefined;
  };
  serve(
    handler: (request: Request) => Response | Promise<Response>,
  ): unknown;
};

const REDIRECT_URI =
  "https://dhwntrdxhtueqqteuemg.supabase.co/functions/v1/dropbox-oauth-callback";

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        ...corsHeaders,
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      },
    });
  }

  try {
    if (request.method !== "GET" && request.method !== "POST") {
      return new Response("Method not allowed", { status: 405 });
    }

    // Authenticate the Skill-Up user.
    const { client, user } = await authenticatedClient(request);

    // Only Skill-Up administrators can connect Dropbox.
    await requireAdmin(client, user.id);

    const appKey = Deno.env.get("DROPBOX_APP_KEY");

    if (!appKey) {
      throw new Error("DROPBOX_APP_KEY is not configured.");
    }

    // Generate a secure, one-time OAuth state.
    const state = crypto.randomUUID() + crypto.randomUUID();

    // Store the state in Supabase.
    const adminClient = serviceClient();

    const { error: insertError } = await adminClient
      .from("dropbox_oauth_states")
      .insert({
        state,
        created_by: user.id,
      });

    if (insertError) {
      throw insertError;
    }

    // Build Dropbox authorization URL.
    const params = new URLSearchParams({
      client_id: appKey,
      response_type: "code",
      token_access_type: "offline",
      redirect_uri: REDIRECT_URI,
      state,
      scope: "files.metadata.read files.content.read",
      force_reapprove: "true",
    });

    const authorizationUrl =
      `https://www.dropbox.com/oauth2/authorize?${params.toString()}`;

    return new Response(JSON.stringify({ authorizationUrl }), {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
});
