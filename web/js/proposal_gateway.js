/**
 * DHARTI - e-Adhigrahan: National Proposal Requisition & Statutory Clearance Gateway
 * SIH Problem Statement ID: 26016 (Requirement 1 & 2)
 *
 * Wired directly to the authenticated FastAPI backend:
 * - Requires officer sign-in (/api/auth/login) for state-changing actions
 * - Surfaces real HTTP 401/403/409 validation & jurisdiction errors (never fakes success)
 * - Displays real Act-specific 5-gate status derived from the persistent database
 */

class ProposalGatewayManager {
  constructor() {
    this.modal = null;
    this.proposals = [];
    this.initialized = false;
    this.TOKEN_KEY = "dharti_auth_token";
    this.USER_KEY = "dharti_auth_user";
    this.authToken = this._readSession(this.TOKEN_KEY);
    const savedUser = this._readSession(this.USER_KEY);
    this.currentUser = savedUser ? JSON.parse(savedUser) : null;
  }

  _readSession(key) {
    try {
      return typeof sessionStorage !== "undefined" ? sessionStorage.getItem(key) : null;
    } catch (e) {
      return null;
    }
  }

  _writeSession(key, val) {
    try {
      if (typeof sessionStorage !== "undefined") {
        if (val === null) sessionStorage.removeItem(key);
        else sessionStorage.setItem(key, val);
      }
    } catch (e) {}
  }

  _apiBase() {
    return (window.DHARTI_API_URL || "").replace(/\/$/, "");
  }

  _authHeaders() {
    const h = { "Content-Type": "application/json" };
    if (this.authToken) h["Authorization"] = `Bearer ${this.authToken}`;
    return h;
  }

  init() {
    this.modal = document.getElementById("proposal-gateway-modal");
    this.ensureAuthBar();
    this.loadProposals();
    this.initialized = true;
    console.log("[DHARTI] ProposalGatewayManager initialized.");
  }

