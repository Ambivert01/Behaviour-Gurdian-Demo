const LEVEL_TEXT = {
  LOW: 'Looks calm',
  MEDIUM: 'Some unusual activity',
  HIGH: 'High-pressure pattern detected'
};

const MESSAGING_URL_PATTERNS = ['*://web.whatsapp.com/*', '*://web.telegram.org/*'];
const PULSE_BAR_COUNT = 28;

let currentHostname = '';
let currentTabId = null;

function buildPulseStrip() {
  const strip = document.getElementById('pulse-strip');
  strip.innerHTML = '';
  for (let i = 0; i < PULSE_BAR_COUNT; i++) {
    const bar = document.createElement('div');
    bar.className = 'bar';
    bar.style.height = '3px';
    strip.appendChild(bar);
  }
}

function updatePulseStrip(level, score) {
  const bars = document.querySelectorAll('#pulse-strip .bar');
  const color = { LOW: 'var(--low)', MEDIUM: 'var(--medium)', HIGH: 'var(--high)' }[level] || 'var(--low)';

  // Deterministic "seismograph" pattern: amplitude scales with score,
  // jitter increases with level, so LOW reads as a flat calm line and
  // HIGH reads as visibly jagged.
  const amplitude = 2 + (score / 100) * 22;
  const jitter = level === 'HIGH' ? 1 : level === 'MEDIUM' ? 0.5 : 0.15;

  bars.forEach((bar, i) => {
    const wave = Math.sin(i * 0.9) * 0.5 + 0.5;
    const noise = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1);
    const h = 3 + amplitude * (wave * (1 - jitter) + noise * jitter);
    bar.style.height = Math.max(3, Math.min(26, h)).toFixed(1) + 'px';
    bar.style.background = color;
  });
}

function render(state) {
  const level = state ? state.level : 'LOW';
  const score = state ? state.score : 0;
  const reasons = (state && state.reasons) || [];
  const automation = (state && state.automation) || { score: 0, level: 'LOW', reasons: [] };

  document.getElementById('score-value').textContent = score;
  document.getElementById('level-label').textContent = LEVEL_TEXT[level] || 'Checking\u2026';
  document.querySelector('.score-section').className = 'score-section level-' + level.toLowerCase();

  const reasonsEl = document.getElementById('reasons');
  reasonsEl.className = 'reasons level-' + level.toLowerCase();
  reasonsEl.innerHTML = '';

  if (reasons.length === 0) {
    reasonsEl.innerHTML = '<div class="reason-empty">No risk signals right now.</div>';
  } else {
    for (const r of reasons) {
      const div = document.createElement('div');
      div.className = 'reason';
      div.textContent = r;
      reasonsEl.appendChild(div);
    }
  }

  const autoSection = document.getElementById('automation-section');
  if (automation.score > 0) {
    autoSection.hidden = false;
    document.getElementById('automation-level').textContent = LEVEL_TEXT[automation.level] || automation.level;
    document.getElementById('automation-dot').className = 'automation-dot level-' + automation.level.toLowerCase();
  } else {
    autoSection.hidden = true;
  }

  updatePulseStrip(level, score);
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function refresh() {
  const tab = await getActiveTab();
  if (!tab) return;
  currentTabId = tab.id;

  try {
    currentHostname = new URL(tab.url).hostname;
  } catch (e) {
    currentHostname = '';
  }
  document.getElementById('host-name').textContent = currentHostname || 'this page';

  chrome.runtime.sendMessage({ type: 'GET_TAB_STATE', tabId: tab.id }, (state) => {
    render(state);
  });
}

async function initTrustToggle() {
  const toggle = document.getElementById('trust-toggle');
  if (!currentHostname) {
    toggle.disabled = true;
    return;
  }

  const data = await chrome.storage.local.get(['trustedSites']);
  const trusted = data.trustedSites || [];
  toggle.checked = trusted.includes(currentHostname);

  toggle.addEventListener('change', async (e) => {
    if (!currentHostname || currentTabId === null) return;

    const stored = await chrome.storage.local.get(['trustedSites']);
    let list = stored.trustedSites || [];

    if (e.target.checked) {
      if (!list.includes(currentHostname)) list.push(currentHostname);
    } else {
      list = list.filter((h) => h !== currentHostname);
    }

    await chrome.storage.local.set({ trustedSites: list });
    chrome.tabs.sendMessage(currentTabId, { type: 'SET_PAUSED', paused: e.target.checked }).catch(() => {});
    render(e.target.checked ? { score: 0, level: 'LOW', reasons: [] } : null);
    refresh();
  });
}

async function initMessagingToggle() {
  const toggle = document.getElementById('messaging-toggle');

  const [enabledData, granted] = await Promise.all([
    chrome.storage.local.get(['messagingCheckEnabled']),
    chrome.permissions.contains({ origins: MESSAGING_URL_PATTERNS })
  ]);
  toggle.checked = !!enabledData.messagingCheckEnabled && granted;

  toggle.addEventListener('change', async (e) => {
    if (e.target.checked) {
      // Permission requests must run from a user gesture - this
      // change handler, fired by the user's own click, qualifies.
      chrome.permissions.request({ origins: MESSAGING_URL_PATTERNS }, async (wasGranted) => {
        if (wasGranted) {
          await chrome.storage.local.set({ messagingCheckEnabled: true });
        } else {
          toggle.checked = false;
        }
      });
    } else {
      await chrome.storage.local.set({ messagingCheckEnabled: false });
      chrome.permissions.remove({ origins: MESSAGING_URL_PATTERNS }).catch(() => {});
    }
  });
}

(async function init() {
  buildPulseStrip();
  await refresh();
  await initTrustToggle();
  await initMessagingToggle();
  setInterval(refresh, 1500);
})();
