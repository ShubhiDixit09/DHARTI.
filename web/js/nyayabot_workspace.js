/**
 * DHARTI - NyayaBot Template-Assisted Legal Drafting Aid Workspace
 * NOTE: Generates structured drafting aids (not formal legal advice). All drafts
 * should be reviewed by the District Legal Services Authority (DLSA) or qualified counsel.
 * 
 * Capabilities:
 * 1. Drafts for a real parcel come from the server (POST /api/drafts): recorded facts only, blanks for the rest
 * 2. Example drafts on made-up parcels, marked as examples, for these documents:
 *    - Section 15(1) Objection Petition (RFCTLARR Act 2013)
 *    - Section 64 Reference Application for Enhancement of Compensation
 *    - Article 226 High Court Writ Petition & Stay Injunction Application
 *    - Section 76 Dispute Reference on Title & Co-Sharer Apportionment
 *    - Section 6(1) Right to Information (RTI) Application for SIA & CALA Records
 *    - Section 80 CPC Notice & CALA Stay Vacation Rejoinder
 * 3. Sections of the Act that applies to the chosen project
 * 4. Checks before filing (time limits from the recorded dates, unpaid amounts, blanks left)
 * 5. One-Click Copy, PDF Export, and CALA Grievance Desk synchronization
 */

// The server's name for each template
const NYAYA_DOCUMENTS = {
  SEC15_OBJECTION: "OBJECTION", SEC64_ENHANCEMENT: "ENHANCEMENT", ART226_WRIT_STAY: "WRIT",
  SEC76_APPORTIONMENT: "APPORTIONMENT", SEC6_RTI_APPLICATION: "RTI"
};
const NYAYA_EXAMPLE = "EXAMPLE ONLY. The names, dates and figures below are made up. Choose a project above to draft for real land.";

class NyayaBotManager {
  constructor() {
    this.modal = null;
    this.currentTemplate = "SEC15_OBJECTION";
    this.currentParcelId = "p118";
    this.activeTab = "draft"; // 'draft' | 'research' | 'compliance'
    this.liveProjectId = ""; // empty while the example parcels are shown
    this.liveDraft = null;
    this.draftRequest = 0;

    // Example parcels
    this.parcelsDb = {
      p118: {
        survey: "118/2A",
        ulpin: "29010041800118",
        village: "Kundana",
        taluk: "Devanahalli",
        district: "Bengaluru Rural",
        petitioner: "Ramesh Kumar S/o Late Muniswamappa",
        coHeir: "Suresh Kumar S/o Late Muniswamappa",
        respondent1: "Competent Authority for Land Acquisition (CALA) / SDO, Devanahalli Sub-Division",
        respondent2: "National Highways Authority of India (NHAI), Project Implementation Unit, Bengaluru",
        respondent3: "State of Karnataka, represented by Principal Secretary, Revenue Department",
        acquiredAreaSqm: 17250,
        totalAreaSqm: 38400,
        circleRate: 1200,
        marketClaimRate: 2800,
        disputeType: "Title Apportionment Dispute & Compensation Undervaluation",
        assets: "24 Fruit-bearing Mango Trees, 10 Teak Trees, 2 Irrigation Borewells, 450 sq.ft Agricultural Shed",
        notifDate: "14-Aug-2025",
        awardDate: "12-Sep-2026",
        courtRef: "WP No. 4021/2023 (High Court of Karnataka)"
      },
      p101: {
        survey: "116/1",
        ulpin: "29010041800101",
        village: "Kundana",
        taluk: "Devanahalli",
        district: "Bengaluru Rural",
        petitioner: "Krishnappa Gowda S/o Venkataramanappa",
        coHeir: "None (Sole Khatedar - Khata 881)",
        respondent1: "Competent Authority for Land Acquisition (CALA) / SDO, Devanahalli",
        respondent2: "National Highways Authority of India (NHAI), PIU Bengaluru",
        respondent3: "State of Karnataka",
        acquiredAreaSqm: 10000,
        totalAreaSqm: 30050,
        circleRate: 2100,
        marketClaimRate: 3500,
        disputeType: "Residual Severance & Irrigation Pipeline Disconnection",
        assets: "15 Mango Trees, 5 Teak Trees, 1 Active Submersible Borewell",
        notifDate: "10-Jun-2025",
        awardDate: "18-Aug-2026",
        courtRef: "None"
      },
      p102: {
        survey: "117/3B",
        ulpin: "29010041800102",
        village: "Kundana",
        taluk: "Devanahalli",
        district: "Bengaluru Rural",
        petitioner: "Anjanappa M S/o Marappa",
        coHeir: "Co-sharers Khata 882",
        respondent1: "Competent Authority for Land Acquisition (CALA) / SDO, Devanahalli",
        respondent2: "National Highways Authority of India (NHAI), PIU Bengaluru",
        respondent3: "State of Karnataka",
        acquiredAreaSqm: 6500,
        totalAreaSqm: 20020,
        circleRate: 2250,
        marketClaimRate: 3800,
        disputeType: "Omission of Multi-crop Classification & Unassessed Structures",
        assets: "30 Mango Trees, 12 Teak Trees, 2 Borewells, Pump Room",
        notifDate: "14-Jul-2025",
        awardDate: "20-Aug-2026",
        courtRef: "None"
      }
    };

    // Statutory Legal Templates Definitions
    this.templates = {
      SEC15_OBJECTION: {
        title: "Section 15(1) Statutory Objection Petition",
        statute: "RFCTLARR Act, 2013 · Section 15(1) & (2)",
        forum: "Before the Competent Authority for Land Acquisition (CALA) / Special Land Acquisition Officer",
        summary: "Statutory challenge to preliminary notification challenging public purpose necessity, multi-crop agricultural preservation, and proposing feasible alternative alignment.",
        groundsPreset: "The notified land comprises multi-crop irrigated fertile agricultural land protected under Section 10 of RFCTLARR Act 2013; no public hearing was conducted under Section 4(2); a feasible non-agricultural government corridor exists 350 meters North."
      },
      SEC64_ENHANCEMENT: {
        title: "Section 64 Reference for Compensation Enhancement",
        statute: "RFCTLARR Act, 2013 · Section 64 & First Schedule",
        forum: "Before the Land Acquisition, Rehabilitation and Resettlement Authority (LARRA)",
        summary: "Formal statutory reference demanding enhancement of base market value, inclusion of omitted standing assets, 100% compulsory solatium, and 12% additional interest.",
        groundsPreset: "The Collector erroneously adopted obsolete Circle Rates of ₹1,200/sq.m instead of prevailing market sales exceeding ₹2,800/sq.m; standing assets including 2 borewells and 24 fruit-bearing mango trees were grossly undervalued under Section 29; 12% p.a. statutory interest under Section 30(3) was excluded."
      },
      ART226_WRIT_STAY: {
        title: "High Court Article 226 Stay / Injunction Petition",
        statute: "Constitution of India · Article 226 / 227",
        forum: "In the High Court of Judicature (Constitutional Writ Jurisdiction)",
        summary: "Writ of Mandamus / Certiorari seeking stay of physical dispossession and restraining demolition until Section 38 statutory deposit and title adjudication is finalized.",
        groundsPreset: "Respondents are threatening forceful demolition and dispossession in direct violation of Section 38 of RFCTLARR Act 2013 which explicitly bars taking possession prior to full deposit of compensation; an unresolved title dispute between co-sharers is sub-judice."
      },
      SEC76_APPORTIONMENT: {
        title: "Section 76 Dispute Reference on Title & Apportionment",
        statute: "RFCTLARR Act, 2013 · Section 76 & Section 77(2)",
        forum: "Before the Principal District Judge / LARRA Authority",
        summary: "Reference by interested co-sharer seeking judicial determination of rightful shares and deposit of disputed compensation in interest-bearing court escrow.",
        groundsPreset: "A bona fide dispute exists between co-heirs regarding apportionment of compensation awarded for Survey No. 118/2A; the Collector is legally obligated under Section 77(2) to deposit the disputed ₹6.90 Cr in the Principal District Court escrow account rather than releasing unilaterally."
      },
      SEC6_RTI_APPLICATION: {
        title: "Section 6(1) RTI Application for SIA & Award Dockets",
        statute: "Right to Information Act, 2005 · Section 6(1)",
        forum: "To the Public Information Officer (PIO) / Office of the CALA & SDO",
        summary: "Formal RTI requisition demanding certified copies of Social Impact Assessment (SIA) report, Gram Sabha approval resolutions, and First Schedule Award calculation sheets.",
        groundsPreset: "Information requested under Section 6(1) RTI Act regarding certified copies of: (1) SIA Expert Group appraisal report; (2) Section 11 preliminary notification publication proof; (3) Itemized joint measurement tree and structure valuation schedule."
      }
    };
  }

