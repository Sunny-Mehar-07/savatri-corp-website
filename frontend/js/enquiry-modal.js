/* ============================================================================
   SAVATRI CORP — Simplified Enquiry Form Popup Modal (Direct to WhatsApp)
   - Auto-opens 5 seconds after homepage loads (once per browsing session).
   - Manual buttons (Enquire Now, Schedule a Visit, etc.) ALWAYS open it.
   - Saves enquiry safely to SQLite via POST /api/enquiries (NO email sent),
     then opens WhatsApp (+91 88394 24924) directly with all submitted details.
   ============================================================================ */

(function () {
  "use strict";

  const SESSION_KEY = "savatri_enquiry_popup_dismissed";
  const AUTO_DELAY_MS = 5000;
  const WHATSAPP_NUMBER = "918839424924";
  const DISPLAY_PHONE = "+91 88394 24924";

  const backdrop = document.getElementById("enquiryModalBackdrop");
  const closeBtn = document.getElementById("enquiryModalClose");
  const form = document.getElementById("savatriEnquiryForm");
  const alertBox = document.getElementById("enquiryFormAlert");
  const submitBtn = document.getElementById("enquirySubmitBtn");
  const successPanel = document.getElementById("enquirySuccessPanel");
  const successRef = document.getElementById("enquiryRefBadge");
  const successName = document.getElementById("enquirySuccessName");
  const successMsg = document.getElementById("enquirySuccessMessage");
  const whatsappLink = document.getElementById("enquiryWhatsAppLink");
  const newEnquiryBtn = document.getElementById("enquirySubmitAnother");
  const formDateInput = document.getElementById("form_date");
  const displayDate = document.getElementById("enquiryDisplayDate");
  const sourceField = document.getElementById("enquiry_source");

  if (!backdrop || !form) return;

  let autoTimer = null;
  let lastTriggerEl = null;

  function setTodayDate() {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    if (formDateInput) formDateInput.value = `${yyyy}-${mm}-${dd}`;
    if (displayDate) displayDate.textContent = `${dd}/${mm}/${yyyy}`;
  }
  setTodayDate();

  function openModal(sourceLabel, prefillArea) {
    if (autoTimer) {
      clearTimeout(autoTimer);
      autoTimer = null;
    }
    if (sourceField) sourceField.value = sourceLabel || "Website Enquiry Popup";
    if (prefillArea) {
      const areaEl = document.getElementById("preferred_carpet_area");
      if (areaEl) areaEl.value = prefillArea;
    }
    lastTriggerEl = document.activeElement;
    backdrop.classList.add("open");
    backdrop.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");

    setTimeout(() => {
      const firstInput = form.querySelector("#customer_name");
      if (firstInput && form.style.display !== "none") firstInput.focus();
    }, 260);
  }

  function closeModal(markDismissed) {
    backdrop.classList.remove("open");
    backdrop.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
    if (markDismissed) {
      try {
        sessionStorage.setItem(SESSION_KEY, "1");
      } catch (_err) {}
    }
    if (lastTriggerEl && typeof lastTriggerEl.focus === "function") {
      lastTriggerEl.focus();
    }
  }

  window.openSavatriEnquiry = openModal;

  document.querySelectorAll("[data-open-enquiry]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const source = btn.dataset.enquirySource || btn.textContent.trim() || "Enquire Now Button";
      const area = btn.dataset.prefillArea || "";
      resetToFormView();
      openModal(source, area);
    });
  });

  if (closeBtn) closeBtn.addEventListener("click", () => closeModal(true));
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) closeModal(true);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && backdrop.classList.contains("open")) closeModal(true);
  });

  function scheduleAutoPopup() {
    let dismissed = false;
    try {
      dismissed = sessionStorage.getItem(SESSION_KEY) === "1";
    } catch (_err) {
      dismissed = false;
    }
    if (dismissed) return;

    autoTimer = setTimeout(() => {
      if (!backdrop.classList.contains("open")) {
        openModal("Auto Popup (5s)");
      }
    }, AUTO_DELAY_MS);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", scheduleAutoPopup);
  } else {
    scheduleAutoPopup();
  }

  // ---- Validation Helpers ----
  function clearErrors() {
    form.querySelectorAll(".form-field.has-error").forEach((f) => f.classList.remove("has-error"));
    form.querySelectorAll(".field-error").forEach((el) => (el.textContent = ""));
    if (alertBox) {
      alertBox.className = "form-alert";
      alertBox.textContent = "";
    }
  }

  function setFieldError(fieldName, message) {
    const input = form.querySelector(`[name="${fieldName}"]`);
    if (!input) return;
    const wrapper = input.closest(".form-field");
    if (wrapper) {
      wrapper.classList.add("has-error");
      const errEl = wrapper.querySelector(".field-error");
      if (errEl) errEl.textContent = message;
    }
  }

  function showAlert(type, message) {
    if (!alertBox) return;
    alertBox.className = `form-alert show ${type}`;
    alertBox.textContent = message;
    alertBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function normalizeDigits(val) {
    let d = String(val || "").replace(/\D/g, "");
    if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
    if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
    return d;
  }

  function validateClient(payload) {
    const errors = {};
    if (!payload.customer_name || payload.customer_name.trim().length < 2) {
      errors.customer_name = "Please enter your full name.";
    }
    const mobile = normalizeDigits(payload.mobile_no);
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      errors.mobile_no = "Enter a valid 10-digit Indian mobile number.";
    }
    if (
      payload.email &&
      !/^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/.test(payload.email.trim())
    ) {
      errors.email = "Enter a valid email address.";
    }
    return errors;
  }

  function buildWhatsAppUrl(payload, enquiryNo) {
    const lines = [
      "*New Enquiry — SAVATRI CORP (Balewadi, Pune)*",
      enquiryNo ? `Ref No: ${enquiryNo}` : "",
      `Name: ${payload.customer_name}`,
      `Mobile: ${payload.mobile_no}`,
      payload.email ? `Email: ${payload.email}` : "",
      payload.preferred_carpet_area
        ? `Configuration: ${
            /^\d+$/.test(payload.preferred_carpet_area)
              ? payload.preferred_carpet_area + " sq.ft."
              : payload.preferred_carpet_area
          }`
        : "",
      payload.preferred_floor ? `Preferred Floor: ${payload.preferred_floor}` : "",
      payload.budget ? `Budget: ${payload.budget}` : "",
      payload.message ? `Message: ${payload.message}` : "",
    ].filter(Boolean);

    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
  }

  function resetToFormView() {
    clearErrors();
    if (successPanel) successPanel.hidden = true;
    form.style.display = "block";
    setTodayDate();
  }

  if (newEnquiryBtn) {
    newEnquiryBtn.addEventListener("click", () => {
      form.reset();
      resetToFormView();
    });
  }

  // ---- Form Submission: Save to SQLite + Redirect directly to WhatsApp ----
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearErrors();

    const fd = new FormData(form);
    const payload = {
      form_date: fd.get("form_date") || "",
      customer_name: (fd.get("customer_name") || "").trim(),
      mobile_no: (fd.get("mobile_no") || "").trim(),
      email: (fd.get("email") || "").trim(),
      preferred_carpet_area: (fd.get("preferred_carpet_area") || "").trim(),
      preferred_floor: (fd.get("preferred_floor") || "").trim(),
      budget: (fd.get("budget") || "").trim(),
      message: (fd.get("message") || "").trim(),
      enquiry_source: (fd.get("enquiry_source") || "Website Enquiry Popup").trim(),
      website_url: fd.get("website_url") || "",
    };

    const clientErrors = validateClient(payload);
    if (Object.keys(clientErrors).length > 0) {
      Object.entries(clientErrors).forEach(([field, msg]) => setFieldError(field, msg));
      showAlert("error", "Please check and correct the highlighted fields below.");
      return;
    }

    submitBtn.classList.add("loading");
    submitBtn.disabled = true;

    try {
      const response = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));

      if (response.status === 201 && data.enquiry) {
        try {
          sessionStorage.setItem(SESSION_KEY, "1");
        } catch (_err) {}

        const waUrl = buildWhatsAppUrl(payload, data.enquiry.enquiry_no);

        form.style.display = "none";
        if (successPanel) {
          successPanel.hidden = false;
          if (successRef) successRef.textContent = `Enquiry No: ${data.enquiry.enquiry_no}`;
          if (successName) successName.textContent = data.enquiry.customer_name;
          if (successMsg) {
            successMsg.textContent =
              "Your details are saved and WhatsApp is opening so you can send them directly. If WhatsApp didn't open automatically, click the button below.";
          }
          if (whatsappLink) whatsappLink.href = waUrl;
        }

        // Open WhatsApp directly with all pre-filled enquiry details
        window.open(waUrl, "_blank", "noopener");
        return;
      }

      if (response.status === 422 && data.fields) {
        Object.entries(data.fields).forEach(([field, msg]) => setFieldError(field, msg));
        showAlert("error", data.error || "Please review the highlighted fields.");
        return;
      }

      if (response.status === 409) {
        const waUrl = buildWhatsAppUrl(payload, data.enquiry_no || "");
        form.style.display = "none";
        if (successPanel) {
          successPanel.hidden = false;
          if (successRef) successRef.textContent = `Enquiry No: ${data.enquiry_no || "Saved"}`;
          if (successName) successName.textContent = payload.customer_name;
          if (successMsg) {
            successMsg.textContent =
              "Your enquiry was already saved. Tap below to send your details directly on WhatsApp.";
          }
          if (whatsappLink) whatsappLink.href = waUrl;
        }
        window.open(waUrl, "_blank", "noopener");
        return;
      }

      showAlert(
        "error",
        data.error || `Unable to submit right now. Please call or WhatsApp ${DISPLAY_PHONE}.`
      );
    } catch (_networkErr) {
      showAlert(
        "error",
        `Network error: could not reach the server. Please call or WhatsApp ${DISPLAY_PHONE}.`
      );
    } finally {
      submitBtn.classList.remove("loading");
      submitBtn.disabled = false;
    }
  });
})();
