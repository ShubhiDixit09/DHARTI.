/**
 * DHARTI - i18n Translation & Accessibility Controller
 * Manages English/Hindi localization via JSON dictionaries and
 * dynamic font scaling (A- / A / A+) via CSS custom properties.
 */

const DEFAULT_TRANSLATIONS = {
  en: {
    gov_india: "GOVERNMENT OF INDIA",
    morth_title: "Ministry of Rural Development",
    nhai_title: "Department of Land Resources (DoLR)",
    skip_to_main: "Skip to Main Content",
    btn_download_apk: "Download APK",
    btn_install_app: "Install App",
    lang_toggle: "हिन्दी",
    system_title: "DHARTI",
    system_tagline: "Real-Time National Land Acquisition & Management System",
    role_label: "Role / Officer:",
    role_cala: "CALA / Competent Authority (Devanahalli)",
    role_ministry: "Central Ministry / MoRD (DoLR)",
    role_state: "State Revenue Department (Karnataka)",
    role_piu: "Project Director (NHAI PIU)",
    tab_tracker: "🏛️ Project Search & Live Tracking",
    tab_explain: "💡 Decision Support",
    tab_history: "⏱️ Record History",
    tab_cockpit: "📊 Monitoring Dashboard",
    tab_sim_hub: "⚡ Policy Simulation",
    tab_sandbox: "Manual Testing Sandbox",
    tab_pci: "Bottleneck Unlock Simulator",
    tab_clocks: "Statutory Clocks & SLAs",
    tab_custom: "Custom Dataset Ingestion",
    tab_mis: "Executive MIS Report",
    search_title: "Query Project Evidentiary Ledger & Official Portals",
    search_btn: "🔍 Search Ingested Ledger & Evidentiary Vault",
    live_scrape_btn: "⚡ Trigger Real-Time Government Web Scraper",
    simulate_anomaly_btn: "⚠️ Simulate Inconsistent Record (Test 7-Rule Gate)",
    kpi_corridor: "Corridor Length",
    kpi_frontage: "Continuous Frontage (PCI)",
    kpi_area: "Area Notified (Ha)",
    kpi_parcels: "Parcels Handed Over",
    kpi_disbursed: "Compensation Disbursed",
    kpi_stays: "Active Court Stays",
    kpi_households: "Surveyed Households",
    kpi_rnr: "R&R Entitlements",
    map_title: "Interactive Cadastral GIS Alignment Map",
    map_sub: "CRS: EPSG:4326 | Bhoomi Cadastral Vectors",
    inventory_title: "Corridor Parcel Inventory & Title Verification",
    inventory_sub: "Click any parcel to inspect",
    th_pid: "P-ID",
    th_ulpin: "ULPIN",
    th_survey: "Survey No",
    th_chainage: "Chainage",
    th_disburse: "Disbursement",
    th_state: "State Machine",
    th_judicial: "Judicial Status",
    dossier_title: "Parcel Evidence Dossier",
    quick_triggers_title: "Quick Verification Triggers",
    btn_test_handover: "Test Invariant-3 Handover Defense",
    btn_vacate_stay: "Vacate High Court Stay on P-118",
    btn_reconcile_pfms: "Reconcile PFMS Bank Disbursement",
    btn_complete_possession: "Confirm Field Handover → Recalculate PCI",
    footer_managed: "Portal Content Managed by: Department of Land Resources (DoLR), Ministry of Rural Development, New Delhi",
    footer_hosting: "Database: PostgreSQL+PostGIS (Prod) / SQLite (Local Dev)",
    gis_spotlight_badge: "SHOWCASE COMPONENT • INTERACTIVE GIS CADASTRAL MAP",
    gis_spotlight_title: "🗺️ Live 12.0 Km Corridor Cadastral Alignment & High Court Stay Map",
    gis_spotlight_desc: "Directly inspect Bhoomi Rashi cadastral polygons, RoW centerlines, high-resolution satellite imagery, and the ex-parte High Court injunction severance point at Km 5.0 halting highway paving."
  },
  hi: {
    gov_india: "भारत सरकार",
    morth_title: "ग्रामीण विकास मंत्रालय",
    nhai_title: "भूमि संसाधन विभाग (DoLR)",
    skip_to_main: "मुख्य सामग्री पर जाएं",
    btn_download_apk: "APK डाउनलोड",
    btn_install_app: "ऐप इंस्टॉल करें",
    lang_toggle: "English",
    system_title: "धरती (DHARTI)",
    system_tagline: "वास्तविक समय राष्ट्रीय भूमि अधिग्रहण एवं प्रबंधन प्रणाली",
    role_label: "अधिकारी / भूमिका:",
    role_cala: "सक्षम प्राधिकारी / CALA (देवनहल्ली)",
    role_ministry: "केंद्रीय मंत्रालय / MoRD (DoLR)",
    role_state: "राज्य राजस्व विभाग (कर्नाटक)",
    role_piu: "परियोजना निदेशक (NHAI PIU)",
    role_auditor: "कैग / सांविधिक लेखापरीक्षक",
    tab_tracker: "🏛️ परियोजना खोज एवं लाइव ट्रैकिंग",
    tab_explain: "💡 निर्णय सहायता",
    tab_history: "⏱️ रिकॉर्ड इतिहास",
    tab_cockpit: "📊 निगरानी डैशबोर्ड",
    tab_sim_hub: "⚡ नीति सिमुलेशन",
    tab_sandbox: "मैन्युअल परीक्षण सैंडबॉक्स",
    tab_pci: "बॉटलनेक अनलॉक सिम्युलेटर",
    tab_clocks: "सांविधिक घड़ियां एवं SLA",
    tab_custom: "कस्टम डेटासेट अंतर्ग्रहण",
    tab_mis: "कार्यकारी MIS रिपोर्ट",
    search_title: "परियोजना साक्ष्य बही एवं आधिकारिक पोर्टल खोज",
    search_btn: "🔍 अंतर्ग्रहीत बही एवं साक्ष्य वॉल्ट में खोजें",
    live_scrape_btn: "⚡ रीयल-टाइम सरकारी वेब स्क्रैपर चलाएं",
    simulate_anomaly_btn: "⚠️ विसंगति रिकॉर्ड अनुकरण करें (7-नियम गेट परीक्षण)",
    kpi_corridor: "गलियारे की कुल लंबाई",
    kpi_frontage: "सतत अग्रभाग (PCI सूचकांक)",
    kpi_area: "अधिसूचित कुल क्षेत्रफल (हे.)",
    kpi_parcels: "हस्तांतरित पार्सल",
    kpi_disbursed: "संवितरित कुल मुआवजा",
    kpi_stays: "सक्रिय अदालती स्थगन (Stay)",
    kpi_households: "सर्वेक्षित परिवार (SIA)",
    kpi_rnr: "पुनर्वास एवं पुनर्स्थापन (R&R)",
    map_title: "इंटरैक्टिव भूकर GIS संरेखण मानचित्र",
    map_sub: "CRS: EPSG:4326 | भूमि भूकर सदिश",
    inventory_title: "गलियारा पार्सल सूची एवं स्वत्वाधिकार सत्यापन",
    inventory_sub: "निरीक्षण हेतु किसी भी पार्सल पर क्लिक करें",
    th_pid: "पार्सल ID",
    th_ulpin: "ULPIN",
    th_survey: "सर्वेक्षण संख्या",
    th_chainage: "चेनेज (किमी)",
    th_disburse: "मुआवजा संवितरण",
    th_state: "कार्यप्रवाह स्थिति",
    th_judicial: "न्यायिक स्थिति",
    dossier_title: "पार्सल साक्ष्य डोजियर",
    quick_triggers_title: "त्वरित सत्यापन कार्रवाई",
    btn_test_handover: "अपरिपक्व हस्तांतरण निषेध परीक्षण (नियम-3)",
    btn_vacate_stay: "P-118 पर उच्च न्यायालय स्थगन रद्द करें",
    btn_reconcile_pfms: "PFMS बैंक संवितरण समाधान करें",
    btn_complete_possession: "क्षेत्रीय कब्जा प्रमाणित करें एवं PCI पुनर्गणना करें",
    footer_managed: "पोर्टल सामग्री प्रबंधन: भूमि संसाधन विभाग (DoLR), ग्रामीण विकास मंत्रालय, नई दिल्ली",
    footer_hosting: "मेजबानी: नियॉन क्लाउड पोस्टग्रेएसक्यूएल एवं गूगल ड्राइव अभेद्य वॉल्ट",
    gis_spotlight_badge: "मुख्य प्रदर्शन • इंटरैक्टिव भूकर GIS मानचित्र",
    gis_spotlight_title: "🗺️ लाइव 12.0 किमी गलियारा भूकर संरेखण एवं उच्च न्यायालय स्थगन मानचित्र",
    gis_spotlight_desc: "भूमि राशि भूकर बहुभुज, RoW मध्यरेखा, उपग्रह इमेजरी, एवं किमी 5.0 पर राजमार्ग निर्माण रोकने वाले उच्च न्यायालय स्थगन व्यवधान का सीधा निरीक्षण करें।"
  }
};

