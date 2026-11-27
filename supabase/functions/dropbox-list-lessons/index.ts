import {
  authenticatedClient,
  errorResponse,
  HttpError,
  requireCourseListingAccess,
  respond,
  serviceClient,
} from "../_shared/dropbox-api.ts";

const courseIdPattern = /^[a-zA-Z0-9_-]{1,120}$/;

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
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new HttpError("A valid course selection is required.", 400);
    }
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      throw new HttpError("A valid course selection is required.", 400);
    }
    const courseId = "courseId" in body && typeof body.courseId === "string"
      ? body.courseId
      : "";
    if (!courseIdPattern.test(courseId)) {
      throw new HttpError("The course selection is invalid.", 400);
    }
    await requireCourseListingAccess(client, courseId);

    const service = serviceClient();
    const { data: modules, error } = await service.from(
      "dropbox_course_modules",
    )
      .select(
        "id,module_title,sort_order,is_available,dropbox_course_lessons(id,lesson_title,content_type,dropbox_file_name,mime_type,file_size,sort_order,is_published,is_available,sync_status)",
      )
      .eq("course_id", courseId)
      .eq("is_available", true)
      .order("sort_order", { ascending: true })
      .order("module_title", { ascending: true });
    if (error) {
      throw new HttpError("Could not load the Dropbox course lessons.", 500);
    }

    const isIntroduction = (title: string) =>
      /^introduction(?:\b|$)/i.test(title.trim());
    const visibleModules = (modules || []).map((module) => ({
      id: module.id,
      title: module.module_title,
      sortOrder: module.sort_order,
      lessons: (module.dropbox_course_lessons || [])
        .filter((lesson) =>
          lesson.is_available && lesson.is_published &&
          lesson.sync_status === "synced"
        )
        .sort((left, right) =>
          Number(isIntroduction(right.lesson_title)) -
            Number(isIntroduction(left.lesson_title)) ||
          left.sort_order - right.sort_order ||
          left.lesson_title.localeCompare(right.lesson_title)
        )
        .map((lesson) => ({
          id: lesson.id,
          title: lesson.lesson_title,
          contentType: lesson.content_type,
          fileName: lesson.dropbox_file_name,
          mimeType: lesson.mime_type,
          size: lesson.file_size,
          sortOrder: lesson.sort_order,
        })),
    })).filter((module) => module.lessons.length > 0)
      .sort((left, right) =>
        Number(isIntroduction(right.title)) -
          Number(isIntroduction(left.title)) ||
        left.sortOrder - right.sortOrder ||
        left.title.localeCompare(right.title)
      );
    const firstVideoId = visibleModules
      .flatMap((module) => module.lessons)
      .find((lesson) => lesson.contentType === "video")?.id;
    const modulesWithPreview = visibleModules.map((module) => ({
      ...module,
      lessons: module.lessons.map((lesson) => ({
        ...lesson,
        isFreePreview: lesson.id === firstVideoId,
      })),
    }));

    const [totalResult, availableResult] = await Promise.all([
      service.from("dropbox_course_lessons")
        .select("id", { count: "exact", head: true })
        .eq("course_id", courseId),
      service.from("dropbox_course_lessons")
        .select("id", { count: "exact", head: true })
        .eq("course_id", courseId)
        .eq("is_available", true),
    ]);
    if (totalResult.error || availableResult.error) {
      throw new HttpError("Could not load lesson counts.", 500);
    }

    const lessonCounts = {
      total: totalResult.count || 0,
      available: availableResult.count || 0,
      visible: modulesWithPreview.reduce(
        (count, module) => count + module.lessons.length,
        0,
      ),
    };

    return respond({ courseId, modules: modulesWithPreview, lessonCounts });
  } catch (error) {
    return errorResponse(error);
  }
});