  ensureAuthBar() {
    if (!this.modal) return;
    const body = this.modal.querySelector(".proof-modal-body") || this.modal.querySelector(".modal-body") || this.modal.querySelector(".prop-subtab-panel")?.parentElement;
    if (!body) return;
    let bar = document.getElementById("proposal-auth-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "proposal-auth-bar";
      bar.style.cssText = "margin-bottom: 12px; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 6px; background: #f8fafc; font-size: 0.80rem;";
      body.insertBefore(bar, body.firstChild);
    }
    if (this.currentUser && this.authToken) {
      const jur = this.currentUser.jurisdiction_district
        ? `${this.currentUser.jurisdiction_district}, ${this.currentUser.jurisdiction_state || ""}`
        : (this.currentUser.jurisdiction_state || this.currentUser.jurisdiction_level);
      bar.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <div>
            <strong style="color:#002147;">Signed in:</strong> ${escapeHtml(this.currentUser.full_name)}
            <span style="background:#dbeafe; color:#1e40af; padding:2px 6px; border-radius:3px; font-weight:700; margin-left:6px;">${this.currentUser.role}</span>
            <span style="color:#475569; margin-left:6px;">Jurisdiction: ${escapeHtml(jur)}</span>
          </div>
          ${["ADMIN", "MINISTRY_DOLR"].includes(this.currentUser.role) ? `<button type="button" onclick="window.caseWorkspace.openPlaces()" style="padding:4px 10px; font-size:0.74rem; border:1px solid #94a3b8; background:#fff; color:#0f172a; border-radius:4px; cursor:pointer;">Official place lists</button>` : ""}
          <button type="button" onclick="window.proposalGateway.logout()" style="padding:4px 10px; font-size:0.74rem; border:1px solid #94a3b8; background:#fff; color:#0f172a; border-radius:4px; cursor:pointer;">Sign Out</button>
        </div>`;
    } else {
      bar.innerHTML = `
        <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">
          <div style="color:#92400e; font-weight:600;">Officer sign-in required to submit or advance proposals (HTTP 401 enforced).</div>
          <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
            <input id="pg-login-email" type="email" placeholder="email@dharti.local" style="padding:4px 8px; border:1px solid #cbd5e1; border-radius:4px; font-size:0.76rem; width:175px;" />
            <input id="pg-login-password" type="password" placeholder="Password" style="padding:4px 8px; border:1px solid #cbd5e1; border-radius:4px; font-size:0.76rem; width:125px;" />
            <button type="button" onclick="window.proposalGateway.loginFromBar()" style="padding:4px 10px; font-size:0.76rem; font-weight:700; background:#002147; color:#fff; border:none; border-radius:4px; cursor:pointer;">Sign In</button>
          </div>
        </div>
        <div id="pg-auth-error" style="color:#b91c1c; font-weight:600; margin-top:6px; display:none;"></div>`;
    }
  }

  async loginFromBar() {
    const emailEl = document.getElementById("pg-login-email");
    const pwEl = document.getElementById("pg-login-password");
    const errEl = document.getElementById("pg-auth-error");
    const email = emailEl ? emailEl.value.trim() : "";
    const password = pwEl ? pwEl.value : "";
    if (!email || !password) {
      if (errEl) {
        errEl.textContent = "Enter both email and password.";
        errEl.style.display = "block";
      }
      return;
    }
    try {
      const res = await fetch(`${this._apiBase()}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (errEl) {
          errEl.textContent = `Sign-in failed (${res.status}): ${data.detail || "Invalid credentials"}`;
          errEl.style.display = "block";
        }
        return;
      }
      this.authToken = data.access_token;
      this.currentUser = data.user;
      this._writeSession(this.TOKEN_KEY, this.authToken);
      this._writeSession(this.USER_KEY, JSON.stringify(this.currentUser));
      this.ensureAuthBar();
      this.loadProposals();
      if (window.app) {
        window.app.showNotification(`Signed in as ${this.currentUser.full_name} (${this.currentUser.role})`, "success");
      }
    } catch (e) {
      if (errEl) {
        errEl.textContent = `Backend unreachable: ${e.message}`;
        errEl.style.display = "block";
      }
    }
  }

  async logout() {
    try {
      await fetch(`${this._apiBase()}/api/auth/logout`, {
        method: "POST",
        headers: this._authHeaders(),
        credentials: "include",
      });
    } catch (e) {}
    this.authToken = null;
    this.currentUser = null;
    this._writeSession(this.TOKEN_KEY, null);
    this._writeSession(this.USER_KEY, null);
    this.ensureAuthBar();
    this.loadProposals();
  }

  async loadProposals() {
    try {
      const res = await fetch(`${this._apiBase()}/api/proposals`, {
        headers: this._authHeaders(),
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        this.proposals = Array.isArray(data.proposals) ? data.proposals : [];
        this.renderProposalsList();
        return;
      }
    } catch (e) {
      console.warn("[ProposalGateway] Backend unavailable:", e);
    }
    this.proposals = [];
    this.renderProposalsList();
  }

  open(presetSubtab = "scrutiny") {
    if (!this.modal) this.init();
    if (!this.modal) return;
    this.modal.classList.remove("hidden");
    this.modal.style.display = "flex";
    this.ensureAuthBar();
    this.loadProposals();
    this.switchSubtab(presetSubtab);
  }

  close() {
    if (this.modal) {
      this.modal.classList.add("hidden");
      this.modal.style.display = "none";
    }
  }

  switchSubtab(subtabId) {
    document.querySelectorAll(".prop-subtab-btn").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-prop-subtab") === subtabId);
    });
    document.querySelectorAll(".prop-subtab-panel").forEach(panel => {
      panel.classList.toggle("active", panel.id === `prop-panel-${subtabId}`);
      panel.style.display = panel.id === `prop-panel-${subtabId}` ? "block" : "none";
    });
  }

  _showError(msg) {
    if (window.app && window.app.showNotification) {
      window.app.showNotification(msg, "error");
    }
    const bar = document.getElementById("pg-action-error");
    if (bar) {
      bar.textContent = msg;
      bar.style.display = "block";
    } else if (typeof alert !== "undefined") {
      console.error("[ProposalGateway]", msg);
    }
  }

  _clearError() {
    const bar = document.getElementById("pg-action-error");
    if (bar) bar.style.display = "none";
  }

  async handleFormSubmit(event) {
    event.preventDefault();
    this._clearError();
    const getVal = id => {
      const el = document.getElementById(id);
      return el ? el.value.trim() : "";
    };

    const payload = {
      project_name: getVal("prop-project-name"),
      sector: getVal("prop-sector") || "HIGHWAY",
      statutory_act: getVal("prop-act") || "RFCTLARR_2013",
      requiring_body: getVal("prop-requiring-body"),
      sponsoring_ministry: getVal("prop-ministry"),
      corridor_code: getVal("prop-highway-no") || "NEW-CORR",
      state: getVal("prop-state") || "Karnataka",
      district: getVal("prop-districts") || "Bengaluru Rural",
      alignment_length_km: parseFloat(getVal("prop-length-km")) || 10.0,
      target_area_ha: parseFloat(getVal("prop-area-ha")) || 25.0,
      budget_cr: parseFloat(getVal("prop-budget-cr")) || 100.0,
      purpose: getVal("prop-purpose") || "Public infrastructure requisition",
    };

    try {
      const res = await fetch(`${this._apiBase()}/api/proposals/submit`, {
        method: "POST",
        headers: this._authHeaders(),
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this._showError(`Submission blocked (HTTP ${res.status}): ${data.detail || "Sign in with an authorized role first."}`);
        return;
      }
      const created = data.proposal;
      this.proposals.unshift(created);
      this.renderProposalsList();
      if (window.app) {
        window.app.showNotification(`Proposal registered in database. Docket ID: ${created.docket_id}`, "success");
      }
      this.switchSubtab("scrutiny");
      const form = document.getElementById("form-submit-proposal");
      if (form) form.reset();
    } catch (e) {
      this._showError(`Backend unreachable: ${e.message}. Proposal was NOT saved.`);
    }
  }

  async advanceGate(docketId, gateNum, action = "APPROVE") {
    this._clearError();
    const remarks = `Action ${action} executed for Gate ${gateNum} via scrutiny console.`;
    try {
      const res = await fetch(`${this._apiBase()}/api/proposals/scrutiny`, {
        method: "POST",
        headers: this._authHeaders(),
        credentials: "include",
        body: JSON.stringify({
          docket_id: docketId,
          gate: gateNum,
          action,
          remarks,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this._showError(`Scrutiny action rejected (HTTP ${res.status}): ${data.detail || "Not authorized or invalid gate transition."}`);
        return;
      }
      const updated = data.proposal;
      const idx = this.proposals.findIndex(p => p.docket_id === docketId);
      if (idx >= 0 && updated) {
        this.proposals[idx] = updated;
      }
      this.renderProposalsList();
      if (window.app) {
        window.app.showNotification(`Docket ${docketId} updated -> ${updated.current_stage} (${updated.status}).`, "success");
      }
    } catch (e) {
      this._showError(`Backend unreachable: ${e.message}. Gate state unchanged.`);
    }
  }

  renderProposalsList() {
    const container = document.getElementById("proposals-cards-container");
    if (!container) return;

    const errBanner = `<div id="pg-action-error" style="display:none; background:#fef2f2; border:1px solid #fecaca; color:#991b1b; padding:8px 12px; border-radius:4px; margin-bottom:10px; font-size:0.80rem; font-weight:600;"></div>`;

    if (!this.proposals.length) {
      container.innerHTML = errBanner + `<div style="text-align: center; padding: 30px; color: #64748b;">No proposals loaded from backend database.</div>`;
      return;
    }

    const gateNames = [
      "1. Parivesh & Eco Check",
      "2. SIA & Preliminary Notice",
      "3. Objections, JMS & Concordance",
      "4. Declaration, Award & R&R",
      "5. Deposit & Possession",
    ];

    container.innerHTML = errBanner + this.proposals.map(prop => {
      const curG = prop.current_gate || 1;
      const gates = prop.gates || {};
      const synTag = prop.is_synthetic
        ? `<span style="font-size:0.68rem; background:#fef3c7; color:#92400e; padding:2px 6px; border-radius:3px; font-weight:700;">SYNTHETIC</span>`
        : `<span style="font-size:0.68rem; background:#dcfce7; color:#166534; padding:2px 6px; border-radius:3px; font-weight:700;">DB LIVE</span>`;

      const stepperHtml = gateNames.map((name, idx) => {
        const gNum = idx + 1;
        const gData = gates[`gate_${gNum}`] || { status: gNum < curG ? "APPROVED" : (gNum === curG ? "IN_PROGRESS" : "PENDING") };
        let statusBadge = "Pending";
        let statusStyle = "background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1;";
        if (gData.status === "APPROVED") {
          statusBadge = "Approved";
          statusStyle = "background: #dcfce7; color: #166534; border: 1px solid #86efac;";
        } else if (gData.status === "IN_PROGRESS") {
          statusBadge = "In Progress";
          statusStyle = "background: #fef3c7; color: #92400e; border: 1px solid #fde68a;";
        } else if (gData.status === "REJECTED") {
          statusBadge = "Rejected";
          statusStyle = "background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5;";
        }
        return `
          <div style="flex: 1; min-width: 135px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 4px; padding: 8px 10px;">
            <div style="font-size: 0.72rem; font-weight: 700; color: #002147; margin-bottom: 4px;">Gate ${gNum}</div>
            <div style="font-size: 0.75rem; font-weight: 600; color: #334155; margin-bottom: 6px; line-height: 1.2;">${name}</div>
            <span style="display: inline-block; font-size: 0.68rem; font-weight: 700; padding: 2px 6px; border-radius: 3px; ${statusStyle}">${statusBadge}</span>
          </div>`;
      }).join("");

      const closedOrRejected = prop.status === "CLOSED" || prop.status === "REJECTED";
      const actionBtnHtml = closedOrRejected
        ? `<span style="font-size: 0.78rem; font-weight: 800; color: ${prop.status === "CLOSED" ? "#166534" : "#991b1b"}; padding: 5px 12px; border-radius: 4px;">${prop.status}</span>`
        : `<button type="button" class="btn-action btn-primary" onclick="window.proposalGateway.advanceGate('${prop.docket_id}', ${curG}, 'APPROVE')" style="padding: 6px 14px; font-size: 0.78rem; font-weight: 700;">Advance Stage (Gate ${curG})</button>`;
      const caseBtnHtml = prop.project_id && this.currentUser
        ? `<button type="button" class="btn-action btn-secondary" data-project-id="${escapeHtml(prop.project_id)}" onclick="window.caseWorkspace.open(this.dataset.projectId)" style="padding: 6px 14px; font-size: 0.78rem; font-weight: 700; margin-right: 8px;">Open case record</button>`
        : "";

      return `
        <div class="gov-card" style="margin-bottom: 14px; background: #ffffff; border: 1.5px solid #cbd5e1; border-top: 3.5px solid #002147; border-radius: 6px; padding: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
            <div>
              <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                <span class="proof-badge-official" style="font-size: 0.72rem; background: #002147; color: #ffffff; padding: 2px 8px; border-radius: 3px; font-weight: 700;">${escapeHtml(prop.docket_id)}</span>
                ${synTag}
                <span style="font-size: 0.72rem; color: #334155; font-weight: 600;">${escapeHtml(prop.statutory_act || "RFCTLARR_2013")} | Stage: ${escapeHtml(prop.current_stage || "PROPOSAL_SUBMITTED")}</span>
              </div>
              <h4 style="margin: 4px 0 2px 0; color: #002147; font-size: 1.02rem; font-weight: 700;">${escapeHtml(prop.project_name)}</h4>
              <span style="font-size: 0.78rem; color: #475569;">${escapeHtml(prop.requiring_body)} | ${escapeHtml(prop.district || prop.districts || "")}, ${escapeHtml(prop.state || "")}</span>
            </div>
            <div style="text-align: right;">
              <span style="font-size: 0.74rem; color: #64748b;">Target Area / Budget</span>
              <div style="font-size: 0.94rem; font-weight: 700; color: #002147;">${prop.target_area_ha} Ha | ₹${prop.budget_cr} Cr</div>
            </div>
          </div>
          <div style="margin: 12px 0;">
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">${stepperHtml}</div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #e2e8f0; padding-top: 10px; margin-top: 10px; flex-wrap: wrap; gap: 8px;">
            <span style="font-family: var(--font-mono); font-size: 0.70rem; color: #64748b;">SHA-256: ${prop.sha256 ? prop.sha256.slice(0, 24) : "N/A"}...</span>
            <div>${caseBtnHtml}${actionBtnHtml}</div>
          </div>
        </div>`;
    }).join("");
  }
}

if (typeof window !== "undefined") {
  window.proposalGateway = new ProposalGatewayManager();
  window.openProposalGateway = (tab = "scrutiny") => window.proposalGateway.open(tab);
  window.closeProposalGateway = () => window.proposalGateway.close();
}