class I18nManager {
  constructor() {
    // Automatically while loading it opens in English, not Hindi (as requested)
    this.currentLang = "en";
    try {
      localStorage.setItem("dharti_lang", "en");
    } catch (e) {}
    this.fontScale = parseFloat(localStorage.getItem("dharti_font_scale")) || 1.0;
    this.translations = DEFAULT_TRANSLATIONS;
  }

  async init() {
    // Attempt to load external JSON dictionary if available
    try {
      const res = await fetch("data/i18n.json");
      if (res.ok) {
        const data = await res.json();
        if (data && data.en && data.hi) {
          this.translations = data;
        }
      }
    } catch (e) {
      // Fallback already assigned
    }

    this.bindLanguageToggle();
    this.bindFontSizeControls();
    this.applyFontScale(this.fontScale);
    this.applyLanguage(this.currentLang);
  }

  bindLanguageToggle() {
    const langBtn = document.getElementById("btn-lang-toggle");
    if (langBtn) {
      langBtn.addEventListener("click", () => {
        const nextLang = this.currentLang === "en" ? "hi" : "en";
        this.setLanguage(nextLang);
      });
    }
  }

  setLanguage(lang) {
    if (!this.translations[lang]) return;
    this.currentLang = lang;
    localStorage.setItem("dharti_lang", lang);
    this.applyLanguage(lang);

    const msg = lang === "hi" ? "भाषा बदली गई: हिन्दी" : "Language switched to English";
    if (window.app && window.app.showNotification) {
      window.app.showNotification(msg, "info");
    }
  }

