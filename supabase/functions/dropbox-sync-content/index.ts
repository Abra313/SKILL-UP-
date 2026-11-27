import {
  authenticatedClient,
  contentRoot,
  dropboxAccessToken,
  dropboxApi,
  errorResponse,
  HttpError,
  requireAdmin,
  respond,
  serviceClient,
} from "../_shared/dropbox-api.ts";

type CatalogCourse = Record<string, unknown> & {
  id: string;
  title: string;
};

type DropboxCourse = {
  id: string;
  title: string;
  dropboxFolderId: string;
  dropboxFolderName: string;
};

type DropboxEntry = {
  ".tag": "file" | "folder" | "deleted";
  id?: string;
  name?: string;
  path_display?: string;
  path_lower?: string;
  rev?: string;
  size?: number;
};

type DropboxListResult = {
  entries: DropboxEntry[];
  cursor: string;
  has_more: boolean;
};

const mimeTypes: Record<
  string,
  { mime: string; type: "video" | "document" | "resource" }
> = {
  mp4: { mime: "video/mp4", type: "video" },
  mov: { mime: "video/quicktime", type: "video" },
  webm: { mime: "video/webm", type: "video" },
  m4v: { mime: "video/x-m4v", type: "video" },
  ogv: { mime: "video/ogg", type: "video" },
  pdf: { mime: "application/pdf", type: "document" },
  doc: { mime: "application/msword", type: "document" },
  docx: {
    mime:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    type: "document",
  },
  ppt: { mime: "application/vnd.ms-powerpoint", type: "document" },
  pptx: {
    mime:
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    type: "document",
  },
  zip: { mime: "application/zip", type: "resource" },
};

function orderFromName(name: string) {
  const match = /^\s*(?:(?:module|lesson)\s*)?(\d+)/i.exec(name);
  if (!match) return 0;
  const order = Number(match[1]);
  return Number.isSafeInteger(order) && order > 0 ? order : 0;
}

function titleFromFileName(name: string) {
  return name.replace(/\.[^.]+$/, "").trim();
}

function insideRoot(entryPath: string, root: string) {
  return entryPath.toLowerCase().startsWith(`${root.toLowerCase()}/`);
}

function folderKey(name: string) {
  return name.trim().toLowerCase();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCatalogCourse(value: unknown): value is CatalogCourse {
  return isRecord(value) && typeof value.id === "string" &&
    typeof value.title === "string";
}

function catalogCourses(value: unknown): CatalogCourse[] {
  if (!Array.isArray(value)) return [];
  if (!value.every(isCatalogCourse)) {
    throw new HttpError(
      "The administrator course catalog contains invalid course records.",
      500,
    );
  }
  return value;
}

function courseIdFromFolder(
  name: string,
  folderId: string,
  usedIds: Set<string>,
) {
  const slug = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
    .slice(0, 100) || "dropbox-course";
  if (!usedIds.has(slug)) return slug;

  const suffix = folderId.replace(/[^a-z0-9]/gi, "").slice(-10).toLowerCase() ||
    "dropbox";
  let candidate = `${slug.slice(0, 108)}-${suffix}`;
  let sequence = 2;
  while (usedIds.has(candidate)) {
    candidate = `${slug.slice(0, 105)}-${suffix}-${sequence}`;
    sequence += 1;
  }
  return candidate;
}

async function collectChangedEntries(
  accessToken: string,
  path: string,
  cursor: string | null,
) {
  if (!cursor) {
    const entries: DropboxEntry[] = [];
    let page = await dropboxApi<DropboxListResult>(
      accessToken,
      "files/list_folder",
      {
        path,
        recursive: true,
        include_deleted: true,
        include_non_downloadable_files: true,
        limit: 2000,
      },
    );
    entries.push(...page.entries);
    while (page.has_more) {
      page = await dropboxApi<DropboxListResult>(
        accessToken,
        "files/list_folder/continue",
        {
          cursor: page.cursor,
        },
      );
      entries.push(...page.entries);
    }
    return { entries, cursor: page.cursor, fullScan: true };
  }

  try {
    const entries: DropboxEntry[] = [];
    let page = await dropboxApi<DropboxListResult>(
      accessToken,
      "files/list_folder/continue",
      { cursor },
    );
    entries.push(...page.entries);
    while (page.has_more) {
      page = await dropboxApi<DropboxListResult>(
        accessToken,
        "files/list_folder/continue",
        {
          cursor: page.cursor,
        },
      );
      entries.push(...page.entries);
    }
    return { entries, cursor: page.cursor, fullScan: false };
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 409) throw error;
    return await collectChangedEntries(accessToken, path, null);
  }
}

