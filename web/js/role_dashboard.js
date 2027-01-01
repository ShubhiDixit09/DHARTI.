/**
 * DHARTI - Role-Based Dynamic Dashboard Controller
 * Manages authentic personas, KPIs, dummy data, quick actions, and tailored views
 * for 5 official roles: CALA, Central Ministry, State Revenue, NHAI PIU, CAG Auditor.
 */

const ROLES_CONFIG = {
  cala: {
    id: "cala",
    name: "CALA / Competent Authority",
    shortTitle: "CALA Office (Devanahalli)",
    fullTitle: "Competent Authority for Land Acquisition (CALA) / SLAO Office",
    officer: "Dr. Raghavendra Swamy, KAS",
    designation: "Special Land Acquisition Officer (CALA), Devanahalli Taluk",
    jurisdiction: "Bengaluru Rural District, Karnataka",
    mandate: "National Highways Act, 1956 (Sec 3A - 3G) & RFCTLARR Act, 2013",
    badgeClass: "badge-cala",
    badgeColor: "#002147",
    badgeBg: "#f8fafc",
    sealIcon: "🏛️",
    abbr: "CALA",
    themeColor: "#002147",
    alert: {
      type: "warning",
      title: "Section 3G Determination Hearing & Section 3H Court Reference",
      message: "3 Landowners have filed objections under Section 3C on Sy 118/2A; joint inquiry scheduled for 18-Sep-2026. WP 4021/2023 injunction stay pending Section 3H(4) reference court deposit."
    },
    kpis: [
      { id: "kpi-corridor-km", header: "Corridor Jurisdiction", value: "12.0 km", sub: "NE-7 Pkg IV (Devanahalli)", color: "" },
      { id: "kpi-pci-val", header: "Section 3D Vested Run", value: "70.8%", sub: "8.5 km / 12.0 km Vested", color: "text-primary" },
      { id: "kpi-area-notified", header: "Inquiries Held (Sec 3G)", value: "48 / 60", sub: "12 Inquiries Pending", color: "" },
      { id: "kpi-parcels-ready", header: "Awards Published (Sec 3E)", value: "35 / 45", sub: "77.8% Compensation Orders", color: "" },
      { id: "kpi-disbursed-inr", header: "Disbursed to Landowners", value: "₹12.60 Cr", sub: "Sanctioned: ₹20.25 Cr", color: "text-success" },
      { id: "kpi-stays-count", header: "Court References (Sec 3H)", value: "1 Active", sub: "WP 4021/2023 (Principal Dist)", color: "text-danger" },
      { id: "kpi-households-count", header: "Recorded Claimants", value: "42 Khatedars", sub: "Verified via Pahani/RTC", color: "" },
      { id: "kpi-rnr-status", header: "Supplementary Awards", value: "6 Formulated", sub: "4 Vulnerable Families in Review", color: "text-warning" }
    ],
    tableHeaders: [
      "P-ID", "ULPIN", "Survey / Hissa", "Claimant / Khatedar", "Sec 3G Hearing", "Award Sanctioned", "State Machine", "Statutory Action"
    ],
    parcelRows: [
      {
        parcel_id: 101,
        ulpin: "29010041800101",
        survey: "Sy 116/1",
        party: "Krishnappa Gowda (Khata 881)",
        hearing: "14-Aug-2023 (Completed)",
        amount: "₹4.20 Cr",
        state: "ConstructionReady",
        actionText: "Possession Handed Over",
        actionClass: "status-ready"
      },
      {
        parcel_id: 102,
        ulpin: "29010041800102",
        survey: "Sy 117/3B",
        party: "Anjanappa M (Khata 882)",
        hearing: "22-Aug-2023 (Completed)",
        amount: "₹3.15 Cr",
        state: "ConstructionReady",
        actionText: "Award Published Sec 3E",
        actionClass: "status-ready"
      },
      {
        parcel_id: 118,
        ulpin: "29010041800118",
        survey: "Sy 118/2A",
        party: "Ramesh Kumar vs Suresh Kumar",
        hearing: "18-Sep-2026 (Scheduled)",
        amount: "₹4.50 Cr",
        state: "InjunctionImposed",
        actionText: "Sec 3H Court Deposit Req",
        actionClass: "status-danger"
      },
      {
        parcel_id: 104,
        ulpin: "29010041800104",
        survey: "Sy 119/1",
        party: "Munivenkatamma (Khata 884)",
        hearing: "05-Sep-2023 (Completed)",
        amount: "₹5.25 Cr",
        state: "ConstructionReady",
        actionText: "Title Deed Registered",
        actionClass: "status-ready"
      },
      {
        parcel_id: 105,
        ulpin: "29010041800105",
        survey: "Sy 120/4",
        party: "Doddagangappa (Khata 885)",
        hearing: "12-Nov-2023 (Completed)",
        amount: "₹3.15 Cr",
        state: "PossessionConfirmed",
        actionText: "Awaiting Treasury Batch",
        actionClass: "status-warning"
      }
    ],
    quickActions: [
      { id: "qa-hearing", label: "Schedule Section 3G Inquiry", icon: "", desc: "Notify Khatedars for determination hearing" },
      { id: "qa-deposit", label: "Refer Dispute to District Court (Sec 3H)", icon: "", desc: "Deposit ₹4.50 Cr into Principal District Court escrow" },
      { id: "qa-notice", label: "Issue Section 3E Possession Notice", icon: "", desc: "Issue statutory 60-day surrender directive" },
      { id: "qa-calc", label: "Recalculate 100% Solatium & Multiplier", icon: "", desc: "RFCTLARR First Schedule compensation recalculation" }
    ],
    dossierInsight: (p) => `
      <div class="role-dossier-box">
        <div class="role-dossier-title">CALA Statutory Determination Dossier</div>
        <div class="role-dossier-grid">
          <div><strong>Notice 3A Ref:</strong> S.O. 2418(E) dated 14-Jun-2023</div>
          <div><strong>Declaration 3D:</strong> S.O. 3842(E) dated 02-Nov-2023</div>
          <div><strong>Inquiry Section 3G:</strong> ${p.parcel_id === 118 ? 'Inquiry Contested by Co-sharers' : 'Title Verified without Objection'}</div>
          <div><strong>Award Order:</strong> CALA/DEV/LA/2023-24/AWD-${p.parcel_id}</div>
          <div><strong>Market Value (Sec 26):</strong> ₹${((p.sanctioned_amount_inr || 30000000) * 0.4 / 1e7).toFixed(2)} Cr</div>
          <div><strong>Solatium 100% (Sec 30):</strong> ₹${((p.sanctioned_amount_inr || 30000000) * 0.4 / 1e7).toFixed(2)} Cr</div>
          <div><strong>Additional 12% Int (Sec 30):</strong> ₹${((p.sanctioned_amount_inr || 30000000) * 0.2 / 1e7).toFixed(2)} Cr</div>
          <div><strong>Statutory SLA:</strong> <span class="badge-success">Within 12-Month Rule</span></div>
        </div>
      </div>
    `
  },
  ministry: {
    id: "ministry",
    name: "Central Ministry / MoRD (DoLR)",
    shortTitle: "DoLR National Control",
    fullTitle: "Department of Land Resources (DoLR), Ministry of Rural Development - Apex Control Plane",
    officer: "Joint Secretary (Land Resources & RFCTLARR)",
    designation: "Department of Land Resources, MoRD, New Delhi",
    jurisdiction: "All-India National Land Acquisition & Management (RFCTLARR Act 2013)",
    mandate: "RFCTLARR Act 2013, National Land Records Modernization & PM GatiShakti Multi-Modal Mandates",
    badgeClass: "badge-ministry",
    badgeColor: "#9a3412",
    badgeBg: "#fff7ed",
    sealIcon: "🇮🇳",
    abbr: "MoRD",
    themeColor: "#9a3412",
    alert: {
      type: "info",
      title: "Inter-Ministerial Corridor Clearance Advisory",
      message: "Cabinet Committee on Economic Affairs (CCEA) reviewed NE-7 Bengaluru-Chennai alignment. MoEFCC Stage-II forest clearance confirmed for Package-2; Package-4 requires tree-felling compensatory afforestation compliance certificate."
    },
    kpis: [
      { id: "kpi-corridor-km", header: "National Expressways", value: "4 Corridors", sub: "3,420 km Across 7 States", color: "" },
      { id: "kpi-pci-val", header: "National Civil Ready Frontage", value: "68.4%", sub: "2,339 km Handover Ready", color: "text-primary" },
      { id: "kpi-area-notified", header: "Central Budget Outlay", value: "₹1.42 Lakh Cr", sub: "MoRTH Capital Allocation", color: "" },
      { id: "kpi-parcels-ready", header: "MoEFCC Forest Clearances", value: "14 / 16", sub: "87.5% Stage-II Granted", color: "" },
      { id: "kpi-disbursed-inr", header: "Total Central Disbursement", value: "₹96,420 Cr", sub: "Direct PFMS Treasury Transfer", color: "text-success" },
      { id: "kpi-stays-count", header: "Inter-Agency Escalations", value: "3 High Flags", sub: "NGT Eco-Sensitive Buffer Zone", color: "text-danger" },
      { id: "kpi-households-count", header: "Gazette S.O. Published", value: "128 Orders", sub: "Published via Bhoomi Rashi", color: "" },
      { id: "kpi-rnr-status", header: "Cabinet Milestone Adherence", value: "94.2%", sub: "On-Track for FY2026-27 Opening", color: "text-warning" }
    ],
    tableHeaders: [
      "Project Code", "Corridor Package", "State / Union Territory", "Gazette S.O. Number", "MoEFCC Clearance", "Central Outlay", "Cabinet SLA", "National Priority"
    ],
    parcelRows: [
      {
        parcel_id: "NE-7-04",
        ulpin: "NHAI-NE7-PKG-04",
        survey: "NE-7 Pkg IV (Hosakote-Malur)",
        party: "Karnataka (Bengaluru Rural)",
        hearing: "S.O. 2418(E) & S.O. 3842(E)",
        amount: "₹840.00 Cr",
        state: "ConstructionReady",
        actionText: "Stage-II Granted",
        actionClass: "status-ready"
      },
      {
        parcel_id: "NE-4-17",
        ulpin: "NHAI-NE4-PKG-17",
        survey: "NE-4 Delhi-Mumbai Pkg 17",
        party: "Gujarat (Bharuch)",
        hearing: "S.O. 1928(E) & S.O. 3110(E)",
        amount: "₹1,250.0 Cr",
        state: "ConstructionReady",
        actionText: "Stage-II Granted",
        actionClass: "status-ready"
      },
      {
        parcel_id: "NE-5-05",
        ulpin: "NHAI-NE5-PKG-05",
        survey: "NE-5 Delhi-Amritsar-Katra",
        party: "Punjab (Jalandhar)",
        hearing: "S.O. 0914(E) & S.O. 2240(E)",
        amount: "₹910.00 Cr",
        state: "InjunctionImposed",
        actionText: "Stage-I Under Process",
        actionClass: "status-warning"
      },
      {
        parcel_id: "319B-06",
        ulpin: "NHAI-NH319B-PKG-06",
        survey: "NH-319B Varanasi-Kolkata Pkg 6",
        party: "Jharkhand (Bokaro)",
        hearing: "S.O. 4412(E) & S.O. 5019(E)",
        amount: "₹760.00 Cr",
        state: "PossessionConfirmed",
        actionText: "Tribal Clearance Done",
        actionClass: "status-ready"
      },
      {
        parcel_id: "NE-7-02",
        ulpin: "NHAI-NE7-PKG-02",
        survey: "NE-7 Pkg II (Sriperumbudur)",
        party: "Tamil Nadu (Kanchipuram)",
        hearing: "S.O. 3881(E) & S.O. 4102(E)",
        amount: "₹980.00 Cr",
        state: "ConstructionReady",
        actionText: "Full Corridor Vested",
        actionClass: "status-ready"
      }
    ],
    quickActions: [
      { id: "qa-gazette", label: "Draft Bhoomi Rashi Gazette Order", icon: "", desc: "Initiate digital signature workflow for Extraordinary Gazette S.O." },
      { id: "qa-tranche", label: "Sanction Central Capital Tranche", icon: "", desc: "Release ₹150 Cr supplementary budget to State CALA Escrow" },
      { id: "qa-gatishakti", label: "Escalate to GatiShakti Committee", icon: "", desc: "Flag inter-ministerial forest diversion conflict to Cabinet Secretariat" },
      { id: "qa-export-cabinet", label: "Generate Cabinet Progress Note", icon: "", desc: "Generate PMO weekly progress briefing dossier" }
    ],
    dossierInsight: (p) => `
      <div class="role-dossier-box">
        <div class="role-dossier-title">Department of Land Resources (DoLR) National Governance Dossier</div>
        <div class="role-dossier-grid">
          <div><strong>Corridor Classification:</strong> National Expressway (Access Controlled)</div>
          <div><strong>MoRTH Scheme:</strong> Bharatmala Pariyojana Phase-I</div>
          <div><strong>Cabinet Approval Ref:</strong> CCEA/2021/NHAI-NE7/PKG-4</div>
          <div><strong>Gazette Status:</strong> S.O. 3842(E) Digital Seal Verified</div>
          <div><strong>MoEFCC Parivesh ID:</strong> IA/KA/NHA/10482/2026</div>
          <div><strong>CAMPA NPV Paid:</strong> ₹4.82 Cr (Compensatory Afforestation Deposited)</div>
          <div><strong>Central Allocation:</strong> ₹840 Cr (Civil) + ₹120 Cr (LA/R&R)</div>
          <div><strong>Cabinet Milestone:</strong> <span class="badge-success">Q1 2027 Handover Target</span></div>
        </div>
      </div>
    `
  },
  state: {
    id: "state",
    name: "State Revenue Department (Karnataka)",
    shortTitle: "State Land Records & Revenue",
    fullTitle: "Revenue Department & Bhoomi Land Records Commissionerate (Govt. of Karnataka)",
    officer: "Smt. Shailaja K. Murthy, IAS",
    designation: "Commissioner of Land Records, Surveys & Settlement, Bengaluru",
    jurisdiction: "State of Karnataka / District Bengaluru Rural / Taluk Devanahalli",
    mandate: "Karnataka Land Revenue Act, 1964, Bhoomi Digital Land Records & Survey Settlement Rules",
    badgeClass: "badge-state",
    badgeColor: "#166534",
    badgeBg: "#f0fdf4",
    sealIcon: "🗺️",
    abbr: "BHOOMI",
    themeColor: "#166534",
    alert: {
      type: "warning",
      title: "Bhoomi Revenue Land Record Synchronization Advisory",
      message: "Survey Number 118/2A (Village Kundana) has an area conflict: Bhoomi Digital Pahani records 15,000 sqm (1.50 Ha) whereas NHAI Cadastral DGPS boundary measures 17,250 sqm (+15.0% discrepancy). Joint survey sub-division pending."
    },
    kpis: [
      { id: "kpi-corridor-km", header: "Revenue Villages", value: "6 Villages", sub: "Kundana, Doddasanne, Chikkajala", color: "" },
      { id: "kpi-pci-val", header: "Bhoomi RTC Verified", value: "92.8%", sub: "132 / 142 Survey Numbers Mapped", color: "text-primary" },
      { id: "kpi-area-notified", header: "Total Acquired Land", value: "12.24 Ha", sub: "30.25 Acres (Dry/Wet)", color: "" },
      { id: "kpi-parcels-ready", header: "Govt. Land (Gomal/Kharaba)", value: "3.85 Ha", sub: "Transferred to NHAI Free of Cost", color: "" },
      { id: "kpi-disbursed-inr", header: "State Stamp Duty & Cess", value: "₹2.45 Cr", sub: "Exempted under Sec 96 RFCTLARR", color: "text-success" },
      { id: "kpi-stays-count", header: "Encroachment Discrepancies", value: "2 Flagged", sub: "Gomal Grazing & Road Buffer", color: "text-danger" },
      { id: "kpi-households-count", header: "Survey Hissa Partitions", value: "142 Numbers", sub: "Tahasildar Sub-Division Orders", color: "" },
      { id: "kpi-rnr-status", header: "Pending Mutations (Form 6)", value: "7 in Queue", sub: "Digital Signatures Pending", color: "text-warning" }
    ],
    tableHeaders: [
      "Survey No", "Hissa No", "Bhoomi ULPIN", "Recorded Landowner", "Tenure Category", "RoR Area (sqm)", "Mutation Extract", "Bhoomi Sync Status"
    ],
    parcelRows: [
      {
        parcel_id: 101,
        ulpin: "29010041800101",
        survey: "116",
        party: "Krishnappa Gowda (Khata 881)",
        hearing: "Patta / Ryotwari (Dry Land)",
        amount: "30,000 sqm (3.00 Ha)",
        state: "ConstructionReady",
        actionText: "Form 16 Pahani Certified",
        actionClass: "status-ready"
      },
      {
        parcel_id: 102,
        ulpin: "29010041800102",
        survey: "117",
        party: "Anjanappa M (Khata 882)",
        hearing: "Patta / Ryotwari (Wet Land)",
        amount: "20,000 sqm (2.00 Ha)",
        state: "ConstructionReady",
        actionText: "Form 16 Pahani Certified",
        actionClass: "status-ready"
      },
      {
        parcel_id: 118,
        ulpin: "29010041800118",
        survey: "118",
        party: "Ramesh Kumar & Suresh Kumar",
        hearing: "Patta / Ancestral (Khata 883)",
        amount: "15,000 sqm (Discrepancy)",
        state: "InjunctionImposed",
        actionText: "Re-Survey Notice Issued",
        actionClass: "status-danger"
      },
      {
        parcel_id: 104,
        ulpin: "29010041800104",
        survey: "119",
        party: "Munivenkatamma (Khata 884)",
        hearing: "Inam Abolition Grant",
        amount: "35,000 sqm (3.50 Ha)",
        state: "ConstructionReady",
        actionText: "Mutation Completed Form 6",
        actionClass: "status-ready"
      },
      {
        parcel_id: 105,
        ulpin: "29010041800105",
        survey: "120",
        party: "Doddagangappa (Khata 885)",
        hearing: "Patta / Ryotwari (Dry Land)",
        amount: "20,000 sqm (2.00 Ha)",
        state: "PossessionConfirmed",
        actionText: "Hissa 4 Approved",
        actionClass: "status-ready"
      }
    ],
    quickActions: [
      { id: "qa-bhoomi-sync", label: "Live Bhoomi API Sync", icon: "", desc: "Poll Karnataka Bhoomi database for real-time Form 16 RTC extracts" },
      { id: "qa-survey-hissa", label: "Issue Hissa Sub-Division Order", icon: "", desc: "Tahsildar Tatkal Podi order for survey sub-division" },
      { id: "qa-gomal-alienate", label: "Alienate State Gomal Land", icon: "", desc: "District Collector sanction for transfer of 3.85 Ha government land" },
      { id: "qa-certify-mutation", label: "Sign Form 6 Mutation Notice", icon: "", desc: "Digitally sign revenue ledger transfer to NHAI" }
    ],
    dossierInsight: (p) => `
      <div class="role-dossier-box">
        <div class="role-dossier-title">Karnataka Bhoomi Revenue Record Dossier</div>
        <div class="role-dossier-grid">
          <div><strong>Village / Hobli:</strong> Kundana, Kundana Hobli</div>
          <div><strong>Taluk / District:</strong> Devanahalli / Bengaluru Rural</div>
          <div><strong>Survey No / Hissa:</strong> Sy ${p.survey_number || '118'}/${p.sub_division || '2A'}</div>
          <div><strong>Bhoomi Khata No:</strong> ${p.khata_number || 'KH-883'}</div>
          <div><strong>Land Category:</strong> ${p.tenure_type || 'Patta / Ryotwari'}</div>
          <div><strong>RoR Recorded Area:</strong> ${(p.ror_area_sqm || 15000).toLocaleString()} sqm (${((p.ror_area_sqm || 15000)/10000).toFixed(2)} Ha)</div>
          <div><strong>DGPS Cadastral Area:</strong> ${(p.polygon_area_sqm || 17250).toLocaleString()} sqm (${((p.polygon_area_sqm || 17250)/10000).toFixed(2)} Ha)</div>
          <div><strong>Area Variance:</strong> <span class="${p.parcel_id === 118 ? 'text-danger font-bold' : 'text-success'}">${p.parcel_id === 118 ? '+15.0% Discrepancy (Flagged)' : '0.1% Within Permissible Limits'}</span></div>
        </div>
      </div>
    `
  },
  piu: {
    id: "piu",
    name: "Project Director (NHAI PIU)",
    shortTitle: "NHAI PIU Bengaluru",
    fullTitle: "Project Implementation Unit (PIU), NHAI - Civil Corridor Handover Division",
    officer: "Er. Chandrashekar Rao, FIE",
    designation: "Chief General Manager (Tech) & Project Director, PIU Bengaluru",
    jurisdiction: "Bengaluru-Chennai Expressway (NE-7) Package-IV (Km 0.000 to Km 12.000)",
    mandate: "NHAI Works Manual, EPC Concession Agreement (80% RoW Handover Rule) & IRC Standards",
    badgeClass: "badge-piu",
    badgeColor: "#002147",
    badgeBg: "#f8fafc",
    sealIcon: "🏗️",
    abbr: "NHAI",
    themeColor: "#002147",
    alert: {
      type: "danger",
      title: "Civil Handover & Continuous Frontage Bottleneck Alert",
      message: "Concessionaire appointed date is blocked! Parcel P-118 (Km 5.0 to Km 6.5) creates a 1.5 km physical gap, limiting continuous frontage to only 5.0 km (41.67% PCI). Unlocking P-118 immediately unifies Km 0.0 to Km 10.0 into a 10.0 km continuous construction run!"
    },
    kpis: [
      { id: "kpi-corridor-km", header: "Civil Package Alignment", value: "12.0 km", sub: "Contract Value: ₹840 Cr (EPC)", color: "" },
      { id: "kpi-pci-val", header: "Continuous Frontage (PCI)", value: "41.67%", sub: "5.0 km Longest Continuous Run", color: "text-primary" },
      { id: "kpi-area-notified", header: "EPC Concessionaire Target", value: "80.0%", sub: "Minimum for Appointed Date", color: "" },
      { id: "kpi-parcels-ready", header: "Civil Handover Parcels", value: "3 / 5", sub: "60.0% Number of Parcels", color: "" },
      { id: "kpi-disbursed-inr", header: "Physical RoW Demarcated", value: "9.8 km", sub: "Sub-Meter DGPS Pegs Fixed", color: "text-success" },
      { id: "kpi-stays-count", header: "Critical Civil Bottleneck", value: "P-118", sub: "Yields +5.0 km Continuous Gain", color: "text-danger" },
      { id: "kpi-households-count", header: "Structures Demolished", value: "18 / 24", sub: "6 Encroached Sheds Remaining", color: "" },
      { id: "kpi-rnr-status", header: "Utility Shifting (KPTCL)", value: "4 / 6 Towers", sub: "2 High-Tension Towers Pending", color: "text-warning" }
    ],
    tableHeaders: [
      "P-ID", "Chainage (Km)", "Frontage Run", "Physical RoW Pegs", "Encumbrance Removal", "Utility Shifting", "Joint Panchnama", "Contractor Status"
    ],
    parcelRows: [
      {
        parcel_id: 101,
        ulpin: "29010041800101",
        survey: "Km 0.000 - Km 3.000",
        party: "3.00 km Continuous",
        hearing: "DGPS Pegs Fixed (100%)",
        amount: "Clean / No Structures",
        state: "ConstructionReady",
        actionText: "Handed Over to L&T",
        actionClass: "status-ready"
      },
      {
        parcel_id: 102,
        ulpin: "29010041800102",
        survey: "Km 3.000 - Km 5.000",
        party: "2.00 km Continuous",
        hearing: "DGPS Pegs Fixed (100%)",
        amount: "4 Trees Felled (Permitted)",
        state: "ConstructionReady",
        actionText: "Handed Over to L&T",
        actionClass: "status-ready"
      },
      {
        parcel_id: 118,
        ulpin: "29010041800118",
        survey: "Km 5.000 - Km 6.500",
        party: "1.50 km GAP (Bottleneck)",
        hearing: "Demarcation Disputed",
        amount: "1 Farmhouse + 1 Shed Active",
        state: "InjunctionImposed",
        actionText: "BLOCKED / NO ACCESS",
        actionClass: "status-danger"
      },
      {
        parcel_id: 104,
        ulpin: "29010041800104",
        survey: "Km 6.500 - Km 10.000",
        party: "3.50 km Continuous",
        hearing: "DGPS Pegs Fixed (100%)",
        amount: "Clean / Clear",
        state: "ConstructionReady",
        actionText: "Handed Over to L&T",
        actionClass: "status-ready"
      },
      {
        parcel_id: 105,
        ulpin: "29010041800105",
        survey: "Km 10.000 - Km 12.000",
        party: "2.00 km Standalone",
        hearing: "Pegs Marked (Awaiting Signing)",
        amount: "2 HT Line Towers Shifting",
        state: "PossessionConfirmed",
        actionText: "Handover Notice Issued",
        actionClass: "status-warning"
      }
    ],
    quickActions: [
      { id: "qa-pci-sim", label: "Run Native C++ PCI Frontage Simulation", icon: "", desc: "Simulate bottleneck unlock gain in sub-millisecond C++17 engine" },
      { id: "qa-panchnama", label: "Execute Joint Field Panchnama", icon: "", desc: "Sign digital Panchnama certificate with Revenue Inspector & Police" },
      { id: "qa-utility", label: "Fast-Track KPTCL Utility Relocation", icon: "", desc: "Approve ₹42 Lakhs deposit work for transmission tower shifting" },
      { id: "qa-demarcate", label: "Sub-Meter DGPS RoW Peg-Marking", icon: "", desc: "Dispatch Survey of India CORS-assisted boundary survey team" }
    ],
    dossierInsight: (p) => `
      <div class="role-dossier-box">
        <div class="role-dossier-title">NHAI PIU Civil Corridor Handover Dossier</div>
        <div class="role-dossier-grid">
          <div><strong>Chainage Run:</strong> Km ${p.chainage_start_km} to Km ${p.chainage_end_km} (${(p.chainage_end_km - p.chainage_start_km).toFixed(1)} km)</div>
          <div><strong>EPC Contractor:</strong> Larsen & Toubro Infrastructure Ltd</div>
          <div><strong>Right of Way (RoW):</strong> 60 meters standard expressway corridor</div>
          <div><strong>Civil Handover Status:</strong> ${p.state === 'ConstructionReady' ? '<span class="badge-success">Handed Over</span>' : '<span class="badge-danger">Pending Clearance</span>'}</div>
          <div><strong>Linear Continuity Impact:</strong> ${p.parcel_id === 118 ? '<span class="text-danger font-bold">Crucial Bottleneck (+5.0 km unlock gain)</span>' : 'Integrated in Current Frontage'}</div>
          <div><strong>Structures on Alignment:</strong> ${p.parcel_id === 118 ? '2 Encroached Structures (Notice Issued)' : '0 Structures (Clean)'}</div>
          <div><strong>Utility Clearance:</strong> ${p.parcel_id === 105 ? '2 HT Towers being relocated' : 'Nil Utilities'}</div>
          <div><strong>Panchnama Geo-Tag:</strong> <span class="badge-info">LAT 13.241°N, LON 77.727°E</span></div>
        </div>
      </div>
    `
  },
  auditor: {
    id: "auditor",
    name: "CAG / Statutory Auditor",
    shortTitle: "CAG Statutory Audit",
    fullTitle: "Comptroller & Auditor General of India (CAG) - Infrastructure Audit Directorate",
    officer: "Shri Suresh Menon, IA&AS",
    designation: "Principal Director of Audit (Infrastructure & Highways), New Delhi",
    jurisdiction: "All Accounts of NHAI, CALA Escrows & PFMS Disbursals under RFCTLARR Act 2013",
    mandate: "CAG's (DPC) Act 1971, General Financial Rules 2017 & RFCTLARR Act Section 34/38/80 Audit",
    badgeClass: "badge-auditor",
    badgeColor: "#334155",
    badgeBg: "#f1f5f9",
    sealIcon: "⚖️",
    abbr: "CAG",
    themeColor: "#334155",
    alert: {
      type: "danger",
      title: "Statutory CAG Audit Exception Memo & Invariant Circuit Breaker",
      message: "CRITICAL AUDIT EXCEPTION: (1) Invariant-4 Violated: SIA Census contains 4 vulnerable landless families on Sy 118 with zero Section 23 award mapping; (2) PFMS bank disbursement rejected for ₹4.50 Cr due to frozen bank details; (3) Risk of Section 34 compound interest penalty (15% p.a.) if unsettled within 12 months."
    },
    kpis: [
      { id: "kpi-corridor-km", header: "Financial Audit Universe", value: "₹20.25 Cr", sub: "Total Sanctioned Award Capital", color: "" },
      { id: "kpi-pci-val", header: "Bank Reconciled (PFMS)", value: "₹12.60 Cr", sub: "62.2% Verified UTR Settlement", color: "text-primary" },
      { id: "kpi-area-notified", header: "CALA Escrow Balance", value: "₹7.65 Cr", sub: "Yielding 6.2% Treasury Interest", color: "" },
      { id: "kpi-parcels-ready", header: "Statutory Exceptions Flagged", value: "3 Critical", sub: "Area, Judicial Stay, Bank Failure", color: "text-danger" },
      { id: "kpi-disbursed-inr", header: "Duplicate Payout Risk", value: "₹0.00 (Zero)", sub: "RFC 6234 SHA-256 Provenance", color: "text-success" },
      { id: "kpi-stays-count", header: "Delayed Interest Liability", value: "₹48.2 Lakhs", sub: "Sec 34 Penal Interest Risk", color: "text-danger" },
      { id: "kpi-households-count", header: "SIA Vulnerable Gap", value: "4 Families", sub: "RFCTLARR Invariant-4 Breached", color: "text-warning" },
      { id: "kpi-rnr-status", header: "Cryptographic Hash Chain", value: "100% Intact", sub: "Unbroken Bitemporal Audit Trail", color: "text-success" }
    ],
    tableHeaders: [
      "P-ID", "ULPIN", "Award Sanctioned", "PFMS Disbursed", "Bank UTR Number", "100% Solatium (Sec 30)", "Sec 34 Penal Interest", "CAG Audit Finding"
    ],
    parcelRows: [
      {
        parcel_id: 101,
        ulpin: "29010041800101",
        survey: "₹4,20,00,000",
        party: "₹4,20,00,000",
        hearing: "SBIN426245890101",
        amount: "₹2,10,00,000 Verified",
        state: "ConstructionReady",
        actionText: "CLEARED / AUDIT OK",
        actionClass: "status-ready"
      },
      {
        parcel_id: 102,
        ulpin: "29010041800102",
        survey: "₹3,15,00,000",
        party: "₹3,15,00,000",
        hearing: "SBIN426245890102",
        amount: "₹1,57,50,000 Verified",
        state: "ConstructionReady",
        actionText: "CLEARED / AUDIT OK",
        actionClass: "status-ready"
      },
      {
        parcel_id: 118,
        ulpin: "29010041800118",
        survey: "₹4,50,00,000",
        party: "₹0.00 (Frozen)",
        hearing: "REJECTED_FROZEN",
        amount: "₹2,25,00,000 Blocked",
        state: "InjunctionImposed",
        actionText: "EXCEPTION FLAGGED (3)",
        actionClass: "status-danger"
      },
      {
        parcel_id: 104,
        ulpin: "29010041800104",
        survey: "₹5,25,00,000",
        party: "₹5,25,00,000",
        hearing: "SBIN426245890104",
        amount: "₹2,62,50,000 Verified",
        state: "ConstructionReady",
        actionText: "CLEARED / AUDIT OK",
        actionClass: "status-ready"
      },
      {
        parcel_id: 105,
        ulpin: "29010041800105",
        survey: "₹3,15,00,000",
        party: "₹0.00 (Batch Pending)",
        hearing: "AWAITING_CLEARANCE",
        amount: "₹1,57,50,000 Unpaid",
        state: "PossessionConfirmed",
        actionText: "INTEREST SLA EXPIRING",
        actionClass: "status-warning"
      }
    ],
    quickActions: [
      { id: "qa-audit-trail", label: "Verify Bitemporal SHA-256 Ledger", icon: "", desc: "Cryptographic hash verification of all 20 historical state transactions" },
      { id: "qa-pfms-reconcile", label: "Reconcile PFMS Escrow Account", icon: "", desc: "Verify bank passbook vs treasury sanction advices" },
      { id: "qa-audit-memo", label: "Issue Statutory Audit Memo", icon: "", desc: "Issue Form Audit-IV non-compliance notice to Competent Authority" },
      { id: "qa-sia-enforce", label: "Enforce Invariant-4 Circuit Breaker", icon: "", desc: "Block Section 19 final declaration until 4 vulnerable families are covered" }
    ],
    dossierInsight: (p) => `
      <div class="role-dossier-box">
        <div class="role-dossier-title">CAG Statutory Financial & Invariant Audit Dossier</div>
        <div class="role-dossier-grid">
          <div><strong>Sanctioned Compensation:</strong> ₹${((p.sanctioned_amount_inr || 30000000)/1e7).toFixed(2)} Cr</div>
          <div><strong>PFMS Bank Credit:</strong> ₹${((p.disbursed_amount_inr || 0)/1e7).toFixed(2)} Cr</div>
          <div><strong>PFMS Mandate UTR:</strong> <code>${p.bank_utr || 'REJECTED / UNPROCESSED'}</code></div>
          <div><strong>Section 30 Solatium Check:</strong> 100% Solatium Added</div>
          <div><strong>Section 30(3) 12% Interest:</strong> Verified from Sec 3A to Award</div>
          <div><strong>Penal Interest Under Sec 34:</strong> ${p.parcel_id === 118 ? '<span class="text-danger font-bold">15% p.a. Accruing (₹48.2L Risk)</span>' : 'Not Applicable'}</div>
          <div><strong>Bitemporal Event Record:</strong> EVT-${p.parcel_id} (Hash Chain Sealed)</div>
          <div><strong>Audit Finding:</strong> <span class="${p.parcel_id === 118 ? 'badge-danger' : 'badge-success'}">${p.parcel_id === 118 ? 'Audit Query Issued (Unsettled)' : 'Audit Concurrence Granted'}</span></div>
        </div>
      </div>
    `
  }
};

