(function () {
  "use strict";

  let csrfToken = "";
  let currentPage = 1;
  let totalPages = 1;
  let selectedId = null;
  let searchTimer = null;

  const tableBody = document.getElementById("enquiriesTableBody");
  const searchInput = document.getElementById("searchInput");
  const statusFilter = document.getElementById("statusFilter");
  const areaFilter = document.getElementById("areaFilter");
  const clearFiltersBtn = document.getElementById("clearFiltersBtn");
  const refreshBtn = document.getElementById("refreshBtn");
  const exportCsvBtn = document.getElementById("exportCsvBtn");
  const logoutBtn = document.getElementById("logoutBtn");
  const prevPageBtn = document.getElementById("prevPageBtn");
  const nextPageBtn = document.getElementById("nextPageBtn");
  const paginationSummary = document.getElementById("paginationSummary");

  const detailBackdrop = document.getElementById("detailModalBackdrop");
  const detailName = document.getElementById("detailName");
  const detailMeta = document.getElementById("detailMeta");
  const detailBody = document.getElementById("detailBody");
  const detailCloseBtn = document.getElementById("detailCloseBtn");
  const detailCancelBtn = document.getElementById("detailCancelBtn");
  const saveEnquiryBtn = document.getElementById("saveEnquiryBtn");
  const deleteEnquiryBtn = document.getElementById("deleteEnquiryBtn");
  const toastEl = document.getElementById("adminToast");

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(() => toastEl.classList.remove("show"), 3200);
  }

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function currentFilterParams() {
    const params = new URLSearchParams();
    if (searchInput.value.trim()) params.set("search", searchInput.value.trim());
    if (statusFilter.value) params.set("status", statusFilter.value);
    if (areaFilter.value) params.set("carpet_area", areaFilter.value);
    return params;
  }

  async function apiFetch(url, options = {}) {
    const res = await fetch(url, {
      ...options,
      headers: {
        ...(options.headers || {}),
        ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
      },
    });
    if (res.status === 401) {
      window.location.href = "/admin/login";
      throw new Error("Session expired");
    }
    return res;
  }

  async function initSession() {
    const res = await apiFetch("/api/auth/me");
    const data = await res.json();
    csrfToken = data.csrf_token || "";
    const chip = document.getElementById("adminUsernameChip");
    if (chip) chip.textContent = `Signed in as ${data.username || "admin"}`;
    await Promise.all([loadStats(), loadEnquiries()]);
  }

  async function loadStats() {
    const res = await apiFetch("/api/stats");
    if (!res.ok) return;
    const stats = await res.json();
    document.getElementById("statTotal").textContent = stats.total ?? 0;
    document.getElementById("statNew").textContent = stats.new ?? 0;
    document.getElementById("statContacted").textContent = stats.contacted ?? 0;
    document.getElementById("statSiteVisit").textContent = stats.site_visit ?? 0;
    document.getElementById("statToday").textContent = stats.today ?? 0;
  }

  async function loadEnquiries() {
    const params = currentFilterParams();
    params.set("page", String(currentPage));
    params.set("per_page", "20");

    const res = await apiFetch(`/api/enquiries?${params.toString()}`);
    if (!res.ok) {
      tableBody.innerHTML = '<tr><td colspan="9" class="empty-state">Failed to load enquiries.</td></tr>';
      return;
    }
    const data = await res.json();
    totalPages = data.pages || 1;
    const items = data.items || [];

    if (!items.length) {
      tableBody.innerHTML =
        '<tr><td colspan="9" class="empty-state"><strong>No enquiries found</strong>Try adjusting your search or filter criteria.</td></tr>';
      paginationSummary.textContent = "Showing 0 enquiries";
    } else {
      tableBody.innerHTML = items
        .map((row) => {
          const statusCls = `status-${String(row.status || "New").replace(/\s+/g, "-")}`;
          const sources = Array.isArray(row.info_sources) && row.info_sources.length
            ? row.info_sources.join(", ")
            : row.enquiry_source || "Website";
          const cfg = row.preferred_carpet_area
            ? `${escapeHtml(row.preferred_carpet_area)}${/^\d+$/.test(row.preferred_carpet_area) ? " sq.ft." : ""}`
            : "—";
          return `
            <tr>
              <td><span class="ref-code">${escapeHtml(row.enquiry_no)}</span></td>
              <td><strong>${escapeHtml(row.customer_name)}</strong></td>
              <td><a href="tel:${escapeHtml(row.mobile_no)}" style="color:var(--forest);font-weight:600;">${escapeHtml(row.mobile_no)}</a></td>
              <td>${escapeHtml(row.email || "—")}</td>
              <td>${cfg}</td>
              <td>${escapeHtml(sources)}</td>
              <td style="white-space:nowrap;">${escapeHtml(row.enquiry_date)}<br><small style="color:var(--muted);">${escapeHtml(row.enquiry_time)}</small></td>
              <td><span class="status-badge ${statusCls}">${escapeHtml(row.status)}</span></td>
              <td style="white-space:nowrap;">
                <button class="btn btn-outline btn-sm" type="button" data-view-id="${row.id}">View / Edit</button>
              </td>
            </tr>
          `;
        })
        .join("");

      tableBody.querySelectorAll("[data-view-id]").forEach((btn) => {
        btn.addEventListener("click", () => openDetail(Number(btn.dataset.viewId)));
      });

      const start = (data.page - 1) * data.per_page + 1;
      const end = start + items.length - 1;
      paginationSummary.textContent = `Showing ${start}–${end} of ${data.total} enquiries (Page ${data.page} of ${totalPages})`;
    }

    prevPageBtn.disabled = currentPage <= 1;
    nextPageBtn.disabled = currentPage >= totalPages;
  }

  async function openDetail(id) {
    selectedId = id;
    const res = await apiFetch(`/api/enquiries/${id}`);
    if (!res.ok) {
      showToast("Could not load enquiry details.");
      return;
    }
    const r = await res.json();
    detailName.textContent = r.customer_name;
    detailMeta.textContent = `${r.enquiry_no} · Submitted ${r.enquiry_date} at ${r.enquiry_time} · via ${r.enquiry_source}`;

    const infoSources = Array.isArray(r.info_sources) && r.info_sources.length ? r.info_sources.join(", ") : "—";
    const statusOptions = ["New", "Contacted", "Site Visit", "Negotiation", "Closed", "Archived"]
      .map((s) => `<option value="${s}" ${r.status === s ? "selected" : ""}>${s}</option>`)
      .join("");

    detailBody.innerHTML = `
      <div class="detail-section">
        <h3>Customer Details</h3>
        <div class="detail-grid">
          <div class="detail-item"><span>Customer Name</span><strong>${escapeHtml(r.customer_name)}</strong></div>
          <div class="detail-item"><span>Mobile No.</span><strong><a href="tel:${escapeHtml(r.mobile_no)}">${escapeHtml(r.mobile_no)}</a></strong></div>
          <div class="detail-item"><span>Email ID</span><strong>${escapeHtml(r.email || "—")}</strong></div>
          <div class="detail-item"><span>Age</span><strong>${escapeHtml(r.age || "—")}</strong></div>
          <div class="detail-item"><span>Occupation</span><strong>${escapeHtml(r.occupation_text || "—")}</strong></div>
          <div class="detail-item"><span>Pincode</span><strong>${escapeHtml(r.pincode || "—")}</strong></div>
          <div class="detail-item"><span>PAN No.</span><strong>${escapeHtml(r.pan_no || "—")}</strong></div>
          <div class="detail-item"><span>Aadhar No.</span><strong>${escapeHtml(r.aadhar_no || "—")}</strong></div>
          <div class="detail-item"><span>Form Date</span><strong>${escapeHtml(r.form_date || "—")}</strong></div>
          <div class="detail-item" style="grid-column:1 / -1;"><span>Address</span><strong>${escapeHtml(r.address || "—")}</strong></div>
        </div>
      </div>

      <div class="detail-section">
        <h3>Professional Details &amp; Source of Information</h3>
        <div class="detail-grid">
          <div class="detail-item"><span>Category</span><strong>${escapeHtml(r.occupation_type || "—")}</strong></div>
          <div class="detail-item"><span>Type of Business</span><strong>${escapeHtml(r.business_type || "—")}</strong></div>
          <div class="detail-item"><span>Company Name</span><strong>${escapeHtml(r.company_name || "—")}</strong></div>
          <div class="detail-item"><span>Firm Name</span><strong>${escapeHtml(r.firm_name || "—")}</strong></div>
          <div class="detail-item"><span>Source of Information</span><strong>${escapeHtml(infoSources)}</strong></div>
          <div class="detail-item"><span>Other Source</span><strong>${escapeHtml(r.info_source_other || "—")}</strong></div>
        </div>
      </div>

      <div class="detail-section">
        <h3>Customer Message</h3>
        <p style="margin:0;font-size:13.5px;color:var(--ink);">${escapeHtml(r.message || "No additional message provided.")}</p>
      </div>

      <div class="detail-section" style="border-bottom:0;margin-bottom:0;padding-bottom:0;">
        <h3>Manage Status &amp; For Office Use Only</h3>
        <div class="edit-grid">
          <div class="field">
            <label for="editStatus">Enquiry Status</label>
            <select id="editStatus">${statusOptions}</select>
          </div>
          <div class="field">
            <label for="editArea">Preferred Carpet Area (sq.ft.)</label>
            <input id="editArea" value="${escapeHtml(r.preferred_carpet_area || "")}">
          </div>
          <div class="field">
            <label for="editFloor">Preferred Floor</label>
            <input id="editFloor" value="${escapeHtml(r.preferred_floor || "")}">
          </div>
          <div class="field">
            <label for="editBudget">Budget</label>
            <input id="editBudget" value="${escapeHtml(r.budget || "")}">
          </div>
          <div class="field">
            <label for="editSourcing">Sourcing Manager</label>
            <input id="editSourcing" value="${escapeHtml(r.sourcing_manager || "")}">
          </div>
          <div class="field">
            <label for="editSales">Sales Manager</label>
            <input id="editSales" value="${escapeHtml(r.sales_manager || "")}">
          </div>
          <div class="field">
            <label for="editPartner">Channel Partner</label>
            <input id="editPartner" value="${escapeHtml(r.channel_partner || "")}">
          </div>
          <div class="field">
            <label for="editPartnerCo">Company Name (Office)</label>
            <input id="editPartnerCo" value="${escapeHtml(r.office_company_name || "")}">
          </div>
          <div class="field">
            <label for="editPartnerMob">Partner Mo. No.</label>
            <input id="editPartnerMob" value="${escapeHtml(r.office_mobile_no || "")}">
          </div>
          <div class="field span-2">
            <label for="editRemarks">Remarks</label>
            <textarea id="editRemarks" rows="3">${escapeHtml(r.office_remarks || "")}</textarea>
          </div>
        </div>
      </div>
    `;

    detailBackdrop.classList.add("open");
    detailBackdrop.setAttribute("aria-hidden", "false");
  }

  function closeDetail() {
    detailBackdrop.classList.remove("open");
    detailBackdrop.setAttribute("aria-hidden", "true");
    selectedId = null;
  }

  detailCloseBtn.addEventListener("click", closeDetail);
  detailCancelBtn.addEventListener("click", closeDetail);
  detailBackdrop.addEventListener("click", (e) => {
    if (e.target === detailBackdrop) closeDetail();
  });

  saveEnquiryBtn.addEventListener("click", async () => {
    if (!selectedId) return;
    const payload = {
      status: document.getElementById("editStatus").value,
      preferred_carpet_area: document.getElementById("editArea").value.trim(),
      preferred_floor: document.getElementById("editFloor").value.trim(),
      budget: document.getElementById("editBudget").value.trim(),
      sourcing_manager: document.getElementById("editSourcing").value.trim(),
      sales_manager: document.getElementById("editSales").value.trim(),
      channel_partner: document.getElementById("editPartner").value.trim(),
      office_company_name: document.getElementById("editPartnerCo").value.trim(),
      office_mobile_no: document.getElementById("editPartnerMob").value.trim(),
      office_remarks: document.getElementById("editRemarks").value.trim(),
    };
    const res = await apiFetch(`/api/enquiries/${selectedId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(data.error || "Failed to save changes.");
      return;
    }
    showToast("Enquiry updated successfully.");
    closeDetail();
    await Promise.all([loadStats(), loadEnquiries()]);
  });

  deleteEnquiryBtn.addEventListener("click", async () => {
    if (!selectedId) return;
    if (!window.confirm("Permanently delete this enquiry record? This action cannot be undone.")) return;
    const res = await apiFetch(`/api/enquiries/${selectedId}`, { method: "DELETE" });
    if (!res.ok) {
      showToast("Failed to delete enquiry.");
      return;
    }
    showToast("Enquiry deleted.");
    closeDetail();
    await Promise.all([loadStats(), loadEnquiries()]);
  });

  // Search & Filters
  searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      currentPage = 1;
      loadEnquiries();
    }, 280);
  });
  statusFilter.addEventListener("change", () => {
    currentPage = 1;
    loadEnquiries();
  });
  areaFilter.addEventListener("change", () => {
    currentPage = 1;
    loadEnquiries();
  });
  clearFiltersBtn.addEventListener("click", () => {
    searchInput.value = "";
    statusFilter.value = "";
    areaFilter.value = "";
    currentPage = 1;
    loadEnquiries();
  });
  refreshBtn.addEventListener("click", async () => {
    await Promise.all([loadStats(), loadEnquiries()]);
    showToast("Dashboard refreshed.");
  });

  exportCsvBtn.addEventListener("click", () => {
    const params = currentFilterParams();
    window.location.href = `/api/enquiries/export?${params.toString()}`;
  });

  prevPageBtn.addEventListener("click", () => {
    if (currentPage > 1) {
      currentPage -= 1;
      loadEnquiries();
    }
  });
  nextPageBtn.addEventListener("click", () => {
    if (currentPage < totalPages) {
      currentPage += 1;
      loadEnquiries();
    }
  });

  logoutBtn.addEventListener("click", async () => {
    await apiFetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/admin/login";
  });

  initSession();
})();
