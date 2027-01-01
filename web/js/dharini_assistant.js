/**
 * DHARTI - NICCI (NIC Chat Interface) & Dharini AI Assistant
 * Official National Informatics Centre & MoRTH AI Government Assistant.
 *
 * Features:
 * - Authentic NICCI UI with "NEED HELP? ASK NICCI" pill callout
 * - Splash Screen with State Emblem of India and name onboarding
 * - Full Voice Narration (Text-To-Speech) - Indian-English voice with per-language support
 * - Speech Recognition (Microphone Speech-To-Text) synced to selected language
 * - Language Selector: English (en-IN), हिन्दी (hi-IN), ਪੰਜਾਬੀ (pa-IN),
 *                      தமிழ் (ta-IN), मराठी (mr-IN), తెలుగు (te-IN)
 * - Millisecond timestamps (HH:mm:ss:SSS) & official circular avatar
 * - Sub-toolbar (Speaker, Lang Picker, Clear, Minimize, Maximize, External)
 * - Deep integration with DHARTI 5-corridor control plane, DGPS proofs,
 *   court stays, and PCI simulator
 */

/* ─── Latin to Devanagari Transliteration for Native Speech ────── */
function latinToDevanagari(word) {
  if (!word) return '';
  const lower = word.toLowerCase().trim();
  const dict = {
    'shubhi': 'शुभी',
    'sharma': 'शर्मा',
    'patil': 'पाटील',
    'kumar': 'कुमार',
    'singh': 'सिंह',
    'ramesh': 'रमेश',
    'suresh': 'सुरेश',
    'dixit': 'दीक्षित',
    'officer': 'अधिकारी',
    'friend': 'मित्र',
    'user': 'साथी',
    'citizen': 'नागरिक',
    'nicci': 'निक्की',
    'dharti': 'धरती',
    'collector': 'कलेक्टर',
    'engineer': 'इंजीनियर',
    'shri': 'श्री',
    'smt': 'श्रीमती'
  };
  if (dict[lower]) return dict[lower];

  // Algorithmic phonetic mapping for general Indian names
  let s = lower;
  const cons = [
    ['ksha', 'क्ष'], ['shra', 'श्र'], ['gya', 'ज्ञ'],
    ['ksh', 'क्ष'], ['sh', 'श'], ['ch', 'च'], ['th', 'थ'],
    ['dh', 'ध'], ['kh', 'ख'], ['gh', 'घ'], ['bh', 'भ'],
    ['ph', 'फ'], ['jh', 'झ'], ['gn', 'ग्न'],
    ['k', 'क'], ['g', 'ग'], ['c', 'क'], ['j', 'ज'],
    ['t', 'त'], ['d', 'द'], ['n', 'न'], ['p', 'प'],
    ['b', 'ब'], ['m', 'म'], ['y', 'य'], ['r', 'र'],
    ['l', 'ल'], ['v', 'व'], ['w', 'व'], ['s', 'स'],
    ['h', 'ह'], ['z', 'ज़'], ['f', 'फ़'], ['x', 'क्स']
  ];
  let out = '';
  let i = 0;
  while (i < s.length) {
    let matchedCons = null;
    for (const [c, dev] of cons) {
      if (s.startsWith(c, i)) {
        matchedCons = { len: c.length, dev };
        break;
      }
    }
    if (matchedCons) {
      i += matchedCons.len;
      if (s.startsWith('aa', i)) { out += matchedCons.dev + 'ा'; i += 2; }
      else if (s.startsWith('ai', i)) { out += matchedCons.dev + 'ै'; i += 2; }
      else if (s.startsWith('au', i)) { out += matchedCons.dev + 'ौ'; i += 2; }
      else if (s.startsWith('ee', i)) { out += matchedCons.dev + 'ी'; i += 2; }
      else if (s.startsWith('oo', i)) { out += matchedCons.dev + 'ू'; i += 2; }
      else if (s.startsWith('a', i)) {
        if (i + 1 === s.length) out += matchedCons.dev + 'ा';
        else out += matchedCons.dev;
        i += 1;
      }
      else if (s.startsWith('i', i)) { out += matchedCons.dev + 'ी'; i += 1; }
      else if (s.startsWith('u', i)) { out += matchedCons.dev + 'ु'; i += 1; }
      else if (s.startsWith('e', i)) { out += matchedCons.dev + 'े'; i += 1; }
      else if (s.startsWith('o', i)) { out += matchedCons.dev + 'ो'; i += 1; }
      else {
        if (i < s.length && /[a-z]/i.test(s[i]) && !/[aeiou]/i.test(s[i])) {
          out += matchedCons.dev + '्';
        } else {
          out += matchedCons.dev;
        }
      }
    } else {
      if (s.startsWith('aa', i)) { out += 'आ'; i += 2; }
      else if (s.startsWith('ai', i)) { out += 'ऐ'; i += 2; }
      else if (s.startsWith('au', i)) { out += 'औ'; i += 2; }
      else if (s.startsWith('ee', i)) { out += 'ई'; i += 2; }
      else if (s.startsWith('oo', i)) { out += 'ऊ'; i += 2; }
      else if (s.startsWith('a', i)) { out += 'अ'; i += 1; }
      else if (s.startsWith('i', i)) { out += 'इ'; i += 1; }
      else if (s.startsWith('u', i)) { out += 'उ'; i += 1; }
      else if (s.startsWith('e', i)) { out += 'ए'; i += 1; }
      else if (s.startsWith('o', i)) { out += 'ओ'; i += 1; }
      else { out += s[i]; i += 1; }
    }
  }
  return out;
}

/* ─── Latin to Gurmukhi Transliteration for Native Speech ────── */
function latinToGurmukhi(word) {
  if (!word) return '';
  const lower = word.toLowerCase().trim();
  const dict = {
    'shubhi': 'ਸ਼ੁਭੀ',
    'sharma': 'ਸ਼ਰਮਾ',
    'patil': 'ਪਾਟਿਲ',
    'kumar': 'ਕੁਮਾਰ',
    'singh': 'ਸਿੰਘ',
    'ramesh': 'ਰਮੇਸ਼',
    'suresh': 'ਸੁਰੇਸ਼',
    'dixit': 'ਦੀਕਸ਼ਿਤ',
    'officer': 'ਅਧਿਕਾਰੀ',
    'friend': 'ਦੋਸਤ',
    'user': 'ਸਾਥੀ',
    'citizen': 'ਨਾਗਰਿਕ',
    'nicci': 'ਨਿੱਕੀ',
    'dharti': 'ਧਰਤੀ',
    'collector': 'ਕੁਲੈਕਟਰ',
    'engineer': 'ਇੰਜੀਨੀਅਰ',
    'shri': 'ਸ਼੍ਰੀ',
    'smt': 'ਸ਼੍ਰੀਮਤੀ'
  };
  if (dict[lower]) return dict[lower];
  return word;
}

/* ─── Language Configuration ─────────────────────────────────────────────── */
const NICCI_LANGUAGES = {
  'en-IN': {
    label: 'English',
    flag:  '🇮🇳',
    langPrompt: '1. Select Your Language / भाषा चुनें',
    namePrompt: '2. Enter Your Name / अपना नाम दर्ज करें',
    splashSubtitle: 'National Land Acquisition & Infrastructure Control Plane AI',
    greeting: (name) => `Namaskaar ${name}! This is NICCI, your digital assistant for the DHARTI Land Acquisition Control Plane. How can I help you?`,
    greetingPhonetic: (name) => `Namaskaar ${name}! This is NICCI, your digital assistant for the DHARTI Land Acquisition Control Plane. How can I help you?`,
    welcome1: (name) => `Namaskaar ${name}`,
    welcome2: () => `This is <strong>NICCI</strong>, your digital assistant for any query related to Open Government Data and the DHARTI National Land Acquisition Control Plane.`,
    welcome3: () => `What can I do for you today?`,
    placeholder: 'Ask NICCI about land bottlenecks, stays, geotags…',
    chips: [
      { q: 'Why is Bengaluru-Chennai corridor blocked?',     label: '🎯 Why is NE-7 blocked?' },
      { q: 'Draft Section 15 objection petition using NyayaBot', label: '📜 NyayaBot: Legal Document Drafting' },
      { q: 'Show me geotagged proof with GPS coordinates',   label: '📍 Geotagged Proof & GPS' },
      { q: 'What is the legal court stay status?',           label: '⚖️ Court Stay Orders' },
      { q: 'Audit SIA vulnerable families and census',       label: '👥 SIA Vulnerable Families' },
      { q: 'Search corridors in Gujarat and Punjab',         label: '🔍 Search Corridors (NE-4, NE-5)' },
    ],
    voiceOn:  'Voice narration activated. I will speak my answers aloud.',
    voiceOnPhonetic: 'Voice narration activated. I will speak my answers aloud.',
    namePlaceholder: 'Enter your name (e.g. Shubhi / Citizen / Officer)',
    startBtn: 'Start Assistant →',
  },
  'hi-IN': {
    label: 'हिन्दी',
    flag:  '🇮🇳',
    langPrompt: '1. भाषा का चयन करें (Choose Language)',
    namePrompt: '2. अपना नाम दर्ज करें (Enter Your Name)',
    splashSubtitle: 'राष्ट्रीय भूमि अधिग्रहण एवं आधारभूत संरचना नियंत्रण कक्ष AI',
    greeting: (name) => `नमस्कार ${latinToDevanagari(name) || name}! मैं निक़्क़ी हूँ, धरती राष्ट्रीय भूमि अधिग्रहण कंट्रोल प्लेन की डिजिटल सहायक। आपकी क्या सेवा करूँ?`,
    greetingPhonetic: (name) => `Namaskaar ${name}! Main Nikki hoon, Dharti Rashtriya Bhoomi Adhigrahan Control Plane ki digital sahayak. Aapki kya seva karoon?`,
    welcome1: (name) => `नमस्कार ${name}`,
    welcome2: () => `मैं <strong>NICCI</strong> हूँ, DHARTI राष्ट्रीय भूमि अधिग्रहण नियंत्रण केन्द्र की डिजिटल सहायक।`,
    welcome3: () => `आज मैं आपकी किस विषय में मदद कर सकती हूँ?`,
    placeholder: 'NICCI से पूछें – भूमि, जमीन, रुकावट, कोर्ट स्टे…',
    chips: [
      { q: 'बेंगलुरु-चेन्नई कॉरिडोर क्यों रुका है?',    label: '🎯 NE-7 क्यों रुका?' },
      { q: 'NyayaBot से धारा 15 आपत्ति याचिका ड्राफ्ट करें', label: '📜 NyayaBot: कानूनी दस्तावेज प्रारूप' },
      { q: 'GPS जियोटैग प्रमाण दिखाएं',                   label: '📍 जियोटैग प्रमाण' },
      { q: 'न्यायालय स्टे आदेश की स्थिति क्या है?',       label: '⚖️ कोर्ट स्टे' },
      { q: 'SIA असुरक्षित परिवारों की जाँच करें',         label: '👥 SIA परिवार' },
      { q: 'गुजरात और पंजाब में कॉरिडोर खोजें',           label: '🔍 कॉरिडोर खोज' },
    ],
    voiceOn:  'वॉइस नैरेशन सक्रिय। मैं अपने उत्तर बोलकर दूँगी।',
    voiceOnPhonetic: 'Voice narration sakriya. Main apne uttar bolkar doongi.',
    namePlaceholder: 'अपना नाम लिखें (उदा. शुभी / नागरिक / अधिकारी)',
    startBtn: 'सहायक शुरू करें →',
  },
  'pa-IN': {
    label: 'ਪੰਜਾਬੀ',
    flag:  '🇮🇳',
    langPrompt: '1. ਆਪਣੀ ਭਾਸ਼ਾ ਚੁਣੋ (Choose Language)',
    namePrompt: '2. ਆਪਣਾ ਨਾਮ ਦਰਜ ਕਰੋ (Enter Your Name)',
    splashSubtitle: 'ਰਾਸ਼ਟਰੀ ਜ਼ਮੀਨ ਪ੍ਰਾਪਤੀ ਕੰਟਰੋਲ ਪਲੇਨ ਏ ਆਈ ਸਹਾਇਕ',
    greeting: (name) => `ਸਤ ਸ੍ਰੀ ਅਕਾਲ ${latinToGurmukhi(name) || name}! ਮੈਂ ਨਿੱਕੀ ਹਾਂ, ਧਰਤੀ ਜ਼ਮੀਨ ਪ੍ਰਾਪਤੀ ਸਹਾਇਕ। ਤੁਹਾਡੀ ਕਿਵੇਂ ਮਦਦ ਕਰਾਂ?`,
    greetingPhonetic: (name) => `Sat Sri Akaal ${name}! Main Nikki haan, Dharti zameen praapti sahaaik. Tuhadi kiven madad karaan?`,
    welcome1: (name) => `ਸਤ ਸ੍ਰੀ ਅਕਾਲ ${latinToGurmukhi(name) || name}`,
    welcome2: () => `ਮੈਂ <strong>NICCI</strong> ਹਾਂ, DHARTI ਰਾਸ਼ਟਰੀ ਜ਼ਮੀਨ ਪ੍ਰਾਪਤੀ ਕੰਟਰੋਲ ਪਲੇਨ ਦੀ ਡਿਜੀਟਲ ਸਹਾਇਕ।`,
    welcome3: () => `ਅੱਜ ਮੈਂ ਤੁਹਾਡੀ ਕਿਸ ਵਿਸ਼ੇ ਵਿੱਚ ਮਦਦ ਕਰ ਸਕਦੀ ਹਾਂ?`,
    placeholder: 'NICCI ਤੋਂ ਪੁੱਛੋ – ਜ਼ਮੀਨ, ਰੁਕਾਵਟ, ਕੋਰਟ ਸਟੇ…',
    chips: [
      { q: 'ਬੈਂਗਲੁਰੂ-ਚੇਨਈ ਕੌਰੀਡੋਰ ਕਿਉਂ ਰੁਕਿਆ ਹੈ?',  label: '🎯 NE-7 ਕਿਉਂ ਰੁਕਿਆ?' },
      { q: 'GPS ਜੀਓਟੈਗ ਸਬੂਤ ਦਿਖਾਓ',                  label: '📍 ਜੀਓਟੈਗ ਸਬੂਤ' },
      { q: 'ਕੋਰਟ ਸਟੇ ਦੀ ਸਥਿਤੀ ਕੀ ਹੈ?',                label: '⚖️ ਕੋਰਟ ਸਟੇ' },
      { q: 'SIA ਅਸੁਰੱਖਿਅਤ ਪਰਿਵਾਰਾਂ ਦੀ ਜਾਂਚ ਕਰੋ',      label: '👥 SIA ਪਰਿਵਾਰ' },
      { q: 'ਗੁਜਰਾਤ ਅਤੇ ਪੰਜਾਬ ਵਿੱਚ ਕੌਰੀਡੋਰ ਲੱਭੋ',       label: '🔍 ਕੌਰੀਡੋਰ ਖੋਜ' },
    ],
    voiceOn:  'ਆਵਾਜ਼ ਨੈਰੇਸ਼ਨ ਚਾਲੂ। ਮੈਂ ਬੋਲ ਕੇ ਜਵਾਬ ਦੇਵਾਂਗੀ।',
    voiceOnPhonetic: 'Aawaaz narration chaalu. Main bol ke jawaab devaan gi.',
    namePlaceholder: 'ਆਪਣਾ ਨਾਮ ਲਿਖੋ (ਜਿਵੇਂ ਸ਼ੁਭੀ / ਨਾਗਰਿਕ / ਅਧਿਕਾਰੀ)',
    startBtn: 'ਸਹਾਇਕ ਸ਼ੁਰੂ ਕਰੋ →',
  },
  'ta-IN': {
    label: 'தமிழ்',
    flag:  '🇮🇳',
    langPrompt: '1. மொழியைத் தேர்ந்தெடுக்கவும்',
    namePrompt: '2. உங்கள் பெயரை உள்ளிடவும் (Enter Your Name)',
    splashSubtitle: 'தேசிய நில கையகப்படுத்தல் கட்டுப்பாட்டு மையம் AI',
    greeting: (name) => `வணக்கம் ${name}! நான் நிக்கி, தர்த்தி நில கையகப்படுத்தல் கட்டுப்பாட்டு மையத்தின் உதவியாளர். உங்களுக்கு எப்படி உதவலாம்?`,
    greetingPhonetic: (name) => `Vanakkam ${name}! Naan Nikki, Dharti nila kaiyagappaduthal kattupaattu maiyatthin digital udhavi-yaalar. Ungalukku eppadi udhavalaam?`,
    welcome1: (name) => `வணக்கம் ${name}`,
    welcome2: () => `நான் <strong>NICCI</strong>, DHARTI தேசிய நில கையகப்படுத்தல் கட்டுப்பாட்டு மையத்தின் டிஜிட்டல் உதவியாளர்.`,
    welcome3: () => `இன்று நான் உங்களுக்கு எவ்வாறு உதவலாம்?`,
    placeholder: 'NICCI-யிடம் கேளுங்கள் – நிலம், தடை, நீதிமன்ற உத்தரவு…',
    chips: [
      { q: 'பெங்களூரு-சென்னை நெடுஞ்சாலை ஏன் நிறுத்தப்பட்டது?', label: '🎯 NE-7 ஏன் நிறுத்தம்?' },
      { q: 'GPS ஜியோடேக் சான்று காட்டுங்கள்',                      label: '📍 ஜியோடேக் சான்று' },
      { q: 'நீதிமன்ற தடை நிலை என்ன?',                              label: '⚖️ நீதிமன்ற தடை' },
      { q: 'SIA குடும்பங்கள் ஆய்வு',                                label: '👥 SIA குடும்பங்கள்' },
      { q: 'குஜராத் மற்றும் பஞ்சாபில் நெடுஞ்சாலை தேடு',          label: '🔍 நெடுஞ்சாலை தேடல்' },
    ],
    voiceOn:  'குரல் இயக்கப்பட்டது. நான் பதில்களை சத்தமாகச் சொல்வேன்.',
    voiceOnPhonetic: 'Kural iyakkappattadhu. Naan badhilgalai satthamaaga solvayn.',
    namePlaceholder: 'உங்கள் பெயரை உள்ளிடவும் (எ.கா. சுபி / குடிமகன் / அதிகாரி)',
    startBtn: 'உதவியாளரைத் தொடங்கு →',
  },
  'mr-IN': {
    label: 'मराठी',
    flag:  '🇮🇳',
    langPrompt: '1. भाषा निवडा (Choose Language)',
    namePrompt: '2. आपले नाव प्रविष्ट करा (Enter Your Name)',
    splashSubtitle: 'राष्ट्रीय भूमी संपादन नियंत्रण केंद्र AI सहाय्यक',
    greeting: (name) => `नमस्कार ${latinToDevanagari(name) || name}! मी निक्की आहे, धरती राष्ट्रीय भूमी संपादन नियंत्रण केंद्राची डिजिटल सहाय्यक. मी तुमची कशी मदत करू?`,
    greetingPhonetic: (name) => `Namaskar ${name}! Mee Nikki aahe, Dharti Rashtriya Bhoomi Sampadan Niyantran Kendrachi digital sahayak. Mee tumchi kashi madat karoo?`,
    welcome1: (name) => `नमस्कार ${name}`,
    welcome2: () => `मी <strong>NICCI</strong> आहे, DHARTI राष्ट्रीय भूमी संपादन नियंत्रण केंद्राची डिजिटल सहाय्यक.`,
    welcome3: () => `आज मी तुमची कोणत्या विषयावर मदत करू?`,
    placeholder: 'NICCI ला विचारा – जमीन, अडथळे, कोर्ट स्टे…',
    chips: [
      { q: 'बेंगळुरू-चेन्नई कॉरिडॉर का थांबला?',         label: '🎯 NE-7 का थांबला?' },
      { q: 'GPS जिओटॅग पुरावा दाखवा',                     label: '📍 जिओटॅग पुरावा' },
      { q: 'न्यायालय स्टे आदेशाची स्थिती काय आहे?',       label: '⚖️ कोर्ट स्टे' },
      { q: 'SIA असुरक्षित कुटुंबांचे ऑडिट करा',           label: '👥 SIA कुटुंब' },
      { q: 'गुजरात आणि पंजाबमधील कॉरिडॉर शोधा',          label: '🔍 कॉरिडॉर शोध' },
    ],
    voiceOn:  'व्हॉइस नॅरेशन सुरू. मी माझ्या उत्तरे बोलेन.',
    voiceOnPhonetic: 'Voice narration suru. Mee maajhi uttare boleen.',
    namePlaceholder: 'आपले नाव प्रविष्ट करा (उदा. शुभी / नागरिक / अधिकारी)',
    startBtn: 'सहाय्यक सुरू करा →',
  },
  'te-IN': {
    label: 'తెలుగు',
    flag:  '🇮🇳',
    langPrompt: '1. మీ భాషను ఎంచుకోండి (Choose Language)',
    namePrompt: '2. మీ పేరు నమోదు చేయండి (Enter Your Name)',
    splashSubtitle: 'జాతీయ భూ సేకరణ నియంత్రణ కేంద్రం AI సహాయకురాలు',
    greeting: (name) => `నమస్కారం ${name}! నేను నిక్కి, ధర్తి జాతీయ భూ సేకరణ నియంత్రణ కేంద్రం డిజిటల్ సహాయకురాలను. మీకు ఎలా సహాయపడగలను?`,
    greetingPhonetic: (name) => `Namaskaram ${name}! Nenu Nikki, Dharti jaatheeya bhoo sekarana niyantrana kendram digital sahaayakuraalanu. Meeku ela sahaayapadagalanu?`,
    welcome1: (name) => `నమస్కారం ${name}`,
    welcome2: () => `నేను <strong>NICCI</strong>, DHARTI జాతీయ భూ సేకరణ నియంత్రణ కేంద్రం డిజిటల్ సహాయకురాలను.`,
    welcome3: () => `ఈ రోజు నేను మీకు ఎలా సహాయపడగలను?`,
    placeholder: 'NICCI ని అడగండి – భూమి, అడ్డంకులు, కోర్టు స్టే…',
    chips: [
      { q: 'బెంగళూరు-చెన్నై కారిడార్ ఎందుకు ఆగింది?',   label: '🎯 NE-7 ఎందుకు ఆగింది?' },
      { q: 'GPS జియోటాగ్ ప్రమాణం చూపించు',               label: '📍 జియోటాగ్ ప్రమాణం' },
      { q: 'కోర్టు స్టే ఆర్డర్ స్థితి ఏమిటి?',           label: '⚖️ కోర్టు స్టే' },
      { q: 'SIA హాని గ్రస్తుల ఆడిట్',                    label: '👥 SIA కుటుంబాలు' },
      { q: 'గుజరాత్ మరియు పంజాబ్‌లో కారిడార్లు వెతకండి', label: '🔍 కారిడార్ శోధన' },
    ],
    voiceOn:  'వాయిస్ నేరేషన్ ప్రారంభమైంది. నేను సమాధానాలు పోలుస్తాను.',
    voiceOnPhonetic: 'Voice narration praarambhamaindi. Nenu samaadhaanaalu polusthaanu.',
    namePlaceholder: 'మీ పేరు నమోదు చేయండి (ఉదా. శుభి / పౌరుడు / అధికారి)',
    startBtn: 'సహాయకురాలిని ప్రారంభించు →',
  },
};