  applyLanguage(lang) {
    const dict = this.translations[lang] || this.translations.en;
    document.documentElement.lang = lang;
    document.documentElement.classList.toggle("lang-hi", lang === "hi");
    if (document.body) document.body.classList.toggle("lang-hi", lang === "hi");

    // Update language toggle button label
    const langBtn = document.getElementById("btn-lang-toggle");
    if (langBtn) {
      langBtn.innerHTML = `🌐 ${dict.lang_toggle || (lang === 'en' ? 'हिन्दी' : 'English')}`;
      langBtn.title = lang === "en" ? "Switch language to Hindi" : "Switch language to English";
    }

    // 1. Translate all elements with data-i18n attribute
    document.querySelectorAll("[data-i18n]").forEach(el => {
      const key = el.getAttribute("data-i18n");
      if (dict[key]) {
        el.textContent = dict[key];
      }
    });

    // 2. Universal Dynamic UI Text Translator for comprehensive coverage
    this.translateAllVisibleDOM(lang);

    // 3. Translate role select options
    const roleSelect = document.getElementById("user-role-select");
    if (roleSelect) {
      const optCala = roleSelect.querySelector("option[value='cala']");
      const optMinistry = roleSelect.querySelector("option[value='ministry']");
      const optState = roleSelect.querySelector("option[value='state']");
      const optPiu = roleSelect.querySelector("option[value='piu']");
      const optAuditor = roleSelect.querySelector("option[value='auditor']");

      if (optCala) optCala.textContent = dict.role_cala || optCala.textContent;
      if (optMinistry) optMinistry.textContent = dict.role_ministry || optMinistry.textContent;
      if (optState) optState.textContent = dict.role_state || optState.textContent;
      if (optPiu) optPiu.textContent = dict.role_piu || optPiu.textContent;
      if (optAuditor) optAuditor.textContent = dict.role_auditor || optAuditor.textContent;
    }

    // 4. Synchronize NICCI assistant if available
    if (window.nicciAssistant && window.nicciAssistant.currentLang) {
      const targetAssistantLang = lang === 'hi' ? 'hi-IN' : 'en-IN';
      if (window.nicciAssistant.currentLang !== targetAssistantLang) {
        window.nicciAssistant.switchLanguage(targetAssistantLang);
      }
    }

    // 5. Re-render role dashboard if active
    if (window.roleDashboard && window.roleDashboard.applyRoleToDashboard) {
      window.roleDashboard.applyRoleToDashboard();
    }

    // 6. Synchronize NavModeController if available
    if (window.navModeController && window.navModeController.updateLanguage) {
      window.navModeController.updateLanguage(lang);
    }

    // 7. Synchronize Project Tracker (Highway Ribbon, Dossier, Bitemporal, Portal Hub)
    if (window.projectTracker) {
      if (window.projectTracker.currentProject) {
        window.projectTracker.displayProject(window.projectTracker.currentProject);
      }
      if (typeof window.projectTracker.renderFederatedPortalHub === "function") {
        window.projectTracker.renderFederatedPortalHub();
      }
    }
  }

