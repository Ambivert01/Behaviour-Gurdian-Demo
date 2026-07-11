/**
 * Behaviour Guardian - content script (v0.2)
 *
 * PRIVACY CONTRACT (read this before touching this file):
 *   - We NEVER read `event.target.value`, `event.key` character values,
 *     or `clipboardData.getData(...)`. We only look at *which field*
 *     something happened in (via name/id/placeholder/autocomplete/type,
 *     to classify it as "otp" / "password" / "generic" etc.) and *when*.
 *   - Nothing captured here is written to disk or sent off-device,
 *     except the aggregate score + human-readable reason strings sent
 *     to our own background worker for the badge and popup.
 *   - `seenHosts` in chrome.storage.local stores hostnames only
 *     ("example.com"), never full URLs, query strings, or page content.
 */

(async function () {
  'use strict';

  const engine = new window.BehaviourGuardian.RiskEngine();
  const automation = new window.BehaviourGuardian.AutomationHeuristic();

  let paused = false;
  let bannerShown = false;

  const hostname = window.location.hostname;

  // ---- Per-site "don't monitor" preference --------------------------
  try {
    const data = await chrome.storage.local.get(['trustedSites']);
    const trusted = data.trustedSites || [];
    paused = trusted.includes(hostname);
  } catch (e) {
    // Fail open to monitoring if storage is unavailable for any reason.
  }

  // ---- Field / context classification --------------------------------
  const SENSITIVE_URL_PATTERN =
    /(pay|payment|checkout|upi|otp|bank|wallet|transfer|login|signin|sign-in|verify|kyc)/i;
  const SENSITIVE_FIELD_PATTERN =
    /(otp|cvv|pin|card|upi|password|pass|account|ifsc|aadhaar|aadhar|routing)/i;

  function classifyField(el) {
    if (!el || !el.tagName) return 'generic';
    const auto = (el.getAttribute && el.getAttribute('autocomplete')) || '';
    if (auto.toLowerCase().includes('one-time-code')) return 'otp';
    if (el.type === 'password') return 'password';

    const probe = [el.name, el.id, el.placeholder, el.getAttribute && el.getAttribute('aria-label')]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    if (SENSITIVE_FIELD_PATTERN.test(probe)) return 'sensitive';
    return 'generic';
  }

  function fieldKey(el, category) {
    const ident = (el.name || el.id || el.placeholder || '').toLowerCase().slice(0, 40);
    return category + '|' + ident;
  }

  function elementKey(el) {
    if (!el) return 'unknown';
    const label = (el.innerText || el.value || (el.getAttribute && el.getAttribute('aria-label')) || el.name || el.id || '')
      .trim()
      .toLowerCase()
      .slice(0, 40);
    return (el.tagName || 'x') + ':' + label;
  }

  function detectSensitiveContext() {
    if (SENSITIVE_URL_PATTERN.test(window.location.href)) return true;
    const fields = document.querySelectorAll('input, textarea');
    for (const f of fields) {
      if (classifyField(f) !== 'generic') return true;
    }
    return false;
  }

  engine.setSensitiveContext(detectSensitiveContext());

  // ---- "First time monitored on this exact site" context ------------
  // Deliberately weak, capped, and never counts toward the two-signal
  // minimum on its own (see riskEngine.js). Only activates once the
  // extension has some browsing history to compare against, so it
  // doesn't fire on literally every site right after install.
  try {
    const seenData = await chrome.storage.local.get(['seenHosts']);
    const seenHosts = seenData.seenHosts || [];

    if (engine.sensitiveContext && seenHosts.length >= 15 && !seenHosts.includes(hostname)) {
      engine.setNewDomainContext(true);
    }

    if (!seenHosts.includes(hostname)) {
      seenHosts.push(hostname);
      const capped = seenHosts.slice(-300); // hostnames only, capped list
      chrome.storage.local.set({ seenHosts: capped }).catch(() => {});
    }
  } catch (e) {
    // Non-critical; skip this context signal if storage isn't available.
  }

  // SPAs (checkout flows especially) often swap form content in place
  // without a navigation, so re-check periodically via a light mutation
  // observer rather than only on load.
  let mutationScheduled = false;
  const observer = new MutationObserver(() => {
    if (mutationScheduled) return;
    mutationScheduled = true;
    setTimeout(() => {
      engine.setSensitiveContext(detectSensitiveContext());
      mutationScheduled = false;
    }, 500);
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });

  // ---- Event listeners -------------------------------------------------

  document.addEventListener(
    'keydown',
    (e) => {
      if (paused) return;
      engine.recordKeydown(e.key === 'Backspace');
      automation.recordKeydown();
    },
    true
  );

  document.addEventListener(
    'paste',
    (e) => {
      if (paused) return;
      engine.recordPaste(classifyField(e.target));
    },
    true
  );

  document.addEventListener(
    'focusin',
    (e) => {
      if (paused) return;
      const category = classifyField(e.target);
      const sensitive = category !== 'generic';
      engine.recordFocusChange(sensitive ? fieldKey(e.target, category) : null, sensitive);
    },
    true
  );

  document.addEventListener(
    'click',
    (e) => {
      if (paused) return;
      engine.recordClick();

      const submitLike = e.target.closest && e.target.closest('button, input[type="submit"]');
      if (submitLike) {
        const label = (submitLike.innerText || submitLike.value || '').toLowerCase();
        if (/pay|submit|confirm|send|transfer|verify/.test(label)) {
          engine.recordSubmitAttempt(elementKey(submitLike));
        }
      }
    },
    true
  );

  // Mouse-only pointer tracking for the automation heuristic. Using
  // pointerdown + pointerType==='mouse' (rather than the generic click
  // event) deliberately excludes touch input and keyboard-activated
  // clicks, both of which never fire mousemove and would otherwise
  // look identical to a script clicking blind.
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (paused) return;
      if (e.pointerType === 'mouse') automation.recordMouseClick();
    },
    true
  );

  let lastMoveRecorded = 0;
  document.addEventListener(
    'mousemove',
    () => {
      if (paused) return;
      const t = Date.now();
      if (t - lastMoveRecorded > 100) {
        lastMoveRecorded = t;
        automation.recordMousemove();
      }
    },
    true
  );

  document.addEventListener(
    'submit',
    (e) => {
      if (paused) return;
      const submitter = e.submitter ? elementKey(e.submitter) : 'form:' + (e.target.name || e.target.id || 'unnamed');
      engine.recordSubmitAttempt(submitter);
    },
    true
  );

  document.addEventListener('visibilitychange', () => {
    if (paused) return;
    engine.recordVisibilityChange();
  });

  let lastScrollY = window.scrollY;
  window.addEventListener(
    'scroll',
    () => {
      if (paused) return;
      const y = window.scrollY;
      if (Math.abs(y - lastScrollY) > 400) engine.recordScrollJump();
      lastScrollY = y;
    },
    { capture: true, passive: true }
  );

  // ---- Scoring loop ------------------------------------------------

  function evaluate() {
    if (paused) return;

    const result = engine.computeScore();
    const autoResult = automation.computeScore();

    chrome.runtime
      .sendMessage({
        type: 'RISK_UPDATE',
        score: result.score,
        level: result.level,
        reasons: result.reasons,
        behaviourSignalCount: result.behaviourSignalCount,
        automation: autoResult,
        url: hostname
      })
      .catch(() => {
        // Background worker may not be ready yet - safe to ignore.
      });

    if (result.level === 'HIGH' && !bannerShown) {
      showWarningBanner();
    }
    if (result.level !== 'HIGH' && bannerShown) {
      bannerShown = false; // allow the banner to reappear if risk spikes again
    }
  }

  let evaluateInterval = setInterval(evaluate, 1200);

  function showWarningBanner() {
    bannerShown = true;

    const existing = document.getElementById('behaviour-guardian-banner-host');
    if (existing) existing.remove();

    const host = document.createElement('div');
    host.id = 'behaviour-guardian-banner-host';
    host.style.all = 'initial';
    document.documentElement.appendChild(host);

    const shadow = host.attachShadow({ mode: 'closed' });
    shadow.innerHTML = `
      <style>
        .bg-banner {
          position: fixed; top: 0; left: 0; right: 0; z-index: 2147483647;
          font-family: -apple-system, "Segoe UI", Roboto, sans-serif;
          background: #fff4e5; border-bottom: 3px solid #d97706;
          color: #7c2d12; padding: 14px 20px; display: flex; gap: 16px;
          align-items: center; box-shadow: 0 2px 8px rgba(0,0,0,0.15);
        }
        .bg-icon { font-size: 20px; flex-shrink: 0; line-height: 1; }
        .bg-text { flex: 1; font-size: 14px; line-height: 1.45; }
        .bg-text b { display: block; font-size: 15px; margin-bottom: 2px; }
        .bg-actions { display: flex; gap: 8px; flex-shrink: 0; }
        .bg-btn {
          border: none; border-radius: 6px; padding: 8px 14px; font-size: 13px;
          cursor: pointer; font-weight: 600; white-space: nowrap;
        }
        .bg-btn.primary { background: #d97706; color: white; }
        .bg-btn.secondary { background: transparent; color: #7c2d12; border: 1px solid #d97706; }
      </style>
      <div class="bg-banner" role="alert">
        <div class="bg-icon">&#9888;</div>
        <div class="bg-text">
          <b>Your activity on this page looks rushed or pressured.</b>
          If someone is telling you what to type right now, on a call, on WhatsApp, or by
          message, it's okay to stop and check with them later, on your own terms.
          This pattern is common in scam calls that push you to act fast.
        </div>
        <div class="bg-actions">
          <button class="bg-btn secondary" id="bg-dismiss">Dismiss</button>
          <button class="bg-btn primary" id="bg-ok">I understand, continue</button>
        </div>
      </div>
    `;

    const remove = () => host.remove();
    shadow.getElementById('bg-dismiss').addEventListener('click', remove);
    shadow.getElementById('bg-ok').addEventListener('click', remove);
  }

  // Only ever trust messages from this extension's own scripts (popup,
  // background) - see OWASP's guidance on insecure message passing.
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (sender.id !== chrome.runtime.id) return;

    if (msg.type === 'SET_PAUSED') {
      paused = !!msg.paused;

      if (paused) {
        engine.reset();
        clearInterval(evaluateInterval);
        evaluateInterval = null;
        const banner = document.getElementById('behaviour-guardian-banner-host');
        if (banner) banner.remove();
        bannerShown = false;
        chrome.runtime
          .sendMessage({ type: 'RISK_UPDATE', score: 0, level: 'LOW', reasons: [], behaviourSignalCount: 0, url: hostname })
          .catch(() => {});
      } else if (!evaluateInterval) {
        evaluateInterval = setInterval(evaluate, 1200);
      }

      sendResponse({ ok: true });
    }
  });
})();
