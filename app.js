/* ---------- helpers ---------- */
const $ = (id) => document.getElementById(id);
const micBtn = $('micBtn');
const micHint = $('micHint');
const cmdForm = $('cmdForm');
const cmdInput = $('cmdInput');
const statusEl = $('status');
const historyEl = $('history');

const HISTORY_KEY = 'vl_history';

function setStatus(msg, type) {
  statusEl.textContent = msg || '';
  statusEl.className = 'status' + (type ? ' ' + type : '');
}

/* ---------- command parser ---------- */
// Ye function command ko samajhta hai.
// Return: { type, url }  ya  { type: 'unknown' }
function parseCommand(raw) {
  const text = (raw || '').trim().toLowerCase();
  if (!text) return { type: 'unknown' };

  // normalise: extra spaces hatao
  // aakhir ka . ! ? bhi hatao (voice me aa jata hai)
  const cmd = text.replace(/\s+/g, ' ').replace(/[.!?]+$/, '');

  // ---- Shopping search: "search shirt on flipkart" ----
  const shops = {
    flipkart: 'https://www.flipkart.com/search?q=',
    amazon: 'https://www.amazon.in/s?k=',
    meesho: 'https://www.meesho.com/search?q=',
    youtube: 'https://www.youtube.com/results?search_query='
  };
  const shop = cmd.match(/^(?:search|find|dhundo|dhoondo) (.+?) (?:on|in|pe|par) (flipkart|flip kart|amazon|meesho|mesho|youtube|you tube)$/);
  if (shop) {
    const key = shop[2].replace(' ', '').replace('mesho', 'meesho').replace('meeesho', 'meesho');
    return { type: key, url: shops[key] + encodeURIComponent(shop[1]) };
  }

  // ---- Call: "call prince" ----
  const call = cmd.match(/^(?:call|phone) ([a-z]+)(?: (?:ko|kar|kr|karo))?$/);
  if (call) {
    const num = loadContacts()[call[1]];
    if (!num) return { type: 'need', info: 'Pehle likho: save ' + call[1] + ' 10-digit-number' };
    return { type: 'call', url: 'tel:+' + num };
  }

  // ---- Email save: "save email prince abc@gmail.com" ----
  const saveMail = cmd.match(/^save email ([a-z]+) (\S+@\S+\.\S+)$/);
  if (saveMail) return { type: 'savemail', name: saveMail[1], email: saveMail[2] };

  // ---- Gmail inbox: "check emails" ----
  if (/^(?:check|open|show) (?:my )?(?:e ?mails?|gmail|inbox)$/.test(cmd)) {
    return { type: 'gmail', url: 'https://mail.google.com' };
  }

  // ---- Email likho: "email prince hello" ----
  const mail = (raw || '').trim().replace(/[.!?]+$/, '').match(/^(?:send\s+)?(?:an\s+)?e-?mail\s+(?:to\s+)?([a-z]+),?(?:\s+(.+))?$/i);
  if (mail) {
    const to = loadContacts()['mail:' + mail[1].toLowerCase()] || '';
    return { type: 'email', url: 'mailto:' + to + '?body=' + encodeURIComponent(mail[2] || '') };
  }

  // ---- Number save karo: "save prince 9876543210" ----
  const save = cmd.match(/^save (?:contact |number )?([^\s,]+),? ([+\d][\d\s-]{8,})$/);
  if (save) {
    let num = save[2].replace(/\D/g, '');
    if (num.length === 10) num = '91' + num;
    return { type: 'save', name: save[1], number: num };
  }

  // ---- WhatsApp message: "message prince hello" ----
  const msg = (raw || '').trim().replace(/[.!?]+$/, '').match(
    /^(?:open\s+whats\s?app,?\s+(?:and\s+|then\s+)?)?(?:send\s+)?(?:a\s+)?(?:message|massage|msg)\s+(?:to\s+)?([^\s,]+),?\s+(.+)$/i);
  if (msg) {
    const name = msg[1].toLowerCase();
    const body = msg[2].replace(/^["'“]+|["'”]+$/g, '');
    const num = loadContacts()[name] || '';
    return {
      type: 'message',
      url: 'https://wa.me/' + num + '?text=' + encodeURIComponent(body)
    };
  }

  // ---- Websites: "open github website" ----
  const sites = {
    github: 'https://github.com',
    instagram: 'https://www.instagram.com',
    facebook: 'https://www.facebook.com',
    gmail: 'https://mail.google.com'
  };
  const site = cmd.match(/(?:open|kholo|khol) (git ?hub|instagram|facebook|gmail)(?: website)?$/);
  if (site) {
    const key = site[1].replace(' ', '');
    return { type: key, url: sites[key] };
  }

  // ---- YouTube ----
  if (/(open|kholo|khol|start)\s*(youtube|you tube|yt)/.test(cmd) ||
      /(youtube|you tube)\s*(kholo|khol|open)/.test(cmd)) {
    return { type: 'youtube', url: 'https://www.youtube.com' };
  }

  // ---- WhatsApp ----
  if (/(open|kholo|khol)\s*whats\s?app/.test(cmd) ||
      /whats\s?app\s*(kholo|khol|open)/.test(cmd)) {
    return { type: 'whatsapp', url: 'https://web.whatsapp.com' };
  }

  // ---- Maps ----
  const mapSearch = cmd.match(/(?:search|find|dhundo|dhoondo)\s+(.+?)\s+(?:on|in|pe|par|me)\s*(?:google\s*)?maps?/);
  if (mapSearch) {
    return {
      type: 'maps',
      url: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(mapSearch[1])
    };
  }
  if (/(open|kholo|khol)\s*(google\s*)?maps?/.test(cmd) ||
      /(google\s*)?maps?\s*(kholo|khol|open)/.test(cmd)) {
    return { type: 'maps', url: 'https://www.google.com/maps' };
  }

  // ---- Google kholo ----
  if (/^((open|start|kholo|khol) google|google (kholo|khol|open)|search (on )?google)$/.test(cmd)) {
    return { type: 'google', url: 'https://www.google.com' };
  }

  // ---- Google search ----
  const gSearch = cmd.match(/(?:search|google|dhundo|dhoondo)\s+(?:on\s+google|google\s+pe|google\s+par)?\s*(.+?)\s*(?:on\s+google|google\s+pe|google\s+par)?$/);
  if (/(search|google|dhundo|dhoondo)/.test(cmd) && gSearch && gSearch[1]) {
    let q = gSearch[1]
      .replace(/^(on|pe|par|for|about)\s+/, '')
      .replace(/\s+(on|pe|par)\s+google$/, '')
      .trim();
    if (q && !/^(google|youtube|maps?|whats\s?app)$/.test(q)) {
      return {
        type: 'google',
        url: 'https://www.google.com/search?q=' + encodeURIComponent(q)
      };
    }
  }

  // ---- Call a number ----
  const callMatch = cmd.match(/(?:call|dial|phone|milao|lagao)\s*(?:to|ko|kar|karo)?\s*(\+?\d[\d\s-]{6,})/);
  if (callMatch) {
    const num = callMatch[1].replace(/[^\d+]/g, '');
    if (num.length >= 7) {
      return { type: 'call', url: 'tel:' + num };
    }
  }

  return { type: 'unknown' };
}

/* ---------- contacts (sirf is phone me save) ---------- */
function loadContacts() {
  try { return JSON.parse(localStorage.getItem('vl_contacts') || '{}'); } catch (e) { return {}; }
}

/* ---------- run command ---------- */
function runCommand(raw) {
  const parsed = parseCommand(raw);
  if (parsed.type === 'unknown') {
    setStatus('Samajh nahi aaya: "' + raw + '" — try "open YouTube" ya "search on Google"', 'err');
    return;
  }
  if (parsed.type === 'need') {
    setStatus(parsed.info, 'err');
    return;
  }
  if (parsed.type === 'savemail') {
    const c = loadContacts();
    c['mail:' + parsed.name] = parsed.email;
    localStorage.setItem('vl_contacts', JSON.stringify(c));
    setStatus(parsed.name + ' ka email save ho gaya', 'ok');
    return;
  }
  if (parsed.type === 'save') {
    const c = loadContacts();
    c[parsed.name] = parsed.number;
    localStorage.setItem('vl_contacts', JSON.stringify(c));
    setStatus(parsed.name + ' ka number save ho gaya', 'ok');
    return;
  }
  setStatus('Opening ' + parsed.type + '…', 'ok');
  addHistory(raw, parsed.type);
  openTarget(parsed);
}

/* ---------- phone app me kholo ---------- */
const ANDROID_APPS = {
  youtube: 'com.google.android.youtube',
  whatsapp: 'com.whatsapp',
  instagram: 'com.instagram.android',
  facebook: 'com.facebook.katana',
  flipkart: 'com.flipkart.android',
  amazon: 'in.amazon.mShop.android.shopping',
  meesho: 'com.meesho.supply',
  gmail: 'com.google.android.gm',
  message: 'com.whatsapp',
  maps: 'com.google.android.apps.maps',
  google: 'com.google.android.googlequicksearchbox'
};

// Android ke liye special "intent" link banata hai.
// App na mile to website khulti hai.
function appLink(parsed) {
  const pkg = ANDROID_APPS[parsed.type];
  if (!pkg || !/Android/i.test(navigator.userAgent)) return null;
  const fallback = ';S.browser_fallback_url=' + encodeURIComponent(parsed.url) + ';end';
  if (parsed.type === 'whatsapp') {
    return 'intent://send/#Intent;scheme=whatsapp;package=' + pkg + fallback;
  }
  return 'intent://' + parsed.url.replace('https://', '') +
    '#Intent;scheme=https;package=' + pkg + fallback;
}

function openTarget(parsed) {
  const link = appLink(parsed);
  if (!link) {
    // browser popup rok de to tap karne wala link kaam aayega
    const w = document.createElement('a');
    w.href = parsed.url;
    w.target = '_blank';
    w.textContent = 'Tap karke ' + parsed.type + ' kholo';
    w.style.cssText = 'color:inherit;font-weight:bold;text-decoration:underline';
    statusEl.textContent = '';
    statusEl.appendChild(w);
    window.open(parsed.url, '_blank');
    return;
  }
  // Chrome kabhi voice ke baad app khud nahi kholta,
  // isliye tap karne wala link bhi dikhate hain.
  const a = document.createElement('a');
  a.href = link;
  a.textContent = 'Tap karke ' + parsed.type + ' app kholo';
  a.style.cssText = 'color:inherit;font-weight:bold;text-decoration:underline';
  statusEl.textContent = '';
  statusEl.appendChild(a);
  window.location.href = link;
}

/* ---------- history ---------- */
function addHistory(raw, type) {
  let list = [];
  try { list = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); } catch (e) { list = []; }
  list.unshift({ raw: raw, type: type, at: Date.now() });
  list = list.slice(0, 10);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  renderHistory();
}

function renderHistory() {
  let list = [];
  try { list = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); } catch (e) { list = []; }
  historyEl.innerHTML = '';
  list.forEach((item) => {
    const li = document.createElement('li');
    const span = document.createElement('span');
    span.textContent = item.raw;
    const b = document.createElement('b');
    b.textContent = item.type;
    li.appendChild(span);
    li.appendChild(b);
    historyEl.appendChild(li);
  });
}

/* ---------- form submit ---------- */
cmdForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const raw = cmdInput.value.trim();
  if (!raw) return;
  cmdInput.value = '';
  runCommand(raw);
});

/* ---------- voice input ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let listening = false;

function startListening() {
  if (!SR) {
    setStatus('Voice is not supported in this browser. Please type.', 'err');
    return;
  }
  if (listening) { stopListening(); return; }

  recognition = new SR();
  recognition.lang = 'en-IN';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    listening = true;
    micBtn.classList.add('listening');
    micHint.textContent = 'Listening…';
    setStatus('Bolo…');
  };

  recognition.onresult = (event) => {
    const said = event.results[0][0].transcript;
    setStatus('Suna: "' + said + '"');
    runCommand(said);
  };

  recognition.onerror = (event) => {
    setStatus('Voice error: ' + event.error, 'err');
  };

  recognition.onend = () => {
    listening = false;
    micBtn.classList.remove('listening');
    micHint.textContent = 'Tap to speak';
  };

  recognition.start();
}

function stopListening() {
  if (recognition) recognition.stop();
}

micBtn.addEventListener('click', startListening);

/* ---------- init ---------- */
renderHistory();
setStatus('Ready');