/* ============================================================================
   SAVATRI CORP — GSAP + ScrollTrigger Motion Choreography & 3D Tilt Cards
   ============================================================================ */

(function () {
  "use strict";

  // Dismiss preloader cleanly (never blocks user longer than 1.2s)
  function hidePreloader() {
    const loader = document.getElementById("preloader");
    if (loader && !loader.classList.contains("hidden")) {
      loader.classList.add("hidden");
      document.body.dispatchEvent(new CustomEvent("savatri:ready"));
    }
  }

  if (document.readyState === "complete") {
    setTimeout(hidePreloader, 350);
  } else {
    window.addEventListener("load", () => setTimeout(hidePreloader, 450));
    setTimeout(hidePreloader, 1600);
  }

  // Subtle 3D tilt effect on highlight & plan cards (pointer devices only)
  const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (canHover) {
    document.querySelectorAll(".highlight-card").forEach((card) => {
      card.addEventListener("mousemove", (e) => {
        const rect = card.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        card.style.transform = `perspective(900px) rotateY(${x * 7}deg) rotateX(${-y * 7}deg) translateY(-6px)`;
      });
      card.addEventListener("mouseleave", () => {
        card.style.transform = "";
      });
    });
  }

  // GSAP + ScrollTrigger reveals (gracefully skips if CDN unavailable)
  function initGsap() {
    if (typeof window.gsap === "undefined") return;
    const gsap = window.gsap;
    if (typeof window.ScrollTrigger !== "undefined") {
      gsap.registerPlugin(window.ScrollTrigger);
    }

    // Hero entrance choreography
    gsap.from(".hero-eyebrow, .hero-brand-kicker, .hero h1, .hero-lead, .hero-cta-row, .hero-bottom-bar", {
      y: 26,
      opacity: 0,
      duration: 0.9,
      stagger: 0.1,
      ease: "power3.out",
      clearProps: "transform,opacity",
    });

    if (typeof window.ScrollTrigger === "undefined") return;

    // Reveal headings & panels
    gsap.utils.toArray(".section-head, .overview-copy, .overview-visual, .address-box, .map-card, .contact-person-card, .contact-cta-box").forEach((el) => {
      gsap.from(el, {
        y: 32,
        opacity: 0,
        duration: 0.85,
        ease: "power3.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: el,
          start: "top 86%",
          once: true,
        },
      });
    });

    // Staggered card grids
    [
      ".highlights-grid .highlight-card",
      ".plans-grid .plan-card",
      ".amenities-grid .amenity-card",
      ".gallery-grid .gallery-item",
    ].forEach((selector) => {
      const items = gsap.utils.toArray(selector);
      if (!items.length) return;
      gsap.from(items, {
        y: 28,
        opacity: 0,
        duration: 0.72,
        stagger: 0.08,
        ease: "power2.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: items[0].parentElement,
          start: "top 84%",
          once: true,
        },
      });
    });

    // Subtle parallax on overview architectural image
    const overviewImg = document.querySelector(".overview-frame img");
    if (overviewImg) {
      gsap.to(overviewImg, {
        yPercent: -6,
        ease: "none",
        scrollTrigger: {
          trigger: ".overview-frame",
          start: "top bottom",
          end: "bottom top",
          scrub: true,
        },
      });
    }
  }

  document.addEventListener("DOMContentLoaded", initGsap);
})();
