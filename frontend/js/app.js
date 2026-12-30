/* ============================================================================
   SAVATRI CORP — Core Interactive Features
   Navigation · Pricing Plans · EMI Calculator · Lightbox · Floor Plans · Map
   ============================================================================ */

(function () {
  "use strict";

  // --------------------------------------------------------------------------
  // 1. Sticky Header Scroll State, Mobile Menu & Active ScrollSpy
  // --------------------------------------------------------------------------
  const header = document.getElementById("siteHeader");
  const menuBtn = document.getElementById("menuToggle");
  const navLinks = document.getElementById("navLinks");

  window.addEventListener(
    "scroll",
    () => {
      if (header) header.classList.toggle("scrolled", window.scrollY > 36);
    },
    { passive: true }
  );

  if (menuBtn && navLinks) {
    menuBtn.addEventListener("click", () => {
      const open = navLinks.classList.toggle("open");
      menuBtn.classList.toggle("open", open);
      menuBtn.setAttribute("aria-expanded", String(open));
    });

    navLinks.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        navLinks.classList.remove("open");
        menuBtn.classList.remove("open");
        menuBtn.setAttribute("aria-expanded", "false");
      });
    });
  }

  const sections = Array.from(document.querySelectorAll("main section[id]"));
  const navAnchors = Array.from(document.querySelectorAll(".nav-links a[href^='#']"));
  if ("IntersectionObserver" in window && sections.length) {
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            navAnchors.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${id}`));
          }
        });
      },
      { rootMargin: "-40% 0px -50% 0px" }
    );
    sections.forEach((sec) => spy.observe(sec));
  }

  // --------------------------------------------------------------------------
  // 2. Pricing & Payment Plan Switcher (Exact Figures from Supplied Website)
  // --------------------------------------------------------------------------
  const PRICING_DATA = {
    50: {
      heading: "50% Down Payment",
      badge: "50% DP · Balance on CLP",
      rows: [
        {
          unit: "2 BHK",
          area: "865",
          market: "₹1,05,09,750",
          offer: "₹88,74,900",
          dp: "₹44,37,450",
          balance: "CLP",
          benefit: "₹16,34,850",
        },
        {
          unit: "3 BHK",
          area: "1,255",
          market: "₹1,56,71,813",
          offer: "₹1,34,69,288",
          dp: "₹67,34,644",
          balance: "CLP",
          benefit: "₹22,02,525",
        },
      ],
    },
    30: {
      heading: "30% Down Payment",
      badge: "30% DP · Balance on CLP",
      rows: [
        {
          unit: "2 BHK",
          area: "865",
          market: "₹1,05,09,750",
          offer: "₹93,42,000",
          dp: "₹28,02,600",
          balance: "CLP",
          benefit: "₹11,67,750",
        },
        {
          unit: "3 BHK",
          area: "1,255",
          market: "₹1,56,71,813",
          offer: "₹1,41,46,988",
          dp: "₹42,44,096",
          balance: "CLP",
          benefit: "₹15,24,825",
        },
      ],
    },
  };

  const priceBody = document.getElementById("priceRows");
  const dpHeading = document.getElementById("dpHeading");
  const pricingBadge = document.getElementById("pricingBadge");

  function renderPricing(planKey) {
    const plan = PRICING_DATA[planKey];
    if (!plan || !priceBody) return;
    if (dpHeading) dpHeading.textContent = plan.heading;
    if (pricingBadge) pricingBadge.textContent = plan.badge;
    priceBody.innerHTML = plan.rows
      .map(
        (r) => `
      <tr>
        <td class="unit-cell">${r.unit}</td>
        <td>${r.area} sq.ft.</td>
        <td class="market-cell">${r.market}</td>
        <td class="offer-cell">${r.offer}</td>
        <td>${r.dp}</td>
        <td>${r.balance}</td>
        <td class="benefit-cell">${r.benefit}</td>
      </tr>`
      )
      .join("");
  }

  document.querySelectorAll(".plan-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".plan-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      renderPricing(tab.dataset.plan);
    });
  });

  // --------------------------------------------------------------------------
  // 3. Interactive EMI Calculator
  // --------------------------------------------------------------------------
  const emiPrice = document.getElementById("emiPrice");
  const emiDown = document.getElementById("emiDown");
  const emiRate = document.getElementById("emiRate");
  const emiYears = document.getElementById("emiYears");

  const outPrice = document.getElementById("emiPriceOut");
  const outDown = document.getElementById("emiDownOut");
  const outRate = document.getElementById("emiRateOut");
  const outYears = document.getElementById("emiYearsOut");

  const emiMonthlyEl = document.getElementById("emiMonthly");
  const emiLoanEl = document.getElementById("emiLoanAmount");
  const emiInterestEl = document.getElementById("emiTotalInterest");
  const emiTotalEl = document.getElementById("emiTotalPayable");
  const barPrincipal = document.getElementById("emiBarPrincipal");
  const barInterest = document.getElementById("emiBarInterest");

  const inrFormatter = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  });

  function updateEmi() {
    if (!emiPrice || !emiDown || !emiRate || !emiYears) return;
    const price = Number(emiPrice.value);
    const downPct = Number(emiDown.value);
    const annualRate = Number(emiRate.value);
    const years = Number(emiYears.value);

    const downAmt = Math.round((price * downPct) / 100);
    const principal = Math.max(0, price - downAmt);
    const monthlyRate = annualRate / 12 / 100;
    const months = years * 12;

    let monthlyEmi = 0;
    if (principal > 0 && monthlyRate > 0) {
      const factor = Math.pow(1 + monthlyRate, months);
      monthlyEmi = (principal * monthlyRate * factor) / (factor - 1);
    } else if (principal > 0) {
      monthlyEmi = principal / months;
    }

    const totalPayable = monthlyEmi * months;
    const totalInterest = Math.max(0, totalPayable - principal);

    if (outPrice) outPrice.textContent = inrFormatter.format(price);
    if (outDown) outDown.textContent = `${downPct}% (${inrFormatter.format(downAmt)})`;
    if (outRate) outRate.textContent = `${annualRate.toFixed(2)}% p.a.`;
    if (outYears) outYears.textContent = `${years} years`;

    if (emiMonthlyEl) emiMonthlyEl.textContent = inrFormatter.format(Math.round(monthlyEmi));
    if (emiLoanEl) emiLoanEl.textContent = inrFormatter.format(principal);
    if (emiInterestEl) emiInterestEl.textContent = inrFormatter.format(Math.round(totalInterest));
    if (emiTotalEl) emiTotalEl.textContent = inrFormatter.format(Math.round(totalPayable));

    const pPct = totalPayable > 0 ? (principal / totalPayable) * 100 : 50;
    if (barPrincipal) barPrincipal.style.width = `${pPct}%`;
    if (barInterest) barInterest.style.width = `${100 - pPct}%`;
  }

  [emiPrice, emiDown, emiRate, emiYears].forEach((el) => {
    if (el) el.addEventListener("input", updateEmi);
  });

  document.querySelectorAll(".emi-preset").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".emi-preset").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      if (emiPrice) emiPrice.value = btn.dataset.price;
      if (emiDown) emiDown.value = btn.dataset.dp;
      updateEmi();
    });
  });

  updateEmi();

  // --------------------------------------------------------------------------
  // 4. Gallery Filters & Lightbox (also powers Floor Plan enlargement!)
  // --------------------------------------------------------------------------
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightboxImg");
  const lightboxTitle = document.getElementById("lightboxTitle");
  const lightboxSub = document.getElementById("lightboxSub");
  const lightboxClose = document.getElementById("lightboxClose");
  const lightboxPrev = document.getElementById("lightboxPrev");
  const lightboxNext = document.getElementById("lightboxNext");

  let activeSlides = [];
  let slideIdx = 0;

  function showSlide(index) {
    if (!activeSlides.length || !lightboxImg) return;
    slideIdx = (index + activeSlides.length) % activeSlides.length;
    const item = activeSlides[slideIdx];
    lightboxImg.src = item.src;
    lightboxImg.alt = item.title;
    if (lightboxTitle) lightboxTitle.textContent = item.title;
    if (lightboxSub) lightboxSub.textContent = item.subtitle || "";
    const showNav = activeSlides.length > 1;
    if (lightboxPrev) lightboxPrev.style.display = showNav ? "grid" : "none";
    if (lightboxNext) lightboxNext.style.display = showNav ? "grid" : "none";
  }

  function openLightbox(slides, startIndex) {
    if (!lightbox) return;
    activeSlides = slides;
    showSlide(startIndex || 0);
    lightbox.classList.add("open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove("open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
  }

  if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
  if (lightboxPrev) lightboxPrev.addEventListener("click", () => showSlide(slideIdx - 1));
  if (lightboxNext) lightboxNext.addEventListener("click", () => showSlide(slideIdx + 1));
  if (lightbox) {
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }
  document.addEventListener("keydown", (e) => {
    if (!lightbox || !lightbox.classList.contains("open")) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") showSlide(slideIdx - 1);
    if (e.key === "ArrowRight") showSlide(slideIdx + 1);
  });

  // Gallery Filter Buttons
  const galleryItems = Array.from(document.querySelectorAll(".gallery-item"));
  document.querySelectorAll(".gallery-filter").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".gallery-filter").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const filter = btn.dataset.filter;
      galleryItems.forEach((item) => {
        const match = filter === "all" || item.dataset.category === filter;
        item.classList.toggle("hidden", !match);
      });
    });
  });

  // Open Gallery Lightbox
  galleryItems.forEach((item) => {
    item.addEventListener("click", () => {
      const visible = galleryItems.filter((el) => !el.classList.contains("hidden"));
      const slides = visible.map((el) => ({
        src: el.querySelector("img").currentSrc || el.querySelector("img").src,
        title: el.dataset.title || "SAVATRI CORP",
        subtitle: el.dataset.subtitle || "Illustrative architectural visualization",
      }));
      openLightbox(slides, visible.indexOf(item));
    });
  });

  // Open Floor Plan Lightbox
  document.querySelectorAll("[data-view-plan]").forEach((el) => {
    el.addEventListener("click", () => {
      const plans = [
        {
          src: "assets/floorplan-2bhk.svg",
          title: "2 BHK Residence — 865 sq.ft. Carpet Area*",
          subtitle: "Illustrative concept schematic (not to scale). Confirm final approved drawings with the sales team.",
        },
        {
          src: "assets/floorplan-3bhk.svg",
          title: "3 BHK Residence — 1,255 sq.ft. Carpet Area*",
          subtitle: "Illustrative concept schematic (not to scale). Select adjacent homes combinable into larger 4.5 BHK-style layout.",
        },
      ];
      const idx = el.dataset.viewPlan === "3bhk" ? 1 : 0;
      openLightbox(plans, idx);
    });
  });

  // --------------------------------------------------------------------------
  // 5. Legal Modal (Privacy Policy / Disclaimer)
  // --------------------------------------------------------------------------
  const legalBackdrop = document.getElementById("legalModalBackdrop");
  const legalClose = document.getElementById("legalModalClose");
  const legalTitle = document.getElementById("legalModalTitle");
  const legalBody = document.getElementById("legalModalBody");

  const LEGAL_CONTENT = {
    privacy: {
      title: "Privacy Policy",
      html: `
        <p>SAVATRI CORP respects your privacy. Personal details submitted through our enquiry form — such as name, mobile number, email address, residential preferences, and any optional details — are stored securely for the sole purpose of responding to your property enquiry and arranging site visits.</p>
        <h3>Optional Identification Fields</h3>
        <p>Fields such as PAN No. and Aadhar No. mirror our official walk-in enquiry form and are completely optional on this website. If provided, they are stored in our restricted database and masked inside administrative summary tables and CSV exports.</p>
        <h3>Contact & Removal Requests</h3>
        <p>To request updates or deletion of your enquiry information, please call or WhatsApp <a href="tel:+918839424924">+91 88394 24924</a>.</p>
      `,
    },
    disclaimer: {
      title: "Project Disclaimer",
      html: `
        <p>This website is a project-information presentation based on details supplied for reference. Specifications, layouts, amenities, prices, offer terms, and availability are indicative and subject to change without prior notice.</p>
        <h3>Illustrative Visuals & 3D Scene</h3>
        <p>The interactive 3D architectural visualization, exterior renders, interior imagery, and concept floor plan schematics displayed on this website are illustrative architectural visualizations created for presentation purposes and do not constitute final construction drawings or an offer of sale.</p>
        <h3>Taxes & Verification</h3>
        <p>Offer validity: up to 12th floor. Down payment within one week from confirmation. One car parking per unit. Government taxes — SDR, GST and registration charges — are applicable at actuals. Buyers are advised to verify all details, approvals, RERA registration, and legal documents directly with the authorised developer before making any decision.</p>
      `,
    },
  };

  document.querySelectorAll("[data-open-legal]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const entry = LEGAL_CONTENT[btn.dataset.openLegal];
      if (!entry || !legalBackdrop) return;
      if (legalTitle) legalTitle.textContent = entry.title;
      if (legalBody) legalBody.innerHTML = entry.html;
      legalBackdrop.classList.add("open");
      legalBackdrop.setAttribute("aria-hidden", "false");
      document.body.classList.add("modal-open");
    });
  });

  function closeLegal() {
    if (!legalBackdrop) return;
    legalBackdrop.classList.remove("open");
    legalBackdrop.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
  }
  if (legalClose) legalClose.addEventListener("click", closeLegal);
  if (legalBackdrop) {
    legalBackdrop.addEventListener("click", (e) => {
      if (e.target === legalBackdrop) closeLegal();
    });
  }

  // --------------------------------------------------------------------------
  // 6. Interactive Leaflet Map (Balewadi, Pune)
  // --------------------------------------------------------------------------
  function initMap() {
    const mapEl = document.getElementById("balewadiMap");
    if (!mapEl) return;

    if (typeof window.L === "undefined") {
      mapEl.innerHTML =
        '<div style="height:100%;display:grid;place-items:center;padding:30px;text-align:center;background:linear-gradient(135deg,#12261f,#1e3f33);color:#f7f4ee;"><div><strong style="font-family:Georgia,serif;font-size:26px;color:#d8b982;display:block;margin-bottom:8px;">Balewadi, Pune</strong><p style="margin:0 0 18px;font-size:13.5px;color:rgba(247,244,238,0.8);">S. No. 29/7/1, Balewadi, Tal. Haveli, District Pune, Maharashtra</p><a class="btn btn-gold btn-sm" href="https://www.google.com/maps/search/?api=1&query=Balewadi%2C+Pune%2C+Maharashtra" target="_blank" rel="noopener">Open in Google Maps ↗</a></div></div>';
      return;
    }

    const L = window.L;
    // Approximate Balewadi, Pune neighborhood coordinates (clearly labeled as neighborhood pin)
    const balewadi = [18.5754, 73.7764];
    const map = L.map(mapEl, { scrollWheelZoom: false }).setView(balewadi, 14);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    const markerIcon = L.divIcon({
      className: "savatri-map-pin",
      html: '<div style="width:20px;height:20px;background:#12261f;border:3px solid #c49f64;border-radius:50%;box-shadow:0 4px 16px rgba(0,0,0,0.4);"></div>',
      iconSize: [20, 20],
      iconAnchor: [10, 10],
    });

    L.marker(balewadi, { icon: markerIcon })
      .addTo(map)
      .bindPopup(
        "<strong>SAVATRI CORP</strong><br/>Balewadi, Pune<br/><small>S. No. 29/7/1, Tal. Haveli, Pune</small>"
      )
      .openPopup();
  }

  document.addEventListener("DOMContentLoaded", initMap);
})();
