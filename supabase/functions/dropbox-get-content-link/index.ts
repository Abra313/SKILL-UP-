import {
  authenticatedClient,
  dropboxAccessToken,
  dropboxApi,
  errorResponse,
  HttpError,
  requireLessonAccess,
  respond,
  serviceClient,
} from "../_shared/dropbox-api.ts";

type TemporaryLink = { link: string };
const courseIdPattern = /^[a-zA-Z0-9_-]{1,120}$/;
const uuidPattern = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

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
    const { client } = await authenticatedClient(request);
    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      throw new HttpError("A valid lesson selection is required.", 400);
    }
    const courseId = typeof body.courseId === "string" ? body.courseId : "";
    const lessonId = typeof body.lessonId === "string" ? body.lessonId : "";
    if (!courseIdPattern.test(courseId) || !uuidPattern.test(lessonId)) {
      throw new HttpError("The course or lesson selection is invalid.", 400);
    }
    await requireLessonAccess(client, courseId, lessonId);

    const service = serviceClient();
    const { data: lesson, error } = await service.from("dropbox_course_lessons")
      .select(
        "id,course_id,dropbox_path,dropbox_file_name,mime_type,content_type,is_published,is_available,dropbox_course_modules!inner(is_available)",
      )
      .eq("id", lessonId)
      .eq("course_id", courseId)
      .eq("is_published", true)
      .eq("is_available", true)
      .eq("sync_status", "synced")
      .eq("dropbox_course_modules.is_available", true)
      .maybeSingle();
    if (error) {
      throw new HttpError("Could not verify the requested lesson.", 500);
    }
    if (!lesson) {
      throw new HttpError(
        "This lesson is unavailable or has not been published.",
        404,
      );
    }

    const accessToken = await dropboxAccessToken();
    const linkResult = await dropboxApi<TemporaryLink>(
      accessToken,
      "files/get_temporary_link",
      {
        path: lesson.dropbox_path,
      },
    );
    if (
      typeof linkResult.link !== "string" ||
      !linkResult.link.startsWith("https://")
    ) {
      throw new HttpError(
        "Dropbox did not return a valid temporary content link.",
        502,
      );
    }
    return respond({
      url: linkResult.link,
      fileName: lesson.dropbox_file_name,
      mimeType: lesson.mime_type,
      contentType: lesson.content_type,
    });
  } catch (error) {
    return errorResponse(error);
  }
});