/* ─── Localized Responses for Non-English Languages (hi-IN, pa-IN, ta-IN, mr-IN, te-IN) ─── */
const NICCI_RESPONSES = {
  'hi-IN': {
    'BOTTLENECK_OPTIMIZATION': {
      title: "कॉरिडोर कब्ज़ा रुकावट एवं पीसीआई अनलॉक विश्लेषण",
      direct_answer: "बेंगलुरु-चेन्नई पैकेज IV पर वर्तमान में भौतिक निरंतरता सूचकांक (PCI) 41.7% है। किमी 5.0 से 6.5 पर पार्सल P-118 के कारण कार्य रुका हुआ है। इस एक पार्सल के विवाद का समाधान होने से +5.00 किमी का निरंतर निर्माण रास्ता खुल जाएगा और पीसीआई 83.3% हो जाएगी।",
      spoken_phonetic: "Bengaluru-Chennai Package 4 par vartamaan mein bhautik nirantarata soochkaank P. C. I. 41.7% hai. Kilo-metre 5.0 se 6.5 par parcel P 118 ke kaaran kaarya ruka hua hai. Is ek parcel ke vivad ka samadhan hone se 5.00 kilo-metre ka nirantar nirmaan raasta khul jaayega aur P. C. I. 83.3% ho jaayegi.",
      statutory_authority: "भूमि अधिग्रहण कानून 2013 धारा 38 (कब्ज़े से पूर्व पूर्ण मुआवज़ा अनिवार्य); राष्ट्रीय राजमार्ग अधिनियम 1956 धारा 3D",
      category_tag: "रुकावट निवारण (PCI)",
      verified_tag: "✓ सत्यापित",
      actions: [
        { label: "⚡ निरंतरता सिम्युलेटर चलाएं", action: "SIMULATE_UNLOCK" },
        { label: "📍 P-118 जियोटैग प्रमाण देखें", action: "OPEN_PROOF_P118", sec: true }
      ]
    },
    'LEGAL_LITIGATION': {
      title: "न्यायालय स्थगन आदेश एवं विधिक स्थिति ऑडिट",
      direct_answer: "कर्नाटक उच्च न्यायालय की रिट याचिका संख्या 4021/2023 (सुरेश कुमार बनाम राज्य व NHAI) के अंतर्गत पार्सल P-118 (किमी 5.0 - 6.5) पर न्यायिक रोक लागू है। यह रोक उत्तराधिकार विवाद एवं राजस्व अभिलेख (10,000 वर्ग मी) व कैडस्ट्रल सर्वे (11,500 वर्ग मी) के बीच 15% विसंगति के कारण लगी है।",
      spoken_phonetic: "Karnataka uchha nyayalaya ki writ petition sankhya 4021 of 2023 ke antargat parcel P 118 par nyayik rok laagu hai. Yeh rok uttaradhikar vivad evam revenue record aur cadastral survey ke beech 15 pratishat visangati ke kaaran lagi hai.",
      statutory_authority: "भारतीय संविधान अनुच्छेद 226; राष्ट्रीय राजमार्ग अधिनियम 1956 धारा 3C/3D",
      category_tag: "न्यायालय वाद (LITIGATION)",
      verified_tag: "✓ प्रमाणित आदेश",
      actions: [
        { label: "⚖️ उच्च न्यायालय WP-4021/2023 आदेश देखें", action: "OPEN_CURRENT_PROOF" }
      ]
    },
    'SIA_SOCIAL_SAFEGUARD': {
      title: "SIA सामाजिक सुरक्षा एवं नियम-4 अनुपालन ऑडिट",
      direct_answer: "बेंगलुरु-चेन्नई पैकेज IV के सामाजिक प्रभाव आकलन (SIA) में 10 परिवारों का सर्वेक्षण किया गया। जहाँ 6 भू-स्वामियों को धारा 23 अवार्ड में शामिल किया गया है, वहीं 4 आजीविका-निर्भर असुरक्षित परिवार (HH-7 से HH-10) मसौदा अवार्ड में छूट गए थे। धरती नियम-4 के तहत असुरक्षित नागरिकों की सुरक्षा हेतु कब्ज़ा हस्तांतरण पर रोक लगाई गई है।",
      spoken_phonetic: "Bengaluru-Chennai Package 4 ke samajik prabhav aakalan mein 10 parivaaron ka survey kiya gaya. Jahaan 6 bhoo-swamiyon ko Section 23 award mein shaamil kiya gaya hai, vahin 4 ajeevika-nirbhar asurakshit parivaar draft award mein chhoot gaye the. Dharti Niyam 4 ke tehat kabza hastantaran par rok lagayi gayi hai.",
      statutory_authority: "भूमि अधिग्रहण कानून 2013 धारा 16 एवं धारा 31 (पुनर्वास एवं पुनर्स्थापन योजना); धरती नियम 4",
      category_tag: "सामाजिक सुरक्षा (SIA)",
      verified_tag: "✓ सुरक्षा कवच",
      actions: [
        { label: "👥 SIA सत्यापन डॉसियर देखें", action: "SWITCH_PROJECT_TRACKER" }
      ]
    },
    'EVIDENCE_GATE_INTEGRITY': {
      title: "7-सूत्रीय साक्ष्य गेट एवं विसंगति क्वारंटीन",
      direct_answer: "दिल्ली-अमृतसर-कटरा (NE-5) पर प्रस्ताव EC24B012PB109231 को 7-सूत्रीय साक्ष्य इंजन द्वारा क्वारंटीन किया गया है क्योंकि वन डायवर्जन क्षेत्र 52.4 हेक्टेयर से सीधे 5,240 हेक्टेयर (100 गुना वृद्धि) दर्ज हुआ था। गलत मुआवज़ा भुगतान रोकने के लिए ऑटोमेटेड सर्किट ब्रेकर सक्रिय किया गया है।",
      spoken_phonetic: "Delhi-Amritsar-Katra expressway par prastaav ko 7-sootriye saakshya engine dwara quarantine kiya gaya hai, kyonki forest diversion area 52.4 hectare se seedhe 5,240 hectare darj hua tha. Automated circuit breaker sakriya kiya gaya hai.",
      statutory_authority: "धरती 7-सूत्रीय साक्ष्य गेट (नियम 5: क्षेत्रफल सीमा सुसंगतता; नियम 1: अधिकृत स्रोत)",
      category_tag: "साक्ष्य सत्यापन",
      verified_tag: "✓ क्वारंटीन सक्रिय",
      actions: [
        { label: "🛡️ साक्ष्य सत्यापन गेट देखें", action: "SWITCH_PROJECT_TRACKER" }
      ]
    },
    'GEOTAGGED_DOCUMENT_PROOF': {
      title: "आधिकारिक जियोटैग्ड दस्तावेज प्रमाण एवं सीमा",
      direct_answer: "कुंदाना गाँव में पार्सल P-118 का जियोटैग्ड सर्वे प्रमाण DGPS निर्देशांक 13.2410° N, 77.6812° E पर सत्यापित है। सड़क परिवहन मंत्रालय के क्षेत्रीय कार्यालय द्वारा स्टेज-1 वन मंज़ूरी पत्र जारी किया गया है, जो RFC 6234 SHA-256 डिजिटल सील द्वारा प्रमाणित है।",
      spoken_phonetic: "Kundana gaon mein parcel P 118 ka geotagged survey pramaan D. G. P. S. coordinates 13.2410 North, 77.6812 East par satyapit hai. Sadak Parivahan Mantralaya dwara Stage-1 forest clearance patra jari kiya gaya hai jo SHA-256 digital seal dwara pramanit hai.",
      statutory_authority: "भूमि अधिग्रहण कानून 2013 धारा 38 एवं वन संरक्षण अधिनियम 1980",
      category_tag: "जियोटैग प्रमाण",
      verified_tag: "✓ SHA-256 सील",
      actions: [
        { label: "📜 आधिकारिक जियोटैग प्रमाण खोलें", action: "OPEN_CURRENT_PROOF" },
        { label: "🗺️ GIS कॉरिडोर मैप देखें", action: "SWITCH_GIS_MAP", sec: true }
      ]
    },
    'FEDERATED_SCRAPERS': {
      title: "15-पोर्टल एकीकृत डेटा स्क्रैपर हब",
      direct_answer: "धरती मंच 15 राज्यों के भूमि रिकॉर्ड पोर्टल (भूमि कर्नाटक, AnyRoR गुजरात, PLRS पंजाब, भूलेख यूपी), ई-कोर्ट्स वाद पंजी एवं भूमिराशि से एक साथ डेटा प्राप्त करता है। सभी 6 राष्ट्रीय कॉरिडोर वास्तविक समय में समकालिक हैं।",
      spoken_phonetic: "Dharti manch 15 rajyon ke bhoomi record portal, e-Courts vaad panji evam BhoomiRashi se ek saath data praapt karta hai. Sabhi 6 rashtriya corridor real-time mein samakalik hain.",
      statutory_authority: "डिजिटल इंडिया भूमि अभिलेख आधुनिकीकरण कार्यक्रम (DILRMP) एवं भूमिराशि",
      category_tag: "एकीकृत स्क्रैपर",
      verified_tag: "✓ रीयल-टाइम सिंक",
      actions: [
        { label: "⚡ 15-पोर्टल समवर्ती स्क्रैप चलाएं", action: "RUN_CONCURRENT_SCRAPE" },
        { label: "🏛️ स्क्रैपर हब देखें", action: "SCROLL_SCRAPER_HUB", sec: true }
      ]
    },
    'GENERAL_INQUIRY': {
      title: "धरती वैधानिक मूल्यांकन",
      direct_answer: "धरती भारत का राष्ट्रीय भूमि अधिग्रहण एवं अवसंरचना नियंत्रण मंच है, जो धारा 3A से 3G तक की वैधानिक प्रक्रियाओं, 2013 अधिनियम के मुआवज़ा गणित एवं न्यायालयी स्टे की रीयल-टाइम निगरानी करता है।",
      spoken_phonetic: "Dharti Bharat ka rashtriya bhoomi adhigrahan evam avasanrachna niyantran manch hai, jo Section 3A se 3G tak ki vaidhanik prakriyaon aur adalat stay ki real-time nigrani karta hai.",
      statutory_authority: "भूमि अधिग्रहण कानून 2013 एवं राष्ट्रीय राजमार्ग अधिनियम 1956",
      category_tag: "कंट्रोल प्लेन",
      verified_tag: "✓ अधिकृत",
      actions: [
        { label: "🏛️ प्रोजेक्ट ट्रैकर देखें", action: "SWITCH_PROJECT_TRACKER" }
      ]
    }
  },
  'pa-IN': {
    'BOTTLENECK_OPTIMIZATION': {
      title: "ਕੌਰੀਡੋਰ ਕਬਜ਼ਾ ਰੁਕਾਵਟ ਅਤੇ PCI ਅਨਲੌਕ ਆਡਿਟ",
      direct_answer: "ਬੈਂਗਲੁਰੂ-ਚੇਨਈ ਪੈਕੇਜ IV ਵਿੱਚ ਭੌਤਿਕ ਨਿਰੰਤਰਤਾ ਸੂਚਕਾਂਕ (PCI) ਇਸ ਵੇਲੇ 41.7% ਹੈ। ਕਿਲੋਮੀਟਰ 5.0 ਤੋਂ 6.5 ਤੱਕ ਪਾਰਸਲ P-118 ਕਾਰਨ ਕੰਮ ਰੁਕਿਆ ਹੋਇਆ ਹੈ। ਇਸ ਇੱਕ ਪਾਰਸਲ ਦੇ ਨਿਪਟਾਰੇ ਨਾਲ +5.00 ਕਿਲੋਮੀਟਰ ਦਾ ਲਗਾਤਾਰ ਨਿਰਮਾਣ ਰਸਤਾ ਖੁੱਲ੍ਹ ਜਾਵੇਗਾ ਅਤੇ PCI ਵਧ ਕੇ 83.3% ਹੋ ਜਾਵੇਗਾ।",
      spoken_phonetic: "Bengaluru-Chennai package 4 vich bhautik nirantarta soochak P. C. I. is vele 41.7% hai. Kilometre 5.0 ton 6.5 tak parcel P 118 kaaran kamm rukia hoia hai. Is ikk parcel de nipatare naal panj kilometre da lagataar nirmaan rasta khull jaavega ate P. C. I. vadh ke 83.3% ho jaavega.",
      statutory_authority: "ਜ਼ਮੀਨ ਪ੍ਰਾਪਤੀ ਕਾਨੂੰਨ 2013 ਧਾਰਾ 38 (ਕਬਜ਼ੇ ਤੋਂ ਪਹਿਲਾਂ ਪੂਰਾ ਮੁਆਵਜ਼ਾ ਲਾਜ਼ਮੀ); ਕੌਮੀ ਰਾਜਮਾਰਗ ਐਕਟ 1956 ਧਾਰਾ 3D",
      category_tag: "ਰੁਕਾਵਟ ਨਿਵਾਰਨ (PCI)",
      verified_tag: "✓ ਪ੍ਰਮਾਣਿਤ",
      actions: [
        { label: "⚡ ਨਿਰੰਤਰਤਾ ਸਿਮੂਲੇਟਰ ਚਲਾਓ", action: "SIMULATE_UNLOCK" },
        { label: "📍 P-118 ਜੀਓਟੈਗ ਸਬੂਤ ਵੇਖੋ", action: "OPEN_PROOF_P118", sec: true }
      ]
    },
    'LEGAL_LITIGATION': {
      title: "ਅਦਾਲਤੀ ਸਟੇਅ ਹੁਕਮ ਅਤੇ ਕਾਨੂੰਨੀ ਸਥਿਤੀ ਆਡਿਟ",
      direct_answer: "ਕਰਨਾਟਕ ਹਾਈ ਕੋਰਟ ਦੀ ਰਿੱਟ ਪਟੀਸ਼ਨ ਨੰਬਰ 4021/2023 (ਸੁਰੇਸ਼ ਕੁਮਾਰ ਬਨਾਮ ਸਰਕਾਰ ਅਤੇ NHAI) ਅਧੀਨ ਪਾਰਸਲ P-118 (ਕਿਲੋਮੀਟਰ 5.0 - 6.5) 'ਤੇ ਅਦਾਲਤੀ ਰੋਕ ਲੱਗੀ ਹੋਈ ਹੈ। ਇਹ ਰੋਕ ਮਾਲਕੀ ਵਿਵਾਦ ਅਤੇ ਰਿਕਾਰਡ ਆਫ਼ ਰਾਈਟਸ (10,000 ਵਰਗ ਮੀਟਰ) ਤੇ ਕੈਡਾਸਟ੍ਰਲ ਸਰਵੇਖਣ (11,500 ਵਰਗ ਮੀਟਰ) ਵਿਚਕਾਰ 15% ਫ਼ਰਕ ਕਾਰਨ ਦਿੱਤੀ ਗਈ ਹੈ।",
      spoken_phonetic: "Karnataka High Court di writ petition 4021 of 2023 adheen parcel P 118 te adalti rok laggi hoi hai. Eh rok malki vivaad ate revenue record ate cadastral survey vichkaar 15% farak kaaran ditti gayi hai.",
      statutory_authority: "ਭਾਰਤੀ ਸੰਵਿਧਾਨ ਧਾਰਾ 226; ਕੌਮੀ ਰਾਜਮਾਰਗ ਐਕਟ 1956 ਧਾਰਾ 3C/3D",
      category_tag: "ਅਦਾਲਤੀ ਕੇਸ",
      verified_tag: "✓ ਸਟੇਅ ਆਰਡਰ",
      actions: [
        { label: "⚖️ ਹਾਈ ਕੋਰਟ WP-4021/2023 ਆਰਡਰ ਵੇਖੋ", action: "OPEN_CURRENT_PROOF" }
      ]
    },
    'SIA_SOCIAL_SAFEGUARD': {
      title: "SIA ਸਮਾਜਿਕ ਸੁਰੱਖਿਆ ਅਤੇ ਨਿਯਮ-4 ਪਾਲਣਾ ਆਡਿਟ",
      direct_answer: "ਬੈਂਗਲੁਰੂ-ਚੇਨਈ ਪੈਕੇਜ IV ਦੇ ਸਮਾਜਿਕ ਪ੍ਰਭਾਵ ਮੁਲਾਂਕਣ (SIA) ਵਿੱਚ 10 ਪਰਿਵਾਰਾਂ ਦਾ ਸਰਵੇਖਣ ਕੀਤਾ ਗਿਆ। ਜਿੱਥੇ 6 ਜ਼ਮੀਨ ਮਾਲਕਾਂ ਨੂੰ ਧਾਰਾ 23 ਐਵਾਰਡ ਵਿੱਚ ਸ਼ਾਮਲ ਕੀਤਾ ਗਿਆ ਹੈ, ਉੱਥੇ 4 ਰੋਜ਼ੀ-ਰੋਟੀ ਨਿਰਭਰ ਅਸੁਰੱਖਿਅਤ ਪਰਿਵਾਰ (HH-7 ਤੋਂ HH-10) ਡਰਾਫਟ ਐਵਾਰਡ ਵਿੱਚ ਸ਼ਾਮਲ ਨਹੀਂ ਸਨ। ਧਰਤੀ ਨਿਯਮ-4 ਤਹਿਤ ਅਸੁਰੱਖਿਅਤ ਨਾਗਰਿਕਾਂ ਦੀ ਰੱਖਿਆ ਲਈ ਕਬਜ਼ਾ ਸੌਂਪਣ 'ਤੇ ਰੋਕ ਲਗਾਈ ਗਈ ਹੈ।",
      spoken_phonetic: "Bengaluru-Chennai package 4 de samaajik prabhaav mulankan vich 10 parivaaraan da survey kita gaya. Jithe 6 zameen malkaanoo Section 23 award vich shaamal kita gaya hai, uthe 4 asurakhit parivaar chhut gaye san. Dharti niyam 4 tehat kabza saunpan te rok lagayi gayi hai.",
      statutory_authority: "ਜ਼ਮੀਨ ਪ੍ਰਾਪਤੀ ਕਾਨੂੰਨ 2013 ਧਾਰਾ 16 ਅਤੇ ਧਾਰਾ 31 (ਮੁੜ-ਵਸੇਬਾ ਅਤੇ ਮੁੜ-ਸਥਾਪਨਾ ਯੋਜਨਾ); ਧਰਤੀ ਨਿਯਮ 4",
      category_tag: "ਸਮਾਜਿਕ ਸੁਰੱਖਿਆ (SIA)",
      verified_tag: "✓ ਸੁਰੱਖਿਆ ਕਵਚ",
      actions: [
        { label: "👥 SIA ਦਸਤਾਵੇਜ਼ ਵੇਖੋ", action: "SWITCH_PROJECT_TRACKER" }
      ]
    },
    'EVIDENCE_GATE_INTEGRITY': {
      title: "7-ਨਿਯਮੀ ਸਬੂਤ ਗੇਟ ਅਤੇ ਅਸੰਗਤਤਾ ਕੁਆਰੰਟੀਨ",
      direct_answer: "ਦਿੱਲੀ-ਅੰਮ੍ਰਿਤਸਰ-ਕਟੜਾ (NE-5) 'ਤੇ ਤਜਵੀਜ਼ EC24B012PB109231 ਨੂੰ 7-ਨਿਯਮੀ ਸਬੂਤ ਇੰਜਣ ਦੁਆਰਾ ਕੁਆਰੰਟੀਨ ਕੀਤਾ ਗਿਆ ਹੈ ਕਿਉਂਕਿ ਜੰਗਲਾਤ ਖੇਤਰ 52.4 ਹੈਕਟੇਅਰ ਤੋਂ ਸਿੱਧਾ 5,240 ਹੈਕਟੇਅਰ (100 ਗੁਣਾ ਵਾਧਾ) ਹੋ ਗਿਆ ਸੀ। ਗ਼ਲਤ ਮੁਆਵਜ਼ਾ ਰੋਕਣ ਲਈ ਆਟੋਮੈਟਿਕ ਸਰਕਟ ਬ੍ਰੇਕਰ ਲਗਾਇਆ ਗਿਆ ਹੈ।",
      spoken_phonetic: "Delhi-Amritsar-Katra te tajveez noo saat niyam saboot engine dwaara quarantine kita gaya hai, kyonki forest area 52.4 hectare ton sidha 5,240 hectare darj hoia si. Galat muaavza rokan layi automated circuit breaker lagaya gaya hai.",
      statutory_authority: "ਧਰਤੀ 7-ਨਿਯਮੀ ਸਬੂਤ ਗੇਟ (ਨਿਯਮ 5: ਰਕਬਾ ਸੀਮਾ ਜਾਂਚ; ਨਿਯਮ 1: ਅਧਿਕਾਰਤ ਸਰੋਤ)",
      category_tag: "ਸਬੂਤ ਜਾਂਚ",
      verified_tag: "✓ ਕੁਆਰੰਟੀਨ",
      actions: [
        { label: "🛡️ ਕੁਆਰੰਟੀਨ ਸਬੂਤ ਵੇਖੋ", action: "SWITCH_PROJECT_TRACKER" }
      ]
    },
    'GEOTAGGED_DOCUMENT_PROOF': {
      title: "ਅਧਿਕਾਰਤ ਜੀਓਟੈਗਡ ਦਸਤਾਵੇਜ਼ ਸਬੂਤ ਅਤੇ ਸੀਮਾ",
      direct_answer: "ਕੁੰਦਨਾ ਪਿੰਡ ਵਿੱਚ ਪਾਰਸਲ P-118 ਦਾ ਜੀਓਟੈਗਡ ਸਰਵੇਖਣ ਸਬੂਤ DGPS ਨਿਰਦੇਸ਼ਾਂਕ 13.2410° N, 77.6812° E 'ਤੇ ਤਸਦੀਕ ਕੀਤਾ ਗਿਆ ਹੈ। ਸੜਕੀ ਆਵਾਜਾਈ ਮੰਤਰਾਲੇ ਦੇ ਖੇਤਰੀ ਦਫ਼ਤਰ ਵੱਲੋਂ ਸਟੇਜ-1 ਜੰਗਲਾਤ ਪ੍ਰਵਾਨਗੀ ਪੱਤਰ ਜਾਰੀ ਕੀਤਾ ਗਿਆ ਹੈ, ਜੋ RFC 6234 SHA-256 ਡਿਜੀਟਲ ਸੀਲ ਦੁਆਰਾ ਸੁਰੱਖਿਅਤ ਹੈ।",
      spoken_phonetic: "Kundana pind vich parcel P 118 da geotagged survey saboot D. G. P. S. coordinates 13.2410 North, 77.6812 East te tasdeeq kita gaya hai. MoRTH vallon Stage-1 forest clearance patra jaari kita gaya hai jo SHA-256 digital seal dwaara surakhit hai.",
      statutory_authority: "ਜ਼ਮੀਨ ਪ੍ਰਾਪਤੀ ਕਾਨੂੰਨ 2013 ਧਾਰਾ 38 ਅਤੇ ਜੰਗਲਾਤ ਸੁਰੱਖਿਆ ਐਕਟ 1980",
      category_tag: "ਜੀਓਟੈਗ ਸਬੂਤ",
      verified_tag: "✓ SHA-256 ਸੀਲ",
      actions: [
        { label: "📜 ਅਧਿਕਾਰਤ ਜੀਓਟੈਗ ਸਬੂਤ ਖੋਲ੍ਹੋ", action: "OPEN_CURRENT_PROOF" },
        { label: "🗺️ GIS ਕੌਰੀਡੋਰ ਨਕਸ਼ਾ ਵੇਖੋ", action: "SWITCH_GIS_MAP", sec: true }
      ]
    },
    'FEDERATED_SCRAPERS': {
      title: "15-ਪੋਰਟਲ ਏਕੀਕ੍ਰਿਤ ਡਾਟਾ ਸਕ੍ਰੈਪਰ ਹੱਬ",
      direct_answer: "ਧਰਤੀ ਪਲੇਟਫਾਰਮ 15 ਰਾਜਾਂ ਦੇ ਜ਼ਮੀਨੀ ਰਿਕਾਰਡ ਪੋਰਟਲਾਂ (ਪੀ.ਐਲ.ਆਰ.ਐਸ ਪੰਜਾਬ, ਭੂਮੀ ਕਰਨਾਟਕ, AnyRoR ਗੁਜਰਾਤ, ਭੂਲੇਖ ਯੂ.ਪੀ.), ਈ-ਕੋਰਟਸ ਅਤੇ ਭੂਮੀਰਾਸ਼ੀ ਤੋਂ ਲਗਾਤਾਰ ਡਾਟਾ ਪ੍ਰਾਪਤ ਕਰਦਾ ਹੈ। ਸਾਰੇ 6 ਕੌਮੀ ਕੌਰੀਡੋਰ ਰੀਅਲ-ਟਾਈਮ ਵਿੱਚ ਅੱਪਡੇਟ ਹਨ।",
      spoken_phonetic: "Dharti platform 15 raajaan de zameeni record portalaan, e-Courts ate BhoomiRashi ton lagataar data praapt karda hai. Saare 6 rashtriya corridor real-time vich update han.",
      statutory_authority: "ਡਿਜੀਟਲ ਇੰਡੀਆ ਜ਼ਮੀਨੀ ਰਿਕਾਰਡ ਆਧੁਨਿਕੀਕਰਨ ਪ੍ਰੋਗਰਾਮ (DILRMP) ਅਤੇ ਭੂਮੀਰਾਸ਼ੀ",
      category_tag: "ਏਕੀਕ੍ਰਿਤ ਸਕ੍ਰੈਪਰ",
      verified_tag: "✓ ਰੀਅਲ-ਟਾਈਮ",
      actions: [
        { label: "⚡ 15-ਪੋਰਟਲ ਸਕ੍ਰੈਪ ਚਲਾਓ", action: "RUN_CONCURRENT_SCRAPE" },
        { label: "🏛️ ਸਕ੍ਰੈਪਰ ਹੱਬ ਵੇਖੋ", action: "SCROLL_SCRAPER_HUB", sec: true }
      ]
    },
    'GENERAL_INQUIRY': {
      title: "ਧਰਤੀ ਕਾਨੂੰਨੀ ਮੁਲਾਂਕਣ",
      direct_answer: "ਧਰਤੀ ਭਾਰਤ ਦਾ ਕੌਮੀ ਜ਼ਮੀਨ ਪ੍ਰਾਪਤੀ ਅਤੇ ਬੁਨਿਆਦੀ ਢਾਂਚਾ ਕੰਟਰੋਲ ਪਲੇਨ ਹੈ, ਜੋ ਧਾਰਾ 3A ਤੋਂ 3G ਤੱਕ ਦੀਆਂ ਕਾਨੂੰਨੀ ਪ੍ਰਕਿਰਿਆਵਾਂ, 2013 ਐਕਟ ਦੇ ਮੁਆਵਜ਼ਾ ਗਣਿਤ ਅਤੇ ਅਦਾਲਤੀ ਸਟੇਅ ਦੀ ਰੀਅਲ-ਟਾਈਮ ਨਿਗਰਾਨੀ ਕਰਦਾ ਹੈ।",
      spoken_phonetic: "Dharti Bharat da rashtriya zameen praapti ate buniyaadi dhaancha control plane hai, jo Section 3A ton 3G tak di kanooni prakriya ate court stay di nigrani karda hai.",
      statutory_authority: "ਜ਼ਮੀਨ ਪ੍ਰਾਪਤੀ ਕਾਨੂੰਨ 2013 ਅਤੇ ਕੌਮੀ ਰਾਜਮਾਰਗ ਐਕਟ 1956",
      category_tag: "ਕੰਟਰੋਲ ਪਲੇਨ",
      verified_tag: "✓ ਅਧਿਕਾਰਤ",
      actions: [
        { label: "🏛️ ਪ੍ਰੋਜੈਕਟ ਟਰੈਕਰ ਵੇਖੋ", action: "SWITCH_PROJECT_TRACKER" }
      ]
    }
  },
  'ta-IN': {
    'BOTTLENECK_OPTIMIZATION': {
      title: "நெடுஞ்சாலை கையகப்படுத்தல் தடை & PCI திறப்பு ஆய்வு",
      direct_answer: "பெங்களூரு-சென்னை நெடுஞ்சாலை தொகுப்பு IV இல் தொடர்ச்சி குறியீடு (PCI) தற்போது 41.7% ஆக உள்ளது. கி.மீ 5.0 முதல் 6.5 வரை சர்வே எண் P-118 காரணமாக பணிகள் முடங்கியுள்ளன. இந்த ஒரு நிலப்பகுதியை தீர்ப்பதன் மூலம் +5.00 கி.மீ தொடர் கட்டுமான பாதை திறக்கப்பட்டு PCI 83.3% ஆக உயரும்.",
      spoken_phonetic: "Bengaluru-Chennai nedunjaalai thoguppu 4 il thodarchi kureeyeeddu P. C. I. tharpoadhu 41.7% aaga ulladhu. Kilo-meettar 5.0 mudhal 6.5 varai survey en P 118 kaaranamaaga panigal mudangiyullana. Indha oru nilappagudhiyai theerppadhan moolam 5.00 kilo-meettar thodar kattumaana paadhai thirakkappattu P. C. I. 83.3% aaga uyarum.",
      statutory_authority: "நிலம் கையகப்படுத்தல் சட்டம் 2013 பிரிவு 38; தேசிய நெடுஞ்சாலைகள் சட்டம் 1956 பிரிவு 3D",
      category_tag: "தடை தீர்வு (PCI)",
      verified_tag: "✓ சரிபார்க்கப்பட்டது",
      actions: [
        { label: "⚡ தொடர்ச்சி சிமுலேட்டர் இயக்கு", action: "SIMULATE_UNLOCK" },
        { label: "📍 P-118 புவிசார் சான்று காண்", action: "OPEN_PROOF_P118", sec: true }
      ]
    },
    'LEGAL_LITIGATION': {
      title: "நீதிமன்ற இடைக்கால தடை & சட்ட ஆய்வு",
      direct_answer: "கர்நாடக உயர்நீதிமன்ற ரிட் மனு 4021/2023 கீழ் சர்வே எண் P-118 இல் நீதிமன்ற தடை அமலில் உள்ளது. பட்டா உரிமை சர்ச்சை மற்றும் நில அளவீட்டில் 15% பரப்பளவு வேறுபாடு காரணமாக இந்த தடை உத்தரவு பிறப்பிக்கப்பட்டுள்ளது.",
      spoken_phonetic: "Karnataka uyar needhimandram writ manu 4021 of 2023 keezh survey en P 118 il needhimandra thadai amallil ulladhu. Patta urimai sarchai matrum nila alaveettil 15% parappalavu vaerupaadu kaaranamaaga indha thadai utharavu pirapikkappattulladhu.",
      statutory_authority: "இந்திய அரசியலமைப்பு பிரிவு 226; தேசிய நெடுஞ்சாலைகள் சட்டம் 1956 பிரிவு 3C/3D",
      category_tag: "நீதிமன்ற வழக்கு",
      verified_tag: "✓ தடை ஆணை",
      actions: [
        { label: "⚖️ உயர்நீதிமன்ற WP-4021/2023 ஆணை காண்", action: "OPEN_CURRENT_PROOF" }
      ]
    },
    'SIA_SOCIAL_SAFEGUARD': {
      title: "SIA சமூக பாதுகாப்பு மற்றும் விதி-4 தணிக்கை",
      direct_answer: "பெங்களூரு-சென்னை நெடுஞ்சாலைக்கான சமூக தாக்க மதிப்பீட்டில் (SIA) 10 குடும்பங்கள் ஆய்வு செய்யப்பட்டன. இதில் 6 பட்டாதாரர்கள் இழப்பீட்டு பட்டியலில் உள்ள நிலையில், வாழ்வாதாரத்தை மட்டுமே நம்பியுள்ள 4 எளிய குடும்பங்கள் (HH-7 முதல் HH-10) விடுபட்டுள்ளன. விதி 4 இன் கீழ் எளிய மக்களை பாதுகாக்க நிலம் கையகப்படுத்துதல் தற்காலிகமாக நிறுத்தப்பட்டுள்ளது.",
      spoken_phonetic: "Bengaluru-Chennai nedunjaalaikkaana samooga thaakka madhippeeddil 10 kudumbangal aayvu seyyappattana. Idhil 6 pattaadhaarangal izhappeeddu pattiyallil ulla nilaiyil, 4 eliya kudumbangal vidupattullana. Vidhi 4 keezh eliya makkalai paadhukaakka nilam kaiyagappaduthal nirutthappattulladhu.",
      statutory_authority: "நிலம் கையகப்படுத்தல் சட்டம் 2013 பிரிவு 16 & 31; தர்த்தி விதி 4",
      category_tag: "சமூக பாதுகாப்பு",
      verified_tag: "✓ பாதுகாப்பு கவசம்",
      actions: [
        { label: "👥 SIA ஆவணங்கள் காண்", action: "SWITCH_PROJECT_TRACKER" }
      ]
    },
    'EVIDENCE_GATE_INTEGRITY': {
      title: "7-விதி சான்று சரிபார்ப்பு & முரண்பாடு தனிமைப்படுத்தல்",
      direct_answer: "டெல்லி-அமிர்தசரஸ் நெடுஞ்சாலையில் முன்மொழிவு EC24B012PB109231 இல் காடு பயன்பாட்டு பரப்பு 52.4 ஹெக்டேரிலிருந்து 5,240 ஹெக்டேராக (100 மடங்கு) தவறாக பதிவானதால் கணினி தானாகவே இழப்பீட்டு விடுவிப்பை நிறுத்தியுள்ளது.",
      spoken_phonetic: "Delhi-Amritsar nedunjaalaiyil kaadu payanpaattu parappu 52.4 hectare il irundhu 5,240 hectare aaga thavaraaga padhivaana kaaranathaal kanini thaanagavae izhappeeddu viduvippai nirutthiyulladhu.",
      statutory_authority: "தர்த்தி 7-விதி சரிபார்ப்பு முறை",
      category_tag: "சான்று சரிபார்ப்பு",
      verified_tag: "✓ தனிமைப்படுத்தப்பட்டது",
      actions: [
        { label: "🛡️ சரிபார்ப்பு நிலை காண்", action: "SWITCH_PROJECT_TRACKER" }
      ]
    },
    'GEOTAGGED_DOCUMENT_PROOF': {
      title: "அதிகாரப்பூர்வ புவிசார் சான்று & எல்லை",
      direct_answer: "குந்தனா கிராமத்தில் சர்வே எண் P-118 க்கான DGPS அட்சரேகை 13.2410° N, 77.6812° E இல் உறுதி செய்யப்பட்டுள்ளது. சாலை போக்குவரத்து அமைச்சகத்தின் முதற்கட்ட வன அனுமதி கடிதம் RFC 6234 SHA-256 டிஜிட்டல் முத்திரையுடன் இணைக்கப்பட்டுள்ளது.",
      spoken_phonetic: "Kundana kiraamatthil survey en P 118 kkaana D. G. P. S. coordinates 13.2410 North, 77.6812 East il urudhi seyyappattulladhu. Saalai pokkuvaratthu amaichagatthin mudharkatta vana anumadhi kadidham SHA-256 digital mutthirayudan inaikka-pattulladhu.",
      statutory_authority: "நிலம் கையகப்படுத்தல் சட்டம் 2013 பிரிவு 38",
      category_tag: "புவிசார் சான்று",
      verified_tag: "✓ SHA-256 முத்திரை",
      actions: [
        { label: "📜 அதிகாரப்பூர்வ சான்று திற", action: "OPEN_CURRENT_PROOF" },
        { label: "🗺️ GIS வரைபடம் காண்", action: "SWITCH_GIS_MAP", sec: true }
      ]
    },
    'FEDERATED_SCRAPERS': {
      title: "15 மாநில நில தகவல் மைய ஒருங்கிணைப்பு",
      direct_answer: "தர்த்தி தளம் 15 மாநிலங்களின் நில பதிவேடுகள் (பூமி கர்நாடகா, குஜராத், பஞ்சாப், உ.பி), நீதிமன்ற பதிவுகள் மற்றும் பூமி ராசி தளத்துடன் உடனுக்குடன் இணைந்து 6 தேசிய நெடுஞ்சாலைகளை கண்காணிக்கிறது.",
      spoken_phonetic: "Dharti thalam 15 maanilangalin nila padhivaedugal, needhimandra padhivugal matrum BhoomiRashi thalatthudan udanukku udan inaindhu 6 thesiya nedunjaalaigalai kankaannikkiradhu.",
      statutory_authority: "டிஜிட்டல் இந்தியா நில ஆவண நவீனமயமாக்கல் திட்டம் (DILRMP)",
      category_tag: "ஒருங்கிணைந்த மையம்",
      verified_tag: "✓ நிகழ்நேர இணைப்பு",
      actions: [
        { label: "⚡ 15-மைய தரவு எடு", action: "RUN_CONCURRENT_SCRAPE" },
        { label: "🏛️ மைய மையம் காண்", action: "SCROLL_SCRAPER_HUB", sec: true }
      ]
    },
    'GENERAL_INQUIRY': {
      title: "தர்த்தி சட்ட மதிப்பீடு",
      direct_answer: "தர்த்தி என்பது தேசிய நில கையகப்படுத்தல் மற்றும் கட்டமைப்பு கட்டுப்பாட்டு மையம். இது பிரிவு 3A முதல் 3G வரையிலான சட்ட நடைமுறைகள் மற்றும் இழப்பீட்டு கணக்கீடுகளை துல்லியமாக கண்காணிக்கிறது.",
      spoken_phonetic: "Dharti enbadhu thesiya nila kaiyagappaduthal matrum kattamaippu kattupaattu maiyam. Idhu pirivu 3A mudhal 3G varaiyilaana satta nadavadikkaigalai thulliyamaaga kankaannikkiradhu.",
      statutory_authority: "நிலம் கையகப்படுத்தல் சட்டம் 2013",
      category_tag: "கட்டுப்பாட்டு மையம்",
      verified_tag: "✓ அதிகாரப்பூர்வ",
      actions: [
        { label: "🏛️ திட்ட நிலை காண்", action: "SWITCH_PROJECT_TRACKER" }
      ]
    }
  },
  'mr-IN': {
    'BOTTLENECK_OPTIMIZATION': {
      title: "कॉरिडॉर ताबा अडथळा व PCI अनलॉक विश्लेषण",
      direct_answer: "बेंगळुरू-चेन्नई पॅकेज IV वर प्रत्यक्ष सातत्य निर्देशांक (PCI) सध्या 41.7% आहे. किमी 5.0 ते 6.5 दरम्यान पार्सल P-118 मुळे काम थांबले आहे. या एका पार्सलचा वाद सोडवल्यास +5.00 किमी सलग रस्ता मोकळा होईल आणि PCI 83.3% पर्यंत वाढेल.",
      spoken_phonetic: "Bengaluru-Chennai Package 4 var pratyaksha saatatya nirdeshank P. C. I. sadhya 41.7% aahe. Kilo-metre 5.0 te 6.5 darmiyan parcel P 118 mule kaam thamb-le aahe. Yaa eka parcel-chaa vaad sodavlyaas 5.00 kilo-metre salag rastaa mokla ho-eel aani P. C. I. 83.3% paryant vaadhel.",
      statutory_authority: "भूसंपादन कायदा 2013 कलम 38; राष्ट्रीय महामार्ग कायदा 1956 कलम 3D",
      category_tag: "अडथळा निवारण (PCI)",
      verified_tag: "✓ प्रमाणित",
      actions: [
        { label: "⚡ सातत्य सिम्युलेटर चालवा", action: "SIMULATE_UNLOCK" },
        { label: "📍 P-118 जिओटॅग पुरावा पहा", action: "OPEN_PROOF_P118", sec: true }
      ]
    },
    'LEGAL_LITIGATION': {
      title: "न्यायालयीन स्थगिती आदेश व कायदेशीर ऑडिट",
      direct_answer: "कर्नाटक उच्च न्यायालय रिट याचिका क्र. 4021/2023 अंतर्गत पार्सल P-118 वर न्यायालयीन स्थगिती लागू आहे. वारस हक्क वाद व 7/12 क्षेत्रफळ आणि मोजणी सर्वेक्षणात 15% तफावत आढळल्यामुळे हा स्थगिती आदेश देण्यात आला आहे.",
      spoken_phonetic: "Karnataka uchha nyayalay writ yaachika kramank 4021 of 2023 antargat parcel P 118 var nyayaleen sthagitee laagu aahe. Vaaras hakka vaad aani saat-baara kshetraphal va mojani sarvekshanat 15% tafavat aadhal-lyamule haa sthagitee aadesh denyat aala aahe.",
      statutory_authority: "भारतीय संविधान कलम 226; राष्ट्रीय महामार्ग कायदा 1956 कलम 3C/3D",
      category_tag: "न्यायालयीन वाद",
      verified_tag: "✓ स्थगिती आदेश",
      actions: [
        { label: "⚖️ उच्च न्यायालय WP-4021/2023 आदेश पहा", action: "OPEN_CURRENT_PROOF" }
      ]
    },
    'SIA_SOCIAL_SAFEGUARD': {
      title: "SIA सामाजिक सुरक्षा व नियम-4 अनुपालन ऑडिट",
      direct_answer: "बेंगळुरू-चेन्नई पॅकेज IV च्या सामाजिक प्रभाव मूल्यांकनात 10 कुटुंबांचे सर्वेक्षण झाले. 6 खातेदारांना कलम 23 निवाड्यात समाविष्ट केले असले तरी 4 उपजीविका अवलंबून असणारी दुर्बल कुटुंबे (HH-7 ते HH-10) वगळली गेली होती. धरती नियम-4 नुसार दुर्बल कुटुंबांच्या संरक्षणासाठी ताबा हस्तांतरणावर बंदी घालण्यात आली आहे.",
      spoken_phonetic: "Bengaluru-Chennai Package 4 chya samajik prabhav mulyankanat 10 kutumbaanché sarvekshan zhaale. Sahaa khaatedaaraanna Section 23 nivaadyaat samavishta kele asle tari 4 durbal kutumbé vagalli geli hoti. Dharti niyam 4 nusar taabaa hastantaranavar bandee ghalnyat aali aahe.",
      statutory_authority: "भूसंपादन कायदा 2013 कलम 16 व 31; धरती नियम 4",
      category_tag: "सामाजिक सुरक्षा (SIA)",
      verified_tag: "✓ सुरक्षा कवच",
      actions: [
        { label: "👥 SIA दस्तऐवज पहा", action: "SWITCH_PROJECT_TRACKER" }
      ]
    },
    'EVIDENCE_GATE_INTEGRITY': {
      title: "7-सूत्री पुरावा तपासणी व विसंगती क्वारंटाइन",
      direct_answer: "दिल्ली-अमृतसर-कटरा महामार्गावरील प्रस्ताव EC24B012PB109231 मध्ये वनक्षेत्र 52.4 हेक्टरवरून थेट 5,240 हेक्टर (100 पट वाढ) नोंदवले गेल्यामुळे प्रणालीने चुकीचे वाटप रोखण्यासाठी हा प्रस्ताव क्वारंटाइन केला आहे.",
      spoken_phonetic: "Delhi-Amritsar-Katra mahamarga-vareel prastaav EC24B012PB109231 madhye van-kshetra 52.4 hectare varun thet 5,240 hectare nondavle gelyamule pranalinee haa prastaav quarantine kela aahe.",
      statutory_authority: "धरती 7-सूत्री पुरावा प्रणाली",
      category_tag: "पुरावा पडताळणी",
      verified_tag: "✓ क्वारंटाइन",
      actions: [
        { label: "🛡️ पडताळणी स्थिती पहा", action: "SWITCH_PROJECT_TRACKER" }
      ]
    },
    'GEOTAGGED_DOCUMENT_PROOF': {
      title: "अधिकृत जिओटॅग दस्तऐवज पुरावा व सीमा",
      direct_answer: "कुंदना गावातील पार्सल P-118 चा DGPS जिओटॅग पुरावा 13.2410° N, 77.6812° E वर प्रमाणित झाला आहे. रस्ते वाहतूक मंत्रालयाचे वन मंजुरी पत्र RFC 6234 SHA-256 डिजिटल सीलसह सुरक्षित आहे.",
      spoken_phonetic: "Kundana gavaateel parcel P 118 chaa D. G. P. S. geotag purava 13.2410 North, 77.6812 East var pramaanit zhaala aahe. Raste Vaahatuk Mantralayache van manzoori patra SHA-256 digital sealsah surakshit aahe.",
      statutory_authority: "भूसंपादन कायदा 2013 कलम 38",
      category_tag: "जिओटॅग पुरावा",
      verified_tag: "✓ SHA-256 सील",
      actions: [
        { label: "📜 अधिकृत जिओटॅग पुरावा उघडा", action: "OPEN_CURRENT_PROOF" },
        { label: "🗺️ GIS कॉरिडॉर नकाशा पहा", action: "SWITCH_GIS_MAP", sec: true }
      ]
    },
    'FEDERATED_SCRAPERS': {
      title: "15-पोर्टल एकत्रित डेटा स्क्रॅपर केंद्र",
      direct_answer: "धरती प्लॅटफॉर्म 15 राज्यांचे भूमी अभिलेख (भूमी कर्नाटक, AnyRoR गुजरात, PLRS पंजाब, भूलेख यूपी), ई-कोर्ट्स व भूमीराशी पोर्टलशी रिअल-टाइममध्ये जोडलेले आहे.",
      spoken_phonetic: "Dharti platform 15 rajyanchi bhoomi abhilekh, e-Courts va BhoomiRashi portal-shee real-time madhye jodlele aahe. Sarva 6 rashtriya corridor update aahet.",
      statutory_authority: "डिजिटल इंडिया भूमी अभिलेख आधुनिकीकरण कार्यक्रम (DILRMP)",
      category_tag: "एकत्रित स्क्रॅपर",
      verified_tag: "✓ रिअल-टाइम सिंक",
      actions: [
        { label: "⚡ 15-पोर्टल स्क्रॅप चालवा", action: "RUN_CONCURRENT_SCRAPE" },
        { label: "🏛️ स्क्रॅपर केंद्र पहा", action: "SCROLL_SCRAPER_HUB", sec: true }
      ]
    },
    'GENERAL_INQUIRY': {
      title: "धरती कायदेशीर मूल्यांकन",
      direct_answer: "धरती हे राष्ट्रीय भूसंपादन व पायाभूत सुविधा नियंत्रण केंद्र आहे, जे कलम 3A ते 3G वैधानिक प्रक्रिया व 2013 कायद्यानुसार मोबदल्याची रिअल-टाइम देखरेख करते.",
      spoken_phonetic: "Dharti he rashtriya bhoosampadan va payabhoot suvidha niyantran kendra aahe, je kalam 3A te 3G vaidhanik prakriya va mobadlyachi real-time dekhrekh karte.",
      statutory_authority: "भूसंपादन कायदा 2013",
      category_tag: "नियंत्रण केंद्र",
      verified_tag: "✓ अधिकृत",
      actions: [
        { label: "🏛️ प्रकल्प स्थिती पहा", action: "SWITCH_PROJECT_TRACKER" }
      ]
    }
  },
  'te-IN': {
    'BOTTLENECK_OPTIMIZATION': {
      title: "కారిడార్ స్వాధీన అడ్డంకి & PCI అన్‌లాక్ విశ్లేషణ",
      direct_answer: "బెంగళూరు-చెన్నై ప్యాకేజీ IV లో భౌతిక నిరంతరత సూచిక (PCI) ప్రస్తుతం 41.7% గా ఉంది. కి.మీ 5.0 నుండి 6.5 వద్ద పార్సిల్ P-118 కారణంగా పనులు నిలిచిపోయాయి. ఈ ఒక్క పార్సిల్‌ను పరిష్కరించడం ద్వారా +5.00 కి.మీ నిరంతర నిర్మాణ రహదారి అందుబాటులోకి వచ్చి PCI 83.3% కి పెరుగుతుంది.",
      spoken_phonetic: "Bengaluru-Chennai package 4 lo bhouthika nirantharatha soochika P. C. I. prasthutham 41.7% gaa undi. Kilo-meeter 5.0 nundi 6.5 vadda parcel P 118 kaaranangaa panulu nilichipoyaayi. Ee okka parcel-nu parishkarinchadam dwaara 5.00 kilo-meeter niranthara nirmaana rahadari andubaatuki vachi P. C. I. 83.3% ki peruguthundi.",
      statutory_authority: "భూ సేకరణ చట్టం 2013 సెక్షన్ 38; జాతీయ రహదారుల చట్టం 1956 సెక్షన్ 3D",
      category_tag: "అడ్డంకి పరిష్కారం (PCI)",
      verified_tag: "✓ ధృవీకరించబడింది",
      actions: [
        { label: "⚡ నిరంతరత సిమ్యులేటర్ రన్ చేయండి", action: "SIMULATE_UNLOCK" },
        { label: "📍 P-118 జియోట్యాగ్ రుజువు చూడండి", action: "OPEN_PROOF_P118", sec: true }
      ]
    },
    'LEGAL_LITIGATION': {
      title: "న్యాయస్థాన స్టే ఆర్డర్లు & చట్టపరమైన ఆడిట్",
      direct_answer: "కర్ణాటక హైకోర్టు రిట్ పిటిషన్ నం. 4021/2023 కింద పార్సిల్ P-118 పై న్యాయస్థాన స్టే అమల్లో ఉంది. యాజమాన్య హక్కుల వివాదం మరియు రెవెన్యూ రికార్డులకు, సర్వే విస్తీర్ణానికి మధ్య 15% తేడా ఉండటం వల్ల ఈ స్టే ఆర్డర్ ఇవ్వబడింది.",
      spoken_phonetic: "Karnataka High Court writ petition number 4021 of 2023 kinda parcel P 118 pai nyayasthana stay amalloo undi. Yaajamaanya hakkula vivaadam mariyu revenue record-laku survey visteernaniki madhya 15% theda undatam valla ee stay order ivvabadindi.",
      statutory_authority: "భారత రాజ్యాంగం ఆర్టికల్ 226; జాతీయ రహదారుల చట్టం 1956 సెక్షన్ 3C/3D",
      category_tag: "కోర్టు కేసు",
      verified_tag: "✓ స్టే ఆర్డర్",
      actions: [
        { label: "⚖️ హైకోర్టు WP-4021/2023 ఉత్తర్వు చూడండి", action: "OPEN_CURRENT_PROOF" }
      ]
    },
    'SIA_SOCIAL_SAFEGUARD': {
      title: "SIA సామాజిక భద్రత & నియమం-4 ఆడిట్",
      direct_answer: "బెంగళూరు-చెన్నై ప్యాకేజీ IV సామాజిక ప్రభావ అంచనా (SIA) లో 10 కుటుంబాలను సర్వే చేశారు. 6 గురు భూ యజమానులకు సెక్షన్ 23 అవార్డును ఖరారు చేయగా, జీవనోపాధిపై ఆధారపడిన 4 బలహీన కుటుంబాలు (HH-7 నుండి HH-10) ముసాయిదా అవార్డులో చేర్చబడలేదు. నిబంధన 4 ప్రకారం బలహీన వర్గాల రక్షణ కోసం స్వాధీనం నిలిపివేయబడింది.",
      spoken_phonetic: "Bengaluru-Chennai package 4 samaajika prabhaava anchana lo 10 kutumbaalanu survey chesaaru. Aruguru bhoo yajamaanulaku Section 23 award-nu kharaaru cheyaga, 4 balahoona kutumbaalu draft award-lo cherchabadaledu. Niyamam 4 prakaaram swaadheenam nilipivaeyabadindi.",
      statutory_authority: "భూ సేకరణ చట్టం 2013 సెక్షన్ 16 & 31; ధర్తి నియమం 4",
      category_tag: "సామాజిక భద్రత (SIA)",
      verified_tag: "✓ రక్షణ కవచం",
      actions: [
        { label: "👥 SIA పత్రాలు చూడండి", action: "SWITCH_PROJECT_TRACKER" }
      ]
    },
    'EVIDENCE_GATE_INTEGRITY': {
      title: "7-నిబంధనల సాక్ష్య ద్వారం & లోపాల నిర్బంధం",
      direct_answer: "ఢిల్లీ-అమృత్‌సర్-కత్రా హైవేపై ప్రతిపాదన EC24B012PB109231 లో అటవీ విస్తీర్ణం 52.4 హెక్టార్ల నుండి నేరుగా 5,240 హెక్టార్లు (100 రెట్లు) గా తప్పుగా నమోదు కావడం వల్ల వ్యవస్థ స్వయంచాలకంగా నిధుల విడుదలను నిలిపివేసింది.",
      spoken_phonetic: "Delhi-Amritsar-Katra highway pai prathipaadana lo atavi visteernam 52.4 hectare nundi nerugaa 5,240 hectare gaa thappugaa namodu kaavadam valla vyavastha swayan-chaalangaa nidhula vidudalanu nilipivaesindi.",
      statutory_authority: "ధర్తి 7-నిబంధనల సాక్ష్య ద్వారం",
      category_tag: "సాక్ష్య పరిశీలన",
      verified_tag: "✓ నిర్బంధించబడింది",
      actions: [
        { label: "🛡️ పరిశీలన స్థితి చూడండి", action: "SWITCH_PROJECT_TRACKER" }
      ]
    },
    'GEOTAGGED_DOCUMENT_PROOF': {
      title: "అధికారిక జియోట్యాగ్ పత్రం & సరిహద్దు",
      direct_answer: "కుందన గ్రామంలోని పార్సిల్ P-118 కొరకు DGPS కోఆర్డినేట్స్ 13.2410° N, 77.6812° E వద్ద ధృవీకరించబడింది. రోడ్డు రవాణా మంత్రిత్వ శాఖ జారీ చేసిన ఫారెస్ట్ క్లియరెన్స్ పత్రం RFC 6234 SHA-256 డిజిటల్ సీల్‌తో భద్రపరచబడింది.",
      spoken_phonetic: "Kundana graamam-loni parcel P 118 koraku D. G. P. S. coordinates 13.2410 North, 77.6812 East vadda dhrveekarinchabadindi. Roddu Ravaana Mantrithva Shaakha jaaree chesina forest clearance pathram SHA-256 digital seal-tho bhadraparachabadindi.",
      statutory_authority: "భూ సేకరణ చట్టం 2013 సెక్షన్ 38",
      category_tag: "జియోట్యాగ్ రుజువు",
      verified_tag: "✓ SHA-256 సీల్",
      actions: [
        { label: "📜 అధికారిక పత్రం తెరవండి", action: "OPEN_CURRENT_PROOF" },
        { label: "🗺️ GIS మ్యాప్ చూడండి", action: "SWITCH_GIS_MAP", sec: true }
      ]
    },
    'FEDERATED_SCRAPERS': {
      title: "15 పోర్టల్ సమగ్ర డేటా స్క్రేపర్ హబ్",
      direct_answer: "ధర్తి ప్లాట్‌ఫారమ్ 15 రాష్ట్రాల భూ రికార్డులు (భూమి కర్ణాటక, గుజరాత్, పంజాబ్, యు.పి), ఈ-కోర్టులు మరియు భూమిరాశితో రియల్-టైమ్‌లో అనుసంధానించబడి 6 జాతీయ కారిడార్లను పర్యవేక్షిస్తుంది.",
      spoken_phonetic: "Dharti platform 15 raashtraala bhoo record-lu, e-Courts mariyu BhoomiRashi-tho real-time-lo anusamdhaaninchabadi 6 jaatheeya corridor-lanu paryavekshisthundi.",
      statutory_authority: "డిజిటల్ ఇండియా ల్యాండ్ రికార్డ్స్ ఆధునీకరణ కార్యక్రమం (DILRMP)",
      category_tag: "సమగ్ర స్క్రేపర్",
      verified_tag: "✓ రియల్-టైమ్ సింక్",
      actions: [
        { label: "⚡ 15-పోర్టల్ స్క్రేప్ రన్ చేయండి", action: "RUN_CONCURRENT_SCRAPE" },
        { label: "🏛️ స్క్రేపర్ హబ్ చూడండి", action: "SCROLL_SCRAPER_HUB", sec: true }
      ]
    },
    'GENERAL_INQUIRY': {
      title: "ధర్తి చట్టబద్ధమైన అంచనా",
      direct_answer: "ధర్తి భారతదేశపు జాతీయ భూ సేకరణ నియంత్రణ కేంద్రం, ఇది సెక్షన్ 3A నుండి 3G వరకు చట్టబద్ధమైన ప్రక్రియలను మరియు పరిహార గణనలను పర్యవేక్షిస్తుంది.",
      spoken_phonetic: "Dharti Bharatadesapu jaatheeya bhoo sekarana niyantrana kendram, idhi Section 3A nundi 3G varaku chattam-baddhamaina prakriyalanu paryavekshisthundi.",
      statutory_authority: "భూ సేకరణ చట్టం 2013",
      category_tag: "నియంత్రణ కేంద్రం",
      verified_tag: "✓ అధికారిక",
      actions: [
        { label: "🏛️ ప్రాజెక్ట్ స్థితి చూడండి", action: "SWITCH_PROJECT_TRACKER" }
      ]
    }
  }
};