async function collectTopFolders(accessToken: string, path: string) {
  const folders: DropboxEntry[] = [];
  let page = await dropboxApi<DropboxListResult>(
    accessToken,
    "files/list_folder",
    {
      path,
      recursive: false,
      include_deleted: false,
      limit: 2000,
    },
  );
  folders.push(...page.entries.filter((entry) => entry[".tag"] === "folder"));
  while (page.has_more) {
    page = await dropboxApi<DropboxListResult>(
      accessToken,
      "files/list_folder/continue",
      {
        cursor: page.cursor,
      },
    );
    folders.push(...page.entries.filter((entry) => entry[".tag"] === "folder"));
  }
  return folders;
}

async function markDeletedPath(
  service: ReturnType<typeof serviceClient>,
  courseId: string,
  pathLower: string,
) {
  const [modulesResult, lessonsResult] = await Promise.all([
    service.from("dropbox_course_modules").select("id,dropbox_path_lower").eq(
      "course_id",
      courseId,
    ),
    service.from("dropbox_course_lessons").select("id,dropbox_path_lower").eq(
      "course_id",
      courseId,
    ),
  ]);
  if (modulesResult.error) throw modulesResult.error;
  if (lessonsResult.error) throw lessonsResult.error;

  const matches = (path: string) =>
    path === pathLower || path.startsWith(`${pathLower}/`);
  const moduleIds = (modulesResult.data || []).filter((row) =>
    matches(row.dropbox_path_lower)
  ).map((row) => row.id);
  const lessonIds = (lessonsResult.data || []).filter((row) =>
    matches(row.dropbox_path_lower)
  ).map((row) => row.id);
  if (moduleIds.length) {
    const { error } = await service.from("dropbox_course_modules")
      .update({ is_available: false, updated_at: new Date().toISOString() }).in(
        "id",
        moduleIds,
      );
    if (error) throw error;
  }
  if (lessonIds.length) {
    const { error } = await service.from("dropbox_course_lessons")
      .update({ is_available: false, updated_at: new Date().toISOString() }).in(
        "id",
        lessonIds,
      );
    if (error) throw error;
  }
  return lessonIds.length;
}

async function markUnavailableModulesNotSeen(
  service: ReturnType<typeof serviceClient>,
  courseIds: string[],
  activeFolderIds: Set<string>,
) {
  let unavailable = 0;
  for (let offset = 0;; offset += 1000) {
    const { data, error } = await service.from("dropbox_course_modules")
      .select("id,dropbox_folder_id,is_available")
      .in("course_id", courseIds)
      .order("id", { ascending: true })
      .range(offset, offset + 999);
    if (error) throw error;
    const staleIds = (data || [])
      .filter((row) =>
        row.is_available && !activeFolderIds.has(row.dropbox_folder_id)
      )
      .map((row) => row.id);
    for (let batch = 0; batch < staleIds.length; batch += 200) {
      const { error: updateError } = await service.from(
        "dropbox_course_modules",
      )
        .update({ is_available: false, updated_at: new Date().toISOString() })
        .in("id", staleIds.slice(batch, batch + 200));
      if (updateError) throw updateError;
    }
    unavailable += staleIds.length;
    if ((data || []).length < 1000) break;
  }
  return unavailable;
}

