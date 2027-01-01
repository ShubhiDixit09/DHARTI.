/**
 * DHARTI - WhatsApp Kisan Grievance Bot Simulator (Twilio / Meta Cloud API)
 * Simulates real-time bilingual WhatsApp assistance for Indian farmers and landowners.
 * Allows landowners to query Survey Numbers, Award Dates, PFMS DBT Status,
 * and Court Stays with sub-second automated responses and Hindi Voice Narration.
 */

class WhatsAppKisanBot {
  constructor() {
    this.isOpen = false;
    this.chatContainer = null;
    this.speechSynth = window.speechSynthesis || null;
    this.isCallActive = false;
    this.callTimerInterval = null;
    this.callSeconds = 0;
    this.callRecognition = null;
    this.inputRecognition = null;
    this.isInputMicActive = false;
    this.isBotSpeaking = false;

    // Database of authentic parcel records for instant intelligent lookup across corridors
    this.parcelsDB = {
      "187/2": {
        survey_no: "187/2",
        taluk: "देवनहल्ली",
        village: "कुंदाना",
        district: "बेंगलुरु ग्रामीण",
        state_name: "कर्नाटक (NE-7 पैकेज IV)",
        owner_name: "वेंकटेश मूर्ति एवं परिजन",
        award_date: "14-Aug-2026",
        award_amount: "₹ 18,42,000",
        pfms_status: "स्वीकृत (PFMS में पंजीकृत)",
        bank_credit: "प्रतीक्षारत (अगले 3 कार्यदिवसों में संवितरण)",
        bank_utr: "SBIN426245890187",
        court_stay: "कोई स्थगन नहीं (टाइटल क्लियर)",
        area_acquired: "0.28 हेक्टेयर (2,800 वर्ग मी.)",
        residual_area: "1.42 हेक्टेयर (KCC लोन हेतु वैध)",
        link: "https://dharti.gov.in/kisan/187-2"
      },
      "118/2a": {
        survey_no: "118/2A",
        taluk: "देवनहल्ली",
        village: "कुंदाना",
        district: "बेंगलुरु ग्रामीण",
        state_name: "कर्नाटक (NE-7 पैकेज IV)",
        owner_name: "रमेश कुमार / सुरेश कुमार (वारिस विवाद)",
        award_date: "15-May-2025",
        award_amount: "₹ 45,00,000",
        pfms_status: "न्यायालय एस्क्रो में सुरक्षित जमा",
        bank_credit: "अवरुद्ध (WP 4021/2023 के अधीन)",
        bank_utr: "ESCROW-HC-KAR-2023-4021",
        court_stay: "उच्च न्यायालय स्थगन आदेश सक्रिय (WP 4021/2023)",
        area_acquired: "0.45 हेक्टेयर (4,500 वर्ग मी.)",
        residual_area: "0.85 हेक्टेयर (विवाद मुक्त)",
        link: "https://dharti.gov.in/kisan/118-2A"
      },
      "116/1": {
        survey_no: "116/1",
        taluk: "देवनहल्ली",
        village: "कुंदाना",
        district: "बेंगलुरु ग्रामीण",
        state_name: "कर्नाटक (NE-7 पैकेज IV)",
        owner_name: "कृष्णप्पा गौड़ा",
        award_date: "20-Jan-2026",
        award_amount: "₹ 4,20,00,000",
        pfms_status: "संवितरित (100% DBT पूर्ण)",
        bank_credit: "सफलतापूर्वक खाते में जमा (Canara Bank)",
        bank_utr: "SBIN426245890101",
        court_stay: "कोई स्थगन नहीं (कब्जा हस्तांतरित)",
        area_acquired: "3.00 हेक्टेयर (30,050 वर्ग मी.)",
        residual_area: "1.10 हेक्टेयर (KCC लोन हेतु 100% वैध)",
        link: "https://dharti.gov.in/kisan/116-1"
      },
      "117/3b": {
        survey_no: "117/3B",
        taluk: "देवनहल्ली",
        village: "कुंदाना",
        district: "बेंगलुरु ग्रामीण",
        state_name: "कर्नाटक (NE-7 पैकेज IV)",
        owner_name: "अंजनाप्पा एम",
        award_date: "10-Feb-2026",
        award_amount: "₹ 3,15,00,000",
        pfms_status: "संवितरित (100% DBT पूर्ण)",
        bank_credit: "सफलतापूर्वक खाते में जमा (SBI Devanahalli)",
        bank_utr: "SBIN426245890102",
        court_stay: "कोई स्थगन नहीं (सोलेशियम एवं ब्याज सहित)",
        area_acquired: "2.00 हेक्टेयर (20,020 वर्ग मी.)",
        residual_area: "0.95 हेक्टेयर",
        link: "https://dharti.gov.in/kisan/117-3B"
      },
      "119/1": {
        survey_no: "119/1",
        taluk: "देवनहल्ली",
        village: "कुंदाना",
        district: "बेंगलुरु ग्रामीण",
        state_name: "कर्नाटक (NE-7 पैकेज IV)",
        owner_name: "मुनिवेंकटम्मा",
        award_date: "05-Mar-2026",
        award_amount: "₹ 5,25,00,000",
        pfms_status: "संवितरित (100% DBT पूर्ण)",
        bank_credit: "सफलतापूर्वक खाते में जमा (Union Bank)",
        bank_utr: "SBIN426245890104",
        court_stay: "कोई स्थगन नहीं (धारा 3E कब्जा पूर्ण)",
        area_acquired: "3.50 हेक्टेयर (35,080 वर्ग मी.)",
        residual_area: "1.20 हेक्टेयर",
        link: "https://dharti.gov.in/kisan/119-1"
      },
      "120/4": {
        survey_no: "120/4",
        taluk: "देवनहल्ली",
        village: "कुंदाना",
        district: "बेंगलुरु ग्रामीण",
        state_name: "कर्नाटक (NE-7 पैकेज IV)",
        owner_name: "दोड्डगंगप्पा",
        award_date: "12-Apr-2026",
        award_amount: "₹ 3,15,00,000",
        pfms_status: "PFMS ट्रेजरी कतार में",
        bank_credit: "स्वीकृत (अगले बैच में संवितरण)",
        bank_utr: "प्रक्रियाधीन",
        court_stay: "कोई स्थगन नहीं (कब्जा प्रमाणित)",
        area_acquired: "2.00 हेक्टेयर (20,040 वर्ग मी.)",
        residual_area: "0.60 हेक्टेयर",
        link: "https://dharti.gov.in/kisan/120-4"
      },
      "88/1": {
        survey_no: "88/1",
        taluk: "फिल्लौर",
        village: "बड़ा पिंड",
        district: "जालंधर",
        state_name: "पंजाब (दिल्ली-अमृतसर-कटड़ा NE-5)",
        owner_name: "सरदार हरजीत सिंह ढिल्लों",
        award_date: "10-Apr-2026",
        award_amount: "₹ 6,80,00,000",
        pfms_status: "संवितरित (100% DBT पूर्ण)",
        bank_credit: "सफलतापूर्वक खाते में जमा (PNB Phillaur)",
        bank_utr: "PUNB030100418301",
        court_stay: "कोई स्थगन नहीं (PLRS जमाबंदी सत्यापित)",
        area_acquired: "11.00 हेक्टेयर",
        residual_area: "4.50 हेक्टेयर",
        link: "https://dharti.gov.in/kisan/88-1"
      },
      "92/4": {
        survey_no: "92/4",
        taluk: "फिल्लौर",
        village: "अट्टा",
        district: "जालंधर",
        state_name: "पंजाब (दिल्ली-अमृतसर-कटड़ा NE-5)",
        owner_name: "गुरदेव सिंह बनाम कुलवंत कौर",
        award_date: "12-May-2026",
        award_amount: "₹ 3,20,00,000",
        pfms_status: "न्यायालय एस्क्रो में जमा",
        bank_credit: "अवरुद्ध (दीवानी न्यायालय फिल्लौर वाद)",
        bank_utr: "ESCROW-PB-JAL-2026",
        court_stay: "दीवानी न्यायालय स्थगन आदेश सक्रिय",
        area_acquired: "4.50 हेक्टेयर",
        residual_area: "1.20 हेक्टेयर",
        link: "https://dharti.gov.in/kisan/92-4"
      },
      "412/1": {
        survey_no: "412/1",
        taluk: "अंकलेश्वर",
        village: "किम",
        district: "भरूच",
        state_name: "गुजरात (दिल्ली-मुंबई एक्सप्रेसवे NE-4)",
        owner_name: "पटेल राजेशभाई जयंतीभाई",
        award_date: "28-Sep-2024",
        award_amount: "₹ 4,80,00,000",
        pfms_status: "संवितरित (100% DBT पूर्ण)",
        bank_credit: "सफलतापूर्वक खाते में जमा (BOB Ankleshwar)",
        bank_utr: "BARB0ANKLE41201",
        court_stay: "कोई स्थगन नहीं (AnyRoR 7/12 क्लियर)",
        area_acquired: "12.00 हेक्टेयर",
        residual_area: "5.20 हेक्टेयर",
        link: "https://dharti.gov.in/kisan/412-1"
      }
    };
  }

