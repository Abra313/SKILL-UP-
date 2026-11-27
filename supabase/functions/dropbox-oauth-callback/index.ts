import { serviceClient } from "../_shared/dropbox-api.ts";

const REDIRECT_URI =
  "https://dhwntrdxhtueqqteuemg.supabase.co/functions/v1/dropbox-oauth-callback";

function htmlPage(message: string, status = 200) {
  return new Response(message, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

Deno.serve(async (request: Request) => {
  try {
    const url = new URL(request.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const oauthError = url.searchParams.get("error_description") ??
      url.searchParams.get("error");

    if (oauthError) {
      return htmlPage(
        "<h2>Dropbox authorization was not completed.</h2><p>Return to Skill-Up and try again.</p>",
        400,
      );
    }

    if (!code || !state) {
      return htmlPage(
        "<h2>Invalid Dropbox callback.</h2><p>The authorization code or state is missing.</p>",
        400,
      );
    }

    const adminClient = serviceClient();

    // Atomically consume the state. It can only be used once.
    const { data: savedState, error: stateError } = await adminClient
      .from("dropbox_oauth_states")
      .update({ used_at: new Date().toISOString() })
      .eq("state", state)
      .is("used_at", null)
      .gt("expires_at", new Date().toISOString())
      .select("state, created_by")
      .maybeSingle();

    if (stateError || !savedState) {
      return htmlPage(
        "<h2>Authorization session expired or invalid.</h2><p>Return to Skill-Up and start the Dropbox connection again.</p>",
        400,
      );
    }

    const appKey = Deno.env.get("DROPBOX_APP_KEY");
    const appSecret = Deno.env.get("DROPBOX_APP_SECRET");

    if (!appKey || !appSecret) {
      throw new Error("Dropbox app credentials are not configured.");
    }

    // Exchange the authorization code for Dropbox tokens.
    const credentials = btoa(`${appKey}:${appSecret}`);

    const tokenResponse = await fetch(
      "https://api.dropbox.com/oauth2/token",
      {
        method: "POST",
        headers: {
          "Authorization": `Basic ${credentials}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          code,
          grant_type: "authorization_code",
          redirect_uri: REDIRECT_URI,
        }),
      },
    );

    const tokenData = await tokenResponse.json();

    if (
      !tokenResponse.ok || typeof tokenData.refresh_token !== "string" ||
      !tokenData.refresh_token
    ) {
      throw new Error(
        "Dropbox token exchange failed. Please restart authorization.",
      );
    }

    const { error: saveError } = await adminClient.from("dropbox_connections")
      .upsert({
        singleton: true,
        refresh_token: tokenData.refresh_token,
        connected_at: new Date().toISOString(),
        disconnected_at: null,
        last_error: null,
        updated_at: new Date().toISOString(),
      }, { onConflict: "singleton" });
    if (saveError) throw saveError;

    return htmlPage(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <title>Skill-Up Dropbox Connection</title>
        </head>
        <body style="font-family:Arial,sans-serif;max-width:650px;margin:50px auto;padding:20px;line-height:1.6">
          <h2>Dropbox connected</h2>
          <p>Dropbox authorization is complete. Your refresh token has been stored securely on the server.</p>
          <p>Return to the Skill-Up Hub admin page and select <strong>Sync Dropbox</strong>.</p>
        </body>
      </html>
    `);
  } catch (error) {
    console.error(
      "Dropbox OAuth callback failed:",
      error instanceof Error ? error.message : "unknown error",
    );
    return htmlPage(
      "<h2>Dropbox connection failed.</h2><p>Please return to Skill-Up and try again. Check the function logs if the problem continues.</p>",
      500,
    );
  }
});
