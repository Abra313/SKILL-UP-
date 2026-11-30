(async () => {
const currentUser = await window.skillUpAuth.requireRole("admin");
if (!currentUser) return;
const supabaseClient = window.skillUpSupabase;
const adminDisplayName = currentUser.name?.trim() || currentUser.email;
const adminInitials = adminDisplayName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
document.querySelector("#admin-profile-name").textContent = adminDisplayName;
document.querySelector("#admin-profile-initials").textContent = adminInitials;

const mainContent = document.querySelector("#main-content");
const modalLayer = document.querySelector("#modal-layer");
const modalTitle = document.querySelector("#modal-title");
const modalBody = document.querySelector("#modal-body");
const sidebar = document.querySelector("#sidebar");
const navButtons = [...document.querySelectorAll(".nav-item")];
const pageNames = {
  dashboard: "Dashboard",
  courses: "Courses",
  students: "Students",
  finance: "Payments & finance",
  referrals: "Referrals",
  mentorship: "Mentorship",
  security: "Security & Privacy"
};
const COURSE_INSTRUCTOR = "Skill Up Hub Team";
const COURSE_MATERIAL_TYPES = new Set(["video/mp4", "video/quicktime", "video/webm", "application/pdf"]);
const COURSE_VIDEO_LIMIT = 512 * 1024 * 1024;
const COURSE_PDF_LIMIT = 25 * 1024 * 1024;
const COURSE_MATERIAL_UPLOAD_CONCURRENCY = 3;
const uniqueUploadId = () => window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
const today = new Date();
const day = (offset) => {
  const date = new Date(today);
  date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
};
const initialState = () => ({
  catalogInitialized: false,
  courses: [
    { id: "c-fullstack", title: "Full Stack Development", category: "Development", price: 5000, instructor: "Tunde Adebayo", status: "Published", enrolled: 182, completion: 64, description: "Build complete websites and web applications with frontend, backend and database skills.", modules: "Web fundamentals\nFrontend foundations\nBackend APIs\nDatabases and deployment", materials: "https://example.com/fullstack-guide.pdf", requirements: "Complete all core modules and submit the portfolio project.", assignments: "Build and deploy a responsive portfolio website.", quizzes: "Web fundamentals quiz\nJavaScript and API quiz", thumbnail: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=800&q=80", banner: "", createdAt: day(-120) },
    { id: "c-frontend", title: "Frontend Development", category: "Development", price: 5000, instructor: "Ada Okafor", status: "Published", enrolled: 146, completion: 71, description: "Master HTML, CSS and JavaScript to create beautiful, responsive websites.", modules: "HTML and accessibility\nCSS and responsive layouts\nJavaScript fundamentals\nModern frontend projects", materials: "", requirements: "Complete all core lessons and submit the final website project.", assignments: "Create a responsive product landing page.", quizzes: "HTML and accessibility quiz\nCSS layout quiz", thumbnail: "https://images.unsplash.com/photo-1547658719-da2b51169166?auto=format&fit=crop&w=800&q=80", banner: "", createdAt: day(-105) },
    { id: "c-ai", title: "AI Automation", category: "Artificial Intelligence", price: 5000, instructor: "Ifeanyi Okoro", status: "Published", enrolled: 129, completion: 53, description: "Use AI tools and automation platforms to build intelligent workflows.", modules: "AI foundations\nWorkflow automation\nConnecting business tools\nBuild an automation project", materials: "", requirements: "Submit one working automation and complete the final quiz.", assignments: "Create an automated lead follow-up workflow.", quizzes: "Workflow automation fundamentals", thumbnail: "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=800&q=80", banner: "", createdAt: day(-89) },
    { id: "c-voice", title: "AI Voice Agent", category: "Artificial Intelligence", price: 5000, instructor: "Chika Nwosu", status: "Published", enrolled: 87, completion: 46, description: "Create voice agents that communicate, help customers and automate conversations.", modules: "Module 1 – Introduction and Vapi Setup\nModule 2 – Configuring Your Voice Agent\nModule 3 – Prompt Engineering and Knowledge Base\nModule 4 – Voice Configuration and Automation\nModule 5 – Deployment and Going Live", materials: "", requirements: "Build, test and document a working voice-agent prototype.", assignments: "Design a helpful customer-support voice agent.", quizzes: "Voice agent safety and conversation design", thumbnail: "https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=800&q=80", banner: "", createdAt: day(-70) },
    { id: "c-vibe", title: "Vibe Coding & Google AdSense", category: "Development", price: 5000, instructor: "Tunde Adebayo", status: "Published", enrolled: 94, completion: 39, description: "Build digital products with AI-assisted coding and explore website monetization.", modules: "AI-assisted prototyping\nCreate a web product\nContent and publishing\nMonetization basics", materials: "", requirements: "Publish a simple project and complete the monetization knowledge check.", assignments: "Build and publish a small useful website.", quizzes: "Content quality and AdSense policy quiz", thumbnail: "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=800&q=80", banner: "", createdAt: day(-55) },
    { id: "c-ux", title: "UI/UX Design", category: "Design", price: 5000, instructor: "Ada Okafor", status: "Published", enrolled: 118, completion: 68, description: "Learn wireframing, prototyping and user-friendly digital product design.", modules: "Design thinking\nResearch and personas\nWireframes and prototypes\nUsability and handoff", materials: "", requirements: "Submit a case study and a clickable prototype.", assignments: "Redesign a familiar mobile app flow.", quizzes: "Accessibility and usability quiz", thumbnail: "https://images.unsplash.com/photo-1586717791821-3f44a563fa4c?auto=format&fit=crop&w=800&q=80", banner: "", createdAt: day(-44) },
    { id: "c-graphics", title: "Graphics Design", category: "Design", price: 5000, instructor: "Zainab Musa", status: "Published", enrolled: 103, completion: 62, description: "Develop creative skills in branding, social media graphics and visual communication.", modules: "Design fundamentals\nColor and typography\nBranding projects\nSocial media campaigns", materials: "", requirements: "Submit a mini brand kit with three design assets.", assignments: "Design a social media campaign for a local business.", quizzes: "Color, typography and visual hierarchy", thumbnail: "https://images.unsplash.com/photo-1626785774573-4b799315345d?auto=format&fit=crop&w=800&q=80", banner: "", createdAt: day(-31) },
    { id: "c-mobile", title: "Mobile App Development", category: "Development", price: 5000, instructor: "Ifeanyi Okoro", status: "Draft", enrolled: 0, completion: 0, description: "Create mobile applications and turn ideas into functional Android and iOS experiences.", modules: "Mobile app foundations\nInterface and navigation\nConnect to APIs\nBuild and test an app", materials: "", requirements: "Complete the core lessons and submit a tested mobile app prototype.", assignments: "Build an app with navigation and one data-driven screen.", quizzes: "Mobile app fundamentals", thumbnail: "https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=800&q=80", banner: "", createdAt: day(-12) },
    { id: "c-cybersecurity", title: "Cybersecurity Fundamentals", category: "Cybersecurity", price: 5000, instructor: "Chika Nwosu", status: "Published", enrolled: 0, completion: 0, description: "Learn ethical, defensive security practices for protecting accounts, networks and digital information.", modules: "Security foundations and ethics\nThreat modeling and risk management\nIdentity, access and network defense\nSecure software and data protection\nIncident response and recovery\nSecurity awareness capstone", materials: "", requirements: "Complete the core lessons and submit a defensive security plan.", assignments: "Create a security awareness and incident response plan for a small organization.", quizzes: "Security foundations and safe practice", thumbnail: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=800&q=80", banner: "", createdAt: day(0) }
  ].concat((window.skillUpAICourses || []).map((course) => ({
    ...course,
    price: 5000,
    instructor: "Skill Up Hub Team",
    status: "Published",
    enrolled: 0,
    completion: 0,
    thumbnail: course.thumbnail,
    banner: "",
    materials: "",
    requirements: "Complete the course modules and submit the final project.",
    assignments: "Create a practical project that applies the skills from this course.",
    quizzes: "Course fundamentals"
  }))),
  categories: ["Development", "Artificial Intelligence", "Design", "Digital marketing"],
  students: [
    { id: "s-1001", name: "Amara Okafor", email: "amara.okafor@example.com", joined: day(-1), status: "Active", courses: ["c-fullstack", "c-frontend"], progress: 68, initials: "AO", certificate: "In progress", activity: "Completed a project lesson; last active today." },
    { id: "s-1002", name: "Emeka Nnamdi", email: "emeka.n@example.com", joined: day(-2), status: "Active", courses: ["c-ai"], progress: 42, initials: "EN", certificate: "In progress", activity: "Submitted an AI automation assignment." },
    { id: "s-1003", name: "Zainab Musa", email: "zainab.m@example.com", joined: day(-3), status: "Active", courses: ["c-ux", "c-graphics"], progress: 76, initials: "ZM", certificate: "Eligible", activity: "Completed a design portfolio lesson." },
    { id: "s-1004", name: "Daniel Eze", email: "daniel.eze@example.com", joined: day(-4), status: "Suspended", courses: ["c-fullstack"], progress: 23, initials: "DE", certificate: "Not eligible", activity: "Account suspended in sample data." },
    { id: "s-1005", name: "Kemi Balogun", email: "kemi.b@example.com", joined: day(-5), status: "Active", courses: ["c-vibe"], progress: 35, initials: "KB", certificate: "In progress", activity: "Viewed the latest course announcement." },
    { id: "s-1006", name: "Tobi Adeyemi", email: "tobi.a@example.com", joined: day(-7), status: "Active", courses: ["c-frontend"], progress: 89, initials: "TA", certificate: "Eligible", activity: "Completed the responsive website project." },
    { id: "s-1007", name: "Chinwe Obi", email: "chinwe.o@example.com", joined: day(-9), status: "Active", courses: ["c-ai", "c-voice"], progress: 51, initials: "CO", certificate: "In progress", activity: "Booked a mentorship session." },
    { id: "s-1008", name: "Bola Yusuf", email: "bola.y@example.com", joined: day(-12), status: "Active", courses: ["c-mobile"], progress: 8, initials: "BY", certificate: "Not eligible", activity: "Started the mobile app course." },
    { id: "s-1009", name: "Femi Johnson", email: "femi.j@example.com", joined: day(-16), status: "Active", courses: ["c-fullstack"], progress: 57, initials: "FJ", certificate: "In progress", activity: "Last signed in two days ago." },
    { id: "s-1010", name: "Ngozi Eze", email: "ngozi.e@example.com", joined: day(-22), status: "Active", courses: ["c-graphics"], progress: 92, initials: "NE", certificate: "Issued", activity: "Certificate issued after course completion." }
  ],
  opportunityInterests: [
    { id: "INT-01", student: "Amara Okafor", opportunity: "Junior Frontend Developer", date: day(-1) },
    { id: "INT-02", student: "Tobi Adeyemi", opportunity: "Product Design Internship", date: day(-2) }
  ],
  payments: [
    { id: "TXN-80421", studentId: "s-1001", courseId: "c-fullstack", amount: 5000, fee: 175, status: "Successful", date: day(0), method: "Card" },
    { id: "TXN-80420", studentId: "s-1002", courseId: "c-ai", amount: 5000, fee: 175, status: "Successful", date: day(0), method: "Transfer" },
    { id: "TXN-80419", studentId: "s-1003", courseId: "c-ux", amount: 5000, fee: 175, status: "Successful", date: day(-1), method: "Card" },
    { id: "TXN-80418", studentId: "s-1005", courseId: "c-vibe", amount: 5000, fee: 175, status: "Pending", date: day(-1), method: "Transfer" },
    { id: "TXN-80417", studentId: "s-1006", courseId: "c-frontend", amount: 5000, fee: 175, status: "Successful", date: day(-2), method: "Card" },
    { id: "TXN-80416", studentId: "s-1007", courseId: "c-voice", amount: 5000, fee: 175, status: "Failed", date: day(-2), method: "Card" },
    { id: "TXN-80415", studentId: "s-1008", courseId: "c-mobile", amount: 5000, fee: 175, status: "Successful", date: day(-3), method: "Transfer" },
    { id: "TXN-80414", studentId: "s-1009", courseId: "c-fullstack", amount: 5000, fee: 175, status: "Successful", date: day(-4), method: "Card" },
    { id: "TXN-80413", studentId: "s-1010", courseId: "c-graphics", amount: 5000, fee: 175, status: "Successful", date: day(-5), method: "Card" },
    { id: "TXN-80412", studentId: "s-1003", courseId: "c-graphics", amount: 5000, fee: 175, status: "Successful", date: day(-7), method: "Transfer" }
  ],
  enrollmentRequests: [],
  referrals: [],
  withdrawals: [],
  sessions: [
    { id: "MNT-301", title: "Getting started with frontend projects", mentor: "Ada Okafor", student: "Amara Okafor", date: day(1), time: "14:00", type: "1:1 mentorship", status: "Scheduled", link: "" },
    { id: "MNT-302", title: "AI automation: live Q&A", mentor: "Ifeanyi Okoro", student: "Group session", date: day(2), time: "16:30", type: "Live training", status: "Scheduled", link: "" },
    { id: "MNT-303", title: "Portfolio project review", mentor: "Tunde Adebayo", student: "Emeka Nnamdi", date: day(-1), time: "11:00", type: "Assignment review", status: "Completed", link: "" }
  ],
  mentorshipProgram: { title: "", description: "", flyer: "", joinLink: "", status: "Draft" },
  reviews: [
    { id: "REV-401", type: "Assignment", title: "Responsive portfolio project", student: "Amara Okafor", course: "Frontend Development", submitted: day(-1), status: "Pending review", feedback: "" },
    { id: "REV-402", type: "Question", title: "How do I structure reusable API routes?", student: "Emeka Nnamdi", course: "Full Stack Development", submitted: day(-2), status: "Pending response", feedback: "" },
    { id: "REV-403", type: "Assignment", title: "Automation workflow project", student: "Chinwe Obi", course: "AI Automation", submitted: day(-3), status: "Reviewed", feedback: "Clear workflow. Add error handling for failed steps." }
  ],
  jobs: [
    { id: "JOB-501", title: "Junior Frontend Developer", company: "Northstar Digital", type: "Remote role", location: "Remote · Nigeria", verified: true, status: "Published", date: day(-2), link: "https://example.com/opportunity" },
    { id: "JOB-502", title: "Product Design Internship", company: "Open Canvas Studio", type: "Internship", location: "Remote · Africa", verified: true, status: "Published", date: day(-6), link: "https://example.com/internship" },
    { id: "JOB-503", title: "No-code Automation Project", company: "Community listing", type: "Freelance", location: "Remote", verified: false, status: "Draft", date: day(-1), link: "https://example.com/freelance" }
  ],
  resources: [
    { id: "RES-701", title: "CV template for early-career developers", category: "CV template", link: "https://example.com/cv-template", status: "Published" },
    { id: "RES-702", title: "Technical interview preparation guide", category: "Interview preparation", link: "https://example.com/interview-guide", status: "Published" },
    { id: "RES-703", title: "Freelance application checklist", category: "Application guide", link: "https://example.com/freelance-guide", status: "Draft" }
  ],
  faqs: [
    { id: "FAQ-01", question: "How do I get started?", answer: "Explore the courses, choose a skill that matches your goals and follow the enrolment steps to begin learning.", status: "Published" },
    { id: "FAQ-02", question: "Do I need previous experience?", answer: "Many of our courses can accommodate beginners. Check the individual course requirements before enrolling.", status: "Published" },
    { id: "FAQ-03", question: "Will I receive mentorship?", answer: "Mentorship and learning support are part of the Skill Up Hub learning experience, according to the support arrangements for each programme.", status: "Published" },
    { id: "FAQ-04", question: "Can Skill Up Hub help me secure remote jobs?", answer: "We provide career preparation and support for finding opportunities. Employment is not guaranteed.", status: "Published" }
  ],
  admins: [
    { id: currentUser.id, name: currentUser.name, email: currentUser.email, role: "Super admin", status: "Active" }
  ],
  testimonials: [
    { id: "TST-01", name: "Amara O.", quote: "The project feedback helped me understand how to improve my portfolio.", role: "Frontend learner", status: "Published" },
    { id: "TST-02", name: "Kemi B.", quote: "Having a clear learning path made it easier to keep moving forward.", role: "Digital skills learner", status: "Draft" }
  ],
  announcements: [],
  siteContent: { headline: "Learn digital skills. Get mentored. Build your career.", announcement: "", bannerUrl: "", contactEmail: "hello@skill-up.ng", privacyPolicy: "", terms: "", cookiePolicy: "", dataProcessingPolicy: "", dataRetentionPolicy: "", dpoContact: "" },
  activity: [
    { id: "ACT-01", message: "Course published: UI/UX Design", by: "Site Admin", date: day(0) },
    { id: "ACT-03", message: "New mentorship session scheduled", by: "Ada Okafor", date: day(-1) }
  ],
  settings: { gateway: "Payments paused", emailNotifications: true, maintenanceMode: false },
  audit: [{ id: "LOG-001", action: "Sample workspace initialized", by: "Site Admin", date: day(0) }]
});

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

async function readData(source, learnerWorkspaces) {
  const defaults = initialState();
  source ||= defaults;
  const loaded = Object.fromEntries(Object.keys(defaults).map((key) => [key, source[key] ?? defaults[key]]));
  loaded.siteContent = { ...defaults.siteContent, ...(source.siteContent || {}) };
  if (!source.catalogInitialized) {
    const savedCourseIds = new Set(loaded.courses.map((course) => course.id));
    loaded.courses.push(...defaults.courses.filter((course) => !savedCourseIds.has(course.id)));
    loaded.catalogInitialized = true;
  }
  loaded.courses = loaded.courses.map((course) => ({
    ...course,
    price: 0,
    instructor: COURSE_INSTRUCTOR
  }));
  removedSeedRecords = removeSeedRecords(loaded);
  const learnersById = new Map(learnerWorkspaces.map((workspace) => [
    workspace.workspace_key.slice("learner:".length),
    workspace.data
  ]));
  const [accountsResult, courseAccessResult, bundleAccessResult, coursePaymentsResult] = await Promise.all([
    supabaseClient.client.from("profiles")
      .select("id,email,full_name,role,created_at")
      .order("created_at", { ascending: false }),
    supabaseClient.client.from("course_access")
      .select("user_id,course_id,source,payment_reference,amount_kobo,status,granted_at"),
    supabaseClient.client.from("course_bundle_access")
      .select("user_id,payment_reference,amount_kobo,status,granted_at"),
    supabaseClient.client.from("course_payments")
      .select("reference,user_id,course_id,plan,amount_kobo,currency,status,channel,created_at")
      .order("created_at", { ascending: false })
  ]);
  const { data: accounts, error: profilesError } = accountsResult;
  if (profilesError) throw profilesError;
  if (courseAccessResult.error) throw courseAccessResult.error;
  if (bundleAccessResult.error) throw bundleAccessResult.error;
  if (coursePaymentsResult.error) throw coursePaymentsResult.error;
  const courseAccessRecords = courseAccessResult.data || [];
  const bundleAccessRecords = bundleAccessResult.data || [];
  const coursePaymentRecords = coursePaymentsResult.data || [];
  loaded.students = loaded.students.filter((student) => student.source !== "supabase");
  const learnerAccountIds = new Set(accounts
    .filter((account) => ["learner", "user"].includes(account?.role) && account.id)
    .map((account) => account.id));
  loaded.payments = loaded.payments.filter((payment) => !payment.userId || learnerAccountIds.has(payment.userId));
  const courseById = new Map(loaded.courses.map((course) => [course.id, course]));
  const courseProgressTotals = new Map();
  const learnerSessions = [];
  const learnerReviews = [];
  const learnerRequests = new Map((loaded.enrollmentRequests || [])
    .filter((request) => !request.user_id || learnerAccountIds.has(request.user_id))
    .map((request) => [request.id, request]));

  for (const account of accounts.filter((item) => ["learner", "user"].includes(item?.role) && item.id && item.email)) {
    const userId = account.id;
    const learner = learnersById.get(userId) || {};
    const enrolledCourseIds = new Set(courseAccessRecords
      .filter((access) => access.user_id === userId && access.status === "active")
      .map((access) => access.course_id));
    if (bundleAccessRecords.some((access) => access.user_id === userId && access.status === "active")) {
      loaded.courses.filter((course) => course.status === "Published")
        .forEach((course) => enrolledCourseIds.add(course.id));
    }
    const courseProgress = {};
    for (const courseId of enrolledCourseIds) {
      const progress = learner?.progress?.[courseId] || {};
      const lessonCount = (courseById.get(courseId)?.modules || "").split(/\r?\n/).filter(Boolean).length;
      const completedLessons = new Set((Array.isArray(progress.completedLessons) ? progress.completedLessons : []).filter((lessonIndex) =>
        Number.isInteger(lessonIndex) && lessonIndex >= 0 && lessonIndex < lessonCount
      ));
      const percentage = progress.completed
        ? 100
        : lessonCount ? Math.round((completedLessons.size / lessonCount) * 100) : 0;
      courseProgress[courseId] = { percentage, updatedAt: progress.updatedAt || "" };
      const totals = courseProgressTotals.get(courseId) || { sum: 0, count: 0 };
      totals.sum += percentage;
      totals.count += 1;
      courseProgressTotals.set(courseId, totals);
    }
    const student = loaded.students.find((item) => item.id === userId) || {
      id: userId, joined: day(0), status: "Active", courses: [], progress: 0
    };
    Object.assign(student, {
      name: account.full_name,
      email: account.email,
      joined: account.created_at?.slice(0, 10) || student.joined,
      courses: [...enrolledCourseIds],
      courseProgress,
      progress: enrolledCourseIds.size
        ? Math.round(Object.values(courseProgress).reduce((sum, item) => sum + item.percentage, 0) / enrolledCourseIds.size)
        : 0,
      source: "supabase"
    });
    if (!loaded.students.includes(student)) loaded.students.unshift(student);

    for (const request of learner?.enrollmentRequests || []) {
      learnerRequests.set(request.id, {
        ...request,
        user_id: userId,
        studentId: userId,
        student: account.full_name,
        email: account.email,
        course: courseById.get(request.course_id)?.title || request.course_id
      });
    }
    for (const session of learner?.sessions || []) {
      learnerSessions.push({
        ...session,
        id: `${userId}:${session.id}`,
        userId,
        sourceSessionId: session.id,
        student: account.full_name,
        source: "learner"
      });
    }
    for (const question of learner?.questions || []) {
      learnerReviews.push({
        id: `question:${userId}:${question.id}`,
        userId,
        questionId: question.id,
        type: "Question",
        title: question.title,
        student: account.full_name,
        course: courseById.get(question.courseId)?.title || "Course",
        submitted: question.date,
        status: question.answer ? "Responded" : question.status,
        feedback: question.answer || "",
        source: "learner"
      });
    }
    for (const [courseId, item] of Object.entries(learner?.progress || {})) {
      if (!item.assignment) continue;
      learnerReviews.push({
        id: `assignment:${userId}:${courseId}`,
        userId,
        courseId,
        type: "Assignment",
        title: item.assignment,
        student: account.full_name,
        course: courseById.get(courseId)?.title || "Course",
        submitted: item.assignmentDate || "",
        status: item.feedback ? "Reviewed" : "Pending review",
        feedback: item.feedback || "",
        source: "learner"
      });
    }
  }
  for (const payment of coursePaymentRecords) {
    const status = {
      pending: "Pending",
      successful: "Successful",
      failed: "Failed",
      refunded: "Refunded"
    }[payment.status] || "Pending";
    const paymentRow = {
      id: payment.reference,
      userId: payment.user_id,
      studentId: payment.user_id,
      courseId: payment.plan === "bundle" ? "ALL_COURSES" : payment.course_id,
      plan: payment.plan || "course",
      amount: Number(payment.amount_kobo) / 100,
      currency: payment.currency,
      fee: 0,
      status,
      date: payment.created_at?.slice(0, 10) || day(0),
      method: payment.channel ? `Paystack · ${payment.channel}` : "Paystack"
    };
    const existingIndex = loaded.payments.findIndex((item) => item.id === paymentRow.id);
    if (existingIndex < 0) loaded.payments.push(paymentRow);
    else loaded.payments[existingIndex] = paymentRow;
  }

  loaded.enrollmentRequests = [...learnerRequests.values()];
  loaded.sessions = [...loaded.sessions.filter((session) => session.source !== "learner"), ...learnerSessions];
  loaded.reviews = [...loaded.reviews.filter((review) => review.source !== "learner"), ...learnerReviews];
  loaded.courses.forEach((course) => {
    course.enrolled = loaded.students.filter((student) => student.courses?.includes(course.id)).length;
    const totals = courseProgressTotals.get(course.id);
    if (totals?.count) course.completion = Math.round(totals.sum / totals.count);
  });
  return loaded;
}
const seedRecordIds = {
  students: new Set(Array.from({ length: 10 }, (_, index) => `s-${1001 + index}`)),
  opportunityInterests: new Set(["INT-01", "INT-02"]),
  payments: new Set(Array.from({ length: 10 }, (_, index) => `TXN-${80421 - index}`)),
  referrals: new Set(["REF-2101", "REF-2102", "REF-2103", "REF-2104"]),
  withdrawals: new Set(["WDR-0931", "WDR-0930", "WDR-0929"]),
  sessions: new Set(["MNT-301", "MNT-302", "MNT-303"]),
  reviews: new Set(["REV-401", "REV-402", "REV-403"]),
  jobs: new Set(["JOB-501", "JOB-502", "JOB-503"]),
  resources: new Set(["RES-701", "RES-702", "RES-703"]),
  faqs: new Set(["FAQ-01", "FAQ-02", "FAQ-03", "FAQ-04"]),
  testimonials: new Set(["TST-01", "TST-02"]),
  activity: new Set(["ACT-01", "ACT-02", "ACT-03"]),
  audit: new Set(["LOG-001"])
};
const seedRecordMatches = {
  students: (item) => String(item.email || "").endsWith("@example.com"),
  opportunityInterests: (item) => ["Amara Okafor", "Tobi Adeyemi"].includes(item.student),
  payments: (item) => /^s-10\d{2}$/.test(item.studentId || "") && item.amount === 5000,
  referrals: (item) => ["KEMI-LEARN", "TOBI-SKILL", "AMARA-UP", "FEMI-TECH"].includes(item.code)
    && String(item.email || "").endsWith("@example.com"),
  withdrawals: (item) => ["•••• 4812", "•••• 2901", "•••• 6673"].includes(item.account),
  sessions: (item) => ["Getting started with frontend projects", "AI automation: live Q&A", "Portfolio project review"].includes(item.title),
  reviews: (item) => ["Responsive portfolio project", "How do I structure reusable API routes?", "Automation workflow project"].includes(item.title),
  jobs: (item) => String(item.link || "").startsWith("https://example.com/")
    && ["Northstar Digital", "Open Canvas Studio", "Community listing"].includes(item.company),
  resources: (item) => String(item.link || "").startsWith("https://example.com/")
    && ["CV template for early-career developers", "Technical interview preparation guide", "Freelance application checklist"].includes(item.title),
  faqs: (item) => ["How do I get started?", "Do I need previous experience?", "Will I receive mentorship?", "Can Skill Up Hub help me secure remote jobs?"].includes(item.question),
  testimonials: (item) => ["Amara O.", "Kemi B."].includes(item.name),
  activity: (item) => ["Course published: UI/UX Design", "Withdrawal request submitted by Kemi Balogun", "New mentorship session scheduled"].includes(item.message),
  audit: (item) => item.action === "Sample workspace initialized" && item.by === "Site Admin"
};
let removedSeedRecords = false;
function removeSeedRecords(workspace) {
  let removed = false;
  Object.entries(seedRecordIds).forEach(([collection, ids]) => {
    workspace[collection] = (workspace[collection] || []).filter((item) => {
      if (!ids.has(item.id) || !seedRecordMatches[collection]?.(item)) return true;
      removed = true;
      return false;
    });
  });
  return removed;
}
function normalizeCourseData(courses) {
  let updated = false;
  courses.forEach((course) => {
    const normalized = window.skillUpCourseUtils.normalizeCourse(course);
    updated ||= normalized.modules !== String(course.modules || "")
      || JSON.stringify(normalized.moduleMaterials) !== JSON.stringify(course.moduleMaterials || [])
      || Object.prototype.hasOwnProperty.call(course, "moduleResources");
    delete course.moduleResources;
    Object.assign(course, normalized);
  });
  return updated;
}
let state;
try {
  const [remoteAdmin, learnerWorkspaces] = await Promise.all([
    supabaseClient.loadWorkspace("admin"),
    supabaseClient.loadLearnerWorkspaces()
  ]);
  state = await readData(remoteAdmin || initialState(), learnerWorkspaces);
  const hasCourseInstructorUpdate = state.courses.some((course) =>
    remoteAdmin?.courses?.some((saved) => saved.id === course.id && saved.instructor !== COURSE_INSTRUCTOR)
  );
  const syllabusDefaults = new Map((window.skillUpAICourses || []).map((course) => [course.id, course]));
  const moduleMigrations = new Map([
    ["c-voice", {
      previous: "Voice AI fundamentals\nConversation design\nAgent integrations\nTesting and deployment",
      current: "Module 1 – Introduction and Vapi Setup\nModule 2 – Configuring Your Voice Agent\nModule 3 – Prompt Engineering and Knowledge Base\nModule 4 – Voice Configuration and Automation\nModule 5 – Deployment and Going Live"
    }],
    ["ai-voice-agent-development", {
      previous: "Voice AI, speech recognition and synthesis\nCall flows, prompts and conversation design\nIntegrating tools, calendars and business data\nPrivacy, consent and human handoff\nBuild and test a voice-agent prototype",
      current: "Module 1 – Introduction and Vapi Setup\nModule 2 – Configuring Your Voice Agent\nModule 3 – Prompt Engineering and Knowledge Base\nModule 4 – Voice Configuration and Automation\nModule 5 – Deployment and Going Live"
    }],
    ["ai-digital-marketing", {
      previous: "AI marketing foundations and responsible use\nAudience research, personas and segmentation\nCampaign strategy and channel selection\nAI-assisted campaign content and creative\nAnalytics, optimization and capstone campaign",
      current: "Module 1: Claude AI Fundamentals, Workspace Setup and Marketing Skills\nModule 2: AI Content Creation, Web Scraping and Media Generation\nModule 3: Lead Generation, Customer Research and Marketing Dashboards\nModule 4: AI Marketing Automation and Social Media Management\nModule 5: AI SEO, Search Optimization and Final Marketing System"
    }],
    ["ai-social-media-management", {
      previous: "Social media strategy and platform formats\nAudience research and content pillars\nAI-assisted posts, captions and creative briefs\nScheduling, community management and moderation\nAnalytics, optimization and campaign portfolio",
      current: "Module 1: Introduction to AI Content Automation\nModule 2: Building Your Niche and Content Strategy\nModule 3: AI-Powered Content Research and Ideation\nModule 4: AI Scriptwriting, Recording and Video Editing\nModule 5: Content Publishing, Analytics and Multi-Platform Automation"
    }],
    ["ai-seo-specialist", {
      previous: "Search engines, intent and SEO foundations\nAI-assisted keyword and competitor research\nOn-page optimization and content briefs\nTechnical SEO, accessibility and site health\nAnalytics, reporting and optimization plan",
      current: "Module 1: Introduction to SEO in 2026\nModule 2: Keyword Research and Selection\nModule 3: Competitor Analysis and SEO Research\nModule 4: Website Page Creation and Content Optimization\nModule 5: Advanced SEO, AI Search Visibility and Link Building"
    }],
    ["ai-accounting-bookkeeping", {
      previous: "Bookkeeping foundations and AI capabilities\nTransaction records, categorization and reconciliation\nAI-assisted summaries and financial reports\nAccuracy checks, confidentiality and approval controls\nPrepare a verified bookkeeping workflow",
      current: "Module 1: Introduction to AI Accounting and Bookkeeping\nTransaction records, categorization and reconciliation\nAI-assisted summaries and financial reports\nAccuracy checks, confidentiality and approval controls\nPrepare a verified bookkeeping workflow"
    }]
  ]);
  const sharedThumbnail = "https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=800&q=80";
  const thumbnailDefaults = new Map([
    ...syllabusDefaults,
    ["c-ai", { thumbnail: "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=800&q=80" }]
  ]);
  let hasCourseDefaultsUpdate = false;
  state.courses.forEach((course) => {
    const defaults = syllabusDefaults.get(course.id);
    const thumbnailDefault = thumbnailDefaults.get(course.id)?.thumbnail;
    const moduleMigration = moduleMigrations.get(course.id);
    if (!defaults && !thumbnailDefault && !moduleMigration) return;
    let updated = false;
    if (moduleMigration && course.modules === moduleMigration.previous) {
      course.modules = moduleMigration.current;
      updated = true;
    }
    if (defaults) {
      ["introduction", "objectives", "modules"].forEach((fieldName) => {
        if (!String(course[fieldName] || "").trim() && defaults[fieldName]) {
          course[fieldName] = defaults[fieldName];
          updated = true;
        }
      });
    }
    if (defaults && !Object.prototype.hasOwnProperty.call(course, "featured")) {
      course.featured = Boolean(defaults.featured);
      updated = true;
    }
    if (thumbnailDefault && (!course.thumbnail || course.thumbnail === sharedThumbnail)) {
      course.thumbnail = thumbnailDefault;
      updated = true;
    }
    hasCourseDefaultsUpdate ||= updated;
  });
  const hasCourseDataUpdate = normalizeCourseData(state.courses);
  const hasNewCourses = state.courses.some((course) => !remoteAdmin?.courses?.some((saved) => saved.id === course.id));
  const hasCourseCatalogUpdate = !remoteAdmin?.catalogInitialized;
  if (!remoteAdmin || hasNewCourses || hasCourseDefaultsUpdate || hasCourseDataUpdate || hasCourseCatalogUpdate || hasCourseInstructorUpdate || removedSeedRecords) {
    await supabaseClient.saveWorkspace("admin", state);
  }
  const remotePublic = await supabaseClient.loadWorkspace("public");
  const hasPublicInstructorUpdate = remotePublic?.courses?.some((course) => course.instructor !== COURSE_INSTRUCTOR);
  if (!remoteAdmin || !remotePublic || !remotePublic.catalogInitialized || hasNewCourses || hasCourseDefaultsUpdate || hasCourseDataUpdate || hasCourseCatalogUpdate || hasCourseInstructorUpdate || hasPublicInstructorUpdate || removedSeedRecords) await supabaseClient.saveWorkspace("public", publicWorkspace(state));
  removedSeedRecords = false;
} catch (error) {
  mainContent.innerHTML = `<section class="panel"><div class="panel-body"><h2>Could not load account data</h2><p>${escapeHTML(error.message || "Check your connection and try again.")}</p></div></section>`;
  return;
}
let activeView = "dashboard";
let chartRange = "week";
let activeFilters = { search: "", status: "All" };
let modalPreviousFocus = null;
let dropboxSyncStatus = null;
let dropboxLessons = [];
let dropboxStatusError = "";
let dropboxContentLoading = false;
let dropboxContentLoaded = false;
let dropboxContentPromise = null;
let dropboxConnectInProgress = false;
let dropboxSyncInProgress = false;
let privacyRequests = [];
let privacyRequestsError = "";
let privacyRequestsRealtimeError = "";
let privacyRequestsLoading = true;
let privacyRequestsChannel = null;
const adminPrivacyPreferences = {
  product_email: false,
  marketing_email: false,
  sms_notifications: false,
  whatsapp_notifications: false,
  analytics_cookies: false,
  third_party_sharing: false
};
let adminPrivacyPreferencesLoading = true;
let adminPrivacyPreferencesError = "";
let adminSecuritySession = null;
let adminSecurityFactors = [];
let adminSecurityFactorsLoaded = false;
let adminSecurityLoading = true;
let adminSecurityError = "";
let adminSecurityMfaMessage = "";
let adminPendingMfaFactor = null;
let adminSecurityChannel = null;
let adminSecurityPromise = null;
let referralAdminSummary = null;
let referralAdminLoading = false;
let referralAdminError = "";
let referralAdminChannel = null;
let referralAdminPromise = null;

let persistedState = JSON.parse(JSON.stringify(state));
let persistRevision = 0;
function publicWorkspace(workspace) {
  return {
    catalogInitialized: true,
    courses: workspace.courses.filter((item) =>
      item.dropboxManaged === true && item.status === "Published"
    ),
    jobs: workspace.jobs.filter((item) => item.status === "Published"),
    resources: workspace.resources.filter((item) => item.status === "Published"),
    announcements: workspace.announcements.filter((item) => item.status === "Published"),
    faqs: workspace.faqs.filter((item) => item.status === "Published"),
    testimonials: workspace.testimonials.filter((item) => item.status === "Published"),
    mentorshipProgram: workspace.mentorshipProgram?.status === "Published" ? workspace.mentorshipProgram : null,
    siteContent: workspace.siteContent
  };
}
function persist(message) {
  const revision = ++persistRevision;
  const snapshot = JSON.parse(JSON.stringify(state));
  return supabaseClient.saveWorkspace("admin", snapshot)
    .then(() => supabaseClient.saveWorkspace("public", publicWorkspace(snapshot)))
    .then(() => {
      if (revision !== persistRevision) return false;
      persistedState = snapshot;
      if (message) notify(`${message} Synced with your account.`);
      return true;
    })
    .catch((error) => {
      if (revision !== persistRevision) return false;
      state = persistedState;
      render();
      notify(`Could not save this change to your account: ${error.message}`, "error");
      return false;
    });
}
function commit(mutator, message) {
  mutator();
  persist(message);
  render();
  return true;
}

async function refreshDashboard() {
  const refreshButton = mainContent.querySelector('[data-action="refresh-dashboard"]');
  if (refreshButton) refreshButton.disabled = true;
  try {
    const [remoteAdmin, learnerWorkspaces] = await Promise.all([
      supabaseClient.loadWorkspace("admin"),
      supabaseClient.loadLearnerWorkspaces()
    ]);
    const refreshedState = await readData(remoteAdmin || initialState(), learnerWorkspaces);
    const hasCourseDataUpdate = normalizeCourseData(refreshedState.courses);
    const hasCourseInstructorUpdate = refreshedState.courses.some((course) =>
      remoteAdmin?.courses?.some((saved) => saved.id === course.id && saved.instructor !== COURSE_INSTRUCTOR)
    );
    const hasNewCourses = refreshedState.courses.some((course) => !remoteAdmin?.courses?.some((saved) => saved.id === course.id));
    const hasCourseCatalogUpdate = !remoteAdmin?.catalogInitialized;
    if (!remoteAdmin || hasNewCourses || hasCourseDataUpdate || hasCourseCatalogUpdate || hasCourseInstructorUpdate || removedSeedRecords) {
      await supabaseClient.saveWorkspace("admin", refreshedState);
    }
    const remotePublic = await supabaseClient.loadWorkspace("public");
    const hasPublicInstructorUpdate = remotePublic?.courses?.some((course) => course.instructor !== COURSE_INSTRUCTOR);
    if (!remotePublic || !remotePublic.catalogInitialized || hasNewCourses || hasCourseDataUpdate || hasCourseCatalogUpdate || hasCourseInstructorUpdate || hasPublicInstructorUpdate || removedSeedRecords) {
      await supabaseClient.saveWorkspace("public", publicWorkspace(refreshedState));
    }
    removedSeedRecords = false;
    state = refreshedState;
    persistedState = JSON.parse(JSON.stringify(refreshedState));
    render();
    notify("Dashboard data refreshed.");
  } catch (error) {
    if (refreshButton?.isConnected) refreshButton.disabled = false;
    notify(`Could not refresh dashboard data: ${error.message}`, "error");
  }
}

async function updateLearnerSession(session, remove = false) {
  const workspace = await supabaseClient.loadWorkspace(`learner:${session.userId}`);
  if (!workspace) throw new Error("The learner workspace for this session no longer exists.");
  const sessions = workspace.sessions || [];
  const sessionIndex = sessions.findIndex((item) => item.id === session.sourceSessionId);
  if (sessionIndex < 0) throw new Error("The learner session could not be found.");
  if (remove) sessions.splice(sessionIndex, 1);
  else sessions[sessionIndex].status = "Completed";
  workspace.sessions = sessions;
  await supabaseClient.saveWorkspace(`learner:${session.userId}`, workspace);
}
async function updateLearnerEnrollment(userId, courseId, status, payment) {
  if (!userId) return;
  const workspace = await supabaseClient.loadWorkspace(`learner:${userId}`);
  if (!workspace) throw new Error("The learner's account workspace could not be found.");
  workspace.enrollmentRequests = (workspace.enrollmentRequests || []).map((request) =>
    request.course_id === courseId ? { ...request, status } : request);
  if (payment) {
    const purchases = workspace.purchases || [];
    const purchase = {
      courseId,
      purchasedAt: payment.date,
      amount: Number(payment.amount) || 0,
      status: payment.status,
      receipt: payment.id
    };
    const index = purchases.findIndex((item) => item.courseId === courseId);
    if (index < 0) purchases.push(purchase);
    else purchases[index] = { ...purchases[index], ...purchase };
    workspace.purchases = purchases;
  }
  await supabaseClient.saveWorkspace(`learner:${userId}`, workspace);
}

async function remapLearnerCourseProgress(courseId, indexMap, moduleCount) {
  const workspaces = await supabaseClient.loadLearnerWorkspaces();
  const updates = workspaces.flatMap((workspace) => {
    const progress = workspace.data?.progress?.[courseId];
    if (!progress) return [];
    const completedLessons = [...new Set((Array.isArray(progress.completedLessons) ? progress.completedLessons : [])
      .filter((index) => Number.isInteger(index))
      .map((index) => indexMap.get(index))
      .filter((index) => Number.isInteger(index)))].sort((a, b) => a - b);
    const oldLastLesson = Number.isInteger(progress.lastLesson) ? progress.lastLesson : 0;
    let lastLesson = indexMap.get(oldLastLesson);
    if (!Number.isInteger(lastLesson)) {
      const next = [...indexMap.entries()]
        .filter(([oldIndex]) => oldIndex > oldLastLesson)
        .sort(([left], [right]) => left - right)[0];
      const previous = [...indexMap.entries()]
        .filter(([oldIndex]) => oldIndex < oldLastLesson)
        .sort(([left], [right]) => right - left)[0];
      lastLesson = next?.[1] ?? previous?.[1] ?? 0;
    }
    progress.completedLessons = completedLessons;
    progress.lastLesson = moduleCount ? Math.min(lastLesson, moduleCount - 1) : 0;
    progress.completed = moduleCount > 0 && completedLessons.length === moduleCount;
    if (progress.completed) {
      progress.certificateId ||= `SKILLUP-${new Date().getFullYear()}-${courseId.replace("c-", "").toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    } else {
      delete progress.certificateId;
    }
    return [{ workspace, data: workspace.data }];
  });
  const results = await Promise.allSettled(updates.map(({ workspace, data }) =>
    supabaseClient.saveWorkspace(workspace.workspace_key, data)
  ));
  const failures = results.filter((result) => result.status === "rejected");
  if (failures.length) {
    throw new Error(`Could not update progress for ${failures.length} learner workspace${failures.length === 1 ? "" : "s"}.`);
  }
}

async function removeUnreferencedCourseMedia(paths) {
  if (!paths.length) return { deletedPaths: 0 };
  const [adminWorkspace, publicWorkspaceData] = await Promise.all([
    supabaseClient.loadWorkspace("admin"),
    supabaseClient.loadWorkspace("public")
  ]);
  const referencedMaterials = [...(adminWorkspace?.courses || []), ...(publicWorkspaceData?.courses || [])]
    .flatMap((course) => (Array.isArray(course.moduleMaterials) ? course.moduleMaterials : []))
    .filter(Boolean);
  const referencedPaths = new Set(referencedMaterials.map((material) => material.path).filter(Boolean));
  const unreferencedPaths = paths.filter((path) => !referencedPaths.has(path));
  await supabaseClient.removeCourseMaterials(unreferencedPaths);
  if (unreferencedPaths.length !== paths.length) {
    notify("Some uploaded files were kept because a saved course workspace still references them. Refresh the course and try again.", "error");
  }
  return { deletedPaths: unreferencedPaths.length };
}

function notify(message, type = "success") {
  const toast = document.createElement("div");
  toast.className = `toast${type === "error" ? " error" : ""}`;
  toast.textContent = message;
  document.querySelector("#toast-region").append(toast);
  window.setTimeout(() => toast.remove(), 4200);
}

function money(value) {
  return formatMoney(value, "NGN");
}

function formatMoney(value, currency) {
  const amount = Number(value) || 0;
  return new Intl.NumberFormat(currency === "USD" ? "en-US" : "en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2
  }).format(amount);
}

function paymentTotalsLabel(payments) {
  const totals = new Map();
  for (const payment of payments) {
    const currency = payment.currency === "USD" ? "USD" : "NGN";
    totals.set(currency, (totals.get(currency) || 0) + (Number(payment.amount) || 0));
  }
  if (!totals.size) return formatMoney(0, "USD");
  return [...totals].map(([currency, total]) => formatMoney(total, currency)).join(" · ");
}

function compact(value) {
  return new Intl.NumberFormat("en-NG", { notation: "compact", maximumFractionDigits: 1 }).format(Number(value) || 0);
}

function dateLabel(value) {
  if (!value) return "—";
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? escapeHTML(value) : new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric" }).format(parsed);
}

function relativeDate(value) {
  if (!value) return "";
  const days = Math.round((new Date(`${value}T00:00:00`) - new Date(`${day(0)}T00:00:00`)) / 86400000);
  if (days === 0) return "Today";
  if (days === -1) return "Yesterday";
  return days < 0 ? `${Math.abs(days)} days ago` : `In ${days} days`;
}

function statusBadge(status) {
  const className = String(status).toLowerCase().replace(/[^a-z]+/g, "-");
  return `<span class="status-badge status-${escapeHTML(className)}">${escapeHTML(status)}</span>`;
}

function initials(name) {
  return String(name || "").split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase();
}

function avatar(name, variant = "") {
  return `<span class="avatar ${variant}">${escapeHTML(initials(name))}</span>`;
}

function courseById(id) { return state.courses.find((item) => item.id === id); }
function studentById(id) { return state.students.find((item) => item.id === id); }
function courseName(id) { return id === "ALL_COURSES" ? "All courses (bundle)" : courseById(id)?.title || "Course unavailable"; }
function studentName(id) { return studentById(id)?.name || "Student unavailable"; }

function heading(title, description, actions = "") {
  return `<div class="page-heading"><div><p class="heading-eyebrow">SKILL UP HUB ADMIN WORKSPACE</p><h1>${escapeHTML(title)}</h1>${description ? `<p>${description}</p>` : ""}</div><div class="page-actions">${actions}</div></div>`;
}

function tableShell(toolbar, columns, rows, emptyMessage = "Nothing to show yet.") {
  return `<div class="panel data-panel"><div class="table-toolbar">${toolbar}</div><div class="table-wrap"><table class="data-table"><thead><tr>${columns.map((column) => `<th>${column}</th>`).join("")}</tr></thead><tbody>${rows || `<tr><td class="table-empty" colspan="${columns.length}">${emptyMessage}</td></tr>`}</tbody></table></div></div>`;
}

function chartValues() {
  const count = chartRange === "day" ? 1 : chartRange === "week" ? 7 : 12;
  const monthDates = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth() - (11 - index), 1);
    return date;
  });
  const labels = chartRange === "day"
    ? ["Today"]
    : chartRange === "week"
      ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
      : monthDates.map((date) => new Intl.DateTimeFormat("en-NG", { month: "short" }).format(date));
  const values = Array.from({ length: count }, (_, index) => {
    if (chartRange === "month") {
      const month = monthDates[index];
      return state.payments.filter((payment) => {
        const paymentDate = new Date(`${payment.date}T00:00:00`);
        return payment.status === "Successful" && payment.currency === "USD" &&
          paymentDate.getFullYear() === month.getFullYear() && paymentDate.getMonth() === month.getMonth();
      }).reduce((sum, payment) => sum + payment.amount, 0);
    }
    const date = new Date(today);
    date.setDate(date.getDate() + (chartRange === "day" ? 0 : index - 6));
    if (chartRange === "day") {
      return state.payments.filter((payment) => payment.status === "Successful" &&
        payment.currency === "USD" && payment.date === day(0)).reduce((sum, payment) => sum + payment.amount, 0);
    }
    return state.payments.filter((payment) => payment.status === "Successful" &&
      payment.currency === "USD" && payment.date === date.toISOString().slice(0, 10)).reduce((sum, payment) => sum + payment.amount, 0);
  });
  return { labels, values };
}

function chartMarkup() {
  const { labels, values } = chartValues();
  const maximum = Math.max(10000, ...values);
  const width = 620, height = 190, pad = { left: 36, right: 12, top: 12, bottom: 24 };
  const plotWidth = width - pad.left - pad.right, plotHeight = height - pad.top - pad.bottom;
  const points = values.map((value, index) => ({
    x: pad.left + (values.length < 2 ? plotWidth / 2 : (index * plotWidth) / (values.length - 1)),
    y: pad.top + plotHeight - (value / maximum) * plotHeight
  }));
  const line = points.map((point, index) => `${index ? "L" : "M"}${point.x},${point.y}`).join(" ");
  const area = `${line} L${points.at(-1).x},${pad.top + plotHeight} L${points[0].x},${pad.top + plotHeight} Z`;
  const grid = [0, 1, 2, 3].map((index) => {
    const y = pad.top + index * (plotHeight / 3);
    return `<line class="chart-gridline" x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}"></line><text class="chart-label" x="0" y="${y + 3}">${compact(Math.round(maximum * (1 - index / 3)))}</text>`;
  }).join("");
  const labelMarkup = labels.map((label, index) => `<text class="chart-label" text-anchor="middle" x="${points[index].x}" y="${height - 3}">${escapeHTML(label)}</text>`).join("");
  const circles = points.map((point) => `<circle class="chart-point" cx="${point.x}" cy="${point.y}" r="3.2"></circle>`).join("");
  return `<svg class="revenue-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="USD payment trend for the selected period"><defs><linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#00a88f" stop-opacity=".2"></stop><stop offset="100%" stop-color="#00a88f" stop-opacity="0"></stop></linearGradient></defs>${grid}<path class="chart-area" d="${area}"></path><path class="chart-path" d="${line}"></path>${circles}${labelMarkup}</svg>`;
}

function renderDashboard() {
  const enrolledStudents = state.students.filter((item) => item.courses.length > 0).length;
  const registeredLearners = state.students.filter((item) => item.source === "supabase");
  const averageProgress = registeredLearners.length
    ? Math.round(registeredLearners.reduce((sum, item) => sum + item.progress, 0) / registeredLearners.length)
    : 0;
  const successfulPaymentsList = state.payments.filter((item) => item.status === "Successful");
  const referralPartners = referralAdminSummary?.partners || [];
  const commission = referralPartners.reduce((sum, item) => sum + (Number(item.commission) || 0), 0);
  const referralPartnerCount = referralAdminSummary ? referralPartners.length : "—";
  const successfulPayments = state.payments.filter((item) => item.status === "Successful").length;
  const statData = [
    ["Registered learners", state.students.length, "♙", "Learner accounts and workspace records", ""],
    ["Enrolled learners", enrolledStudents, "↗", "At least one approved enrollment", "coral"],
    ["Referral partners", referralPartnerCount, "◎", referralAdminSummary ? "Live registered partner accounts" : referralAdminError || "Loading live referral data", "violet"],
    ["Available courses", state.courses.filter((item) => item.status === "Published").length, "▤", `${state.courses.length} total in course library`, "amber"],
    ["Approved enrollments", successfulPayments, "⌑", "Recorded enrollment activity", ""],
    ["Enrolled course value", paymentTotalsLabel(successfulPaymentsList), "↗", "Successful payments grouped by currency", "coral"],
    ["Referral commissions", referralAdminSummary ? money(commission) : "—", "✳", referralAdminSummary ? "From verified course payments" : "Live commission data", "violet"],
    ["Payout processing", "Manual", "◷", "Review bank-transfer requests in Referrals", "amber"]
  ];
  const stats = statData.map(([label, value, icon, foot, color]) => `<article class="stat-card"><div class="stat-top"><span class="stat-label">${label}</span><span class="stat-icon ${color}">${icon}</span></div><strong class="stat-value">${value}</strong><div class="stat-foot"><span>${foot}</span></div></article>`).join("");
  const transactions = [...state.payments].sort((a, b) => String(b.date || "").localeCompare(String(a.date || ""))).slice(0, 5).map((payment, index) => `<div class="activity-item">${avatar(studentName(payment.studentId), ["", "avatar-rose", "avatar-blue", "avatar-violet", "avatar-amber"][index])}<div class="activity-copy"><strong>${escapeHTML(studentName(payment.studentId))} · ${escapeHTML(courseName(payment.courseId))}</strong><small>${escapeHTML(payment.id)} · ${relativeDate(payment.date)}</small></div><span class="activity-amount">${payment.status === "Successful" ? formatMoney(payment.amount, payment.currency === "USD" ? "USD" : "NGN") : statusBadge(payment.status)}</span></div>`).join("");
  const registrations = [...state.students].sort((a, b) => b.joined.localeCompare(a.joined)).slice(0, 5).map((student, index) => `<div class="activity-item">${avatar(student.name, ["avatar-blue", "avatar-rose", "avatar-violet", "avatar-amber", ""][index])}<div class="activity-copy"><strong>${escapeHTML(student.name)}</strong><small>${escapeHTML(student.email)}</small></div><span class="muted">${relativeDate(student.joined)}</span></div>`).join("");
  const learnerProgress = registeredLearners.flatMap((student) => student.courses.map((courseId) => ({
    student,
    course: courseById(courseId),
    progress: student.courseProgress?.[courseId] || { percentage: 0, updatedAt: "" }
  }))).filter((entry) => entry.course)
    .sort((a, b) => String(b.progress.updatedAt).localeCompare(String(a.progress.updatedAt)))
    .slice(0, 6)
    .map(({ student, course, progress }) => `<div class="learner-progress-row"><div class="learner-progress-copy"><strong>${escapeHTML(student.name)}</strong><small>${escapeHTML(course.title)}</small></div><div class="learner-progress-meter" role="progressbar" aria-label="${escapeHTML(student.name)} progress in ${escapeHTML(course.title)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress.percentage}"><span style="width:${progress.percentage}%"></span></div><strong class="learner-progress-percent">${progress.percentage}%</strong></div>`).join("");
  const rangeLabel = { day: "Today", week: "This week", month: "This month" }[chartRange];
  return `${heading("Dashboard overview", `Welcome back, ${escapeHTML(adminDisplayName)}. Here's what's happening across your learning platform today.`, `<button class="button button-soft" data-action="refresh-dashboard"><span class="button-icon">↻</span> Refresh data</button><button class="button button-soft" data-action="export-report"><span class="button-icon">↓</span> Export report</button>`)}
    <section class="stats-grid" aria-label="Platform totals">${stats}</section>
    <div class="dashboard-grid">
      <section class="panel"><div class="panel-header"><div><h2>USD payment value</h2><p>${rangeLabel} verified Paystack payments</p></div><div class="chart-controls" role="group" aria-label="Chart time range">${["day", "week", "month"].map((range) => `<button class="chart-range${chartRange === range ? " active" : ""}" data-range="${range}">${{ day: "Daily", week: "Weekly", month: "Monthly" }[range]}</button>`).join("")}</div></div><div class="panel-body"><div class="chart-legend"><span><i class="legend-dot"></i>Verified Paystack payments</span><span class="muted">USD</span></div><div class="chart-wrap">${chartMarkup()}</div></div></section>
      <section class="panel"><div class="panel-header"><div><h2>Performance snapshot</h2><p>${rangeLabel} platform health</p></div></div><div class="panel-body"><div class="insights-list">
        <div class="insight-row"><span>Historical successful payments</span><strong>${successfulPayments}</strong></div><div class="insight-row"><span>Legacy requests on file</span><strong>${state.enrollmentRequests.filter((item) => item.status === "Pending").length}</strong></div><div class="insight-row"><span>Legacy rejected requests</span><strong>${state.enrollmentRequests.filter((item) => item.status === "Rejected").length}</strong></div><div class="insight-row"><span>Average learner progress</span><strong>${averageProgress}%</strong></div></div><div class="insight-note"><b>↗</b><span>Published courses are free and provide immediate access. Older enrollment requests are retained for history only.</span></div></div></section>
    </div>
    <div class="two-panels">
      <section class="panel"><div class="panel-header"><div><h2>Recent enrollments</h2><p>Latest approved course access records</p></div><button class="view-all" data-view="finance">View all →</button></div><div class="panel-body"><div class="activity-list">${transactions || `<div class="empty-state">No enrollments recorded yet.</div>`}</div></div></section>
      <section class="panel"><div class="panel-header"><div><h2>New student registrations</h2><p>Latest learner accounts</p></div><button class="view-all" data-view="students">View all →</button></div><div class="panel-body"><div class="activity-list">${registrations || `<div class="empty-state">No students registered yet.</div>`}</div></div></section>
    </div>
    <section class="panel"><div class="panel-header"><div><h2>Learner course progress</h2><p>Progress from registered learners' course workspaces</p></div><button class="view-all" data-view="students">View students →</button></div><div class="panel-body"><div class="learner-progress-list">${learnerProgress || `<div class="empty-state">Course progress will appear here when learners enroll and complete lessons.</div>`}</div></div></section>`;
}

function renderCourses() {
  if (!dropboxContentLoaded && !dropboxContentPromise) void ensureDropboxContent();
  const search = activeFilters.search.toLowerCase();
  const filtered = state.courses.filter((course) =>
    course.dropboxManaged === true &&
    (`${course.title} ${course.category} ${course.instructor}`)
      .toLowerCase().includes(search) &&
    (activeFilters.status === "All" || course.status === activeFilters.status)
  );
  const cards = filtered.map((course) => `<article class="course-admin-card"><div class="course-banner">${course.banner || course.thumbnail ? `<img src="${escapeHTML(course.banner || course.thumbnail)}" alt="" loading="lazy">` : ""}${statusBadge(course.status)}</div><div class="course-card-body"><div class="course-card-meta"><span>Dropbox</span><strong>Free</strong></div><h3>${escapeHTML(course.title)}</h3><p>${escapeHTML(course.description)}</p><div class="course-card-stats"><span>Enrolled <strong>${course.enrolled}</strong></span><span>Avg. progress <strong>${course.completion}%</strong></span></div><div class="course-card-meta"><span>Instructor</span><strong>${escapeHTML(course.instructor)}</strong></div><div class="course-card-actions"><button class="text-button" data-action="course-details" data-id="${course.id}">Details</button></div></div></article>`).join("");
  const toolbar = `<div class="toolbar-left"><div class="search-field"><input type="search" data-filter="search" placeholder="Search Dropbox courses…" value="${escapeHTML(activeFilters.search)}" aria-label="Search Dropbox courses"></div><select class="field-control" data-filter="status" aria-label="Filter course status"><option>All</option>${["Published", "Draft", "Archived"].map((item) => `<option${activeFilters.status === item ? " selected" : ""}>${item}</option>`).join("")}</select></div><div class="toolbar-right"><span class="muted">${filtered.length} Dropbox courses shown</span></div>`;
  const dropboxPanel = renderDropboxManagement();
  return `${heading("Dropbox courses", "Courses in this catalog are managed from your Dropbox folders.", `<button class="button button-soft" data-action="connect-dropbox"${dropboxConnectInProgress ? " disabled" : ""}>${dropboxConnectInProgress ? "Connecting…" : "Connect Dropbox"}</button><button class="button button-primary" data-action="sync-dropbox"${dropboxSyncInProgress ? " disabled" : ""}>${dropboxSyncInProgress ? "Synchronizing…" : "Sync Dropbox"}</button>`)}
    ${dropboxPanel}
    <div class="panel data-panel"><div class="table-toolbar">${toolbar}</div></div>
    <div class="course-list">${cards || `<div class="panel empty-state"><strong>No Dropbox courses synced</strong>Add course folders under your Dropbox content root, then select Sync Dropbox.</div>`}</div>`;
}

async function ensureDropboxContent(force = false) {
  if (dropboxContentPromise) return dropboxContentPromise;
  if (dropboxContentLoaded && !force) return;
  dropboxContentLoading = true;
  dropboxStatusError = "";
  dropboxContentPromise = (async () => {
    try {
      const [status, content] = await Promise.all([
        supabaseClient.loadDropboxSyncStatus(),
        supabaseClient.loadDropboxAdminContent()
      ]);
      dropboxSyncStatus = status;
      dropboxLessons = content.lessons;
      dropboxContentLoaded = true;
    } catch (error) {
      dropboxStatusError = error.message || "Dropbox information could not be loaded.";
      dropboxContentLoaded = true;
    } finally {
      dropboxContentLoading = false;
      dropboxContentPromise = null;
      if (activeView === "courses") render();
    }
  })();
  return dropboxContentPromise;
}

function renderDropboxManagement() {
  const statusText = dropboxContentLoading
    ? "Loading Dropbox status…"
    : dropboxStatusError
      ? `Dropbox information unavailable: ${escapeHTML(dropboxStatusError)}`
      : dropboxSyncStatus?.connected
        ? `Connected${dropboxSyncStatus.lastSuccessfulSyncAt ? ` · Last sync ${dateLabel(dropboxSyncStatus.lastSuccessfulSyncAt.slice(0, 10))}` : " · Not synchronized yet"}`
        : "Not connected";
  const rows = dropboxLessons.map((lesson) => {
    const course = state.courses.find((item) => item.id === lesson.course_id);
    const unavailable = !lesson.is_available;
    return `<tr><td><strong>${escapeHTML(lesson.lesson_title)}</strong><small class="muted"><br>${escapeHTML(lesson.dropbox_file_name)}</small></td><td>${escapeHTML(course?.title || lesson.course_id)}</td><td>${unavailable ? "Missing from Dropbox" : lesson.is_published ? "Published" : "Draft"}</td><td>${unavailable ? "Unavailable" : `<div class="table-actions"><button class="text-button" data-action="preview-dropbox-lesson" data-id="${escapeHTML(lesson.id)}">Preview</button><button class="text-button" data-action="edit-dropbox-title" data-id="${escapeHTML(lesson.id)}">Edit title</button></div>`}</td></tr>`;
  }).join("");
  return `<section class="panel data-panel" style="margin-bottom:14px"><div class="panel-header"><div><h2>Dropbox videos</h2><p>${statusText}. ${dropboxSyncStatus?.totalLessonsDetected || 0} files detected; ${dropboxLessons.filter((lesson) => lesson.is_available && lesson.is_published).length} available lessons published.</p></div><button class="button button-soft button-small" data-action="refresh-dropbox">Refresh</button></div>${dropboxSyncStatus?.errors?.length || dropboxSyncStatus?.unmatchedFolders?.length || dropboxSyncStatus?.missingCourseFolders?.length ? `<div class="inline-note"><span>ⓘ</span><div>${[...(dropboxSyncStatus.errors || []), ...(dropboxSyncStatus.unmatchedFolders || []).map((name) => `Unmatched folder: ${name}`), ...(dropboxSyncStatus.missingCourseFolders || []).map((name) => `Missing folder: ${name}`)].slice(0, 6).map(escapeHTML).join("<br>")}</div></div>` : ""}<div class="table-wrap"><table class="data-table"><thead><tr><th>Lesson</th><th>Course</th><th>Status</th><th>Actions</th></tr></thead><tbody>${rows || `<tr><td class="table-empty" colspan="4">${dropboxContentLoading ? "Loading lessons…" : "No Dropbox lessons found. Connect Dropbox and synchronize the course folders."}</td></tr>`}</tbody></table></div></section>`;
}

function renderStudents() {
  const search = activeFilters.search.toLowerCase();
  const filtered = state.students.filter((student) => (`${student.name} ${student.email} ${student.id}`).toLowerCase().includes(search)
    && (activeFilters.status === "All" || student.status === activeFilters.status));
  const rows = filtered.map((student) => `<tr><td><div class="cell-primary">${avatar(student.name)}<span><strong>${escapeHTML(student.name)}</strong><small>${student.source === "supabase" ? "Registered account" : "Sample record"}</small></span></div></td><td>${escapeHTML(student.email)}</td><td>${dateLabel(student.joined)}</td><td>${student.courses.length}</td><td><strong>${student.progress}%</strong></td><td>${statusBadge(student.status)}</td><td><div class="table-actions"><button class="text-button" data-action="student-details" data-id="${escapeHTML(student.id)}">Profile</button>${student.source === "supabase" ? `<button class="text-button danger" data-action="delete-learner" data-id="${escapeHTML(student.id)}">Delete account</button>` : ""}</div></td></tr>`).join("");
  const toolbar = `<div class="toolbar-left"><div class="search-field"><input type="search" data-filter="search" placeholder="Search students…" value="${escapeHTML(activeFilters.search)}" aria-label="Search students"></div><select class="field-control" data-filter="status" aria-label="Filter student status"><option>All</option><option${activeFilters.status === "Registered" ? " selected" : ""}>Registered</option></select></div><div class="toolbar-right"><button class="button button-soft button-small" data-action="export-students">↓ Export CSV</button></div>`;
  return `${heading("Student management", "Review registered accounts, enrollment records and saved progress.", `<span class="button button-soft">${state.students.length} records</span>`)}
    <div class="summary-cards"><div class="summary-card"><span>Learner profiles</span><strong>${state.students.length}</strong><small>Accounts and learner records</small></div><div class="summary-card"><span>Enrolled learners</span><strong>${state.students.filter((student) => student.courses.length > 0).length}</strong><small>At least one approved enrollment</small></div><div class="summary-card"><span>Average learning progress</span><strong>${state.students.length ? Math.round(state.students.reduce((sum, student) => sum + student.progress, 0) / state.students.length) : 0}%</strong><small>Calculated from learner records</small></div></div>
    ${tableShell(toolbar, ["Student", "Email", "Joined", "Courses", "Progress", "Status", "Actions"], rows, "No students match these filters.")}`;
}

function renderFinance() {
  const successful = state.payments.filter((payment) => payment.status === "Successful");
  const pendingRequests = state.enrollmentRequests.filter((request) => request.status === "Pending").length;
  const totals = [
    ["Historical paid value", paymentTotalsLabel(successful), `${successful.length} successful payments · grouped by currency`],
    ["Online course checkout", "Active · NGN", "Single course ₦5,000 · all courses ₦25,000"],
    ["Legacy enrollment requests", pendingRequests, "Records retained for history"]
  ];
  const search = activeFilters.search.toLowerCase();
  const filtered = state.payments.filter((payment) => (`${payment.id} ${studentName(payment.studentId)} ${courseName(payment.courseId)} ${payment.method}`).toLowerCase().includes(search)
    && (activeFilters.status === "All" || payment.status === activeFilters.status));
  const rows = filtered.map((payment) => `<tr><td><strong>${escapeHTML(payment.id)}</strong></td><td>${escapeHTML(studentName(payment.studentId))}<small class="muted"><br>${escapeHTML(studentById(payment.studentId)?.email || "")}</small></td><td>${escapeHTML(courseName(payment.courseId))}</td><td><strong>${formatMoney(payment.amount, payment.currency === "USD" ? "USD" : "NGN")}</strong></td><td>${escapeHTML(payment.method)}</td><td>${dateLabel(payment.date)}</td><td>${statusBadge(payment.status)}</td><td>${payment.method === "Paystack" ? "Verified payment" : "Historical record"}</td></tr>`).join("");
  const requestRows = state.enrollmentRequests.map((request) => `<tr><td><strong>${escapeHTML(request.student)}</strong><small class="muted"><br>${escapeHTML(request.email)}</small></td><td>${escapeHTML(request.course)}</td><td>${dateLabel(request.requested_at?.slice(0, 10))}</td><td>${statusBadge(request.status)}</td><td>Legacy record</td></tr>`).join("");
  const toolbar = `<div class="toolbar-left"><div class="search-field"><input type="search" data-filter="search" placeholder="Search transactions…" value="${escapeHTML(activeFilters.search)}" aria-label="Search transactions"></div><select class="field-control" data-filter="status" aria-label="Filter payment status"><option>All</option>${["Successful", "Pending", "Failed", "Refunded"].map((item) => `<option${activeFilters.status === item ? " selected" : ""}>${item}</option>`).join("")}</select></div><div class="toolbar-right"><button class="button button-soft button-small" data-action="export-payments">↓ Financial CSV</button></div>`;
  return `${heading("Payments & finance", "Review verified payments and historical records in their original currencies.")}
    <div class="inline-note"><span>ⓘ</span><div><strong>New course checkout is in NGN.</strong> Older payment records remain displayed in their original currency; referral balances remain in NGN.</div></div>
    <div class="summary-cards">${totals.map(([label, value, foot]) => `<div class="summary-card"><span>${label}</span><strong>${value}</strong><small>${foot}</small></div>`).join("")}</div>
    ${tableShell(toolbar, ["Enrollment record", "Student", "Course", "Recorded value", "Record type", "Date", "Status", "Action"], rows, "No enrollment records match these filters.")}
    <section class="panel data-panel"><div class="panel-header"><div><h2>Legacy enrollment requests</h2><p>${pendingRequests} records on file</p></div></div><div class="inline-note"><span>ⓘ</span><div>These requests were submitted before published courses became free. This history is read-only and no longer grants access.</div></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Learner</th><th>Course</th><th>Requested</th><th>Status</th><th>Record</th></tr></thead><tbody>${requestRows || `<tr><td class="table-empty" colspan="5">No enrollment requests.</td></tr>`}</tbody></table></div></section>`;
}

function renderReferrals() {
  if (!referralAdminSummary && !referralAdminLoading) void ensureReferralAdminSummary();
  if (referralAdminLoading) return `${heading("Referral management", "Review referral registrations and payment-verified commissions.")}<section class="panel"><div class="panel-body">Loading referral records…</div></section>`;
  if (referralAdminError) return `${heading("Referral management", "Review referral registrations and payment-verified commissions.")}<section class="panel"><div class="panel-body"><p>Referral records could not be loaded: ${escapeHTML(referralAdminError)}</p><button class="button button-soft" data-action="refresh-referrals">Try again</button></div></section>`;
  const partners = referralAdminSummary?.partners || [];
  const rows = partners.map((referral) => `<tr><td><div class="cell-primary">${avatar(referral.name)}<span><strong>${escapeHTML(referral.name || "Learner")}</strong><small>${escapeHTML(referral.email)}</small></span></div></td><td><strong>${escapeHTML(referral.code)}</strong></td><td>${Number(referral.referrals) || 0}</td><td>${Number(referral.conversions) || 0}</td><td><strong>${money(referral.commission)}</strong></td><td>${statusBadge(referral.status)}</td></tr>`).join("");
  const totalRegistrations = partners.reduce((sum, referral) => sum + (Number(referral.referrals) || 0), 0);
  const totalConversions = partners.reduce((sum, referral) => sum + (Number(referral.conversions) || 0), 0);
  const totalCommission = partners.reduce((sum, referral) => sum + (Number(referral.commission) || 0), 0);
  return `${heading("Referral management", "Review referral commissions and payout requests. New USD purchases are converted to NGN before commission is calculated.", `<button class="button button-primary" data-action="set-referral-rate">Set commission rate</button>`)}
    <div class="summary-cards"><div class="summary-card"><span>Referral partners</span><strong>${partners.length}</strong><small>Registered learner accounts</small></div><div class="summary-card"><span>Attributed registrations</span><strong>${totalRegistrations}</strong><small>Linked to referral codes</small></div><div class="summary-card"><span>Historical purchases</span><strong>${totalConversions}</strong><small>Course and bundle payments confirmed before checkout was paused</small></div><div class="summary-card"><span>Existing commissions</span><strong>${money(totalCommission)}</strong><small>Existing balances retained for payout</small></div></div>
    ${referralAdminError ? `<div class="inline-note"><span>ⓘ</span><div>${escapeHTML(referralAdminError)}</div></div>` : ""}
    <section class="panel data-panel"><div class="panel-header"><div><h2>Referral partners</h2><p>Updated as registrations and verified payments arrive</p></div><span class="muted">Commission rate: ${Number(referralAdminSummary?.rate) || 0}%</span></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Partner</th><th>Referral code</th><th>Registrations</th><th>Verified purchases</th><th>Commission earned</th><th>Status</th></tr></thead><tbody>${rows || `<tr><td class="table-empty" colspan="6">No referral registrations yet.</td></tr>`}</tbody></table></div></section>
    <section class="panel data-panel"><div class="panel-header"><div><h2>Withdrawal requests</h2><p>Manually transfer funds to the saved bank account before marking a request paid.</p></div><button class="button button-soft button-small" data-action="refresh-referrals">Refresh requests</button></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Learner</th><th>Amount</th><th>Bank account</th><th>Requested</th><th>Status</th><th>Actions</th></tr></thead><tbody>${(referralAdminSummary?.withdrawals || []).map((item) => `<tr><td><strong>${escapeHTML(item.learner?.full_name || "Learner")}</strong><small class="muted"><br>${escapeHTML(item.learner?.email || item.user_id)}</small></td><td><strong>${money(item.amount)}</strong></td><td>${escapeHTML(item.account_holder_name)}<small class="muted"><br>${escapeHTML(item.bank_name)} · ${escapeHTML(item.account_number)}</small></td><td>${dateLabel(item.created_at?.slice(0, 10))}</td><td>${statusBadge(item.status)}</td><td><div class="table-actions">${item.status === "pending" ? `<button class="text-button" data-action="pay-referral-withdrawal" data-id="${escapeHTML(item.id)}">Mark paid</button><button class="text-button danger" data-action="reject-referral-withdrawal" data-id="${escapeHTML(item.id)}">Reject</button>` : "—"}</div></td></tr>`).join("") || `<tr><td class="table-empty" colspan="6">No withdrawal requests.</td></tr>`}</tbody></table></div></section>
    <section class="panel"><div class="panel-body"><h2>Manual payout process</h2><p>New commissions are calculated at the configured rate after verified USD purchases are converted to NGN. Existing balances remain available. Bank transfers are performed outside the app; mark a request paid only after the transfer is complete. Rejecting a request releases its reserved balance.</p></div></section>`;
}

function renderMentorship() {
  const rows = state.sessions.map((session) => `<tr><td><strong>${escapeHTML(session.title)}</strong><small class="muted"><br>${escapeHTML(session.type)}</small></td><td>${escapeHTML(session.mentor)}</td><td>${escapeHTML(session.student)}</td><td>${dateLabel(session.date)}<small class="muted"><br>${escapeHTML(session.time)}</small></td><td>${session.link ? `<a class="view-all" href="${escapeHTML(session.link)}" target="_blank" rel="noopener noreferrer">Open link ↗</a>` : "—"}</td><td>${statusBadge(session.status)}</td><td><div class="table-actions">${session.status === "Scheduled" ? `<button class="text-button" data-action="complete-session" data-id="${session.id}">Complete</button>` : ""}<button class="text-button danger" data-action="delete-session" data-id="${session.id}">Remove</button></div></td></tr>`).join("");
  const reviewRows = state.reviews.map((review) => `<tr><td>${statusBadge(review.type)}</td><td><strong>${escapeHTML(review.title)}</strong><small class="muted"><br>${escapeHTML(review.course)}</small></td><td>${escapeHTML(review.student)}</td><td>${dateLabel(review.submitted)}</td><td>${statusBadge(review.status)}</td><td><button class="text-button" data-action="review-submission" data-id="${review.id}">${review.status === "Reviewed" || review.status === "Responded" ? "View feedback" : review.type === "Question" ? "Respond" : "Review"}</button></td></tr>`).join("");
  const toolbar = `<div class="toolbar-left"><span class="muted">${state.sessions.filter((session) => session.status === "Scheduled").length} scheduled sessions · ${state.sessions.filter((session) => session.status === "Completed").length} completed</span></div>`;
  return `${heading("Mentorship management", "Schedule mentor sessions, live training and assignment-review appointments.", `<button class="button button-primary" data-action="add-session"><span class="button-icon">＋</span> Schedule session</button>`)}
    <section class="panel data-panel"><div class="panel-header"><div><h2>Mentorship programme flyer</h2><p>${state.mentorshipProgram.status === "Published" ? "Visible on learner dashboards" : "Currently hidden from learners"}</p></div><div class="table-actions">${state.mentorshipProgram.flyer ? `<button class="button button-danger button-small" data-action="delete-mentorship-flyer">Delete flyer</button>` : ""}<button class="button button-soft button-small" data-action="edit-mentorship-program">${state.mentorshipProgram.title ? "Edit flyer & link" : "Add flyer & link"}</button></div></div><div class="panel-body">${state.mentorshipProgram.title ? `<div class="activity-item">${state.mentorshipProgram.flyer ? `<img src="${escapeHTML(state.mentorshipProgram.flyer)}" alt="" style="width:120px;max-height:80px;object-fit:cover;border-radius:4px">` : ""}<div class="activity-copy"><strong>${escapeHTML(state.mentorshipProgram.title)}</strong><small>${escapeHTML(state.mentorshipProgram.joinLink)}</small></div>${statusBadge(state.mentorshipProgram.status)}</div>` : `<div class="empty-state">Add a programme flyer, details and join link to feature it on learner dashboards.</div>`}</div></section>
    ${tableShell(toolbar, ["Session", "Mentor", "Student / group", "Date & time", "Session link", "Status", "Actions"], rows, "No mentorship sessions scheduled.")}
    <section class="panel data-panel"><div class="panel-header"><div><h2>Student questions & assignment reviews</h2><p>Respond to learner questions and review practical submissions</p></div><button class="button button-soft button-small" data-action="add-review">＋ Add submission</button></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Type</th><th>Submission</th><th>Student</th><th>Submitted</th><th>Status</th><th>Action</th></tr></thead><tbody>${reviewRows || `<tr><td class="table-empty" colspan="6">No submissions waiting for review.</td></tr>`}</tbody></table></div></section>`;
}

function renderCareers() {
  const rows = state.jobs.map((job) => `<tr><td><strong>${escapeHTML(job.title)}</strong><small class="muted"><br>${escapeHTML(job.id)}</small></td><td>${escapeHTML(job.company)}</td><td>${escapeHTML(job.type)}</td><td>${escapeHTML(job.location)}</td><td>${job.verified ? statusBadge("Verified") : statusBadge("External listing")}</td><td>${statusBadge(job.status)}</td><td>${dateLabel(job.date)}</td><td><div class="table-actions"><button class="text-button" data-action="edit-job" data-id="${job.id}">Edit</button><button class="text-button" data-action="toggle-job" data-id="${job.id}">${job.status === "Published" ? "Unpublish" : "Publish"}</button><button class="text-button danger" data-action="delete-job" data-id="${job.id}">Delete</button></div></td></tr>`).join("");
  const resourceRows = state.resources.map((resource) => `<tr><td><strong>${escapeHTML(resource.title)}</strong></td><td>${escapeHTML(resource.category)}</td><td>${resource.link ? `<a class="view-all" href="${escapeHTML(resource.link)}" target="_blank" rel="noopener noreferrer">Open resource ↗</a>` : "—"}</td><td>${statusBadge(resource.status)}</td><td><div class="table-actions"><button class="text-button" data-action="edit-resource" data-id="${resource.id}">Edit</button><button class="text-button" data-action="toggle-resource" data-id="${resource.id}">${resource.status === "Published" ? "Unpublish" : "Publish"}</button><button class="text-button danger" data-action="delete-resource" data-id="${resource.id}">Delete</button></div></td></tr>`).join("");
  const toolbar = `<div class="toolbar-left"><span class="muted">${state.jobs.filter((job) => job.status === "Published").length} published opportunities</span></div><div class="toolbar-right"><span class="muted">Vacancies must be verified before publishing</span></div>`;
  const interests = state.opportunityInterests.map((item) => `<tr><td>${escapeHTML(item.student)}</td><td>${escapeHTML(item.opportunity)}</td><td>${dateLabel(item.date)}</td></tr>`).join("");
  return `${heading("Careers & opportunities", "Manage remote roles, internships, freelance opportunities and career resources.", `<button class="button button-primary" data-action="add-job"><span class="button-icon">＋</span> Add opportunity</button>`)}
    <div class="inline-note"><span>ⓘ</span><div><strong>Publish genuine opportunities only.</strong> Verify each vacancy and clearly distinguish confirmed opportunities from external listings. Published opportunities and career resources appear on the public website and learner dashboard.</div></div>
    ${tableShell(toolbar, ["Opportunity", "Organization", "Type", "Location", "Verification", "Status", "Added", "Actions"], rows, "No career opportunities added yet.")}
    <section class="panel data-panel"><div class="panel-header"><div><h2>Career resources</h2><p>CV templates, interview prep and application guides</p></div><button class="button button-soft button-small" data-action="add-resource">＋ Add resource</button></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Resource</th><th>Category</th><th>Link</th><th>Status</th><th>Actions</th></tr></thead><tbody>${resourceRows || `<tr><td class="table-empty" colspan="5">No career resources added.</td></tr>`}</tbody></table></div></section>
    <section class="panel data-panel"><div class="panel-header"><div><h2>Student interest</h2><p>Sample interest in listed opportunities—not submitted job applications</p></div></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Student</th><th>Opportunity</th><th>Interest recorded</th></tr></thead><tbody>${interests || `<tr><td class="table-empty" colspan="3">No student interest recorded.</td></tr>`}</tbody></table></div></section>`;
}

function renderContent() {
  const faqRows = state.faqs.map((faq) => `<article class="faq-content-item"><strong>${escapeHTML(faq.question)}</strong><p>${escapeHTML(faq.answer)}</p><div class="table-actions"><button class="text-button" data-action="edit-faq" data-id="${faq.id}">Edit</button><button class="text-button" data-action="toggle-faq" data-id="${faq.id}">${faq.status === "Published" ? "Unpublish" : "Publish"}</button><button class="text-button danger" data-action="delete-faq" data-id="${faq.id}">Delete</button>${statusBadge(faq.status)}</div></article>`).join("");
  const recentAnnouncements = state.announcements.slice(0, 5).map((item) => `<div class="activity-item"><span class="stat-icon">✉</span><div class="activity-copy"><strong>${escapeHTML(item.title)}</strong><small>${dateLabel(item.date)} · ${escapeHTML(item.status)}</small><p>${escapeHTML(item.body)}</p></div></div>`).join("");
  const testimonials = state.testimonials.map((item) => `<article class="faq-content-item"><strong>${escapeHTML(item.name)} · ${escapeHTML(item.role)}</strong><p>“${escapeHTML(item.quote)}”</p><div class="table-actions"><button class="text-button" data-action="edit-testimonial" data-id="${item.id}">Edit</button><button class="text-button" data-action="toggle-testimonial" data-id="${item.id}">${item.status === "Published" ? "Unpublish" : "Publish"}</button><button class="text-button danger" data-action="delete-testimonial" data-id="${item.id}">Delete</button>${statusBadge(item.status)}</div></article>`).join("");
  return `${heading("Website & content", "Update website FAQs and draft platform announcements.", `<button class="button button-primary" data-action="add-faq"><span class="button-icon">＋</span> Add FAQ</button>`)}
    <div class="inline-note"><span>ⓘ</span><div>Published FAQs and announcements sync to your account and appear on the public website after it is refreshed.</div></div>
    <div class="content-grid">    <section class="panel"><div class="panel-header"><div><h2>Homepage content</h2><p>Hero, banner and contact information</p></div><button class="button button-soft button-small" data-action="edit-homepage">Edit content</button></div><div class="panel-body"><div class="detail-block"><h3>Hero headline</h3><p>${escapeHTML(state.siteContent.headline)}</p></div><div class="detail-block"><h3>Announcement banner</h3><p>${escapeHTML(state.siteContent.announcement || "No announcement banner.")}</p></div><div class="detail-block"><h3>Promotional banner image</h3><p>${escapeHTML(state.siteContent.bannerUrl || "No promotional banner image.")}</p></div><div class="detail-block"><h3>Contact email</h3><p>${escapeHTML(state.siteContent.contactEmail)}</p></div><div class="detail-block"><h3>Privacy policy & terms</h3><p>${state.siteContent.privacyPolicy || state.siteContent.terms ? "Policy content saved." : "No legal page content saved."}</p><div class="table-actions"><button class="text-button" data-action="edit-legal">Edit legal pages</button></div></div></div></section>
    <section class="panel"><div class="panel-header"><div><h2>Frequently asked questions</h2><p>${state.faqs.length} content items</p></div><button class="button button-soft button-small" data-action="add-faq">＋ Add FAQ</button></div><div class="panel-body">${faqRows || `<div class="empty-state">No FAQs have been added.</div>`}</div></section>
    <section class="panel"><div class="panel-header"><div><h2>Testimonials</h2><p>Manage learner stories and publishing status</p></div><button class="button button-soft button-small" data-action="add-testimonial">＋ Add testimonial</button></div><div class="panel-body">${testimonials || `<div class="empty-state">No testimonials have been added.</div>`}</div></section>
    <section class="panel"><div class="panel-header"><div><h2>Announcements</h2><p>Published notices on the website; no email is sent</p></div><button class="button button-soft button-small" data-action="announcement">＋ Publish</button></div><div class="panel-body"><div class="activity-list">${recentAnnouncements || `<div class="empty-state">No announcements published.</div>`}</div></div></section></div>`;
}

function renderAdminSecurity() {
  const rows = privacyRequests.map((request) => {
    const type = ({
      data_export: "Data export",
      account_deletion: "Account deletion",
      correction: "Data correction",
      restriction: "Processing restriction",
      privacy_concern: "Privacy concern"
    })[request.request_type] || "Privacy request";
    const canReview = request.status === "Pending";
    const canResolve = request.status === "Pending" || request.status === "In review";
    const actions = canResolve
      ? `<div class="table-actions">${canReview ? `<button class="text-button" data-action="privacy-review" data-id="${escapeHTML(request.id)}">Mark in review</button>` : ""}<button class="text-button" data-action="privacy-complete" data-id="${escapeHTML(request.id)}">Mark completed</button><button class="text-button danger" data-action="privacy-decline" data-id="${escapeHTML(request.id)}">Decline</button></div>`
      : "—";
    return `<tr><td><strong>${escapeHTML(type)}</strong><small class="muted"><br>${escapeHTML(request.user?.full_name || request.user?.email || request.user_id)}</small></td><td>${escapeHTML(request.details || "No details provided.")}</td><td>${escapeHTML(new Date(request.created_at).toLocaleString())}</td><td>${statusBadge(request.status)}</td><td>${actions}</td></tr>`;
  }).join("");
  const missingPrivacySchema = privacyRequestsError && supabaseClient.isPrivacySchemaMissing?.({ code: "PGRST205", message: privacyRequestsError });
  const requestError = privacyRequestsError
    ? `<p class="security-status error" role="status">${missingPrivacySchema ? "Privacy tables are not set up for this project yet. Apply the security and privacy migration, then refresh." : "Learner privacy requests could not be loaded. Check that this account has administrator access, then refresh."}</p>`
    : "";
  const realtimeError = privacyRequestsRealtimeError ? `<p class="security-status" role="status">Live privacy updates are unavailable. Use Refresh to check for changes.</p>` : "";
  const preferences = [
    ["product_email", "Account and product emails"],
    ["marketing_email", "Marketing emails"],
    ["sms_notifications", "SMS notifications"],
    ["whatsapp_notifications", "WhatsApp notifications"],
    ["analytics_cookies", "Analytics cookies"],
    ["third_party_sharing", "Optional third-party data sharing"]
  ].map(([key, label]) => `<label class="admin-privacy-toggle"><span>${label}</span><input type="checkbox" data-admin-privacy-preference="${key}" ${adminPrivacyPreferences[key] ? "checked" : ""} ${adminPrivacyPreferencesLoading ? "disabled" : ""} aria-label="${label}"></label>`).join("");
  const factor = adminSecurityFactors.find((item) => item.factor_type === "totp" && item.status === "verified");
  const browser = /Edg\//.test(navigator.userAgent) ? "Microsoft Edge" : /Firefox\//.test(navigator.userAgent) ? "Mozilla Firefox" : /Chrome\//.test(navigator.userAgent) ? "Google Chrome" : /Safari\//.test(navigator.userAgent) ? "Safari" : "Browser";
  const lastSignIn = adminSecuritySession?.user?.last_sign_in_at
    ? new Date(adminSecuritySession.user.last_sign_in_at).toLocaleString()
    : "Not reported";
  const exportError = adminSecurityError ? `<p class="security-status error" role="status">${escapeHTML(adminSecurityError)}</p>` : "";
  const mfaMessage = adminSecurityMfaMessage ? `<p class="security-status" role="status">${escapeHTML(adminSecurityMfaMessage)}</p>` : "";
  const audit = state.audit.slice(0, 5).map((item) => `<div class="activity-item"><span class="stat-icon violet">◷</span><div class="activity-copy"><strong>${escapeHTML(item.action)}</strong><small>${escapeHTML(item.by)} · ${dateLabel(item.date)}</small></div></div>`).join("");
  return `${heading("Security & Privacy", "Manage administrator account security, privacy choices, personal data and learner requests.")}
    ${adminSecurityLoading ? `<p class="security-status">Loading administrator security settings…</p>` : ""}
    ${exportError}${mfaMessage}${realtimeError}
    <div class="settings-grid admin-security-grid">
      <section class="settings-card"><h2>Account security</h2><p>Protect the administrator account used for this session.</p>
        <div class="setting-row"><div><strong>Password</strong><small>Change your administrator password</small></div><button class="button button-soft button-small" data-action="admin-change-password">Change password</button></div>
        <div class="setting-row"><div><strong>Two-factor authentication</strong><small>${factor ? "Authenticator app enabled" : adminSecurityFactors.length ? "No verified authenticator" : "Not enabled"}</small></div>${factor ? `<button class="button button-soft button-small" data-action="admin-disable-mfa" data-id="${escapeHTML(factor.id)}">Turn off</button>` : `<button class="button button-soft button-small" data-action="admin-enable-mfa">Set up 2FA</button>`}</div>
        <div class="setting-row"><div><strong>Current session</strong><small>${escapeHTML(browser)} · last sign-in ${escapeHTML(lastSignIn)}</small></div>${statusBadge(adminSecuritySession ? "Active" : "Unavailable")}</div>
        <div class="security-action-row"><button class="button button-danger button-small" data-action="admin-signout-all">Log out all devices</button></div>
        <p class="security-help">This page can revoke all sessions or end the current session. A complete device/IP login history, approximate login location and suspicious-login detection require a trusted server-side audit service.</p>
      </section>
      <section class="settings-card"><h2>Privacy &amp; consent</h2><p>Preferences apply to this administrator account and are stored securely.</p>
        ${adminPrivacyPreferencesLoading ? `<p class="security-help">Loading saved preferences…</p>` : preferences}
        ${adminPrivacyPreferencesError ? `<p class="security-status error" role="status">${supabaseClient.isPrivacySchemaMissing?.({ code: "PGRST205", message: adminPrivacyPreferencesError }) ? "Privacy tables are not set up for this project yet. Apply the security and privacy migration, then refresh." : escapeHTML(adminPrivacyPreferencesError)}</p>` : ""}
        <p class="security-help">Public profile visibility is not available in this portal. Notification choices are saved, but delivery needs configured email, SMS or WhatsApp services. Non-essential processing is limited; this portal does not send account data to an AI service.</p>
      </section>
      <section class="settings-card"><h2>Personal data</h2><p>Information associated with the signed-in administrator account.</p>
        <div class="setting-row"><div><strong>Name</strong><small>${escapeHTML(currentUser.name || "Not provided")}</small></div></div>
        <div class="setting-row"><div><strong>Email</strong><small>${escapeHTML(currentUser.email)}</small></div></div>
        <div class="security-action-row"><button class="button button-soft button-small" data-action="admin-export-data">Download my data</button><button class="button button-soft button-small" data-action="admin-request-export">Request data export</button><button class="button button-soft button-small" data-action="admin-request-correction">Request correction</button><button class="button button-soft button-small" data-action="admin-request-restriction">Restrict processing</button><button class="button button-soft button-small" data-action="admin-request-concern">Report a privacy concern</button><button class="button button-danger button-small" data-action="admin-request-deletion">Request account deletion</button></div>
        <p class="security-help">Requests are recorded for review; they do not automatically change or delete account data. No retention schedule is configured.</p>
      </section>
      <section class="settings-card"><h2>Alerts &amp; recovery</h2><p>Password recovery and account emails depend on the authentication provider's configuration.</p>
        <div class="setting-row"><div><strong>Login and password alerts</strong><small>Custom security notifications are not configured</small></div>${statusBadge("Unavailable")}</div>
        <div class="setting-row"><div><strong>Account recovery</strong><small>Send a password reset link to ${escapeHTML(currentUser.email)}</small></div><button class="button button-soft button-small" data-action="admin-password-recovery">Send reset link</button></div>
        <p class="security-help">Email, export and deletion notices require a configured server-side notification service.</p>
      </section>
      <section class="settings-card"><h2>Privacy &amp; legal</h2><p>Manage the published legal notices for the public website.</p>
        <div class="setting-row"><div><strong>Privacy policy</strong><small>${state.siteContent.privacyPolicy ? "Published content saved" : "Not published"}</small></div></div>
        <div class="setting-row"><div><strong>Terms of service</strong><small>${state.siteContent.terms ? "Published content saved" : "Not published"}</small></div></div>
        <div class="setting-row"><div><strong>Cookie policy</strong><small>${state.siteContent.cookiePolicy ? "Published content saved" : "Not published"}</small></div></div>
        <div class="setting-row"><div><strong>Data processing &amp; retention</strong><small>${state.siteContent.dataProcessingPolicy && state.siteContent.dataRetentionPolicy ? "Published content saved" : "Not published"}</small></div></div>
        <div class="setting-row"><div><strong>DPO contact</strong><small>${state.siteContent.dpoContact ? "Published contact saved" : "Not published"}</small></div></div>
        <div class="security-action-row"><button class="button button-soft button-small" data-action="edit-legal">Edit privacy policy &amp; terms</button></div>
        <p class="security-help">Published notices are available from the public website footer. Review policy accuracy before publication.</p>
      </section>
      <section class="settings-card"><h2>Connected services &amp; recent activity</h2><p>Course checkout is active in NGN. Email delivery is not configured.</p>
        <div class="setting-row"><div><strong>Course enrollment</strong><small>Enrollment requests and approvals are synced</small></div>${statusBadge("Connected")}</div>
        <div class="setting-row"><div><strong>Online course payments</strong><small>Paystack checkout in NGN</small></div>${statusBadge("Active")}</div>
        <div class="setting-row"><div><strong>Email notifications</strong><small>Email delivery provider is not configured</small></div>${statusBadge("Not connected")}</div>
        <div class="activity-list">${audit || `<div class="empty-state">No activity recorded yet.</div>`}</div>
      </section>
    </div>
    <section class="panel data-panel"><div class="panel-header"><div><h2>Privacy requests from learners</h2><p>Review and update request status; completion does not execute deletion or correction.</p></div><button class="button button-soft button-small" data-action="refresh-privacy-requests">Refresh</button></div>
      ${requestError}${privacyRequestsLoading ? `<div class="empty-state">Loading privacy requests…</div>` : tableShell("", ["Request and learner", "Details", "Submitted", "Status", "Actions"], rows, "No privacy requests have been submitted.")}
    </section>`;
}

async function refreshPrivacyRequests() {
  try {
    const { data, error } = await supabaseClient.client.from("privacy_requests")
      .select("id,user_id,request_type,details,status,admin_notes,created_at,updated_at")
      .order("created_at", { ascending: false });
    if (error) throw error;
    const userIds = [...new Set((data || []).map((request) => request.user_id))];
    let profiles = [];
    if (userIds.length) {
      const { data: profileData, error: profileError } = await supabaseClient.client.from("profiles")
        .select("id,email,full_name")
        .in("id", userIds);
      if (profileError) throw profileError;
      profiles = profileData || [];
    }
    const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
    privacyRequests = (data || []).map((request) => ({ ...request, user: profileById.get(request.user_id) }));
    privacyRequestsError = "";
  } catch (error) {
    privacyRequestsError = error.message || "Unknown database error.";
    console.error("Could not load privacy requests:", error);
  } finally {
    privacyRequestsLoading = false;
    if (activeView === "security") render();
  }
}

function subscribeToPrivacyRequests() {
  privacyRequestsChannel = supabaseClient.client.channel("admin-privacy-requests")
    .on("postgres_changes", { event: "*", schema: "public", table: "privacy_requests" }, () => {
      void refreshPrivacyRequests();
    })
    .on("postgres_changes", {
      event: "*",
      schema: "public",
      table: "user_privacy_preferences",
      filter: `user_id=eq.${currentUser.id}`
    }, () => {
      void refreshAdminPrivacyPreferences();
    })
    .subscribe((status, error) => {
      if (status === "SUBSCRIBED") {
        privacyRequestsRealtimeError = "";
        if (activeView === "security") render();
        return;
      }
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        privacyRequestsRealtimeError = error?.message || `Live privacy updates are unavailable (${status}).`;
        if (activeView === "security") render();
        console.error("Could not subscribe to privacy updates:", privacyRequestsRealtimeError);
      }
    });
}

async function refreshAdminPrivacyPreferences() {
    try {
      const preferences = await supabaseClient.loadPrivacyPreferences(currentUser.id);
      Object.assign(adminPrivacyPreferences, {
        product_email: false,
        marketing_email: false,
        sms_notifications: false,
        whatsapp_notifications: false,
        analytics_cookies: false,
        third_party_sharing: false,
        ...(preferences || {})
      });
      adminPrivacyPreferencesError = "";
    } catch (error) {
      adminPrivacyPreferencesError = error.message || "Privacy preferences could not be loaded.";
      throw error;
    } finally {
      adminPrivacyPreferencesLoading = false;
      if (activeView === "security") render();
    }
}

async function refreshAdminSecurity() {
    adminSecurityFactorsLoaded = false;
    const [sessionResult, factorsResult] = await Promise.all([
      supabaseClient.client.auth.getSession(),
      supabaseClient.client.auth.mfa.listFactors()
    ]);
    if (sessionResult.error) throw sessionResult.error;
    if (factorsResult.error) throw factorsResult.error;
    adminSecuritySession = sessionResult.data.session;
    adminSecurityFactors = factorsResult.data?.all || factorsResult.data?.totp || [];
    adminSecurityFactorsLoaded = true;
    adminSecurityError = "";
}

function ensureAdminSecurityLoaded() {
    if (adminSecurityPromise) return adminSecurityPromise;
    adminSecurityLoading = true;
    adminSecurityPromise = (async () => {
      try {
        await Promise.all([refreshAdminSecurity(), refreshAdminPrivacyPreferences()]);
      } catch (error) {
        adminSecurityError = error.message || "Administrator security settings could not be loaded.";
      } finally {
        adminSecurityLoading = false;
        adminSecurityPromise = null;
        if (activeView === "security") render();
        else if (adminSecurityFactorsLoaded) updateAdminMfaReminder();
      }
    })();
    return adminSecurityPromise;
}

async function refreshReferralAdminSummary() {
    referralAdminSummary = await supabaseClient.getReferralAdminSummary();
    referralAdminError = "";
}

function ensureReferralAdminSummary() {
    if (referralAdminLoading) return referralAdminPromise;
    referralAdminLoading = true;
    referralAdminPromise = (async () => {
      try {
        await refreshReferralAdminSummary();
        if (!referralAdminChannel && supabaseClient.subscribeReferrals) {
          referralAdminChannel = supabaseClient.subscribeReferrals(
            currentUser.id,
            () => {
              void refreshReferralAdminSummary().then(() => {
                if (activeView === "referrals" || activeView === "dashboard") render();
              }).catch((error) => {
                referralAdminError = error.message || "Referral information could not be refreshed.";
                if (activeView === "referrals" || activeView === "dashboard") render();
              });
            },
            (error) => {
              referralAdminError = error.message || "Live referral updates are unavailable.";
              if (activeView === "referrals" || activeView === "dashboard") render();
            },
            true
          );
        }
      } catch (error) {
        referralAdminError = error.message || "Referral information could not be loaded.";
      } finally {
        referralAdminLoading = false;
        referralAdminPromise = null;
        if (activeView === "referrals" || activeView === "dashboard") render();
      }
    })();
    return referralAdminPromise;
}

function renderAdminMfaReminder() {
  const verifiedFactor = adminSecurityFactors.find((factor) =>
    factor.factor_type === "totp" && factor.status === "verified"
  );
  if (!adminSecurityFactorsLoaded || verifiedFactor) return "";
  return `<aside class="admin-mfa-reminder" aria-label="Account security reminder"><div><strong>Protect your administrator account with 2FA</strong><p>Set up an authenticator app to add an extra layer of security.</p></div><button class="button button-primary button-small" type="button" data-action="admin-enable-mfa">Set up 2FA</button></aside>`;
}

function updateAdminMfaReminder() {
  const existing = mainContent.querySelector(".admin-mfa-reminder");
  const reminder = renderAdminMfaReminder();
  if (!reminder) {
    existing?.remove();
    return;
  }
  if (!existing) mainContent.insertAdjacentHTML("afterbegin", reminder);
}

function render() {
  if (activeView === "security" && !adminSecurityPromise && (adminSecurityLoading || adminPrivacyPreferencesLoading)) void ensureAdminSecurityLoaded();
  document.querySelector("#current-page").textContent = pageNames[activeView];
  navButtons.forEach((button) => {
    const active = button.dataset.view === activeView;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  activeFilters.search = activeFilters.search || "";
  const page = ({
    dashboard: renderDashboard,
    courses: renderCourses,
    students: renderStudents,
    finance: renderFinance,
    referrals: renderReferrals,
    mentorship: renderMentorship,
    security: renderAdminSecurity
  })[activeView]();
  mainContent.innerHTML = `${renderAdminMfaReminder()}${page}`;
}

function navigate(view) {
  if (!pageNames[view]) return;
  activeView = view;
  activeFilters = { search: "", status: "All" };
  sidebar.classList.remove("open");
  document.querySelector(".mobile-menu").setAttribute("aria-expanded", "false");
  render();
  mainContent.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openModal(title, content) {
  modalPreviousFocus = document.activeElement;
  modalTitle.textContent = title;
  modalBody.innerHTML = content;
  modalLayer.hidden = false;
  document.body.style.overflow = "hidden";
  window.setTimeout(() => modalBody.querySelector("input, select, textarea, button")?.focus(), 0);
}

function closeModal() {
  if (adminPendingMfaFactor) {
    const factorId = adminPendingMfaFactor.id;
    adminPendingMfaFactor = null;
    void supabaseClient.client.auth.mfa.unenroll({ factorId }).then(({ error }) => {
      if (error) throw error;
    }).catch((error) => {
      console.error("Could not remove the cancelled authenticator setup:", error);
      notify(`Could not remove the unfinished authenticator setup: ${error.message}`, "error");
    });
  }
  modalLayer.hidden = true;
  document.body.style.overflow = "";
  modalBody.replaceChildren();
  modalPreviousFocus?.focus?.();
}

function field(label, name, value = "", options = {}) {
  const { type = "text", full = false, required = false, readOnly = false, placeholder = "", help = "", choices = [], rows = 4, min, max, step, accept, pattern, maxLength, inputMode, autocomplete } = options;
  if (type === "checkbox") {
    return `<div class="form-field${full ? " full" : ""} checkbox-field"><label for="field-${name}"><input id="field-${name}" name="${name}" type="checkbox" value="true"${value ? " checked" : ""}><span>${label}</span></label>${help ? `<span class="help-text">${help}</span>` : ""}</div>`;
  }
  const labelMarkup = `<label for="field-${name}">${label}${required ? " *" : ""}</label>`;
  let input;
  if (type === "select") {
    input = `<select id="field-${name}" name="${name}"${required ? " required" : ""}>${choices.map((choice) => `<option value="${escapeHTML(choice)}"${String(value) === String(choice) ? " selected" : ""}>${escapeHTML(choice)}</option>`).join("")}</select>`;
  } else if (type === "textarea") {
    input = `<textarea id="field-${name}" name="${name}" rows="${rows}" placeholder="${escapeHTML(placeholder)}"${required ? " required" : ""}>${escapeHTML(value)}</textarea>`;
  } else {
    input = `<input id="field-${name}" name="${name}" type="${type}" value="${escapeHTML(value)}" placeholder="${escapeHTML(placeholder)}"${required ? " required" : ""}${readOnly ? " readonly" : ""}${min !== undefined ? ` min="${min}"` : ""}${max !== undefined ? ` max="${max}"` : ""}${step !== undefined ? ` step="${step}"` : ""}${accept ? ` accept="${escapeHTML(accept)}"` : ""}${pattern ? ` pattern="${escapeHTML(pattern)}"` : ""}${maxLength !== undefined ? ` maxlength="${maxLength}"` : ""}${inputMode ? ` inputmode="${escapeHTML(inputMode)}"` : ""}${autocomplete ? ` autocomplete="${escapeHTML(autocomplete)}"` : ""}>`;
  }
  return `<div class="form-field${full ? " full" : ""}">${labelMarkup}${input}${help ? `<span class="help-text">${help}</span>` : ""}</div>`;
}

function formModal(title, kind, id, fields, submitText = "Save changes") {
  openModal(title, `<form data-form="${kind}" data-id="${escapeHTML(id || "")}"><div class="form-grid">${fields}</div><div class="form-actions"><button type="button" class="button button-soft" data-close-modal>Cancel</button><button type="submit" class="button button-primary">${submitText}</button></div></form>`);
}

function courseModuleEditorRow(index, title = "", material = null, originalIndex = index) {
  const fileName = material?.fileName || "";
  const typeLabel = material?.mimeType === "application/pdf" ? "PDF" : "Video";
  return `<article class="course-module-editor-row" data-course-module-row data-module-index="${index}" data-original-index="${originalIndex ?? ""}">
    <header><span>Module ${index + 1}</span><button type="button" class="text-button danger" data-course-module-action="remove">Remove</button></header>
    <label>Module title<input type="text" data-module-title value="${escapeHTML(title)}" placeholder="Enter a module title"></label>
    <label>Video or PDF<input type="file" data-module-file accept="video/mp4,video/quicktime,video/webm,application/pdf,.mp4,.mov,.webm,.pdf"></label>
    ${fileName ? `<div class="course-module-current-file"><span>${typeLabel} attached: ${escapeHTML(fileName)}</span><label><input type="checkbox" data-remove-material> Delete from storage when saved</label></div>` : `<small>Optional · MP4, MOV, WebM or PDF</small>`}
    <small data-module-upload-status aria-live="polite"></small>
  </article>`;
}

function renumberCourseModules(editor) {
  editor.querySelectorAll("[data-course-module-row]").forEach((row, index) => {
    row.querySelector("header span").textContent = `Module ${index + 1}`;
  });
}

function courseForm(course = {}) {
  const normalized = window.skillUpCourseUtils.normalizeCourse(course);
  const modules = window.skillUpCourseUtils.normalizeModules(normalized.modules);
  const materials = normalized.moduleMaterials || [];
  const rows = (modules.length ? modules : [""])
    .map((module, index) => courseModuleEditorRow(index, module, materials[index]))
    .join("");
  return [
    field("Course title", "title", course.title || "", { required: true }),
    field("Category", "category", course.category || state.categories[0] || "", { required: true, placeholder: "Create or select a category" }),
    field("Instructor", "instructor", COURSE_INSTRUCTOR, { required: true, readOnly: true }),
    field("Status", "status", course.status || "Draft", { type: "select", choices: ["Draft", "Published"] }),
    field("Show this course on the landing page", "featured", Boolean(course.featured), { type: "checkbox", full: true, help: "Featured courses appear on the public homepage. All published courses remain in Explore courses." }),
    field("Thumbnail image", "thumbnailFile", "", { type: "file", full: true, help: "Optional image upload, stored as a small data URL in this browser. Maximum 1 MB." }),
    field("Thumbnail URL", "thumbnail", course.thumbnail || "", { type: "url", full: true, placeholder: "https://…" }),
    field("Banner image URL", "banner", course.banner || "", { type: "url", full: true, placeholder: "https://…" }),
    field("Course description", "description", course.description || "", { type: "textarea", full: true, required: true, rows: 3 }),
    field("Introduction", "introduction", course.introduction || "", { type: "textarea", full: true, rows: 3 }),
    field("Learning objectives", "objectives", course.objectives || "", { type: "textarea", full: true, rows: 4, placeholder: "One objective per line" }),
    `    <section class="course-module-editor form-field full" data-course-module-editor data-next-index="${Math.max(1, modules.length)}">
      <div class="course-module-editor-heading"><div><strong>Course modules</strong><small>Add as many modules as this course needs. MP4, MOV, WebM and PDF files are stored privately in Supabase Storage (up to 512 MB per file).</small></div><button type="button" class="button button-soft button-small" data-course-module-action="add">Add module</button></div>
      <div class="course-module-editor-list" data-course-module-list>${rows}</div>
    </section>`,
    field("Assignments", "assignments", course.assignments || "", { type: "textarea", full: true, rows: 2, placeholder: "One assignment per line" }),
    field("Quizzes", "quizzes", course.quizzes || "", { type: "textarea", full: true, rows: 2, placeholder: "One quiz per line" }),
    field("Completion requirements", "requirements", course.requirements || "", { type: "textarea", full: true, rows: 2 }),
    field("Additional course links", "materials", course.materials || "", { type: "textarea", full: true, rows: 3, placeholder: "Optional public links, one per line" })
  ].join("");
}

function studentDetails(student) {
  const purchased = state.payments.filter((payment) => payment.studentId === student.id);
  const courses = student.courses.map((id) => {
    const course = courseById(id);
    const percentage = student.courseProgress?.[id]?.percentage ?? student.progress;
    return course ? `<div class="student-course-progress"><div class="insight-row"><span>${escapeHTML(course.title)}</span><strong>${percentage}%</strong></div><div class="learner-progress-meter" role="progressbar" aria-label="${escapeHTML(course.title)} progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percentage}"><span style="width:${percentage}%"></span></div></div>` : "";
  }).join("");
  const payments = purchased.map((payment) => `<div class="insight-row"><span>${escapeHTML(payment.id)} · ${dateLabel(payment.date)}</span><strong>${money(payment.amount)} · ${escapeHTML(payment.status)}</strong></div>`).join("");
  openModal("Student profile", `<div class="detail-grid"><div class="detail-cell"><span>Name</span><strong>${escapeHTML(student.name)}</strong></div><div class="detail-cell"><span>Email</span><strong>${escapeHTML(student.email)}</strong></div><div class="detail-cell"><span>Profile</span><strong>${escapeHTML(student.status)}</strong></div><div class="detail-cell"><span>Joined</span><strong>${dateLabel(student.joined)}</strong></div><div class="detail-cell"><span>Enrolled courses</span><strong>${student.courses.length}</strong></div><div class="detail-cell"><span>Learning progress</span><strong>${student.progress}% average</strong></div></div><div class="detail-block"><h3>Courses & progress</h3>${courses || `<p>No course enrollments recorded.</p>`}</div><div class="detail-block"><h3>Enrollment records</h3>${payments || `<p>No approved enrollments recorded.</p>`}</div><div class="form-actions"><button class="button button-soft" data-close-modal>Close</button></div>`);
}

function courseDetails(course) {
  const objectives = (course.objectives || "").split("\n").filter(Boolean).map((item) => `<div class="insight-row"><span>${escapeHTML(item)}</span><strong>Objective</strong></div>`).join("");
  const modules = window.skillUpCourseUtils.normalizeModules(course.modules);
  const materials = window.skillUpCourseUtils.normalizeCourse(course).moduleMaterials || [];
  const lessons = modules.map((item, index) => {
    const material = materials[index];
    const file = material ? `<small>${material.mimeType === "application/pdf" ? "PDF" : "Video"} · ${escapeHTML(material.fileName)}</small>` : "<small>No file attached</small>";
    return `<div class="course-detail-module"><strong>Module ${index + 1}: ${escapeHTML(item)}</strong>${file}</div>`;
  }).join("");
  openModal("Course overview", `<div class="detail-grid"><div class="detail-cell"><span>Category</span><strong>${escapeHTML(course.category)}</strong></div><div class="detail-cell"><span>Access</span><strong>Free</strong></div><div class="detail-cell"><span>Instructor</span><strong>${escapeHTML(course.instructor)}</strong></div><div class="detail-cell"><span>Publishing status</span><strong>${escapeHTML(course.status)}</strong></div><div class="detail-cell"><span>Enrolled students</span><strong>${course.enrolled}</strong></div><div class="detail-cell"><span>Average progress</span><strong>${course.completion}%</strong></div></div><div class="detail-block"><h3>Introduction</h3><p>${escapeHTML(course.introduction || course.description)}</p></div><div class="detail-block"><h3>Description</h3><p>${escapeHTML(course.description)}</p></div><div class="detail-block"><h3>Learning objectives</h3>${objectives || `<p>No learning objectives added.</p>`}</div><div class="detail-block"><h3>Modules & lessons</h3>${lessons || `<p>No modules added.</p>`}</div><div class="detail-block"><h3>Assignments</h3><p>${escapeHTML(course.assignments || "No assignments added.")}</p></div><div class="detail-block"><h3>Quizzes</h3><p>${escapeHTML(course.quizzes || "No quizzes added.")}</p></div><div class="detail-block"><h3>Completion requirements</h3><p>${escapeHTML(course.requirements || "No completion requirements set.")}</p></div><div class="detail-block"><h3>Materials and links</h3><p>${escapeHTML(course.materials || "No resource links added.")}</p></div>`);
}

function addAudit(action) {
  state.audit.unshift({ id: `LOG-${Date.now()}`, action, by: "Site Admin", date: day(0) });
  state.audit = state.audit.slice(0, 50);
  state.activity.unshift({ id: `ACT-${Date.now()}`, message: action, by: "Site Admin", date: day(0) });
  state.activity = state.activity.slice(0, 30);
}

function exportCsv(filename, headers, rows) {
  const quote = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const contents = [headers, ...rows].map((row) => row.map(quote).join(",")).join("\r\n");
  const blob = new Blob(["\ufeff", contents], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
  notify(`${filename} downloaded.`);
}

function confirmAction(message) {
  return window.confirm(message);
}

async function handleAction(action, id) {
  const course = state.courses.find((item) => item.id === id);
  const student = state.students.find((item) => item.id === id);
  const payment = state.payments.find((item) => item.id === id);
  const session = state.sessions.find((item) => item.id === id);
  const job = state.jobs.find((item) => item.id === id);
  const faq = state.faqs.find((item) => item.id === id);
  const privacyRequest = privacyRequests.find((item) => item.id === id);

  switch (action) {
    case "connect-dropbox":
      if (dropboxConnectInProgress) break;
      dropboxConnectInProgress = true;
      if (activeView === "courses") render();
      try {
        const authorizationUrl = await supabaseClient.startDropboxAuthorization();
        window.location.assign(authorizationUrl);
      } catch (error) {
        notify(`Could not connect Dropbox: ${error.message}`, "error");
      } finally {
        dropboxConnectInProgress = false;
        if (activeView === "courses") render();
      }
      break;
    case "sync-dropbox":
      if (dropboxSyncInProgress) break;
      dropboxSyncInProgress = true;
      if (activeView === "courses") render();
      let syncCompleted = false;
      try {
        const report = await supabaseClient.syncDropboxContent();
        if (report?.status !== "success") throw new Error("Dropbox returned an incomplete synchronization result.");
        syncCompleted = true;
        const [remoteAdmin, learnerWorkspaces] = await Promise.all([
          supabaseClient.loadWorkspace("admin"),
          supabaseClient.loadLearnerWorkspaces()
        ]);
        if (!remoteAdmin) throw new Error("The updated course catalog could not be loaded.");
        state = await readData(remoteAdmin, learnerWorkspaces);
        persistedState = JSON.parse(JSON.stringify(state));
        render();
        await ensureDropboxContent(true);
        const warningCount = Array.isArray(report.errors) ? report.errors.length : 0;
        const courseCount = Number(report.createdCourses) || 0;
        notify(`Dropbox sync completed: ${courseCount} new courses, ${Number(report.createdLessons) || 0} new and ${Number(report.updatedLessons) || 0} updated lessons.${warningCount ? ` Review ${warningCount} warning(s) below.` : ""}`);
      } catch (error) {
        await ensureDropboxContent(true);
        notify(syncCompleted
          ? `Dropbox synced, but the catalog could not be refreshed: ${error.message}`
          : `Dropbox synchronization failed: ${error.message}`, "error");
      } finally {
        dropboxSyncInProgress = false;
        if (activeView === "courses") render();
      }
      break;
    case "refresh-dropbox":
      await ensureDropboxContent(true);
      break;
    case "edit-dropbox-title": {
      const lesson = dropboxLessons.find((item) => item.id === id);
      if (!lesson) break;
      const title = window.prompt("Lesson title", lesson.lesson_title)?.trim();
      if (!title || title === lesson.lesson_title) break;
      if (title.length > 200) {
        notify("Lesson titles must be 200 characters or fewer.", "error");
        break;
      }
      try {
        const { error } = await supabaseClient.client.from("dropbox_course_lessons")
          .update({ lesson_title: title, updated_at: new Date().toISOString() })
          .eq("id", id);
        if (error) throw error;
        await ensureDropboxContent(true);
        notify("Lesson title updated.");
      } catch (error) {
        notify(`Could not update lesson title: ${error.message}`, "error");
      }
      break;
    }
    case "preview-dropbox-lesson": {
      const lesson = dropboxLessons.find((item) => item.id === id);
      if (!lesson || !lesson.is_available) {
        notify("This Dropbox file is unavailable.", "error");
        break;
      }
      try {
        const result = await supabaseClient.getDropboxContentLink(lesson.course_id, lesson.id);
        if (result.contentType === "video") {
          openModal(lesson.lesson_title, `<video controls playsinline preload="metadata" style="width:100%;max-height:70vh;background:#000" src="${escapeHTML(result.url)}"></video>`);
        } else {
          openModal(lesson.lesson_title, `<p>${escapeHTML(result.fileName)}</p><a class="button button-primary" href="${escapeHTML(result.url)}" target="_blank" rel="noopener noreferrer">Open Dropbox file ↗</a>`);
        }
      } catch (error) {
        notify(`Could not preview lesson: ${error.message}`, "error");
      }
      break;
    }
    case "admin-change-password":
      formModal("Change administrator password", "admin-password", "", field("New password", "password", "", { type: "password", required: true, min: 8 }) + field("Confirm new password", "confirmation", "", { type: "password", required: true, min: 8 }), "Update password");
      break;
    case "admin-enable-mfa": {
      try {
        const { data, error } = await supabaseClient.client.auth.mfa.enroll({
          factorType: "totp",
          friendlyName: "Skill Up Hub administrator account",
          issuer: "Skill Up Hub"
        });
        if (error) throw error;
        adminPendingMfaFactor = { id: data.id };
        const qr = /^data:image\/svg\+xml(?:;|,)/i.test(String(data.totp?.qr_code || "")) ? `<img class="mfa-qr-code" src="${escapeHTML(data.totp.qr_code)}" alt="Authenticator setup QR code">` : "";
        openModal("Set up administrator two-factor authentication", `<p class="security-help">Scan with an authenticator app, then enter its current 6-digit code. Ensure your device date and time are set automatically.</p>${qr}<div class="detail-block"><strong>Manual setup key</strong><p><code>${escapeHTML(data.totp?.secret || "A setup key was not returned.")}</code></p></div><form data-form="admin-mfa-verify" data-factor="${escapeHTML(data.id)}" data-purpose="enroll">${field("Authenticator code", "code", "", { required: true, pattern: "[0-9]{6}", maxLength: 6, inputMode: "numeric", autocomplete: "one-time-code" })}<div class="form-actions"><button type="button" class="button button-soft" data-close-modal>Cancel</button><button type="submit" class="button button-primary">Verify and enable</button></div></form>`);
      } catch (error) {
        notify(`Could not start two-factor setup: ${error.message}`, "error");
      }
      break;
    }
    case "admin-disable-mfa": {
      try {
        const { data, error } = await supabaseClient.client.auth.mfa.challenge({ factorId: id });
        if (error) throw error;
        openModal("Confirm two-factor removal", `<p class="security-help">Enter the current 6-digit code for your Skill Up Hub authenticator entry. Check that your device date and time are set automatically.</p><form data-form="admin-mfa-verify" data-factor="${escapeHTML(id)}" data-challenge="${escapeHTML(data.id)}" data-purpose="remove">${field("Authenticator code", "code", "", { required: true, pattern: "[0-9]{6}", maxLength: 6, inputMode: "numeric", autocomplete: "one-time-code" })}<div class="form-actions"><button type="button" class="button button-soft" data-close-modal>Cancel</button><button type="submit" class="button button-danger">Verify and turn off</button></div></form>`);
      } catch (error) {
        notify(`Could not verify the authenticator: ${error.message}`, "error");
      }
      break;
    }
    case "admin-signout-all":
      if (confirmAction("Sign out this administrator account from all devices?")) {
        try {
          const { error } = await supabaseClient.client.auth.signOut({ scope: "global" });
          if (error) throw error;
          window.location.replace("auth.html?mode=login");
        } catch (error) {
          notify(`Could not sign out all devices: ${error.message}`, "error");
        }
      }
      break;
    case "admin-export-data":
      try {
        const data = await supabaseClient.getPrivacyExport(currentUser.id);
        const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = `skill-up-admin-data-${day(0)}.json`;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 0);
        notify("Your administrator data export has been downloaded.");
      } catch (error) {
        notify(`Could not export administrator data: ${error.message}`, "error");
      }
      break;
    case "admin-request-export":
    case "admin-request-correction":
    case "admin-request-restriction":
    case "admin-request-concern":
    case "admin-request-deletion": {
      const requestType = ({
        "admin-request-export": "data_export",
        "admin-request-correction": "correction",
        "admin-request-restriction": "restriction",
        "admin-request-concern": "privacy_concern",
        "admin-request-deletion": "account_deletion"
      })[action];
      const title = ({
        data_export: "Request data export",
        correction: "Request data correction",
        restriction: "Request processing restriction",
        privacy_concern: "Report a privacy concern",
        account_deletion: "Request account deletion"
      })[requestType];
      const confirmation = requestType === "account_deletion" ? field("Type DELETE to confirm your request", "confirmation", "", { required: true }) : "";
      openModal(title, `<p class="security-help">Your request is recorded for review. It does not automatically change or delete account data.</p><form data-form="admin-privacy-request" data-type="${requestType}">${field("Details", "details", "", { type: "textarea", full: true, required: requestType !== "data_export" })}${confirmation}<div class="form-actions"><button type="button" class="button button-soft" data-close-modal>Cancel</button><button type="submit" class="button button-primary">Submit request</button></div></form>`);
      break;
    }
    case "admin-password-recovery":
      try {
        const redirectTo = new URL("auth.html?mode=recovery", window.location.href).href;
        const { error } = await supabaseClient.client.auth.resetPasswordForEmail(currentUser.email, { redirectTo });
        if (error) throw error;
        notify("Password recovery instructions were sent to your account email.");
      } catch (error) {
        notify(`Could not send password recovery instructions: ${error.message}`, "error");
      }
      break;
    case "refresh-privacy-requests":
      await refreshPrivacyRequests();
      break;
    case "privacy-review":
    case "privacy-complete":
    case "privacy-decline": {
      if (!privacyRequest) {
        notify("This privacy request is no longer available. Refresh the list.", "error");
        return;
      }
      const status = action === "privacy-review" ? "In review" : action === "privacy-complete" ? "Completed" : "Declined";
      if (action === "privacy-decline" && !confirmAction("Decline this privacy request?")) return;
      if (action === "privacy-complete" && privacyRequest.request_type === "account_deletion" &&
          !confirmAction("Confirm the deletion has been completed outside this dashboard? This status change does not delete the account.")) return;
      try {
        const { error } = await supabaseClient.client.from("privacy_requests")
          .update({ status, updated_at: new Date().toISOString() })
          .eq("id", id)
          .select("id")
          .single();
        if (error) throw error;
        await refreshPrivacyRequests();
        notify(`Privacy request marked ${status.toLowerCase()}.`);
      } catch (error) {
        notify(`Could not update the privacy request: ${error.message}`, "error");
      }
      break;
    }
    case "refresh-dashboard": refreshDashboard(); break;
    case "add-course":
      notify("Courses are created from Dropbox folders. Add a folder and select Sync Dropbox.", "error");
      break;
    case "add-category": formModal("Add course category", "category", "", field("Category name", "name", "", { required: true, full: true }), "Add category"); break;
    case "edit-course": if (course) formModal("Edit course", "course", id, courseForm(course)); break;
    case "course-details": if (course) courseDetails(course); break;
    case "toggle-course":
      if (course) commit(() => { course.status = course.status === "Published" ? "Draft" : "Published"; addAudit(`${course.title} ${course.status === "Published" ? "published" : "unpublished"}`); }, `Course ${course.status === "Published" ? "published" : "unpublished"}.`);
      break;
    case "archive-course":
      if (course?.status === "Archived" && state.payments.some((item) => item.courseId === id)) {
        notify("This course has enrollment records and cannot be deleted. Keep it archived to preserve learner data.", "error");
      } else if (course && confirmAction(course.status === "Archived" ? "Permanently delete this archived course? This cannot be undone." : "Archive this course? Existing learner enrollments will be preserved.")) {
        if (course.status === "Archived") commit(() => { state.courses = state.courses.filter((item) => item.id !== id); addAudit(`Course removed: ${course.title}`); }, "Course removed from this browser.");
        else commit(() => { course.status = "Archived"; addAudit(`Course archived: ${course.title}`); }, "Course archived.");
      }
      break;
    case "student-details": if (student) studentDetails(student); break;
    case "delete-learner":
      if (!student || student.source !== "supabase") {
        notify("Only registered learner accounts can be deleted.", "error");
        break;
      }
      if (!confirmAction(`Permanently delete ${student.name || student.email}'s learner account? This cannot be undone and removes the account's saved data.`)) break;
      try {
        await supabaseClient.deleteLearnerAccount(student.id);
        state.students = state.students.filter((item) => item.id !== student.id);
        persistedState = JSON.parse(JSON.stringify(state));
        render();
        try {
          const [remoteAdmin, learnerWorkspaces] = await Promise.all([
            supabaseClient.loadWorkspace("admin"),
            supabaseClient.loadLearnerWorkspaces()
          ]);
          state = await readData(remoteAdmin || initialState(), learnerWorkspaces);
          persistedState = JSON.parse(JSON.stringify(state));
          render();
          notify(`Learner account for ${student.email} deleted.`);
        } catch (refreshError) {
          notify(`Learner account deleted, but the dashboard could not refresh: ${refreshError.message}`, "error");
        }
      } catch (error) {
        notify(`Could not delete learner account: ${error.message}`, "error");
      }
      break;
    case "refund-payment":
      if (payment && confirmAction(`Mark this payment as refunded? This revokes ${payment.plan === "bundle" ? "all-course" : "course"} access but does not process a Paystack refund.`)) {
        const saved = commit(() => {
          payment.status = "Refunded";
          addAudit(`Enrollment marked refunded: ${payment.id}`);
        }, "Enrollment status updated. No payment refund was processed.");
        if (saved) {
          try {
            if (payment.userId) {
              const { error: accessError } = payment.plan === "bundle"
                ? await supabaseClient.client.from("course_bundle_access")
                  .update({ status: "revoked", updated_at: new Date().toISOString() })
                  .eq("user_id", payment.userId)
                  .eq("payment_reference", payment.id)
                : await supabaseClient.client.from("course_access")
                  .update({ status: "revoked", updated_at: new Date().toISOString() })
                  .eq("user_id", payment.userId)
                  .eq("course_id", payment.courseId)
                  .eq("payment_reference", payment.id);
              if (accessError) throw accessError;
              const { error: paymentError } = await supabaseClient.client.from("course_payments")
                .update({ status: "refunded" })
                .eq("reference", payment.id)
                .eq("user_id", payment.userId);
              if (paymentError) throw paymentError;
            }
            if (payment.plan !== "bundle") {
              await updateLearnerEnrollment(payment.userId, payment.courseId, "Refunded", payment);
            }
          } catch (error) {
            notify(`Enrollment was updated, but learner access could not be synced: ${error.message}`, "error");
            break;
          }
          try {
            const { error } = await supabaseClient.client.rpc("reverse_referral_conversion", { p_payment_id: payment.id });
            if (error) throw error;
          } catch (error) {
            notify(`Course access was revoked, but the referral commission could not be reversed: ${error.message}`, "error");
          }
        }
      }
      break;
    case "export-payments":
      exportCsv("skill-up-demo-financial-report.csv", ["Transaction ID", "Student", "Course", "Amount", "Currency", "Gateway fee", "Method", "Date", "Status"], state.payments.map((item) => [item.id, studentName(item.studentId), courseName(item.courseId), item.amount, item.currency || "NGN", item.fee, item.method, item.date, item.status]));
      break;
    case "export-students":
      exportCsv("skill-up-demo-students.csv", ["Student ID", "Name", "Email", "Joined", "Status", "Courses", "Progress"], state.students.map((item) => [item.id, item.name, item.email, item.joined, item.status, item.courses.map(courseName).join("; "), `${item.progress}%`]));
      break;
    case "export-report":
      exportCsv("skill-up-demo-dashboard.csv", ["Metric", "Value"], [["Registered students", state.students.length], ["Active students", state.students.filter((item) => item.status === "Active").length], ["Published courses", state.courses.filter((item) => item.status === "Published").length], ["Successful payments", state.payments.filter((item) => item.status === "Successful").length], ["Successful payment totals by currency", paymentTotalsLabel(state.payments.filter((item) => item.status === "Successful"))], ["Referral registrations", referralAdminSummary?.partners.reduce((sum, item) => sum + (Number(item.referrals) || 0), 0) || 0], ["Referral conversions", referralAdminSummary?.partners.reduce((sum, item) => sum + (Number(item.conversions) || 0), 0) || 0], ["Referral commissions NGN", referralAdminSummary?.partners.reduce((sum, item) => sum + (Number(item.commission) || 0), 0) || 0]]);
      break;
    case "set-referral-rate":
      formModal("Set referral commission rate", "referral-rate", "", field("Commission rate (%)", "rate", referralAdminSummary?.rate ?? 20, { type: "number", min: 0, max: 100, required: true }), "Save rate");
      break;
    case "refresh-referrals":
      referralAdminSummary = null;
      referralAdminError = "";
      void ensureReferralAdminSummary();
      break;
    case "pay-referral-withdrawal":
    case "reject-referral-withdrawal": {
      const status = action === "pay-referral-withdrawal" ? "paid" : "rejected";
      const message = status === "paid"
        ? "Confirm that you have completed the bank transfer before marking this request paid."
        : "Reject this withdrawal request? Its reserved amount will return to the learner's available balance.";
      if (!confirmAction(message)) break;
      try {
        await supabaseClient.reviewReferralWithdrawal(id, status);
        await refreshReferralAdminSummary();
        render();
        notify(status === "paid" ? "Withdrawal marked paid." : "Withdrawal rejected and balance released.");
      } catch (error) {
        notify(`Could not update the withdrawal request: ${error.message}`, "error");
      }
      break;
    }
    case "add-session": formModal("Schedule mentorship session", "session", "", sessionForm(), "Schedule session"); break;
    case "edit-mentorship-program": formModal("Mentorship programme flyer", "mentorship-program", "", mentorshipProgramForm(), "Save programme"); break;
    case "delete-mentorship-flyer":
      if (state.mentorshipProgram.flyer && confirmAction("Delete the mentorship programme flyer and hide the programme from learner dashboards?")) {
        commit(() => {
          state.mentorshipProgram.flyer = "";
          state.mentorshipProgram.status = "Draft";
          addAudit(`Mentorship programme flyer removed: ${state.mentorshipProgram.title}`);
        }, "Mentorship flyer deleted and programme unpublished.");
      }
      break;
    case "add-review": formModal("Add student question or assignment", "review", "", reviewForm(), "Add to review queue"); break;
    case "review-submission": {
      const review = state.reviews.find((item) => item.id === id);
      if (review) {
        const isQuestion = review.type === "Question";
        openModal(isQuestion ? "Respond to student question" : "Review assignment", `<div class="detail-grid"><div class="detail-cell"><span>Student</span><strong>${escapeHTML(review.student)}</strong></div><div class="detail-cell"><span>Course</span><strong>${escapeHTML(review.course)}</strong></div><div class="detail-cell"><span>Type</span><strong>${escapeHTML(review.type)}</strong></div><div class="detail-cell"><span>Submitted</span><strong>${dateLabel(review.submitted)}</strong></div></div><div class="detail-block"><h3>${escapeHTML(review.title)}</h3><p>${escapeHTML(review.feedback || "Sample submission. Attachments are not connected in this prototype.")}</p></div><form data-form="review-feedback" data-id="${review.id}">${field("Mentor feedback / response", "feedback", review.feedback || "", { type: "textarea", full: true, required: true, rows: 5 })}<div class="form-actions"><button type="button" class="button button-soft" data-close-modal>Close</button><button type="submit" class="button button-primary">Save feedback</button></div></form>`);
      }
      break;
    }
    case "complete-session":
      if (session) {
        try {
          if (session.source === "learner") await updateLearnerSession(session);
          commit(() => { session.status = "Completed"; addAudit(`Mentorship session completed: ${session.title}`); }, "Session marked completed.");
        } catch (error) { notify(`Could not update the session: ${error.message}`, "error"); }
      }
      break;
    case "delete-session":
      if (session && confirmAction(`Remove the session "${session.title}"?`)) {
        try {
          if (session.source === "learner") await updateLearnerSession(session, true);
          commit(() => { state.sessions = state.sessions.filter((item) => item.id !== id); addAudit(`Session removed: ${session.title}`); }, "Session removed.");
        } catch (error) { notify(`Could not remove the session: ${error.message}`, "error"); }
      }
      break;
    case "add-job": formModal("Add career opportunity", "job", "", jobForm(), "Save opportunity"); break;
    case "edit-job": if (job) formModal("Edit career opportunity", "job", id, jobForm(job)); break;
    case "toggle-job":
      if (job) commit(() => { job.status = job.status === "Published" ? "Draft" : "Published"; addAudit(`Opportunity ${job.status.toLowerCase()}: ${job.title}`); }, `Opportunity ${job.status.toLowerCase()}.`);
      break;
    case "delete-job":
      if (job && confirmAction(`Delete "${job.title}"?`)) commit(() => { state.jobs = state.jobs.filter((item) => item.id !== id); addAudit(`Opportunity deleted: ${job.title}`); }, "Opportunity deleted.");
      break;
    case "add-resource": formModal("Add career resource", "resource", "", resourceForm(), "Save resource"); break;
    case "edit-resource": {
      const resource = state.resources.find((item) => item.id === id);
      if (resource) formModal("Edit career resource", "resource", id, resourceForm(resource));
      break;
    }
    case "toggle-resource": {
      const resource = state.resources.find((item) => item.id === id);
      if (resource) commit(() => { resource.status = resource.status === "Published" ? "Draft" : "Published"; addAudit(`Career resource ${resource.status.toLowerCase()}: ${resource.title}`); }, `Resource ${resource.status.toLowerCase()}.`);
      break;
    }
    case "delete-resource": {
      const resource = state.resources.find((item) => item.id === id);
      if (resource && confirmAction(`Delete the resource "${resource.title}"?`)) commit(() => { state.resources = state.resources.filter((item) => item.id !== id); addAudit(`Career resource deleted: ${resource.title}`); }, "Career resource deleted.");
      break;
    }
    case "add-faq": formModal("Add FAQ", "faq", "", faqForm(), "Add FAQ"); break;
    case "edit-faq": if (faq) formModal("Edit FAQ", "faq", id, faqForm(faq)); break;
    case "toggle-faq":
      if (faq) commit(() => { faq.status = faq.status === "Published" ? "Draft" : "Published"; addAudit(`FAQ ${faq.status.toLowerCase()}: ${faq.question}`); }, `FAQ ${faq.status.toLowerCase()}.`);
      break;
    case "delete-faq":
      if (faq && confirmAction("Delete this FAQ from local content records?")) commit(() => { state.faqs = state.faqs.filter((item) => item.id !== id); addAudit(`FAQ deleted: ${faq.question}`); }, "FAQ deleted.");
      break;
    case "edit-homepage":
      formModal("Edit homepage content", "homepage", "", field("Hero headline", "headline", state.siteContent.headline, { full: true, required: true }) + field("Announcement banner", "announcement", state.siteContent.announcement, { full: true, placeholder: "Leave blank to hide the banner" }) + field("Banner image URL", "bannerUrl", state.siteContent.bannerUrl || "", { type: "url", full: true, placeholder: "https://…" }) + field("Contact email", "contactEmail", state.siteContent.contactEmail, { type: "email", required: true }), "Save homepage content");
      break;
    case "edit-legal":
      formModal("Edit privacy & legal content", "legal", "", [
        field("Privacy policy", "privacyPolicy", state.siteContent.privacyPolicy, { type: "textarea", full: true, rows: 6 }),
        field("Terms of service", "terms", state.siteContent.terms, { type: "textarea", full: true, rows: 6 }),
        field("Cookie policy", "cookiePolicy", state.siteContent.cookiePolicy, { type: "textarea", full: true, rows: 4 }),
        field("Data processing policy", "dataProcessingPolicy", state.siteContent.dataProcessingPolicy, { type: "textarea", full: true, rows: 4 }),
        field("Data retention policy", "dataRetentionPolicy", state.siteContent.dataRetentionPolicy, { type: "textarea", full: true, rows: 4 }),
        field("Data protection contact (DPO)", "dpoContact", state.siteContent.dpoContact, { full: true, placeholder: "Email address or contact instructions" })
      ].join(""), "Save legal content");
      break;
    case "add-testimonial": formModal("Add testimonial", "testimonial", "", testimonialForm(), "Save testimonial"); break;
    case "edit-testimonial": {
      const testimonial = state.testimonials.find((item) => item.id === id);
      if (testimonial) formModal("Edit testimonial", "testimonial", id, testimonialForm(testimonial));
      break;
    }
    case "toggle-testimonial": {
      const testimonial = state.testimonials.find((item) => item.id === id);
      if (testimonial) commit(() => { testimonial.status = testimonial.status === "Published" ? "Draft" : "Published"; addAudit(`Testimonial ${testimonial.status.toLowerCase()}: ${testimonial.name}`); }, `Testimonial ${testimonial.status.toLowerCase()}.`);
      break;
    }
    case "delete-testimonial": {
      const testimonial = state.testimonials.find((item) => item.id === id);
      if (testimonial && confirmAction(`Delete testimonial from ${testimonial.name}?`)) commit(() => { state.testimonials = state.testimonials.filter((item) => item.id !== id); addAudit(`Testimonial deleted: ${testimonial.name}`); }, "Testimonial deleted.");
      break;
    }
    case "announcement": formModal("Draft announcement", "announcement", "", field("Announcement title", "title", "", { required: true }) + field("Message", "message", "", { type: "textarea", full: true, required: true, rows: 5 }) + `<div class="inline-note full">Draft only. Email sending is not configured.</div>`, "Save draft"); break;
    default: break;
  }
}

function sessionForm(session = {}) {
  const mentors = [...new Set([...state.courses.map((course) => course.instructor).filter(Boolean), session.mentor].filter(Boolean))];
  const students = ["Group session", ...state.students.map((student) => student.name)];
  return [
    field("Session title", "title", session.title || "", { required: true, full: true }),
    field("Mentor", "mentor", session.mentor || mentors[0], { type: "select", choices: mentors }),
    field("Student / group", "student", session.student || students[0], { type: "select", choices: students }),
    field("Session type", "type", session.type || "1:1 mentorship", { type: "select", choices: ["1:1 mentorship", "Live training", "Assignment review", "Group Q&A"] }),
    field("Date", "date", session.date || day(1), { type: "date", required: true }),
    field("Time", "time", session.time || "14:00", { type: "time", required: true }),
    field("Meeting link", "link", session.link || "", { type: "url", full: true, placeholder: "https://…" })
  ].join("");
}

function mentorshipProgramForm(program = state.mentorshipProgram) {
  return [
    field("Programme title", "title", program.title || "", { required: true, full: true }),
    field("Description", "description", program.description || "", { type: "textarea", full: true, rows: 3 }),
    field("Flyer image", "flyerFile", "", { type: "file", full: true, accept: ".jpg,.jpeg,.png,.webp", help: "Upload a JPG, PNG or WebP image up to 1 MB." }),
    program.flyer ? field("Remove current flyer", "removeFlyer", false, { type: "checkbox", full: true }) : "",
    field("Join link (HTTPS)", "joinLink", program.joinLink || "", { type: "url", full: true, required: true, placeholder: "https://…" }),
    field("Visibility", "status", program.status || "Draft", { type: "select", choices: ["Draft", "Published"], full: true })
  ].join("");
}

function jobForm(job = {}) {
  return [
    field("Opportunity title", "title", job.title || "", { required: true }),
    field("Organization", "company", job.company || "", { required: true }),
    field("Opportunity type", "type", job.type || "Remote role", { type: "select", choices: ["Remote role", "Freelance", "Internship", "External listing"] }),
    field("Location / work mode", "location", job.location || "Remote", { required: true }),
    field("Application link", "link", job.link || "", { type: "url", full: true, required: true }),
    field("Verification", "verified", job.verified === false ? "External listing" : "Verified", { type: "select", choices: ["Verified", "External listing"], full: true }),
    field("Status", "status", job.status || "Draft", { type: "select", choices: ["Draft", "Published"] })
  ].join("");
}

function faqForm(faq = {}) {
  return field("Question", "question", faq.question || "", { required: true, full: true })
    + field("Answer", "answer", faq.answer || "", { type: "textarea", full: true, required: true, rows: 5 })
    + field("Status", "status", faq.status || "Draft", { type: "select", choices: ["Draft", "Published"], full: true });
}

function resourceForm(resource = {}) {
  return field("Resource title", "title", resource.title || "", { full: true, required: true })
    + field("Category", "category", resource.category || "CV template", { type: "select", choices: ["CV template", "Interview preparation", "Application guide", "Career resource"] })
    + field("Status", "status", resource.status || "Draft", { type: "select", choices: ["Draft", "Published"] })
    + field("Resource link", "link", resource.link || "", { type: "url", full: true, required: true, placeholder: "https://…" });
}

function testimonialForm(testimonial = {}) {
  return field("Learner name", "name", testimonial.name || "", { required: true })
    + field("Learner role", "role", testimonial.role || "", { required: true })
    + field("Testimonial", "quote", testimonial.quote || "", { type: "textarea", full: true, rows: 4, required: true })
    + field("Status", "status", testimonial.status || "Draft", { type: "select", choices: ["Draft", "Published"], full: true });
}

function reviewForm() {
  return field("Submission type", "type", "Assignment", { type: "select", choices: ["Assignment", "Question"] })
    + field("Student", "student", state.students[0]?.name || "", { type: "select", choices: state.students.map((student) => student.name), required: true })
    + field("Course", "course", state.courses[0]?.title || "", { type: "select", choices: state.courses.map((course) => course.title), required: true })
    + field("Title / question", "title", "", { full: true, required: true })
    + field("Submission details", "feedback", "", { type: "textarea", full: true, rows: 4, placeholder: "Optional context. File uploads are not connected." });
}

async function handleFormSubmit(form) {
  const values = Object.fromEntries(new FormData(form).entries());
  const kind = form.dataset.form;
  const id = form.dataset.id;
  const existing = (list) => list.find((item) => item.id === id);

  if (kind === "admin-password") {
    if (String(values.password).length < 8 || values.password !== values.confirmation) {
      notify(values.password !== values.confirmation ? "The new passwords do not match." : "Use at least eight characters for your password.", "error");
      return;
    }
    try {
      const { error } = await supabaseClient.client.auth.updateUser({ password: String(values.password) });
      if (error) throw error;
      closeModal();
      notify("Administrator password updated.");
    } catch (error) {
      notify(`Could not update the administrator password: ${error.message}`, "error");
    }
    return;
  }
  if (kind === "admin-mfa-verify") {
    const mfa = supabaseClient.client.auth.mfa;
    const factorId = form.dataset.factor;
    try {
      let challengeId = form.dataset.challenge;
      if (!challengeId) {
        const { data, error } = await mfa.challenge({ factorId });
        if (error) throw error;
        challengeId = data.id;
      }
      const { error } = await mfa.verify({ factorId, challengeId, code: String(values.code).trim() });
      if (error) throw error;
      if (form.dataset.purpose === "remove") {
        const { error: removeError } = await mfa.unenroll({ factorId });
        if (removeError) throw removeError;
      }
      adminPendingMfaFactor = null;
      await refreshAdminSecurity();
      closeModal();
      render();
      notify(form.dataset.purpose === "remove" ? "Administrator two-factor authentication turned off." : "Administrator two-factor authentication enabled.");
    } catch (error) {
      notify(`Could not verify the authenticator code: ${supabaseClient.formatAuthenticatorError(error)}`, "error");
    }
    return;
  }
  if (kind === "admin-privacy-request") {
    const requestType = form.dataset.type;
    if (requestType === "account_deletion" && values.confirmation !== "DELETE") {
      notify("Type DELETE to confirm your account deletion request.", "error");
      return;
    }
    try {
      const { error } = await supabaseClient.client.from("privacy_requests").insert({
        user_id: currentUser.id,
        request_type: requestType,
        details: String(values.details || "").trim()
      });
      if (error) throw error;
      closeModal();
      await refreshPrivacyRequests();
      notify("Your privacy request was submitted.");
    } catch (error) {
      notify(`Could not submit your privacy request: ${error.message}`, "error");
    }
    return;
  }

  if (kind === "course") {
    const current = existing(state.courses);
    if (!current) {
      notify("Courses are created from Dropbox folders and cannot be added manually.", "error");
      return;
    }
    const thumbnailFile = form.querySelector('[name="thumbnailFile"]').files[0];
    if (thumbnailFile && (!thumbnailFile.type.startsWith("image/") || thumbnailFile.size > 1024 * 1024)) {
      notify("Choose an image file under 1 MB to fit local browser storage.", "error");
      return;
    }
    const moduleEntries = [];
    for (const row of form.querySelectorAll("[data-course-module-row]")) {
      const title = row.querySelector("[data-module-title]").value.trim();
      const file = row.querySelector("[data-module-file]").files[0] || null;
      const originalIndex = Number(row.dataset.moduleIndex);
      const sourceIndex = row.dataset.originalIndex === "" ? null : Number(row.dataset.originalIndex);
      const oldMaterial = current?.moduleMaterials?.[originalIndex] || null;
      const removeExisting = Boolean(row.querySelector("[data-remove-material]")?.checked);
      if (file) {
        const maximumSize = file.type === "application/pdf" ? COURSE_PDF_LIMIT : COURSE_VIDEO_LIMIT;
        if (!COURSE_MATERIAL_TYPES.has(file.type) || file.size > maximumSize) {
          notify(file.type === "application/pdf"
            ? "Choose a PDF under 25 MB."
            : "Choose an MP4, MOV or WebM video under 512 MB.", "error");
          return;
        }
        if (!title) {
          notify("Add a module title before attaching a file.", "error");
          return;
        }
      }
      if (title) moduleEntries.push({ title, file, oldMaterial, removeExisting, sourceIndex, row });
    }

    const save = async (uploadedImage = "") => {
      const courseId = current?.id || `CRS-${Date.now()}`;
      if (!/^[a-zA-Z0-9_-]+$/.test(courseId)) {
        notify("This course has an invalid ID for lesson uploads.", "error");
        return;
      }
      const courseData = {
        title: values.title.trim(), category: values.category, price: 0,
        instructor: COURSE_INSTRUCTOR, status: "Published", featured: values.featured === "true", thumbnail: uploadedImage || values.thumbnail.trim(),
        banner: values.banner.trim(), description: values.description.trim(), introduction: values.introduction.trim(),
        objectives: values.objectives.trim(), modules: moduleEntries.map((module) => module.title).join("\n"),
        materials: values.materials.trim(), assignments: values.assignments.trim(), quizzes: values.quizzes.trim(),
        requirements: values.requirements.trim()
      };
      if (!courseData.title || !courseData.instructor || !courseData.description) {
        notify("Complete the required course fields.", "error");
        return;
      }
      const oldModuleCount = window.skillUpCourseUtils.normalizeModules(current?.modules).length;
      const moduleLayoutChanged = Boolean(current && (
        moduleEntries.length !== oldModuleCount ||
        moduleEntries.some((module, index) => module.sourceIndex !== index)
      ));
      const moduleIndexMap = new Map(moduleEntries
        .map((module, index) => [module.sourceIndex, index])
        .filter(([sourceIndex]) => Number.isInteger(sourceIndex) && sourceIndex >= 0 && sourceIndex < oldModuleCount));
      const submitButton = form.querySelector('button[type="submit"]');
      submitButton.disabled = true;
      submitButton.textContent = "Uploading…";
      const uploadedPaths = [];
      try {
        const moduleMaterials = [];
        const uploadModuleMaterial = async (module) => {
          if (module.file) {
            const uploadStatus = module.row.querySelector("[data-module-upload-status]");
            const safeFileName = module.file.name.split(/[\\/]/).pop()
              .replace(/[^a-zA-Z0-9._-]/g, "-")
              .slice(-120) || "lesson-material";
            const path = `${courseId}/${uniqueUploadId()}-${safeFileName}`;
            uploadedPaths.push(path);
            uploadStatus.textContent = `Uploading ${module.file.type === "application/pdf" ? "PDF" : "video"} to Supabase…`;
            const storedPath = await supabaseClient.uploadCourseMaterial(path, module.file);
            uploadStatus.textContent = "File uploaded to Supabase.";
            return {
              provider: "supabase",
              path: storedPath,
              fileName: module.file.name,
              mimeType: module.file.type,
              size: module.file.size
            };
          }
          return module.removeExisting ? null : module.oldMaterial;
        };
        for (let offset = 0; offset < moduleEntries.length; offset += COURSE_MATERIAL_UPLOAD_CONCURRENCY) {
          const batch = moduleEntries.slice(offset, offset + COURSE_MATERIAL_UPLOAD_CONCURRENCY);
          const results = await Promise.allSettled(batch.map(uploadModuleMaterial));
          const failure = results.find((result) => result.status === "rejected");
          if (failure) throw failure.reason;
          moduleMaterials.push(...results.map((result) => result.value));
        }
        courseData.moduleMaterials = moduleMaterials;
        const oldMaterials = current?.moduleMaterials || [];
        const oldPaths = oldMaterials
          .map((material) => material?.path)
          .filter((path) => path && !moduleMaterials.some((material) => material?.path === path));
        Object.assign(current, courseData);
        if (!state.categories.includes(courseData.category)) state.categories.push(courseData.category);
        addAudit(`${current ? "Course updated" : "Course created"}: ${courseData.title}`);
        render();
        const saved = await persist(current ? "Course changes saved." : "Course created.");
        if (!saved) {
          try {
            await removeUnreferencedCourseMedia(uploadedPaths);
          } catch (cleanupError) {
            notify(`Course sync failed and the new uploads could not be safely cleaned up: ${cleanupError.message}`, "error");
          }
          return;
        }
        if (moduleLayoutChanged) {
          try {
            await remapLearnerCourseProgress(courseId, moduleIndexMap, moduleEntries.length);
          } catch (progressError) {
            notify(`Course saved, but learner progress could not be aligned: ${progressError.message}`, "error");
          }
        }
        closeModal();
        if (oldPaths.length) {
          try {
            const deleted = await removeUnreferencedCourseMedia(oldPaths);
            const deletedCount = deleted.deletedPaths;
            if (deletedCount) notify(`${deletedCount} replaced lesson file${deletedCount === 1 ? "" : "s"} deleted.`);
          } catch (cleanupError) {
            notify(`The course was saved, but a replaced lesson file could not be deleted: ${cleanupError.message}`, "error");
          }
        }
      } catch (error) {
        try {
          await removeUnreferencedCourseMedia(uploadedPaths);
        } catch (cleanupError) {
          notify(`Upload failed and an incomplete upload could not be removed: ${cleanupError.message}`, "error");
        }
        notify(`Could not upload lesson material: ${error.message}`, "error");
      } finally {
        if (submitButton.isConnected) {
          submitButton.disabled = false;
          submitButton.textContent = current ? "Save changes" : "Create course";
        }
      }
    };
    if (thumbnailFile) {
      const reader = new FileReader();
      reader.addEventListener("load", () => { void save(String(reader.result)); });
      reader.addEventListener("error", () => notify("Could not read this image file.", "error"));
      reader.readAsDataURL(thumbnailFile);
    } else await save();
    return;
  }
  if (kind === "mentorship-program") {
    const file = form.querySelector('[name="flyerFile"]').files[0];
    const allowedImageTypes = ["image/jpeg", "image/png", "image/webp"];
    if (file && (!allowedImageTypes.includes(file.type) || file.size > 1024 * 1024)) {
      notify("Choose a JPG, PNG or WebP image under 1 MB.", "error");
      return;
    }
    let joinUrl;
    try {
      joinUrl = new URL(values.joinLink.trim());
    } catch {
      notify("Enter a valid HTTPS join link.", "error");
      return;
    }
    if (joinUrl.protocol !== "https:" || joinUrl.username || joinUrl.password) {
      notify("The mentorship join link must use HTTPS.", "error");
      return;
    }
    const save = (uploadedFlyer = "") => {
      const flyer = uploadedFlyer || (values.removeFlyer === "true" ? "" : state.mentorshipProgram.flyer || "");
      const program = {
        title: values.title.trim(),
        description: values.description.trim(),
        flyer,
        joinLink: joinUrl.href,
        status: values.status
      };
      if (!program.title || (program.status === "Published" && !program.flyer)) {
        notify("Add a title and flyer before publishing the mentorship programme.", "error");
        return;
      }
      if (commit(() => {
        state.mentorshipProgram = program;
        addAudit(`Mentorship programme ${program.status.toLowerCase()}: ${program.title}`);
      }, "Mentorship programme saved.")) closeModal();
    };
    if (file) {
      const reader = new FileReader();
      reader.addEventListener("load", () => save(String(reader.result)));
      reader.addEventListener("error", () => notify("Could not read this flyer image.", "error"));
      reader.readAsDataURL(file);
    } else save();
    return;
  }
  if (kind === "session") {
    const sessionData = { title: values.title.trim(), mentor: values.mentor, student: values.student, type: values.type, date: values.date, time: values.time, link: values.link.trim(), status: "Scheduled" };
    if (!sessionData.title || !sessionData.date || !sessionData.time) { notify("Complete the required session details.", "error"); return; }
    if (commit(() => { state.sessions.unshift({ ...sessionData, id: `MNT-${Date.now()}` }); addAudit(`Mentorship session scheduled: ${sessionData.title}`); }, "Session saved.")) closeModal();
    return;
  }
  if (kind === "job") {
    const current = existing(state.jobs);
    const jobData = { title: values.title.trim(), company: values.company.trim(), type: values.type, location: values.location.trim(), link: values.link.trim(), verified: values.verified === "Verified", status: values.status, date: current?.date || day(0) };
    if (!jobData.title || !jobData.company || !jobData.location || !jobData.link) { notify("Complete the required opportunity fields.", "error"); return; }
    if (jobData.status === "Published" && !jobData.verified && !confirmAction("This is an external listing and is not marked verified. Clearly label it as external when published. Continue?")) return;
    if (commit(() => { if (current) Object.assign(current, jobData); else state.jobs.unshift({ ...jobData, id: `JOB-${Date.now()}` }); addAudit(`${current ? "Opportunity updated" : "Opportunity added"}: ${jobData.title}`); }, "Opportunity saved.")) closeModal();
    return;
  }
  if (kind === "faq") {
    const current = existing(state.faqs);
    const faqData = { question: values.question.trim(), answer: values.answer.trim(), status: values.status };
    if (!faqData.question || !faqData.answer) { notify("Enter both a question and an answer.", "error"); return; }
    if (commit(() => { if (current) Object.assign(current, faqData); else state.faqs.unshift({ ...faqData, id: `FAQ-${Date.now()}` }); addAudit(`${current ? "FAQ updated" : "FAQ added"}: ${faqData.question}`); }, "FAQ saved.")) closeModal();
    return;
  }
  if (kind === "category") {
    const name = values.name.trim();
    if (!name) { notify("Enter a category name.", "error"); return; }
    if (state.categories.some((category) => category.toLowerCase() === name.toLowerCase())) { notify("That category already exists.", "error"); return; }
    if (commit(() => { state.categories.push(name); addAudit(`Course category added: ${name}`); }, "Course category added.")) closeModal();
    return;
  }
  if (kind === "resource") {
    const current = existing(state.resources);
    const resourceData = { title: values.title.trim(), category: values.category, link: values.link.trim(), status: values.status };
    if (!resourceData.title || !resourceData.link) { notify("Complete the resource title and link.", "error"); return; }
    if (commit(() => { if (current) Object.assign(current, resourceData); else state.resources.unshift({ ...resourceData, id: `RES-${Date.now()}` }); addAudit(`Career resource ${current ? "updated" : "added"}: ${resourceData.title}`); }, "Career resource saved.")) closeModal();
    return;
  }
  if (kind === "testimonial") {
    const current = existing(state.testimonials);
    const item = { name: values.name.trim(), role: values.role.trim(), quote: values.quote.trim(), status: values.status };
    if (!item.name || !item.role || !item.quote) { notify("Complete the testimonial fields.", "error"); return; }
    if (commit(() => { if (current) Object.assign(current, item); else state.testimonials.unshift({ ...item, id: `TST-${Date.now()}` }); addAudit(`Testimonial ${current ? "updated" : "added"}: ${item.name}`); }, "Testimonial saved locally.")) closeModal();
    return;
  }
  if (kind === "homepage") {
    const content = { ...state.siteContent, headline: values.headline.trim(), announcement: values.announcement.trim(), bannerUrl: values.bannerUrl.trim(), contactEmail: values.contactEmail.trim() };
    if (!content.headline || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(content.contactEmail)) { notify("Enter a homepage headline and valid contact email.", "error"); return; }
    if (commit(() => { state.siteContent = content; addAudit("Homepage copy updated locally"); }, "Homepage content saved locally.")) closeModal();
    return;
  }
  if (kind === "legal") {
    if (commit(() => {
      ["privacyPolicy", "terms", "cookiePolicy", "dataProcessingPolicy", "dataRetentionPolicy", "dpoContact"].forEach((key) => {
        state.siteContent[key] = String(values[key] || "").trim();
      });
      addAudit("Privacy and legal content updated");
    }, "Privacy and legal content saved.")) closeModal();
    return;
  }
  if (kind === "referral-rate") {
    const rate = Number(values.rate);
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) { notify("Enter a commission rate from 0 to 100.", "error"); return; }
    const { data, error } = await supabaseClient.client.rpc("set_referral_commission_rate", { p_rate: rate });
    if (error) { notify(`Could not update the referral rate: ${error.message}`, "error"); return; }
    try {
      await refreshReferralAdminSummary();
      closeModal();
      render();
      notify(`Referral commission rate set to ${Number(data)}%.`);
    } catch (refreshError) {
      referralAdminError = refreshError.message || "The referral rate was saved, but the summary could not be refreshed.";
      closeModal();
      render();
      notify(`The rate was saved, but referral data could not refresh: ${referralAdminError}`, "error");
    }
    return;
  }
  if (kind === "review-feedback") {
    const review = existing(state.reviews);
    if (!review || !values.feedback.trim()) { notify("Add feedback before saving this review.", "error"); return; }
    if (review.source === "learner" && review.userId) {
      let learnerData;
      try {
        learnerData = await supabaseClient.loadWorkspace(`learner:${review.userId}`);
      } catch (error) {
        notify(`Could not load the learner submission: ${error.message}`, "error");
        return;
      }
      if (!learnerData) { notify("The learner workspace for this submission no longer exists.", "error"); return; }
      if (review.type === "Question") {
        const question = (learnerData.questions || []).find((item) => item.id === review.questionId);
        if (!question) { notify("The learner question could not be found.", "error"); return; }
        question.answer = values.feedback.trim();
        question.status = "Answered";
      } else {
        const progress = learnerData.progress?.[review.courseId];
        if (!progress) { notify("The learner assignment could not be found.", "error"); return; }
        progress.feedback = values.feedback.trim();
        progress.feedbackDate = day(0);
      }
      try {
        await supabaseClient.saveWorkspace(`learner:${review.userId}`, learnerData);
      } catch (error) {
        notify(`Could not save feedback to the learner workspace: ${error.message}`, "error");
        return;
      }
    }
    if (commit(() => { review.feedback = values.feedback.trim(); review.status = review.type === "Question" ? "Responded" : "Reviewed"; addAudit(`${review.type} ${review.status.toLowerCase()}: ${review.title}`); }, "Feedback saved.")) closeModal();
    return;
  }
  if (kind === "review") {
    const student = state.students.find((item) => item.name === values.student);
    const course = state.courses.find((item) => item.title === values.course);
    if (!student || !course || !values.title.trim()) { notify("Complete the submission details.", "error"); return; }
    const type = values.type;
    if (commit(() => { state.reviews.unshift({ id: `REV-${Date.now()}`, type, title: values.title.trim(), student: student.name, course: course.title, submitted: day(0), status: type === "Question" ? "Pending response" : "Pending review", feedback: values.feedback.trim() }); addAudit(`${type} added to review queue: ${values.title.trim()}`); }, "Item added to the mentorship review queue.")) closeModal();
    return;
  }
  if (kind === "announcement") {
    if (!values.title.trim() || !values.message.trim()) { notify("Enter an announcement title and message.", "error"); return; }
    if (commit(() => { state.announcements.unshift({ id: `ANN-${Date.now()}`, title: values.title.trim(), body: values.message.trim(), date: day(0), status: "Published" }); addAudit(`Announcement published: ${values.title.trim()}`); }, "Announcement published to the website. No email was sent.")) closeModal();
    return;
  }
  if (kind === "admin") {
    const email = values.email.trim().toLowerCase();
    if (!values.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { notify("Enter a name and a valid email address.", "error"); return; }
    if (state.admins.some((admin) => admin.email.toLowerCase() === email)) { notify("An administrator record with that email already exists.", "error"); return; }
    if (commit(() => { state.admins.push({ id: `ADM-${Date.now()}`, name: values.name.trim(), email, role: values.role, status: "Active" }); addAudit(`Local administrator record added: ${email}`); }, "Administrator record added. No login account was created.")) closeModal();
  }
}

navButtons.forEach((button) => button.addEventListener("click", () => navigate(button.dataset.view)));
document.querySelector("#main-content").addEventListener("click", (event) => {
  const navigation = event.target.closest("[data-view]");
  if (navigation) {
    navigate(navigation.dataset.view);
    return;
  }
  const range = event.target.closest("[data-range]");
  if (range) {
    chartRange = range.dataset.range;
    render();
    return;
  }
  const actionElement = event.target.closest("[data-action]");
  if (actionElement) handleAction(actionElement.dataset.action, actionElement.dataset.id);
});

mainContent.addEventListener("input", (event) => {
  if (event.target.dataset.filter === "search") {
    activeFilters.search = event.target.value;
    const start = event.target.selectionStart;
    const current = event.target.value;
    render();
    const replacement = mainContent.querySelector('[data-filter="search"]');
    replacement?.focus();
    replacement?.setSelectionRange(start, start);
    if (replacement && replacement.value !== current) replacement.value = current;
  }
});

mainContent.addEventListener("change", (event) => {
  const preference = event.target.dataset.adminPrivacyPreference;
  if (preference) {
    const previousValue = adminPrivacyPreferences[preference];
    const nextValue = event.target.checked;
    event.target.disabled = true;
    void supabaseClient.savePrivacyPreferences(currentUser.id, {
      ...adminPrivacyPreferences,
      [preference]: nextValue
    }).then((savedPreferences) => {
      Object.assign(adminPrivacyPreferences, savedPreferences);
      notify("Privacy preference saved.");
      if (activeView === "security") render();
    }).catch((error) => {
      adminPrivacyPreferences[preference] = previousValue;
      notify(`Could not save this privacy preference: ${error.message}`, "error");
      if (activeView === "security") render();
    });
    return;
  }
  if (event.target.dataset.filter === "status") {
    activeFilters.status = event.target.value;
    render();
  }
});

modalLayer.addEventListener("click", (event) => {
  const moduleAction = event.target.closest("[data-course-module-action]");
  if (moduleAction) {
    const editor = moduleAction.closest("[data-course-module-editor]");
    const list = editor?.querySelector("[data-course-module-list]");
    if (!editor || !list) return;
    if (moduleAction.dataset.courseModuleAction === "add") {
      const index = Number(editor.dataset.nextIndex) || 0;
      editor.dataset.nextIndex = String(index + 1);
      list.insertAdjacentHTML("beforeend", courseModuleEditorRow(index, "", null, null));
    } else {
      moduleAction.closest("[data-course-module-row]")?.remove();
    }
    renumberCourseModules(editor);
    return;
  }
  if (event.target.closest("[data-close-modal]")) closeModal();
});

modalLayer.addEventListener("submit", (event) => {
  if (event.target.matches("[data-form]")) {
    event.preventDefault();
    handleFormSubmit(event.target);
  }
});

document.querySelector(".mobile-menu").addEventListener("click", (event) => {
  const isOpen = sidebar.classList.toggle("open");
  event.currentTarget.setAttribute("aria-expanded", String(isOpen));
  event.currentTarget.setAttribute("aria-label", isOpen ? "Close admin navigation" : "Open admin navigation");
});

document.querySelector("#topbar-date").title = new Intl.DateTimeFormat("en-NG", { dateStyle: "full" }).format(today);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !modalLayer.hidden) closeModal();
  if (event.key === "Escape") sidebar.classList.remove("open");
});

void ensureReferralAdminSummary();
void ensureAdminSecurityLoaded();
render();
void refreshPrivacyRequests();
subscribeToPrivacyRequests();
})();
