/**
 * DHARTI - Case workspace
 * Shows what the server has recorded for one acquisition, what blocks its next stage, and
 * the forms to record it. Opened from a proposal card. Everything here is live server data.
 */

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, c => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
));

// Server parcel states mapped to the names the map, ribbon and charts use.
const CASE_PARCEL_STATES = { PossessionHandedOver: "ConstructionReady" };

const PARCEL_FIELD = { name: "parcel_code", label: "Parcel", type: "parcel" };
const CASE_FORMS = {
  notification: {
    title: "Record a gazette notification", path: p => `/api/projects/${p}/notifications`,
    fields: [
      { name: "kind", label: "Notification", options: { PRELIMINARY: "Preliminary (3A / 11 / 20A)", DECLARATION: "Declaration (3D / 19 / 20E)", SIA: "Social Impact Assessment" } },
      { name: "notification_ref", label: "Gazette number" },
      { name: "title", label: "Title" },
      { name: "published_on", label: "Published on", type: "date" },
      { name: "extension_order_ref", label: "Extension order (only if late)", optional: true }
    ]
  },
  objection: {
    title: "Register an objection", path: p => `/api/projects/${p}/objections`,
    fields: [
      { ...PARCEL_FIELD, optional: true },
      { name: "complainant_name", label: "Objector's name" },
      { name: "summary", label: "Objection" },
      { name: "filed_on", label: "Filed on", type: "date" }
    ]
  },
  hearing: {
    title: "Set an objection hearing", path: (_, v) => `/api/objections/${encodeURIComponent(v.docket_ref)}/hearing`,
    fields: [
      { name: "docket_ref", label: "Objection", type: "objection" },
      { name: "hearing_at", label: "Hearing time", type: "datetime-local" }
    ]
  },
  decision: {
    title: "Decide an objection", path: (_, v) => `/api/objections/${encodeURIComponent(v.docket_ref)}/decision`,
    fields: [
      { name: "docket_ref", label: "Objection", type: "objection" },
      { name: "outcome", label: "Decision", options: { DISALLOWED: "Disallowed, acquisition continues", ALLOWED: "Allowed, land is excluded" } },
      { name: "order_ref", label: "Order number" },
      { name: "reasons", label: "Reasons" }
    ]
  },
  award: {
    title: "Record an award", path: p => `/api/projects/${p}/awards`,
    fields: [
      PARCEL_FIELD,
      { name: "award_ref", label: "Award number" },
      { name: "award_date", label: "Award date", type: "date" },
      { name: "market_rate_sqm", label: "Market rate (INR per sqm)", type: "number" },
      { name: "multiplication_factor", label: "Multiplication factor (1 to 2)", type: "number" },
      { name: "assets_value_inr", label: "Trees, wells and buildings (INR)", type: "number" },
      { name: "extension_order_ref", label: "Extension order (only if late)", optional: true },
      { name: "correction_reason", label: "Reason (only to replace an award)", optional: true }
    ]
  },
  household: {
    title: "Add an affected family", path: p => `/api/projects/${p}/households`,
    fields: [
      { ...PARCEL_FIELD, optional: true },
      { name: "head_name", label: "Head of family" },
      { name: "category", label: "Category", options: { TitleHolder: "Title holder", Tenant: "Tenant", Artisan: "Artisan", LivelihoodDependent: "Livelihood dependent" } },
      { name: "family_member_count", label: "Family members", type: "number" },
      { name: "is_displaced", label: "Displaced", type: "checkbox" },
      { name: "is_vulnerable", label: "Vulnerable", type: "checkbox" }
    ]
  },
  entitlement: {
    title: "Sanction an R&R entitlement", path: (_, v) => `/api/households/${encodeURIComponent(v.household_code)}/entitlements`,
    fields: [
      { name: "household_code", label: "Family", type: "household" },
      { name: "entitlement_type", label: "Entitlement", options: { HOUSING_UNIT: "Housing unit", ANNUITY_OR_LUMPSUM: "Annuity or lump sum", SUBSISTENCE_GRANT: "Subsistence grant", TRANSPORT_ALLOWANCE: "Transport allowance", RESETTLEMENT_ALLOWANCE: "Resettlement allowance" } },
      { name: "amount_inr", label: "Amount (INR)", type: "number" }
    ]
  },
  stay: {
    title: "Record a court stay", path: p => `/api/projects/${p}/court-stays`,
    fields: [
      { ...PARCEL_FIELD, optional: true, label: "Parcel (blank for the whole project)" },
      { name: "case_ref", label: "Case number" },
      { name: "court_name", label: "Court" },
      { name: "stayed_from", label: "Stayed from", type: "date" }
    ]
  },
  vacate: {
    title: "Record a vacated stay", path: (_, v) => `/api/court-stays/${encodeURIComponent(v.stay_id)}/vacate`,
    fields: [
      { name: "stay_id", label: "Court stay", type: "stay" },
      { name: "vacated_on", label: "Vacated on", type: "date" },
      { name: "order_ref", label: "Order number" }
    ]
  },
  possession: {
    title: "Record possession", path: p => `/api/projects/${p}/possession`,
    fields: [
      PARCEL_FIELD,
      { name: "panchnama_ref", label: "Panchnama number" },
      { name: "handed_over_to", label: "Handed over to" },
      { name: "handed_over_on", label: "Handed over on", type: "date" },
      { name: "notice_served_on", label: "Notice served on", type: "date", optional: true }
    ]
  },
  survey: {
    title: "Field survey at this spot (works without signal)",
    fields: [
      PARCEL_FIELD,
      { name: "possession_observed", label: "What you see", options: { ENCUMBERED: "Occupied or obstructed", VACANT: "Vacant", CLEARED: "Cleared for construction" } },
      { name: "measured_area_sqm", label: "Measured area (sqm)", type: "number", optional: true },
      { name: "remarks", label: "Remarks", optional: true }
    ]
  },
  conflict: {
    title: "Settle a field survey conflict", path: (_, v) => `/api/field-surveys/${encodeURIComponent(v.client_uuid)}/resolve`,
    fields: [
      { name: "client_uuid", label: "Survey", type: "conflict" },
      { name: "decision", label: "Decision", options: { ACCEPTED: "Keep the survey", REJECTED: "Set it aside" } },
      { name: "reason", label: "Reason" }
    ]
  },
  grievance: {
    title: "Reply to a grievance", path: (_, v) => `/api/grievances/${encodeURIComponent(v.grievance_ref)}/reply`,
    fields: [
      { name: "grievance_ref", label: "Grievance", type: "grievance" },
      { name: "reply", label: "Reply to the landowner" },
      { name: "status", label: "Status", options: { RESOLVED: "Resolved", IN_PROGRESS: "Still being worked on" } }
    ]
  }
};

