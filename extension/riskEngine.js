/**
 * Behaviour Guardian - Risk Engine (v0.2)
 *
 * Pure scoring logic. No DOM access, no network access, no storage access.
 * It only ever sees *metadata* about events (a type, a timestamp, and a
 * coarse category like "otp" or "generic") - never a keystroke character,
 * a field's value, or clipboard contents. That guarantee is enforced by
 * the caller (content.js), not by this file, so keep it that way when
 * extending: if you find yourself passing a string of real user input
 * into this module, stop - that data does not belong here.
 *
 * Two engines live in this file:
 *
 *   1. BehaviourRiskEngine - "is this person being rushed or pressured?"
 *      Signature: bursts, corrections, repeated re-checking, erratic
 *      timing. This is the primary product surface.
 *
 *   2. AutomationHeuristic - "is this literally a script, not a person?"
 *      Signature: unnaturally *uniform* timing, clicks with no cursor
 *      movement beforehand. This is a deliberately separate score, not
 *      folded into the panic score, because the two have opposite
 *      shapes - a panicking human is erratic and slow-then-fast; a bot
 *      is uniform and fast-with-no-hesitation. Merging them would
 *      produce a number that means nothing.
 *
 * Design rule for BehaviourRiskEngine: a single odd action never raises
 * the level past LOW. At least two distinct *behavioural* signal
 * categories have to fire together before anything is MEDIUM or HIGH.
 * "Context" signals (this page looks sensitive; you haven't been
 * monitored on this exact site before) adjust the score but never count
 * toward that two-signal minimum on their own - a brand-new sensitive
 * page with zero unusual behaviour on it should never alone trigger a
 * warning.
 */