async function markUnavailableLessonsNotSeen(
  service: ReturnType<typeof serviceClient>,
  courseIds: string[],
  activeFileIds: Set<string>,
) {
  let unavailable = 0;
  for (let offset = 0;; offset += 1000) {
    const { data, error } = await service.from("dropbox_course_lessons")
      .select("id,dropbox_file_id,is_available")
      .in("course_id", courseIds)
      .order("id", { ascending: true })
      .range(offset, offset + 999);
    if (error) throw error;
    const staleIds = (data || [])
      .filter((row) =>
        row.is_available && !activeFileIds.has(row.dropbox_file_id)
      )
      .map((row) => row.id);
    for (let batch = 0; batch < staleIds.length; batch += 200) {
      const { error: updateError } = await service.from(
        "dropbox_course_lessons",
      )
        .update({ is_available: false, updated_at: new Date().toISOString() })
        .in("id", staleIds.slice(batch, batch + 200));
      if (updateError) throw updateError;
    }
    unavailable += staleIds.length;
    if ((data || []).length < 1000) break;
  }
  return unavailable;
}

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

  let service: ReturnType<typeof serviceClient> | null = null;
  let syncStarted = false;
  try {
    const { client, user } = await authenticatedClient(request);
    await requireAdmin(client, user.id);
    service = serviceClient();

    const { data: currentStatus, error: statusReadError } = await service
      .from("dropbox_sync_status")
      .select("cursor,status,total_lessons_detected,total_courses_scanned")
      .eq("singleton", true).maybeSingle();
    if (statusReadError) throw statusReadError;
    if (currentStatus?.status === "running") {
      throw new HttpError("A Dropbox synchronization is already running.", 409);
    }

    const startedAt = new Date().toISOString();
    const startResult = currentStatus
      ? await service.from("dropbox_sync_status").update({
        status: "running",
        last_sync_started_at: startedAt,
        errors: [],
        updated_at: startedAt,
      }).eq("singleton", true).neq("status", "running").select("singleton")
        .maybeSingle()
      : await service.from("dropbox_sync_status").insert({
        singleton: true,
        status: "running",
        last_sync_started_at: startedAt,
        updated_at: startedAt,
      });
    if (startResult.error) throw startResult.error;
    if (currentStatus && !startResult.data) {
      throw new HttpError("A Dropbox synchronization is already running.", 409);
    }
    syncStarted = true;

    const root = contentRoot();
    const accessToken = await dropboxAccessToken();
    const [topFolders, workspaceResult] = await Promise.all([
      collectTopFolders(accessToken, root),
      service.from("app_workspaces").select("workspace_key,data").in(
        "workspace_key",
        ["admin", "public"],
      ),
    ]);
    if (workspaceResult.error) throw workspaceResult.error;

    const errors: string[] = [];
    const unmatchedFolders = new Set<string>();
    const workspaceRows = workspaceResult.data || [];
    const adminRow = workspaceRows.find((row) =>
      row.workspace_key === "admin"
    );
    if (!adminRow || !isRecord(adminRow.data)) {
      throw new HttpError("The administrator course catalog is unavailable.", 500);
    }
    const existingCourses = catalogCourses(adminRow.data.courses);
    const knownDropboxFolderIds = new Set(existingCourses
      .filter((course): course is CatalogCourse & {
        dropboxFolderId: string;
      } =>
        course.dropboxManaged === true &&
        typeof course.dropboxFolderId === "string"
      )
      .map((course) => course.dropboxFolderId));
    const validTopFolderCount = topFolders.filter((folder) =>
      folder.name && folder.id && folder.path_display && folder.path_lower
    ).length;
    const discoveredNewFolder = topFolders.some((folder) =>
      folder.id && !knownDropboxFolderIds.has(folder.id)
    );
    const requiresFullScan = !currentStatus?.cursor ||
      currentStatus.total_lessons_detected === 0 ||
      currentStatus.total_courses_scanned !== validTopFolderCount ||
      discoveredNewFolder;
    const changeSet = await collectChangedEntries(
      accessToken,
      root,
      requiresFullScan ? null : currentStatus?.cursor || null,
    );
    const updatedCourses = [...existingCourses];
    const usedCourseIds = new Set(updatedCourses.map((course) => course.id));
    const claimedCourseIds = new Set<string>();
    const matchedByFolder = new Map<string, DropboxCourse>();
    let createdCourses = 0;
    let updatedCourseCount = 0;

    for (const folder of topFolders) {
      if (!folder.name || !folder.id || !folder.path_display || !folder.path_lower) {
        errors.push("A Dropbox course folder is missing required folder details.");
        continue;
      }

      const key = folderKey(folder.name);
      let courseIndex = updatedCourses.findIndex((course) =>
        course.dropboxFolderId === folder.id &&
        !claimedCourseIds.has(course.id)
      );
      if (courseIndex < 0) {
        courseIndex = updatedCourses.findIndex((course) =>
          folderKey(course.title) === key &&
          !claimedCourseIds.has(course.id) &&
          (typeof course.dropboxFolderId !== "string" ||
            course.dropboxFolderId === folder.id)
        );
      }

      let course: CatalogCourse;
      if (courseIndex < 0) {
        const id = courseIdFromFolder(folder.name, folder.id, usedCourseIds);
        course = {
          id,
          title: folder.name,
          category: "Dropbox",
          price: 0,
          instructor: "Skill Up Hub Team",
          status: "Published",
          enrolled: 0,
          completion: 0,
          description: `Lessons and learning materials for ${folder.name}.`,
          introduction: "",
          objectives: "",
          modules: "",
          materials: "",
          requirements: "Complete the course modules and lessons.",
          assignments: "",
          quizzes: "",
          thumbnail: "",
          banner: "",
          createdAt: new Date().toISOString().slice(0, 10),
          dropboxManaged: true,
          dropboxFolderId: folder.id,
          dropboxFolderName: folder.name,
        };
        updatedCourses.push(course);
        usedCourseIds.add(id);
        createdCourses += 1;
      } else {
        const existing = updatedCourses[courseIndex];
        course = {
          ...existing,
          title: folder.name,
          status: "Published",
          dropboxManaged: true,
          dropboxFolderId: folder.id,
          dropboxFolderName: folder.name,
        };
        if (
          existing.title !== folder.name ||
          existing.status !== "Published" ||
          existing.dropboxManaged !== true ||
          existing.dropboxFolderId !== folder.id ||
          existing.dropboxFolderName !== folder.name
        ) {
          updatedCourseCount += 1;
        }
        updatedCourses[courseIndex] = course;
      }

      claimedCourseIds.add(course.id);
      matchedByFolder.set(key, {
        id: course.id,
        title: folder.name,
        dropboxFolderId: folder.id,
        dropboxFolderName: folder.name,
      });
    }

    const activeDropboxCourseIds = new Set(
      [...matchedByFolder.values()].map((course) => course.id),
    );
    for (let index = 0; index < updatedCourses.length; index += 1) {
      const course = updatedCourses[index];
      if (
        course.dropboxManaged === true &&
        !activeDropboxCourseIds.has(course.id) &&
        course.status !== "Archived"
      ) {
        updatedCourses[index] = { ...course, status: "Archived" };
        updatedCourseCount += 1;
      }
    }

    const categories = Array.isArray(adminRow.data.categories)
      ? adminRow.data.categories.filter(
        (category): category is string => typeof category === "string",
      )
      : [];
    const updatedAdminData = {
      ...adminRow.data,
      categories: categories.includes("Dropbox")
        ? categories
        : [...categories, "Dropbox"],
      courses: updatedCourses,
    };
    const catalogUpdatedAt = new Date().toISOString();
    const { error: adminSaveError } = await service.from("app_workspaces")
      .upsert({
        workspace_key: "admin",
        owner_id: null,
        data: updatedAdminData,
        updated_at: catalogUpdatedAt,
      }, { onConflict: "workspace_key" });
    if (adminSaveError) throw adminSaveError;

    const publicRow = workspaceRows.find((row) =>
      row.workspace_key === "public"
    );
    const publicData = publicRow && isRecord(publicRow.data)
      ? publicRow.data
      : {};
    const updatedPublicData = {
      ...publicData,
      catalogInitialized: true,
      courses: updatedCourses.filter((course) =>
        course.dropboxManaged === true && course.status === "Published"
      ),
    };
    const { error: publicSaveError } = await service.from("app_workspaces")
      .upsert({
        workspace_key: "public",
        owner_id: null,
        data: updatedPublicData,
        updated_at: catalogUpdatedAt,
      }, { onConflict: "workspace_key" });
    if (publicSaveError) throw publicSaveError;

    const knownFolders = new Map<string, DropboxCourse>();
    for (const course of updatedCourses) {
      if (
        course.dropboxManaged === true &&
        typeof course.dropboxFolderId === "string" &&
        typeof course.dropboxFolderName === "string"
      ) {
        knownFolders.set(folderKey(course.dropboxFolderName), {
          id: course.id,
          title: course.title,
          dropboxFolderId: course.dropboxFolderId,
          dropboxFolderName: course.dropboxFolderName,
        });
      }
    }
    for (const [key, course] of matchedByFolder) {
      knownFolders.set(key, course);
    }
    const mappedCourses = [...matchedByFolder.values()];
    const managedCourseIds = [...new Set(
      updatedCourses.filter((course) =>
        course.dropboxManaged === true && typeof course.id === "string"
      ).map((course) => course.id),
    )];
    const rootLower = root.toLowerCase();
    const changedEntries = changeSet.entries.filter((entry) =>
      entry.path_lower && insideRoot(entry.path_lower, rootLower)
    );

    let unavailableLessons = 0;
    for (
      const entry of changedEntries.filter((item) => item[".tag"] === "deleted")
    ) {
      const relativePath = entry.path_display?.slice(root.length + 1) ||
        entry.path_lower?.slice(rootLower.length + 1) || "";
      const firstPart = relativePath.split("/")[0];
      const course = knownFolders.get(folderKey(firstPart));
      if (!course || !entry.path_lower) {
        if (firstPart && !knownFolders.has(folderKey(firstPart))) {
          unmatchedFolders.add(entry.path_display || firstPart);
        }
        continue;
      }
      unavailableLessons += await markDeletedPath(
        service,
        course.id,
        entry.path_lower.toLowerCase(),
      );
    }

    // Create one default module for lessons stored directly
    // inside each Dropbox course folder.
    const defaultModuleEntries = topFolders.flatMap((folder) => {
      const course = folder.name
        ? matchedByFolder.get(folderKey(folder.name))
        : undefined;

      if (!course || !folder.id || !folder.path_display || !folder.path_lower) {
        return [];
      }

      return [{
        course_id: course.id,
        dropbox_folder_id: folder.id,
        dropbox_path: folder.path_display,
        dropbox_path_lower: folder.path_lower.toLowerCase(),
        module_title: "General Lessons",
        sort_order: 0,
        is_available: true,
        updated_at: new Date().toISOString(),
      }];
    });

    // Keep detecting real module folders as before.
    const moduleEntries = [
      ...defaultModuleEntries,
      ...changedEntries.filter((entry) =>
        entry[".tag"] === "folder" && entry.id && entry.path_display &&
        entry.path_lower
      ).flatMap((entry) => {
        const relative = entry.path_display!.slice(root.length + 1).split("/");
        const course = matchedByFolder.get(folderKey(relative[0]));

        if (!course) {
          if (relative[0] && !knownFolders.has(folderKey(relative[0]))) {
            unmatchedFolders.add(entry.path_display!);
          }
          return [];
        }

        if (relative.length !== 2) return [];

        return [{
          course_id: course.id,
          dropbox_folder_id: entry.id!,
          dropbox_path: entry.path_display!,
          dropbox_path_lower: entry.path_lower!.toLowerCase(),
          module_title: entry.name || relative[1],
          sort_order: orderFromName(entry.name || relative[1]),
          is_available: true,
          updated_at: new Date().toISOString(),
        }];
      }),
    ];

    if (moduleEntries.length) {
      const { error } = await service.from("dropbox_course_modules")
        .upsert(moduleEntries, {
          onConflict: "dropbox_folder_id",
          defaultToNull: false,
        });
      if (error) throw error;
    }

    let moduleRows: Array<{
      id: string;
      course_id: string;
      dropbox_path_lower: string;
    }> = [];
    if (managedCourseIds.length) {
      const { data, error } = await service.from("dropbox_course_modules")
        .select("id,course_id,dropbox_path_lower")
        .in("course_id", managedCourseIds);
      if (error) throw error;
      moduleRows = data || [];
    }

    const modulesByPath = new Map((moduleRows || [])
      .map((module) => [module.dropbox_path_lower, module] as const));

    const unsupportedFiles = new Set<string>();
    const fileEntries = changedEntries.filter((entry) =>
      entry[".tag"] === "file" && entry.id && entry.path_display &&
      entry.path_lower && entry.name
    );
    const supportedEntries = fileEntries.flatMap((entry) => {
      const relative = entry.path_display!.slice(root.length + 1).split("/");
      const course = matchedByFolder.get(folderKey(relative[0]));
      if (!course) {
        if (relative[0] && !knownFolders.has(folderKey(relative[0]))) {
          unmatchedFolders.add(entry.path_display!);
        }
        return [];
      }
      let module;

      if (relative.length === 2) {
        // Video is directly inside the course folder.
        // Use the default General Lessons module.
        const defaultModulePath = `${rootLower}/${relative[0].toLowerCase()}`;
        module = modulesByPath.get(defaultModulePath);
      } else if (relative.length >= 3) {
        // Video is inside an actual module folder.
        const modulePath = `${rootLower}/${relative[0].toLowerCase()}/${
          relative[1].toLowerCase()
        }`;
        module = modulesByPath.get(modulePath);
      } else {
        errors.push(`Invalid Dropbox lesson path: ${entry.path_display}`);
        return [];
      }

      if (!module) {
        errors.push(`Module folder was not found for ${entry.path_display}`);
        return [];
      }
      const extension = entry.name!.split(".").pop()?.toLowerCase() || "";
      const metadata = mimeTypes[extension];
      if (!metadata) {
        unsupportedFiles.add(entry.path_display!);
        return [];
      }
      return [{
        entry,
        course,
        module,
        metadata,
        title: titleFromFileName(entry.name!),
      }];
    });
    const supportedIds = new Set(
      supportedEntries.map((item) => item.entry.id!),
    );
    const unsupportedIds = fileEntries
      .filter((entry) =>
        !supportedIds.has(entry.id!) && matchedByFolder.has(
          entry.path_display!.slice(root.length + 1).split("/")[0],
        )
      )
      .map((entry) => entry.id!);
    if (unsupportedIds.length) {
      const { error } = await service.from("dropbox_course_lessons")
        .update({ is_available: false, updated_at: new Date().toISOString() })
        .in("dropbox_file_id", unsupportedIds);
      if (error) throw error;
    }

    const fileIds = supportedEntries.map((item) => item.entry.id!);
    const existingIds = new Set<string>();
    for (let offset = 0; offset < fileIds.length; offset += 200) {
      const { data, error } = await service.from("dropbox_course_lessons")
        .select("dropbox_file_id").in(
          "dropbox_file_id",
          fileIds.slice(offset, offset + 200),
        );
      if (error) throw error;
      for (const row of data || []) existingIds.add(row.dropbox_file_id);
    }

    let createdLessons = 0;
    let updatedLessons = 0;
    if (supportedEntries.length) {
      const lessonRows = supportedEntries.map((
        { entry, course, module, metadata, title },
      ) => ({
        course_id: course.id,
        module_id: module.id,
        lesson_title: title,
        content_type: metadata.type,
        dropbox_file_id: entry.id!,
        dropbox_path: entry.path_display!,
        dropbox_path_lower: entry.path_lower!.toLowerCase(),
        dropbox_file_name: entry.name!,
        dropbox_revision: entry.rev || "",
        mime_type: metadata.mime,
        file_size: Number(entry.size) || 0,
        sort_order: orderFromName(entry.name!),
        is_published: true,
        is_available: true,
        updated_at: new Date().toISOString(),
      }));
      createdLessons = lessonRows.filter((lesson) =>
        !existingIds.has(lesson.dropbox_file_id)
      ).length;
      updatedLessons = lessonRows.length - createdLessons;
      for (let offset = 0; offset < lessonRows.length; offset += 200) {
        const { error } = await service.from("dropbox_course_lessons")
          .upsert(lessonRows.slice(offset, offset + 200), {
            onConflict: "dropbox_file_id",
            defaultToNull: false,
          });
        if (error) throw error;
      }
    }

    if (changeSet.fullScan && managedCourseIds.length) {
      await markUnavailableModulesNotSeen(
        service,
        managedCourseIds,
        new Set(moduleEntries.map((module) => module.dropbox_folder_id)),
      );
      unavailableLessons += await markUnavailableLessonsNotSeen(
        service,
        managedCourseIds,
        new Set(supportedEntries.map((item) => item.entry.id!)),
      );
    }

    if (activeDropboxCourseIds.size) {
      const { error } = await service.from("dropbox_course_lessons")
        .update({ is_published: true })
        .in("course_id", [...activeDropboxCourseIds])
        .eq("is_available", true);
      if (error) throw error;
    }

    let activeModules = 0;
    let activeLessons = 0;
    if (managedCourseIds.length) {
      const [
        { count: moduleCount, error: countModulesError },
        { count: lessonCount, error: countLessonsError },
      ] = await Promise.all([
        service.from("dropbox_course_modules").select("id", {
          count: "exact",
          head: true,
        })
          .in("course_id", managedCourseIds).eq("is_available", true),
        service.from("dropbox_course_lessons").select("id", {
          count: "exact",
          head: true,
        })
          .in("course_id", managedCourseIds).eq("is_available", true),
      ]);
      if (countModulesError) throw countModulesError;
      if (countLessonsError) throw countLessonsError;
      activeModules = moduleCount || 0;
      activeLessons = lessonCount || 0;
    }

    for (const path of unsupportedFiles) {
      if (errors.length < 100) {
        errors.push(`Unsupported Dropbox file type was skipped: ${path}`);
      }
    }
    const completedAt = new Date().toISOString();
    const report = {
      status: "success",
      totalCoursesScanned: mappedCourses.length,
      totalModulesDetected: activeModules || 0,
      totalLessonsDetected: activeLessons || 0,
      createdLessons,
      updatedLessons,
      unavailableLessons,
      createdCourses,
      updatedCourses: updatedCourseCount,
      missingCourseFolders: [],
      unmatchedFolders: [...unmatchedFolders].sort(),
      errors,
    };
    const { error: finishError } = await service.from("dropbox_sync_status")
      .upsert({
        singleton: true,
        status: "success",
        cursor: changeSet.cursor,
        last_sync_started_at: startedAt,
        last_sync_completed_at: completedAt,
        last_successful_sync_at: completedAt,
        total_courses_scanned: report.totalCoursesScanned,
        total_modules_detected: report.totalModulesDetected,
        total_lessons_detected: report.totalLessonsDetected,
        created_lessons: report.createdLessons,
        updated_lessons: report.updatedLessons,
        unavailable_lessons: report.unavailableLessons,
        missing_course_folders: report.missingCourseFolders,
        unmatched_folders: report.unmatchedFolders,
        errors: report.errors,
        updated_at: completedAt,
      }, { onConflict: "singleton" });
    if (finishError) throw finishError;
    return respond(report);
  } catch (error) {
    if (service && syncStarted) {
      const completedAt = new Date().toISOString();
      const message = error instanceof Error
        ? error.message
        : "Dropbox sync failed.";
      const { data: current, error: readError } = await service.from(
        "dropbox_sync_status",
      )
        .select("singleton").eq("singleton", true).maybeSingle();
      if (readError) {
        console.error(
          "Could not read Dropbox sync status after a failure:",
          readError,
        );
      }
      const statusResult = readError
        ? { error: readError }
        : current
        ? await service.from("dropbox_sync_status").update({
          status: "error",
          last_sync_completed_at: completedAt,
          errors: [message],
          updated_at: completedAt,
        }).eq("singleton", true)
        : await service.from("dropbox_sync_status").insert({
          singleton: true,
          status: "error",
          last_sync_completed_at: completedAt,
          errors: [message],
          updated_at: completedAt,
        });
      const statusError = statusResult.error;
      if (statusError) {
        console.error(
          "Could not save Dropbox sync failure status:",
          statusError,
        );
      }
    }
    if (error instanceof Error && !(error instanceof HttpError)) {
      console.error("Dropbox synchronization failed:", error);
    }
    return errorResponse(error);
  }
});
