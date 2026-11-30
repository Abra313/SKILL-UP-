(() => {
  const config = window.SKILL_UP_SUPABASE_CONFIG;
  if (!config?.url || !config?.publishableKey || !window.supabase?.createClient) {
    window.skillUpSupabaseError = "Account service configuration or the required client library is missing.";
    return;
  }

  const client = window.supabase.createClient(config.url, config.publishableKey, {
    auth: {
      autoRefreshToken: true,
      detectSessionInUrl: true,
      persistSession: true,
      storage: window.sessionStorage
    }
  });
  if (!client?.auth || typeof client.auth.getSession !== "function" ||
      typeof client.auth.signInWithPassword !== "function" ||
      typeof client.auth.signUp !== "function") {
    window.skillUpSupabaseError = "Account authentication could not be initialized. Refresh the page and check the required client library.";
    return;
  }
  const saveQueues = new Map();
  const courseMaterialBucket = "course-videos";

  function formatAuthenticatorError(error) {
    const message = error?.message || String(error || "Authenticator verification failed.");
    if (/invalid totp|invalid code/i.test(message)) {
      return "The code was rejected. Check your device's automatic date and time, make sure you selected the Skill Up Hub entry in your authenticator app, and enter a fresh 6-digit code before it expires.";
    }
    return message;
  }

  async function uploadCourseMaterial(path, file) {
    const { data, error } = await client.storage.from(courseMaterialBucket).upload(path, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false
    });
    if (error) throw error;
    if (!data?.path) throw new Error("Storage did not return the uploaded file path.");
    return data.path;
  }

  async function createCourseMaterialSignedUrl(path) {
    const { data, error } = await client.storage.from(courseMaterialBucket).createSignedUrl(path, 3600);
    if (error) throw error;
    if (!data?.signedUrl) throw new Error("Storage did not return a signed lesson URL.");
    return data.signedUrl;
  }

  async function removeCourseMaterials(paths) {
    const uniquePaths = [...new Set(paths.filter(Boolean))];
    if (!uniquePaths.length) return;
    const { error } = await client.storage.from(courseMaterialBucket).remove(uniquePaths);
    if (error) throw error;
  }

  async function loadCourseAccess() {
    const { data, error } = await client.from("course_access")
      .select("course_id,source,payment_reference,amount_kobo,status,granted_at")
      .order("granted_at", { ascending: false });
    if (error) throw error;
    return data || [];
  }

  async function loadCourseBundleAccess() {
    const { data, error } = await client.from("course_bundle_access")
      .select("user_id,payment_reference,amount_kobo,status,granted_at")
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async function getProfile(userId) {
    const { data, error } = await client.from("profiles")
      .select("id,email,full_name,role")
      .eq("id", userId)
      .single();
    if (error) throw error;
    return data;
  }

  async function updateProfile(userId, fullName) {
    const { data, error } = await client.from("profiles")
      .update({ full_name: fullName })
      .eq("id", userId)
      .select("id,email,full_name,role")
      .single();
    if (error) throw error;
    return data;
  }

  async function loadWorkspace(workspaceKey) {
    const { data, error } = await client.from("app_workspaces")
      .select("data")
      .eq("workspace_key", workspaceKey)
      .maybeSingle();
    if (error) throw error;
    return data?.data ?? null;
  }

  async function saveWorkspace(workspaceKey, data) {
    const previous = saveQueues.get(workspaceKey) || Promise.resolve();
    const next = previous.catch(() => {}).then(async () => {
      const { data: sessionData, error: sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;
      const user = sessionData.session?.user;
      if (!user) throw new Error("Your session has expired. Sign in again to sync changes.");

      const row = {
        workspace_key: workspaceKey,
        owner_id: workspaceKey.startsWith("learner:") ? workspaceKey.slice("learner:".length) : null,
        data,
        updated_at: new Date().toISOString()
      };
      const { error } = await client.from("app_workspaces").upsert(row, { onConflict: "workspace_key" });
      if (error) throw error;
    });
    saveQueues.set(workspaceKey, next);
    try {
      await next;
    } finally {
      if (saveQueues.get(workspaceKey) === next) saveQueues.delete(workspaceKey);
    }
  }

  async function loadLearnerWorkspaces() {
    const { data, error } = await client.from("app_workspaces")
      .select("workspace_key,data")
      .like("workspace_key", "learner:%");
    if (error) throw error;
    return data || [];
  }

  async function loadPrivacyPreferences(userId) {
    const { data, error } = await client.from("user_privacy_preferences")
      .select("user_id,product_email,marketing_email,sms_notifications,whatsapp_notifications,analytics_cookies,third_party_sharing,updated_at")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  function isPrivacySchemaMissing(error) {
    return error?.code === "PGRST205" &&
      /public\.(?:user_privacy_preferences|privacy_requests)/i.test(error.message || "");
  }

  async function savePrivacyPreferences(userId, preferences) {
    const updatedAt = new Date().toISOString();
    const { data, error } = await client.from("user_privacy_preferences")
      .upsert({
        user_id: userId,
        product_email: Boolean(preferences.product_email),
        marketing_email: Boolean(preferences.marketing_email),
        sms_notifications: Boolean(preferences.sms_notifications),
        whatsapp_notifications: Boolean(preferences.whatsapp_notifications),
        analytics_cookies: Boolean(preferences.analytics_cookies),
        third_party_sharing: Boolean(preferences.third_party_sharing),
        updated_at: updatedAt
      }, { onConflict: "user_id" })
      .select("user_id,product_email,marketing_email,sms_notifications,whatsapp_notifications,analytics_cookies,third_party_sharing,updated_at")
      .single();
    if (error) throw error;
    return data;
  }

  async function loadPrivacyRequests(userId) {
    const { data, error } = await client.from("privacy_requests")
      .select("id,request_type,details,status,created_at,updated_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data || [];
  }

  async function createPrivacyRequest(userId, requestType, details) {
    const { data, error } = await client.from("privacy_requests")
      .insert({ user_id: userId, request_type: requestType, details })
      .select("id,request_type,details,status,created_at,updated_at")
      .single();
    if (error) throw error;
    return data;
  }

  function subscribePrivacyCenter(userId, onChange, onError) {
    return client.channel(`privacy-center:${userId}`)
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "user_privacy_preferences",
        filter: `user_id=eq.${userId}`
      }, onChange)
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "privacy_requests",
        filter: `user_id=eq.${userId}`
      }, onChange)
      .subscribe((status, error) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          onError(error || new Error(`Privacy updates could not connect (${status}).`));
        }
      });
  }

  async function getPrivacyExport(userId) {
    const [authResult, profile, workspace, preferences, requests] = await Promise.all([
      client.auth.getUser(),
      getProfile(userId),
      loadWorkspace(`learner:${userId}`),
      loadPrivacyPreferences(userId),
      loadPrivacyRequests(userId)
    ]);
    if (authResult.error) throw authResult.error;
    const user = authResult.data.user;
    if (!user || user.id !== userId) throw new Error("Could not verify the account for this data export.");
    return {
      exportedAt: new Date().toISOString(),
      authAccount: {
        id: user.id,
        email: user.email,
        phone: user.phone,
        createdAt: user.created_at,
        lastSignInAt: user.last_sign_in_at,
        userMetadata: user.user_metadata
      },
      account: profile,
      learnerData: workspace,
      privacyPreferences: preferences,
      privacyRequests: requests
    };
  }

  async function getMyReferralSummary() {
    const [summaryResult, payoutResult] = await Promise.all([
      client.rpc("get_my_referral_summary"),
      client.rpc("get_my_referral_payout_summary")
    ]);
    if (summaryResult.error) throw summaryResult.error;
    if (payoutResult.error) throw payoutResult.error;
    if (!summaryResult.data || !payoutResult.data) {
      throw new Error("Your referral account is not available yet.");
    }
    return {
      ...summaryResult.data,
      earned: Number(payoutResult.data.earned) || 0,
      commission: Number(payoutResult.data.available) || 0,
      payoutAccount: payoutResult.data.account || null,
      withdrawals: Array.isArray(payoutResult.data.withdrawals) ? payoutResult.data.withdrawals : []
    };
  }

  async function getReferralAdminSummary() {
    const [summaryResult, settingsResult, withdrawalsResult] = await Promise.all([
      client.rpc("get_referral_admin_summary"),
      client.from("referral_program_settings").select("commission_rate").eq("singleton", true).single(),
      client.from("referral_withdrawals")
        .select("id,user_id,amount,status,account_holder_name,bank_name,account_number,created_at,processed_at")
        .order("created_at", { ascending: false })
        .limit(100)
    ]);
    if (summaryResult.error) throw summaryResult.error;
    if (settingsResult.error) throw settingsResult.error;
    if (withdrawalsResult.error) throw withdrawalsResult.error;
    const withdrawals = withdrawalsResult.data || [];
    const userIds = [...new Set(withdrawals.map((item) => item.user_id))];
    let profiles = [];
    if (userIds.length) {
      const { data, error } = await client.from("profiles")
        .select("id,email,full_name")
        .in("id", userIds);
      if (error) throw error;
      profiles = data || [];
    }
    const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
    return {
      partners: summaryResult.data || [],
      rate: Number(settingsResult.data.commission_rate),
      withdrawals: withdrawals.map((item) => ({
        ...item,
        learner: profileById.get(item.user_id) || null
      }))
    };
  }

  async function saveReferralPayoutAccount(userId, account) {
    const { data, error } = await client.from("referral_payout_accounts")
      .upsert({
        user_id: userId,
        account_holder_name: String(account.account_holder_name || "").trim(),
        bank_name: String(account.bank_name || "").trim(),
        account_number: String(account.account_number || "").trim(),
        updated_at: new Date().toISOString()
      }, { onConflict: "user_id" })
      .select("account_holder_name,bank_name,account_number,updated_at")
      .single();
    if (error) throw error;
    return data;
  }

  async function requestReferralWithdrawal(amount) {
    const { data, error } = await client.rpc("request_referral_withdrawal", { p_amount: amount });
    if (error) throw error;
    if (!data?.id) throw new Error("The withdrawal request was not recorded.");
    return data;
  }

  async function reviewReferralWithdrawal(id, status) {
    const { error } = await client.rpc("review_referral_withdrawal", {
      p_withdrawal_id: id,
      p_status: status
    });
    if (error) throw error;
  }

  function subscribeReferrals(userId, onChange, onError, admin = false) {
    const channel = client.channel(admin ? "admin-referrals" : `referrals:${userId}`);
    channel.on("postgres_changes", {
      event: "*",
      schema: "public",
      table: "referral_attributions",
      ...(admin ? {} : { filter: `referrer_user_id=eq.${userId}` })
    }, onChange);
    channel.on("postgres_changes", {
      event: "*",
      schema: "public",
      table: "referral_commissions",
      ...(admin ? {} : { filter: `referrer_user_id=eq.${userId}` })
    }, onChange);
    channel.on("postgres_changes", {
      event: "*",
      schema: "public",
      table: "referral_program_settings"
    }, onChange);
    return channel.subscribe((status, error) => {
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        onError(error || new Error(`Live referral updates could not connect (${status}).`));
      }
    });
  }

  async function invokeDropboxFunction(name, payload = {}) {
    const { data, error } = await client.functions.invoke(name, { body: payload });
    if (error) {
      let message = error.message || "Dropbox function request failed.";
      if (error.context?.clone) {
        try {
          const response = await error.context.clone().json();
          if (typeof response?.error === "string") message = response.error;
        } catch {
          // Keep the function client error when the response is not JSON.
        }
      }
      throw new Error(message);
    }
    if (!data || typeof data !== "object") throw new Error("Dropbox returned an invalid response.");
    if (data.error) throw new Error(String(data.error));
    return data;
  }

  async function invokeCoursePayments(payload) {
    const { data, error } = await client.functions.invoke("course-payments", { body: payload });
    if (error) {
      let message = error.message || "The payment request failed.";
      let paymentConfirmed = false;
      if (error.context?.clone) {
        try {
          const response = await error.context.clone().json();
          if (typeof response?.error === "string") message = response.error;
          paymentConfirmed = response?.paymentConfirmed === true;
        } catch {
          // Keep the function client error when the response is not JSON.
        }
      }
      const requestError = new Error(message);
      requestError.paymentConfirmed = paymentConfirmed;
      throw requestError;
    }
    if (!data || typeof data !== "object") throw new Error("The payment service returned an invalid response.");
    if (data.error) throw new Error(String(data.error));
    return data;
  }

  async function deleteLearnerAccount(userId) {
    const { data, error } = await client.functions.invoke("admin-delete-learner", {
      body: { userId }
    });
    if (error) {
      let message = error.message || "The learner account could not be deleted.";
      if (error.context?.clone) {
        try {
          const response = await error.context.clone().json();
          if (typeof response?.error === "string") message = response.error;
        } catch {
          // Keep the function client error when the response is not JSON.
        }
      }
      throw new Error(message);
    }
    if (!data || typeof data !== "object") throw new Error("The account service returned an invalid response.");
    if (data.error) throw new Error(String(data.error));
    if (data.deleted !== true) throw new Error("The account service did not confirm the deletion.");
  }

  async function initializeCoursePayment(courseId) {
    const data = await invokeCoursePayments({ action: "initialize", plan: "course", courseId });
    let authorizationUrl;
    try {
      authorizationUrl = new URL(data.authorizationUrl);
    } catch {
      throw new Error("Paystack returned an invalid checkout URL.");
    }
    if (authorizationUrl.protocol !== "https:" ||
        !(authorizationUrl.hostname === "paystack.com" || authorizationUrl.hostname.endsWith(".paystack.com")) ||
        typeof data.reference !== "string") {
      throw new Error("Paystack returned an invalid checkout URL.");
    }
    return { authorizationUrl: authorizationUrl.href, reference: data.reference };
  }

  async function initializeBundlePayment() {
    const data = await invokeCoursePayments({ action: "initialize", plan: "bundle" });
    let authorizationUrl;
    try {
      authorizationUrl = new URL(data.authorizationUrl);
    } catch {
      throw new Error("Paystack returned an invalid checkout URL.");
    }
    if (authorizationUrl.protocol !== "https:" ||
        !(authorizationUrl.hostname === "paystack.com" || authorizationUrl.hostname.endsWith(".paystack.com")) ||
        typeof data.reference !== "string") {
      throw new Error("Paystack returned an invalid checkout URL.");
    }
    return { authorizationUrl: authorizationUrl.href, reference: data.reference };
  }

  async function verifyCoursePayment(reference) {
    return invokeCoursePayments({ action: "verify", reference });
  }

  async function syncDropboxContent() {
    return invokeDropboxFunction("dropbox-sync-content");
  }

  async function loadDropboxSyncStatus() {
    return invokeDropboxFunction("dropbox-sync-status");
  }

  async function startDropboxAuthorization() {
    const data = await invokeDropboxFunction("dropbox-oauth-start");
    if (typeof data.authorizationUrl !== "string" || !data.authorizationUrl.startsWith("https://www.dropbox.com/")) {
      throw new Error("Dropbox authorization URL is invalid.");
    }
    return data.authorizationUrl;
  }

  async function loadDropboxAdminContent() {
    const [modulesResult, lessonsResult] = await Promise.all([
      client.from("dropbox_course_modules")
        .select("id,course_id,module_title,sort_order,is_available,updated_at")
        .order("course_id").order("sort_order").order("module_title"),
      client.from("dropbox_course_lessons")
        .select("id,course_id,module_id,lesson_title,content_type,dropbox_file_name,mime_type,file_size,sort_order,is_published,is_available,updated_at")
        .order("course_id").order("sort_order").order("lesson_title")
    ]);
    if (modulesResult.error) throw modulesResult.error;
    if (lessonsResult.error) throw lessonsResult.error;
    return { modules: modulesResult.data || [], lessons: lessonsResult.data || [] };
  }

  async function listDropboxLessons(courseId) {
    return invokeDropboxFunction("dropbox-list-lessons", { courseId });
  }

  async function getDropboxContentLink(courseId, lessonId) {
    return invokeDropboxFunction("dropbox-get-content-link", { courseId, lessonId });
  }

  async function setDropboxLessonPublished(lessonId, isPublished) {
    const { data, error } = await client.from("dropbox_course_lessons")
      .update({ is_published: Boolean(isPublished), updated_at: new Date().toISOString() })
      .eq("id", lessonId)
      .select("id,is_published")
      .single();
    if (error) throw error;
    return data;
  }

  async function loadDropboxProgress(courseId) {
    const { data, error } = await client.from("dropbox_lesson_progress")
      .select("lesson_id,course_id,last_position_seconds,total_duration_seconds,completion_percentage,is_completed,last_watched_at")
      .eq("course_id", courseId);
    if (error) throw error;
    return data || [];
  }

  async function saveDropboxProgress(lessonId, position, duration) {
    const safePosition = Number.isFinite(Number(position)) ? Math.max(0, Number(position)) : 0;
    const safeDuration = Number.isFinite(Number(duration)) ? Math.max(0, Number(duration)) : 0;
    const { data, error } = await client.rpc("save_dropbox_lesson_progress", {
      p_lesson_id: lessonId,
      p_position_seconds: safePosition,
      p_duration_seconds: safeDuration
    });
    if (error) throw error;
    return Array.isArray(data) ? data[0] : data;
  }

  window.skillUpSupabase = {
    client,
    formatAuthenticatorError,
    getProfile,
    updateProfile,
    loadWorkspace,
    saveWorkspace,
    uploadCourseMaterial,
    createCourseMaterialSignedUrl,
    removeCourseMaterials,
    loadCourseAccess,
    loadCourseBundleAccess,
    loadLearnerWorkspaces,
    loadPrivacyPreferences,
    savePrivacyPreferences,
    isPrivacySchemaMissing,
    loadPrivacyRequests,
    createPrivacyRequest,
    subscribePrivacyCenter,
    getPrivacyExport,
    getMyReferralSummary,
    getReferralAdminSummary,
    saveReferralPayoutAccount,
    requestReferralWithdrawal,
    reviewReferralWithdrawal,
    subscribeReferrals,
    initializeCoursePayment,
    initializeBundlePayment,
    verifyCoursePayment,
    deleteLearnerAccount,
    syncDropboxContent,
    loadDropboxSyncStatus,
    startDropboxAuthorization,
    loadDropboxAdminContent,
    listDropboxLessons,
    getDropboxContentLink,
    setDropboxLessonPublished,
    loadDropboxProgress,
    saveDropboxProgress
  };
})();