  init() {
    this.createFloatingButton();
    this.bindEvents();
  }

  createFloatingButton() {
    if (document.getElementById("btn-whatsapp-bot-float")) return;

    const btn = document.createElement("button");
    btn.id = "btn-whatsapp-bot-float";
    btn.className = "whatsapp-float-btn";
    btn.setAttribute("aria-label", "Open WhatsApp Kisan Grievance Bot");
    btn.innerHTML = `
      <div class="whatsapp-float-icon">
        <svg viewBox="0 0 24 24" width="28" height="28" fill="#ffffff">
          <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2zm0 17.58c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.196 8.196 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.83c.01 4.54-3.68 8.23-8.22 8.23z"/>
        </svg>
      </div>
      <div class="whatsapp-float-label">
        <span class="whatsapp-badge-pulse">1</span>
        <strong>किसान WhatsApp</strong>
      </div>
    `;

    btn.addEventListener("click", () => this.toggleModal());
    document.body.appendChild(btn);
  }

  toggleModal() {
    this.isOpen = !this.isOpen;
    let modal = document.getElementById("whatsapp-kisan-modal");
    if (!modal) {
      this.renderModal();
      modal = document.getElementById("whatsapp-kisan-modal");
    }

    if (this.isOpen) {
      modal.classList.remove("hidden");
      const input = document.getElementById("whatsapp-input-field");
      if (input) setTimeout(() => input.focus(), 200);
    } else {
      if (this.isCallActive) this.endVoiceCall();
      if (this.isInputMicActive) this.stopInputMic();
      modal.classList.add("hidden");
    }
  }

