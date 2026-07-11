> Deep technical reference: architecture, the full pattern-coverage matrix (code-level), and testing/deployment checklists.
> For the project pitch (problem, features, use cases, no code), see `PROJECT_DOCUMENTATION.md`.
> For install steps, see `SETUP.md`. For the short overview, see `README.md`.

# Behaviour Guardian

A browser extension (plus a standalone demo) that watches *how* someone
interacts with a page - typing rhythm, paste frequency, tab-switching,
retry behaviour - and shows a calm, dismissible warning when that pattern
looks like someone being rushed or pressured, rather than someone
browsing normally. It never reads *what* was typed, only *how*.

```
behaviour-guardian/
├── SETUP.md              <- start here
├── README.md              <- this file (architecture, coverage, checklists)
├── extension/              <- the actual Chrome/Edge/Firefox (MV3) extension
│   ├── manifest.json
│   ├── riskEngine.js       <- pure scoring logic, zero DOM/network access
│   ├── content.js          <- captures event metadata, injects the warning
│   ├── background.js       <- per-tab state, badge, optional cross-tab check
│   ├── popup.html/js/css   <- toolbar popup UI
└── demo/
    └── demo.html            <- single-file, no-install demo for a live walkthrough
```

## Positioning this honestly

Behavioral biometrics for fraud detection is an established enterprise
category - vendors like BioCatch, NuData (Mastercard), and Feedzai have
sold server-side risk scoring to banks for years, on the same broad idea
(mouse/keystroke/session dynamics as a fraud signal).

What's genuinely different here is narrower but real:

- **Client-side and transparent.** Runs in the person's own browser; the
  scoring rules are plain, readable code - not a purchased black-box
  score a bank's fraud team reviews after the fact.
- **User-facing, not just back-office.** The warning goes to the person
  at risk, in the moment, not to an analyst reviewing flagged sessions
  later.
- **Works on any site**, with no integration required from the site owner.

**The honest limitation, stated plainly:** this only helps someone who is
*behaviourally* showing stress - typing bursts, repeated pasting, frantic
tab-switching, retried actions. Someone who calmly and confidently enters
a scammer's payment details because they're fully convinced won't trip
any of these signals. No behavioural system - this one or an enterprise
vendor's - can help there. That's worth saying up front, not hiding.

## Architecture

```
Page activity (keydown, paste, focus, click, scroll, submit, visibility)
        |
Content script  -- reads event *metadata* only, never values
        |
        +-- Risk engine (panic score)   -- sliding-window scoring, on-device
        +-- Automation heuristic (bot score) -- separate, opposite signature
        |
        +--> Warning banner (shown on the page only if panic risk is HIGH)
        |
        +--> Background service worker -- per-tab state, badge, optional
        |         cross-tab "is a messaging app open too?" check
        |
        +--> Popup UI -- on-demand detail view + per-site opt-out toggle
```

## Full pattern coverage matrix

Every behavioural pattern discussed while scoping this project, and its
implementation status. This is the honest accounting - some ideas are
implemented, some are implemented differently than first described (with
the reason why), and some are explicitly out of scope.