class RoleDashboardManager {
  constructor() {
    this.currentRole = "piu";
    this.roleConfig = ROLES_CONFIG.piu;
  }

  init() {
    const roleSelect = document.getElementById("user-role-select");
    if (roleSelect) {
      this.currentRole = roleSelect.value || "piu";
      this.roleConfig = ROLES_CONFIG[this.currentRole] || ROLES_CONFIG.piu;

      roleSelect.addEventListener("change", (e) => {
        const newRole = e.target.value;
        this.switchRole(newRole);
      });
    }

    this.renderRoleBanner();
    this.applyRoleToDashboard();
    if (typeof window.updateRoleTriggerUI === "function") {
      window.updateRoleTriggerUI(this.currentRole);
    }
  }

  switchRole(roleId) {
    if (!ROLES_CONFIG[roleId]) return;

    this.currentRole = roleId;
    this.roleConfig = ROLES_CONFIG[roleId];

    // Synchronize select dropdown if changed programmatically
    const roleSelect = document.getElementById("user-role-select");
    if (roleSelect && roleSelect.value !== roleId) {
      roleSelect.value = roleId;
    }

    if (typeof window.updateRoleTriggerUI === "function") {
      window.updateRoleTriggerUI(roleId);
    }

    // Render components
    this.renderRoleBanner();
    this.applyRoleToDashboard();

    // Synchronize GIS Map View with the new role perspective
    if (window.app && window.app.mapView && typeof window.app.mapView.setRole === "function") {
      window.app.mapView.setRole(roleId);
    }

    // Switch to Cockpit view so user immediately sees their tailored role dashboard
    if (window.app) {
      window.app.switchTab("cockpit");
      window.app.showNotification(
        `Switched Role to ${this.roleConfig.name}: Dashboard adapted with ${this.roleConfig.shortTitle} metrics & datasets.`,
        "info"
      );
    }
  }