/* ─── Phonetic Normalization & Transliteration for Natural Speech ────── */
function transliterateDevanagari(text) {
  if (!text) return '';
  const charMap = {
    'अ':'a','आ':'aa','इ':'i','ई':'ee','उ':'u','ऊ':'oo','ऋ':'ri','ए':'e','ऐ':'ai','ओ':'o','औ':'au',
    'क':'ka','ख':'kha','ग':'ga','घ':'gha','ङ':'nga',
    'च':'cha','छ':'chha','ज':'ja','झ':'jha','ञ':'nya',
    'ट':'ta','ठ':'tha','ड':'da','ढ':'dha','ण':'na',
    'त':'ta','थ':'tha','द':'da','ध':'dha','न':'na',
    'प':'pa','फ':'pha','ब':'ba','भ':'bha','म':'ma',
    'य':'ya','र':'ra','ल':'la','व':'va','श':'sha','ष':'sha','स':'sa','ह':'ha','ळ':'la',
    'क्ष':'ksha','ज्ञ':'gya','श्र':'shra',
    'क़':'qa','ख़':'kha','ग़':'gha','ज़':'za','ड़':'da','ढ़':'dha','फ़':'fa',
    'ा':'aa','ि':'i','ी':'ee','ु':'u','ू':'oo','ृ':'ri','े':'e','ै':'ai','ो':'o','ौ':'au',
    'ं':'n','ँ':'n','ः':'h','्':'',
    '०':'0','१':'1','२':'2','३':'3','४':'4','५':'5','६':'6','७':'7','८':'8','९':'9','।':'.'
  };
  const matras = new Set(['ा','ि','ी','ु','ू','ृ','े','ै','ो','ौ','्']);
  let res = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const nextCh = text[i + 1];
    let mapped = charMap[ch];
    if (mapped !== undefined) {
      if (nextCh && matras.has(nextCh) && mapped.endsWith('a')) {
        mapped = mapped.slice(0, -1);
      }
      res += mapped;
    } else {
      res += ch;
    }
  }
  return res;
}