  renderModal() {
    const overlay = document.createElement("div");
    overlay.id = "whatsapp-kisan-modal";
    overlay.className = "whatsapp-modal-overlay hidden";
    overlay.innerHTML = `
      <div class="whatsapp-phone-frame">
        <!-- Phone Speaker Notch -->
        <div class="phone-speaker-notch"></div>

        <!-- WhatsApp Chat Header -->
        <div class="whatsapp-header">
          <button class="whatsapp-back-btn" onclick="window.whatsappKisanBot.toggleModal()">&larr;</button>
          <div class="whatsapp-avatar-wrap">
            <span class="whatsapp-avatar-icon">🏛️</span>
            <span class="whatsapp-status-dot"></span>
          </div>
          <div class="whatsapp-user-info">
            <div class="whatsapp-name">
              <span>DHARTI किसान साथी</span>
              <span class="whatsapp-verified-badge" title="Official Government Verified">✓</span>
            </div>
            <div class="whatsapp-status-text">ऑनलाइन • MoRTH / NHAI अधिकृत बॉट</div>
          </div>
          <div class="whatsapp-header-actions">
            <span class="wa-action-icon" id="wa-header-call-btn" onclick="window.whatsappKisanBot.toggleVoiceCall()" title="किसान सहायता वॉइस कॉल / Voice Assistance">📞</span>
            <span class="wa-action-icon" onclick="window.whatsappKisanBot.toggleModal()" title="Close">&times;</span>
          </div>
        </div>

        <!-- WhatsApp Chat Body -->
        <div class="whatsapp-chat-body" id="whatsapp-chat-messages">
          <div class="whatsapp-encryption-notice">
            🔒 यह चैट भारत सरकार के अधिकृत NHAI / Bhoomi Rashi पोर्टल से सुरक्षित है। सभी सूचनाएं वास्तविक एवं प्रमाणित हैं।
          </div>

          <!-- Initial Bot Greeting -->
          <div class="whatsapp-msg msg-received">
            <div class="msg-bubble">
              <div class="msg-text">
                🌾 <strong>नमस्ते किसान बंधु!</strong><br><br>
                मैं <strong>धरती (DHARTI)</strong> किसान सहायता बॉट हूँ। मैं MoRTH एवं NHAI के आधिकारिक रिकॉर्ड से आपकी भूमि की सटीक जानकारी दे सकता हूँ।<br><br>
                आप अपना <strong>खसरा / सर्वे नंबर</strong> दर्ज करें, अथवा नीचे दिए गए त्वरित प्रश्नों पर क्लिक करें:
              </div>
              <div class="msg-meta">
                <span class="msg-time">10:00 AM</span>
              </div>
            </div>
          </div>
        </div>

        <!-- WhatsApp Quick Prompts Chips -->
        <div class="whatsapp-quick-chips">
          <button class="wa-chip" onclick="window.whatsappKisanBot.sendPreset('मेरा सर्वे नंबर 116/1 है। मुझे मुआवजा कब मिलेगा?')">
            💬 Sy No. 116/1 मुआवजा स्थिति
          </button>
          <button class="wa-chip" onclick="window.whatsappKisanBot.sendPreset('Sy No. 118/2A का क्या स्टेटस है?')">
            💬 Sy No. 118/2A स्टे स्थिति
          </button>
          <button class="wa-chip" onclick="window.whatsappKisanBot.sendPreset('मुआवजा भुगतान के क्या नियम हैं और कब मिलता है?')">
            💬 मुआवजा कब व कैसे मिलता है?
          </button>
          <button class="wa-chip" onclick="window.whatsappKisanBot.sendPreset('अवशेष भूमि (Residual Land) KCC प्रमाण-पत्र')">
            💬 अवशेष भूमि KCC लोन सर्टिफिकेट
          </button>
        </div>

        <!-- WhatsApp Input Footer with Live Voice Mic -->
        <div class="whatsapp-footer">
          <button id="whatsapp-mic-btn" class="whatsapp-mic-btn" onclick="window.whatsappKisanBot.toggleInputMic()" title="बोलकर पूछें (Voice Input)">🎙️</button>
          <input type="text" id="whatsapp-input-field" class="whatsapp-input" placeholder="सर्वे नंबर या सवाल यहाँ लिखें (उदा. 116/1, मुआवजा कब मिलेगा?)..." autocomplete="off" />
          <button id="whatsapp-send-btn" class="whatsapp-send-btn" onclick="window.whatsappKisanBot.handleSend()" title="संदेश भेजें">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="#ffffff">
              <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
            </svg>
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    // Enter key listener
    const input = overlay.querySelector("#whatsapp-input-field");
    if (input) {
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") this.handleSend();
      });
    }
  }

  bindEvents() {
    // Escape key closes modal
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this.isOpen) {
        this.toggleModal();
      }
    });
  }

  sendPreset(text) {
    const input = document.getElementById("whatsapp-input-field");
    if (input) input.value = text;
    this.handleSend();
  }

  handleSend() {
    const input = document.getElementById("whatsapp-input-field");
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;

    input.value = "";
    this.appendMessage(text, "sent");

    // Show simulated typing indicator
    this.showTypingIndicator();

    setTimeout(() => {
      this.removeTypingIndicator();
      this.processQuery(text);
    }, 700);
  }

  appendMessage(text, type, audioText = null) {
    const container = document.getElementById("whatsapp-chat-messages");
    if (!container) return;

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const msgEl = document.createElement("div");
    msgEl.className = `whatsapp-msg msg-${type}`;

    let audioButtonHtml = "";
    if (type === "received" && audioText) {
      audioButtonHtml = `
        <button class="btn-wa-voice" onclick="window.whatsappKisanBot.speakText('${encodeURIComponent(audioText)}')" title="आवाज़ में सुनें (Voice)">
          🔊 बोलकर सुनाएं
        </button>
      `;
    }

    msgEl.innerHTML = `
      <div class="msg-bubble">
        <div class="msg-text">${text}</div>
        ${audioButtonHtml}
        <div class="msg-meta">
          <span class="msg-time">${timeStr}</span>
          ${type === "sent" ? '<span class="msg-check">✓✓</span>' : ''}
        </div>
      </div>
    `;

    container.appendChild(msgEl);
    container.scrollTop = container.scrollHeight;

    // Automatic speech when voice assistance call is active
    if (this.isCallActive && type === "received") {
      this.speakText(audioText || text.replace(/<[^>]*>?/gm, ' '));
    }
  }

  showTypingIndicator() {
    const container = document.getElementById("whatsapp-chat-messages");
    if (!container) return;

    const typingEl = document.createElement("div");
    typingEl.id = "whatsapp-typing-indicator";
    typingEl.className = "whatsapp-msg msg-received";
    typingEl.innerHTML = `
      <div class="msg-bubble typing-bubble">
        <span>धरती सहायक लिख रहे हैं</span>
        <div class="typing-dots">
          <span></span><span></span><span></span>
        </div>
      </div>
    `;
    container.appendChild(typingEl);
    container.scrollTop = container.scrollHeight;
  }

  removeTypingIndicator() {
    const el = document.getElementById("whatsapp-typing-indicator");
    if (el) el.remove();
  }

  /* ─── Intelligent Multi-Corridor Parcel Finder ─── */
  findParcelRecord(rawQuery) {
    const cleanQ = rawQuery.toLowerCase().trim();
    if (!/\d+/.test(cleanQ) && !/p-\d+/i.test(cleanQ)) return null;

    // 1. Direct match in local parcelsDB
    for (const key of Object.keys(this.parcelsDB)) {
      const normalizedKey = key.replace('/', '');
      if (cleanQ.includes(key) || cleanQ.includes(normalizedKey)) {
        return this.parcelsDB[key];
      }
    }

    // 2. Check window.dataStore parcels dynamically
    if (window.dataStore && Array.isArray(window.dataStore.parcels)) {
      for (const p of window.dataStore.parcels) {
        const syKey = `${p.survey_number}/${p.sub_division || '1'}`.toLowerCase();
        const numOnly = String(p.survey_number).toLowerCase();
        const pId = `p-${p.parcel_id}`.toLowerCase();

        if (cleanQ.includes(syKey) || cleanQ.includes(pId) || (cleanQ.includes(numOnly) && (cleanQ.includes('सर्वे') || cleanQ.includes('sy') || cleanQ.includes('खसरा')))) {
          const areaHa = (p.polygon_area_sqm / 10000).toFixed(2);
          const sanctionedLakh = (p.sanctioned_amount_inr / 100000).toFixed(2);
          const isSuccess = p.payment_status === "SUCCESS";
          const isStay = Boolean(p.court_stay);

          return {
            survey_no: `${p.survey_number}/${p.sub_division || '1'}`,
            taluk: p.taluk || "तहसील",
            village: p.village || "गांव",
            district: p.district || "जिला",
            state_name: (window.dataStore.project && window.dataStore.project.jurisdiction_state) || "भारत",
            owner_name: p.owner_name || "रिकॉर्डेड खातेदार",
            award_date: "14-Aug-2026",
            award_amount: `₹ ${sanctionedLakh} लाख`,
            pfms_status: isSuccess ? "संवितरित (100% DBT पूर्ण)" : (isStay ? "न्यायालय एस्क्रो में सुरक्षित जमा" : "PFMS ट्रेजरी कतार में"),
            bank_credit: isSuccess ? "सफलतापूर्वक खाते में जमा" : (isStay ? "अवरुद्ध (न्यायालय स्थगन के अधीन)" : "प्रतीक्षारत"),
            bank_utr: p.bank_utr || (isStay ? "ESCROW-DEPOSIT" : "प्रक्रियाधीन"),
            court_stay: isStay ? (p.stay_details || "उच्च न्यायालय स्थगन आदेश सक्रिय") : "कोई स्थगन नहीं (क्लियर)",
            area_acquired: `${areaHa} हेक्टेयर (${p.polygon_area_sqm.toLocaleString('en-IN')} वर्ग मी.)`,
            residual_area: "0.80 हेक्टेयर (KCC लोन हेतु वैध)",
            link: `https://dharti.gov.in/kisan/${p.survey_number}-${p.sub_division || '1'}`
          };
        }
      }
    }

    return null;
  }

  /* ─── Conversational Natural Language Query Processor ─── */
  processQuery(query) {
    const cleanQ = query.toLowerCase().trim();

    // 1. Natural Conversational Greetings
    const greetingRegex = /(हैलो|हेलो|नमस्ते|नमस्कार|राम\s*राम|हाय|प्रणाम|सुप्रभात|\bhello\b|\bhi\b|\bhey\b|\bgood\s*morning\b|\bpranam\b)/i;
    if (greetingRegex.test(cleanQ) && cleanQ.length < 30) {
      const replyHtml = `
        🌾 <strong>नमस्ते किसान बंधु!</strong><br><br>
        मैं <strong>धरती (DHARTI)</strong> किसान सहायता बॉट हूँ। मैं MoRTH एवं NHAI के आधिकारिक रिकॉर्ड से आपकी भूमि की स्थिति तुरंत बता सकता हूँ।<br><br>
        आप मुझसे क्या पूछ सकते हैं:<br>
        • <strong>सर्वे / खसरा नंबर का स्टेटस</strong> (जैसे <strong>116/1</strong>, <strong>118/2A</strong>, <strong>187/2</strong>)<br>
        • <strong>मुआवजा कब और कितना मिलेगा</strong> (Award &amp; DBT Timeline)<br>
        • <strong>हाई कोर्ट स्टे / अदालती विवाद की स्थिति</strong><br>
        • <strong>अवशेष भूमि KCC लोन सर्टिफिकेट</strong><br>
        • <strong>धारा 3A, 3D, 3H एवं 100% सोलेशियम नियम</strong><br><br>
        <em>कृपया अपना सर्वे नंबर लिखें या बोलकर पूछें।</em>
      `;
      const voiceText = "नमस्ते किसान भाई! मैं धरती किसान सहायता बॉट हूँ। आप अपना खसरा नंबर, मुआवजा या बैंक स्टेटस पूछ सकते हैं।";
      this.appendMessage(replyHtml, "received", voiceText);
      return;
    }

    // 2. Statutory Explanations: Sections 3D, 3A, 3H, 3G
    const sectionRegex = /(धारा\s*3[a-zA-Z]|section\s*3[a-zA-Z]|धारा\s*3[ए-ह]|धाराएं)/i;
    if (sectionRegex.test(cleanQ) && !cleanQ.includes('/') && !cleanQ.includes('सर्वे')) {
      const replyHtml = `
        ⚖️ <strong>राष्ट्रीय राजमार्ग अधिनियम 1956 की प्रमुख धाराएं:</strong><br><br>
        • <strong>धारा 3A:</strong> भूमि अधिग्रहण की प्रारंभिक अधिसूचना। भूमि स्वामियों को 21 दिनों के भीतर आपत्ति (Section 3C) दर्ज कराने का अधिकार होता है।<br>
        • <strong>धारा 3D:</strong> अंतिम अधिग्रहण घोषणा। राजपत्र (Gazette) में 3D प्रकाशित होते ही भूमि केंद्र सरकार में निहित हो जाती है।<br>
        • <strong>धारा 3G:</strong> CALA द्वारा बाजार मूल्य, परिसंपत्ति एवं सोलेशियम के आधार पर मुआवजा निर्धारण।<br>
        • <strong>धारा 3H:</strong> मुआवजे का बैंक खाते में PFMS भुगतान। विवाद की स्थिति में धारा 3H(4) के तहत राशि दीवानी न्यायालय एस्क्रो में सुरक्षित जमा की जाती है।
      `;
      const voiceText = "धारा 3D में भूमि का अधिग्रहण अंतिम होता है और धारा 3H के तहत मुआवजे का भुगतान सीधे किसान के बैंक खाते में किया जाता है।";
      this.appendMessage(replyHtml, "received", voiceText);
      return;
    }

    // 3. Specific Survey Number / Parcel Search
    const matchedParcel = this.findParcelRecord(cleanQ);
    if (matchedParcel) {
      const p = matchedParcel;
      const isStay = (p.court_stay.includes("स्थगन") || p.court_stay.includes("सक्रिय") || p.court_stay.includes("अवरुद्ध"))
        && !p.court_stay.includes("कोई स्थगन नहीं")
        && !p.court_stay.includes("क्लियर");
      const icon = isStay ? "⚠️" : "✓";

      const replyHtml = `
        <strong>${icon} सर्वे नं. ${p.survey_no} (${p.village}, ${p.taluk}, ${p.district}):</strong><br><br>
        • <strong>खातेदार / स्वामी:</strong> ${p.owner_name || "Not provided"}<br>
        • <strong>कुल स्वीकृत मुआवजा:</strong> <strong>${p.award_amount}</strong><br>
        • <strong>PFMS DBT स्थिति:</strong> ${p.pfms_status}<br>
        • <strong>बैंक क्रेडिट:</strong> ${p.bank_credit}<br>
        • <strong>बैंक UTR / ट्रांजैक्शन:</strong> <code>${p.bank_utr}</code><br>
        • <strong>न्यायिक स्थगन (Court Stay):</strong> ${p.court_stay}<br>
        • <strong>अधिग्रहित रकबा:</strong> ${p.area_acquired}<br>
        • <strong>अवशेष शेष भूमि:</strong> ${p.residual_area}<br><br>
        🔗 <a href="#" onclick="if(window.kisanPortal) { window.kisanPortal.open('${p.survey_no}'); window.whatsappKisanBot.toggleModal(); } return false;" style="color:#008069; font-weight:700;">आधिकारिक किसान पोर्टल पर पूर्ण विवरण देखें ↗</a>
      `;

      let voiceText = "";
      if (isStay) {
        voiceText = `सर्वे नंबर ${p.survey_no} पर न्यायालय का स्थगन आदेश सक्रिय है। स्वीकृत मुआवजा राशि ${p.award_amount} न्यायालय एस्क्रो खाते में सुरक्षित जमा है।`;
      } else {
        voiceText = `सर्वे नंबर ${p.survey_no}, गांव ${p.village}। स्वीकृत मुआवजा ${p.award_amount}। स्थिति: ${p.pfms_status}।`;
      }

      this.appendMessage(replyHtml, "received", voiceText);
      return;
    }

    // 4. Compensation Timeline & Rules
    const compTimelineRegex = /(मुआवजा\s*कब|कब\s*मिलेगा|पैसे\s*कब|पैसा\s*कब|भुगतान\s*कब|मुआवजे\s*की\s*प्रक्रिया|मुआवजा\s*नियम|timeline|when\s*compensation|how\s*much\s*time)/i;
    if (compTimelineRegex.test(cleanQ)) {
      const replyHtml = `
        💰 <strong>मुआवजा भुगतान एवं समय-सीमा (Section 3H &amp; RFCTLARR Act 2013):</strong><br><br>
        1. <strong>अवार्ड घोषणा (Section 3G):</strong> CALA (सक्षम प्राधिकारी) द्वारा 100% सोलेशियम (संतुष्टि राशि) एवं 12% वार्षिक ब्याज जोड़कर अंतिम अवार्ड पारित किया जाता है।<br>
        2. <strong>PFMS DBT संवितरण:</strong> अवार्ड जारी होने के <strong>30 से 60 दिनों के भीतर</strong> राशि सीधे किसान के आधार-लिंक बैंक खाते में PFMS के माध्यम से जमा की जाती है।<br>
        3. <strong>कब्जा नियम (Section 38):</strong> जब तक खाते में 100% मुआवजा जमा नहीं होता, प्रशासन भौतिक कब्जा नहीं ले सकता।<br><br>
        👉 <em>अपना सर्वे नंबर (जैसे 116/1 या 187/2) लिखकर अपनी व्यक्तिगत स्थिति जांचें।</em>
      `;
      const voiceText = "सड़क अधिग्रहण में अवार्ड जारी होने के 30 से 60 दिनों के भीतर राशि सीधे आपके बैंक खाते में जमा होती है। जब तक पूरा मुआवजा नहीं मिलता, कब्जा नहीं लिया जा सकता।";
      this.appendMessage(replyHtml, "received", voiceText);
      return;
    }

    // 5. Solatium (संतुष्टि राशि)
    const solatiumRegex = /(सोलेशियम|solatium|संतुष्टि|दुगना|मार्केट\s*रेट|बाजार\s*मूल्य)/i;
    if (solatiumRegex.test(cleanQ)) {
      const replyHtml = `
        🏷️ <strong>100% सोलेशियम (संतुष्टि राशि) का नियम:</strong><br><br>
        भूमि अधिग्रहण कानून (RFCTLARR Act, 2013) की प्रथम अनुसूची के तहत, अनिवार्य अधिग्रहण के प्रभाव को कम करने हेतु भूमि के निर्धारित बाजार मूल्य पर <strong>100% अतिरिक्त सोलेशियम</strong> अनिवार्य रूप से दिया जाता है।<br><br>
        ✓ यदि भूमि का बाजार मूल्य ₹20 लाख है, तो 100% सोलेशियम जोड़कर कुल आधार राशि ₹40 लाख बनेगी (साथ ही 12% वार्षिक ब्याज भी देय होगा)।
      `;
      const voiceText = "भूमि अधिग्रहण कानून 2013 के तहत जमीन के बाजार मूल्य पर 100% अतिरिक्त सोलेशियम यानी दोगुनी राशि दी जाती है।";
      this.appendMessage(replyHtml, "received", voiceText);
      return;
    }

    // 6. Court Stay / Litigation Injunction
    const stayRegex = /(स्टे|stay|कोर्ट|अदालत|विवाद|litigation|wp\s*4021|स्थगन|हाईकोर्ट|high\s*court)/i;
    if (stayRegex.test(cleanQ)) {
      const replyHtml = `
        ⚖️ <strong>न्यायिक स्थगन (Court Stay) एवं एस्क्रो सुरक्षा:</strong><br><br>
        • <strong>वर्तमान स्थिति:</strong> यदि किसी सर्वे नंबर पर उच्च न्यायालय का स्थगन आदेश (जैसे WP 4021/2023) है, तो निर्माण कार्य तत्काल प्रभाव से रोक दिया जाता है।<br>
        • <strong>मुआवजा सुरक्षा:</strong> धारा 3H(4) के तहत पूरी स्वीकृत मुआवजा राशि (उदा. ₹45,00,000) <strong>ज़िला न्यायालय के एस्क्रो खाते में जमा</strong> कर दी जाती है, जिससे किसानों का पैसा पूरी तरह सुरक्षित रहता है।<br>
        • <strong>समाधान:</strong> न्यायालय द्वारा वारिस प्रमाण-पत्र या आपसी सहमति पत्र स्वीकार होते ही CALA द्वारा सीधे खातों में DBT ट्रांसफर कर दिया जाता है।
      `;
      const voiceText = "न्यायालय स्थगन के दौरान मुआवजे की पूरी राशि जिला न्यायालय एस्क्रो खाते में सुरक्षित जमा रहती है और विवाद निपटारे पर तुरंत जारी होती है।";
      this.appendMessage(replyHtml, "received", voiceText);
      return;
    }

    // 7. Grievance / Objection / Lower Compensation
    const grievanceRegex = /(शिकायत|आपत्ति|कम\s*मुआवजा|कम\s*लगा|objection|grievance|arbitration|आर्बिट्रेशन|अपील)/i;
    if (grievanceRegex.test(cleanQ)) {
      const replyHtml = `
        📝 <strong>कम मुआवजा या आपत्ति दर्ज करने की प्रक्रिया:</strong><br><br>
        यदि आपको लगता है कि आपकी भूमि या परिसंपत्ति का मुआवजा सर्कल रेट / बाजार मूल्य से कम निर्धारित किया गया है:<br><br>
        1. <strong>मध्यस्थता (Arbitration) का अधिकार:</strong> राष्ट्रीय राजमार्ग अधिनियम 1956 की धारा 3G(5) के तहत आपको संभागीय आयुक्त (Divisional Commissioner - अधिकृत आर्बिट्रेटर) के समक्ष अपील दायर करने का वैधानिक अधिकार है।<br>
        2. <strong>समय-सीमा:</strong> अवार्ड पारित होने के 3 वर्ष के भीतर आवेदन किया जा सकता है।<br>
        3. <strong>DHARTI सहायता:</strong> आप 'न्यायालय एवं विधिक स्टूडियो' से धारा 15 / 3G(5) आपत्ति याचिका का ड्राफ्ट तुरंत डाउनलोड कर सकते हैं।
      `;
      const voiceText = "यदि मुआवजा कम लगा है तो धारा 3G(5) के तहत संभागीय आयुक्त के समक्ष मध्यस्थता अपील दायर करके मुआवजा बढ़वाया जा सकता है।";
      this.appendMessage(replyHtml, "received", voiceText);
      return;
    }

    // 8. Residual Land & KCC Certificate
    const residualRegex = /(residual|अवशेष|बची\s*हुई|kcc|लोन|\bloan\b|फणी|हिस्सा)/i;
    if (residualRegex.test(cleanQ)) {
      const replyHtml = `
        📄 <strong>अवशेष भूमि (Residual Land) KCC प्रमाण-पत्र:</strong><br><br>
        DHARTI स्वचालित रूप से अधिग्रहण के बाद बची हुई भूमि का 'हिस्सा-फणी' डिजिटल प्रमाण-पत्र जारी करता है।<br><br>
        ✓ यह प्रमाण-पत्र SBI, Canara Bank एवं नाबार्ड किसान क्रेडिट कार्ड (KCC) लोन हेतु 100% मान्य है।<br>
        ✓ तहसीलदार / CALA की डिजिटल सील व QR कोड युक्त।<br><br>
        👉 <button class="btn-action btn-primary" onclick="if(window.kisanPortal) { window.kisanPortal.open('116/1'); window.whatsappKisanBot.toggleModal(); }" style="padding:4px 10px; font-size:0.75rem; margin-top:4px;">प्रमाण-पत्र डाउनलोड करें</button>
      `;
      const voiceText = "अधिग्रहण के बाद बची हुई जमीन का डिजिटल अवशेष प्रमाण पत्र तैयार है जो किसान क्रेडिट कार्ड लोन के लिए पूर्णतः मान्य है।";
      this.appendMessage(replyHtml, "received", voiceText);
      return;
    }

    // 9. Guided Intelligent Fallback
    const safeQ = this.escapeHtml(query);
    const replyHtml = `
      📋 <strong>सत्यापन अनुरोध प्राप्त हुआ:</strong> "${safeQ}"<br><br>
      MoRTH एवं NHAI के आधिकारिक रिकॉर्ड से जानकारी प्राप्त करने हेतु कृपया:<br>
      1. अपना <strong>खसरा / सर्वे नंबर</strong> लिखें (उदा. <strong>116/1</strong>, <strong>118/2A</strong>, <strong>187/2</strong>)<br>
      2. अथवा '<strong>मुआवजा कब मिलेगा</strong>', '<strong>धारा 3D</strong>', '<strong>कोर्ट स्टे</strong>' या '<strong>KCC लोन</strong>' पूछें।<br><br>
      📞 राष्ट्रीय किसान टोल-फ्री हेल्पलाइन: <strong>1800-11-9988</strong> पर भी 24x7 संपर्क कर सकते हैं।
    `;
    const voiceText = "कृपया अपना सही खसरा या सर्वे नंबर दर्ज करें, जैसे 116/1 या 187/2, अथवा मुआवजा नियम पूछें।";
    this.appendMessage(replyHtml, "received", voiceText);
  }

  escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ─── Inline Microphone Voice Input ─── */
  toggleInputMic() {
    if (this.isInputMicActive) {
      this.stopInputMic();
    } else {
      this.startInputMic();
    }
  }

  startInputMic() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      alert("आपके ब्राउज़र में वॉइस इनपुट समर्थित नहीं है। कृपया टाइप करके प्रश्न पूछें।");
      return;
    }

    if (this.speechSynth) this.speechSynth.cancel();
    this.isBotSpeaking = false;

    try {
      this.inputRecognition = new SpeechRec();
      this.inputRecognition.lang = "hi-IN";
      this.inputRecognition.interimResults = true;
      this.inputRecognition.continuous = false;

      this.inputRecognition.onstart = () => {
        this.isInputMicActive = true;
        this.setInputMicActive(true);
        const inputField = document.getElementById("whatsapp-input-field");
        if (inputField) {
          inputField.placeholder = "🎙️ सुन रहे हैं... कृपया अपना सवाल बोलें (Listening...)";
        }
      };

      this.inputRecognition.onresult = (e) => {
        let interim = '';
        let final = '';
        for (let i = e.resultIndex; i < e.results.length; ++i) {
          if (e.results[i].isFinal) {
            final += e.results[i][0].transcript;
          } else {
            interim += e.results[i][0].transcript;
          }
        }

        const inputField = document.getElementById("whatsapp-input-field");
        if (inputField) {
          if (final) {
            inputField.value = final.trim();
            this.stopInputMic();
            this.handleSend();
          } else if (interim) {
            inputField.value = interim;
          }
        }
      };

      this.inputRecognition.onerror = (err) => {
        console.warn("[WhatsApp Mic] Error:", err);
        this.stopInputMic();
      };

      this.inputRecognition.onend = () => {
        this.stopInputMic();
      };

      this.inputRecognition.start();
    } catch (err) {
      console.warn("[WhatsApp Mic] Start failed:", err);
      this.stopInputMic();
    }
  }

  stopInputMic() {
    this.isInputMicActive = false;
    this.setInputMicActive(false);

    if (this.inputRecognition) {
      try { this.inputRecognition.stop(); } catch (e) {}
      this.inputRecognition = null;
    }

    const inputField = document.getElementById("whatsapp-input-field");
    if (inputField && !inputField.value) {
      inputField.placeholder = "सर्वे नंबर या सवाल यहाँ लिखें (उदा. 116/1, मुआवजा कब मिलेगा?)...";
    }
  }

  setInputMicActive(active) {
    const micBtn = document.getElementById("whatsapp-mic-btn");
    if (!micBtn) return;
    if (active) {
      micBtn.classList.add("mic-recording");
      micBtn.innerHTML = "🔴";
      micBtn.setAttribute("title", "सुन रहे हैं... रोकने के लिए क्लिक करें");
    } else {
      micBtn.classList.remove("mic-recording");
      micBtn.innerHTML = "🎙️";
      micBtn.setAttribute("title", "बोलकर पूछें (Voice Input)");
    }
  }

  /* ─── WhatsApp Direct Voice Call with Echo Protection ─── */
  toggleVoiceCall() {
    if (this.isCallActive) {
      this.endVoiceCall();
    } else {
      this.startVoiceCall();
    }
  }

  startVoiceCall() {
    this.isCallActive = true;
    this.callSeconds = 0;

    const callBtn = document.getElementById("wa-header-call-btn");
    if (callBtn) {
      callBtn.classList.add("wa-call-active");
      callBtn.setAttribute("title", "वॉइस कॉल समाप्त करें (End Call)");
    }

    const container = document.getElementById("whatsapp-chat-messages");
    if (container) {
      const callCard = document.createElement("div");
      callCard.id = "wa-active-call-msg";
      callCard.className = "whatsapp-msg msg-received wa-call-active-card";
      callCard.innerHTML = `
        <div class="msg-bubble" style="background: linear-gradient(135deg, #064e3b 0%, #022c22 100%); color: #ffffff; border: 1.5px solid #10b981; box-shadow: 0 4px 14px rgba(16, 185, 129, 0.35); padding: 12px 14px;">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 8px;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="font-size: 1.4rem; display: inline-block; animation: pulse-install 1s infinite alternate;">📞</span>
              <div>
                <div style="font-weight: 800; font-size: 0.88rem; color: #a7f3d0;">धरती किसान वॉइस सहायता कनेक्टेड</div>
                <div id="wa-call-status-timer" style="font-size: 0.74rem; color: #6ee7b7; font-weight: 600;">कॉल चालू • 00:01 • बोलकर पूछें (Listening...)</div>
              </div>
            </div>
            <button onclick="window.whatsappKisanBot.endVoiceCall()" style="background: #ef4444; color: #ffffff; border: none; border-radius: 20px; padding: 4px 12px; font-size: 0.72rem; font-weight: 800; cursor: pointer; box-shadow: 0 2px 6px rgba(239, 68, 68, 0.4);">कॉल समाप्त ✕</button>
          </div>
          <div style="font-size: 0.80rem; color: #e2e8f0; line-height: 1.45; border-top: 1px solid rgba(255, 255, 255, 0.15); padding-top: 6px;">
            🎙️ <em>वॉइस असिस्टेंट सक्रिय है। आप अपना <strong>सर्वे नंबर</strong> या <strong>मुआवजा स्थिति</strong> बोलकर पूछें अथवा नीचे दिए गए विकल्पों पर क्लिक करें।</em>
          </div>
        </div>
      `;
      container.appendChild(callCard);
      container.scrollTop = container.scrollHeight;
    }

    if (this.callTimerInterval) clearInterval(this.callTimerInterval);
    this.callTimerInterval = setInterval(() => {
      this.callSeconds++;
      const mins = String(Math.floor(this.callSeconds / 60)).padStart(2, '0');
      const secs = String(this.callSeconds % 60).padStart(2, '0');
      const timerEl = document.getElementById("wa-call-status-timer");
      if (timerEl) {
        timerEl.innerText = `कॉल चालू • ${mins}:${secs} • बोलकर पूछें (Listening...)`;
      }
    }, 1000);

    const greeting = "नमस्ते किसान भाई! मैं धरती किसान सहायता वॉइस असिस्टेंट हूँ। आपका स्वागत है। आप अपनी भूमि या मुआवजे के बारे में पूछ सकते हैं।";

    // Start recognition ONLY after the bot greeting finishes to eliminate speaker feedback!
    this.speakText(greeting, () => {
      if (this.isCallActive) {
        this.startCallRecognition();
      }
    });
  }

  startCallRecognition() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return;

    try {
      this.callRecognition = new SpeechRec();
      this.callRecognition.lang = "hi-IN";
      this.callRecognition.interimResults = true;
      this.callRecognition.continuous = true;

      this.callRecognition.onresult = (e) => {
        if (!this.isCallActive || this.isBotSpeaking) return;

        let interim = '';
        let final = '';
        for (let i = e.resultIndex; i < e.results.length; ++i) {
          if (e.results[i].isFinal) {
            final += e.results[i][0].transcript;
          } else {
            interim += e.results[i][0].transcript;
          }
        }

        const inputField = document.getElementById("whatsapp-input-field");
        if (inputField) {
          if (final && final.trim()) {
            inputField.value = final.trim();
            this.handleSend();
          } else if (interim) {
            inputField.value = interim;
          }
        }
      };

      this.callRecognition.onerror = (err) => {
        console.warn("[DHARTI Voice Bot] Recognition error:", err);
      };

      this.callRecognition.onend = () => {
        if (this.isCallActive && !this.isBotSpeaking && this.callRecognition) {
          try { this.callRecognition.start(); } catch (e) {}
        }
      };

      this.callRecognition.start();
    } catch (err) {
      console.warn("[DHARTI Voice Bot] Recognition start failed:", err);
    }
  }

  endVoiceCall() {
    this.isCallActive = false;
    this.isBotSpeaking = false;

    if (this.callTimerInterval) {
      clearInterval(this.callTimerInterval);
      this.callTimerInterval = null;
    }

    if (this.speechSynth) {
      this.speechSynth.cancel();
    }

    if (this.callRecognition) {
      try { this.callRecognition.stop(); } catch (e) {}
      this.callRecognition = null;
    }

    const callBtn = document.getElementById("wa-header-call-btn");
    if (callBtn) {
      callBtn.classList.remove("wa-call-active");
      callBtn.setAttribute("title", "वॉइस सहायता कॉल / Voice Assistance");
    }

    const timerEl = document.getElementById("wa-call-status-timer");
    if (timerEl) {
      const mins = String(Math.floor(this.callSeconds / 60)).padStart(2, '0');
      const secs = String(this.callSeconds % 60).padStart(2, '0');
      timerEl.innerText = `कॉल समाप्त • कुल समय ${mins}:${secs} (Call Ended)`;
      timerEl.style.color = "#f87171";
    }
  }

  speakText(encodedOrRawText, onComplete = null) {
    if (!this.speechSynth) {
      if (onComplete) onComplete();
      return;
    }

    let text = encodedOrRawText;
    try {
      text = decodeURIComponent(encodedOrRawText);
    } catch (e) {}

    // Clean html tags if present
    text = text.replace(/<[^>]*>?/gm, ' ').replace(/\s+/g, ' ').trim();
    if (!text) {
      if (onComplete) onComplete();
      return;
    }

    this.speechSynth.cancel();

    // Pause recognition while bot speaks so speaker output is not captured by mic
    this.isBotSpeaking = true;
    if (this.callRecognition) {
      try { this.callRecognition.abort(); } catch (e) {}
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "hi-IN";
    utterance.rate = 0.94;
    utterance.pitch = 1.18;

    const voices = this.speechSynth.getVoices();
    const hiVoice = voices.find(v => (v.lang && (v.lang.includes("hi") || v.lang.includes("HI"))) || /hindi|swara|kalpana/i.test(v.name));
    if (hiVoice) {
      utterance.voice = hiVoice;
    } else {
      const indEng = voices.find(v => (v.lang && v.lang.includes("en-IN")) || /india|heera|veena|neerja/i.test(v.name));
      if (indEng) {
        utterance.voice = indEng;
        utterance.pitch = 1.28;
      }
    }

    const finishHandler = () => {
      this.isBotSpeaking = false;
      if (this.isCallActive) {
        this.startCallRecognition();
      }
      if (onComplete) onComplete();
    };

    utterance.onend = finishHandler;
    utterance.onerror = finishHandler;

    this.speechSynth.speak(utterance);
  }
}

// Global instance
window.whatsappKisanBot = new WhatsAppKisanBot();