  init() {
    this.modal = document.getElementById("nyayabot-modal");
    if (!this.modal) return;
    this.bindEvents();
    this.loadParcelPreset(this.currentParcelId);
    console.log("[DHARTI] NyayaBotManager initialized.");
  }

  open(presetParcelId = null) {
    if (!this.modal) this.init();
    if (presetParcelId && this.parcelsDb[presetParcelId]) {
      this.currentParcelId = presetParcelId;
      this.loadParcelPreset(presetParcelId);
    }
    if (this.modal) {
      this.modal.classList.remove("hidden");
      this.modal.style.display = "flex";
      this.refreshAll();
      this.loadProjects();
    }
  }

  refreshAll() {
    if (this.liveProjectId) {
      this.requestDraft(0);
      return;
    }
    this.renderDraft();
    this.renderCitations();
    this.runComplianceAudit();
  }

  /** Offers the real projects, and starts with the one open on the dashboard. */
  async loadProjects() {
    const select = document.getElementById("nyaya-project-select");
    if (!select) return;
    try {
      const { projects } = await window.caseWorkspace.request("/api/projects");
      select.innerHTML = `<option value="">Example parcels (not real)</option>` + projects.map(p =>
        `<option value="${escapeHtml(p.project_id)}">${escapeHtml(p.project_name)}${p.is_synthetic ? " (example data)" : ""}</option>`).join("");
    } catch (e) {
      return; // no server: the examples stay available
    }
    const open = window.dataStore.isLive ? window.caseWorkspace.projectId : "";
    const wanted = this.liveProjectId || open;
    if ([...select.options].some(o => o.value === wanted)) select.value = wanted;
    if (wanted && wanted !== this.liveProjectId) await this.chooseProject(wanted);
  }