  translateAllVisibleDOM(lang) {
    const isHi = lang === 'hi';

    // Comprehensive translation dictionary for visible UI elements
    const MAP_EN_TO_HI = [
      // Navigation Tabs
      { sel: '.nav-tab-btn[data-tab="project-tracker"] span', en: '🏛️ Project Search & Live Tracking', hi: '🏛️ परियोजना खोज एवं लाइव ट्रैकिंग' },
      { sel: '.nav-tab-btn[data-tab="explanatory-ai"] span', en: '💡 Explanatory Query & AI Diagnosis', hi: '💡 व्याख्यात्मक प्रश्न एवं AI निदान' },
      { sel: '.nav-tab-btn[data-tab="history-timeline"] span', en: '⏱️ Bitemporal History & Datasets', hi: '⏱️ द्वि-कालिक इतिहास एवं डेटासेट' },
      { sel: '.nav-tab-btn[data-tab="cockpit"] span', en: '📊 Executive Cockpit & GIS Map', hi: '📊 कार्यकारी कॉकपिट एवं GIS मानचित्र' },
      { sel: '.nav-tab-btn[data-tab="sandbox"] span', en: '🧪 Manual Testing Sandbox', hi: '🧪 मैन्युअल परीक्षण सैंडबॉक्स' },
      { sel: '.nav-tab-btn[data-tab="pci"] span', en: '⚡ Bottleneck Unlock Simulator', hi: '⚡ बॉटलनेक अनलॉक सिम्युलेटर' },
      { sel: '.nav-tab-btn[data-tab="clocks"] span', en: '⏳ Statutory Clocks & SLAs', hi: '⏳ सांविधिक घड़ियां एवं SLA' },
      { sel: '.nav-tab-btn[data-tab="custom-data"] span', en: '📁 Custom Dataset Ingestion', hi: '📁 कस्टम डेटासेट अंतर्ग्रहण' },
      { sel: '.nav-tab-btn[data-tab="mis"] span', en: '📑 Executive MIS Report', hi: '📑 कार्यकारी MIS रिपोर्ट' },

      // Hero Banner & Quick Select
      { sel: '.tracker-hero-title span:last-child', en: 'National Project Search & Evidentiary Vault', hi: 'राष्ट्रीय राजमार्ग एवं आधारभूत संरचना परियोजना ट्रैकर | National Project Search & Evidentiary Vault' },
      { sel: '.quick-select-label', en: 'Quick Select National Corridors:', hi: 'त्वरित चयन / राष्ट्रीय गलियारे:' },
      { sel: '.quick-proj-btn[data-pid="NHAI-NE7-PKG-04"]', en: 'Bengaluru-Chennai (NE-7)', hi: 'बेंगलुरु-चेन्नई (NE-7)' },
      { sel: '.quick-proj-btn[data-pid="NHAI-NE4-PKG-17"]', en: 'Delhi-Mumbai (NE-4)', hi: 'दिल्ली-मुंबई (NE-4)' },
      { sel: '.quick-proj-btn[data-pid="NHAI-NE5-PKG-05"]', en: 'Delhi-Amritsar-Katra (NE-5)', hi: 'दिल्ली-अमृतसर-कटरा (NE-5)' },
      { sel: '.quick-proj-btn[data-pid="NHAI-NH319B-PKG-06"]', en: 'Varanasi-Ranchi-Kolkata (NH-319B)', hi: 'वाराणसी-रांची-कोलकाता (NH-319B)' },
      { sel: '.quick-proj-btn[data-pid="NHAI-NE2-PKG-02"]', en: 'Eastern Peripheral (NE-2)', hi: 'ईस्टर्न पेरिफेरल (NE-2)' },
      { sel: '.quick-proj-btn[data-pid="NHAI-PURVANCHAL-PKG03"]', en: 'Purvanchal Expressway [LIVE]', hi: 'पूर्वांचल एक्सप्रेसवे [लाइव]' },

      // The Broken Highway Ribbon Controls & Labels
      { sel: '.ribbon-badge-tag span:last-child', en: 'INVARIANT-3 CONTINUOUS FRONTAGE ANALYZER (PCI)', hi: 'अपरिवर्तनीय-3 सतत अग्रभाग विश्लेषक (PCI)' },
      { sel: '.ribbon-pci-label', en: 'PHYSICAL CONTINUITY (PCI)', hi: 'भौतिक निरंतरता (PCI)' },
      { sel: '.ribbon-metric-tile:nth-child(1) .ribbon-m-label', en: 'Continuous Frontage', hi: 'सतत अग्रभाग' },
      { sel: '.ribbon-metric-tile:nth-child(2) .ribbon-m-label', en: 'Critical Bottleneck', hi: 'गंभीर रुकावट' },
      { sel: '.ribbon-metric-tile:nth-child(3) .ribbon-m-label', en: 'Compensation Locked', hi: 'अवरुद्ध मुआवजा' },
      { sel: '.ribbon-metric-tile:nth-child(4) .ribbon-m-label', en: 'Monthly Delay Liability', hi: 'मासिक विलंब देयता' },
      { sel: '#ribbon-btn-text', en: 'Simulate Injunction Vacation & Continuous Frontage Unlock', hi: 'स्थगन समाधान एवं सतत अग्रभाग अनलॉक अनुकरण करें' },
      { sel: '#btn-ribbon-proof span', en: '📜 Inspect Certified Stay', hi: '📜 प्रमाणित स्थगन आदेश देखें' },
      { sel: '#btn-ribbon-proof span', en: '📜 Inspect P-118 Court Order', hi: '📜 P-118 न्यायालय स्थगन देखें' },
      { sel: '#btn-ribbon-gis span', en: '🗺️ Track on Cadastral GIS Map', hi: '🗺️ भू-कर GIS मानचित्र पर ट्रैक करें' },
      { sel: '#btn-ribbon-cinematic span', en: '🎬 Cinematic Walk', hi: '🎬 सिनेमैटिक वॉक' },

      // Feature: Animated Money Flow
      { sel: '#animated-money-flow-section .money-flow-main-title', isHtml: true, en: '<span>🌊</span> Animated Money Flow - "Where Did ₹800 Crore Go?"', hi: '<span>🌊</span> एनिमेटेड मनी फ्लो - "₹800 करोड़ कहाँ गए?"' },
      { sel: '#animated-money-flow-section .money-flow-badge-tag span:last-child', en: 'PFMS ESCROW CONDUIT & SANKEY FLOW', hi: 'PFMS एस्क्रो प्रवाह एवं संकी चार्ट' },
      { sel: '#btn-money-flow-vacate', en: '⚡ Dissolve Injunction & Release ₹40 Cr', hi: '⚡ स्थगन हटाएं एवं ₹40 करोड़ जारी करें' },

      // Feature: Evidence Timeline Cinematic Walk
      { sel: '#evidence-timeline-container .money-flow-main-title', isHtml: true, en: '<span>🎞️</span> "Evidence Timeline" - Parcel Lifecycle Film Reel', hi: '<span>🎞️</span> "साक्ष्य टाइमलाइन" - पार्सल जीवनचक्र फिल्म रील' },
      { sel: '#evidence-timeline-container .money-flow-badge-tag span:last-child', en: 'CINEMATIC TEMPORAL WALK • RFC 6234 AUDIT', hi: 'सिनेमैटिक कालखंड वॉक • RFC 6234 ऑडिट' },
      { sel: '#btn-timeline-play span:last-child', en: 'Play Film', hi: 'फिल्म चलाएं' },
      { sel: '#btn-timeline-pause span:last-child', en: 'Pause', hi: 'रोकें' },
      { sel: '#btn-timeline-restart span:last-child', en: 'Replay', hi: 'पुनः देखें' },
      { sel: '#btn-timeline-whatif span:last-child', en: 'Simulate "What If Stay Vacated 6 Months Ago?"', hi: 'अनुकरण: "यदि 6 माह पूर्व स्टे हटता?"' },

      // Search & Input Form Card
      { sel: '.search-form-card h3', isHtml: true, en: '<span>🔍</span> Query Project Evidentiary Ledger & Official Portals', hi: '<span>🔍</span> परियोजना साक्ष्य बही एवं आधिकारिक पोर्टल खोज' },
      { sel: 'label[for="search-project-select"]', en: '1. Select Ingested National Project', hi: '1. अंतर्ग्रहीत राष्ट्रीय परियोजना चुनें' },
      { sel: 'label[for="search-custom-query"]', en: '2. Project Name / Highway Corridor', hi: '2. परियोजना का नाम / राष्ट्रीय राजमार्ग' },
      { sel: 'label[for="search-proposal-no"]', en: '3. MoEFCC PARIVESH Proposal No.', hi: '3. MoEFCC परिवेश (PARIVESH) प्रस्ताव संख्या' },
      { sel: 'label[for="search-gazette-no"]', en: '4. Bhoomi Rashi Gazette S.O. No.', hi: '4. भूमि राशि राजपत्र S.O. संख्या' },
      { sel: 'label[for="search-state-select"]', en: '5. State / Union Territory', hi: '5. राज्य / केंद्र शासित प्रदेश' },
      { sel: 'label[for="search-district"]', en: '6. District / Tehsil / CALA Office', hi: '6. ज़िला / तहसील / CALA कार्यालय' },

      // Search Form Options
      { sel: '#search-project-select option[value="NHAI-NE7-PKG-04"]', en: 'Bengaluru-Chennai Expressway (NE-7) Pkg IV [KA]', hi: 'बेंगलुरु-चेन्नई एक्सप्रेसवे (NE-7) पैकेज IV [कर्नाटक]' },
      { sel: '#search-project-select option[value="NHAI-NE4-PKG-17"]', en: 'Delhi-Mumbai Expressway (NE-4) Pkg 17 [GJ]', hi: 'दिल्ली-मुंबई एक्सप्रेसवे (NE-4) पैकेज 17 [गुजरात]' },
      { sel: '#search-project-select option[value="NHAI-NE5-PKG-05"]', en: 'Delhi-Amritsar-Katra Expressway (NE-5) Pkg 5 [PB]', hi: 'दिल्ली-अमृतसर-कटरा एक्सप्रेसवे (NE-5) पैकेज 5 [पंजाब]' },
      { sel: '#search-project-select option[value="NHAI-NH319B-PKG-06"]', en: 'Varanasi-Ranchi-Kolkata Expressway (NH-319B) [JH]', hi: 'वाराणसी-रांची-कोलकाता एक्सप्रेसवे (NH-319B) [झारखंड]' },
      { sel: '#search-project-select option[value="NHAI-NE2-PKG-02"]', en: 'Eastern Peripheral Expressway (NH-NE-II) [UP]', hi: 'ईस्टर्न पेरिफेरल एक्सप्रेसवे (NH-NE-II) [उत्तर प्रदेश]' },
      { sel: '#search-project-select option[value="NHAI-PURVANCHAL-PKG03"]', en: 'Purvanchal Expressway (UP-EXP-03) [UPEIDA LIVE]', hi: 'पूर्वांचल एक्सप्रेसवे (UP-EXP-03) [यूपीडा लाइव]' },
      { sel: '#search-project-select option[value="CUSTOM"]', en: '-- Search Any Other Project / Custom Query --', hi: '-- अन्य परियोजना खोजें / कस्टम क्वेरी --' },

      // Search Action Buttons
      { sel: '#btn-search-project span', en: '🔍 Search Ingested Ledger & Evidentiary Vault', hi: '🔍 अंतर्ग्रहीत बही एवं साक्ष्य वॉल्ट में खोजें' },
      { sel: '#btn-trigger-live-scrape span', en: '⚡ Trigger Real-Time Government Web Scraper', hi: '⚡ रीयल-टाइम सरकारी वेब स्क्रैपर चलाएं' },
      { sel: '#btn-simulate-anomaly span', en: '⚠️ Simulate Inconsistent Record (Test 7-Rule Gate)', hi: '⚠️ विसंगति रिकॉर्ड अनुकरण करें (7-नियम गेट परीक्षण)' },
      { sel: '.search-actions-bar span:last-child', isHtml: true, en: '⚡ Authoritative Polling Engine: <strong>Pure C++17</strong> (RFC 6234 SHA-256 + HTTPS)', hi: '⚡ प्राधिकृत पोलिंग इंजन: <strong>विशुद्ध C++17</strong> (RFC 6234 SHA-256 + HTTPS)' },

      // Scraper Hub
      { sel: '.scraper-hub-title', isHtml: true, en: '<span>🏛️</span> Federated Multi-Source Scraper Hub (15 Official Indian Portals)', hi: '<span>🏛️</span> फेडरेटेड बहु-स्रोत स्क्रैपर हब (15 आधिकारिक भारतीय पोर्टल)' },
      { sel: '.scraper-hub-subtitle', en: 'Pure C++17 Multi-Threaded Engine (RFC 6234 SHA-256 Checksums • In-Memory Deduplication Cache • Sub-Second Ingestion)', hi: 'विशुद्ध C++17 मल्टी-थ्रेडेड इंजन (RFC 6234 SHA-256 चेकसम • इन-मेमोरी डुप्लिकेशन कैश • उप-सेकंड अंतर्ग्रहण)' },
      { sel: '.badge-portals-online', en: 'ADAPTER REGISTRY (HONEST STATUS)', hi: 'एडॉप्टर रजिस्ट्री (सत्यापित स्थिति)' },
      { sel: '#btn-scrape-all-portals span', en: '⚡ Run Concurrent 15-Agency Scrape', hi: '⚡ एकसाथ 15-एजेंसियों का स्क्रैप चलाएं' },
      { sel: '.portal-cat-btn[data-cat="ALL"]', en: 'All Portals (15)', hi: 'सभी पोर्टल (15)' },
      { sel: '.portal-cat-btn[data-cat="CLEARANCES_ENVIRONMENT"]', en: 'Clearances & Environment (2)', hi: 'अनापत्ति एवं पर्यावरण (2)' },
      { sel: '.portal-cat-btn[data-cat="LAND_ACQUISITION_CENTRAL"]', en: 'Central LA & Gazette (3)', hi: 'केंद्रीय भू-अर्जन एवं राजपत्र (3)' },
      { sel: '.portal-cat-btn[data-cat="REVENUE_RECORDS_STATE"]', en: 'State RoR Records (6)', hi: 'राज्य राजस्व एवं खतौनी (6)' },
      { sel: '.portal-cat-btn[data-cat="JUDICIAL_LITIGATION"]', en: 'Judiciary & Courts (1)', hi: 'न्यायपालिका एवं न्यायालय (1)' },
      { sel: '.portal-cat-btn[data-cat="GIS_SPATIAL_SATELLITE"]', en: 'GIS & Space (2)', hi: 'GIS एवं उपग्रह (2)' },
      { sel: '.portal-cat-btn[data-cat="FINANCIAL_TREASURY"]', en: 'Finance & Treasury (1)', hi: 'वित्त एवं कोषागार (1)' },

      // Dossier Cards Titles & Subtitles
      { sel: '.gov-card:nth-of-type(1) .gov-card-title', isHtml: true, en: '<span>🌿</span> MoEFCC PARIVESH Clearance', hi: '<span>🌿</span> MoEFCC परिवेश (PARIVESH) अनापत्ति' },
      { sel: '.gov-card:nth-of-type(1) .gov-card-subtitle', en: 'Forest & Environmental Clearance Portal (parivesh.nic.in)', hi: 'वन एवं पर्यावरण अनापत्ति पोर्टल (parivesh.nic.in)' },
      { sel: '.gov-card:nth-of-type(2) .gov-card-title', isHtml: true, en: '<span>📜</span> MoRTH Bhoomi Rashi Gazette', hi: '<span>📜</span> MoRTH भूमि राशि राजपत्र' },
      { sel: '.gov-card:nth-of-type(2) .gov-card-subtitle', en: 'Land Acquisition Notification Portal (bhoomirashi.gov.in)', hi: 'भू-अर्जन अधिसूचना पोर्टल (bhoomirashi.gov.in)' },
      { sel: '.gov-card:nth-of-type(3) .gov-card-title', isHtml: true, en: '<span>📑</span> State Revenue RoR & JMS Memo', hi: '<span>📑</span> राज्य राजस्व खतौनी (RoR) एवं संयुक्त माप सर्वेक्षण (JMS)' },
      { sel: '.gov-card:nth-of-type(3) .gov-card-subtitle', en: 'Land Records Department (Bhoomi / Bhulekh)', hi: 'भू-अभिलेख विभाग (भूमि / भूलेख)' },

      // Dossier Action Buttons & Vault Links
      { sel: '#btn-proof-fc span', en: '📜 View Official Document Proof & Geotag', hi: '📜 आधिकारिक दस्तावेज़ प्रमाण एवं जियोटैग देखें' },
      { sel: '#btn-proof-gz span', en: '📜 View Gazette Schedule & Geotag', hi: '📜 राजपत्र अनुसूची एवं जियोटैग देखें' },
      { sel: '#btn-proof-ror span', en: '📜 View Certified RoR & Field Memo', hi: '📜 प्रमाणित खतौनी एवं फील्ड मेमो देखें' },
      { sel: '.drive-vault-link-btn span', en: '📁 Open in Vault', hi: '📁 वॉल्ट में खोलें' },

      // Guidance Section
      { sel: '.guidance-main-title', isHtml: true, en: '<span>📖</span> <span>मार्गदर्शिका एवं वैधानिक शब्दावली | Statutory Terminology & Mathematical Engine Guide</span>', hi: '<span>📖</span> <span>वैधानिक शब्दावली एवं गणितीय इंजन मार्गदर्शिका | Statutory Terminology Guide</span>' },
      { sel: '.guidance-main-subtitle', en: 'Official statutory explanation of how DHARTI unifies multi-ministry land acquisition laws, prevents corrupt compensation claims, and eliminates highway construction bottlenecks.', hi: 'DHARTI किस प्रकार बहु-मंत्रालयी भू-अर्जन कानूनों को एकीकृत करता है, भ्रष्ट मुआवजा दावों को रोकता है और निर्माण रुकावटों का निवारण करता है, इसका आधिकारिक स्पष्टीकरण।' },
      { sel: '.guidance-card:nth-child(1) .guidance-card-title', en: '1. Project Continuity Index (PCI) / सतत फ्रंटेज', hi: '1. सतत फ्रंटेज सूचकांक (PCI) / Project Continuity Index' },
      { sel: '.guidance-card:nth-child(1) .guidance-card-body', en: 'Measures continuous usable highway frontage. Having 80% parcels acquired does not allow road laying if plots are separated by court stays. A minimum 5.0 km uninterrupted run is required for heavy equipment deployment.', hi: 'सतत उपयोग योग्य राजमार्ग अग्रभाग मापता है। 80% पार्सल अधिग्रहित होने पर भी यदि बीच में अदालती रोक है तो सड़क निर्माण संभव नहीं है। भारी मशीनरी की तैनाती हेतु न्यूनतम 5.0 किमी निर्बाध खंड आवश्यक है।' },
      { sel: '.guidance-card:nth-child(2) .guidance-card-title', en: '2. Section 3A vs 3D (Bhoomi Rashi) / धारा 3A एवं 3D', hi: '2. धारा 3A बनाम 3D (भूमि राशि) / Section 3A vs 3D' },
      { sel: '.guidance-card:nth-child(2) .guidance-card-body', isHtml: true, en: '<strong>Section 3A:</strong> Notification of intention to acquire land for public purpose.<br><strong>Section 3D:</strong> Final statutory declaration. Upon 3D publication, land vests absolutely in the Central Government free from all encumbrances.', hi: '<strong>धारा 3A:</strong> सार्वजनिक उद्देश्य हेतु भूमि अर्जन के आशय की अधिसूचना।<br><strong>धारा 3D:</strong> अंतिम सांविधिक घोषणा। 3D के प्रकाशन पर भूमि सभी बंधनों से मुक्त होकर पूर्णतः केंद्र सरकार में निहित हो जाती है।' },
      { sel: '.guidance-card:nth-child(3) .guidance-card-title', en: '3. Cryptographic SHA-256 Provenance / साक्ष्य प्रमाण', hi: '3. क्रिप्टोग्राफ़िक SHA-256 साक्ष्य प्रमाण / Cryptographic Provenance' },
      { sel: '.guidance-card:nth-child(3) .guidance-card-body', en: 'Every PDF gazette and environmental order is hashed using RFC 6234 SHA-256 at the exact microsecond of fetch. Hashes are recorded in Neon DB; files are locked in Google Drive. Neither can be forged or retroactively altered.', hi: 'प्रत्येक पीडीएफ राजपत्र और पर्यावरण आदेश को अंतर्ग्रहण के सटीक माइक्रोसेकंड पर RFC 6234 SHA-256 से हैश किया जाता है। हैश नियॉन डीबी में दर्ज होते हैं और फाइलें गूगल ड्राइव में सुरक्षित होती हैं। किसी भी रिकॉर्ड से छेड़छाड़ असंभव है।' },
      { sel: '.guidance-card:nth-child(4) .guidance-card-title', en: '4. 7-Rule Evidence Gate / 7-नियम साक्ष्य गेट', hi: '4. 7-नियम साक्ष्य गेट (सर्किट ब्रेकर) / 7-Rule Evidence Gate' },
      { sel: '.guidance-card:nth-child(4) .guidance-card-body', isHtml: true, en: 'An automatic circuit breaker. If an incoming scraper payload has a broken checksum, conflicting survey numbers, or an impossible area jump (&gt;300%), it is quarantined into Neon DB <code>exceptions</code> for Human-in-the-Loop review.', hi: 'एक स्वचालित सर्किट ब्रेकर। यदि किसी आने वाले डेटा में गलत चेकसम, परस्पर विरोधी सर्वे संख्याएं, या असम्भव क्षेत्रफल उछाल (&gt;300%) हो, तो उसे मानवीय समीक्षा हेतु नियॉन डीबी <code>exceptions</code> तालिका में संगरोधित (quarantine) कर दिया जाता है।' },

      // Header tools trigger
      { sel: '#btn-hdr-tools span:nth-child(2)', en: 'Tools', hi: 'उपकरण' },
      { sel: '.hdr-tools-menu-title span:last-child', en: 'STATUTORY TOOLS & CITIZEN PORTALS', hi: 'सांविधिक उपकरण एवं नागरिक पोर्टल' },
      { sel: '.hdr-tools-badge-count', en: '3 Modules', hi: '3 मॉड्यूल' },

      // Status pills
      { sel: '.status-drive span:last-child', en: 'Google Drive: dharti/', hi: 'गूगल ड्राइव: dharti/' },
      { sel: '.status-engine span:last-child', en: 'C++17 Engine', hi: 'C++17 निष्पादन इंजन' },

      // Executive Perspectives / Navigation Modes
      { sel: '.nav-mode-text', en: 'Executive Perspective:', hi: 'कार्यकारी परिप्रेक्ष्य:' },
      { sel: '[data-i18n="mode_corridor"]', en: 'National Corridor Lifecycle', hi: 'राष्ट्रीय गलियारा जीवनचक्र' },
      { sel: '[data-i18n="mode_exec"]', en: 'Apex Ministry (MoRTH)', hi: 'शीर्ष मंत्रालय (MoRTH)' },
      { sel: '[data-i18n="mode_legal"]', en: 'CALA Statutory & Land Acquisition', hi: 'सक्षम प्राधिकारी (CALA)' },
      { sel: '[data-i18n="mode_all"]', en: 'Unified Control Plane (All 9 Modules)', hi: 'एकीकृत नियंत्रण कक्ष' },
      { sel: '#btn-tour-prev', en: '◀ Previous', hi: '◀ पिछला' },
      { sel: '#btn-tour-next', en: 'Next Stage ▶', hi: 'अगला चरण ▶' },
      { sel: '#btn-tour-run', en: '📍 View Stage', hi: '📍 चरण देखें' }
    ];

    MAP_EN_TO_HI.forEach(item => {
      const els = document.querySelectorAll(item.sel);
      els.forEach(el => {
        if (!el.hasAttribute('data-en-text')) {
          el.setAttribute('data-en-text', item.isHtml ? el.innerHTML.trim() : el.textContent.trim());
        }
        if (item.isHtml) {
          el.innerHTML = isHi ? item.hi : (el.getAttribute('data-en-text') || item.en);
        } else {
          el.textContent = isHi ? item.hi : (el.getAttribute('data-en-text') || item.en);
        }
      });
    });

    // Translate all Dossier Field Labels universally
    const DOSSIER_LABELS = {
      "Ministry Proposal No:": "मंत्रालय प्रस्ताव संख्या:",
      "Forest Diversion Area:": "वन डायवर्जन क्षेत्रफल:",
      "GPS Geotag Fix:": "GPS जियोटैग निर्देशांक:",
      "DGPS Accuracy:": "DGPS सटीकता:",
      "Cryptographic SHA-256:": "क्रिप्टोग्राफ़िक SHA-256:",
      "Google Drive Object ID:": "गूगल ड्राइव ऑब्जेक्ट ID:",
      "Gazette S.O. Number:": "राजपत्र S.O. संख्या:",
      "Statutory Milestone:": "सांविधिक चरण:",
      "Corridor Chainage:": "गलियारा चेनेज:",
      "Field Surveyor:": "क्षेत्रीय सर्वेक्षक अधिकारी:",
      "Target Survey / Khasra:": "लक्षित खसरा / सर्वे संख्या:",
      "Tenure & Registered Patta:": "स्वामित्व एवं पंजीकृत पट्टा:",
      "JMS Survey Polygon:": "JMS सर्वेक्षण बहुभुज:",
      "PFMS Compensation Mandate:": "PFMS मुआवजा आदेश (DBT):",
      "Judicial Exception Docket:": "न्यायिक अपवाद वाद संख्या:",
      "Acquisition Stage:": "अधिग्रहण चरण:",
      "CALA Jurisdiction:": "CALA अधिकार क्षेत्र:",
      "Notification Date:": "अधिसूचना तिथि:",
      "Village / Tehsil:": "ग्राम / तहसील:",
      "Survey / Khasra No:": "सर्वे / खसरा संख्या:",
      "Title Holder / Farmer:": "खातेदार / कृषक:",
      "Dispute Status:": "विवाद स्थिति:",
      "High Court Case Number:": "उच्च न्यायालय वाद संख्या:",
      "Bench / Jurisdiction:": "खंडपीठ / अधिकार क्षेत्र:",
      "Petitioner vs Respondent:": "याचिकाकर्ता बनाम प्रतिवादी:",
      "Interim Order:": "अंतरिम आदेश:",
      "PFMS Sanction Order:": "PFMS स्वीकृति आदेश:",
      "Total Award Amount:": "कुल अधिनिर्णय राशि:",
      "Escrow Deposit Status:": "एस्क्रो जमा स्थिति:",
      "Beneficiary Account:": "लाभार्थी बैंक खाता:",
      "DGPS Resurvey Status:": "DGPS पुनर्सर्वेक्षण स्थिति:",
      "Coordinate Datum:": "निर्देशांक डेटम:",
      "Boundary Alignment:": "सीमा संरेखण:",
      "Satellite Verification:": "उपग्रह सत्यापन:"
    };

    document.querySelectorAll(".dossier-field-label").forEach(lbl => {
      if (!lbl.hasAttribute("data-en-text")) {
        lbl.setAttribute("data-en-text", lbl.textContent.trim());
      }
      const orig = lbl.getAttribute("data-en-text");
      lbl.textContent = isHi ? (DOSSIER_LABELS[orig] || orig) : orig;
    });
  }