  /** The signed-in officer, the real state of the case, and the steps it needs. */
  liveRole(role) {
    const user = (window.proposalGateway && window.proposalGateway.currentUser) || {};
    const live = window.dataStore.live;
    const view = live.forecast;
    const area = [user.jurisdiction_district, user.jurisdiction_state].filter(Boolean).join(", ") || "All India";
    const todo = [...new Set([...(live.blockedBy || []), ...(view && view.risk !== "LOW" ? view.reasons : [])])];
    return {
      ...role,
      mandate: escapeHtml(live.stageLabel || "No open proposal"),
      officer: escapeHtml(user.full_name || "Not signed in"),
      designation: escapeHtml((user.role || "").replace(/_/g, " ")),
      jurisdiction: escapeHtml(area),
      alert: {
        type: view && view.risk === "HIGH" ? "danger" : (todo.length ? "warning" : "success"),
        title: view ? `Delay risk: ${view.risk.toLowerCase()}` : "Status",
        message: escapeHtml(todo.join(" ") || "Nothing is holding up the next stage.")
      },
      quickActions: [
        { id: "live-case", label: "Open Case Record", desc: "Import files and record legal steps" },
        { id: "live-report", label: "Open Report", desc: "Figures from the database, with PDF and CSV" },
        { id: "live-refresh", label: "Refresh Figures", desc: "Read the latest records" }
      ]
    };
  }