const CASE_IMPORTS = {
  "ror-csv": "Land records (CSV)", geojson: "Parcel boundaries (GeoJSON)", kml: "Parcel boundaries (KML)", "pfms-csv": "PFMS payments (CSV)"
};

class CaseWorkspace {
  constructor() {
    this.projectId = null;
    this.data = null;
    this.parcels = [];
    this.households = [];
    this.surveys = [];
    this.grievances = [];
  }

  async request(path, options = {}) {
    const gateway = window.proposalGateway;
    const headers = gateway.authToken ? { Authorization: `Bearer ${gateway.authToken}` } : {};
    if (options.json) {
      headers["Content-Type"] = "application/json";
      options = { method: "POST", body: JSON.stringify(options.json) };
    }
    const res = await fetch(gateway._apiBase() + path, { ...options, headers, credentials: "include" });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(CaseWorkspace.errorText(body.detail, res.status));
    return body;
  }

  static errorText(detail, status) {
    if (Array.isArray(detail)) return detail.map(d => `${(d.loc || []).slice(-1)[0]}: ${d.msg}`).join("; ");
    return detail || `The server refused the request (HTTP ${status}).`;
  }

  async open(projectId) {
    this.projectId = projectId;
    this.panel().style.display = "flex";
    await this.refresh();
  }