function transliterateTamil(text) {
  if (!text) return '';
  const charMap = {
    'அ':'a','ஆ':'aa','இ':'i','ஈ':'ee','உ':'u','ஊ':'oo','எ':'e','ஏ':'ae','ஐ':'ai','ஒ':'o','ஓ':'oa','ஔ':'au',
    'க':'ka','ங':'nga','ச':'cha','ஞ':'nya','ட':'ta','ண':'na','த':'tha','ந':'na','ப':'pa','ம':'ma',
    'ய':'ya','ர':'ra','ல':'la','வ':'va','ழ':'zha','ள':'la','ற':'ra','ன':'na',
    'ஜ':'ja','ஷ':'sha','ஸ':'sa','ஹ':'ha','க்ஷ':'ksha',
    'ா':'aa','ி':'i','ீ':'ee','ு':'u','ூ':'oo','ெ':'e','ே':'ae','ை':'ai','ொ':'o','ோ':'oa','ௌ':'au',
    '்':'','ஃ':'ah',
    '௦':'0','௧':'1','௨':'2','௩':'3','௪':'4','௫':'5','௬':'6','௭':'7','௮':'8','௯':'9'
  };
  const matras = new Set(['ா','ி','ீ','ு','ூ','ெ','ே','ை','ொ','ோ','ௌ','்']);
  let res = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const nextCh = text[i + 1];
    let mapped = charMap[ch];
    if (mapped !== undefined) {
      if (nextCh && matras.has(nextCh) && mapped.endsWith('a')) {
        mapped = mapped.slice(0, -1);
      }
      res += mapped;
    } else {
      res += ch;
    }
  }
  return res;
}

function transliterateTelugu(text) {
  if (!text) return '';
  const charMap = {
    'అ':'a','ఆ':'aa','ఇ':'i','ఈ':'ee','ఉ':'u','ఊ':'oo','ఋ':'ru','ఎ':'e','ఏ':'ae','ఐ':'ai','ఒ':'o','ఓ':'oa','ఔ':'au',
    'క':'ka','ఖ':'kha','గ':'ga','ఘ':'gha','ఙ':'nga',
    'చ':'cha','ఛ':'chha','జ':'ja','ఝ':'jha','ఞ':'nya',
    'ట':'ta','ఠ':'tha','డ':'da','ఢ':'dha','ణ':'na',
    'త':'tha','థ':'thha','ద':'da','ధ':'dha','న':'na',
    'ప':'pa','ఫ':'pha','బ':'ba','భ':'bha','మ':'ma',
    'య':'ya','ర':'ra','ల':'la','ව':'va','శ':'sha','ష':'sha','స':'sa','హ':'ha','ళ':'la','క్ష':'ksha',
    'ా':'aa','ి':'i','ీ':'ee','ు':'u','ూ':'oo','ృ':'ru','ె':'e','ే':'ae','ై':'ai','ొ':'o','ో':'oa','ౌ':'au',
    'ం':'m','ః':'h','్':'',
    '౦':'0','౧':'1','౨':'2','౩':'3','౪':'4','౵':'5','౬':'6','౭':'7','౮':'8','౯':'9'
  };
  const matras = new Set(['ా','ి','ీ','ు','ూ','ృ','ె','ే','ై','ొ','ో','ౌ','్']);
  let res = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const nextCh = text[i + 1];
    let mapped = charMap[ch];
    if (mapped !== undefined) {
      if (nextCh && matras.has(nextCh) && mapped.endsWith('a')) {
        mapped = mapped.slice(0, -1);
      }
      res += mapped;
    } else {
      res += ch;
    }
  }
  return res;
}

/* ─── Gurmukhi to Devanagari Cross-Script Transcriber ────── */
/* Converts Gurmukhi text into high-fidelity Devanagari script. */
/* Enables native Indian Hindi/Devanagari TTS engines (e.g. Microsoft Swara) */
/* to synthesize Punjabi with authentic, natural, flawless Indian pronunciation. */
function gurmukhiToDevanagari(text) {
  if (!text) return '';
  let s = text.normalize('NFC');

  // Map decomposed Gurmukhi vowel-bearer sequences to independent Devanagari vowels
  s = s.replace(/\u0A72\u0A3F/g, 'इ')
       .replace(/\u0A72\u0A40/g, 'ई')
       .replace(/\u0A72\u0A47/g, 'ए')
       .replace(/\u0A73\u0A41/g, 'उ')
       .replace(/\u0A73\u0A42/g, 'ऊ')
       .replace(/\u0A73\u0A4B/g, 'ओ')
       .replace(/\u0A05\u0A3E/g, 'आ')
       .replace(/\u0A05\u0A48/g, 'ऐ')
       .replace(/\u0A05\u0A4C/g, 'औ')
       .replace(/\u0A72/g, 'इ')
       .replace(/\u0A73/g, 'उ')
       .replace(/\u0A75/g, 'य')
       .replace(/\u0A38\u0A3C/g, 'श')
       .replace(/\u0A1C\u0A3C/g, 'ज़')
       .replace(/\u0A16\u0A3C/g, 'ख़')
       .replace(/\u0A17\u0A3C/g, 'ग़')
       .replace(/\u0A2B\u0A3C/g, 'फ़')
       .replace(/\u0A32\u0A3C/g, 'ळ');

  const charMap = {
    '\u0A05':'अ', '\u0A06':'आ', '\u0A07':'इ', '\u0A08':'ई', '\u0A09':'उ', '\u0A0A':'ऊ',
    '\u0A0F':'ए', '\u0A10':'ऐ', '\u0A13':'ओ', '\u0A14':'औ',
    '\u0A15':'क', '\u0A16':'ख', '\u0A17':'ग', '\u0A18':'घ', '\u0A19':'ङ',
    '\u0A1A':'च', '\u0A1B':'छ', '\u0A1C':'ज', '\u0A1D':'झ', '\u0A1E':'ञ',
    '\u0A1F':'ट', '\u0A20':'ठ', '\u0A21':'ड', '\u0A22':'ढ', '\u0A23':'ण',
    '\u0A24':'त', '\u0A25':'थ', '\u0A26':'द', '\u0A27':'ध', '\u0A28':'न',
    '\u0A2A':'प', '\u0A2B':'फ', '\u0A2C':'ब', '\u0A2D':'भ', '\u0A2E':'म',
    '\u0A2F':'य', '\u0A30':'र', '\u0A32':'ल', '\u0A33':'ळ', '\u0A35':'व',
    '\u0A36':'श', '\u0A38':'स', '\u0A39':'ह',
    '\u0A59':'ख़', '\u0A5A':'ग़', '\u0A5B':'ज़', '\u0A5C':'ड़', '\u0A5E':'फ़',
    '\u0A3E':'ा', '\u0A3F':'ि', '\u0A40':'ी', '\u0A41':'ु', '\u0A42':'ू',
    '\u0A47':'े', '\u0A48':'ै', '\u0A4B':'ो', '\u0A4C':'ौ', '\u0A4D':'्',
    '\u0A02':'ं', '\u0A70':'ं',
    '\u0A72':'इ', '\u0A73':'उ', '\u0A75':'य',
    '।':'।',
    '\u0A66':'०', '\u0A67':'१', '\u0A68':'२', '\u0A69':'३', '\u0A6A':'४',
    '\u0A6B':'५', '\u0A6C':'६', '\u0A6D':'७', '\u0A6E':'८', '\u0A6F':'९'
  };

  let res = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\u0A71') {
      let nextIdx = i + 1;
      while (nextIdx < s.length && (s[nextIdx] === '\u0A3F' || s[nextIdx] === '\u0A3C')) {
        nextIdx++;
      }
      if (nextIdx < s.length) {
        const nextCh = s[nextIdx];
        const devCons = charMap[nextCh];
        if (devCons && !'ािीुूेैोौ्ं'.includes(devCons)) {
          res += devCons + '्';
        }
      }
      continue;
    }
    res += charMap[ch] !== undefined ? charMap[ch] : ch;
  }

  return res
    .replace(/स्री/g, 'श्री')
    .replace(/सहाइक/g, 'सहायक')
    .replace(/सहाइका/g, 'सहायिका')
    .replace(/प्रापती/g, 'प्राप्ति')
    .replace(/विच्चੋਂ/g, 'विचों')
    .replace(/विच्च/g, 'विच')
    .replace(/रुकिआ|रुकिया/g, 'रुक्या')
    .replace(/होइआ|होयिआ/g, 'होया')
    .replace(/गिआ/g, 'गया')
    .replace(/लगाइआ/g, 'लगाया')
    .replace(/होई/g, 'होई')
    .replace(/ਕਿਉਂ|ਕਿਓਂ|किउं/g, 'क्यों')
    .replace(/ਕਿਵੇਂ|किवेँ/g, 'किवें')
    .replace(/ਕੌਰੀਡੋਰ|कौरीडोर/g, 'कॉरिडोर')
    .replace(/ਪੈਕੇਜ|पैकेज/g, 'पैकेज')
    .replace(/ਮੁਆਵਜ਼ਾ|मुआवज़ा|मुआविज़ा/g, 'मुआवज़ा')
    .replace(/ਲਈ/g, 'लई')
    .replace(/ਤੁਹਾਡੀ/g, 'तुहाडी')
    .replace(/ਵੱਧ/g, 'वध')
    .replace(/ਕਬਜ਼ਾ/g, 'कब्ज़ा')
    .replace(/ਲਗਾਤਾਰ/g, 'लगातार');
}

function transliterateGurmukhi(text) {
  if (!text) return '';
  const charMap = {
    'ਅ':'a','ਆ':'aa','ਇ':'i','ਈ':'ee','ਉ':'u','ਊ':'oo','ਏ':'e','ਐ':'ai',
    'ਓ':'o','ਔ':'au','ਕ':'k','ਖ':'kh','ਗ':'g','ਘ':'gh','ਙ':'ng',
    'ਚ':'ch','ਛ':'chh','ਜ':'j','ਝ':'jh','ਞ':'ny','ਟ':'t','ਠ':'th',
    'ਡ':'d','ਢ':'dh','ਣ':'n','ਤ':'t','ਥ':'th','ਦ':'d','ਧ':'dh',
    'ਨ':'n','ਪ':'p','ਫ':'ph','ਬ':'b','ਭ':'bh','ਮ':'m','ਯ':'y',
    'ਰ':'r','ਲ':'l','ਵ':'v','ਸ':'s','ਹ':'h','ਸ਼':'sh','ਜ਼':'z',
    'ਲ਼':'l','ਣ਼':'n','ੲ':'i','ੳ':'u','ਾ':'aa','ਿ':'i','ੀ':'ee',
    'ੁ':'u','ੂ':'oo','ੇ':'e','ੈ':'ai','ੋ':'o','ੌ':'au','਼':'',
    'ੰ':'n','ੱ':'','ਂ':'n','।':'.','੍':'','ੵ':'y',
    '੦':'0','੧':'1','੨':'2','੩':'3','੪':'4','੫':'5',
    '੬':'6','੭':'7','੮':'8','੯':'9'
  };
  return text.split('').map(ch => charMap[ch] !== undefined ? charMap[ch] : ch).join('');
}

/* ─── Soft Indian English Phonetics Transformer ─────────────────────────── */
/* Converts Indian salutations, personal names, places, statutory terms, and */
/* numbers into phonetically soft, authentic Indian English pronunciations. */
function softIndianEnglishPhonetics(text) {
  if (!text) return '';
  let s = text;

  // 1. Salutations & Cultural Greetings (soft, polite, non-harsh)
  s = s
    .replace(/\bNamaskar\b/gi, 'Num-us-kaar')
    .replace(/\bNamaskaar\b/gi, 'Num-us-kaar')
    .replace(/\bNamaskaram\b/gi, 'Num-us-kaa-rum')
    .replace(/\bNamaste\b/gi, 'Num-us-tay')
    .replace(/\bSat Sri Akal\b/gi, 'Sut Shree Uh-kaal')
    .replace(/\bSat Sri Akaal\b/gi, 'Sut Shree Uh-kaal')
    .replace(/\bVanakkam\b/gi, 'Vuh-nuk-kum');

  // 2. Personal Names & Titles (avoids western mispronunciations like "Shub-eye")
  s = s
    .replace(/\bShubhi\b/gi, 'Shoob-hee')
    .replace(/\bSharma\b/gi, 'Shur-maa')
    .replace(/\bPatil\b/gi, 'Paa-teel')
    .replace(/\bSingh\b/gi, 'Sing')
    .replace(/\bKumar\b/gi, 'Koo-maar')
    .replace(/\bDixit\b/gi, 'Deek-sheet')
    .replace(/\bReddy\b/gi, 'Red-dee')
    .replace(/\bRao\b/gi, 'Raao')
    .replace(/\bGupta\b/gi, 'Goop-tuh')
    .replace(/\bVerma\b/gi, 'Vur-maa')
    .replace(/\bJoshi\b/gi, 'Joh-shee')
    .replace(/\bMehta\b/gi, 'May-tuh')
    .replace(/\bYadav\b/gi, 'Yaa-duv')
    .replace(/\bChauhan\b/gi, 'Chaw-haan')
    .replace(/\bSrivastava\b/gi, 'Shree-vaas-tuv')
    .replace(/\bMishra\b/gi, 'Meesh-ruh')
    .replace(/\bTripathi\b/gi, 'Tree-paa-thee')
    .replace(/\bPooja\b/gi, 'Poo-jaa')
    .replace(/\bPriya\b/gi, 'Pree-yaa')
    .replace(/\bAnanya\b/gi, 'Uh-nun-yaa')
    .replace(/\bAarav\b/gi, 'Aah-ruv')
    .replace(/\bAditya\b/gi, 'Aa-deet-yuh');

  // 3. Platform & Assistant Brand
  s = s
    .replace(/\bDHARTI\b/g, 'Dhur-tee')
    .replace(/\bDharti\b/gi, 'Dhur-tee')
    .replace(/\bNICCI\b/g, 'Nick-ee')
    .replace(/\bnicci\b/gi, 'Nick-ee')
    .replace(/\bNyayaBot\b/gi, 'Nyaa-yuh Bot')
    .replace(/\bNyaya\b/gi, 'Nyaa-yuh')
    .replace(/\bDharini\b/gi, 'Dhaa-ree-nee');

  // 4. Geographic Corridors & Places in DHARTI
  s = s
    .replace(/\bBengaluru\b/gi, 'Beng-guh-loo-roo')
    .replace(/\bBangalore\b/gi, 'Beng-guh-loor')
    .replace(/\bChennai\b/gi, 'Chen-nye')
    .replace(/\bVadodara\b/gi, 'Vuh-doh-duh-raa')
    .replace(/\bMumbai\b/gi, 'Moom-bye')
    .replace(/\bAmritsar\b/gi, 'Um-rit-sur')
    .replace(/\bJamnagar\b/gi, 'Jaam-nuh-gur')
    .replace(/\bKolar\b/gi, 'Koh-laar')
    .replace(/\bChittoor\b/gi, 'Chit-toor')
    .replace(/\bKanchipuram\b/gi, 'Kaan-chee-poo-rum')
    .replace(/\bSriperumbudur\b/gi, 'Sree-peh-room-boo-dur')
    .replace(/\bKatra\b/gi, 'Kut-raa')
    .replace(/\bGujarat\b/gi, 'Goo-juh-raat')
    .replace(/\bPunjab\b/gi, 'Poon-jaab')
    .replace(/\bKarnataka\b/gi, 'Kur-naa-tuh-kuh')
    .replace(/\bTamil Nadu\b/gi, 'Tuh-mil Naa-doo')
    .replace(/\bAndhra\b/gi, 'Aan-dhruh');

  // 5. Units & Indian Land Administration Terms
  s = s
    .replace(/\bcrores?\b/gi, 'krore')
    .replace(/\blakhs?\b/gi, 'laakh')
    .replace(/\brupees\b/gi, 'roo-peez')
    .replace(/\brupee\b/gi, 'roo-pee')
    .replace(/\bkhasra\b/gi, 'khus-raa')
    .replace(/\bpatwari\b/gi, 'put-waa-ree')
    .replace(/\btehsildar\b/gi, 'teh-seel-daar')
    .replace(/\btehsil\b/gi, 'teh-seel')
    .replace(/\bbhoomi\b/gi, 'bhoo-mee')
    .replace(/\bhectares?\b/gi, 'hek-tayr');

  // 6. Statutory Acronyms Spaced for Clear Soft Articulation
  s = s
    .replace(/\bMoRTH\b/g, 'M-O-R-T-H')
    .replace(/\bNHAI\b/g, 'N-H-A-I')
    .replace(/\bRFCTLARR\b/g, 'R-F-C-T-L-A-R-R')
    .replace(/\bDGPS\b/g, 'D-G-P-S')
    .replace(/\bPCI\b/g, 'P-C-I')
    .replace(/\bSIA\b/g, 'S-I-A')
    .replace(/\bNE-(\d+)\b/gi, 'N-E $1')
    .replace(/\bWP-(\d+)\b/gi, 'W-P $1')
    .replace(/\bP-(\d+)\b/gi, 'Parcel $1');

  return s;
}

