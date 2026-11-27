import {
  authenticatedClient,
  errorResponse,
  requireAdmin,
  respond,
  serviceClient,
} from "../_shared/dropbox-api.ts";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers":
          "authorization, apikey, content-type, x-client-info",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
      },
    });
  }
  if (request.method !== "POST") {
    return respond({ error: "Method not allowed." }, 405);
  }

  try {
    const { client, user } = await authenticatedClient(request);
    await requireAdmin(client, user.id);
    const service = serviceClient();
    const [syncResult, connectionResult] = await Promise.all([
      service.from("dropbox_sync_status")
        .select(
          "status,last_sync_started_at,last_sync_completed_at,last_successful_sync_at,total_courses_scanned,total_modules_detected,total_lessons_detected,created_lessons,updated_lessons,unavailable_lessons,missing_course_folders,unmatched_folders,errors",
        )
        .eq("singleton", true).maybeSingle(),
      service.from("dropbox_connections")
        .select("connected_at,disconnected_at,last_error")
        .eq("singleton", true).maybeSingle(),
    ]);
    if (syncResult.error || connectionResult.error) {
      throw syncResult.error || connectionResult.error;
    }
    const data = syncResult.data;
    const connection = connectionResult.data;
    return respond({
      connected: Boolean(
        (connection?.connected_at && !connection?.disconnected_at &&
          connection?.last_error !==
            "Dropbox authorization was revoked or expired.") ||
          (Deno.env.get("DROPBOX_REFRESH_TOKEN") &&
            !connection?.disconnected_at),
      ),
      connectionError: connection?.last_error || null,
      status: data?.status || "never_synced",
      lastSyncStartedAt: data?.last_sync_started_at || null,
      lastSyncCompletedAt: data?.last_sync_completed_at || null,
      lastSuccessfulSyncAt: data?.last_successful_sync_at || null,
      totalCoursesScanned: data?.total_courses_scanned || 0,
      totalModulesDetected: data?.total_modules_detected || 0,
      totalLessonsDetected: data?.total_lessons_detected || 0,
      createdLessons: data?.created_lessons || 0,
      updatedLessons: data?.updated_lessons || 0,
      unavailableLessons: data?.unavailable_lessons || 0,
      missingCourseFolders: data?.missing_course_folders || [],
      unmatchedFolders: data?.unmatched_folders || [],
      errors: data?.errors || [],
    });
  } catch (error) {
    return errorResponse(error);
  }
});
