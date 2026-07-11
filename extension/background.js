/**
 * Behaviour Guardian - background service worker (v0.2)
 *
 * Holds per-tab risk state in memory only (a service worker can be
 * killed and restarted by the browser at any time under MV3 - that's
 * fine here, since state is disposable and rebuilds from the next
 * RISK_UPDATE message).
 *
 * This worker never sees keystroke content, field values, or clipboard
 * data - only the aggregate { score, level, reasons } that content.js
 * computed locally, plus the hostname for display.
 *
 * Optional feature: if the user has explicitly opted in (popup toggle)
 * and granted the optional host permission for known messaging-app
 * domains, this worker checks whether one of those tabs is open at the
 * same time as a rushed-behaviour episode, and adds a small bonus. This
 * reflects a pattern described repeatedly in real scam reports: victim
 * switches between a messaging app (getting instructions) and a
 * banking/payment tab. It is OFF by default and requires an explicit
 * permission grant - see popup.js.
 */

const tabState = new Map(); // tabId -> { score, level, reasons, url, automation, updatedAt }

const BADGE_COLORS = {
  LOW: '#16a34a',
  MEDIUM: '#d97706',
  HIGH: '#dc2626'
};

const MESSAGING_URL_PATTERNS = ['*://web.whatsapp.com/*', '*://web.telegram.org/*'];

async function isMessagingTabOpenConcurrently() {
  try {
    const stored = await chrome.storage.local.get(['messagingCheckEnabled']);
    if (!stored.messagingCheckEnabled) return false;

    const granted = await chrome.permissions.contains({ origins: MESSAGING_URL_PATTERNS });
    if (!granted) return false;

    const tabs = await chrome.tabs.query({ url: MESSAGING_URL_PATTERNS });
    return tabs.length > 0;
  } catch (e) {
    return false;
  }
}

async function handleRiskUpdate(msg, tabId) {
  let score = msg.score;
  let level = msg.level;
  const reasons = (msg.reasons || []).slice();

  // Only ever apply the cross-tab bonus on top of an already-genuine
  // behavioural pattern (>=2 signals) - never as the sole reason for
  // a warning, consistent with the two-signal rule in riskEngine.js.
  if ((msg.behaviourSignalCount || 0) >= 2) {
    const messagingOpen = await isMessagingTabOpenConcurrently();
    if (messagingOpen) {
      score = Math.min(100, score + 10);
      reasons.push('A messaging app tab (e.g. WhatsApp Web) appears to be open at the same time');
      if (score >= 70) level = 'HIGH';
      else if (score >= 40 && level === 'LOW') level = 'MEDIUM';
    }
  }

  tabState.set(tabId, {
    score,
    level,
    reasons,
    url: msg.url,
    automation: msg.automation || { score: 0, level: 'LOW', reasons: [] },
    updatedAt: Date.now()
  });

  chrome.action.setBadgeText({ tabId, text: level === 'LOW' ? '' : String(score) });
  chrome.action.setBadgeBackgroundColor({ tabId, color: BADGE_COLORS[level] || BADGE_COLORS.LOW });
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // Only trust messages from this extension's own scripts.
  if (sender.id !== chrome.runtime.id) return;

  if (msg.type === 'RISK_UPDATE' && sender.tab && typeof sender.tab.id === 'number') {
    handleRiskUpdate(msg, sender.tab.id);
    return; // fire-and-forget; no response needed for this message type
  }

  if (msg.type === 'GET_TAB_STATE') {
    sendResponse(tabState.get(msg.tabId) || null);
    return true; // keep the channel open for the async sendResponse above
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  tabState.delete(tabId);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  // A fresh navigation starts a fresh behavioural episode.
  if (changeInfo.status === 'loading') {
    tabState.delete(tabId);
    chrome.action.setBadgeText({ tabId, text: '' });
  }
});
