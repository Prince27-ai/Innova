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

/* ---------- run command ---------- */
function runCommand(raw) {
  const parsed = parseCommand(raw);
  if (parsed.type === 'unknown') {
    setStatus('Samajh nahi aaya: "' + raw + '" — try "open YouTube" ya "search on Google"', 'err');
    return;
  }
  setStatus('Opening ' + parsed.type + '…', 'ok');
  addHistory(raw, parsed.type);
  // naya tab me kholo (call me bhi theek chalta hai)
  window.open(parsed.url, '_blank');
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