  renderRoleBanner() {
    const bannerContainer = document.getElementById("role-command-banner-container");
    if (!bannerContainer) return;

    const live = Boolean(window.dataStore && window.dataStore.isLive);
    const role = live ? this.liveRole(this.roleConfig) : this.roleConfig;
    const allRoles = Object.values(ROLES_CONFIG);

    bannerContainer.innerHTML = `
      <div class="role-command-banner">
        <div class="role-banner-top-row">
          <div class="role-banner-identity">
            <div class="role-avatar-seal" title="${role.shortTitle}">
              <span class="role-seal-abbr">${role.abbr}</span>
            </div>
            <div>
              <div class="role-official-title">
                <span>${role.fullTitle}</span>
                <span class="role-mandate-pill">
                  ${role.mandate}
                </span>
              </div>
              <div class="role-officer-meta">
                <span><strong>अधिकारी / Officer:</strong> ${role.officer}</span>
                <span class="meta-sep">•</span>
                <span><strong>पद / Designation:</strong> ${role.designation}</span>
                <span class="meta-sep">•</span>
                <span><strong>अधिकार क्षेत्र / Jurisdiction:</strong> ${role.jurisdiction}</span>
              </div>
            </div>
          </div>

          <!-- Quick Navigation Shortcuts: Money Flow Animation & Visual Charts -->
          <div class="role-banner-shortcuts">
            <button type="button" class="role-shortcut-btn role-shortcut-money" onclick="window.scrollToDashboardSection('animated-money-flow-section')" title="Jump to Animated Money Flow ('Where Did ₹800 Crore Go?')">
              <span class="role-shortcut-icon-box">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M6 3h12M6 8h12M6 13l7 8M6 13h5a4 4 0 0 0 0-8H6"/>
                  <path d="M19 14l3 3-3 3M22 17h-6"/>
                </svg>
              </span>
              <div class="role-shortcut-body">
                <span class="role-shortcut-title">Money Flow Animation</span>
                <span class="role-shortcut-hint">${live ? "Budget to payment" : "PFMS ₹800 Cr Pipeline"}</span>
              </div>
              <span class="role-shortcut-badge" aria-hidden="true">&darr;</span>
            </button>
            <button type="button" class="role-shortcut-btn role-shortcut-charts" onclick="window.scrollToDashboardSection('dashboard-charts-section')" title="Jump to Visual Intelligence & Analytics Suite">
              <span class="role-shortcut-icon-box">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M18 20V10M12 20V4M6 20v-6"/>
                </svg>
              </span>
              <div class="role-shortcut-body">
                <span class="role-shortcut-title">Charts &amp; Visuals</span>
                <span class="role-shortcut-hint">Visual Intelligence Suite</span>
              </div>
              <span class="role-shortcut-badge" aria-hidden="true">&darr;</span>
            </button>
          </div>
        </div>

        <!-- Quick Role Switcher Chips -->
        <div class="role-banner-switcher-row">
          <div class="role-quick-switcher">
            <span class="quick-switch-label">स्विच भूमिका / Switch Role:</span>
            <div class="role-chips-group">
              ${allRoles.map(r => {
                let displayName = r.name.split('/')[0].trim();
                if (displayName.toUpperCase() === r.abbr.toUpperCase()) {
                  displayName = r.name.includes('/') ? r.name.split('/')[1].trim() : r.name;
                }
                return `
                <button type="button" class="role-chip-btn ${r.id === role.id ? 'active-role-chip' : ''}" 
                        onclick="window.roleDashboard.switchRole('${r.id}')"
                        title="${r.fullTitle}">
                  <span class="chip-tag-abbr">${r.abbr}</span>
                  <span class="chip-label-text">${displayName}</span>
                </button>
                `;
              }).join('')}
            </div>
          </div>
        </div>

        <!-- Role Advisory Alert -->
        <div class="role-advisory-bar alert-${role.alert.type}">
          <span class="advisory-badge-label">${live ? "CASE STATUS" : "EXAMPLE"}</span>
          <div class="advisory-content">
            <strong>${role.alert.title}:</strong> ${role.alert.message}
          </div>
        </div>

        <!-- Role Quick Actions -->
        <div class="role-quick-actions-bar">
          <span class="quick-actions-title">त्वरित कार्रवाई / Role Actions:</span>
          <div class="quick-actions-buttons">
            ${role.quickActions.map(qa => `
              <button type="button" class="btn-role-action" onclick="window.roleDashboard.handleAction('${qa.id}')" title="${qa.desc}">
                <span>${qa.label}</span>
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  /** Labels for the KPI cards when app.js has filled them from the server. */
  applyLiveLabels() {
    document.body.classList.add("live-case");
    this.renderRoleBanner();
    const labels = {
      "kpi-corridor-km": ["Corridor Length", "From the approved proposal"],
      "kpi-pci-val": ["Possession Continuity", "Longest unbroken run ready"],
      "kpi-area-notified": ["Area Recorded", "Measured from parcels"],
      "kpi-parcels-ready": ["Parcels in Possession", "Of all parcels"],
      "kpi-disbursed-inr": ["Compensation Paid", "Settled payments"],
      "kpi-stays-count": ["Court Stays", "Parcels under a stay"],
      "kpi-households-count": ["Affected Families", "Recorded"]
    };
    Object.entries(labels).forEach(([id, [header, sub]]) => {
      const el = document.getElementById(id);
      const card = el ? el.closest(".kpi-card") : null;
      if (!card) return;
      const headerEl = card.querySelector(".kpi-header");
      const subEl = card.querySelector(".kpi-sub");
      if (headerEl) headerEl.textContent = header;
      if (subEl) subEl.textContent = sub;
    });
    const families = (window.dataStore && window.dataStore.households) || [];
    const rnrEl = document.getElementById("kpi-rnr-status");
    if (rnrEl) rnrEl.textContent = `${families.filter(h => h.rnr).length} / ${families.length}`;
    const rnrCard = rnrEl ? rnrEl.closest(".kpi-card") : null;
    if (rnrCard && rnrCard.querySelector(".kpi-header")) rnrCard.querySelector(".kpi-header").textContent = "Families with R&R";
    if (rnrCard && rnrCard.querySelector(".kpi-sub")) rnrCard.querySelector(".kpi-sub").textContent = "Entitlement sanctioned";
    const thead = document.querySelector("#panel-cockpit .custom-table thead tr");
    if (thead) {
      thead.innerHTML = ["Parcel", "ULPIN", "Survey", "Chainage", "Paid", "State", "Court Stay"].map(h => `<th>${h}</th>`).join("");
    }
    const dossier = document.getElementById("role-inspector-dossier-container");
    if (dossier) dossier.innerHTML = "";
  }

  applyRoleToDashboard() {
    const role = this.roleConfig;
    if (window.dataStore && window.dataStore.isLive) {
      this.applyLiveLabels();
      if (window.app && window.app.mapView && typeof window.app.mapView.setRole === "function") {
        window.app.mapView.setRole(this.currentRole);
      }
      return;
    }
    if (document.body && document.body.classList.contains("live-case")) {
      document.body.classList.remove("live-case");
      this.renderRoleBanner();
      if (window.moneyFlowEngine) window.moneyFlowEngine.setLive(null);
    }

    // 1. Update 8 KPI Cards
    role.kpis.forEach(kpi => {
      const el = document.getElementById(kpi.id);
      if (el) {
        el.textContent = kpi.value;
        el.className = `kpi-value ${kpi.color || ''}`;

        const parentCard = el.closest(".kpi-card");
        if (parentCard) {
          const headerEl = parentCard.querySelector(".kpi-header");
          const subEl = parentCard.querySelector(".kpi-sub");
          if (headerEl) headerEl.textContent = kpi.header;
          if (subEl) subEl.textContent = kpi.sub;
        }
      }
    });

    // 2. Update Table Headers
    const thead = document.querySelector("#panel-cockpit .custom-table thead tr");
    if (thead && role.tableHeaders) {
      thead.innerHTML = role.tableHeaders.map(th => `<th>${th}</th>`).join("");
    }

    // 3. Update Table Rows with Role-Specific Data
    const tbody = document.getElementById("parcel-inventory-tbody");
    if (tbody && role.parcelRows) {
      tbody.innerHTML = role.parcelRows.map(p => `
        <tr class="${p.parcel_id === (window.app ? window.app.selectedParcelId : 118) ? 'table-active-row' : ''}" 
            onclick="window.roleDashboard.selectParcel('${p.parcel_id}')">
          <td><b>${typeof p.parcel_id === 'number' ? 'P-' + p.parcel_id : p.parcel_id}</b></td>
          <td><code>${p.ulpin}</code></td>
          <td><strong>${p.survey}</strong></td>
          <td>${p.party}</td>
          <td>${p.hearing}</td>
          <td><strong style="color: #0f172a;">${p.amount}</strong></td>
          <td><span class="status-badge badge-${p.state}">${p.state}</span></td>
          <td><span class="status-badge ${p.actionClass}">${p.actionText}</span></td>
        </tr>
      `).join("");
    }

    // 4. Update Inspector Drawer Evaluation
    this.updateInspectorDossier();

    // 5. Update Map View for Active Role
    if (window.app && window.app.mapView && typeof window.app.mapView.setRole === "function") {
      window.app.mapView.setRole(this.currentRole);
    }

    // 6. Update Visual Intelligence Dashboard Charts Perspective
    if (window.dashboardCharts && typeof window.dashboardCharts.adaptToRole === "function") {
      window.dashboardCharts.adaptToRole(this.currentRole);
    }
  }

  selectParcel(parcelId) {
    const pidNum = parseInt(parcelId, 10);
    if (!isNaN(pidNum) && window.app) {
      window.app.selectedParcelId = pidNum;
      window.app.renderSelectedParcelDrawer();
    }
    this.applyRoleToDashboard();
  }

  updateInspectorDossier() {
    const container = document.getElementById("role-inspector-dossier-container");
    if (!container) return;

    const pid = (window.app && window.app.selectedParcelId) || 118;
    const p = (window.dataStore && window.dataStore.parcels.find(x => x.parcel_id === pid)) || {
      parcel_id: pid,
      chainage_start_km: 5.0,
      chainage_end_km: 6.5,
      sanctioned_amount_inr: 45000000,
      disbursed_amount_inr: 0,
      bank_utr: "",
      state: "InjunctionImposed"
    };

    if (this.roleConfig.dossierInsight) {
      container.innerHTML = this.roleConfig.dossierInsight(p);
    }
  }

  handleAction(actionId) {
    const workspace = window.caseWorkspace;
    if (actionId === "live-case") return workspace.open(workspace.projectId);
    if (actionId === "live-report") return window.app.switchTab("mis");
    if (actionId === "live-refresh") return workspace.refresh().then(() => workspace.showOnDashboard());
    const role = this.roleConfig;
    const action = role.quickActions.find(a => a.id === actionId);
    const actionName = action ? action.label : actionId;

    let alertMsg = "";
    if (actionId === "qa-hearing") {
      alertMsg = "Section 3G Land Acquisition Inquiry scheduled for 18-Sep-2026. Official notice dispatched via registered post to 3 Khatedars of Sy 118/2A.";
    } else if (actionId === "qa-deposit") {
      alertMsg = "Section 3H Reference Court Escrow Mandate created: ₹4.50 Cr marked for deposit with Principal District Court, Devanahalli.";
    } else if (actionId === "qa-notice") {
      alertMsg = "Section 3E Possession Directive drafted: 60-day statutory surrender notice published under CALA seal.";
    } else if (actionId === "qa-calc") {
      alertMsg = "RFCTLARR Schedule I recalculation complete: 100% Solatium (₹2.25 Cr) + 12% Additional Market Value (₹0.54 Cr) verified.";
    } else if (actionId === "qa-gazette") {
      alertMsg = "Bhoomi Rashi Extraordinary Gazette draft generated for S.O. 3842(E). Digital signature certificate applied.";
    } else if (actionId === "qa-tranche") {
      alertMsg = "Supplementary Central Capital Tranche of ₹150.00 Cr sanctioned by MoRTH for Karnataka NHAI CALA Escrow.";
    } else if (actionId === "qa-gatishakti") {
      alertMsg = "Corridor escalation forwarded to PM GatiShakti National Master Plan portal for inter-ministerial forest clearance.";
    } else if (actionId === "qa-export-cabinet") {
      alertMsg = "PMO & Cabinet Committee on Economic Affairs (CCEA) weekly status note compiled and exported.";
    } else if (actionId === "qa-bhoomi-sync") {
      alertMsg = "Karnataka Bhoomi API synced: 142 Village Pahani (Form 16) records reconciled. 0 mismatch found in Kundana Hobli.";
    } else if (actionId === "qa-survey-hissa") {
      alertMsg = "Tahsildar Tatkal Podi order issued for Sy 118: Cadastral DGPS polygon (17,250 sqm) accepted for hissa demarcation.";
    } else if (actionId === "qa-gomal-alienate") {
      alertMsg = "District Collector order passed: 3.85 Ha government Gomal grazing land alienated to NHAI free of encumbrance.";
    } else if (actionId === "qa-certify-mutation") {
      alertMsg = "Revenue Form 6 Mutation Notice digitally certified by Tahsildar. NHAI ownership title recorded in Khatauni.";
    } else if (actionId === "qa-pci-sim") {
      alertMsg = "High-Performance C++17 PCI Engine executed in 57.5 microseconds: Unlocking P-118 yields +5.0 km continuous frontage (PCI 83.33%).";
    } else if (actionId === "qa-panchnama") {
      alertMsg = "Joint Field Panchnama signed with Revenue Inspector & Local Police: Demarcation pegs verified from Km 0.0 to Km 5.0.";
    } else if (actionId === "qa-utility") {
      alertMsg = "KPTCL Deposit Work Order sanctioned: ₹42 Lakhs released for fast-track relocation of 2 High-Tension power towers.";
    } else if (actionId === "qa-demarcate") {
      alertMsg = "Survey of India CORS-assisted DGPS team dispatched: Sub-meter peg-marking initiated along 60m standard RoW.";
    } else if (actionId === "qa-audit-trail") {
      alertMsg = "Cryptographic Bitemporal Audit Ledger verified: 20 sequential event envelopes validated with 100% unbroken SHA-256 integrity.";
    } else if (actionId === "qa-pfms-reconcile") {
      alertMsg = "PFMS Treasury Escrow Reconciled: ₹12.60 Cr settled, ₹7.65 Cr escrow balance confirmed, ₹0.00 duplicate payments detected.";
    } else if (actionId === "qa-audit-memo") {
      alertMsg = "Form Audit-IV Statutory Exception Memo served on CALA: High Court injunction and rejected PFMS UTR flagged for immediate rectification.";
    } else if (actionId === "qa-sia-enforce") {
      alertMsg = "Invariant-4 Circuit Breaker Engaged: Section 19 final declaration halted until 4 vulnerable landless families are mapped to R&R awards.";
    } else {
      alertMsg = `${actionName} executed successfully under ${role.name} statutory authority.`;
    }

    if (window.app) {
      window.app.showNotification(`Example only: ${alertMsg}`, "info");
    }
  }
}

window.RoleDashboardManager = RoleDashboardManager;
window.roleDashboard = new RoleDashboardManager();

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