(function (global) {
  'use strict';

  const WINDOW_SHORT_MS = 8000;
  const WINDOW_MEDIUM_MS = 45000;

  const IDLE_GAP_MS = 15000;
  const BURST_WINDOW_MS = 4000;
  const BURST_MIN_COUNT = 6;
  const FAST_DWELL_MS = 6000;

  const WEIGHTS = {
    rapidTyping: 20,
    highBackspace: 15,
    multiPaste: 20,
    sensitivePasteRepeat: 10,
    focusChurn: 15,
    fieldRevisit: 15,
    panicClick: 15,
    retrySameControl: 15,
    tabSwitch: 15,
    scrollJitter: 10,
    idleThenBurst: 15,
    fastDwellSubmit: 15,
    rushedSubmit: 15,
    sensitiveContext: 10,
    newDomain: 8
  };

  const THRESHOLDS = {
    rapidTypingCount: 15,
    highBackspaceCount: 5,
    multiPasteCount: 3,
    focusChurnCount: 10,
    fieldRevisitCount: 3,
    panicClickCount: 12,
    retrySameControlCount: 3,
    tabSwitchCount: 3,
    scrollJumpCount: 4,
    scrollJumpPx: 400
  };

  function now() {
    return Date.now();
  }

  function countByKey(entries) {
    const counts = new Map();
    for (const e of entries) counts.set(e.key, (counts.get(e.key) || 0) + 1);
    let max = 0;
    for (const v of counts.values()) if (v > max) max = v;
    return max;
  }

  class BehaviourRiskEngine {
    constructor(overrides) {
      this.weights = Object.assign({}, WEIGHTS, overrides && overrides.weights);
      this.thresholds = Object.assign({}, THRESHOLDS, overrides && overrides.thresholds);

      this.startTime = now();

      this.events = {
        keydown: [],
        backspace: [],
        paste: [], // { t, sensitive }
        focus: [],
        fieldRevisit: [], // { t, key }
        click: [],
        submit: [], // t only, drives "rushedSubmit"
        submitByControl: [], // { t, key }, drives "retrySameControl"
        visibility: [],
        scrollJump: [],
        fastDwellSubmit: []
      };

      this.allEvents = []; // every recorded timestamp, for idle-then-burst detection

      this.sensitiveContext = false;
      this.newDomainContext = false;

      this.lastResult = { score: 0, level: 'LOW', reasons: [] };
    }

    setSensitiveContext(isSensitive) {
      this.sensitiveContext = !!isSensitive;
    }

    setNewDomainContext(isNew) {
      this.newDomainContext = !!isNew;
    }

    _touch() {
      const t = now();
      this.allEvents.push(t);
      const cutoff = t - WINDOW_MEDIUM_MS;
      while (this.allEvents.length && this.allEvents[0] < cutoff) this.allEvents.shift();
      return t;
    }

    recordKeydown(isBackspace) {
      const t = this._touch();
      this.events.keydown.push(t);
      if (isBackspace) this.events.backspace.push(t);
    }

    recordPaste(targetCategory) {
      const t = this._touch();
      this.events.paste.push({ t, sensitive: targetCategory !== 'generic' });
    }

    recordFocusChange(fieldKey, sensitive) {
      const t = this._touch();
      this.events.focus.push(t);
      if (sensitive && fieldKey) {
        this.events.fieldRevisit.push({ t, key: fieldKey });
      }
    }

    recordClick() {
      const t = this._touch();
      this.events.click.push(t);
    }

    recordVisibilityChange() {
      const t = this._touch();
      this.events.visibility.push(t);
    }

    recordScrollJump() {
      const t = this._touch();
      this.events.scrollJump.push(t);
    }

    recordSubmitAttempt(controlKey) {
      const t = this._touch();
      this.events.submit.push(t);
      if (controlKey) {
        this.events.submitByControl.push({ t, key: controlKey });
      }
      if (this.sensitiveContext && t - this.startTime < FAST_DWELL_MS) {
        this.events.fastDwellSubmit.push(t);
      }
    }

    reset() {
      Object.keys(this.events).forEach((k) => (this.events[k] = []));
      this.allEvents = [];
      this.startTime = now();
    }

    _pruneShort(list) {
      const cutoff = now() - WINDOW_SHORT_MS;
      while (list.length && list[0] < cutoff) list.shift();
    }

    _pruneAll() {
      this._pruneShort(this.events.keydown);
      this._pruneShort(this.events.backspace);
      this._pruneShort(this.events.focus);
      this._pruneShort(this.events.click);
      this._pruneShort(this.events.scrollJump);

      const mediumCutoff = now() - WINDOW_MEDIUM_MS;
      this.events.paste = this.events.paste.filter((e) => e.t >= mediumCutoff);
      this.events.fieldRevisit = this.events.fieldRevisit.filter((e) => e.t >= mediumCutoff);
      this.events.submit = this.events.submit.filter((t) => t >= mediumCutoff);
      this.events.submitByControl = this.events.submitByControl.filter((e) => e.t >= mediumCutoff);
      this.events.visibility = this.events.visibility.filter((t) => t >= mediumCutoff);
      this.events.fastDwellSubmit = this.events.fastDwellSubmit.filter((t) => t >= mediumCutoff);
    }

    _detectIdleThenBurst() {
      const events = this.allEvents;
      if (events.length < BURST_MIN_COUNT + 1) return false;

      for (let i = 1; i < events.length; i++) {
        if (events[i] - events[i - 1] >= IDLE_GAP_MS) {
          let count = 0;
          for (let j = i; j < events.length && events[j] - events[i] <= BURST_WINDOW_MS; j++) {
            count++;
          }
          if (count >= BURST_MIN_COUNT) return true;
        }
      }
      return false;
    }

    /**
     * Recomputes the current risk score from the retained event windows.
     * Returns { score, level, reasons, behaviourSignalCount }.
     */
    computeScore() {
      this._pruneAll();

      const w = this.weights;
      const th = this.thresholds;

      const behaviourReasons = [];
      const contextReasons = [];
      let score = 0;

      if (this.events.keydown.length >= th.rapidTypingCount) {
        score += w.rapidTyping;
        behaviourReasons.push('Very fast, continuous typing');
      }

      if (this.events.backspace.length >= th.highBackspaceCount) {
        score += w.highBackspace;
        behaviourReasons.push('Repeated corrections (frequent backspace)');
      }

      if (this.events.paste.length >= th.multiPasteCount) {
        score += w.multiPaste;
        behaviourReasons.push('Multiple paste actions in a short time');

        const sensitivePastes = this.events.paste.filter((e) => e.sensitive).length;
        if (sensitivePastes >= 2) {
          score += w.sensitivePasteRepeat;
          behaviourReasons.push('Repeated pasting into a sensitive field (OTP, card, PIN)');
        }
      }

      if (this.events.focus.length >= th.focusChurnCount) {
        score += w.focusChurn;
        behaviourReasons.push('Jumping between form fields repeatedly');
      }

      if (countByKey(this.events.fieldRevisit) >= th.fieldRevisitCount) {
        score += w.fieldRevisit;
        behaviourReasons.push('Repeatedly re-checking the same sensitive field');
      }

      if (this.events.click.length >= th.panicClickCount) {
        score += w.panicClick;
        behaviourReasons.push('Rapid, repeated clicking');
      }

      if (countByKey(this.events.submitByControl) >= th.retrySameControlCount) {
        score += w.retrySameControl;
        behaviourReasons.push('Repeatedly retrying the same action (e.g. a failed payment)');
      }

      if (this.events.visibility.length >= th.tabSwitchCount) {
        score += w.tabSwitch;
        behaviourReasons.push('Frequent switching away from this tab');
      }

      if (this.events.scrollJump.length >= th.scrollJumpCount) {
        score += w.scrollJitter;
        behaviourReasons.push('Rapid, erratic scrolling');
      }

      if (this._detectIdleThenBurst()) {
        score += w.idleThenBurst;
        behaviourReasons.push('A long pause followed by a sudden burst of activity');
      }

      if (this.events.fastDwellSubmit.length > 0) {
        score += w.fastDwellSubmit;
        behaviourReasons.push('Submitting sensitive info within seconds of arriving on this page');
      }

      if (this.events.submit.length > 0) {
        const recentBurst =
          this.events.keydown.length >= th.rapidTypingCount ||
          this.events.click.length >= th.panicClickCount ||
          this.events.paste.filter((e) => e.sensitive).length >= 2;

        if (recentBurst) {
          score += w.rushedSubmit;
          behaviourReasons.push('Submitting right after a burst of rushed activity');
        }
      }

      if (this.sensitiveContext) {
        score += w.sensitiveContext;
        contextReasons.push('This looks like a payment, login or OTP page');
      }

      if (this.newDomainContext) {
        score += w.newDomain;
        contextReasons.push("You haven't been monitored on this exact site before");
      }

      score = Math.min(score, 100);

      const behaviourSignalCount = behaviourReasons.length;
      let level = 'LOW';
      if (behaviourSignalCount >= 2) {
        if (score >= 70) level = 'HIGH';
        else if (score >= 40) level = 'MEDIUM';
      }

      this.lastResult = {
        score,
        level,
        reasons: behaviourReasons.concat(contextReasons),
        behaviourSignalCount
      };
      return this.lastResult;
    }
  }

  /**
   * AutomationHeuristic - separate, deliberately simple bot/script
   * detector. Two checks only, both with strict thresholds chosen to
   * avoid flagging real people:
   *
   *   - Keystroke timing that is *too* uniform for a human (very low
   *     variance in inter-key intervals).
   *   - Mouse clicks with literally zero cursor movement in the 300ms
   *     before them, for real mouse pointers only (pointerType==='mouse'),
   *     so keyboard navigation and touch input are never counted here -
   *     both legitimately never fire mousemove.
   */
  class AutomationHeuristic {
    constructor() {
      this.keydownTimes = [];
      this.mousemoveTimes = [];
      this.clicksChecked = 0;
      this.clicksWithoutMovement = 0;
    }

    recordKeydown() {
      const t = now();
      this.keydownTimes.push(t);
      if (this.keydownTimes.length > 25) this.keydownTimes.shift();
    }

    recordMousemove() {
      const t = now();
      this.mousemoveTimes.push(t);
      if (this.mousemoveTimes.length > 50) this.mousemoveTimes.shift();
      const cutoff = t - 2000;
      while (this.mousemoveTimes.length && this.mousemoveTimes[0] < cutoff) {
        this.mousemoveTimes.shift();
      }
    }

    recordMouseClick() {
      const t = now();
      const hadRecentMove = this.mousemoveTimes.some((m) => t - m < 300);

      this.clicksChecked++;
      if (!hadRecentMove) this.clicksWithoutMovement++;

      if (this.clicksChecked > 30) {
        this.clicksChecked = 15;
        this.clicksWithoutMovement = Math.round(this.clicksWithoutMovement / 2);
      }
    }

    computeScore() {
      const reasons = [];
      let score = 0;

      if (this.keydownTimes.length >= 10) {
        const deltas = [];
        for (let i = 1; i < this.keydownTimes.length; i++) {
          deltas.push(this.keydownTimes[i] - this.keydownTimes[i - 1]);
        }
        const mean = deltas.reduce((a, b) => a + b, 0) / deltas.length;
        const variance = deltas.reduce((a, b) => a + (b - mean) * (b - mean), 0) / deltas.length;
        const stddev = Math.sqrt(variance);

        // A real human typing quickly still has several ms of jitter
        // between keystrokes. Sub-4ms stddev at a sustained pace is
        // the signature of a script driving input, not a fast typist.
        if (stddev < 4 && mean < 200) {
          score += 45;
          reasons.push('Keystroke timing is unnaturally uniform for a human');
        }
      }

      if (this.clicksChecked >= 5) {
        const ratio = this.clicksWithoutMovement / this.clicksChecked;
        if (ratio >= 0.8) {
          score += 45;
          reasons.push('Mouse clicks are happening with no cursor movement beforehand');
        }
      }

      score = Math.min(score, 100);
      let level = 'LOW';
      if (score >= 70) level = 'HIGH';
      else if (score >= 40) level = 'MEDIUM';

      return { score, level, reasons };
    }
  }

  global.BehaviourGuardian = global.BehaviourGuardian || {};
  global.BehaviourGuardian.RiskEngine = BehaviourRiskEngine;
  global.BehaviourGuardian.AutomationHeuristic = AutomationHeuristic;
  global.BehaviourGuardian.__constants = {
    WINDOW_SHORT_MS,
    WINDOW_MEDIUM_MS,
    IDLE_GAP_MS,
    BURST_WINDOW_MS,
    BURST_MIN_COUNT,
    FAST_DWELL_MS,
    WEIGHTS,
    THRESHOLDS
  };
})(typeof window !== 'undefined' ? window : globalThis);