  /** Administrators load the Local Government Directory's lists here. */
  async openPlaces(done = "") {
    this.projectId = null;
    this.panel().style.display = "flex";
    document.getElementById("cw-title").textContent = "Official place lists";
    document.getElementById("cw-body").innerHTML = "";
    this.message(done);
    try {
      const { districts } = await this.request("/api/places/districts");
      document.getElementById("cw-body").innerHTML = `
        <p>${districts.length ? `${districts.length} districts are loaded.` : "No district list is loaded yet, so place names are not checked."}
          Download the lists from lgdirectory.gov.in and save each one as CSV (UTF-8).</p>
        <form data-cw-form="places" class="cw-form">
          <label>List
            <select name="kind">
              <option value="districts">Districts of India (replaces the whole list)</option>
              <option value="villages" ${districts.length ? "" : "disabled"}>Villages of one or more districts</option>
            </select>
          </label>
          <label class="cw-file">File<input type="file" name="file" accept=".csv" required /></label>
          <button type="submit" class="btn-action btn-primary">Upload</button>
        </form>
        <p>Load the district list first. Each project and parcel then gets its official code where the name matches exactly one place.</p>`;
    } catch (e) {
      this.message(e.message, true);
    }
  }

  async uploadPlaces(formEl) {
    const kind = formEl.elements.kind.value;
    const body = new FormData();
    body.append("file", formEl.elements.file.files[0]);
    const r = await this.request(`/api/places/${kind}/import`, { method: "POST", body });
    await this.openPlaces(kind === "districts"
      ? `${r.districts} districts loaded. ${r.projects_matched} projects matched, ${r.projects_unmatched} did not.`
      : `${r.villages} villages loaded. ${r.parcels_matched} parcels matched, ${r.parcels_unmatched} did not.`);
  }

  close() {
    this.panel().style.display = "none";
  }