function phoneticNormalize(text, lang, isFallback = true) {
  if (!text) return '';
  let clean = text
    .replace(/[*_#`[\]()]/g, ' ')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/<[^>]*>/g, ' ');

  // Standard abbreviations & acronyms for clean English phonetics
  clean = clean
    .replace(/₹\s*([\d.]+)\s*(Cr|crore)?/gi, '$1 crore rupees ')
    .replace(/₹\s*([\d.]+)\s*(L|lakh)?/gi, '$1 lakh rupees ')
    .replace(/₹/g, 'rupees ')
    .replace(/\bNE-7\b/gi, 'N. E. 7 expressway')
    .replace(/\bNE-4\b/gi, 'N. E. 4 expressway')
    .replace(/\bNE-5\b/gi, 'N. E. 5 expressway')
    .replace(/\bNE-2\b/gi, 'N. E. 2 expressway')
    .replace(/\bNH-319B\b/gi, 'National Highway 319 B')
    .replace(/\bNHAI\b/gi, 'N H A I')
    .replace(/\bPCI\b/gi, 'P. C. I.')
    .replace(/\bMoRTH\b/gi, 'MoRTH')
    .replace(/\bRFCTLARR\b/gi, 'R F C T L A R R Act')
    .replace(/\bDGPS\b/gi, 'D. G. P. S.')
    .replace(/\bCALA\b/gi, 'CALA')
    .replace(/\bSIA\b/gi, 'S I A')
    .replace(/\bWP\s*(\d+)\/(\d+)/gi, 'Writ Petition $1 of $2')
    .replace(/\bP-118\b/gi, 'parcel P one eighteen')
    .replace(/\bP-(\d+)\b/gi, 'parcel P $1');

  if (lang === 'hi-IN') {
    if (isFallback) {
      const hindiPhrases = [
        ['नमस्कार', 'Namaskaar'],
        ['मैं निक़्क़ी हूँ', 'Main Nikki hoon'],
        ['मैं निक्की हूँ', 'Main Nikki hoon'],
        ['धरती राष्ट्रीय भूमि अधिग्रहण कंट्रोल प्लेन की डिजिटल सहायक', 'Dharti Rashtriya Bhoomi Adhigrahan Control Plane ki digital sahayak'],
        ['आपकी क्या सेवा करूँ', 'Aapki kya seva karoon'],
        ['वॉइस नैरेशन सक्रिय', 'Voice narration sakriya'],
        ['मैं अपने उत्तर बोलकर दूँगी', 'Main apne uttar bolkar doongi'],
        ['बेंगलुरु-चेन्नई कॉरिडोर क्यों रुका है', 'Bengaluru Chennai corridor kyon ruka hai'],
        ['GPS जियोटैग प्रमाण दिखाएं', 'GPS geotag pramaan dikhayein'],
        ['न्यायालय स्टे आदेश की स्थिति क्या है', 'Nyayalaya stay aadesh ki sthiti kya hai'],
        ['SIA असुरक्षित परिवारों की जाँच करें', 'SIA asurakshit parivaaron ki jaanch karein'],
        ['गुजरात और पंजाब में कॉरिडोर खोजें', 'Gujarat aur Punjab mein corridor khojein'],
        ['करोड़ रुपये', 'crore rupaye'],
        ['लाख रुपये', 'lakh rupaye'],
        ['रुपये', 'rupaye'],
        ['किलोमीटर', 'kilometre'],
        ['हेक्टेयर', 'hectare'],
        ['पार्सल', 'parcel'],
        ['कब्ज़ा', 'kabza'],
        ['रुकावट', 'rukaavat'],
        ['अधिग्रहण', 'adhigrahan'],
        ['मुआवज़ा', 'muaavza'],
        ['अदालत', 'adalat'],
        ['न्यायालय', 'nyayalaya'],
        ['स्थगन', 'sthagan'],
        ['सत्यापित', 'satyapit'],
        ['डिजिटल', 'digital'],
        ['सड़क परिवहन मंत्रालय', 'Sadak Parivahan Mantralaya'],
        ['नियम', 'niyam'],
        ['साक्ष्य', 'saakshya'],
        ['क्वारंटीन', 'quarantine'],
        ['धरती', 'Dharti'],
        ['निक़्क़ी', 'Nikki'],
        ['निक्की', 'Nikki'],
      ];
      for (const [hi, rom] of hindiPhrases) {
        clean = clean.split(hi).join(rom);
      }
      clean = transliterateDevanagari(clean);
    } else {
      // Native Devanagari voice: convert any embedded Latin names/words into Devanagari
      // so the native voice pronounces them as fluid words rather than spelling out letters (S-H-U-B-H-I)!
      clean = clean.replace(/\b[a-zA-Z]+\b/g, (match) => {
        if (/^(pci|dgps|gps|sia|rfc|sha|id|ne|wp|cala)$/i.test(match)) {
          return match.toUpperCase().split('').join(' ');
        }
        return latinToDevanagari(match);
      });
      return clean.replace(/\s+/g, ' ').trim();
    }
  } else if (lang === 'mr-IN') {
    if (isFallback) {
      const marathiPhrases = [
        ['नमस्कार', 'Namaskar'],
        ['मी निक्की आहे', 'Mee Nikki aahe'],
        ['धरती राष्ट्रीय भूमी संपादन नियंत्रण केंद्राची डिजिटल सहाय्यक', 'Dharti Rashtriya Bhoomi Sampadan Niyantran Kendrachi digital sahayak'],
        ['मी तुमची कशी मदत करू', 'Mee tumchi kashi madat karoo'],
        ['व्हॉइस नॅरेशन सुरू', 'Voice narration suru'],
        ['मी माझ्या उत्तरे बोलेन', 'Mee maajhi uttare boleen'],
        ['बेंगळुरू-चेन्नई कॉरिडॉर का थांबला', 'Bengaluru Chennai corridor kaa thaambla'],
        ['GPS जिओटॅग पुरावा दाखवा', 'GPS geotag purava daakhva'],
        ['न्यायालय स्टे आदेशाची स्थिती काय आहे', 'Nyayalay stay aadeshachi sthiti kaay aahe'],
        ['SIA असुरक्षित कुटुंबांचे ऑडिट करा', 'SIA asurakshit kutumbaanché audit kara'],
        ['गुजरात आणि पंजाबमधील कॉरिडॉर शोधा', 'Gujarat aani Punjab-madheel corridor shodha'],
        ['कोटी रुपये', 'crore rupaye'],
        ['रुपये', 'rupaye'],
        ['किलोमीटर', 'kilometre'],
        ['हेक्टर', 'hectare'],
        ['पार्सल', 'parcel'],
        ['ताबा', 'taaba'],
        ['अडथळा', 'adthala'],
        ['संपादन', 'sampadan'],
        ['मोबदला', 'mobadla'],
        ['न्यायालय', 'nyayalay'],
        ['स्थगिती', 'sthagitee'],
        ['प्रमाणित', 'pramaanit'],
        ['डिजिटल', 'digital'],
        ['रस्ते वाहतूक मंत्रालय', 'Raste Vaahatuk Mantralaya'],
        ['नियम', 'niyam'],
        ['पुरावा', 'purava'],
        ['क्वारंटाइन', 'quarantine'],
        ['धरती', 'Dharti'],
        ['निक्की', 'Nikki'],
      ];
      for (const [mr, rom] of marathiPhrases) {
        clean = clean.split(mr).join(rom);
      }
      clean = transliterateDevanagari(clean);
    } else {
      // Native Devanagari voice speaking Marathi: convert any embedded Latin names/words into Devanagari
      // so the native voice pronounces them as fluid words rather than spelling out letters (S-H-U-B-H-I)!
      clean = clean.replace(/\b[a-zA-Z]+\b/g, (match) => {
        if (/^(pci|dgps|gps|sia|rfc|sha|id|ne|wp|cala)$/i.test(match)) {
          return match.toUpperCase().split('').join(' ');
        }
        return latinToDevanagari(match);
      });
      return clean.replace(/\s+/g, ' ').trim();
    }
  } else if (lang === 'ta-IN') {
    const tamilPhrases = [
      ['வணக்கம்', 'Vanakkam'],
      ['நான் நிக்கி', 'Naan Nikki'],
      ['தர்த்தி நில கையகப்படுத்தல் கட்டுப்பாட்டு மையத்தின் உதவியாளர்', 'Dharti nila kaiyagappaduthal kattupaattu maiyatthin udhavi-yaalar'],
      ['தர்த்தி நில கையகப்படுத்தல் கட்டுப்பாட்டு மையத்தின் டிஜிட்டல் உதவியாளர்', 'Dharti thesiya nila kaiyagappaduthal kattupaattu maiyatthin digital udhavi-yaalar'],
      ['உங்களுக்கு எப்படி உதவலாம்', 'Ungalukku eppadi udhavalaam'],
      ['குரல் இயக்கப்பட்டது', 'Kural iyakkappattadhu'],
      ['நான் பதில்களை சத்தமாகச் சொல்வேன்', 'Naan badhilgalai satthamaaga solvayn'],
      ['பெங்களூரு-சென்னை நெடுஞ்சாலை ஏன் நிறுத்தப்பட்டது', 'Bengaluru Chennai nedunjaalai aen nirutthappattadhu'],
      ['GPS ஜியோடேக் சான்று காட்டுங்கள்', 'GPS geotag saandru kaattungal'],
      ['நீதிமன்ற தடை நிலை என்ன', 'Needhimandra thadai nilai enna'],
      ['SIA குடும்பங்கள் ஆய்வு', 'SIA kudumbangal aayvu'],
      ['குஜராத் மற்றும் பஞ்சாபில் நெடுஞ்சாலை தேடு', 'Gujarat matrum Punjab-il nedunjaalai thaedu'],
      ['கோடி ரூபாய்', 'crore roobai'],
      ['ரூபாய்', 'roobai'],
      ['கிலோமீட்டர்', 'kilo-meettar'],
      ['ஹெக்டேர்', 'hectare'],
      ['சர்வே எண்', 'survey en'],
      ['தடை', 'thadai'],
      ['நீதிமன்றம்', 'needhimandram'],
      ['இழப்பீடு', 'izhappeeddu'],
      ['சரிபார்க்கப்பட்டது', 'saripaarkkappattadhu'],
      ['பாதுகாப்பு', 'paadhukaappu'],
      ['தனிமைப்படுத்தப்பட்டது', 'thanimaippadutthappattadhu'],
      ['நிகழ்நேர', 'real-time'],
      ['தர்த்தி', 'Dharti'],
      ['நிக்கி', 'Nikki'],
    ];
    for (const [ta, rom] of tamilPhrases) {
      clean = clean.split(ta).join(rom);
    }
    if (isFallback) {
      clean = transliterateTamil(clean);
    }
  } else if (lang === 'te-IN') {
    const teluguPhrases = [
      ['నమస్కారం', 'Namaskaram'],
      ['నేను నిక్కి', 'Nenu Nikki'],
      ['ధర్తి జాతీయ భూ సేకరణ నియంత్రణ కేంద్రం డిజిటల్ సహాయకురాలను', 'Dharti jaatheeya bhoo sekarana niyantrana kendram digital sahaayakuraalanu'],
      ['మీకు ఎలా సహాయపడగలను', 'Meeku ela sahaayapadagalanu'],
      ['వాయిస్ నేరేషన్ ప్రారంభమైంది', 'Voice narration praarambhamaindi'],
      ['నేను సమాధానాలు పోలుస్తాను', 'Nenu samaadhaanaalu polusthaanu'],
      ['బెంగళూరు-చెన్నై కారిడార్ ఎందుకు ఆగింది', 'Bengaluru Chennai corridor endhuku aagindi'],
      ['GPS జియోటాగ్ ప్రమాణం చూపించు', 'GPS geotag pramaanam choopinchu'],
      ['కోర్టు స్టే ఆర్డర్ స్థితి ఏమిటి', 'Court stay order sthiti emiti'],
      ['SIA హాని గ్రస్తుల ఆడిట్', 'SIA haani grasthula audit'],
      ['గుజరాత్ మరియు పంజాబ్‌లో కారిడార్లు వెతకండి', 'Gujarat mariyu Punjab-lo corridor-lu vethakandi'],
      ['కోట్ల రూపాయలు', 'crore roopaayalu'],
      ['రూపాయలు', 'roopaayalu'],
      ['కిలోమీటర్లు', 'kilo-meeterlu'],
      ['హెక్టార్లు', 'hectares'],
      ['పార్సిల్', 'parcel'],
      ['స్వాధీనం', 'swaadheenam'],
      ['అడ్డంకి', 'addanki'],
      ['పరిహారం', 'parihaaram'],
      ['కోర్టు', 'court'],
      ['న్యాయస్థాన', 'nyayasthana'],
      ['స్టే', 'stay'],
      ['ధృవీకరించబడింది', 'dhrveekarinchabadindi'],
      ['భద్రత', 'bhadrathe'],
      ['నిర్బంధించబడింది', 'nirbandhinchabadindi'],
      ['ధర్తి', 'Dharti'],
      ['నిక్కి', 'Nikki'],
    ];
    for (const [te, rom] of teluguPhrases) {
      clean = clean.split(te).join(rom);
    }
    if (isFallback) {
      clean = transliterateTelugu(clean);
    }
  } else if (lang === 'pa-IN') {
    if (isFallback) {
      const gurmukhiPhrases = [
        ['ਸਤ ਸ੍ਰੀ ਅਕਾਲ', 'Sat Sri Akaal'],
        ['ਮੈਂ ਨਿੱਕੀ ਹਾਂ', 'Main Nikki haan'],
        ['ਮੈਂ NICCI ਹਾਂ', 'Main Nikki haan'],
        ['ਧਰਤੀ ਜ਼ਮੀਨ ਪ੍ਰਾਪਤੀ ਸਹਾਇਕ', 'Dharti zameen praapti sahaaik'],
        ['ਤੁਹਾਡੀ ਕਿਵੇਂ ਮਦਦ ਕਰਾਂ', 'Tuhadi kiven madad karaan'],
        ['ਮੈਂ ਬੋਲ ਕੇ ਜਵਾਬ ਦੇਵਾਂਗੀ', 'Main bol ke jawaab devaan gi'],
        ['ਆਵਾਜ਼ ਨੈਰੇਸ਼ਨ ਚਾਲੂ', 'Aawaaz narration chaalu'],
        ['ਰਾਸ਼ਟਰੀ ਜ਼ਮੀਨ ਪ੍ਰਾਪਤੀ ਕੰਟਰੋਲ ਪਲੇਨ ਏ ਆਈ ਸਹਾਇਕ', 'Rashtriya zameen praapti control plane AI sahaaik'],
        ['DHARTI ਰਾਸ਼ਟਰੀ ਜ਼ਮੀਨ ਪ੍ਰਾਪਤੀ ਕੰਟਰੋਲ ਪਲੇਨ ਦੀ ਡਿਜੀਟਲ ਸਹਾਇਕ', 'Dharti Rashtriya zameen praapti control plane di digital sahaaik'],
        ['ਅੱਜ ਮੈਂ ਤੁਹਾਡੀ ਕਿਸ ਵਿਸ਼ੇ ਵਿੱਚ ਮਦਦ ਕਰ ਸਕਦੀ ਹਾਂ', 'Aaj main tuhadi kis vishe vich madad kar sakdi haan'],
        ['ਬੈਂਗਲੁਰੂ-ਚੇਨਈ ਕੌਰੀਡੋਰ ਕਿਉਂ ਰੁਕਿਆ ਹੈ', 'Bengaluru Chennai corridor kiyun rukia hai'],
        ['GPS ਜੀਓਟੈਗ ਸਬੂਤ ਦਿਖਾਓ', 'GPS geotag saboot dikhaao'],
        ['ਕੋਰਟ ਸਟੇ ਦੀ ਸਥਿਤੀ ਕੀ ਹੈ', 'court stay di sthiti ki hai'],
        ['SIA ਅਸੁਰੱਖਿਅਤ ਪਰਿਵਾਰਾਂ ਦੀ ਜਾਂਚ ਕਰੋ', 'SIA asurakhit parivaaraan di jaanch karo'],
        ['ਗੁਜਰਾਤ ਅਤੇ ਪੰਜਾਬ ਵਿੱਚ ਕੌਰੀਡੋਰ ਲੱਭੋ', 'Gujarat ate Punjab vich corridor labho'],
        ['ਕਰੋੜ ਰੁਪਏ', 'crore rupaye'],
        ['ਕਰੋੜ', 'crore'],
        ['ਰੁਪਏ', 'rupaye'],
        ['ਕਿਲੋਮੀਟਰ', 'kilometre'],
        ['ਕੌਰੀਡੋਰ', 'corridor'],
        ['ਜ਼ਮੀਨ', 'zameen'],
        ['ਪ੍ਰਾਪਤੀ', 'praapti'],
        ['ਸਹਾਇਕ', 'sahaaik'],
        ['ਭੂਮੀ', 'bhoomi'],
        ['ਅਧਿਗ੍ਰਹਿਣ', 'adhigrahan'],
        ['ਅਦਾਲਤ', 'adalat'],
        ['ਸਟੇ', 'stay'],
        ['ਮੁਆਵਜ਼ਾ', 'muaavzaa'],
        ['ਰੁਕਾਵਟ', 'rukaavat'],
        ['ਪਾਰਸਲ', 'parcel'],
        ['ਹੈਕਟੇਅਰ', 'hectare'],
        ['ਪਿੰਡ', 'pind'],
        ['ਜ਼ਿਲ੍ਹਾ', 'zila'],
        ['ਰਾਜ', 'raaj'],
        ['ਪੰਜਾਬ', 'Punjab'],
        ['ਗੁਜਰਾਤ', 'Gujarat'],
        ['ਕੁਲੈਕਟਰ', 'Collector'],
        ['ਇੰਜੀਨੀਅਰ', 'Engineer'],
        ['ਅਧਿਕਾਰੀ', 'adhikaari'],
        ['ਡਿਜੀਟਲ', 'digital'],
        ['ਰਾਸ਼ਟਰੀ', 'Rashtriya'],
        ['ਨਿੱਕੀ', 'Nikki'],
        ['ਧਰਤੀ', 'Dharti'],
      ];
      for (const [gu, rom] of gurmukhiPhrases) {
        clean = clean.split(gu).join(rom);
      }
      clean = transliterateGurmukhi(clean);
    } else {
      // Check whether active native voice is a pure Gurmukhi voice or Hindi Devanagari voice (e.g. Microsoft Swara)
      const assistant = window.nicciAssistant;
      const vLang = (assistant && assistant.selectedVoice && assistant.selectedVoice.lang)
        ? assistant.selectedVoice.lang.toLowerCase() : '';
      const vName = (assistant && assistant.selectedVoice && assistant.selectedVoice.name)
        ? assistant.selectedVoice.name.toLowerCase() : '';
      const isPurePunjabiVoice = vLang.startsWith('pa') || /punjabi|harpreet|raavi/i.test(vName);

      if (isPurePunjabiVoice) {
        // Native Gurmukhi TTS voice: keep Gurmukhi script, normalize acronyms and names
        clean = clean.replace(/\b[a-zA-Z]+\b/g, (match) => {
          if (/^(pci|dgps|gps|sia|rfc|sha|id|ne|wp|cala)$/i.test(match)) {
            return match.toUpperCase().split('').join(' ');
          }
          return latinToGurmukhi(match) || match;
        });
        return clean.replace(/\s+/g, ' ').trim();
      } else {
        // High-fidelity Hindi / Devanagari TTS engine (Microsoft Swara / Kalpana) reading Punjabi:
        // Convert Latin acronyms/names to Devanagari first
        clean = clean.replace(/\b[a-zA-Z]+\b/g, (match) => {
          if (/^(pci|dgps|gps|sia|rfc|sha|id|ne|wp|cala)$/i.test(match)) {
            return match.toUpperCase().split('').join(' ');
          }
          return latinToDevanagari(match) || match;
        });
        // Transcribe Gurmukhi into Devanagari so Hindi TTS produces 100% natural, fluent Punjabi pronunciation
        clean = gurmukhiToDevanagari(clean);
        return clean.replace(/\s+/g, ' ').trim();
      }
    }
  } else {
    // Default en-IN: Apply soft, authentic Indian English acoustic phonetic smoothing
    clean = clean
      .replace(/₹\s*([\d.]+)\s*Cr\b/gi, '$1 crore rupees')
      .replace(/₹\s*([\d.]+)\s*L\b/gi, '$1 lakh rupees')
      .replace(/₹/g, 'rupees ')
      .replace(/\bHa\b/gi, 'hectares')
      .replace(/\bkm\b/gi, 'kilometers');
    clean = softIndianEnglishPhonetics(clean);
  }

  // If using an English fallback voice, ensure NO unrenderable non-ASCII glyphs remain
  if (isFallback) {
    clean = transliterateDevanagari(clean);
    clean = transliterateTamil(clean);
    clean = transliterateTelugu(clean);
    clean = transliterateGurmukhi(clean);
    // Strip any remaining unmapped non-Latin unicode glyphs (keeping ASCII printable characters)
    clean = clean.replace(/[^\x20-\x7E\u00A0-\u00FF]/g, ' ');
    // Apply acoustic Indian syllabification to remove foreign/western accent from en-US synthesizer!
    clean = acousticIndianPhonetics(clean, lang);
  }

  return clean.replace(/\s+/g, ' ').trim();
}

/* ─── Acoustic Indian Phonetics Transformer (Removes foreign / English accent from TTS) ─── */
function acousticIndianPhonetics(text, lang) {
  if (!text) return '';
  let s = text;

  // 1. Core Salutations, Names & Officer tokens
  s = s
    .replace(/\bNamaskar\b/gi, 'Num-us-kaar')
    .replace(/\bNamaskaar\b/gi, 'Num-us-kaar')
    .replace(/\bNamaskaram\b/gi, 'Num-us-kaa-rum')
    .replace(/\bNamaste\b/gi, 'Num-us-tay')
    .replace(/\bSat Sri Akal\b/gi, 'Sut Shree Uh-kaal')
    .replace(/\bSat Sri Akaal\b/gi, 'Sut Shree Uh-kaal')
    .replace(/\bVanakkam\b/gi, 'Vuh-nuk-kum')
    .replace(/\bshubhi\b/gi, 'Shoob-hee')
    .replace(/\bShubhi\b/g, 'Shoob-hee')
    .replace(/\bSharma\b/gi, 'Shur-maa')
    .replace(/\bPatil\b/gi, 'Paa-teel')
    .replace(/\bSingh\b/gi, 'Sing')
    .replace(/\bKumar\b/gi, 'Koo-maar')
    .replace(/\bReddy\b/gi, 'Red-dee')
    .replace(/\bRao\b/gi, 'Raao')
    .replace(/\bOfficer\b/gi, 'Off-ee-sur')
    .replace(/\bCollector\b/gi, 'Kul-lek-tur')
    .replace(/\bEngineer\b/gi, 'En-jee-neer');

  // 2. Platform & Statutory Domain Identifiers
  s = s
    .replace(/\bDharti\b/gi, 'Dhur-tee')
    .replace(/\bNikki\b/gi, 'Nick-kee')
    .replace(/\bNICCI\b/gi, 'Nick-kee')
    .replace(/\bRashtriya\b/gi, 'Raash-tree-yuh')
    .replace(/\bRashtri\b/gi, 'Raash-tree')
    .replace(/\bDesiya\b/gi, 'Day-see-yuh')
    .replace(/\bJaatheeya\b/gi, 'Jaa-thee-yuh')
    .replace(/\bBhoomi\b/gi, 'Bhoo-mee')
    .replace(/\bBhoo\b/gi, 'Bhoo')
    .replace(/\bZameen\b/gi, 'Zuh-meen')
    .replace(/\bNila\b/gi, 'Nee-luh')
    .replace(/\bSampadan\b/gi, 'Sum-paa-dun')
    .replace(/\bBhoosampadan\b/gi, 'Bhoo-sum-paa-dun')
    .replace(/\bAdhigrahan\b/gi, 'Udh-ee-gruh-hun')
    .replace(/\bPrapti\b/gi, 'Praap-tee')
    .replace(/\bPraapti\b/gi, 'Praap-tee')
    .replace(/\bKaiyagapaduthal\b/gi, 'Kye-yuh-guh-puh-doo-thul')
    .replace(/\bKaiyagappaduthal\b/gi, 'Kye-yuh-guh-puh-doo-thul')
    .replace(/\bSekarana\b/gi, 'Say-kuh-ruh-nuh')
    .replace(/\bNiyantran\b/gi, 'Nee-yun-trun')
    .replace(/\bKattupaatu\b/gi, 'Kut-too-paat-too')
    .replace(/\bKattupaattu\b/gi, 'Kut-too-paat-too')
    .replace(/\bNiyanth?rana\b/gi, 'Nee-yun-thruh-nuh')
    .replace(/\bControl\b/gi, 'Cun-trol')
    .replace(/\bKendra\b/gi, 'Kayn-druh')
    .replace(/\bKendram\b/gi, 'Kayn-drum')
    .replace(/\bKendrachi\b/gi, 'Kayn-draa-chee')
    .replace(/\bMaiyatthin\b/gi, 'Mye-yut-thin')
    .replace(/\bdigital\b/gi, 'dij-ee-tul')
    .replace(/\bsahayak\b/gi, 'suh-haa-yuk')
    .replace(/\bsahaaik\b/gi, 'suh-haa-eek')
    .replace(/\bsahayakuralini\b/gi, 'suh-haa-yuh-koo-raa-lee-nee')
    .replace(/\bsahaayakuraalanu\b/gi, 'suh-haa-yuh-koo-raa-luh-noo')
    .replace(/\budhaviyaalar\b/gi, 'ooth-uh-vee-yaa-lur')
    .replace(/\budhavi-yaalar\b/gi, 'ooth-uh-vee-yaa-lur');

  // 3. Marathi Phonetic Syllables
  if (lang === 'mr-IN') {
    s = s
      .replace(/\bMee\b/g, 'Mee')
      .replace(/\baahe\b/gi, 'aah-hay')
      .replace(/\baahet\b/gi, 'aah-het')
      .replace(/\bkashi\b/gi, 'kuh-shee')
      .replace(/\bmadat\b/gi, 'mud-ut')
      .replace(/\bkaroo\b/gi, 'kuh-roo')
      .replace(/\btumchi\b/gi, 'toom-chee')
      .replace(/\bkasa\b/gi, 'kuh-saa')
      .replace(/\bkay\b/gi, 'kaay')
      .replace(/\baani\b/gi, 'aa-nee')
      .replace(/\bahaval\b/gi, 'uh-haa-vul')
      .replace(/\bkaran\b/gi, 'kaa-run')
      .replace(/\bthodkyat\b/gi, 'thode-kyaat')
      .replace(/\bsarva\b/gi, 'sur-vuh')
      .replace(/\bkendriya\b/gi, 'kayn-dree-yuh')
      .replace(/\bmahiti\b/gi, 'maa-hee-tee')
      .replace(/\bshasan\b/gi, 'shaa-sun')
      .replace(/\bdarmiyan\b/gi, 'dur-mee-yaan')
      .replace(/\bmule\b/gi, 'moo-lay')
      .replace(/\bthamb-le\b/gi, 'thaamb-lay')
      .replace(/\bsodavlyaas\b/gi, 'so-duv-lyaa-us')
      .replace(/\bsalag\b/gi, 'suh-lug')
      .replace(/\brastaa\b/gi, 'rus-taa')
      .replace(/\bmokla\b/gi, 'moke-laa')
      .replace(/\bho-eel\b/gi, 'ho-eel')
      .replace(/\bparyant\b/gi, 'pur-yunth')
      .replace(/\bvaadhel\b/gi, 'vaadh-el')
      .replace(/\bpratyaksha\b/gi, 'prut-yuk-shuh')
      .replace(/\bsaatatya\b/gi, 'saa-tut-yuh')
      .replace(/\bnirdeshank\b/gi, 'neer-day-shaank')
      .replace(/\bsadhya\b/gi, 'sudh-yuh')
      .replace(/\bkramank\b/gi, 'kruh-maank')
      .replace(/\bantargat\b/gi, 'un-tur-gut')
      .replace(/\bsthagitee\b/gi, 'sthu-gee-tee')
      .replace(/\blaagu\b/gi, 'laa-goo')
      .replace(/\bvaaras\b/gi, 'vaa-rus')
      .replace(/\bkshetraphal\b/gi, 'kshaye-truh-phul')
      .replace(/\bsarvekshanat\b/gi, 'sur-vayk-shun-ut')
      .replace(/\btafavat\b/gi, 'tuh-faa-vut')
      .replace(/\baadesh\b/gi, 'aa-daysh')
      .replace(/\bdenyat\b/gi, 'dayn-yut')
      .replace(/\baala\b/gi, 'aa-laa')
      .replace(/\bparivaar\b/gi, 'puh-ree-vaar')
      .replace(/\bkutumbaanché\b/gi, 'koo-toom-baan-chay')
      .replace(/\bkutumbé\b/gi, 'koo-toom-bay')
      .replace(/\bzhaale\b/gi, 'zhaa-lay')
      .replace(/\bzhaala\b/gi, 'zhaa-laa')
      .replace(/\bkhaatedaaraanna\b/gi, 'khaa-tay-daa-raan-nuh')
      .replace(/\bdurbal\b/gi, 'door-bul')
      .replace(/\bvagalli\b/gi, 'vuh-gull-lee')
      .replace(/\bnusar\b/gi, 'noo-saar')
      .replace(/\btaabaa\b/gi, 'taa-baa')
      .replace(/\bhastantaranavar\b/gi, 'hus-taan-tuh-run-aa-vur')
      .replace(/\bbandee\b/gi, 'bun-dee')
      .replace(/\bghalnyat\b/gi, 'ghul-nyut')
      .replace(/\bmahamarga\b/gi, 'muh-haa-maar-guh')
      .replace(/\bvan-kshetra\b/gi, 'vun-kshay-truh')
      .replace(/\bvarun\b/gi, 'vuh-roon')
      .replace(/\bthet\b/gi, 'thayt')
      .replace(/\bnondavle\b/gi, 'non-duv-lay')
      .replace(/\bgelyamule\b/gi, 'gay-lyaa-moo-lay')
      .replace(/\bpranalinee\b/gi, 'pruh-naa-lee-nee')
      .replace(/\bkela\b/gi, 'kay-laa')
      .replace(/\bgavaateel\b/gi, 'gaa-vaa-teel')
      .replace(/\bpurava\b/gi, 'poo-raa-vuh')
      .replace(/\bpramaanit\b/gi, 'pruh-maa-neet')
      .replace(/\bvaahatuk\b/gi, 'vaa-huh-took')
      .replace(/\bmanzoori\b/gi, 'mun-zoo-ree')
      .replace(/\bpatra\b/gi, 'put-ruh')
      .replace(/\bsurakshit\b/gi, 'soo-ruk-sheet')
      .replace(/\babhilekh\b/gi, 'ubh-ee-laykh')
      .replace(/\bjodlele\b/gi, 'jode-lay-lay')
      .replace(/\bpayabhoot\b/gi, 'paa-yaa-bhoot')
      .replace(/\bsuvidha\b/gi, 'soo-vidh-aa')
      .replace(/\bkalam\b/gi, 'kuh-lum')
      .replace(/\bvaidhanik\b/gi, 'vye-dhaa-neek')
      .replace(/\bprakriya\b/gi, 'pruh-kree-yaa')
      .replace(/\bmobadlyachi\b/gi, 'mo-bud-lyaa-chee')
      .replace(/\bdekhrekh\b/gi, 'daykh-raykh')
      .replace(/\bkarte\b/gi, 'kur-tay');
  }

  // 4. Hindi Phonetic Syllables
  if (lang === 'hi-IN') {
    s = s
      .replace(/\bMain\b/g, 'Main')
      .replace(/\bhoon\b/gi, 'hoon')
      .replace(/\baapki\b/gi, 'aap-kee')
      .replace(/\bkya\b/gi, 'kyaa')
      .replace(/\bseva\b/gi, 'say-vaa')
      .replace(/\bsahayata\b/gi, 'suh-haa-yuh-tuh')
      .replace(/\bkar sakti hoon\b/gi, 'kur suk-tee hoon')
      .replace(/\bkaroon\b/gi, 'kuh-roon')
      .replace(/\bkaise\b/gi, 'kye-say')
      .replace(/\bjaankari\b/gi, 'jaan-kaa-ree')
      .replace(/\bvivaran\b/gi, 'viv-run')
      .replace(/\bvartamaan\b/gi, 'vur-tuh-maan')
      .replace(/\bbhautik\b/gi, 'bhau-teek')
      .replace(/\bnirantarata\b/gi, 'neer-un-tur-tuh')
      .replace(/\bsoochkaank\b/gi, 'sooch-kaank')
      .replace(/\bkaaran\b/gi, 'kaa-run')
      .replace(/\bkaarya\b/gi, 'kaar-yuh')
      .replace(/\bruka\b/gi, 'roo-kuh')
      .replace(/\bhua\b/gi, 'hoo-uh')
      .replace(/\bvivad\b/gi, 'vee-vaad')
      .replace(/\bsamadhan\b/gi, 'suh-maa-dhaan')
      .replace(/\bnirmaan\b/gi, 'neer-maan')
      .replace(/\braasta\b/gi, 'raas-tuh')
      .replace(/\bkhul\b/gi, 'khool')
      .replace(/\bjaayega\b/gi, 'jaa-yay-guh')
      .replace(/\bjaayegi\b/gi, 'jaa-yay-gee')
      .replace(/\bpramaan\b/gi, 'pruh-maan')
      .replace(/\bsatyapit\b/gi, 'sut-yaa-peet')
      .replace(/\brok\b/gi, 'roke')
      .replace(/\blaagu\b/gi, 'laa-goo')
      .replace(/\bsamajik\b/gi, 'suh-maa-jeek')
      .replace(/\bprabhav\b/gi, 'pruh-bhaav')
      .replace(/\baakalan\b/gi, 'aa-kuh-lun')
      .replace(/\bparivaaron\b/gi, 'puh-ree-vaa-ron')
      .replace(/\basurakshit\b/gi, 'uh-soo-ruk-sheet')
      .replace(/\bchhoot\b/gi, 'chhoot')
      .replace(/\bkabza\b/gi, 'kub-zuh')
      .replace(/\bhastantaran\b/gi, 'hus-taan-tuh-run')
      .replace(/\bsakriya\b/gi, 'suk-ree-yuh')
      .replace(/\bapne\b/gi, 'up-nay')
      .replace(/\buttar\b/gi, 'oot-tur')
      .replace(/\bbolkar\b/gi, 'bole-kur')
      .replace(/\bdoongi\b/gi, 'doon-gee');
  }

  // 5. Punjabi Phonetic Whole-Words (Fluent, melodic, sweet Indian English cadence)
  if (lang === 'pa-IN') {
    s = s
      .replace(/\bMain\b/g, 'Main')
      .replace(/\bhan\b/gi, 'haan')
      .replace(/\bhaan\b/gi, 'haan')
      .replace(/\btuhadi\b/gi, 'Tuhaadi')
      .replace(/\bki\b/gi, 'kee')
      .replace(/\bmadad\b/gi, 'Madad')
      .replace(/\bkaran\b/gi, 'Karan')
      .replace(/\bkaraan\b/gi, 'Karaan')
      .replace(/\bkar sakdi han\b/gi, 'kar sakdi haan')
      .replace(/\bkiven\b/gi, 'Kivein')
      .replace(/\bdaso\b/gi, 'Dasso')
      .replace(/\bvich\b/gi, 'Vich')
      .replace(/\bbhautik\b/gi, 'Bhautik')
      .replace(/\bnirantarta\b/gi, 'Nirantarta')
      .replace(/\bsoochak\b/gi, 'Soochak')
      .replace(/\bis vele\b/gi, 'is veleh')
      .replace(/\bkaaran\b/gi, 'Kaaran')
      .replace(/\bkamm\b/gi, 'Kamm')
      .replace(/\brukia\b/gi, 'Rukya')
      .replace(/\bhoia\b/gi, 'Hoya')
      .replace(/\bikk\b/gi, 'Ikk')
      .replace(/\bnipatare\b/gi, 'Niptaare')
      .replace(/\bnaal\b/gi, 'Naal')
      .replace(/\bpanj\b/gi, 'Panj')
      .replace(/\blagataar\b/gi, 'Lagataar')
      .replace(/\bnirmaan\b/gi, 'Nirmaan')
      .replace(/\brasta\b/gi, 'Raasta')
      .replace(/\bkhull\b/gi, 'Khull')
      .replace(/\bjaavega\b/gi, 'Jaavega')
      .replace(/\bate\b/gi, 'Ateh')
      .replace(/\bvadh\b/gi, 'Vadh')
      .replace(/\badheen\b/gi, 'Adheen')
      .replace(/\badalti\b/gi, 'Adaaltee')
      .replace(/\brok\b/gi, 'Rok')
      .replace(/\blaggi\b/gi, 'Laggi')
      .replace(/\bhoi\b/gi, 'Hoyi')
      .replace(/\bmalki\b/gi, 'Malkee')
      .replace(/\bvivaad\b/gi, 'Vivaad')
      .replace(/\bvichkaar\b/gi, 'Vichkaar')
      .replace(/\bfarak\b/gi, 'Farak')
      .replace(/\bditti\b/gi, 'Ditti')
      .replace(/\bgayi\b/gi, 'Gayi')
      .replace(/\bsamaajik\b/gi, 'Samaajik')
      .replace(/\bprabhaav\b/gi, 'Prabhaav')
      .replace(/\bmulankan\b/gi, 'Mulaankan')
      .replace(/\bparivaaraan\b/gi, 'Parivaaraan')
      .replace(/\bkita\b/gi, 'Keeta')
      .replace(/\bjithe\b/gi, 'Jitthe')
      .replace(/\bmalkaanoo\b/gi, 'Malkaanoo')
      .replace(/\bshaamal\b/gi, 'Shaamil')
      .replace(/\buthe\b/gi, 'Utthe')
      .replace(/\basurakhit\b/gi, 'Asurakshit')
      .replace(/\bchhut\b/gi, 'Chhut')
      .replace(/\bgaye\b/gi, 'Gaye')
      .replace(/\bsan\b/gi, 'San')
      .replace(/\btehat\b/gi, 'Tehat')
      .replace(/\bsaunpan\b/gi, 'Saunpan')
      .replace(/\blagayi\b/gi, 'Lagaayi')
      .replace(/\baawaaz\b/gi, 'Aawaaz')
      .replace(/\bchaalu\b/gi, 'Chaalu')
      .replace(/\bjawaab\b/gi, 'Jawaab')
      .replace(/\bdevaan gi\b/gi, 'Devaangi')
      .replace(/\bSat Sri Akal\b/gi, 'Sat Shree Akaal')
      .replace(/\bSat Sri Akaal\b/gi, 'Sat Shree Akaal');
  }

  // 6. Tamil Phonetic Syllables
  if (lang === 'ta-IN') {
    s = s
      .replace(/\bNaan\b/g, 'Naan')
      .replace(/\bungalukku\b/gi, 'oong-guh-look-koo')
      .replace(/\beppadi\b/gi, 'ep-puh-dee')
      .replace(/\budhava\b/gi, 'ooth-uh-vuh')
      .replace(/\budhavalaam\b/gi, 'ooth-uh-vuh-laam')
      .replace(/\bmudiyum\b/gi, 'moo-dee-yoom')
      .replace(/\bkural\b/gi, 'koo-rul')
      .replace(/\biyakkappattadhu\b/gi, 'ee-yuk-kup-put-tuh-dhoo')
      .replace(/\bbadhilgalai\b/gi, 'buh-thil-guh-lye')
      .replace(/\bsatthamaaga\b/gi, 'sut-thuh-maa-guh')
      .replace(/\bsolvayn\b/gi, 'sole-vayn')
      .replace(/\bniruthappattadhu\b/gi, 'nee-roo-thup-put-tuh-dhoo')
      .replace(/\bsaandru\b/gi, 'saan-droo')
      .replace(/\bkaattungal\b/gi, 'kaat-toong-gul')
      .replace(/\bneedhimanra\b/gi, 'nee-thee-mun-ruh')
      .replace(/\bthadai\b/gi, 'thuh-dye')
      .replace(/\bnilai\b/gi, 'nee-lye')
      .replace(/\benna\b/gi, 'en-nuh')
      .replace(/\bkudumbangal\b/gi, 'koo-doom-bung-gul')
      .replace(/\baaivu\b/gi, 'aaye-voo')
      .replace(/\bnedunjaalai\b/gi, 'nay-doon-jaa-lye')
      .replace(/\bthaydu\b/gi, 'thay-doo')
      .replace(/\bthodangu\b/gi, 'thoh-dung-goo');
  }

  // 7. Telugu Phonetic Syllables
  if (lang === 'te-IN') {
    s = s
      .replace(/\bNenu\b/g, 'Nay-noo')
      .replace(/\bmeeku\b/gi, 'mee-koo')
      .replace(/\bela\b/gi, 'ay-laa')
      .replace(/\bsaha?ayapadagalanu\b/gi, 'suh-haa-yuh-puh-duh-guh-luh-noo')
      .replace(/\bpraarambhamaindi\b/gi, 'praa-rum-bhuh-myen-dee')
      .replace(/\bsamaadhaanaalu\b/gi, 'suh-maa-dhaa-naa-loo')
      .replace(/\bpolusthaanu\b/gi, 'po-loos-thaa-noo')
      .replace(/\bprasthutham\b/gi, 'prus-thoo-thum')
      .replace(/\bundi\b/gi, 'oon-dee')
      .replace(/\bnundi\b/gi, 'noon-dee')
      .replace(/\bvadda\b/gi, 'vud-duh')
      .replace(/\bkaaranangaa\b/gi, 'kaa-ruh-nung-gaa')
      .replace(/\bpanulu\b/gi, 'puh-noo-loo')
      .replace(/\bnilichipoyaayi\b/gi, 'nee-lee-chee-po-yaa-yee')
      .replace(/\bparishkarinchadam\b/gi, 'puh-reesh-kuh-reen-chuh-dum')
      .replace(/\bdwaara\b/gi, 'dwaa-ruh')
      .replace(/\bniranthara\b/gi, 'nee-run-thuh-ruh')
      .replace(/\bnirmaana\b/gi, 'neer-maa-nuh')
      .replace(/\brahadari\b/gi, 'ruh-huh-daa-ree')
      .replace(/\bandubaatuki\b/gi, 'un-doo-baa-too-kee')
      .replace(/\bvachi\b/gi, 'vuh-chee')
      .replace(/\bperuguthundi\b/gi, 'pay-roo-goo-thoon-dee')
      .replace(/\bkinda\b/gi, 'keen-duh')
      .replace(/\bpai\b/gi, 'pye')
      .replace(/\bnyayasthana\b/gi, 'nyaa-yuh-sthuh-nuh')
      .replace(/\bamalloo\b/gi, 'uh-mul-loo')
      .replace(/\byaajamaanya\b/gi, 'yaa-juh-maan-yuh')
      .replace(/\bhakkula\b/gi, 'huk-koo-luh')
      .replace(/\bvivaadam\b/gi, 'veev-aa-dum')
      .replace(/\bmariyu\b/gi, 'muh-ree-yoo')
      .replace(/\bvisteernaniki\b/gi, 'vees-teer-nuh-nee-kee')
      .replace(/\bmadhya\b/gi, 'mudh-yuh')
      .replace(/\btheda\b/gi, 'thay-daa')
      .replace(/\bundatam\b/gi, 'oon-duh-tum')
      .replace(/\bvalla\b/gi, 'vul-luh')
      .replace(/\bivvabadindi\b/gi, 'eev-vuh-buh-deen-dee')
      .replace(/\bkutumbaalanu\b/gi, 'koo-toom-baa-luh-noo')
      .replace(/\bchesaaru\b/gi, 'chay-saa-roo')
      .replace(/\baruguru\b/gi, 'uh-roo-goo-roo')
      .replace(/\byajamaanulaku\b/gi, 'yuh-juh-maa-noo-luh-koo')
      .replace(/\bkharaaru\b/gi, 'khuh-raa-roo')
      .replace(/\bcheyaga\b/gi, 'chay-yuh-guh')
      .replace(/\bbalahoona\b/gi, 'buh-luh-hoo-nuh')
      .replace(/\bcherchabadaledu\b/gi, 'chayr-chuh-buh-duh-lay-doo')
      .replace(/\bswaadheenam\b/gi, 'swaa-dhee-num')
      .replace(/\bnilipivaeyabadindi\b/gi, 'nee-lee-pee-vye-yuh-buh-deen-dee')
      .replace(/\bparyavekshisthundi\b/gi, 'pur-yuh-vayk-shees-thoon-dee')
      .replace(/\bchattam-baddhamaina\b/gi, 'chut-tum-bud-dhuh-mye-nuh');
  }

  // 8. General Indian Geographic & Units Tuning
  s = s
    .replace(/\bcrore\b/gi, 'krore')
    .replace(/\blakh\b/gi, 'laakh')
    .replace(/\brupees\b/gi, 'roo-peez')
    .replace(/\bhectare\b/gi, 'hek-tayr')
    .replace(/\bhectares\b/gi, 'hek-tayrz')
    .replace(/\bhigh court\b/gi, 'hye court')
    .replace(/\bstay\b/gi, 'stay')
    .replace(/\bparcel\b/gi, 'paar-sel')
    .replace(/\bparcels\b/gi, 'paar-selz')
    .replace(/\bsurvey\b/gi, 'sur-vay');

  return s;
}

/* ─── Voice helpers: strict gender filtering ─────────────── */
const MALE_VOICE_REGEX = /\b(male|mohan|valluvar|hemant|madhur|manohar|ravi|prabhat|david|mark|george|guy|stefan|richard|james|gagan|niranjan|midhun|bashkar)\b/i;
const FEMALE_VOICE_REGEX = /\b(female|shruti|chitra|swara|kalpana|ananya|pallavi|saranya|aarohi|harpreet|raavi|neerja|heera|veena|raveena|kavya|geetha|priya|zira|hazel|susan|catherine|jenny|aria|sonia|libby|natasha|victoria|stephanie|ava|emma|samantha|karen|linda)\b/i;

function isMaleVoice(v) {
  if (!v || !v.name) return false;
  return MALE_VOICE_REGEX.test(v.name);
}

function isFemaleVoice(v) {
  if (!v || !v.name) return false;
  return FEMALE_VOICE_REGEX.test(v.name) || /female/i.test(v.name);
}

/* ─── Voice preference per language (ordered by preference) ─────────────── */
const NICCI_VOICE_PREFS = {
  'en-IN': [
    // 1. Sweet, youthful Indian English female voices (Microsoft Neerja Online/Natural, Kavya, Ananya, Priya)
    v => (v.lang === 'en-IN' || v.lang === 'en_IN' || /india/i.test(v.name)) && /neerja|kavya|ananya|priya|shruti|aarohi/i.test(v.name) && isFemaleVoice(v),
    // 2. Sweet, youthful Natural English female voices (Aria, Jenny, Sonia, Libby)
    v => /aria|jenny|sonia|libby/i.test(v.name) && (v.lang || '').startsWith('en') && isFemaleVoice(v),
    // 3. All authentic Indian English female voices (Heera, Veena, Raveena, Google English India)
    v => (v.lang === 'en-IN' || v.lang === 'en_IN' || /india/i.test(v.name) || /neerja|heera|veena|raveena/i.test(v.name)) && isFemaleVoice(v),
    // 4. Soft British / Commonwealth English female voices (Hazel, Sonia, Libby, Google UK English Female)
    v => (/en-GB|en_GB|en-IE|en-AU|en-NZ/i.test(v.lang) || /hazel|sonia|libby|uk english|british|great britain/i.test(v.name)) && isFemaleVoice(v),
    // 5. Natural / Neural English female voices
    v => (/natural|neural/i.test(v.name)) && (v.lang || '').startsWith('en') && isFemaleVoice(v),
    // 6. Standard English female voices (e.g. Zira, calibrated to sweet girlish pitch)
    v => (v.lang || '').startsWith('en') && isFemaleVoice(v),
    // 7. Any female voice on system
    v => isFemaleVoice(v),
    // 8. Any Indian English non-male voice
    v => (v.lang === 'en-IN' || v.lang === 'en_IN' || /india/i.test(v.name) || /neerja|heera|veena|raveena/i.test(v.name)) && !isMaleVoice(v),
    // 9. Non-male English voices
    v => (v.lang || '').startsWith('en') && !isMaleVoice(v),
    // 10. Any non-male voice
    v => !isMaleVoice(v),
    // 11. Absolute fallback
    v => true,
  ],
  'hi-IN': [
    v => (/hi-IN|hi_IN|hi\b/i.test(v.lang) || /hindi/i.test(v.name)) && isFemaleVoice(v),
    v => (/hi-IN|hi_IN|hi\b/i.test(v.lang) || /hindi/i.test(v.name)) && !isMaleVoice(v),
    v => /hi-IN|hi_IN|hi\b/i.test(v.lang) || /hindi/i.test(v.name),
    v => (/mr-IN|mr_IN|mr\b/i.test(v.lang) || /marathi/i.test(v.name)),
    v => (v.lang === 'en-IN' || v.lang === 'en_IN' || /india/i.test(v.name)) && isFemaleVoice(v),
    v => (v.lang === 'en-IN' || v.lang === 'en_IN' || /india/i.test(v.name)) && !isMaleVoice(v),
    v => (v.lang === 'en-IN' || v.lang === 'en_IN' || /india/i.test(v.name)),
    v => isFemaleVoice(v),
    v => !isMaleVoice(v),
    v => true,
  ],
  'pa-IN': [
    v => (/pa-IN|pa_IN|pa\b/i.test(v.lang) || /punjabi/i.test(v.name)) && isFemaleVoice(v),
    v => (/pa-IN|pa_IN|pa\b/i.test(v.lang) || /punjabi/i.test(v.name)) && !isMaleVoice(v),
    v => /pa-IN|pa_IN|pa\b/i.test(v.lang) || /punjabi/i.test(v.name),
    v => (/hi-IN|hi_IN|hi\b/i.test(v.lang) || /hindi/i.test(v.name)) && isFemaleVoice(v),
    v => (/hi-IN|hi_IN|hi\b/i.test(v.lang) || /hindi/i.test(v.name)),
    v => (v.lang === 'en-IN' || v.lang === 'en_IN' || /india/i.test(v.name)) && isFemaleVoice(v),
    v => (v.lang === 'en-IN' || v.lang === 'en_IN' || /india/i.test(v.name)),
    v => isFemaleVoice(v),
    v => !isMaleVoice(v),
    v => true,
  ],
  'ta-IN': [
    v => (/ta-IN|ta_IN|ta\b/i.test(v.lang) || /tamil/i.test(v.name)) && isFemaleVoice(v),
    v => (/ta-IN|ta_IN|ta\b/i.test(v.lang) || /tamil/i.test(v.name)) && !isMaleVoice(v),
    v => /ta-IN|ta_IN|ta\b/i.test(v.lang) || /tamil/i.test(v.name),
    v => (v.lang === 'en-IN' || v.lang === 'en_IN' || /india/i.test(v.name)) && isFemaleVoice(v),
    v => (v.lang === 'en-IN' || v.lang === 'en_IN' || /india/i.test(v.name)),
    v => (/hi-IN|hi_IN|hi\b/i.test(v.lang) || /hindi/i.test(v.name)),
    v => isFemaleVoice(v),
    v => !isMaleVoice(v),
    v => true,
  ],
  'mr-IN': [
    v => (/mr-IN|mr_IN|mr\b/i.test(v.lang) || /marathi/i.test(v.name)) && isFemaleVoice(v),
    v => (/mr-IN|mr_IN|mr\b/i.test(v.lang) || /marathi/i.test(v.name)) && !isMaleVoice(v),
    v => /mr-IN|mr_IN|mr\b/i.test(v.lang) || /marathi/i.test(v.name),
    // Hindi voices read Marathi Devanagari natively with an authentic Indian accent!
    v => (/hi-IN|hi_IN|hi\b/i.test(v.lang) || /hindi/i.test(v.name)) && isFemaleVoice(v),
    v => (/hi-IN|hi_IN|hi\b/i.test(v.lang) || /hindi/i.test(v.name)) && !isMaleVoice(v),
    v => /hi-IN|hi_IN|hi\b/i.test(v.lang) || /hindi/i.test(v.name),
    v => (v.lang === 'en-IN' || v.lang === 'en_IN' || /india/i.test(v.name)) && isFemaleVoice(v),
    v => (v.lang === 'en-IN' || v.lang === 'en_IN' || /india/i.test(v.name)),
    v => isFemaleVoice(v),
    v => !isMaleVoice(v),
    v => true,
  ],
  'te-IN': [
    v => (/te-IN|te_IN|te\b/i.test(v.lang) || /telugu/i.test(v.name)) && isFemaleVoice(v),
    v => (/te-IN|te_IN|te\b/i.test(v.lang) || /telugu/i.test(v.name)) && !isMaleVoice(v),
    v => /te-IN|te_IN|te\b/i.test(v.lang) || /telugu/i.test(v.name),
    v => (v.lang === 'en-IN' || v.lang === 'en_IN' || /india/i.test(v.name)) && isFemaleVoice(v),
    v => (v.lang === 'en-IN' || v.lang === 'en_IN' || /india/i.test(v.name)),
    v => (/hi-IN|hi_IN|hi\b/i.test(v.lang) || /hindi/i.test(v.name)),
    v => isFemaleVoice(v),
    v => !isMaleVoice(v),
    v => true,
  ],
};

/* ─── NicciAssistant Class ───────────────────────────────────────────────── */
class NicciAssistant {
  constructor() {
    this.isOpen = false;
    this.isMaximized = false;
    this.ttsEnabled = true;
    this.isSpeaking = false;
    this.savedName = sessionStorage.getItem('dharti_nicci_username') || '';
    this.userName = ''; // Always empty initially so splash dashboard appears when opened
    this.hasGreeted = false;

    // Language: default to Indian English
    this.currentLang = sessionStorage.getItem('dharti_nicci_lang') || 'en-IN';

    this.recognition = null;
    this.speechSynth = window.speechSynthesis || null;
    this.allVoices = [];
    this.selectedVoice = null;

    this.initSpeechSynth();
    this.initSpeechRecognition();
    this.init();
  }

  /* ── Helpers ── */
  get langCfg() {
    return NICCI_LANGUAGES[this.currentLang] || NICCI_LANGUAGES['en-IN'];
  }

  /* ── TTS voice init ── */
  initSpeechSynth() {
    if (!this.speechSynth) return;
    const load = () => {
      this.allVoices = this.speechSynth.getVoices();
      this._pickVoiceForLang(this.currentLang);
    };
    load();
    if (this.speechSynth.onvoiceschanged !== undefined) {
      this.speechSynth.onvoiceschanged = load;
    }
  }

  _pickVoiceForLang(lang) {
    if (!this.allVoices || this.allVoices.length === 0) {
      if (this.speechSynth) this.allVoices = this.speechSynth.getVoices() || [];
    }
    const isEng = (lang === 'en-IN' || (lang && lang.startsWith('en')));
    const prefs = NICCI_VOICE_PREFS[lang] || NICCI_VOICE_PREFS['en-IN'];
    for (const test of prefs) {
      const v = this.allVoices.find(test);
      if (v) { this.selectedVoice = v; return; }
    }

    if (isEng) {
      // For English, prioritize sweet youthful girlish English voices and never select a Hindi/Regional Indic voice
      const youthfulEng = this.allVoices.find(v => (v.lang || '').startsWith('en') && /neerja|aria|jenny|sonia|libby|kavya|ananya|priya/i.test(v.name) && isFemaleVoice(v));
      if (youthfulEng) { this.selectedVoice = youthfulEng; return; }
      const anyEngFemale = this.allVoices.find(v => (v.lang || '').startsWith('en') && isFemaleVoice(v));
      if (anyEngFemale) { this.selectedVoice = anyEngFemale; return; }
      const anyEng = this.allVoices.find(v => (v.lang || '').startsWith('en'));
      if (anyEng) { this.selectedVoice = anyEng; return; }
    } else {
      // For Indic languages without specific match, try finding an Indian regional voice
      const anyIndianVoice = this.allVoices.find(v => /-IN\b/i.test(v.lang) || /india|hindi|marathi|tamil|telugu|punjabi|swara|kalpana|neerja|heera|prabhat/i.test(v.name));
      if (anyIndianVoice) { this.selectedVoice = anyIndianVoice; return; }
    }

    const anyFemale = this.allVoices.find(isFemaleVoice);
    if (anyFemale) { this.selectedVoice = anyFemale; return; }
    const nonMale = this.allVoices.find(v => !isMaleVoice(v));
    this.selectedVoice = nonMale || this.allVoices[0] || null;
  }

  supportsNativeScript(lang) {
    if (!this.selectedVoice || !this.selectedVoice.lang) return false;
    const vLang = (this.selectedVoice.lang || '').toLowerCase();
    const vName = (this.selectedVoice.name || '').toLowerCase();

    // Check if voice is a native Indic voice
    if (lang === 'hi-IN' || lang.startsWith('hi')) {
      return vLang.startsWith('hi') || /hindi|swara|kalpana|madhur|hemant/i.test(vName);
    }
    if (lang === 'mr-IN' || lang.startsWith('mr')) {
      // Both Marathi voices AND Hindi voices support Devanagari natively with an authentic Indian accent!
      return vLang.startsWith('mr') || vLang.startsWith('hi') || /marathi|aarohi|manohar|hindi|swara|kalpana/i.test(vName);
    }
    if (lang === 'ta-IN' || lang.startsWith('ta')) {
      return vLang.startsWith('ta') || /tamil|pallavi|valluvar/i.test(vName);
    }
    if (lang === 'te-IN' || lang.startsWith('te')) {
      return vLang.startsWith('te') || /telugu|shruti|mohan/i.test(vName);
    }
    if (lang === 'pa-IN' || lang.startsWith('pa')) {
      // Both native Punjabi voices AND Hindi voices support Punjabi natively
      // (Hindi voices synthesize Punjabi with authentic cadence via Gurmukhi-to-Devanagari cross-script mapping)
      return vLang.startsWith('pa') || vLang.startsWith('hi') || /punjabi|gurmukhi|hindi|swara|kalpana/i.test(vName);
    }
    return false;
  }

  isFallbackVoice() {
    if (!this.selectedVoice || !this.selectedVoice.lang) return true;
    if (this.currentLang === 'en-IN' || this.currentLang.startsWith('en')) {
      return false;
    }
    // If the selected voice natively speaks the Indic script (e.g. Hindi/Marathi Devanagari),
    // it is NOT a fallback voice!
    if (this.supportsNativeScript(this.currentLang)) {
      return false;
    }
    const targetPrefix = this.currentLang.split('-')[0].toLowerCase();
    const voicePrefix = this.selectedVoice.lang.split(/[-_]/)[0].toLowerCase();
    return voicePrefix !== targetPrefix;
  }

  /* ── STT init ── */
  initSpeechRecognition() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    try {
      this.recognition = new SR();
      this.recognition.continuous = false;
      this.recognition.interimResults = true;
      this.recognition.lang = this.currentLang;

      this.recognition.onstart  = () => {
        this.isListening = true;
        this.updateMicUi(true);
        if (this.inputEl) {
          this.inputEl.placeholder = '🎙️ Listening... Speak your query';
        }
      };
      this.recognition.onend    = () => {
        this.isListening = false;
        this.updateMicUi(false);
        if (this.inputEl && !this.inputEl.value) {
          this.inputEl.placeholder = this.langCfg.placeholder;
        }
      };
      this.recognition.onerror  = (e) => {
        console.warn('STT error:', e);
        this.isListening = false;
        this.updateMicUi(false);
        if (this.inputEl && !this.inputEl.value) {
          this.inputEl.placeholder = this.langCfg.placeholder;
        }
      };
      this.recognition.onresult = (event) => {
        let interimTranscript = '';
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }
        if (this.inputEl) {
          if (finalTranscript) {
            this.inputEl.value = finalTranscript.trim();
            this.handleSend();
          } else if (interimTranscript) {
            this.inputEl.value = interimTranscript;
          }
        }
      };
    } catch (err) {
      console.warn('Speech recognition init failed:', err);
    }
  }

  /* ── DOM Build ── */
  init() {
    if (document.getElementById('nicci-ai-widget')) return;

    const widget = document.createElement('div');
    widget.id = 'nicci-ai-widget';
    widget.className = 'nicci-widget-container';

    const langOptions = Object.entries(NICCI_LANGUAGES).map(([code, cfg]) =>
      `<option value="${code}" ${code === this.currentLang ? 'selected' : ''}>${cfg.flag} ${cfg.label}</option>`
    ).join('');

    const cfg = this.langCfg;

    widget.innerHTML = `
      <!-- Floating Callout Pill & Circular Avatar -->
      <div id="nicci-fab-wrapper" class="nicci-fab-wrapper">
        <div id="nicci-speech-callout" class="nicci-speech-callout" title="Ask NICCI - National Digital Assistant">
          <span>NEED HELP? ASK NICCI</span>
          <div class="nicci-callout-arrow"></div>
        </div>
        <div id="nicci-fab" class="nicci-fab" title="NIC Chat Interface (NICCI)">
          <div class="nicci-avatar-outer-ring">
            <img src="assets/nicci_avatar.jpg" alt="NICCI Digital Assistant" class="nicci-fab-img">
            <span class="nicci-fab-online-dot"></span>
          </div>
        </div>
      </div>

      <!-- Main Drawer Window -->
      <div id="nicci-drawer" class="nicci-drawer hidden">

        <!-- STATE 1: Splash Screen -->
        <div id="nicci-splash-view" class="nicci-splash-view">
          <div class="nicci-splash-top-bar">
            <button id="nicci-splash-minimize" class="nicci-splash-btn" title="Minimize">⌵</button>
          </div>
          <div class="nicci-splash-content">
            <div class="nicci-emblem-wrap">
              <img src="assets/emblem_of_india.svg" alt="Emblem of India" class="nicci-white-emblem">
            </div>
            <h2 class="nicci-splash-title">NIC Chat Interface (NICCI)</h2>
            <p class="nicci-splash-subtitle" id="nicci-splash-subtitle">${cfg.splashSubtitle || 'National Land Acquisition & Infrastructure Control Plane AI'}</p>
            <div class="nicci-splash-avatar-box">
              <div class="nicci-splash-avatar-glow"></div>
              <img src="assets/nicci_avatar.jpg" alt="NICCI" class="nicci-splash-avatar-img">
            </div>

            <!-- STEP 1: Select Language First -->
            <div class="nicci-splash-lang-section">
              <div class="nicci-splash-step-label" id="nicci-splash-lang-label">
                <span>🌐</span> <span>${cfg.langPrompt || '1. Select Language / भाषा चुनें'}</span>
              </div>
              <div class="nicci-splash-lang-grid" id="nicci-splash-lang-grid">
                ${Object.entries(NICCI_LANGUAGES).map(([code, c]) => `
                  <button type="button" class="nicci-splash-lang-btn ${code === this.currentLang ? 'active' : ''}" data-lang="${code}">
                    <span class="nicci-lang-flag">${c.flag}</span>
                    <span class="nicci-lang-name">${c.label}</span>
                  </button>
                `).join('')}
              </div>
            </div>

            <!-- STEP 2: Enter Name in Chosen Language -->
            <div class="nicci-splash-form">
              <div class="nicci-splash-step-label" id="nicci-splash-name-label">
                <span>👤</span> <span>${cfg.namePrompt || '2. Enter Your Name / अपना नाम दर्ज करें'}</span>
              </div>
              <input type="text" id="nicci-user-name-input" class="nicci-splash-input"
                placeholder="${cfg.namePlaceholder}" value="${this.savedName || ''}" autocomplete="off">
              <button id="nicci-btn-start" class="nicci-btn-start">${cfg.startBtn}</button>
            </div>
          </div>
        </div>

        <!-- STATE 2: Active Chat View -->
        <div id="nicci-chat-view" class="nicci-chat-view hidden">
          <!-- Top Header -->
          <div class="nicci-header">
            <div class="nicci-header-left">
              <div class="nicci-header-avatar-wrap">
                <img src="assets/nicci_avatar.jpg" alt="NICCI" class="nicci-header-avatar-img" id="nicci-header-avatar">
                <span class="nicci-avatar-sound-waves" id="nicci-sound-waves"></span>
              </div>
              <div class="nicci-header-info">
                <div class="nicci-header-name">
                  <span>NICCI</span>
                  <span class="nicci-status-dot"></span>
                </div>
                <div class="nicci-header-role">Your Digital Assistant</div>
              </div>
            </div>
            <div class="nicci-header-right">
              <button id="nicci-btn-menu" class="nicci-hdr-icon-btn" title="Choose Language / Profile (भाषा एवं प्रोफ़ाइल बदलें)">☰</button>
            </div>
          </div>

          <!-- Secondary Toolbar -->
          <div class="nicci-sub-toolbar">
            <div class="nicci-toolbar-left">
              <button id="nicci-btn-back-splash" class="nicci-tool-btn" title="Language &amp; Profile Dashboard (भाषा / नाम बदलें)" style="font-size: 0.72rem; font-weight: 700; padding: 2px 7px;">🌐 Profile</button>
              <button id="nicci-btn-expand" class="nicci-tool-btn" title="Toggle Fullscreen">⤢</button>
              <button id="nicci-btn-move"   class="nicci-tool-btn" title="Drag &amp; Move">✥</button>
            </div>
            <div class="nicci-toolbar-right">
              <!-- Language Selector -->
              <select id="nicci-lang-select" class="nicci-lang-select" title="Choose Language / भाषा चुनें">
                ${langOptions}
              </select>
              <button id="nicci-btn-voice" class="nicci-tool-btn active-voice" title="Toggle Voice Narration">
                <span id="nicci-voice-icon">🔊</span>
              </button>
              <button id="nicci-btn-clear"   class="nicci-tool-btn" title="Clear Chat History">🗑️</button>
              <button id="nicci-btn-minimize" class="nicci-tool-btn" title="Minimize Window">🗕</button>
              <button id="nicci-btn-popout"  class="nicci-tool-btn" title="Open Explanatory AI Tab">↗</button>
            </div>
          </div>

          <!-- Messages Area -->
          <div id="nicci-messages" class="nicci-messages-area">
            <!-- Messages inserted dynamically -->
          </div>

          <!-- Bottom Input Bar -->
          <div class="nicci-input-bar">
            <input type="text" id="nicci-user-input" class="nicci-input"
              placeholder="${cfg.placeholder}" autocomplete="off">
            <button id="nicci-btn-mic"  class="nicci-btn-tool-mic" title="Speak query with microphone">🎙️</button>
            <button id="nicci-btn-send" class="nicci-btn-send" title="Send Query">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
              </svg>
            </button>
          </div>
        </div>

      </div>
    `;

    document.body.appendChild(widget);
    this.containerEl = widget;
    this.messagesEl  = document.getElementById('nicci-messages');
    this.inputEl     = document.getElementById('nicci-user-input');

    this.bindEvents();
  }

  /* ── Event Binding ── */
  bindEvents() {
    const fab     = document.getElementById('nicci-fab');
    const callout = document.getElementById('nicci-speech-callout');
    if (fab)     fab.addEventListener('click',     () => this.toggleDrawer());
    if (callout) callout.addEventListener('click', () => this.toggleDrawer());

    const startBtn  = document.getElementById('nicci-btn-start');
    const nameInput = document.getElementById('nicci-user-name-input');
    if (startBtn)  startBtn.addEventListener('click',   () => this.handleStart());
    if (nameInput) nameInput.addEventListener('keydown', e => { if (e.key === 'Enter') this.handleStart(); });

    const splashMin = document.getElementById('nicci-splash-minimize');
    if (splashMin) splashMin.addEventListener('click', () => this.closeDrawer());

    const menuBtn = document.getElementById('nicci-btn-menu');
    if (menuBtn) menuBtn.addEventListener('click', () => this.showSplash());

    const backSplashBtn = document.getElementById('nicci-btn-back-splash');
    if (backSplashBtn) backSplashBtn.addEventListener('click', () => this.showSplash());

    const minBtn = document.getElementById('nicci-btn-minimize');
    if (minBtn) minBtn.addEventListener('click', () => this.closeDrawer());

    const voiceBtn = document.getElementById('nicci-btn-voice');
    if (voiceBtn) voiceBtn.addEventListener('click', () => this.toggleVoice());

    const clearBtn = document.getElementById('nicci-btn-clear');
    if (clearBtn) clearBtn.addEventListener('click', () => this.clearChat());

    const expandBtn = document.getElementById('nicci-btn-expand');
    if (expandBtn) expandBtn.addEventListener('click', () => this.toggleMaximize());

    const popoutBtn = document.getElementById('nicci-btn-popout');
    if (popoutBtn) {
      popoutBtn.addEventListener('click', () => {
        const explainTab = document.querySelector('.nav-tab-btn[data-tab="explanatory-ai"]');
        if (explainTab) explainTab.click();
        this.closeDrawer();
      });
    }

    const sendBtn = document.getElementById('nicci-btn-send');
    if (sendBtn) sendBtn.addEventListener('click', () => this.handleSend());
    if (this.inputEl) {
      this.inputEl.addEventListener('keydown', e => { if (e.key === 'Enter') this.handleSend(); });
    }

    const micBtn = document.getElementById('nicci-btn-mic');
    if (micBtn) micBtn.addEventListener('click', () => this.toggleMicrophone());

    // ── Splash Screen Language Selector Buttons ──
    const splashLangBtns = document.querySelectorAll('.nicci-splash-lang-btn');
    splashLangBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const lang = btn.getAttribute('data-lang');
        if (lang) {
          this.switchLanguage(lang);
        }
      });
    });

    // ── Toolbar Language selector ──
    const langSel = document.getElementById('nicci-lang-select');
    if (langSel) {
      langSel.addEventListener('change', (e) => {
        this.switchLanguage(e.target.value);
      });
    }

    if (this.messagesEl) {
      this.messagesEl.addEventListener('click', (e) => {
        const chip = e.target.closest('.nicci-chip');
        if (chip) {
          const query = chip.getAttribute('data-query');
          if (query && this.inputEl) { this.inputEl.value = query; this.handleSend(); }
        }
        const actionBtn = e.target.closest('.nicci-action-btn');
        if (actionBtn) this.executeAction(actionBtn.getAttribute('data-action'));
      });
    }
  }

  /* ── Language switching ── */
  switchLanguage(lang) {
    if (!NICCI_LANGUAGES[lang]) return;
    this.currentLang = lang;
    sessionStorage.setItem('dharti_nicci_lang', lang);
    localStorage.setItem('dharti_nicci_lang', lang);

    // Update voice
    this._pickVoiceForLang(lang);

    // Update STT language
    if (this.recognition) {
      this.recognition.lang = lang;
    }

    const cfg = this.langCfg;

    // Update splash labels, title and placeholder dynamically
    const splashSub = document.getElementById('nicci-splash-subtitle');
    if (splashSub) splashSub.textContent = cfg.splashSubtitle;
    const splashLangLbl = document.getElementById('nicci-splash-lang-label');
    if (splashLangLbl) splashLangLbl.innerHTML = `<span>🌐</span> <span>${cfg.langPrompt}</span>`;
    const splashNameLbl = document.getElementById('nicci-splash-name-label');
    if (splashNameLbl) splashNameLbl.innerHTML = `<span>👤</span> <span>${cfg.namePrompt}</span>`;
    const nameInp = document.getElementById('nicci-user-name-input');
    if (nameInp) nameInp.placeholder = cfg.namePlaceholder;
    const startBtn = document.getElementById('nicci-btn-start');
    if (startBtn) startBtn.textContent = cfg.startBtn;

    // Update active highlight on splash buttons
    document.querySelectorAll('.nicci-splash-lang-btn').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-lang') === lang);
    });

    // Synchronize toolbar dropdown
    const langSel = document.getElementById('nicci-lang-select');
    if (langSel && langSel.value !== lang) langSel.value = lang;

    // Update input placeholder
    if (this.inputEl) this.inputEl.placeholder = cfg.placeholder;

    // Cancel any ongoing speech
    if (this.speechSynth) this.speechSynth.cancel();
    this.setSpeakingState(false);

    // Refresh greeting if chat is open
    if (this.userName && this.messagesEl) {
      this.messagesEl.innerHTML = '';
      this.renderInitialGreeting(this.isOpen);
    }
  }

  /* ── Session Start ── */
  handleStart() {
    const input = document.getElementById('nicci-user-name-input');
    const val = (input ? input.value : '').trim() || this.savedName || 'Friend';
    this.userName = val;
    this.savedName = val;
    sessionStorage.setItem('dharti_nicci_username', val);

    const splash = document.getElementById('nicci-splash-view');
    const chat = document.getElementById('nicci-chat-view');
    if (splash) splash.classList.add('hidden');
    if (chat) chat.classList.remove('hidden');

    if (this.messagesEl) this.messagesEl.innerHTML = '';
    this.renderInitialGreeting(true);
    if (this.inputEl) this.inputEl.focus();
  }

  /* ── Return to Language & Name Dashboard ── */
  showSplash() {
    if (this.speechSynth) this.speechSynth.cancel();
    this.setSpeakingState(false);
    const splash = document.getElementById('nicci-splash-view');
    const chat = document.getElementById('nicci-chat-view');
    if (chat) chat.classList.add('hidden');
    if (splash) splash.classList.remove('hidden');
    const ni = document.getElementById('nicci-user-name-input');
    if (ni) {
      if (this.userName || this.savedName) ni.value = this.userName || this.savedName;
      setTimeout(() => ni.focus(), 60);
    }
  }

  /* ── Initial Greeting ── */
  renderInitialGreeting(shouldSpeak = false) {
    if (!this.messagesEl || this.messagesEl.children.length > 0) return;

    const cfg  = this.langCfg;
    const name = this.escapeHtml(this.userName);
    const t1 = this.getCurrentTimestamp();
    const t2 = this.getCurrentTimestamp(150);
    const t3 = this.getCurrentTimestamp(300);

    const chipsHtml = cfg.chips.map(c =>
      `<span class="nicci-chip" data-query="${this.escapeHtml(c.q)}">${c.label}</span>`
    ).join('');

    this.messagesEl.innerHTML = `
      <div class="nicci-msg-row nicci-bot-row">
        <div class="nicci-msg-bubble">
          <div class="nicci-msg-text">${cfg.welcome1(name)}</div>
          <div class="nicci-msg-time">${t1}</div>
        </div>
        <img src="assets/nicci_avatar.jpg" alt="NICCI" class="nicci-bubble-avatar">
      </div>

      <div class="nicci-msg-row nicci-bot-row">
        <div class="nicci-msg-bubble">
          <div class="nicci-msg-text">${cfg.welcome2()}</div>
          <div class="nicci-msg-time">${t2}</div>
        </div>
        <img src="assets/nicci_avatar.jpg" alt="NICCI" class="nicci-bubble-avatar">
      </div>

      <div class="nicci-msg-row nicci-bot-row">
        <div class="nicci-msg-bubble">
          <div class="nicci-msg-text">${cfg.welcome3()}</div>
          <div class="nicci-chips-cluster">${chipsHtml}</div>
          <div class="nicci-msg-time">${t3}</div>
        </div>
        <img src="assets/nicci_avatar.jpg" alt="NICCI" class="nicci-bubble-avatar">
      </div>
    `;

    this.scrollToBottom();

    if (this.ttsEnabled && shouldSpeak && this.isOpen) {
      this.hasGreeted = true;
      const greetingText = (this.isFallbackVoice() && cfg.greetingPhonetic)
        ? cfg.greetingPhonetic(this.userName)
        : cfg.greeting(this.userName);
      this.speak(greetingText);
    }
  }

  /* ── Drawer ── */
  toggleDrawer() {
    const drawer = document.getElementById('nicci-drawer');
    if (!drawer) return;
    this.isOpen = !this.isOpen;
    if (this.isOpen) {
      drawer.classList.remove('hidden');
      if (!this.userName) {
        const ni = document.getElementById('nicci-user-name-input');
        if (ni) ni.focus();
      } else {
        if (this.inputEl) this.inputEl.focus();
        // Speak greeting only on entering if not yet greeted
        if (!this.hasGreeted && this.ttsEnabled) {
          this.hasGreeted = true;
          const greetingText = (this.isFallbackVoice() && this.langCfg.greetingPhonetic)
            ? this.langCfg.greetingPhonetic(this.userName)
            : this.langCfg.greeting(this.userName);
          this.speak(greetingText);
        }
      }
    } else {
      this.closeDrawer();
    }
  }

  closeDrawer() {
    const drawer = document.getElementById('nicci-drawer');
    if (drawer) { drawer.classList.add('hidden'); this.isOpen = false; }
    if (this.speechSynth) this.speechSynth.cancel();
    this.setSpeakingState(false);
    this.userName = '';
    this.showSplash();
  }

  toggleMaximize() {
    const drawer = document.getElementById('nicci-drawer');
    if (!drawer) return;
    this.isMaximized = !this.isMaximized;
    drawer.classList.toggle('maximized', this.isMaximized);
  }

  toggleVoice() {
    this.ttsEnabled = !this.ttsEnabled;
    const voiceBtn = document.getElementById('nicci-btn-voice');
    const icon     = document.getElementById('nicci-voice-icon');
    if (this.ttsEnabled) {
      if (voiceBtn) voiceBtn.classList.add('active-voice');
      if (icon) icon.textContent = '🔊';
      const voiceText = (this.isFallbackVoice() && this.langCfg.voiceOnPhonetic)
        ? this.langCfg.voiceOnPhonetic
        : this.langCfg.voiceOn;
      this.speak(voiceText);
    } else {
      if (voiceBtn) voiceBtn.classList.remove('active-voice');
      if (icon) icon.textContent = '🔇';
      if (this.speechSynth) this.speechSynth.cancel();
      this.setSpeakingState(false);
    }
  }

  toggleMicrophone() {
    if (!this.recognition) {
      alert('Speech recognition is not supported in this browser. Please type your query.');
      return;
    }
    if (this.speechSynth) this.speechSynth.cancel();
    this.setSpeakingState(false);

    if (this.isListening) {
      this.recognition.stop();
    } else {
      // Ensure lang is current before starting
      this.recognition.lang = this.currentLang;
      try { this.recognition.start(); } catch (err) { console.warn(err); }
    }
  }

  clearChat() {
    if (this.messagesEl) this.messagesEl.innerHTML = '';
    this.userName = '';
    this.showSplash();
  }

  /* ── Message handling ── */
  handleSend() {
    const text = (this.inputEl ? this.inputEl.value : '').trim();
    if (!text) return;
    this.appendUserMessage(text);
    this.inputEl.value = '';
    const typingId = this.showTypingIndicator();
    this.askServer(text).then(reply => {
      this.removeTypingIndicator(typingId);
      // The prepared answers describe the example corridor, so they never stand in for a real project.
      const prepared = window.explanatoryEngine ? window.explanatoryEngine.explain(text, null) : null;
      const unmatched = !prepared || ['GENERAL_INQUIRY', 'CORRIDOR_OVERVIEW'].includes(prepared.category);
      if (reply && (reply.answered || window.dataStore.isLive || unmatched)) {
        this.appendServerReply(reply);
        return;
      }
      const currentProj = window.projectTracker ? window.projectTracker.currentProject : null;
      const explanation = window.explanatoryEngine ? window.explanatoryEngine.explain(text, currentProj) : null;
      this.appendBotResponse(explanation, text, currentProj);
    });
  }

  /** The server's answer, or null when it cannot be reached. */
  async askServer(text) {
    try {
      const project_id = window.dataStore.isLive ? window.caseWorkspace.projectId : null;
      const body = await window.caseWorkspace.request("/api/assistant/ask", { json: { text: text.slice(0, 500), project_id } });
      const aboutRecords = /\d\/\d|GRV-|survey|khasra|सर्वे|खसरा/i.test(text);
      return { ...body, answered: body.found || body.needs_login || aboutRecords };
    } catch (e) {
      return null;
    }
  }

  appendServerReply({ reply, found, general }) {
    const [tag, source] = found && !general ? ['PROJECT RECORDS', 'From the database'] : ['GUIDANCE', 'General information'];
    const row = document.createElement('div');
    row.className = 'nicci-msg-row nicci-bot-row';
    row.innerHTML = `
      <div class="nicci-msg-bubble">
        <div class="nicci-bubble-header">
          <span class="nicci-cat-tag">${tag}</span>
          <span class="nicci-verified-tag">${source}</span>
        </div>
        <div class="nicci-msg-text">${this.escapeHtml(reply).replace(/\n/g, '<br>')}</div>
        <div class="nicci-msg-time">${this.getCurrentTimestamp()}</div>
      </div>
      <img src="assets/nicci_avatar.jpg" alt="NICCI" class="nicci-bubble-avatar">
    `;
    this.messagesEl.appendChild(row);
    this.scrollToBottom();
    if (this.ttsEnabled) this.speak(reply);
  }

  appendUserMessage(text) {
    const row = document.createElement('div');
    row.className = 'nicci-msg-row nicci-user-row';
    row.innerHTML = `
      <div class="nicci-msg-bubble user-bubble">
        <div class="nicci-msg-text">${this.escapeHtml(text)}</div>
        <div class="nicci-msg-time">${this.getCurrentTimestamp()}</div>
      </div>
    `;
    this.messagesEl.appendChild(row);
    this.scrollToBottom();
  }

  showTypingIndicator() {
    const id  = 'typing-' + Date.now();
    const row = document.createElement('div');
    row.id = id;
    row.className = 'nicci-msg-row nicci-bot-row nicci-typing-row';
    row.innerHTML = `
      <div class="nicci-msg-bubble typing-bubble">
        <div class="nicci-typing-dots"><span></span><span></span><span></span></div>
      </div>
      <img src="assets/nicci_avatar.jpg" alt="NICCI" class="nicci-bubble-avatar">
    `;
    this.messagesEl.appendChild(row);
    this.scrollToBottom();
    return id;
  }

  removeTypingIndicator(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
  }


  /* ── Statutory Label localization ── */
  getStatutoryLabel() {
    const labels = {
      'hi-IN': 'वैधानिक प्राधिकार',
      'pa-IN': 'ਕਾਨੂੰਨੀ ਅਧਿਕਾਰ',
      'ta-IN': 'சட்டப்பூர்வ அதிகாரம்',
      'mr-IN': 'वैधानिक अधिकार',
      'te-IN': 'చట్టబద్ధమైన అధికారం',
      'en-IN': 'Statutory Authority'
    };
    return labels[this.currentLang] || labels['en-IN'];
  }

  /* ── Localize bot response according to user active language ── */
  localizeResponse(resp, lang) {
    if (!resp) return resp;
    if (!lang || lang === 'en-IN' || lang.startsWith('en')) {
      return resp;
    }

    const dict = NICCI_RESPONSES[lang];
    if (!dict) return resp;

    const cat = resp.category || 'GENERAL_INQUIRY';
    const loc = dict[cat] || dict['GENERAL_INQUIRY'];
    if (!loc) return resp;

    return {
      ...resp,
      title: loc.title || resp.title,
      direct_answer: loc.direct_answer || resp.direct_answer,
      statutory_authority: loc.statutory_authority || resp.statutory_authority,
      category_tag: loc.category_tag || resp.category,
      verified_tag: loc.verified_tag || '✓ Tamper-Proof',
      actions: loc.actions || null
    };
  }

  appendBotResponse(resp, queryText, currentProj) {
    if (!resp) return;

    // Localize response to match active language (text and speech)
    const localized = this.localizeResponse(resp, this.currentLang);

    const row = document.createElement('div');
    row.className = 'nicci-msg-row nicci-bot-row';

    let actionsHtml = '';
    if (localized.actions && localized.actions.length > 0) {
      actionsHtml = `
        <div class="nicci-action-cluster">
          ${localized.actions.map(a => `
            <button class="nicci-action-btn ${a.sec ? 'btn-sec' : ''}" data-action="${a.action}">
              ${a.label}
            </button>
          `).join('')}
        </div>`;
    } else if (resp.category === 'BOTTLENECK_OPTIMIZATION' || resp.action_type === 'TRIGGER_UNLOCK_SIMULATION') {
      actionsHtml = `
        <div class="nicci-action-cluster">
          <button class="nicci-action-btn" data-action="SIMULATE_UNLOCK">⚡ Run Continuous Frontage Simulator</button>
          <button class="nicci-action-btn btn-sec" data-action="OPEN_PROOF_P118">📍 View P-118 Geotagged Proof</button>
        </div>`;
    } else if (resp.category === 'GEOTAGGED_DOCUMENT_PROOF' || resp.action_type === 'OPEN_DOCUMENT_PROOF') {
      actionsHtml = `
        <div class="nicci-action-cluster">
          <button class="nicci-action-btn" data-action="OPEN_CURRENT_PROOF">📜 Open Official Geotagged Proof &amp; Seal</button>
          <button class="nicci-action-btn btn-sec" data-action="SWITCH_GIS_MAP">🗺️ Open GIS Corridor Map</button>
        </div>`;
    } else if (resp.category === 'LEGAL_DOCUMENT_DRAFTING' || resp.action_type === 'OPEN_NYAYABOT') {
      actionsHtml = `
        <div class="nicci-action-cluster">
          <button class="nicci-action-btn" data-action="OPEN_NYAYABOT">⚖️ Launch NyayaBot Legal Studio</button>
          <button class="nicci-action-btn btn-sec" data-action="OPEN_CURRENT_PROOF">📜 View Reference Evidence</button>
        </div>`;
    } else if (resp.category === 'LEGAL_LITIGATION') {
      actionsHtml = `
        <div class="nicci-action-cluster">
          <button class="nicci-action-btn" data-action="OPEN_CURRENT_PROOF">⚖️ View High Court WP-4021/2023 Stay</button>
        </div>`;
    } else if (resp.category === 'SIA_SOCIAL_SAFEGUARD') {
      actionsHtml = `
        <div class="nicci-action-cluster">
          <button class="nicci-action-btn" data-action="SWITCH_PROJECT_TRACKER">👥 View SIA Ingestion Dossier</button>
        </div>`;
    } else if (resp.category === 'FEDERATED_SCRAPERS' || resp.action_type === 'TRIGGER_SCRAPER_HUB') {
      actionsHtml = `
        <div class="nicci-action-cluster">
          <button class="nicci-action-btn" data-action="RUN_CONCURRENT_SCRAPE">⚡ Run Concurrent 15-Portal Scrape</button>
          <button class="nicci-action-btn btn-sec" data-action="SCROLL_SCRAPER_HUB">🏛️ View Federated Scraper Hub</button>
        </div>`;
    }

    let metricsHtml = '';
    if (resp.metrics) {
      metricsHtml = `<div class="nicci-metrics-row">`;
      for (const [k, v] of Object.entries(resp.metrics)) {
        metricsHtml += `<span class="nicci-metric-badge"><strong>${this.formatKey(k)}:</strong> ${v}</span>`;
      }
      metricsHtml += `</div>`;
    }

    row.innerHTML = `
      <div class="nicci-msg-bubble">
        <div class="nicci-bubble-header">
          <span class="nicci-cat-tag">${localized.category_tag || resp.category || 'GOVERNMENT_VERDICT'}</span>
          <span class="nicci-verified-tag">Example, not live data</span>
        </div>
        <div class="nicci-msg-title">${localized.title || resp.title || 'Statutory Assessment'}</div>
        <div class="nicci-msg-text">${localized.direct_answer || resp.direct_answer}</div>
        ${metricsHtml}
        <div class="nicci-statutory-clause">
          <span>⚖️ <strong>${this.getStatutoryLabel()}:</strong> ${localized.statutory_authority || resp.statutory_authority || 'RFCTLARR Act 2013 &amp; NH Act 1956'}</span>
        </div>
        ${actionsHtml}
        <div class="nicci-msg-time">${this.getCurrentTimestamp()}</div>
      </div>
      <img src="assets/nicci_avatar.jpg" alt="NICCI" class="nicci-bubble-avatar">
    `;

    row.querySelectorAll('.nicci-action-btn').forEach(btn => {
      btn.addEventListener('click', () => this.executeAction(btn.getAttribute('data-action')));
    });

    this.messagesEl.appendChild(row);
    this.scrollToBottom();

    if (this.ttsEnabled) {
      const textToSpeak = (this.isFallbackVoice() && localized.spoken_phonetic)
        ? localized.spoken_phonetic
        : (localized.direct_answer || resp.direct_answer);
      this.speak(textToSpeak);
    }
  }

  executeAction(action) {
    if (!action) return;
    if (action === 'SIMULATE_UNLOCK') {
      const t = document.querySelector('.nav-tab-btn[data-tab="pci"]');
      if (t) t.click();
    } else if (action === 'SWITCH_GIS_MAP') {
      const t = document.querySelector('.nav-tab-btn[data-tab="cockpit"]');
      if (t) t.click();
    } else if (action === 'SWITCH_PROJECT_TRACKER') {
      const t = document.querySelector('.nav-tab-btn[data-tab="project-tracker"]');
      if (t) t.click();
    } else if (action === 'RUN_CONCURRENT_SCRAPE') {
      const t = document.querySelector('.nav-tab-btn[data-tab="project-tracker"]');
      if (t) t.click();
      if (window.projectTracker) window.projectTracker.triggerConcurrentScrape();
    } else if (action === 'SCROLL_SCRAPER_HUB') {
      const t = document.querySelector('.nav-tab-btn[data-tab="project-tracker"]');
      if (t) t.click();
      const hub = document.querySelector('.scraper-hub-card');
      if (hub) hub.scrollIntoView({ behavior: 'smooth' });
    } else if (action === 'OPEN_CURRENT_PROOF' || action === 'OPEN_PROOF_P118') {
      if (window.projectTracker && window.projectTracker.currentProject && window.documentProofModal) {
        const p = window.projectTracker.currentProject;
        const proof = (p.document_proofs && p.document_proofs.forest_clearance) || {
          document_title: 'Statutory Land Acquisition Clearance & Sanction Order',
          document_type: 'STAGE1_FOREST_CLEARANCE',
          issuing_authority: 'Ministry of Road Transport and Highways (MoRTH)',
          official_letter_no: p.proposal_no || 'F.No. 4-KAB819/2026-RO',
          issuance_date: '2026-08-14',
          location: p.geolocation,
          rfc6234_sha256: p.fc_sha256,
          conditions: [
            'Conforms strictly to Section 38 RFCTLARR Act 2013 prior to physical possession.',
            'Trimble R12 DGPS boundary stones embedded on ground.'
          ]
        };
        window.documentProofModal.open(proof, p);
      }
    } else if (action === 'OPEN_NYAYABOT' || action === 'OPEN_NYAYABOT_WORKSPACE') {
      if (window.nyayaBot) window.nyayaBot.open();
      else if (window.openNyayaBot) window.openNyayaBot();
    }
  }

  /* ── TTS speak ── */
  speak(text) {
    if (!this.speechSynth || !text) return;
    this.speechSynth.cancel();

    const isFallback = this.isFallbackVoice();

    // Phonetic normalization for natural pronunciation across languages
    const clean = phoneticNormalize(text, this.currentLang, isFallback);
    if (!clean) return;

    const utt = new SpeechSynthesisUtterance(clean);

    // ── Female Voice & Pitch/Rate Calibration ──
    const isEng = (this.currentLang === 'en-IN' || (this.currentLang && this.currentLang.startsWith('en')));
    const vName = (this.selectedVoice && this.selectedVoice.name) ? this.selectedVoice.name.toLowerCase() : '';
    const vLang = (this.selectedVoice && this.selectedVoice.lang) ? this.selectedVoice.lang.toLowerCase() : '';

    if (this.currentLang === 'pa-IN') {
      // Calibrate Punjabi speech synthesis: natural, sweet, fluent feminine cadence
      utt.volume = 0.96;
      const isPurePunjabiVoice = vLang.startsWith('pa') || /punjabi|harpreet|raavi/i.test(vName);
      const isHindiVoice = vLang.startsWith('hi') || /hindi|swara|kalpana/i.test(vName);

      if (isPurePunjabiVoice) {
        utt.lang = (this.selectedVoice && this.selectedVoice.lang) ? this.selectedVoice.lang : 'pa-IN';
        utt.rate = 0.94;
        utt.pitch = 1.20; // Sweet, youthful feminine tone for native Punjabi voice
      } else if (isHindiVoice) {
        utt.lang = 'hi-IN'; // Synthesizes Punjabi via high-fidelity Indic Devanagari acoustics
        utt.rate = 0.93;
        utt.pitch = 1.24; // Sweet, melodic Indic feminine tone
      } else {
        // Desktop / English fallback voice (e.g. Microsoft Zira / David)
        utt.lang = (this.selectedVoice && this.selectedVoice.lang) ? this.selectedVoice.lang : 'en-IN';
        utt.rate = 0.94;
        if (this.selectedVoice && isMaleVoice(this.selectedVoice)) {
          utt.pitch = 1.48; // Pitch-shift male to feminine
        } else {
          utt.pitch = 1.30; // Sweet, youthful feminine pitch, eliminates robotic rasp
        }
      }
    } else if (isFallback) {
      utt.lang = (this.selectedVoice && this.selectedVoice.lang) ? this.selectedVoice.lang : 'en-IN';
      // Measured cadence (0.88) allows acoustic Indian syllables to articulate naturally without American phonetic slur
      utt.rate = 0.88;
      utt.pitch = 1.04;
    } else if (isEng) {
      utt.lang = (this.selectedVoice && this.selectedVoice.lang) ? this.selectedVoice.lang : 'en-IN';
      // Sweet, soft, girlish Indian English tone:
      // Elevated pitch (~1.26 - 1.34) lifts the fundamental formant into a pleasant, light, feminine, youthful register,
      // completely removing the "hard", deep, heavy, or stern robotic tone.
      // Rate ~0.94 - 0.96 provides a lively, sweet, friendly conversational cadence.
      utt.volume = 0.95; // Prevents harsh clipping distortion
      if (this.selectedVoice && isMaleVoice(this.selectedVoice)) {
        utt.rate = 0.94;
        utt.pitch = 1.48; // pitch-shift male to feminine
      } else if (/neerja|kavya|ananya|priya|shruti|aarohi/i.test(vName)) {
        // Naturally youthful Indian female voice: sweet and cheerful
        utt.rate = 0.95;
        utt.pitch = 1.26;
      } else if (/heera|veena|raveena|india/i.test(vName) || vLang.includes('en-in')) {
        // Native Indian English female voice (Heera/Veena): elevate pitch to eliminate rasp
        utt.rate = 0.94;
        utt.pitch = 1.28;
      } else if (/aria|jenny|sonia|libby/i.test(vName)) {
        // Naturally sweet, youthful female voice
        utt.rate = 0.95;
        utt.pitch = 1.26;
      } else if (/hazel|george|uk|great britain/i.test(vName) || vLang.includes('en-gb')) {
        // Commonwealth / British English female voice: gentle, sweet, non-rhotic
        utt.rate = 0.93;
        utt.pitch = 1.28;
      } else {
        // Standard Desktop English female voice (e.g. Microsoft Zira):
        // Pitch 1.32 and rate 0.94 completely transforms Zira from a hard, flat robotic voice into a sweet, soft, girlish tone
        utt.rate = 0.94;
        utt.pitch = 1.32;
      }
    } else {
      utt.lang = (this.selectedVoice && this.selectedVoice.lang) ? this.selectedVoice.lang : this.currentLang;
      utt.rate = 0.91;
      utt.pitch = 1.0;
    }

    if (this.selectedVoice) utt.voice = this.selectedVoice;

    utt.onstart = () => this.setSpeakingState(true);
    utt.onend   = () => this.setSpeakingState(false);
    utt.onerror = () => this.setSpeakingState(false);

    this.speechSynth.speak(utt);
  }

  setSpeakingState(speaking) {
    this.isSpeaking = speaking;
    const waves      = document.getElementById('nicci-sound-waves');
    const avatar     = document.getElementById('nicci-header-avatar');
    const fabWrapper = document.getElementById('nicci-fab-wrapper');
    if (speaking) {
      if (waves)      waves.classList.add('speaking-active');
      if (avatar)     avatar.classList.add('avatar-speaking-pulse');
      if (fabWrapper) fabWrapper.classList.add('fab-speaking-pulse');
    } else {
      if (waves)      waves.classList.remove('speaking-active');
      if (avatar)     avatar.classList.remove('avatar-speaking-pulse');
      if (fabWrapper) fabWrapper.classList.remove('fab-speaking-pulse');
    }
  }

  updateMicUi(listening) {
    const btn = document.getElementById('nicci-btn-mic');
    if (!btn) return;
    if (listening) {
      btn.classList.add('mic-recording');
      btn.title = 'Listening… Speak your query';
      btn.innerHTML = '🔴';
    } else {
      btn.classList.remove('mic-recording');
      btn.title = 'Speak query using microphone';
      btn.innerHTML = '🎙️';
    }
  }

  /* ── Utilities ── */
  getCurrentTimestamp(offsetMs = 0) {
    const d = new Date(Date.now() + offsetMs);
    const h  = String(d.getHours()).padStart(2, '0');
    const m  = String(d.getMinutes()).padStart(2, '0');
    const s  = String(d.getSeconds()).padStart(2, '0');
    const ms = String(d.getMilliseconds()).padStart(3, '0');
    return `${h}:${m}:${s}:${ms}`;
  }

  scrollToBottom() {
    if (this.messagesEl) this.messagesEl.scrollTop = this.messagesEl.scrollHeight;
  }

  formatKey(key) {
    return key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  }

  escapeHtml(str) {
    return (str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
}

/* ─── Global Instance ────────────────────────────────────────────────────── */
window.nicciAssistant  = new NicciAssistant();
window.dhariniAssistant = window.nicciAssistant;
