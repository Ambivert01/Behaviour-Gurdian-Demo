# Setup

Two ways to run this, depending on what you want to do.

## 1. See it work in 30 seconds (no install) - for a demo or judges

Open `demo/demo.html` directly in any browser (double-click it, or drag it
into a browser window). It's a single self-contained file - no server, no
build step, nothing to install.

On the page:

1. Click **"Simulate a calm, normal user"** - watch the dashboard stay
   green/low, even though it ends in a real payment button click.
2. Click **"Simulate a panicked scam victim"** - watch the score climb,
   the reasons list fill in, and a warning banner appear at the top of
   the page, all within a few seconds.
3. Click **"Simulate a script/bot (no human)"** - watch the separate
   "Automation pattern" indicator light up instead of the panic score,
   demonstrating that a bot and a panicking human produce different,
   non-overlapping signals.
4. Click **Reset**, then try typing into the fields yourself, pasting
   into the OTP field a few times, and switching tabs and back - the
   engine reacts to real input exactly the same way.

This runs the identical scoring logic as the real extension
(`extension/riskEngine.js`), just wired up standalone for demo purposes.

## 2. Load the real extension - for actual use or a technical review

1. Open `chrome://extensions` (or `edge://extensions`).
2. Turn on **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select the `extension/` folder.
4. Visit any page with a form. Click the toolbar icon to see the live
   risk score for that tab.
5. To see the warning banner fire for real: on a page with a
   password/OTP-looking field, type quickly, paste into it a few times,
   switch tabs and back a couple of times, then click a
   "submit"/"pay"-labelled button. That combination is what the two-
   signal rule is designed to catch - see `README.md` for exactly which
   patterns are being measured and why.

There are no icon files bundled, so Chrome will show a placeholder
toolbar icon until you add real `16/48/128` px PNGs and reference them in
`extension/manifest.json`.

### Optional: messaging-tab check

In the popup, there's a toggle for "Also check if WhatsApp/Telegram Web
is open." It's off by default. Turning it on triggers a real browser
permission prompt - only once you accept it does the extension gain the
ability to see whether one of those specific tabs exists elsewhere in
your browser, and even then it only ever adds a small bonus on top of an
already-detected behavioural pattern.

## Where to go next

- `README.md` - short project overview, screenshots, tech stack.
- `PROJECT_DOCUMENTATION.md` - the full pitch: problem, objectives,
  complete feature detail, use cases, workflow, before/after,
  limitations, future scope.
- `TECHNICAL_DOCS.md` - architecture, the code-level pattern coverage
  matrix, privacy/security detail, and testing/deployment checklists.
- `extension/riskEngine.js` - the scoring logic itself, heavily commented.
