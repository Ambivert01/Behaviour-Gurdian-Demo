<div align="center">

# 🛡️ Behaviour Guardian

**Not "is this website safe?" — "is this person being rushed right now?"**

A browser extension that watches *how* you type, click, and switch tabs -
never *what* you type - and warns you in real time when your own
behaviour starts to look like someone being coached through a scam.

</div>

---

## What it looks like

**Calm, normal browsing - nothing shown:**

![Calm state](docs/screenshot-calm.png)

**A rushed, panicked session - detected and explained in plain language:**

![Scam warning triggered](docs/screenshot-scam-warning.png)

## Demo

No install needed - open [`demo/demo.html`](demo/demo.html) in any
browser and click **"Simulate a panicked scam victim"** to watch it
detect and warn, live, in a few seconds. There's no hosted live link yet
(see Future Scope in the docs) - this file is fully self-contained.

## The problem

Most scams don't happen on fake websites. They happen on the **real**
bank login, the **real** UPI app, while a scammer coaches the victim
in real time over a call or WhatsApp. Every existing tool checks whether
the *site* is safe. Nothing checks whether the *person* is currently
being rushed into an unsafe action on a perfectly safe site.

## The solution

Behaviour Guardian scores on-page behaviour - typing bursts, repeated
pasting into sensitive fields, frantic tab-switching, retried actions -
against a transparent rule set, entirely on-device, and shows a calm,
dismissible warning the moment two or more of those signals fire
together. It never reads a keystroke, password, or clipboard value, and
nothing ever leaves the browser.

## Main features

- 🔎 **15 behavioural signals** - rapid typing, backspace bursts, repeated
  pasting into OTP/card fields, focus churn, field re-checking, panic
  clicking, retried payments, tab-switching, erratic scrolling,
  idle-then-burst activity, fast-dwell submission, and more.
- 🤖 **Separate bot/automation detector** - a script driving the page has
  the opposite signature to a panicking human, so it gets its own score.
- ⚠️ **Calm, dismissible on-page warning** - a nudge, never a block.
- 📊 **Popup dashboard** - live score, plain-language reasons, a
  "pulse strip" visual.
- 🔕 **Per-site opt-out**, persisted locally.
- 🔒 **Optional, explicitly-consented** cross-tab check for a
  concurrently open messaging app.
- 🧪 **Standalone demo** - the real scoring engine, no install required.

Full detail on every signal: [`PROJECT_DOCUMENTATION.md`](PROJECT_DOCUMENTATION.md#6-complete-features-detail).

## Tech stack

Vanilla JavaScript (ES6+), Chrome Extension **Manifest V3**, HTML5/CSS3,
and the browser's own WebExtensions APIs (`storage`, `tabs`,
`permissions`, `action`). No frameworks, no build step, no external
runtime dependencies - the entire scoring engine is dependency-free and
runs the same in the extension and in the standalone demo.

## Architecture

![Architecture](docs/architecture.svg)

```
Page activity -> Content script (metadata only) -> Risk engine
    -> Warning banner (if HIGH)  |  Background worker -> Popup UI
```

Full diagram and component breakdown: [`TECHNICAL_DOCS.md`](TECHNICAL_DOCS.md#architecture).

## Folder structure

```
behaviour-guardian/
├── extension/     the actual browser extension (MV3)
├── demo/          demo.html - standalone, no-install demo
├── docs/          screenshots + architecture diagram
├── README.md, PROJECT_DOCUMENTATION.md, TECHNICAL_DOCS.md, SETUP.md
└── LICENSE
```

## Quick start

1. Open `chrome://extensions`, enable **Developer mode**.
2. Click **Load unpacked**, select the `extension/` folder.
3. Visit any page with a form - click the toolbar icon to see it live.

Full walkthrough, including the messaging-app opt-in permission flow:
[`SETUP.md`](SETUP.md).

## Documentation

| Doc | What's in it |
|---|---|
| [`PROJECT_DOCUMENTATION.md`](PROJECT_DOCUMENTATION.md) | Problem, objectives, full feature detail, use cases, workflow, before/after, limitations, future scope - the full pitch |
| [`TECHNICAL_DOCS.md`](TECHNICAL_DOCS.md) | Architecture, code-level pattern coverage matrix, privacy/security detail, testing & deployment checklists |
| [`SETUP.md`](SETUP.md) | How to run the demo and load the extension |

## Deployment

Not yet published to the Chrome Web Store or Firefox Add-ons - see
"Before publishing" in `TECHNICAL_DOCS.md` for exactly what's left
(icons, privacy-policy page, MV3 compliance re-check) before that step.

## License

[MIT](LICENSE) - free to use, modify, and build on. Replace the
placeholder copyright holder in `LICENSE` with your own name/team before
submitting or publishing.