  bindFontSizeControls() {
    const btnDec = document.getElementById("btn-font-dec");
    const btnReset = document.getElementById("btn-font-reset");
    const btnInc = document.getElementById("btn-font-inc");

    if (btnDec) {
      btnDec.addEventListener("click", () => this.adjustFontScale(-0.1));
    }
    if (btnReset) {
      btnReset.addEventListener("click", () => this.applyFontScale(1.0));
    }
    if (btnInc) {
      btnInc.addEventListener("click", () => this.adjustFontScale(0.1));
    }
  }

  adjustFontScale(delta) {
    let newScale = Math.round((this.fontScale + delta) * 100) / 100;
    if (newScale < 0.8) newScale = 0.8;
    if (newScale > 1.3) newScale = 1.3;
    this.applyFontScale(newScale);
  }

  applyFontScale(scale) {
    this.fontScale = scale;
    localStorage.setItem("dharti_font_scale", scale);

    // Set CSS custom properties on document root
    const root = document.documentElement;
    root.style.setProperty("--page-font-scale", scale);
    root.style.setProperty("--page-zoom", scale);
    root.style.setProperty("--base-font-size", `${15 * scale}px`);
    root.style.fontSize = `${15 * scale}px`;

    // Highlight active accessibility button
    const btnDec = document.getElementById("btn-font-dec");
    const btnReset = document.getElementById("btn-font-reset");
    const btnInc = document.getElementById("btn-font-inc");

    if (btnDec) btnDec.classList.toggle("active-acc-btn", scale < 0.95);
    if (btnReset) btnReset.classList.toggle("active-acc-btn", Math.abs(scale - 1.0) < 0.05);
    if (btnInc) btnInc.classList.toggle("active-acc-btn", scale > 1.05);

    // Invalidate map size so Leaflet map canvas smoothly recalculates
    if (window.app && window.app.mapView && window.app.mapView.map) {
      setTimeout(() => window.app.mapView.map.invalidateSize(), 200);
    }
  }
}

window.I18nManager = I18nManager;
window.i18nManager = new I18nManager();
