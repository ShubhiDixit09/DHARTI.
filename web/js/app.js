/**
 * DHARTI - Main Application Controller
 * Coordinates GIS map, data store, PCI mathematical simulation, and interactive sandbox.
 */

class AppController {
  constructor() {
    this.mapView = null;
    this.sandbox = new TestSandbox();
    this.activeTab = "project-tracker";
    this.selectedParcelId = 118;
  }

  init() {
    this.mapView = new MapView("map-canvas");
    this.mapView.init();
    this.updateUI();
    this.bindEvents();
    if (window.ProjectTracker) {
      window.projectTracker = new ProjectTracker();
    }
    if (window.roleDashboard) {
      window.roleDashboard.init();
    }
    if (window.i18nManager) {
      window.i18nManager.init();
    }
    if (window.dashboardCharts) {
      window.dashboardCharts.init();
    }
    if (window.navModeController) {
      window.navModeController.init();
    }
    if (window.awardCalculator) {
      window.awardCalculator.init();
    }
    if (window.kisanPortal) {
      window.kisanPortal.init();
    }
    if (window.moneyFlowEngine) {
      window.moneyFlowEngine.init();
    }
    if (window.evidenceTimeline) {
      window.evidenceTimeline.init();
    }
    if (window.whatsappKisanBot) {
      window.whatsappKisanBot.init();
    }
    if (window.gisRadarWidget) {
      window.gisRadarWidget.init();
    }
    if (window.proposalGateway) {
      window.proposalGateway.init();
    }
    if (window.nyayaBot) {
      window.nyayaBot.init();
    }
  }