| # | Pattern | Status | Where / why |
|---|---|---|---|
| 1 | Rapid, sustained typing | **Implemented** | `riskEngine.js` → `rapidTyping` |
| 2 | High backspace / correction rate | **Implemented** | `highBackspace` |
| 3 | Multiple paste events in a short time | **Implemented** | `multiPaste` |
| 4 | Repeated pasting into OTP/card/PIN specifically | **Implemented** | `sensitivePasteRepeat` (extra weight on top of #3) |
| 5 | Frequent focus/blur switching between fields | **Implemented** | `focusChurn` |
| 6 | Repeatedly re-checking the *same* sensitive field (e.g. UPI ID checked 3-6×) | **Implemented** | `fieldRevisit` - tracks per-field key, not just aggregate focus count |
| 7 | Rapid, repeated clicking | **Implemented** | `panicClick` |
| 8 | Retrying the same failed payment/submit action | **Implemented** | `retrySameControl` - tracks per-button key |
| 9 | Tab switching / frequent visibility changes | **Implemented** | `tabSwitch`, via the Page Visibility API |
| 10 | Companion messaging app open at the same time (WhatsApp/Telegram "instructing" pattern) | **Implemented, opt-in** | `background.js` cross-tab check, requires explicit permission grant - see "Why this is opt-in" below |
| 11 | Sensitive page context (payment/OTP/login URL or field names) | **Implemented** | `sensitiveContext` |
| 12 | Rushed final submit right after a burst of activity | **Implemented** | `rushedSubmit` |
| 13 | Erratic/rapid scrolling | **Implemented** | `scrollJitter` |
| 14 | Long idle wait, then a sudden burst (waiting for a scammer's instruction, then acting) | **Implemented** | `idleThenBurst` |
| 15 | Submitting sensitive info within seconds of arriving on the page | **Implemented** | `fastDwellSubmit` |
| 16 | Unfamiliar / first-time site, as a risk multiplier | **Implemented, capped** | `newDomain` - deliberately weak (+8), never counts toward the 2-signal minimum on its own, and only activates once the extension has ≥15 sites of browsing history, to avoid flagging everything on day one |
| 17 | Bot / automation precision (too-perfect timing, no cursor movement, exam autopilot, checkout bots) | **Implemented as a separate score** | `AutomationHeuristic` - deliberately *not* merged into the panic score, because a bot's signature (uniform, fast, no hesitation) is the near-opposite of a panicking human's (erratic, bursty, corrects itself) |
| 18 | Multi-step form / wizard progression timing (time per step) | **Partial** | Approximated via dwell time + idle-then-burst + field revisit; true per-step tracking needs site-specific step detection, which is out of scope for a generic extension |
| 19 | Long-term session timeline / behavioural profile per user | **Deliberately not implemented** | Would require persistent, cross-site profiling - a privacy cost this project isn't willing to pay. The engine is intentionally windowed and disposable (per tab, per episode) |
| 20 | Cross-site correlation (same OTP pasted into multiple different sites/tabs) | **Deliberately not implemented** | Would require either reading clipboard content or cross-tab page content - both are the exact privacy invasion this tool is designed to avoid |
| 21 | ML classifier / behavioural clustering / Siamese network scoring | **Not implemented - rule-based by design** | On-device, every-keystroke scoring needs to be cheap and auditable; see "Why rules, not ML" below |
| 22 | Website/URL reputation, domain age, SSL/phishing checks | **Deliberately out of scope** | Different problem (site safety), already well-served by Safe Browsing / Chrome's built-in checks. This project is behaviour-only, by design - see Positioning above |

### Why rules, not ML

Two reasons. First, latency: this has to score on every keystroke on
every page with no perceptible delay - a lightweight rule engine is the
right tool, not a model inference call. Second, trust: a false "you're
being scammed" warning has a real cost, and rules are auditable in a way
a trained classifier isn't. It's obvious from reading `riskEngine.js`
*why* a given score fired. The weights are a reasonable hand-tuned
starting point, not a validated model - see Testing below for how to
change that.

### Why the messaging-app check is opt-in

Detecting whether WhatsApp Web/Telegram Web is open in another tab is
useful signal, but it requires the extension to be able to see the URLs
of *other* tabs - a meaningfully bigger privacy footprint than reading
metadata on the current page. So it: (a) ships **off by default**, (b)
requires the user to flip a toggle in the popup, which triggers a real
browser permission prompt (`chrome.permissions.request`), and (c) only
ever adds a small bonus on top of an *already-detected* behavioural
pattern - it can never by itself trigger a warning.

## Privacy and security, concretely

- No `event.key` characters, no `input.value`, no
  `clipboardData.getData(...)` are ever read. Field classification uses
  only `name` / `id` / `placeholder` / `autocomplete` / `type`.
- Nothing is sent off-device. All messaging stays inside the extension
  (content script → background worker, same browser, same machine).
- `chrome.storage.local` holds only: hostnames the user opted out of
  monitoring, a capped list of previously-seen hostnames (no paths, no
  content), and one boolean for the messaging-check opt-in.
- Every message listener checks `sender.id === chrome.runtime.id` before
  acting - a content script that trusts any `postMessage`/
  `runtime.sendMessage` caller is a common real-world extension
  vulnerability (OWASP's browser-extension guidance flags this
  specifically).
- Strict `content_security_policy` - no remote code, no inline `eval`.
- Base permissions are `storage` and `activeTab` only. The messaging-tab
  check uses `optional_host_permissions`, requested explicitly and
  revocable from the popup.

## Testing checklist

- [ ] **Unit-level:** `riskEngine.js` and the `AutomationHeuristic` class
      have zero DOM/network dependencies - feed them synthetic event
      sequences under plain Node and assert the resulting level. The
      `demo/demo.html` simulation buttons are a good source of known
      input/output pairs to turn into real test cases.
- [ ] **False-positive pass:** fast-but-calm form filling, legitimate
      one-off copy-paste, normal tab switching while multitasking -
      confirm none of these alone reach MEDIUM.
- [ ] **True-positive pass:** run all three `demo/demo.html` simulations
      and confirm the panic score reaches HIGH for the scam simulation
      and the automation score reaches HIGH for the bot simulation, with
      the normal simulation staying at LOW.
- [ ] **Sensitive-field classification:** verify `classifyField` catches
      real OTP/card inputs on a few live bank/payment sandbox
      environments, not just synthetic markup.
- [ ] **Performance:** check CPU/memory in Chrome's Task Manager on a
      busy page - the interval-based `evaluate()`, the mutation
      observer, and the throttled `mousemove` listener are the main cost
      centers.
- [ ] **SPA re-detection:** navigate within a single-page checkout flow
      and confirm `sensitiveContext` updates without a full reload.
- [ ] **Message security:** confirm `content.js` and `background.js`
      ignore any message where `sender.id !== chrome.runtime.id`.
- [ ] **Accessibility:** confirm the automation heuristic does *not*
      fire for keyboard-only or touch-only navigation (it's gated on
      `pointerType === 'mouse'` specifically for this reason - verify it
      stays that way if this code is touched).
- [ ] **Cross-browser:** Firefox/Edge use the same WebExtensions APIs;
      re-verify `chrome.*` calls resolve there.

## Before publishing to a store

- [ ] Add real icons (`16/48/128` px PNGs) and reference them in
      `manifest.json` - none are bundled here.
- [ ] Write a plain-language privacy policy page (the "Privacy and
      security" section above is a solid starting draft) and link it in
      the store listing.
- [ ] Re-confirm MV3 compliance: no remote code, no `eval`, permissions
      match what's actually used.
- [ ] Decide and document a threshold recalibration process - ship the
      current weights as a reasonable starting point, not a validated
      model, and say so if you present this.

## Known gaps / next steps

- **Calm-victim blind spot** - see Positioning above. Worth stating
  plainly, not overselling coverage.
- **No persistence across service-worker restarts** - by design; state
  is disposable and rebuilds from the next event.
- **Static rule weights** - a natural next step is logging *only*
  aggregate outcomes (with explicit consent) to tune thresholds, or a
  small on-device classifier once there's labelled data to train on.
  Neither is implemented here.
- **No options page yet** - thresholds are hardcoded in `riskEngine.js`;
  exposing them as adjustable settings is a reasonable v2 addition.
