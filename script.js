const menuToggle = document.querySelector(".menu-toggle");
const primaryNav = document.querySelector(".primary-nav");
const welcomeVideoDialog = document.querySelector("#welcome-video-dialog");
const welcomeVideo = welcomeVideoDialog.querySelector("video");
const welcomeVideoAudioPrompt = document.querySelector("#welcome-video-audio-prompt");
const welcomeVideoAudioStatus = document.querySelector("#welcome-video-audio-status");

welcomeVideoDialog.showModal();
welcomeVideo.muted = false;
welcomeVideo.play().catch(async () => {
  welcomeVideo.muted = true;
  welcomeVideoAudioPrompt.hidden = false;
  try {
    await welcomeVideo.play();
    welcomeVideoAudioStatus.textContent = "Autoplay with sound was blocked by your browser. Use the player controls to turn sound on.";
  } catch {
    welcomeVideoAudioStatus.textContent = "Autoplay was blocked by your browser. Use the player controls to start the video and turn sound on.";
  }
});
welcomeVideoDialog.addEventListener("close", () => welcomeVideo.pause());
welcomeVideo.addEventListener("volumechange", () => {
  if (!welcomeVideo.muted) welcomeVideoAudioPrompt.hidden = true;
});

menuToggle.addEventListener("click", () => {
  const isExpanded = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isExpanded));
  menuToggle.setAttribute("aria-label", isExpanded ? "Open navigation menu" : "Close navigation menu");
  primaryNav.classList.toggle("is-open", !isExpanded);
});

primaryNav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open navigation menu");
    primaryNav.classList.remove("is-open");
  });
});

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if ("IntersectionObserver" in window && !prefersReducedMotion) {
  document.documentElement.classList.add("js-enabled");
  const revealTargets = document.querySelectorAll(
    ".about-visual, .about-copy, .section-heading, .course-card, .course-footnote, .mentorship-copy, .mentorship-visual, .career-visual, .career-copy, .step-card, .why-intro, .feature-item, .referral-graphic, .referral-copy, .faq-intro, .faq-item"
  );
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  revealTargets.forEach((element) => {
    element.classList.add("reveal");
    revealObserver.observe(element);
  });
}