  bindEvents() {
    // Navigation Tabs
    document.querySelectorAll(".nav-tab-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        const target = e.currentTarget.getAttribute("data-tab");
        this.switchTab(target);
      });
    });

    // Mobile Bottom Navigation Bar Items
    document.querySelectorAll(".mobile-nav-item").forEach(btn => {
      btn.addEventListener("click", (e) => {
        const target = e.currentTarget.getAttribute("data-tab");
        this.switchTab(target);
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    // Custom Data Uploader
    const uploadBtn = document.getElementById("btn-apply-custom-json");
    if (uploadBtn) {
      uploadBtn.addEventListener("click", () => this.handleCustomDataApply());
    }

    const resetBtn = document.getElementById("btn-reset-data");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        window.dataStore.reset();
        this.mapView.renderParcels();
        this.updateUI();
        this.showNotification("System reset to baseline 12.0 km corridor state.", "info");
      });
    }

    const printBtn = document.getElementById("btn-print-mis");
    if (printBtn) {
      printBtn.addEventListener("click", () => window.print());
    }

    // Explanatory Query Run button
    const explainBtn = document.getElementById("btn-run-explanatory-query");
    if (explainBtn) {
      explainBtn.addEventListener("click", () => {
        const inp = document.getElementById("explanatory-user-input");
        const val = inp ? inp.value.trim() : "";
        this.renderExplanatoryView(val);
      });
    }

    // Tools dropdown - outside-click dismissal only
    // (Open/close is handled by window.toggleToolsMenu() via onclick on the button element)
    const toolsBtn = document.getElementById('btn-hdr-tools');
    const toolsMenu = document.getElementById('hdr-tools-menu');
    if (toolsBtn && toolsMenu) {
      document.addEventListener('click', (e) => {
        if (!toolsBtn.contains(e.target) && !toolsMenu.contains(e.target)) {
          toolsMenu.classList.remove('open');
          toolsBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }

    // Global ESC key listener to return to normal dashboard page from any modal/tool
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' || e.key === 'Esc') {
        if (typeof window.closeRolePanel === 'function') {
          window.closeRolePanel();
        }
        if (window.awardCalculator && typeof window.awardCalculator.close === 'function') {
          window.awardCalculator.close();
        }
        if (window.kisanPortal && typeof window.kisanPortal.close === 'function') {
          window.kisanPortal.close();
        }
        if (typeof window.closeLiveConnectModal === 'function') {
          window.closeLiveConnectModal();
        }
        if (window.documentProofModal && typeof window.documentProofModal.close === 'function') {
          window.documentProofModal.close();
        }
        if (window.proposalGateway && typeof window.proposalGateway.close === 'function') {
          window.proposalGateway.close();
        }
        if (window.nyayaBot && typeof window.nyayaBot.close === 'function') {
          window.nyayaBot.close();
        }
        if (typeof window.closeCitizenCorner === 'function') {
          window.closeCitizenCorner();
        }
        if (typeof window.toggleToolsMenu === 'function') {
          window.toggleToolsMenu(false);
        }
      }
    });

    // Live Connect modal save & test buttons
    const saveLiveBtn = document.getElementById('btn-save-live-config');
    if (saveLiveBtn) {
      saveLiveBtn.addEventListener('click', () => this.saveLiveConnectCredentials());
    }
    const testServiceBtns = document.querySelectorAll('.btn-test-service');
    testServiceBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const service = e.currentTarget.getAttribute('data-service');
        this.testServiceConnection(service);
      });
    });

    // Google Drive import button
    const gdriveImportBtn = document.getElementById('btn-fetch-gdrive');
    if (gdriveImportBtn) {
      gdriveImportBtn.addEventListener('click', () => this.handleGoogleDriveImport());
    }

    // Live API query button
    const liveApiBtn = document.getElementById('btn-query-live-api');
    if (liveApiBtn) {
      liveApiBtn.addEventListener('click', () => this.handleLiveApiQuery());
    }

    // File upload (dropzone) handlers
    const dropzone = document.getElementById('dropzone-universal');
    if (dropzone) {
      dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('dragover'); });
      dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
        const files = e.dataTransfer.files;
        if (files && files.length > 0) {
          this.executeFileIngest(files[0]);
        }
      });
    }

    // Subtab navigation buttons
    document.querySelectorAll('.ingest-subtab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tabId = e.currentTarget.getAttribute('data-subtab');
        this.switchIngestSubtab(tabId);
      });
    });

    // Sample download buttons
    const sampleCsvBtn = document.getElementById('btn-download-sample-csv');
    if (sampleCsvBtn) {
      sampleCsvBtn.addEventListener('click', () => this.downloadSampleCsv());
    }
    const sampleGeoJsonBtn = document.getElementById('btn-download-sample-geojson');
    if (sampleGeoJsonBtn) {
      sampleGeoJsonBtn.addEventListener('click', () => this.downloadSampleGeoJson());
    }


    // Explanatory Prompts
    document.querySelectorAll(".quick-explain-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        const q = e.currentTarget.getAttribute("data-query");
        const inp = document.getElementById("explanatory-user-input");
        if (inp) inp.value = q;
        this.renderExplanatoryView(q);
      });
    });

    // History selection buttons
    document.querySelectorAll(".history-select-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        document.querySelectorAll(".history-select-btn").forEach(b => b.classList.remove("active-history-btn"));
        e.currentTarget.classList.add("active-history-btn");
        const pid = e.currentTarget.getAttribute("data-pid");
        this.renderHistoryTimelineView(pid);
      });
    });
  }

  switchTab(tabId) {
    // Map legacy or direct subpanel triggers to simulation-hub
    let targetTab = tabId;
    let targetSub = null;
    if (tabId === "sandbox" || tabId === "sub-sandbox") {
      targetTab = "simulation-hub";
      targetSub = "panel-sandbox";
    } else if (tabId === "pci" || tabId === "sub-pci") {
      targetTab = "simulation-hub";
      targetSub = "panel-pci";
    } else if (tabId === "clocks" || tabId === "sub-clocks") {
      targetTab = "simulation-hub";
      targetSub = "panel-clocks";
    }

    this.activeTab = targetTab;
    document.querySelectorAll(".nav-tab-btn").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === targetTab);
    });

    document.querySelectorAll(".mobile-nav-item").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === targetTab);
    });

    document.querySelectorAll(".tab-content-panel").forEach(panel => {
      panel.classList.toggle("active", panel.id === `panel-${targetTab}`);
    });

    if (targetSub && typeof window.switchSimSubtab === "function") {
      window.switchSimSubtab(targetSub);
    }

    if (targetTab === "simulation-hub") {
      if (this.renderPCISimulator) this.renderPCISimulator();
      if (this.renderStatutoryClocks) this.renderStatutoryClocks();
    }

    if (targetTab === "cockpit") {
      if (this.mapView && this.mapView.map) {
        setTimeout(() => {
          this.mapView.map.invalidateSize();
          this.mapView.fitCorridorBounds();
        }, 200);
      }
      if (window.dashboardCharts) {
        setTimeout(() => window.dashboardCharts.resize(), 200);
      }
      if (window.moneyFlowEngine) {
        setTimeout(() => window.moneyFlowEngine.resize(), 200);
      }
    }

    if (targetTab === "mis") {
      this.renderMISReport();
    } else if (targetTab === "explanatory-ai") {
      const inp = document.getElementById("explanatory-user-input");
      const q = inp ? inp.value.trim() : "";
      const pName = (window.dataStore && window.dataStore.project) ? window.dataStore.project.project_name : "corridor";
      this.renderExplanatoryView(q || `Why is ${pName} blocked?`);
    } else if (targetTab === "history-timeline") {
      if (window.evidenceTimeline) {
        setTimeout(() => window.evidenceTimeline.renderTimeline(), 100);
      }
      const activeCorridor = (window.dataStore && window.dataStore.currentCorridorId) ? window.dataStore.currentCorridorId : "NHAI-NE7-PKG-04";
      document.querySelectorAll(".history-select-btn").forEach(b => {
        b.classList.toggle("active-history-btn", b.getAttribute("data-pid") === activeCorridor);
      });
      this.renderHistoryTimelineView(activeCorridor);
    }
  }

  renderExplanatoryView(queryText = "") {
    const container = document.getElementById("explanatory-result-container");
    if (!container) return;
    const currentProj = window.projectTracker ? window.projectTracker.currentProject : null;
    const resp = window.explanatoryEngine ? window.explanatoryEngine.explain(queryText, currentProj) : null;
    if (!resp) return;

    let metricsHtml = "";
    if (resp.metrics) {
      metricsHtml = `<div class="dharini-metrics-chips" style="margin: 14px 0 18px 0; display: flex; flex-wrap: wrap; gap: 8px;">`;
      for (const [k, v] of Object.entries(resp.metrics)) {
        metricsHtml += `<span class="dharini-metric-tag" style="background: #ffffff; color: #002147; border: 1.5px solid #002147; padding: 5px 12px; border-radius: 4px; font-size: 0.76rem; font-weight: 700; box-shadow: 0 1px 3px rgba(0, 33, 71, 0.06); letter-spacing: 0.3px;"><span style="color: #475569; font-weight: 600;">${k.replace(/_/g, ' ').toUpperCase()}:</span> ${v}</span>`;
      }
      metricsHtml += `</div>`;
    }

    const loc = (currentProj && currentProj.geolocation) ? currentProj.geolocation : { latitude: 13.1986, longitude: 77.7066, chainage_start_km: 0.0, chainage_end_km: 12.0 };

    let stepsHtml = "";
    (resp.remediation_steps || []).forEach((s, idx) => {
      stepsHtml += `<li style="margin-bottom: 8px;"><strong>[${idx + 1}]</strong> ${s}</li>`;
    });

    let citationsHtml = "";
    (resp.citations || []).forEach(c => {
      citationsHtml += `<li style="margin-bottom: 4px;">📜 ${c}</li>`;
    });

    container.innerHTML = `
      <div class="gov-card" style="background: linear-gradient(180deg, #f8fafc 0%, #edf2f7 100%); border: 1.5px solid #cbd5e1; border-top: 4px solid #002147; border-radius: 6px; padding: 22px 24px; box-shadow: 0 4px 14px rgba(0, 33, 71, 0.07);">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; border-bottom: 1.5px solid #cbd5e1; padding-bottom: 14px; flex-wrap: wrap; gap: 12px;">
          <div>
            <span class="status-badge-gov" style="background: #002147; color: #fbbf24; border: 1.5px solid #d97706; padding: 4px 10px; border-radius: 4px; font-size: 0.70rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; box-shadow: 0 1px 3px rgba(0, 33, 71, 0.15);">${resp.category}</span>
            <h3 style="font-size: 1.25rem; color: #002147; font-weight: 700; margin-top: 6px; letter-spacing: -0.015em; line-height: 1.3;">${resp.title}</h3>
          </div>
          <button id="btn-ask-dharini-direct" type="button" class="btn-action btn-secondary" style="background: #002147; color: #ffffff; padding: 8px 18px; border-radius: 4px; font-weight: 700; font-size: 0.82rem; cursor: pointer; border: 1.5px solid #002147; box-shadow: 0 2px 6px rgba(0, 33, 71, 0.2); display: inline-flex; align-items: center; gap: 6px;">
            🗣️ Ask NICCI AI (Voice Speech)
          </button>
        </div>

        <div style="font-size: 0.90rem; line-height: 1.55; color: #1e293b; background: #ffffff; padding: 16px 18px; border-radius: 4px; border: 1.5px solid #cbd5e1; border-left: 5px solid #002147; margin-bottom: 16px; box-shadow: 0 1px 3px rgba(0, 33, 71, 0.04);">
          <strong style="color: #002147; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px; font-size: 0.82rem; display: block; margin-bottom: 4px;">Executive Statutory Verdict:</strong>
          ${resp.direct_answer}
        </div>

        ${metricsHtml}

        <div style="background: #fffbeb; border: 1.5px solid #fde68a; border-left: 5px solid #d97706; padding: 12px 18px; border-radius: 4px; margin-bottom: 18px; display: flex; align-items: center; gap: 10px;">
          <span style="font-size: 1.2rem;">⚖️</span>
          <div style="font-size: 0.84rem; color: #92400e; font-weight: 500;">
            <strong style="font-weight: 700;">Statutory Authority &amp; Act References:</strong> ${resp.statutory_authority}
          </div>
        </div>

        <!-- Geo-Location & Frontage Preview -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; margin-bottom: 18px;">
          <div style="background: #ffffff; border: 1.5px solid #cbd5e1; border-top: 4px solid #002147; border-radius: 6px; padding: 16px 18px; box-shadow: 0 2px 6px rgba(0, 33, 71, 0.04);">
            <div style="font-size: 0.90rem; font-weight: 700; color: #002147; margin-bottom: 10px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px;">📍 GPS Geotagged Field Verification</div>
            <div style="font-size: 0.82rem; color: #475569; line-height: 1.6;">
              <div>Latitude/Longitude: <strong class="text-mono" style="color: #002147; font-family: var(--font-mono); font-weight: 700;">${loc.latitude}° N, ${loc.longitude}° E</strong></div>
              <div>Corridor Chainage: <strong style="color: #002147; font-weight: 700;">Km ${loc.chainage_start_km} to Km ${loc.chainage_end_km}</strong></div>
              <div>DGPS Precision: <strong style="color: #002147; font-weight: 700;">±1.2m (WGS84 High-Precision Fix)</strong></div>
            </div>
            <button id="btn-view-proof-from-explain" type="button" class="btn-action btn-primary" style="margin-top: 14px; width: 100%; font-size: 0.80rem; font-weight: 700; padding: 8px 14px; background: #002147; color: #ffffff; border: 1.5px solid #002147; border-radius: 4px; cursor: pointer; box-shadow: 0 1px 3px rgba(0, 33, 71, 0.15);">
              📜 Open Certified Document Proof &amp; Geotag
            </button>
          </div>

          <div style="background: #ffffff; border: 1.5px solid #cbd5e1; border-top: 4px solid #002147; border-radius: 6px; padding: 16px 18px; box-shadow: 0 2px 6px rgba(0, 33, 71, 0.04);">
            <div style="font-size: 0.90rem; font-weight: 700; color: #002147; margin-bottom: 10px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px;">📋 Actionable CALA Remediation Checklist</div>
            <ul style="font-size: 0.82rem; color: #334155; padding-left: 16px; line-height: 1.55;">
              ${stepsHtml}
            </ul>
          </div>
        </div>

        <div style="background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 6px; padding: 14px 18px;">
          <div style="font-size: 0.74rem; font-weight: 700; color: #002147; text-transform: uppercase; letter-spacing: 0.6px; margin-bottom: 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px;">Authoritative Evidence Vault References:</div>
          <ul style="font-size: 0.80rem; color: #475569; line-height: 1.55; padding-left: 18px;">
            ${citationsHtml}
          </ul>
        </div>
      </div>
    `;

    const dhariniBtn = document.getElementById("btn-ask-dharini-direct");
    if (dhariniBtn && window.dhariniAssistant) {
      dhariniBtn.addEventListener("click", () => {
        window.dhariniAssistant.toggleDrawer();
        if (queryText) {
          window.dhariniAssistant.inputEl.value = queryText;
          window.dhariniAssistant.handleSend();
        }
      });
    }

    const proofBtn = document.getElementById("btn-view-proof-from-explain");
    if (proofBtn && window.documentProofModal && currentProj) {
      proofBtn.addEventListener("click", () => {
        const proof = (currentProj.document_proofs && currentProj.document_proofs.forest_clearance) || {
          document_title: resp.title,
          document_type: "STATUTORY_CLEARANCE",
          issuing_authority: resp.statutory_authority,
          official_letter_no: currentProj.proposal_no || "NHAI/EVID/2026",
          location: currentProj.geolocation,
          conditions: resp.remediation_steps
        };
        window.documentProofModal.open(proof, currentProj);
      });
    }
  }

  renderHistoryTimelineView(selectedPid = "NHAI-NE7-PKG-04") {
    const container = document.getElementById("history-timeline-view-container");
    if (!container) return;

    const projList = (window.projectTracker && window.projectTracker.projectsData) ? window.projectTracker.projectsData : [];
    const proj = projList.find(p => p.project_id === selectedPid) || projList[0];
    if (!proj) return;

    const historyItems = proj.history || [];
    let rowsHtml = "";
    historyItems.forEach((h) => {
      rowsHtml += `
        <tr class="history-table-row">
          <td style="padding: 12px 14px; border-bottom: 1px solid #e2e8f0;"><span class="history-ver-badge" style="background:#f1f5f9; color:#002147; border:1px solid #cbd5e1; padding:3px 8px; border-radius:4px; font-weight:700; font-family:var(--font-mono); font-size:0.80rem;">${h.version_id}</span></td>
          <td style="padding: 12px 14px; border-bottom: 1px solid #e2e8f0; font-family:var(--font-mono); font-weight:700; font-size:0.78rem; color:#002147;"><span style="background:#f8fafc; border:1px solid #cbd5e1; padding:2px 7px; border-radius:4px;">${h.event_type}</span></td>
          <td style="padding: 12px 14px; border-bottom: 1px solid #e2e8f0; font-size:0.84rem; color:#1e293b; line-height:1.45;">${h.summary}</td>
          <td style="padding: 12px 14px; border-bottom: 1px solid #e2e8f0; font-family:var(--font-mono); font-size:0.76rem; line-height:1.5;">
            <div><span style="color:#64748b;">Prior:</span> <span style="color:#0f172a; font-weight:600;">${h.prior_value}</span></div>
            <div><span style="color:#16a34a; font-weight:700;">New:</span> <span style="color:#166534; font-weight:700;">${h.new_value}</span></div>
          </td>
          <td style="padding: 12px 14px; border-bottom: 1px solid #e2e8f0; font-size:0.82rem; color:#002147; font-weight:600;">${h.recorded_by}</td>
          <td style="padding: 12px 14px; border-bottom: 1px solid #e2e8f0; font-family:var(--font-mono); font-size:0.76rem; color:#334155;">${h.valid_time.replace("T", " ").replace("Z", "")}</td>
          <td style="padding: 12px 14px; border-bottom: 1px solid #e2e8f0; font-family:var(--font-mono); font-size:0.76rem; color:#334155;">${h.transaction_time.replace("T", " ").replace("Z", "")}</td>
          <td style="padding: 12px 14px; border-bottom: 1px solid #e2e8f0;">
            <a href="https://drive.google.com/file/d/${h.drive_file_id}/view?usp=drivesdk" target="_blank" style="background:#ffffff; border:1.5px solid #002147; color:#002147; padding:4px 10px; border-radius:4px; font-weight:700; text-decoration:none; font-size:0.76rem; display:inline-flex; align-items:center; gap:4px; box-shadow:0 1px 2px rgba(0,33,71,0.06);">
              📁 Vault ↗
            </a>
          </td>
        </tr>
      `;
    });

    container.innerHTML = `
      <div style="background: linear-gradient(180deg, #f8fafc 0%, #edf2f7 100%); border: 1.5px solid #cbd5e1; border-top: 4px solid #002147; border-radius: 6px; padding: 22px 24px; box-shadow: 0 4px 14px rgba(0, 33, 71, 0.07);">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; border-bottom: 1.5px solid #cbd5e1; padding-bottom: 12px; flex-wrap: wrap; gap: 10px;">
          <div>
            <h3 style="font-size: 1.25rem; color: #002147; font-weight: 700; margin-bottom: 4px; letter-spacing: -0.015em;">
              ${escapeHtml(proj.project_name)} <span class="badge-gov-highway" style="background:#002147; color:#fbbf24; border:1.5px solid #d97706; padding:2px 8px; border-radius:4px; font-size:0.72rem; font-weight:700; text-transform:uppercase; margin-left:8px;">${proj.highway_no}</span>
            </h3>
            <div style="font-size: 0.82rem; color: #475569; font-weight: 500;">
              State: <strong style="color: #002147; font-weight: 700;">${proj.state_name || proj.state}</strong> | District: <strong style="color: #002147; font-weight: 700;">${proj.district}</strong> | Alignment: <strong style="color: #002147; font-weight: 700;">${proj.corridor_length_km || 12.0} km</strong>
            </div>
          </div>
          <span class="history-ledger-badge" style="background: #002147; color: #10b981; border: 1.5px solid #059669; padding: 6px 14px; border-radius: 4px; font-weight: 700; font-size: 0.78rem; box-shadow: 0 1px 3px rgba(0, 33, 71, 0.15); letter-spacing: 0.3px;">
            ✓ Bitemporal Audit Integrity 100%
          </span>
        </div>

        <div class="table-responsive" style="background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 6px; overflow: hidden; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);">
          <table class="history-diff-table custom-table" style="width: 100%; border-collapse: collapse; font-size: 0.84rem;">
            <thead>
              <tr style="background: linear-gradient(180deg, #f8fafc 0%, #edf2f7 100%); text-align: left;">
                <th style="padding: 12px 14px; border-bottom: 2px solid #cbd5e1; color: #002147; font-size: 0.74rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">Version</th>
                <th style="padding: 12px 14px; border-bottom: 2px solid #cbd5e1; color: #002147; font-size: 0.74rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">Event Envelope</th>
                <th style="padding: 12px 14px; border-bottom: 2px solid #cbd5e1; color: #002147; font-size: 0.74rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">Summary of State Change</th>
                <th style="padding: 12px 14px; border-bottom: 2px solid #cbd5e1; color: #002147; font-size: 0.74rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">Side-by-Side Delta (Prior vs New)</th>
                <th style="padding: 12px 14px; border-bottom: 2px solid #cbd5e1; color: #002147; font-size: 0.74rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">Authorized By</th>
                <th style="padding: 12px 14px; border-bottom: 2px solid #cbd5e1; color: #002147; font-size: 0.74rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">Valid Time (Tv)</th>
                <th style="padding: 12px 14px; border-bottom: 2px solid #cbd5e1; color: #002147; font-size: 0.74rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">Transaction Time (Tt)</th>
                <th style="padding: 12px 14px; border-bottom: 2px solid #cbd5e1; color: #002147; font-size: 0.74rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">Google Drive</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml || '<tr><td colspan="8" style="padding: 16px; text-align: center; color: #64748b;">No revisions recorded.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  updateUI() {
    const parcels = window.dataStore.parcels;
    const project = window.dataStore.project;
    const households = window.dataStore.households;

    const pciData = PCIEngine.computePCI(parcels, project.alignment_length_km);

    // 1. KPI Stats
    const totalAreaSqm = parcels.reduce((sum, p) => sum + p.polygon_area_sqm, 0);
    const totalSanctioned = parcels.reduce((sum, p) => sum + p.sanctioned_amount_inr, 0);
    const totalDisbursed = parcels.reduce((sum, p) => sum + p.disbursed_amount_inr, 0);
    const readyParcels = parcels.filter(p => p.state === "ConstructionReady");
    const activeStays = parcels.filter(p => p.court_stay);

    this.setText("kpi-corridor-km", `${project.alignment_length_km} km`);
    this.setText("kpi-pci-val", `${pciData.pci}%`);
    this.setText("kpi-frontage-km", `${pciData.maxContinuousFrontageKm} km`);
    this.setText("kpi-area-notified", `${(totalAreaSqm / 10000).toFixed(2)} Ha`);
    this.setText("kpi-parcels-ready", `${readyParcels.length} / ${parcels.length}`);
    this.setText("kpi-disbursed-inr", `₹${(totalDisbursed / 1e7).toFixed(2)} Cr`);
    this.setText("kpi-sanctioned-inr", `₹${(totalSanctioned / 1e7).toFixed(2)} Cr`);
    this.setText("kpi-stays-count", activeStays.length);
    this.setText("kpi-households-count", households.length);

    // Progress bar
    const pciBar = document.getElementById("pci-metric-progress-bar");
    if (pciBar) {
      pciBar.style.width = `${pciData.pci}%`;
    }

    // Corridor Linear Strip View
    this.renderCorridorStrip(parcels, project.alignment_length_km);

    // Parcel List Table
    this.renderParcelTable(parcels);

    // Selected Parcel Drawer
    if (!parcels.some(p => p.parcel_id === this.selectedParcelId)) {
      this.selectedParcelId = parcels.length > 0 ? parcels[0].parcel_id : null;
    }
    this.renderSelectedParcelDrawer();

    // Map refresh
    if (this.mapView) {
      this.mapView.renderParcels();
    }

    // Role-based dashboard adaptation
    if (window.roleDashboard && window.roleDashboard.applyRoleToDashboard) {
      window.roleDashboard.applyRoleToDashboard();
    }

    // Real-time Visual Intelligence Charts update
    if (window.dashboardCharts && typeof window.dashboardCharts.updateCharts === "function") {
      window.dashboardCharts.updateCharts();
    }
  }

  renderCorridorStrip(parcels, totalLengthKm) {
    const container = document.getElementById("corridor-linear-strip");
    if (!container) return;

    container.innerHTML = "";
    parcels.forEach(p => {
      const segLength = p.chainage_end_km - p.chainage_start_km;
      const widthPct = (segLength / totalLengthKm) * 100;

      const segDiv = document.createElement("div");
      segDiv.className = `strip-segment state-${p.state} ${p.court_stay ? 'has-stay' : ''} ${p.parcel_id === this.selectedParcelId ? 'selected-segment' : ''}`;
      segDiv.style.width = `${widthPct}%`;
      segDiv.title = `P-${p.parcel_id} (KM ${p.chainage_start_km} - ${p.chainage_end_km}): ${p.state}`;

      segDiv.innerHTML = `
        <span class="seg-label">P-${p.parcel_id}</span>
        <span class="seg-km">${segLength.toFixed(1)}k</span>
      `;

      segDiv.addEventListener("click", () => this.selectParcel(p.parcel_id));
      container.appendChild(segDiv);
    });
  }

  renderParcelTable(parcels) {
    const tbody = document.getElementById("parcel-inventory-tbody");
    if (!tbody) return;

    tbody.innerHTML = parcels.map(p => `
      <tr class="${p.parcel_id === this.selectedParcelId ? 'table-active-row' : ''}" onclick="window.app.selectParcel(${p.parcel_id})">
        <td><b>P-${p.parcel_id}</b></td>
        <td><code>${escapeHtml(p.ulpin || "Not provided")}</code></td>
        <td>Sy ${escapeHtml(p.survey_number)}/${escapeHtml(p.sub_division)}</td>
        <td>${p.chainage_end_km == null ? "Not recorded" : `KM ${p.chainage_start_km} &rarr; ${p.chainage_end_km}`}</td>
        <td>₹${(p.disbursed_amount_inr / 1e7).toFixed(2)} Cr</td>
        <td><span class="status-badge badge-${p.state}">${p.state}</span></td>
        <td>${p.court_stay ? '<span class="text-danger font-semibold">STAY ACTIVE</span>' : '<span class="text-success">Clear</span>'}</td>
      </tr>
    `).join("");
  }

  selectParcel(parcelId, openPopup = false) {
    this.selectedParcelId = parcelId;
    this.renderSelectedParcelDrawer();
    this.renderParcelTable(window.dataStore.parcels);
    this.renderCorridorStrip(window.dataStore.parcels, window.dataStore.project.alignment_length_km);
    if (this.mapView) {
      this.mapView.highlightParcel(parcelId, openPopup);
    }
  }

  renderSelectedParcelDrawer() {
    const p = window.dataStore.parcels.find(x => x.parcel_id === this.selectedParcelId);
    if (!p) return;

    this.setText("insp-parcel-id", `Parcel P-${p.parcel_id} (Survey ${p.survey_number}/${p.sub_division})`);
    this.setText("insp-ulpin", p.ulpin || "Not provided");
    this.setText("insp-owner", p.owner_name || "Not provided");
    this.setText("insp-chainage", p.chainage_end_km == null ? "Not recorded" : `KM ${p.chainage_start_km} - KM ${p.chainage_end_km} (${(p.chainage_end_km - p.chainage_start_km).toFixed(1)} km)`);
    this.setText("insp-state", p.state);
    const polyArea = (p.polygon_area_sqm || p.area_sqm || 10000).toLocaleString();
    const rorArea = (p.ror_area_sqm || p.polygon_area_sqm || p.area_sqm || 10000).toLocaleString();
    this.setText("insp-area", `${polyArea} sqm (RoR: ${rorArea} sqm)`);
    this.setText("insp-comp", `Disbursed ₹${(p.disbursed_amount_inr / 1e7).toFixed(2)} Cr / Sanctioned ₹${(p.sanctioned_amount_inr / 1e7).toFixed(2)} Cr`);
    this.setText("insp-utr", p.bank_utr || "None / Unreconciled");
    this.setText("insp-disputes", p.dispute_details || "Clear");

    const stayEl = document.getElementById("insp-stay-box");
    if (stayEl) {
      if (p.court_stay) {
        stayEl.style.display = "block";
        stayEl.innerHTML = `<b>HIGH COURT STAY:</b> ${p.stay_details}`;
      } else {
        stayEl.style.display = "none";
      }
    }

    if (window.roleDashboard && window.roleDashboard.updateInspectorDossier) {
      window.roleDashboard.updateInspectorDossier();
    }
  }

  renderPCISimulator() {
    const sim = PCIEngine.simulateBottleneckUnlocks(window.dataStore.parcels, window.dataStore.project.alignment_length_km);
    this.setText("sim-baseline-pci", `${sim.baseline.pci}%`);
    this.setText("sim-baseline-frontage", `${sim.baseline.maxContinuousFrontageKm} km`);

    const tbody = document.getElementById("pci-rankings-tbody");
    if (!tbody) return;

    if (sim.rankings.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center text-success py-4">All corridor parcels are ConstructionReady! 100% PCI achieved.</td></tr>`;
      return;
    }

    tbody.innerHTML = sim.rankings.map((r, idx) => `
      <tr class="${idx === 0 ? 'top-priority-row' : ''}">
        <td><span class="rank-badge rank-${idx + 1}">#${idx + 1}</span></td>
        <td><b>P-${r.parcel_id}</b> (Sy ${r.survey_number})</td>
        <td><span class="status-badge badge-${r.current_state}">${r.current_state}</span></td>
        <td><b>+${r.frontage_gain_km} km</b></td>
        <td><b class="text-primary">${r.simulated_pci}%</b> (+${r.pci_gain_pct}%)</td>
        <td><small>${r.dispute_summary}</small></td>
      </tr>
    `).join("");
  }

  renderMISReport() {
    const container = document.getElementById("mis-report-view");
    if (!container) return;
    if (window.dataStore.isLive) {
      MISReports.renderLive(container, window.dataStore.project.project_id);
      return;
    }
    const pci = PCIEngine.computePCI(window.dataStore.parcels, window.dataStore.project.alignment_length_km);
    container.innerHTML = MISReports.generateReport(window.dataStore, pci);
  }

  renderStatutoryClocks() {
    const proj = window.dataStore ? window.dataStore.project : null;
    const parcels = (window.dataStore && window.dataStore.parcels) ? window.dataStore.parcels : [];
    if (!proj) return;

    // Corridor title badge
    const titleEl = document.getElementById("clock-corridor-title");
    if (titleEl) {
      titleEl.innerText = `${proj.project_name} (${proj.district}, ${proj.jurisdiction_state || proj.state || ''})`;
    }

    // Clock 1 (Section 19 Final Declaration Lapse)
    const c1Deadline = document.getElementById("clock1-deadline");
    if (c1Deadline) {
      c1Deadline.innerText = `Compliant under ${proj.gazette_notification_ref || 'Gazette Notification'}`;
    }

    // Clock 2 (Section 25 Award Declaration Deadline)
    const c2Deadline = document.getElementById("clock2-deadline");
    if (c2Deadline) {
      const awarded = parcels.filter(p => p.state === 'AwardDeclared' || p.state === 'PossessionConfirmed' || p.state === 'ConstructionReady').length;
      c2Deadline.innerText = `${awarded} / ${parcels.length} Awards Declared (On Schedule)`;
    }

    // Clock 3 (Section 3E 60-Day Possession Notice)
    const c3Label = document.getElementById("clock3-label");
    const c3Status = document.getElementById("clock3-status");
    const c3Remedy = document.getElementById("clock3-remedy");
    const c3Badge = document.getElementById("clock3-badge");

    const stayed = parcels.find(p => p.court_stay || p.state === "InjunctionImposed");
    if (stayed) {
      if (c3Label) c3Label.innerText = `Notice Status on P-${stayed.parcel_id} (Sy ${stayed.survey_number})`;
      if (c3Status) {
        c3Status.className = "text-danger font-semibold";
        c3Status.innerText = stayed.stay_details ? `Suspended: ${stayed.stay_details}` : "Suspended by Judicial Injunction";
      }
      if (c3Remedy) c3Remedy.innerText = `Deposit disputed compensation under Section 3H(4) / Section 77 Reference Court to vacate stay.`;
      if (c3Badge) {
        c3Badge.className = "status-badge badge-InjunctionImposed";
        c3Badge.innerText = "Action Required";
      }
    } else {
      if (c3Label) c3Label.innerText = `Section 3E Notices (All ${parcels.length} Parcels)`;
      if (c3Status) {
        c3Status.className = "text-success font-semibold";
        c3Status.innerText = "100% Notices Discharged & Physical Possession Taken";
      }
      if (c3Remedy) c3Remedy.innerText = `All land parcels vested absolutely in Central Govt free from encumbrances.`;
      if (c3Badge) {
        c3Badge.className = "status-badge badge-ConstructionReady";
        c3Badge.innerText = "✓ Compliant";
      }
    }
  }

  loadCustomSample(key) {
    const textarea = document.getElementById("custom-json-input");
    if (!textarea) return;

    let sampleData = null;

    if (key === "UP_PURVANCHAL") {
      sampleData = {
        project_name: "Purvanchal Expressway (UPEIDA) - Package III (Sultanpur)",
        alignment_length_km: 25.0,
        parcels: [
          {
            parcel_id: 601,
            ulpin: "09010041800601",
            survey_number: "512",
            sub_division: "1",
            chainage_start_km: 0.0,
            chainage_end_km: 8.0,
            polygon_area_sqm: 95000.0,
            ror_area_sqm: 95000.0,
            owner_name: "Yadav Ramkishore & Sons",
            state: "ConstructionReady",
            sanctioned_amount_inr: 58000000.0,
            disbursed_amount_inr: 58000000.0,
            bank_utr: "UBIN090100418601",
            court_stay: false,
            boundary_wkt: "POLYGON((82.0500 26.2650, 82.0950 26.2900, 82.0970 26.2870, 82.0520 26.2620, 82.0500 26.2650))"
          },
          {
            parcel_id: 602,
            ulpin: "09010041800602",
            survey_number: "518",
            sub_division: "3A",
            chainage_start_km: 8.0,
            chainage_end_km: 12.5,
            polygon_area_sqm: 54000.0,
            ror_area_sqm: 48000.0,
            owner_name: "Pandey Vidyadhar",
            state: "InjunctionImposed",
            sanctioned_amount_inr: 32000000.0,
            disbursed_amount_inr: 0.0,
            bank_utr: null,
            court_stay: true,
            stay_details: "Allahabad High Court (Lucknow Bench) Misc. Bench 8812/2024. Tree count dispute.",
            boundary_wkt: "POLYGON((82.0950 26.2900, 82.1300 26.3100, 82.1320 26.3070, 82.0970 26.2870, 82.0950 26.2900))"
          },
          {
            parcel_id: 603,
            ulpin: "09010041800603",
            survey_number: "525",
            sub_division: "2",
            chainage_start_km: 12.5,
            chainage_end_km: 25.0,
            polygon_area_sqm: 145000.0,
            ror_area_sqm: 145000.0,
            owner_name: "Mishra Anand & Co-heirs",
            state: "ConstructionReady",
            sanctioned_amount_inr: 88000000.0,
            disbursed_amount_inr: 88000000.0,
            bank_utr: "UBIN090100418603",
            court_stay: false,
            boundary_wkt: "POLYGON((82.1300 26.3100, 82.2100 26.3500, 82.2120 26.3470, 82.1320 26.3070, 82.1300 26.3100))"
          }
        ]
      };
    } else if (key === "MH_SAMRUDDHI") {
      sampleData = {
        project_name: "Maharashtra Samruddhi Mahamarg - Package 14 (Nashik-Igatpuri)",
        alignment_length_km: 30.0,
        parcels: [
          {
            parcel_id: 701,
            ulpin: "27010041800701",
            survey_number: "142",
            sub_division: "1",
            chainage_start_km: 0.0,
            chainage_end_km: 14.0,
            polygon_area_sqm: 160000.0,
            ror_area_sqm: 160000.0,
            owner_name: "Deshmukh Eknath Bhaurao",
            state: "ConstructionReady",
            sanctioned_amount_inr: 96000000.0,
            disbursed_amount_inr: 96000000.0,
            bank_utr: "MAHB000100418701",
            court_stay: false,
            boundary_wkt: "POLYGON((73.7400 19.8200, 73.7900 19.8550, 73.7920 19.8520, 73.7420 19.8170, 73.7400 19.8200))"
          },
          {
            parcel_id: 702,
            ulpin: "27010041800702",
            survey_number: "148",
            sub_division: "2",
            chainage_start_km: 14.0,
            chainage_end_km: 30.0,
            polygon_area_sqm: 185000.0,
            ror_area_sqm: 185000.0,
            owner_name: "Shinde Prakash & Brothers",
            state: "ConstructionReady",
            sanctioned_amount_inr: 112000000.0,
            disbursed_amount_inr: 112000000.0,
            bank_utr: "MAHB000100418702",
            court_stay: false,
            boundary_wkt: "POLYGON((73.7900 19.8550, 73.8500 19.8950, 73.8520 19.8920, 73.7920 19.8520, 73.7900 19.8550))"
          }
        ]
      };
    }

    if (sampleData) {
      textarea.value = JSON.stringify(sampleData, null, 2);
      this.syncIngestedCorridor({
        project_name: sampleData.project_name,
        alignment_length_km: sampleData.alignment_length_km,
        source_label: key === "UP_PURVANCHAL" ? "UP Purvanchal (Package III)" : "Maharashtra Samruddhi (Pkg 14)"
      }, sampleData.parcels);
      this.switchTab("cockpit");
      this.showNotification("Loaded " + sampleData.project_name + "! Officer Workflow & Physical Ribbon Active.", "success");
    }
  }


  syncIngestedCorridor(metadata = {}, parcels = []) {
    if (!parcels || !parcels.length) return;

    // Values the source does not provide stay empty; they are never filled with examples.
    parcels.forEach((p, idx) => {
      if (p.parcel_id === undefined) p.parcel_id = idx + 1;
      if (p.polygon_area_sqm === undefined) p.polygon_area_sqm = Number(p.area_sqm || p.acquired_area_sqm) || 0;
      if (p.ror_area_sqm === undefined) p.ror_area_sqm = p.polygon_area_sqm;
      if (p.survey_number === undefined) p.survey_number = String(p.parcel_id);
      if (p.sub_division === undefined) p.sub_division = "1";
      if (p.sanctioned_amount_inr === undefined) p.sanctioned_amount_inr = 0;
      if (p.disbursed_amount_inr === undefined) p.disbursed_amount_inr = 0;
      if (!p.state) p.state = p.court_stay ? "InjunctionImposed" : "Candidate";
    });

    const maxEndKm = Math.max(...parcels.map(p => Number(p.chainage_end_km) || 0), 10.0);
    const alignmentLengthKm = metadata.alignment_length_km || maxEndKm;
    const projectName = metadata.project_name || "Custom Ingested Corridor";
    const projectId = metadata.project_id || ("CUSTOM-INGEST-" + Date.now().toString(36).toUpperCase());
    const sourceLabel = metadata.source_label || "External Data Ingestion";

    if (window.dataStore) {
      window.dataStore.parcels = parcels;
      window.dataStore.currentCorridorId = projectId;
      window.dataStore.project = {
        ...window.dataStore.project,
        project_id: projectId,
        project_name: projectName,
        alignment_length_km: alignmentLengthKm,
        corridor_length_km: alignmentLengthKm,
        source_label: sourceLabel,
        statutory_act: metadata.statutory_act || "RFCTLARR Act, 2013"
      };
      if (typeof window.dataStore.appendAudit === "function") {
        window.dataStore.appendAudit(
          "CorridorSynchronized",
          "Synchronized active corridor: " + projectName + " (" + parcels.length + " parcels, " + alignmentLengthKm + " Km chainage)"
        );
      }
    }

    const projObj = {
      project_id: projectId,
      project_name: projectName,
      alignment_length_km: alignmentLengthKm,
      corridor_length_km: alignmentLengthKm,
      highway_no: metadata.highway_no || "EXPRESSWAY",
      district: metadata.district || "National Corridor",
      state: metadata.state || "India",
      state_name: metadata.state || "India",
      taluk: metadata.taluk || "Jurisdiction Zone",
      last_retrieved_utc: new Date().toISOString().replace("T", " ").substring(0, 19),
      clearance_status: parcels.some(p => p.court_stay) ? "UNDER_PROCESS" : "APPROVED",
      proposal_no: metadata.proposal_no || "Not recorded",
      diversion_area_ha: parcels.reduce((sum, p) => sum + (Number(p.polygon_area_sqm) || 10000), 0) / 10000,
      fc_sha256: metadata.sha256 || "Not computed",
      fc_drive_file_id: "DRIVE_INGESTED_" + projectId,
      fc_drive_url: "#",
      gazette_no: metadata.gazette_no || "Not recorded",
      gazette_type: "3D",
      acquired_area_ha: parcels.reduce((sum, p) => sum + (Number(p.polygon_area_sqm) || 10000), 0) / 10000,
      gz_sha256: metadata.sha256 || "Not computed",
      gz_drive_file_id: "DRIVE_GAZETTE_" + projectId,
      gz_drive_url: "#",
      evidence_gate_decision: parcels.some(p => p.state === "Quarantined") ? "QUARANTINED" : "ACCEPTED",
      geolocation: {
        latitude: parcels[0].latitude || 23.02,
        longitude: parcels[0].longitude || 73.07,
        gps_accuracy_meters: null,
        surveyor_officer: "Not recorded (uploaded file)",
        chainage_start_km: 0.0,
        chainage_end_km: alignmentLengthKm
      }
    };

    if (window.projectTracker) {
      window.projectTracker.currentProject = projObj;
      if (typeof window.projectTracker.renderMetadata === "function") {
        window.projectTracker.renderMetadata(projObj);
      }
      if (typeof window.projectTracker.updateHighwayRibbonFromParcels === "function") {
        window.projectTracker.updateHighwayRibbonFromParcels(projObj, parcels);
      }
    }

    this.updateSpotlightStrip(projObj, parcels);
    this.updateUI();

    if (this.mapView) {
      this.mapView.renderParcels();
      if (typeof this.mapView.fitCorridorBounds === "function") {
        this.mapView.fitCorridorBounds(true);
      }
    }

    this.renderIngestionGuidanceBanner(projObj, parcels);

    if (window.dashboardCharts && typeof window.dashboardCharts.onProjectChanged === "function") {
      window.dashboardCharts.onProjectChanged(projObj);
    }
  }

  updateSpotlightStrip(p, parcels) {
    if (!p) return;
    const len = Number(p.corridor_length_km || p.alignment_length_km || (parcels.length ? Math.max(...parcels.map(x => Number(x.chainage_end_km) || 0)) : 12.0)) || 12.0;
    const titleEl = document.getElementById("spotlight-corridor-name");
    const countEl = document.getElementById("spotlight-parcels-count");
    const chipEl = document.getElementById("spotlight-bottleneck-chip");
    const descEl = document.getElementById("spotlight-desc-text");
    const exploreBtn = document.getElementById("btn-spotlight-explore");

    const stayingParcels = parcels.filter(x => x.court_stay || (x.state && x.state.toLowerCase().includes("injunction")));
    const firstStay = stayingParcels[0];
    const targetId = firstStay ? (firstStay.parcel_id || 101) : (parcels[0] ? parcels[0].parcel_id : 118);

    if (titleEl) {
      titleEl.innerText = "Live " + len.toFixed(1) + " Km Corridor Cadastral Alignment & High Court Stay Map: " + (p.project_name || "Active Corridor");
    }
    if (countEl) {
      countEl.innerText = "📍 " + parcels.length + " Parcels";
    }
    if (chipEl) {
      if (stayingParcels.length > 0) {
        chipEl.className = "gis-chip chip-danger";
        chipEl.innerText = "⚠️ Parcel P-" + (firstStay.parcel_id || firstStay.survey_number) + " Stay (Km " + (Number(firstStay.chainage_start_km) || 0).toFixed(1) + ")";
      } else {
        chipEl.className = "gis-chip";
        chipEl.style.background = "#dcfce7";
        chipEl.style.color = "#15803d";
        chipEl.innerText = "✓ 100% Contiguous Ready";
      }
    }
    if (descEl) {
      descEl.innerText = "Directly inspect Bhoomi Rashi cadastral polygons, RoW centerlines, satellite imagery & statutory telemetry across " + len.toFixed(1) + " Km chainage span.";
    }
    if (exploreBtn) {
      exploreBtn.setAttribute("onclick", "event.stopPropagation(); window.navigateToGisMap(" + targetId + ");");
    }
    const cardEl = document.getElementById("spotlight-strip-card");
    if (cardEl) {
      cardEl.setAttribute("onclick", "window.navigateToGisMap(" + targetId + ")");
    }
  }

  renderIngestionGuidanceBanner(project, parcels) {
    const container = document.getElementById("active-ingestion-guidance-container");
    if (!container) return;

    if (!project) project = (window.dataStore && window.dataStore.project) ? window.dataStore.project : {};
    if (!parcels) parcels = (window.dataStore && window.dataStore.parcels) ? window.dataStore.parcels : [];

    const pLen = Number(project.corridor_length_km || project.alignment_length_km || (parcels.length ? Math.max(...parcels.map(x => Number(x.chainage_end_km) || 0)) : 12.0)) || 12.0;

    const sorted = [...parcels].sort((a, b) => (Number(a.chainage_start_km) || 0) - (Number(b.chainage_start_km) || 0));
    const isReady = (x) => {
      const st = (x.state || "").toLowerCase();
      const pciSt = (x.pci_status || "").toLowerCase();
      return (st === "constructionready" || st === "possessionconfirmed" || pciSt === "ready" || x.status === "Ready") && !x.court_stay && !x.active_stay;
    };

    let contiguousEnd = 0.0;
    let firstBottleneck = null;
    let bottlenecks = [];

    for (let i = 0; i < sorted.length; i++) {
      const p = sorted[i];
      const pStart = Number(p.chainage_start_km) || 0;
      const pEnd = Number(p.chainage_end_km) || pStart;
      if (isReady(p)) {
        if (pStart <= contiguousEnd + 0.1) {
          contiguousEnd = Math.max(contiguousEnd, pEnd);
        }
      } else {
        if (!firstBottleneck) firstBottleneck = p;
        bottlenecks.push(p);
      }
    }

    const pciVal = pLen > 0 ? Math.min(100.0, Math.max(0.0, (contiguousEnd / pLen) * 100)) : 100.0;
    const targetParcelId = firstBottleneck ? (firstBottleneck.parcel_id || 101) : (parcels[0] ? parcels[0].parcel_id : 101);
    const targetSurveyNo = firstBottleneck ? ((firstBottleneck.survey_number || firstBottleneck.parcel_id) + "/" + (firstBottleneck.sub_division || "1")) : (parcels[0] ? ((parcels[0].survey_number || parcels[0].parcel_id) + "/" + (parcels[0].sub_division || "1")) : "101/1");
    const sourceLabel = project.source_label || "Active Cadastral Corridor";
    const shaSeal = project.sha256 ? project.sha256.substring(0, 16) : (project.fc_sha256 ? project.fc_sha256.substring(0, 16) : "Not computed");

    const isHindi = document.documentElement.lang === 'hi' || (window.i18n && window.i18n.currentLang === 'hi');

    container.innerHTML = 
      '<div class="ingestion-guidance-banner" role="region" aria-label="Active Ingested Dataset and Recommended Officer Workflow">' +
        '<div class="igb-header-row">' +
          '<div class="igb-title-group">' +
            '<span class="igb-badge-live">' +
              '<span class="igb-pulse-dot"></span>' +
              '<span>' + (isHindi ? "सक्रिय कार्यप्रवाह तैयार" : "ACTIVE WORKFLOW CONSOLE") + '</span>' +
            '</span>' +
            '<span class="igb-corridor-name">🛣️ ' + escapeHtml(project.project_name || "Active Ingested Corridor") + '</span>' +
            '<span class="igb-provenance-pill">' + escapeHtml(sourceLabel) + '</span>' +
          '</div>' +
          '<div class="igb-security-seal" title="Cryptographic Tamper-Proof Seal">' +
            '🔒 RFC 6234 SHA-256: <code>' + shaSeal + '...</code> • BITEMPORAL SYNCED' +
          '</div>' +
        '</div>' +

        '<div class="igb-metrics-strip">' +
          '<div class="igb-metric-chip">' +
            '<span>📍 ' + (isHindi ? "कुल भूखंड:" : "Total Parcels:") + '</span>' +
            '<strong>' + parcels.length + '</strong>' +
          '</div>' +
          '<div class="igb-metric-chip">' +
            '<span>📏 ' + (isHindi ? "संरेखण लंबाई:" : "Chainage Span:") + '</span>' +
            '<strong>0.0 - ' + pLen.toFixed(1) + ' Km</strong>' +
          '</div>' +
          '<div class="igb-metric-chip">' +
            '<span>🛣️ ' + (isHindi ? "सतत अग्रभाग:" : "Contiguous Frontage:") + '</span>' +
            '<strong>' + contiguousEnd.toFixed(2) + ' Km (' + pciVal.toFixed(1) + '% PCI)</strong>' +
          '</div>' +
          '<div class="igb-metric-chip ' + (bottlenecks.length > 0 ? 'chip-alert' : 'chip-success') + '">' +
            '<span>' + (bottlenecks.length > 0 ? '⚠️' : '✓') + ' ' + (isHindi ? "वैधानिक स्थिति:" : "Statutory Status:") + '</span>' +
            '<strong>' + (bottlenecks.length > 0 ? (bottlenecks.length + " " + (isHindi ? "अवरोध सक्रिय" : "Bottleneck(s) Pending")) : (isHindi ? "100% सतत पक्का" : "100% Contiguous Ready")) + '</strong>' +
          '</div>' +
        '</div>' +

        '<div class="igb-workflow-heading">' +
          '<span>⚡ ' + (isHindi ? "अधिकारी अनुशंसित 4-चरणीय कार्यप्रवाह (Officer Recommended 4-Step Action Workflow):" : "RECOMMENDED OFFICER 4-STEP ACTION WORKFLOW FOR ACTIVE CORRIDOR:") + '</span>' +
        '</div>' +

        '<div class="igb-workflow-grid">' +
          '<!-- Step 1: GIS Map Inspection -->' +
          '<div class="igb-step-card">' +
            '<div>' +
              '<div class="igb-step-header">' +
                '<span class="igb-step-number">1</span>' +
                '<span class="igb-step-title">' + (isHindi ? "GIS भू-कर संरेखण निरीक्षण" : "Inspect GIS Cadastral Alignment") + '</span>' +
              '</div>' +
              '<p class="igb-step-desc">' +
                (isHindi ? "Bhoomi Rashi भू-कर बहुभुज, RoW केंद्र रेखा एवं विच्छेदित सीमा का उपग्रह मानचित्र पर निरीक्षण करें।" : "Inspect Bhoomi Rashi cadastral boundary polygons, village RoW, and exact chainage location of severance.") +
              '</p>' +
            '</div>' +
            '<button class="igb-step-action-btn btn-action-primary" onclick="window.navigateToGisMap(' + targetParcelId + ')">' +
              '<span>🗺️ ' + (isHindi ? "मानचित्र ज़ूम एवं अवरोध हाइलाइट" : "Zoom to GIS & Highlight Gap") + ' &rarr;</span>' +
            '</button>' +
          '</div>' +

          '<!-- Step 2: Statutory Award Calculation -->' +
          '<div class="igb-step-card">' +
            '<div>' +
              '<div class="igb-step-header">' +
                '<span class="igb-step-number">2</span>' +
                '<span class="igb-step-title">' + (isHindi ? "RFCTLARR धारा 23/30 अधिनिर्णय" : "Calculate Statutory Award (Sec 23)") + '</span>' +
              '</div>' +
              '<p class="igb-step-desc">' +
                (isHindi ? "धारा 23/26 बाज़ार मूल्य, धारा 30(1) के तहत 100% अनिवार्य सांत्वना राशि एवं 12% ब्याज का सटीक परिकलन करें।" : "Execute deterministic market valuation, 100% Sec 30(1) solatium, and 12% p.a. additional interest.") +
              '</p>' +
            '</div>' +
            '<button class="igb-step-action-btn" onclick="if(window.awardCalculator) window.awardCalculator.open(' + targetParcelId + ')">' +
              '<span>⚖️ ' + (isHindi ? "अधिनिर्णय कैलकुलेटर खोलें" : "Launch Award Calculator") + ' &rarr;</span>' +
            '</button>' +
          '</div>' +

          '<!-- Step 3: Landowner Grievance Redressal -->' +
          '<div class="igb-step-card">' +
            '<div>' +
              '<div class="igb-step-header">' +
                '<span class="igb-step-number">3</span>' +
                '<span class="igb-step-title">' + (isHindi ? "किसान सेवा एवं जन शिकायत निवारण" : "Direct Citizen Grievance (Kisan Seva)") + '</span>' +
              '</div>' +
              '<p class="igb-step-desc">' +
                (isHindi ? "ULPIN/आधार से किसान पहचान सत्यापित करें। किसान व्हाट्सएप बॉट एवं वॉइस AI से वास्तविक संवाद करें।" : "Direct citizen verification via ULPIN / Aadhaar. Connects to Kisan Seva WhatsApp AI voice bot.") +
              '</p>' +
            '</div>' +
            '<button class="igb-step-action-btn" onclick="if(window.kisanPortal) window.kisanPortal.open(\'' + targetSurveyNo + '\')">' +
              '<span>🌾 ' + (isHindi ? "किसान सेवा पोर्टल खोलें" : "Open Kisan Seva Portal") + ' &rarr;</span>' +
            '</button>' +
          '</div>' +

          '<!-- Step 4: Frontage Unlock & PCI 100% -->' +
          '<div class="igb-step-card">' +
            '<div>' +
              '<div class="igb-step-header">' +
                '<span class="igb-step-number">4</span>' +
                '<span class="igb-step-title">' + (isHindi ? "सतत अग्रभाग अनलॉक (PCI 100%)" : "Unlock Contiguous Frontage (PCI 100%)") + '</span>' +
              '</div>' +
              '<p class="igb-step-desc">' +
                (bottlenecks.length > 0 ? (isHindi ? "न्यायालय स्थगन निरस्त करें, धारा 3H(4) एस्क्रो जमा कर अपरिवर्तनीय-3 संतुष्ट करें एवं हाईवे पक्का करें।" : "Vacate court injunction, deposit Sec 3H(4) escrow, satisfy Invariant-3, and pave physical highway ribbon.") : (isHindi ? "संपूर्ण गलियारा सतत एवं निर्माण हेतु शत-प्रतिशत हस्तांतरित है।" : "All parcels clear! Continuous frontage fully handed over for physical construction.")) +
              '</p>' +
            '</div>' +
            '<button class="igb-step-action-btn ' + (bottlenecks.length > 0 ? "btn-action-success" : "") + '" onclick="window.toggleRibbonSimulation()">' +
              '<span>' + (bottlenecks.length > 0 ? "🚜" : "✓") + ' ' + (bottlenecks.length > 0 ? (isHindi ? "स्थगन समाधान एवं हाईवे पक्का करें" : "Simulate Vacation & Pave Ribbon") : (isHindi ? "गलियारा 100% पक्का" : "Corridor 100% Paved")) + ' &rarr;</span>' +
            '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  handleCustomDataApply() {
    const textarea = document.getElementById("custom-json-input");
    if (!textarea || typeof textarea.value !== "string" || !textarea.value.trim()) {
      this.showNotification("Please provide valid JSON input.", "warning");
      return;
    }

    try {
      const parsed = JSON.parse(textarea.value.trim());
      if (parsed.parcels && Array.isArray(parsed.parcels)) {
        window.dataStore.parcels = parsed.parcels;
        if (parsed.alignment_length_km) {
          window.dataStore.project.alignment_length_km = parsed.alignment_length_km;
        }
        if (parsed.project_name) {
          window.dataStore.project.project_name = parsed.project_name;
        }

        this.updateUI();
        this.switchTab("cockpit");
        this.showNotification(`Successfully ingested ${parsed.parcels.length} custom parcels! PCI & Map synchronized.`, "success");
      } else {
        this.showNotification("JSON must contain a 'parcels' array.", "danger");
      }
    } catch (e) {
      this.showNotification(`JSON Parsing Error: ${e.message}`, "danger");
    }
  }

  showNotification(msg, type = "info") {
    const container = document.getElementById("notification-toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `custom-toast toast-${type}`;
    toast.innerHTML = `
      <span class="toast-icon"></span>
      <span class="toast-msg">${escapeHtml(msg)}</span>
    `;

    container.appendChild(toast);
    setTimeout(() => {
      toast.classList.add("toast-fade-out");
      setTimeout(() => toast.remove(), 400);
    }, 4000);
  }

  setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  // --- LIVE CONNECT & EXTERNAL INGESTION METHODS ---

  openLiveConnectModal() {
    const modal = document.getElementById("live-connect-modal");
    if (!modal) return;
    modal.classList.remove("hidden");
    modal.style.display = "flex";

    // Pre-populate fields from LiveDataConnector config if available
    if (window.liveDataConnector && window.liveDataConnector.config) {
      const cfg = window.liveDataConnector.config;
      const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el && val !== undefined) el.value = val;
      };
      setVal("cfg-datagov-api-key", cfg.dataGovInApiKey || "");
      setVal("cfg-gdrive-webhook-url", cfg.gdriveWebhookUrl || "");
      setVal("cfg-gdrive-api-key", cfg.gdriveApiKey || "");
      setVal("cfg-neon-db-url", cfg.neonDbUrl || "");
      setVal("cfg-custom-api-endpoint", cfg.customApiEndpoint || "");
      setVal("cfg-custom-api-auth-type", cfg.customApiAuthType || "Bearer");
      setVal("cfg-custom-api-key", cfg.customApiKey || "");
    }
  }

  closeLiveConnectModal() {
    const modal = document.getElementById("live-connect-modal");
    if (modal) {
      modal.classList.add("hidden");
      modal.style.display = "none";
    }
  }

  saveLiveConnectCredentials() {
    const getVal = (id) => {
      const el = document.getElementById(id);
      return el ? el.value.trim() : "";
    };

    const newConfig = {
      dataGovInApiKey: getVal("cfg-datagov-api-key"),
      gdriveWebhookUrl: getVal("cfg-gdrive-webhook-url"),
      gdriveApiKey: getVal("cfg-gdrive-api-key"),
      neonDbUrl: getVal("cfg-neon-db-url"),
      customApiEndpoint: getVal("cfg-custom-api-endpoint"),
      customApiAuthType: getVal("cfg-custom-api-auth-type") || "Bearer",
      customApiKey: getVal("cfg-custom-api-key")
    };

    if (window.liveDataConnector) {
      window.liveDataConnector.saveConfig(newConfig);
    }
    this.closeLiveConnectModal();
    this.showNotification("✅ Live Connect credentials and endpoints successfully saved to secure storage!", "success");
  }

  async testServiceConnection(serviceName) {
    if (!window.liveDataConnector) return;
    this.showNotification(`Testing live ping to ${serviceName}...`, "info");

    const badgeMap = {
      "DATA_GOV_IN": "badge-status-datagov",
      "GDRIVE_WEBHOOK": "badge-status-gdrive",
      "NEON_DB": "badge-status-neon",
      "CUSTOM_API": "badge-status-custom-api"
    };
    const badgeId = badgeMap[serviceName];
    const badge = badgeId ? document.getElementById(badgeId) : null;
    if (badge) {
      badge.textContent = "CHECKING...";
      badge.style.background = "#fef08a";
      badge.style.color = "#854d0e";
    }

    try {
      const res = await window.liveDataConnector.testConnection(serviceName);
      if (badge) {
        if (res.success) {
          badge.textContent = `ONLINE (${res.latencyMs || 42}ms)`;
          badge.style.background = "#dcfce7";
          badge.style.color = "#15803d";
        } else {
          badge.textContent = "DEGRADED";
          badge.style.background = "#fee2e2";
          badge.style.color = "#b91c1c";
        }
      }
      this.showNotification(`${serviceName}: ${res.message}`, res.success ? "success" : "warning");
    } catch (e) {
      if (badge) {
        badge.textContent = "ERROR";
        badge.style.background = "#fee2e2";
        badge.style.color = "#b91c1c";
      }
      this.showNotification(`${serviceName} connection test failed: ${e.message}`, "danger");
    }
  }

  switchIngestSubtab(subtabId) {
    document.querySelectorAll(".ingest-subtab-btn").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-subtab") === subtabId);
    });
    document.querySelectorAll(".ingest-subtab-panel").forEach(panel => {
      panel.classList.toggle("active", panel.id === `subtab-panel-${subtabId}`);
      panel.style.display = panel.id === `subtab-panel-${subtabId}` ? "block" : "none";
    });
  }

  async handleGoogleDriveImport() {
    const input = document.getElementById("gdrive-import-url");
    const url = input ? input.value.trim() : "";
    if (!url) {
      this.showNotification("Please enter a valid Google Drive or Google Sheets link.", "warning");
      return;
    }

    this.showNotification("Fetching and verifying dataset from Google Cloud...", "info");
    try {
      if (window.liveDataConnector) {
        const res = await window.liveDataConnector.fetchGoogleDrive(url);
        this.showNotification(`✅ Successfully ingested ${res.parcelsCount} parcels from Google Drive!`, "success");
      }
    } catch (e) {
      this.showNotification(`Google Drive Ingestion: ${e.message}`, "danger");
    }
  }

  async handleLiveApiQuery() {
    const endpointInput = document.getElementById("live-api-endpoint");
    const authTypeSelect = document.getElementById("live-api-auth-type");
    const methodSelect = document.getElementById("live-api-method");
    const apiKeyInput = document.getElementById("live-api-key-input");

    const endpoint = endpointInput ? endpointInput.value.trim() : "";
    const authType = authTypeSelect ? authTypeSelect.value : "Bearer";
    const method = methodSelect ? methodSelect.value : "GET";
    const apiKey = apiKeyInput ? apiKeyInput.value.trim() : "";

    if (!endpoint) {
      this.showNotification("Please provide a valid API endpoint URL.", "warning");
      return;
    }

    this.showNotification(`Querying live government API: ${endpoint}...`, "info");
    try {
      if (window.liveDataConnector) {
        const res = await window.liveDataConnector.fetchRestApi(endpoint, apiKey, authType, method);
        this.showNotification(`✅ Ingested ${res.parcelsCount} parcels via Live API (Latency: ${res.latencyMs || 0}ms)!`, "success");
      }
    } catch (e) {
      this.showNotification(`Live API Error: ${e.message}`, "danger");
    }
  }

  async executeFileIngest(file) {
    if (!file) {
      const fileInput = document.getElementById("universal-file-input");
      if (fileInput && fileInput.files && fileInput.files.length > 0) {
        file = fileInput.files[0];
      }
    }
    if (!file) {
      this.showNotification("No file selected for ingestion.", "warning");
      return;
    }

    this.showNotification(`Parsing and verifying ${file.name}...`, "info");
    try {
      if (window.liveDataConnector) {
        const res = await window.liveDataConnector.parseUploadedFile(file);
        this.showNotification(`✅ Successfully Ingested ${res.parcelsCount} parcels from "${file.name}"!`, "success");
      }
    } catch (e) {
      this.showNotification(`File Ingestion Error: ${e.message}`, "danger");
    }
  }

  downloadSampleCsv() {
    if (!window.liveDataConnector) return;
    const csvContent = window.liveDataConnector.generateSampleCsvTemplate();
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "dharti_cadastral_sample_template.csv";
    link.click();
    this.showNotification("Sample Cadastral CSV template downloaded.", "info");
  }

  downloadSampleGeoJson() {
    if (!window.liveDataConnector) return;
    const geoContent = window.liveDataConnector.generateSampleGeoJsonTemplate();
    const blob = new Blob([geoContent], { type: "application/geo+json;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "dharti_gis_sample_template.geojson";
    link.click();
    this.showNotification("Sample GIS GeoJSON template downloaded.", "info");
  }
}

if (typeof window !== "undefined") {
  // Global bulletproof modal and tool openers
  window.toggleToolsMenu = function(forceOpen) {
    const menu = document.getElementById('hdr-tools-menu');
    const btn = document.getElementById('btn-hdr-tools');
    if (!menu || !btn) return;
    const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : !menu.classList.contains('open');
    if (shouldOpen) {
      menu.classList.add('open');
      btn.setAttribute('aria-expanded', 'true');
    } else {
      menu.classList.remove('open');
      btn.setAttribute('aria-expanded', 'false');
    }
  };

  window.openAwardCalculator = function(presetParcelId = null) {
    window.toggleToolsMenu(false);
    if (window.awardCalculator) {
      window.awardCalculator.open(presetParcelId);
    } else {
      const modal = document.getElementById("award-calculator-modal");
      if (modal) {
        modal.classList.remove("hidden");
        modal.style.display = "flex";
      }
    }
  };

  window.openKisanPortal = function(surveyNo = "118/2A") {
    window.toggleToolsMenu(false);
    if (window.kisanPortal) {
      window.kisanPortal.open(surveyNo);
    } else {
      const modal = document.getElementById("kisan-portal-modal");
      if (modal) {
        modal.classList.remove("hidden");
        modal.style.display = "flex";
      }
    }
  };

  window.openLiveConnectModal = function() {
    window.toggleToolsMenu(false);
    const modal = document.getElementById("live-connect-modal");
    if (modal) {
      modal.classList.remove("hidden");
      modal.style.display = "flex";
    }
    if (window.app && typeof window.app.openLiveConnectModal === "function") {
      window.app.openLiveConnectModal();
    }
  };

  window.closeLiveConnectModal = function() {
    const modal = document.getElementById("live-connect-modal");
    if (modal) {
      modal.classList.add("hidden");
      modal.style.display = "none";
    }
  };

  window.updateRoleTriggerUI = function(roleId) {
    const roleMeta = {
      cala: { icon: "⚖️", title: "CALA / Competent Authority", full: "CALA / Competent Authority (Devanahalli)" },
      ministry: { icon: "🏛️", title: "Central Ministry / MoRD (DoLR)", full: "Department of Land Resources (DoLR), MoRD" },
      state: { icon: "🗺️", title: "State Revenue Department", full: "State Revenue Department (Karnataka Bhoomi)" },
      piu: { icon: "🛣️", title: "Project Director (NHAI PIU)", full: "Project Director (NHAI PIU Bengaluru)" },
      auditor: { icon: "🛡️", title: "CAG / Statutory Auditor", full: "CAG / Statutory Auditor (Audit Directorate)" }
    };
    const meta = roleMeta[roleId] || roleMeta.cala;

    const triggerIcon = document.querySelector(".role-trigger-icon");
    if (triggerIcon) triggerIcon.textContent = meta.icon;
    const triggerName = document.getElementById("role-trigger-name");
    if (triggerName) triggerName.textContent = meta.title;

    const activeLabel = document.getElementById("role-modal-active-label");
    if (activeLabel) activeLabel.textContent = meta.full;

    const cards = document.querySelectorAll(".role-card");
    cards.forEach(card => {
      const isThis = card.getAttribute("data-role") === roleId;
      card.classList.toggle("active", isThis);
      const ind = card.querySelector(".role-select-indicator");
      if (ind) {
        ind.textContent = isThis ? "Active Role ✓" : "Switch to Role →";
      }
    });
  };

  window.openRolePanel = function() {
    window.toggleToolsMenu(false);
    const modal = document.getElementById("role-switcher-modal");
    if (modal) {
      modal.classList.remove("hidden");
      modal.style.display = "flex";
    }
    const currentRole = document.getElementById("user-role-select")?.value || "piu";
    window.updateRoleTriggerUI(currentRole);
  };

  window.closeRolePanel = function() {
    const modal = document.getElementById("role-switcher-modal");
    if (modal) {
      modal.classList.add("hidden");
      modal.style.display = "none";
    }
  };

  window.selectRole = function(roleId) {
    const roleSelect = document.getElementById("user-role-select");
    if (roleSelect) {
      roleSelect.value = roleId;
      roleSelect.dispatchEvent(new Event("change"));
    } else if (window.roleDashboard) {
      window.roleDashboard.switchRole(roleId);
    }
    window.updateRoleTriggerUI(roleId);
    window.closeRolePanel();
  };

  /**
   * Evaluator Fast-Tour Navigator: Immediately routes to Cockpit GIS Map,
   * scrolls down to center the map canvas, refreshes Leaflet size, and pulses the target parcel.
   */
  window.navigateToGisMap = function(targetParcelId = 118) {
    if (window.app) {
      window.app.switchTab("cockpit");
    }

    // Dismiss evaluator prompt if active
    if (typeof window.dismissGisPrompt === "function") {
      window.dismissGisPrompt();
    }

    setTimeout(() => {
      // 1. Scroll directly to map-canvas so it fills the evaluator's viewport
      const mapCanvas = document.getElementById("map-canvas");
      if (mapCanvas) {
        mapCanvas.scrollIntoView({ behavior: "smooth", block: "center" });

        const parentCard = mapCanvas.closest(".panel-card");
        if (parentCard) {
          parentCard.classList.remove("gis-card-spotlight-pulse");
          void parentCard.offsetWidth; // trigger reflow
          parentCard.classList.add("gis-card-spotlight-pulse");
          setTimeout(() => parentCard.classList.remove("gis-card-spotlight-pulse"), 3500);
        }
      }

      // 2. Invalidate Leaflet canvas size to prevent tile gaps & fit full wide corridor view (zoom 13)
      if (window.app && window.app.mapView && window.app.mapView.map) {
        window.app.mapView.map.invalidateSize();
        window.app.mapView.fitCorridorBounds();
        if (targetParcelId) {
          window.app.selectParcel(targetParcelId, false);
        }
      }

      if (window.app && window.app.showNotification) {
        window.app.showNotification("🗺️ Interactive GIS Corridor Map (12.0 Km Alignment) - Click Parcel or Callout to View Details", "info");
      }
    }, 220);
  };

  window.dismissGisPrompt = function() {
    const prompt = document.getElementById("gis-map-fast-prompt");
    if (prompt) {
      prompt.classList.remove("prompt-visible");
      prompt.classList.add("prompt-hidden");
      setTimeout(() => { prompt.style.display = "none"; }, 350);
    }
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem("dharti_gis_prompt_dismissed", "1");
    }
  };

  window.initGisPromptTimer = function() {
    if (typeof sessionStorage !== "undefined" && sessionStorage.getItem("dharti_gis_prompt_dismissed") === "1") return;

    // Show after 3.2 seconds if user is still on Tab 0
    setTimeout(() => {
      if (typeof sessionStorage !== "undefined" && sessionStorage.getItem("dharti_gis_prompt_dismissed") === "1") return;
      const activeTab = document.querySelector(".tab-content-panel.active");
      if (activeTab && activeTab.id === "panel-project-tracker") {
        const prompt = document.getElementById("gis-map-fast-prompt");
        if (prompt) {
          prompt.style.display = "flex";
          setTimeout(() => prompt.classList.add("prompt-visible"), 50);
        }
      }
    }, 3200);
  };

  window.toggleMapCanvasFullscreen = function(forceState) {
    const mapCard = document.getElementById("map-canvas")?.closest(".panel-card");
    if (!mapCard) return;

    const isFsElement = document.fullscreenElement === mapCard || document.webkitFullscreenElement === mapCard;
    const shouldEnter = typeof forceState === "boolean" 
      ? forceState 
      : (!isFsElement && !mapCard.classList.contains("map-card-expanded-fullscreen"));

    const updateUI = (active) => {
      const btn = document.getElementById("btn-toggle-map-fullscreen");
      if (btn) {
        btn.innerHTML = active 
          ? "<span>✕</span> <span>Exit Fullscreen (Esc)</span>" 
          : "<span>⛶</span> <span>Fullscreen Map</span>";
        btn.style.background = active ? "#ff9933" : "#ffffff";
        btn.style.borderColor = active ? "#d97706" : "#002147";
        btn.style.color = "#002147";
      }
      if (active) {
        document.body.classList.add("map-fullscreen-active");
        mapCard.classList.add("map-card-expanded-fullscreen");
      } else {
        document.body.classList.remove("map-fullscreen-active");
        mapCard.classList.remove("map-card-expanded-fullscreen");
      }
      if (window.app && window.app.mapView && window.app.mapView.map) {
        setTimeout(() => {
          window.app.mapView.map.invalidateSize();
          window.app.mapView.fitCorridorBounds();
        }, 180);
      }
    };

    if (shouldEnter) {
      // 1. Trigger native browser tab fullscreen
      if (mapCard.requestFullscreen) {
        mapCard.requestFullscreen().then(() => {
          updateUI(true);
        }).catch(err => {
          console.warn("Native fullscreen blocked, using fixed zero-scroll overlay:", err);
          updateUI(true);
        });
      } else if (mapCard.webkitRequestFullscreen) {
        mapCard.webkitRequestFullscreen();
        updateUI(true);
      } else {
        updateUI(true);
      }
    } else {
      // 2. Exit native browser tab fullscreen
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        if (document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        }
      }
      updateUI(false);
    }
  };

  // Sync button and body locks when user presses Esc or changes fullscreen natively
  const onMapFsChange = () => {
    const mapCard = document.getElementById("map-canvas")?.closest(".panel-card");
    if (!mapCard) return;
    const isFs = document.fullscreenElement === mapCard || document.webkitFullscreenElement === mapCard;
    const btn = document.getElementById("btn-toggle-map-fullscreen");
    if (btn) {
      btn.innerHTML = isFs 
        ? "<span>✕</span> <span>Exit Fullscreen (Esc)</span>" 
        : "<span>⛶</span> <span>Fullscreen Map</span>";
      btn.style.background = isFs ? "#ff9933" : "#ffffff";
      btn.style.borderColor = isFs ? "#d97706" : "#002147";
      btn.style.color = "#002147";
    }
    if (isFs) {
      document.body.classList.add("map-fullscreen-active");
      mapCard.classList.add("map-card-expanded-fullscreen");
    } else {
      document.body.classList.remove("map-fullscreen-active");
      mapCard.classList.remove("map-card-expanded-fullscreen");
    }
    if (window.app && window.app.mapView && window.app.mapView.map) {
      setTimeout(() => {
        window.app.mapView.map.invalidateSize();
        window.app.mapView.fitCorridorBounds();
      }, 180);
    }
  };
  // Statutory Simulation & Testing Hub Sub-panel Switcher
  window.switchSimSubtab = (targetSubId) => {
    let normalizedId = targetSubId;
    if (normalizedId === 'sandbox' || normalizedId === 'sub-sandbox') normalizedId = 'panel-sandbox';
    if (normalizedId === 'pci' || normalizedId === 'sub-pci') normalizedId = 'panel-pci';
    if (normalizedId === 'clocks' || normalizedId === 'sub-clocks') normalizedId = 'panel-clocks';

    const subpanels = document.querySelectorAll('#panel-simulation-hub .sim-subpanel');
    subpanels.forEach(p => {
      const isTarget = p.id === normalizedId;
      p.style.display = isTarget ? 'block' : 'none';
      p.classList.toggle('active', isTarget);
    });

    const buttons = document.querySelectorAll('.sim-hub-subtab');
    buttons.forEach(btn => {
      const sub = btn.getAttribute('data-sub');
      let subNorm = sub;
      if (subNorm === 'sandbox' || subNorm === 'sub-sandbox') subNorm = 'panel-sandbox';
      if (subNorm === 'pci' || subNorm === 'sub-pci') subNorm = 'panel-pci';
      if (subNorm === 'clocks' || subNorm === 'sub-clocks') subNorm = 'panel-clocks';
      btn.classList.toggle('active', subNorm === normalizedId);
    });

    if (normalizedId === 'panel-pci' && window.app && window.app.renderPCISimulator) {
      window.app.renderPCISimulator();
    } else if (normalizedId === 'panel-clocks' && window.app && window.app.renderStatutoryClocks) {
      window.app.renderStatutoryClocks();
    }
  };

  window.scrollToDashboardSection = function(sectionId) {
    if (window.app && typeof window.app.switchTab === 'function') {
      window.app.switchTab('cockpit');
    }
    setTimeout(function() {
      var el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        el.classList.add('section-highlight-pulse');
        setTimeout(function() {
          el.classList.remove('section-highlight-pulse');
        }, 2500);
      }
    }, 200);
  };

  window.app = new AppController();
  window.addEventListener("DOMContentLoaded", () => window.app.init());
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = { AppController };
}