  panel() {
    let panel = document.getElementById("case-workspace");
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "case-workspace";
      panel.className = "calc-modal-overlay";
      panel.innerHTML = `
        <div class="calc-modal-container case-workspace-box" role="dialog" aria-modal="true" aria-labelledby="cw-title">
          <div class="case-workspace-head">
            <h3 id="cw-title">Case record</h3>
            <button type="button" class="btn-action btn-secondary" data-cw="close">Close</button>
          </div>
          <div id="cw-message" role="status"></div>
          <div id="cw-body"></div>
        </div>`;
      document.body.appendChild(panel);
      panel.addEventListener("click", e => this.handleClick(e));
      panel.addEventListener("submit", e => this.handleSubmit(e));
      panel.addEventListener("change", e => {
        if (e.target.id === "cw-form-select") this.showForm(e.target.value);
      });
    }
    return panel;
  }

  message(text, isError = false) {
    const el = document.getElementById("cw-message");
    el.textContent = text;
    el.className = text ? (isError ? "cw-error" : "cw-ok") : "";
  }

  async refresh() {
    const base = `/api/projects/${encodeURIComponent(this.projectId)}`;
    try {
      [this.data, this.parcels] = await Promise.all([
        this.request(`${base}/lifecycle`),
        this.request(`${base}/parcels`).then(r => r.parcels)
      ]);
      // Roles without access to one of these lists still see the rest of the case.
      const list = name => this.request(`/api/${name}?project_id=${encodeURIComponent(this.projectId)}`).catch(() => ({}));
      const [families, surveys, grievances] = await Promise.all([list("households"), list("field-surveys"), list("grievances")]);
      this.households = families.households || [];
      this.surveys = surveys.surveys || [];
      this.grievances = grievances.grievances || [];
      this.render();
    } catch (e) {
      document.getElementById("cw-body").innerHTML = "";
      this.message(e.message, true);
    }
  }

  parcelName(id) {
    const parcel = this.parcels.find(p => p.id === id);
    return parcel ? parcel.survey_number : "Whole project";
  }

  render() {
    const d = this.data;
    const c = d.case;
    const money = v => "₹" + Number(v || 0).toLocaleString("en-IN");
    const table = (title, heads, rows) => rows.length ? `
      <h4>${title}</h4>
      <div class="cw-scroll"><table class="custom-table"><thead><tr>${heads.map(h => `<th>${h}</th>`).join("")}</tr></thead>
      <tbody>${rows.map(r => `<tr>${r.map(v => `<td>${escapeHtml(v ?? "Not recorded")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : "";

    document.getElementById("cw-title").textContent = d.project_name;
    document.getElementById("cw-body").innerHTML = `
      <p><b>${escapeHtml(d.project_id)}</b> | ${c ? `Stage: <b>${escapeHtml(c.stage_label)}</b> | Due: <b>${escapeHtml(c.due_on || "No date set")}</b>` : "No proposal"}</p>
      ${c && c.blocked_by.length ? `<div class="cw-blocked"><b>Needed before the next stage</b><ul>${c.blocked_by.map(b => `<li>${escapeHtml(b)}</li>`).join("")}</ul></div>` : ""}
      ${this.forecastHtml(d.forecast)}
      <div class="cw-tools">
        <form data-cw-form="import">
          <label>Import a file
            <select name="kind">${Object.entries(CASE_IMPORTS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
          </label>
          <label class="cw-file">File<input type="file" name="file" required /></label>
          <button type="submit" class="btn-action btn-primary">Import</button>
        </form>
        <button type="button" class="btn-action btn-secondary" data-cw="map" ${this.parcels.length ? "" : "disabled"}>Show on dashboard and map</button>
      </div>
      <label>Record something
        <select id="cw-form-select"><option value="">Choose a record</option>${Object.entries(CASE_FORMS).map(([k, f]) => `<option value="${k}">${escapeHtml(f.title)}</option>`).join("")}</select>
      </label>
      <div id="cw-form"></div>
      ${table("Parcels", ["Survey", "Village", "Village code", "Area (sqm)", "State", "Sanctioned", "Paid"], this.parcels.map(p => [p.survey_number, p.village || null, p.village_lgd_code, p.ror_area_sqm, p.state_status, money(p.sanctioned_amount_inr), money(p.disbursed_amount_inr)]))}
      ${table("Notifications", ["Number", "Published", "Objections until"], d.notifications.map(n => [n.notification_ref, n.published_on, n.objections_until || "Not applicable"]))}
      ${table("Objections", ["Reference", "Parcel", "Objector", "Filed", "Status"], d.objections.map(o => [o.docket_ref, this.parcelName(o.parcel_id), o.complainant_name || "Hidden", o.filed_on, o.status]))}
      ${table("Court stays", ["Case", "Parcel", "From", "Vacated"], d.court_stays.map(s => [s.case_ref, this.parcelName(s.parcel_id), s.stayed_from, s.vacated_on || "In force"]))}
      ${table("Awards", ["Number", "Parcel", "Date", "Total", "Status"], d.awards.map(a => [a.award_ref, this.parcelName(a.parcel_id), a.award_date, money(a.total_award_inr), a.status]))}
      ${table("Affected families", ["Code", "Head", "Category", "Vulnerable", "Linked to award or R&R"], this.households.map(h => [h.household_code, h.head_name, h.category, h.is_vulnerable ? "Yes" : "No", h.has_award_mapping || h.has_rnr_mapping ? "Yes" : "No"]))}
      ${table("Grievances", ["Reference", "Survey", "From", "Phone", "About", "Details", "Reply due", "Status"], this.grievances.map(g => [g.grievance_ref, g.survey_number, g.applicant_name, g.phone, g.category, g.description, g.reply_due_on, g.status]))}
      ${table("Field surveys", ["Parcel", "Seen", "Area (sqm)", "Surveyor", "Date", "Status"], this.surveys.map(s => [this.parcelName(s.parcel_id), s.possession_observed, s.measured_area_sqm, s.surveyor_name, s.captured_at.slice(0, 10), s.sync_status]))}
      ${table("Possession", ["Parcel", "Panchnama", "Date"], d.possession.map(r => [r.parcel_code, r.panchnama_ref, r.handed_over_on]))}`;
  }

  forecastHtml(view) {
    if (!view || !view.basis) return "";
    const pay = view.payments;
    const dates = [
      view.stage_done_by && `This stage ends around <b>${escapeHtml(view.stage_done_by)}</b>`,
      view.legal_limit && `legal limit <b>${escapeHtml(view.legal_limit)}</b>`,
      view.closes_by && `case closes around <b>${escapeHtml(view.closes_by)}</b>`,
      pay && pay.all_paid_by && `all compensation paid around <b>${escapeHtml(pay.all_paid_by)}</b>`
    ].filter(Boolean).join(", ");
    return `
      <div class="cw-forecast">
        <p><span class="risk-tag risk-${escapeHtml(view.risk)}">${escapeHtml(view.risk)}</span> <b>Delay risk.</b> ${view.reasons.map(escapeHtml).join(" ")}</p>
        ${dates ? `<p>${dates}.</p>` : ""}
        <p class="text-xs text-muted">${escapeHtml(view.basis)}</p>
      </div>`;
  }

  choices(type) {
    if (type === "parcel") return this.parcels.map(p => [p.parcel_code, `${p.survey_number} (${p.state_status})`]);
    if (type === "objection") return this.data.objections.filter(o => ["OPEN", "HEARING"].includes(o.status)).map(o => [o.docket_ref, o.docket_ref]);
    if (type === "stay") return this.data.court_stays.filter(s => !s.vacated_on).map(s => [s.id, s.case_ref]);
    if (type === "household") return this.households.map(h => [h.household_code, h.head_name]);
    if (type === "conflict") return this.surveys.filter(s => s.sync_status === "CONFLICT").map(s => [s.client_uuid, `${this.parcelName(s.parcel_id)}, ${s.surveyor_name}`]);
    if (type === "grievance") return this.grievances.filter(g => g.status !== "RESOLVED").map(g => [g.grievance_ref, `${g.grievance_ref}, ${g.applicant_name}`]);
    return null;
  }

  showForm(key) {
    const form = CASE_FORMS[key];
    const field = f => {
      const required = f.optional || f.type === "checkbox" ? "" : "required";
      const options = f.options ? Object.entries(f.options) : this.choices(f.type);
      const control = options
        ? `<select name="${f.name}" ${required}>${f.optional ? `<option value=""></option>` : ""}${options.map(([v, t]) => `<option value="${escapeHtml(v)}">${escapeHtml(t)}</option>`).join("")}</select>`
        : `<input name="${f.name}" type="${f.type || "text"}" ${f.type === "number" ? `step="any" min="0"` : ""} ${required} />`;
      return `<label>${escapeHtml(f.label)}${control}</label>`;
    };
    document.getElementById("cw-form").innerHTML = form
      ? `<form data-cw-form="${key}" class="cw-form">${form.fields.map(field).join("")}<button type="submit" class="btn-action btn-primary">Save</button></form>`
      : "";
  }

  formValues(key, formEl) {
    const values = {};
    CASE_FORMS[key].fields.forEach(f => {
      const input = formEl.elements[f.name];
      if (f.type === "checkbox") values[f.name] = input.checked;
      else if (input.value !== "") values[f.name] = f.type === "number" ? Number(input.value) : input.value;
    });
    return values;
  }

  async handleSubmit(event) {
    event.preventDefault();
    const formEl = event.target;
    const key = formEl.getAttribute("data-cw-form");
    const button = formEl.querySelector("button[type=submit]");
    button.disabled = true;
    try {
      let done = "Saved.";
      if (key === "survey") {
        this.message("Reading your location...");
        done = await this.saveSurvey(this.formValues(key, formEl));
        formEl.reset();
        if (!navigator.onLine) return this.message(done);
      } else if (key === "places") return await this.uploadPlaces(formEl);
      else if (key === "import") done = await this.importFile(formEl);
      else {
        const values = this.formValues(key, formEl);
        await this.request(CASE_FORMS[key].path(encodeURIComponent(this.projectId), values), { json: values });
      }
      await this.refresh();
      this.message(done);
    } catch (e) {
      this.message(e.message, true);
    } finally {
      button.disabled = false;
    }
  }

  /** Stored on the phone first, then sent. Without signal it goes out when the connection returns. */
  async saveSurvey(values) {
    const sync = window.DHARTI_FIELD_SYNC;
    const parcel = this.parcels.find(p => p.parcel_code === values.parcel_code);
    const spot = await sync.captureGps().catch(() => {
      throw new Error("Your location could not be read. Allow location access and try again outdoors.");
    });
    const saved = await sync.enqueueSurvey({
      ...spot,
      project_id: this.projectId,
      parcel_id: parcel.id,
      base_updated_at: parcel.updated_at,
      possession_observed: values.possession_observed,
      measured_area_sqm: values.measured_area_sqm,
      remarks: values.remarks
    });
    const result = (await sync.flushQueue(window.proposalGateway.authToken)).items.find(i => i.client_uuid === saved.client_uuid);
    if (result.status === "SYNCED") return "Survey sent.";
    if (result.status === "CONFLICT") return "Survey sent. The parcel's record changed meanwhile, so the district office will review it.";
    if (result.status === "REFUSED") throw new Error(result.error);
    return "Survey saved on this device. It will be sent when the connection returns.";
  }

  async importFile(formEl) {
    const body = new FormData();
    body.append("project_id", this.projectId);
    body.append("file", formEl.elements.file.files[0]);
    const job = await this.request(`/api/imports/${formEl.elements.kind.value}`, { method: "POST", body });
    const problems = (job.errors || []).slice(0, 3)
      .map(e => `${e.row ? "Row " + e.row + ": " : ""}${e.error || e.warning}`).join(" ");
    return `${job.records_accepted} accepted, ${job.records_quarantined} need review, ${job.records_rejected} rejected. ${problems}`;
  }

  handleClick(event) {
    const action = event.target.getAttribute("data-cw");
    if (action === "close") this.close();
    if (action === "map") this.showOnDashboard();
  }

  /** Replaces the demo corridor in the dashboard, ribbon and map with this project. */
  showOnDashboard() {
    const parcels = this.parcels.map(p => ({
      parcel_id: p.id,
      ulpin: p.ulpin,
      survey_number: p.survey_number,
      sub_division: p.sub_division || "1",
      village: p.village || "",
      taluk: p.taluk || "",
      district: p.district || "",
      chainage_start_km: p.chainage_start_km,
      chainage_end_km: p.chainage_end_km,
      polygon_area_sqm: p.polygon_area_sqm,
      ror_area_sqm: p.ror_area_sqm,
      owner_name: (p.owners || []).map(o => o.owner_name).join(", ") || null,
      state: CASE_PARCEL_STATES[p.state_status] || p.state_status,
      sanctioned_amount_inr: p.sanctioned_amount_inr,
      disbursed_amount_inr: p.disbursed_amount_inr,
      bank_utr: null,
      court_stay: p.has_court_stay,
      boundary_wkt: p.geometry_wkt || null
    }));
    window.dataStore.isLive = true;
    window.dataStore.live = {
      stageLabel: this.data.case && this.data.case.stage_label,
      blockedBy: this.data.case ? this.data.case.blocked_by : [],
      forecast: this.data.forecast
    };
    const sum = (list, pick) => list.reduce((total, p) => total + Number(pick(p) || 0), 0);
    const unpaid = p => Math.max(p.sanctioned_amount_inr - p.disbursed_amount_inr, 0);
    window.moneyFlowEngine.setLive({
      budget: Number(this.data.budget_cr || 0) * 1e7,
      sanctioned: sum(this.parcels, p => p.sanctioned_amount_inr),
      paid: sum(this.parcels, p => p.disbursed_amount_inr),
      held: sum(this.parcels.filter(p => p.has_court_stay), unpaid),
      pending: sum(this.parcels.filter(p => !p.has_court_stay), unpaid)
    });
    window.dataStore.households = this.households.map(h => ({
      household_id: h.household_code, head: h.head_name, category: h.category, count: h.family_member_count,
      vulnerable: h.is_vulnerable, award: h.has_award_mapping, rnr: h.has_rnr_mapping, parcel: ""
    }));
    window.app.syncIngestedCorridor({
      project_id: this.projectId,
      project_name: this.data.project_name,
      alignment_length_km: this.data.alignment_length_km,
      state: this.data.state,
      district: this.data.district,
      statutory_act: this.data.case ? this.data.case.statutory_act : undefined,
      source_label: "DHARTI database"
    }, parcels);
    this.close();
    window.closeProposalGateway();
    window.app.switchTab("cockpit");
    window.app.showNotification(`Showing live records of ${this.data.project_name}.`, "success");
  }
}

window.escapeHtml = escapeHtml;
window.caseWorkspace = new CaseWorkspace();