  async chooseProject(projectId) {
    const parcelSelect = document.getElementById("nyaya-parcel-select");
    this.exampleOptions = this.exampleOptions || parcelSelect.innerHTML;
    this.liveProjectId = projectId;
    this.liveDraft = null;
    this.draftRequest++; // drops answers still on their way for the parcel shown before
    ["survey", "ulpin", "area", "circle-rate", "respondent"].forEach(name => {
      const el = document.getElementById(`nyaya-input-${name}`);
      if (el) el.readOnly = Boolean(projectId); // these come from the records
    });
    if (!projectId) {
      parcelSelect.innerHTML = this.exampleOptions;
      this.currentParcelId = parcelSelect.value;
      this.loadParcelPreset(this.currentParcelId);
      this.refreshAll();
      return;
    }
    ["petitioner", "claim-rate", "assets", "grounds"].forEach(name => {
      const el = document.getElementById(`nyaya-input-${name}`);
      if (el) el.value = "";
    });
    try {
      const { parcels } = await window.caseWorkspace.request(`/api/projects/${encodeURIComponent(projectId)}/parcels`);
      if (this.liveProjectId !== projectId) return;
      parcelSelect.innerHTML = parcels.map(p =>
        `<option value="${escapeHtml(p.parcel_code)}">Survey ${escapeHtml(p.survey_number)}${p.village ? `, ${escapeHtml(p.village)}` : ""}</option>`).join("");
      this.currentParcelId = parcelSelect.value;
      if (parcels.length) this.requestDraft(0);
      else this.showLiveMessage("This project has no parcels recorded yet.");
    } catch (e) {
      this.showLiveMessage(e.message);
    }
  }

  showLiveMessage(text) {
    this.liveDraft = null;
    document.getElementById("nyaya-draft-canvas").textContent = text;
    document.getElementById("nyaya-citations-list").innerHTML = "";
    document.getElementById("nyaya-audit-checklist").innerHTML = "";
    document.getElementById("nyaya-react-trace").style.display = "none";
  }

  /** Waits for a pause in typing, then asks the server for the draft. Only the newest answer is shown. */
  requestDraft(wait = 600) {
    clearTimeout(this.draftTimer);
    const turn = ++this.draftRequest;
    this.draftTimer = setTimeout(async () => {
      const value = name => document.getElementById(`nyaya-input-${name}`).value.trim();
      try {
        const draft = await window.caseWorkspace.request("/api/drafts", {
          json: {
            parcel_code: this.currentParcelId,
            document: NYAYA_DOCUMENTS[this.currentTemplate],
            petitioner: value("petitioner"),
            claim_rate_sqm: Number(value("claim-rate")) || null,
            assets: value("assets"),
            grounds: value("grounds")
          }
        });
        if (turn !== this.draftRequest) return;
        this.liveDraft = draft;
        this.showLiveDraft();
      } catch (e) {
        if (turn === this.draftRequest) this.showLiveMessage(e.message);
      }
    }, wait);
  }

  showLiveDraft() {
    const { facts } = this.liveDraft;
    const fill = { survey: facts.survey_number, ulpin: facts.ulpin, area: facts.area_sqm, "circle-rate": facts.awarded_rate_sqm, respondent: facts.respondent };
    Object.entries(fill).forEach(([name, value]) => {
      const el = document.getElementById(`nyaya-input-${name}`);
      if (el) el.value = value ?? "";
    });
    this.renderDraft();
    this.renderCitations();
    this.runComplianceAudit();
    const used = [
      ["Act", facts.act], ["Notification", facts.notification], ["Award", facts.award],
      ["Court stays", facts.court_stays.join(", ") || "None in force"], ["Recorded owners", facts.owners.join(", ") || null]
    ];
    const trace = document.getElementById("nyaya-react-trace");
    trace.style.display = "block";
    trace.innerHTML = `<b>From the records${facts.is_synthetic ? " (example data)" : ""}</b>` + used.map(([label, value]) =>
      `<div>${label}: ${value ? escapeHtml(value) : "Not recorded or not shown"}</div>`).join("");
  }

  close() {
    if (this.modal) {
      this.modal.classList.add("hidden");
      this.modal.style.display = "none";
    }
  }

  bindEvents() {
    // Close button & backdrop
    const closeBtn = document.getElementById("btn-close-nyayabot-modal");
    if (closeBtn) closeBtn.addEventListener("click", () => this.close());
    if (this.modal) {
      this.modal.addEventListener("click", (e) => {
        if (e.target === this.modal) this.close();
      });
    }

    // Template selector
    const tmplSelect = document.getElementById("nyaya-template-select");
    if (tmplSelect) {
      tmplSelect.addEventListener("change", (e) => {
        this.currentTemplate = e.target.value;
        const tmpl = this.templates[this.currentTemplate];
        const groundsEl = document.getElementById("nyaya-input-grounds");
        if (tmpl && groundsEl && !this.liveProjectId) {
          groundsEl.value = tmpl.groundsPreset;
        }
        this.refreshAll();
      });
    }

    // Parcel preset selector
    const parcelSelect = document.getElementById("nyaya-parcel-select");
    if (parcelSelect) {
      parcelSelect.addEventListener("change", (e) => {
        this.currentParcelId = e.target.value;
        if (!this.liveProjectId) this.loadParcelPreset(this.currentParcelId);
        this.refreshAll();
      });
    }

    const projectSelect = document.getElementById("nyaya-project-select");
    if (projectSelect) projectSelect.addEventListener("change", e => this.chooseProject(e.target.value));

    const btnGenerate = document.getElementById("btn-nyaya-react-generate");
    if (btnGenerate) {
      btnGenerate.addEventListener("click", () => this.refreshAll());
    }

    // Copy button
    const btnCopy = document.getElementById("btn-nyaya-copy-draft");
    if (btnCopy) {
      btnCopy.addEventListener("click", () => this.copyDraftToClipboard());
    }

    // Print button
    const btnPrint = document.getElementById("btn-nyaya-print-draft");
    if (btnPrint) {
      btnPrint.addEventListener("click", () => window.print());
    }

    // Download button
    const btnDownload = document.getElementById("btn-nyaya-download-draft");
    if (btnDownload) {
      btnDownload.addEventListener("click", () => this.downloadDraftFile());
    }

    // Real-time input updates
    const inputIds = [
      "nyaya-input-petitioner",
      "nyaya-input-respondent",
      "nyaya-input-area",
      "nyaya-input-claim-rate",
      "nyaya-input-grounds",
      "nyaya-input-assets"
    ];
    inputIds.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener("input", () => (this.liveProjectId ? this.requestDraft() : this.renderDraft()));
      }
    });

    // Sub-tab switcher
    const tabBtns = document.querySelectorAll(".nyaya-subtab-btn");
    tabBtns.forEach(btn => {
      btn.addEventListener("click", (e) => {
        const tab = e.currentTarget.getAttribute("data-tab");
        this.switchTab(tab);
      });
    });
  }

  switchTab(tab) {
    this.activeTab = tab;
    document.querySelectorAll(".nyaya-subtab-btn").forEach(b => {
      if (b.getAttribute("data-tab") === tab) {
        b.classList.add("active");
        b.style.background = "#002147";
        b.style.color = "#ffffff";
        b.style.borderColor = "#002147";
      } else {
        b.classList.remove("active");
        b.style.background = "#ffffff";
        b.style.color = "#002147";
        b.style.borderColor = "#cbd5e1";
      }
    });

    const panelDraft = document.getElementById("nyaya-panel-draft");
    const panelResearch = document.getElementById("nyaya-panel-research");
    const panelAudit = document.getElementById("nyaya-panel-audit");

    if (panelDraft) panelDraft.style.display = tab === "draft" ? "block" : "none";
    if (panelResearch) panelResearch.style.display = tab === "research" ? "block" : "none";
    if (panelAudit) panelAudit.style.display = tab === "compliance" ? "block" : "none";
  }

  loadParcelPreset(parcelId) {
    const p = this.parcelsDb[parcelId] || this.parcelsDb["p118"];
    const tmpl = this.templates[this.currentTemplate];

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val;
    };

    setVal("nyaya-input-survey", p.survey);
    setVal("nyaya-input-ulpin", p.ulpin);
    setVal("nyaya-input-petitioner", p.petitioner);
    setVal("nyaya-input-respondent", p.respondent1);
    setVal("nyaya-input-area", p.acquiredAreaSqm);
    setVal("nyaya-input-circle-rate", p.circleRate);
    setVal("nyaya-input-claim-rate", p.marketClaimRate);
    setVal("nyaya-input-assets", p.assets);
    if (tmpl) setVal("nyaya-input-grounds", tmpl.groundsPreset);
  }

  getFormData() {
    const getVal = (id, def = "") => {
      const el = document.getElementById(id);
      return el ? (el.value.trim() || def) : def;
    };

    return {
      template: this.currentTemplate,
      survey: getVal("nyaya-input-survey", "118/2A"),
      ulpin: getVal("nyaya-input-ulpin", "29010041800118"),
      village: "Kundana",
      taluk: "Devanahalli",
      district: "Bengaluru Rural",
      petitioner: getVal("nyaya-input-petitioner", "Ramesh Kumar S/o Late Muniswamappa"),
      respondent: getVal("nyaya-input-respondent", "Competent Authority for Land Acquisition (CALA) / SDO, Devanahalli"),
      areaSqm: getVal("nyaya-input-area", "17250"),
      circleRate: getVal("nyaya-input-circle-rate", "1200"),
      claimRate: getVal("nyaya-input-claim-rate", "2800"),
      assets: getVal("nyaya-input-assets", "24 Mango Trees, 10 Teak Trees, 2 Borewells"),
      grounds: getVal("nyaya-input-grounds", "Statutory objections regarding valuation and multi-crop land.")
    };
  }

  /** The text on the screen: the server's draft for real land, otherwise a marked example. */
  currentDraftText() {
    if (this.liveProjectId) return this.liveDraft ? `${this.liveDraft.text}\n\n${this.liveDraft.disclaimer}` : "";
    return `${NYAYA_EXAMPLE}\n\n${this.exampleDraftText()}`;
  }

  exampleDraftText() {
    const d = this.getFormData();
    const tmpl = this.templates[this.currentTemplate];
    const today = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" });

    if (this.currentTemplate === "SEC15_OBJECTION") {
      return `BEFORE THE COMPETENT AUTHORITY FOR LAND ACQUISITION (CALA) /
SPECIAL LAND ACQUISITION OFFICER, DEVANAHALLI SUB-DIVISION

CASE NO. CALA/OBJ/2026/0118
IN THE MATTER OF: PRELIMINARY NOTIFICATION PUBLISHED UNDER SECTION 11(1) OF RFCTLARR ACT, 2013 FOR NH-44 WIDENING CORRIDOR

IN THE MATTER OF:

${d.petitioner}
Residing at Kundana Village, Devanahalli Taluk, Bengaluru Rural District, Karnataka.
... OBJECTOR / PETITIONER

VERSUS

1. ${d.respondent}
2. The Project Director, National Highways Authority of India (NHAI), PIU Bengaluru.
3. The State of Karnataka, represented by the Principal Secretary, Revenue Department, Vidhana Soudha, Bengaluru.
... RESPONDENTS

----------------------------------------------------------------------------------------------------
MEMORANDUM OF OBJECTIONS UNDER SECTION 15(1) OF THE RIGHT TO FAIR COMPENSATION AND 
TRANSPARENCY IN LAND ACQUISITION, REHABILITATION AND RESETTLEMENT ACT, 2013
----------------------------------------------------------------------------------------------------

MOST RESPECTFULLY SHOWETH:

1. LOCUS STANDI & PARTICULARS OF THE SUBJECT PROPERTY:
   That the Objector is the absolute owner, recorded Khatedar, and cultivator in peaceful possession and enjoyment of agricultural land bearing Survey No. ${d.survey} (ULPIN: ${d.ulpin}), measuring an extent of ${d.areaSqm} sq. meters situated at Kundana Village, Devanahalli Taluk, Bengaluru Rural District.

2. IMPUGNED NOTIFICATION:
   That the Respondents have issued and published a Preliminary Notification under Section 11(1) of the RFCTLARR Act, 2013 proposing compulsory acquisition of the aforesaid parcel for the alleged public purpose of linear infrastructure construction.

3. GROUNDS OF STATUTORY OBJECTION:

   A. STATUTORY BAR ON ACQUISITION OF MULTI-CROP IRRIGATED LAND (SECTION 10):
      The Objector submits that the subject land bearing Survey No. ${d.survey} is fertile, multi-cropped agricultural land possessing 2 active irrigation borewells and ${d.assets}. Under Section 10(1) & 10(2) of the RFCTLARR Act 2013, multi-crop irrigated land cannot be acquired save in exceptional circumstances of national emergency, and only upon creation of an equivalent cultivable land bank. The Respondents have failed to demonstrate compliance with this statutory precondition.

   B. NON-COMPLIANCE WITH SOCIAL IMPACT ASSESSMENT (SIA) (SECTION 4):
      The Respondents have bypassed the mandatory Gram Sabha consultative hearing under Section 4(2) of the Act. The SIA study failed to map the socio-economic devastation inflicted upon the Objector's family whose sole livelihood depends upon the horticultural yield of 24 fruit-bearing mango trees and standing agricultural assets.

   C. VIOLATION OF SECTION 26 & CIRCLE RATE DEPRECIATION:
      The tentative valuation adopted by CALA based on an obsolete guidance value of ₹${d.circleRate}/sq.m is arbitrary. The actual open market registered transactions in the immediate vicinity reflect values exceeding ₹${d.claimRate}/sq.m.

   D. AVAILABILITY OF FEASIBLE ALTERNATIVE ALIGNMENT:
      The Objector submits that adjacent barren government gomala / puramboke land is available merely 350 meters North of the current alignment. Shifting the alignment by 350 meters would fully preserve this high-yield fertile agricultural orchard without causing any impediment to the highway geometry.

4. PRAYER:
   Wherefore, in the light of the facts and statutory grounds stated hereinabove, the Objector most respectfully prays that this Competent Authority may be pleased to:
   
   a) Allow the present Objections filed under Section 15(1) of the RFCTLARR Act, 2013;
   b) Drop the proposed acquisition proceedings in respect of the Objector's land bearing Survey No. ${d.survey} (ULPIN: ${d.ulpin}), measuring ${d.areaSqm} sq. meters;
   c) Afford an opportunity of personal hearing under Section 15(2) to the Objector through legal counsel; and
   d) Pass such other or further order(s) as this Hon'ble Authority deems fit and proper in the interest of justice and equity.

DATED AT DEVANAHALLI ON THIS ${today}.

                                                    [Sd/-]
                                                    ADVOCATE FOR OBJECTOR
                                                    (NYAYABOT AI ASSISTED DRAFT)

VERIFICATION:
I, the Objector named above, do hereby solemnly affirm and state on oath that the contents of paragraphs 1 to 4 are true and correct to the best of my knowledge, belief, and authoritative revenue records. Verified at Devanahalli on this ${today}.

                                                    [Sd/-]
                                                    OBJECTOR / DEPONENT`;
    }

    if (this.currentTemplate === "SEC64_ENHANCEMENT") {
      return `BEFORE THE LAND ACQUISITION, REHABILITATION AND RESETTLEMENT AUTHORITY (LARRA)
BENCH AT BENGALURU RURAL DISTRICT

LARR REFERENCE PETITION NO. LARRA/REF/2026/0118
IN THE MATTER OF: STATUTORY REFERENCE UNDER SECTION 64 OF THE RFCTLARR ACT, 2013
AGAINST CALA AWARD NO. LA/NH-44/AWD/2026-118 DATED 14.08.2026

IN THE MATTER OF:

${d.petitioner}
Residing at Kundana Village, Devanahalli Taluk, Bengaluru Rural District.
... CLAIMANT / PETITIONER

VERSUS

1. ${d.respondent}
2. The National Highways Authority of India (NHAI), PIU Bengaluru.
... RESPONDENTS

----------------------------------------------------------------------------------------------------
APPLICATION UNDER SECTION 64 OF THE RFCTLARR ACT, 2013 REQUIRING REFERENCE TO THE 
AUTHORITY FOR ENHANCEMENT OF MARKET VALUE, ASSET VALUATION, AND STATUTORY SOLATIUM
----------------------------------------------------------------------------------------------------

1. PARTICULARS OF AWARD:
   - Date of Award: 14.08.2026
   - Survey Number & ULPIN: Survey No. ${d.survey} (ULPIN: ${d.ulpin})
   - Acquired Area: ${d.areaSqm} sq. meters
   - CALA Base Rate Awarded: ₹${d.circleRate} per sq. meter
   - Actual Market Value Claimed: ₹${d.claimRate} per sq. meter

2. SUBMISSIONS ON ARBITRARY UNDERVALUATION:
   a) Under Section 26(1) of the Act, the Collector is legally bound to assess market value on the basis of the higher of: (i) minimum land value specified in Indian Stamp Act; or (ii) average sale price of top 50% registered deeds in the vicinity. The CALA blindly adopted obsolete circle rates of ₹${d.circleRate}/sq.m, ignoring registered sale deeds establishing ₹${d.claimRate}/sq.m.
   
   b) SECTION 29 STANDING ASSETS OMISSIONS:
      The CALA failed to adequately compute the valuation of standing trees and borewells under Section 29. The subject land possesses ${d.assets} which yield recurring annual horticultural revenue. The awarded amount is a fractional pittance.

   c) MANDATORY 100% SOLATIUM & 12% INTEREST:
      The Claimant is entitled to 100% Compulsory Solatium under Section 30(1) on the enhanced market value plus asset valuation, alongside 12% per annum additional interest under Section 30(3) from the preliminary notice date to award date.

3. PRAYER:
   The Claimant prays that this Hon'ble Authority be pleased to:
   a) Direct the Collector / CALA to refer this application to LARRA under Section 64;
   b) Enhance the base market value from ₹${d.circleRate}/sq.m to ₹${d.claimRate}/sq.m;
   c) Award ₹12,04,000 towards unassessed Section 29 standing assets;
   d) Award 100% Compulsory Solatium under Section 30(1) and 12% p.a. interest under Section 30(3).

DATED: ${today} | ADVOCATE FOR CLAIMANT`;
    }

    if (this.currentTemplate === "ART226_WRIT_STAY") {
      return `IN THE HIGH COURT OF JUDICATURE AT BENGALURU
(CONSTITUTIONAL WRIT JURISDICTION)

WRIT PETITION NO. 4021 / 2026 (LA-RES)

BETWEEN:
${d.petitioner}
... PETITIONER

AND:
1. State of Karnataka, Dept of Revenue
2. ${d.respondent}
3. National Highways Authority of India (NHAI)
... RESPONDENTS

----------------------------------------------------------------------------------------------------
PETITION UNDER ARTICLE 226 OF THE CONSTITUTION OF INDIA PRAYING FOR WRIT OF CERTIORARI 
AND WRIT OF MANDAMUS WITH PRAYER FOR INTERIM STAY OF PHYSICAL DISPOSSESSION
----------------------------------------------------------------------------------------------------

1. URGENCY & THREAT OF ILLEGAL DEMOLITION:
   The Petitioner is in settled agricultural possession of Survey No. ${d.survey} measuring ${d.areaSqm} sq.m. The Respondents, aided by police machinery, are threatening imminent forcible dispossession and bulldozing of standing mango orchards without complying with Section 38 of the RFCTLARR Act, 2013.

2. SUBMISSIONS OF LAW:
   a) SECTION 38 STATUTORY EMBARGO: Section 38(1) of RFCTLARR Act 2013 mandates that the Collector SHALL TAKE POSSESSION ONLY AFTER ENSURING THAT FULL PAYMENT OF COMPENSATION HAS BEEN DEPOSITED. The Respondents have not deposited the disputed compensation into court escrow despite known title disputes.
   b) ARBITRARY ACTION VIOLATING ARTICLE 300A: The right to property is a constitutional human right. Dispossessing the Petitioner prior to statutory deposit violates Article 300A and Supreme Court law (*Kedar Nath Yadav v. State of West Bengal*).

3. INTERIM PRAYER:
   Pending final disposal of this Writ Petition, this Hon'ble Court may be pleased to issue an Interim Injunction restraining Respondents 2 and 3 from demolishing, bulldozing, or forcefully dispossessing the Petitioner from Survey No. ${d.survey} situated at Kundana Village.

DATED: ${today} | COUNSEL FOR PETITIONER`;
    }

    if (this.currentTemplate === "SEC76_APPORTIONMENT") {
      return `BEFORE THE COURT OF THE PRINCIPAL DISTRICT JUDGE & LARRA
AT BENGALURU RURAL DISTRICT

APPLICATION NO. LARR/APPORT/2026/0118
IN THE MATTER OF: STATUTORY DISPUTE REFERENCE UNDER SECTION 76 & 77(2) OF RFCTLARR ACT, 2013

IN THE MATTER OF:
${d.petitioner}
... APPLICANT

VERSUS
${d.respondent} & Co-sharers
... RESPONDENTS

----------------------------------------------------------------------------------------------------
APPLICATION REQUIRING REFERENCE UNDER SECTION 76 AS TO APPORTIONMENT OF COMPENSATION
----------------------------------------------------------------------------------------------------

1. The Applicant submits that in respect of land acquired in Survey No. ${d.survey} (ULPIN: ${d.ulpin}), a title apportionment dispute exists between co-heirs.
2. Under Section 76 of the RFCTLARR Act 2013, when any dispute arises as to the apportionment of compensation among persons interested, the Collector may refer such dispute to the Authority.
3. Under Section 77(2), the Collector is obligated to deposit the entire compensation of ₹6,90,23,560 into the Authority / District Court interest-bearing escrow, rather than releasing to unilateral claimants.
4. PRAYER: Direct the Collector to deposit disputed compensation in Court Escrow and refer the dispute under Section 76.

DATED: ${today} | ADVOCATE FOR APPLICANT`;
    }

    // Default RTI
    return `APPLICATION UNDER SECTION 6(1) OF THE RIGHT TO INFORMATION ACT, 2005

TO:
The Public Information Officer (PIO)
Office of the Competent Authority for Land Acquisition (CALA) / SDO
Devanahalli Sub-Division, Bengaluru Rural District.

FROM:
${d.petitioner}
Survey No. ${d.survey}, Kundana Village, Devanahalli Taluk.

SUBJECT: REQUISITION FOR CERTIFIED COPIES UNDER SECTION 6(1) RTI ACT - NH-44 ACQUISITION

Sir/Madam,
Kindly furnish certified copies of the following statutory documents pertaining to Survey No. ${d.survey} (ULPIN: ${d.ulpin}):

1. Certified copy of the Social Impact Assessment (SIA) study report approved under Section 4 of RFCTLARR Act 2013.
2. Certified copy of the First Schedule Statutory Award Calculation Sheet indicating base guidance value, 1.5x rural multiplier, and Section 30(1) solatium.
3. Certified copy of the joint inspection Panchnama detailing Section 29 valuation for ${d.assets}.
4. Certified copy of bank PFMS disbursement mandate showing payment transaction IDs.

Application fee of ₹10/- is affixed herewith by way of Indian Postal Order.

DATED: ${today} | APPLICANT`;
  }

  renderDraft() {
    const draftBox = document.getElementById("nyaya-draft-canvas");
    if (!draftBox) return;
    const text = this.currentDraftText();
    draftBox.textContent = text;
  }

  renderCitations() {
    const citationsList = document.getElementById("nyaya-citations-list");
    if (!citationsList) return;

    if (this.liveProjectId) {
      citationsList.innerHTML = this.liveDraft ? this.liveDraft.provisions.map(p => `
        <div class="nyaya-row"><b>${escapeHtml(p.section)}</b><div>${escapeHtml(p.text)}</div></div>`).join("") : "";
      return;
    }

    const citations = [
      { sec: "RFCTLARR 2013 Sec 10", title: "Restriction on Acquisition of Multi-Crop Land", status: "STRICT STATUTORY BAR", color: "#b91c1c" },
      { sec: "RFCTLARR 2013 Sec 15(1)", title: "Hearing of Objections within 60 Days", status: "MANDATORY JURISDICTION", color: "#1d4ed8" },
      { sec: "RFCTLARR 2013 Sec 26(1)", title: "Determination of Market Value (Guidance vs Market)", status: "VALUATION BENCHMARK", color: "#047857" },
      { sec: "RFCTLARR 2013 Sec 29", title: "Valuation of Standing Trees, Borewells & Structures", status: "ASSET SAFEGUARD", color: "#7c3aed" },
      { sec: "RFCTLARR 2013 Sec 30(1)", title: "100% Compulsory Solatium Mandate", status: "STATUTORY RIGHT", color: "#c2410c" },
      { sec: "RFCTLARR 2013 Sec 30(3)", title: "12% p.a. Additional Interest from Notice Date", status: "INTEREST GUARANTEE", color: "#0f766e" },
      { sec: "RFCTLARR 2013 Sec 38", title: "No Possession Prior to Full Payment Deposit", status: "PHYSICAL POSSESSION BAR", color: "#be123c" },
      { sec: "RFCTLARR 2013 Sec 64", title: "Reference to LARRA Authority for Enhancement", status: "JUDICIAL REMEDY", color: "#4338ca" },
      { sec: "Constitution of India Art 226", title: "High Court Writ Remedy for Interim Injunction", status: "CONSTITUTIONAL WRIT", color: "#002147" }
    ];

    citationsList.innerHTML = citations.map(c => `
      <div style="background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 6px; padding: 10px 14px; display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
        <div>
          <div style="font-weight: 800; font-size: 0.84rem; color: #002147;">${c.sec}</div>
          <div style="font-size: 0.76rem; color: #64748b;">${c.title}</div>
        </div>
        <span style="font-size: 0.70rem; font-weight: 800; color: ${c.color}; background: #f1f5f9; padding: 3px 8px; border-radius: 4px; border: 1px solid #cbd5e1;">
          ${c.status}
        </span>
      </div>
    `).join("");
  }

  async runComplianceAudit() {
    const auditContainer = document.getElementById("nyaya-audit-checklist");
    if (!auditContainer) return;
    if (this.liveProjectId) {
      const mark = ok => (ok === null ? "Check by hand" : ok ? "OK" : "Problem");
      auditContainer.innerHTML = this.liveDraft ? `<div class="nyaya-row">${escapeHtml(this.liveDraft.disclaimer)}</div>` + this.liveDraft.checks.map(c => `
        <div class="nyaya-row nyaya-${c.ok === null ? "hand" : c.ok ? "ok" : "problem"}"><b>${mark(c.ok)}: ${escapeHtml(c.label)}</b><div>${escapeHtml(c.detail)}</div></div>`).join("") : "";
      return;
    }

    let cxxData = null;
    try {
      const templateNum = this.currentTemplate === "SEC15_OBJECTION" ? 1 : (this.currentTemplate === "SEC64_ENHANCEMENT" ? 2 : (this.currentTemplate === "ART226_WRIT_STAY" ? 3 : 4));
      const res = await fetch(window.DHARTI_API_URL + "/api/legal/compliance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          template_type: templateNum,
          days_since_notification: 28,
          days_since_award: 14,
          circle_rate: 1200,
          claimed_market_rate: 2800,
          awarded_solatium_percent: 100.0,
          awarded_interest_percent: 12.0,
          is_multi_crop_irrigated: true,
          compensation_fully_deposited: true
        })
      });
      if (res.ok) {
        cxxData = await res.json();
      }
    } catch (e) {}

    const disclaimerBanner = `<div class="nyaya-row">${NYAYA_EXAMPLE}</div><div style="background:#fffbeb; border:1px solid #fcd34d; color:#92400e; border-radius:6px; padding:8px 12px; margin-bottom:10px; font-size:0.76rem; font-weight:600;">Drafting Aid Notice: Template-assisted reference draft only (not formal legal advice). Review all filings and limitation dates with the District Legal Services Authority (DLSA) or qualified legal counsel.</div>`;
    const engineLabel = (cxxData && cxxData.cxx_native) ? "C++17 Native Engine" : (cxxData ? "Verified Backend Engine (v2)" : "Offline Template Check");
    const cxxLatencyBadge = cxxData
      ? `<div style="background: #eef2ff; border: 1px solid #c7d2fe; border-radius: 4px; padding: 4px 8px; margin-bottom: 8px; font-size: 0.72rem; color: #3730a3; font-weight: 700;">${engineLabel} | Statutory Score: ${cxxData.statutory_compliance_score}/100 | ${cxxData.primary_citation || ""}</div>`
      : "";

    const checklist = [
      { item: "Statutory Limitation Period Compliance", rule: "Act-specific window (RFCTLARR Sec 15: 60d / Sec 64: 42d; NH Act Sec 3C: 21d)", result: cxxData ? (cxxData.limitation_compliant ? `WITHIN WINDOW (${cxxData.limitation_days_remaining} days remaining)` : `BARRED (${cxxData.limitation_days_remaining} days past deadline)`) : "Offline - verify against official gazette date", pass: cxxData ? Boolean(cxxData.limitation_compliant) : false },
      { item: "Locus Standi & Land Schedule Integrity", rule: "Survey No., ULPIN, and recorded Khata verified with state RoR", result: "Verify against certified RoR extract prior to filing", pass: null },
      { item: "Compulsory Solatium Clause (Sec 30(1))", rule: "Draft expressly claims 100% solatium on multiplied value & assets", result: cxxData ? (cxxData.solatium_compliant ? "PASSED (100% statutory solatium verified)" : `DEFICIT (${cxxData.solatium_deficit_percent}% below mandate)`) : "Check award order manually", pass: cxxData ? Boolean(cxxData.solatium_compliant) : true },
      { item: "Section 29 Standing Assets Enumeration", rule: "Fruit trees, timber, and borewells itemized with valuation details", result: "Confirm against Joint Measurement Survey sheet", pass: null },
      { item: "Affidavit Verification & Solemn Affirmation", rule: "Verification clause conforms to applicable procedural rules", result: "Review with DLSA / counsel before filing", pass: null },
      { item: "Pre-Possession Compensation Deposit Check", rule: "RFCTLARR Sec 38 / NH Act Sec 3H deposit check before possession", result: cxxData ? (cxxData.sec38_possession_embargo_active ? "EMBARGO ACTIVE (compensation not fully deposited)" : "DEPOSIT VERIFIED") : "Verify escrow deposit receipt", pass: cxxData ? !cxxData.sec38_possession_embargo_active : true }
    ];

    auditContainer.innerHTML = disclaimerBanner + cxxLatencyBadge + checklist.map(c => `
      <div style="background: #ffffff; border: 1.5px solid ${c.pass ? '#bbf7d0' : '#fecaca'}; border-radius: 6px; padding: 10px 14px; margin-bottom: 8px; display: flex; align-items: flex-start; gap: 10px;">
        <span style="font-size: 1.1rem; color: ${c.pass ? '#16a34a' : '#dc2626'}; font-weight: 800;">${c.pass === null ? '•' : c.pass ? '✓' : '✗'}</span>
        <div style="flex: 1;">
          <div style="font-weight: 700; font-size: 0.82rem; color: #002147;">${c.item}</div>
          <div style="font-size: 0.74rem; color: #64748b; margin-bottom: 2px;">${c.rule}</div>
          <div style="font-size: 0.72rem; font-weight: 700; color: ${c.pass ? '#15803d' : '#b91c1c'};">${c.result}</div>
        </div>
      </div>
    `).join("");
  }

  copyDraftToClipboard() {
    const text = this.currentDraftText();
    navigator.clipboard.writeText(text).then(() => {
      if (window.app && window.app.showNotification) {
        window.app.showNotification("Legal draft copied to clipboard successfully!", "success");
      } else {
        alert("Legal draft copied to clipboard successfully!");
      }
    }).catch(() => {
      alert("Failed to copy automatically. Please select text manually.");
    });
  }

  downloadDraftFile() {
    const text = this.currentDraftText();
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `NyayaBot_Legal_Draft_${this.currentTemplate}_${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}

// Global instance
window.nyayaBot = new NyayaBotManager();
window.openNyayaBot = function(parcelId) {
  window.nyayaBot.open(parcelId);
};
window.closeNyayaBot = function() {
  window.nyayaBot.close();
};
