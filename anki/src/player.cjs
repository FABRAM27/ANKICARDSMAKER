module.exports = function createPlayer(root, shared, voices, unavailable) {
  "use strict";
  let active;
  const current = request => active === request && root.isConnected;
  const local = voices.local;
  const online = () => navigator.onLine !== false;

  function schedule(request, callback, delay) {
    const timer = setTimeout(() => {
      request.timers.delete(timer);
      if (current(request)) callback();
    }, delay);
    request.timers.add(timer);
    return timer;
  }
  function state(request, playing) {
    const { button, profile } = request.item;
    button.setAttribute("aria-pressed", String(playing));
    button.setAttribute("aria-label", (playing ? "Stop " : "Play ") + profile.name);
  }
  function cancelBrowser(request) {
    if (!request.utterance) return;
    request.utterance = null; // Even a synchronous cancel event is now stale.
    try { request.synth.cancel(); } catch (_) { /* Unavailable engine. */ }
  }
  function stop() {
    const request = active;
    if (!request) return;
    active = null;
    request.timers.forEach(clearTimeout);
    if (request.detach) request.detach();
    cancelBrowser(request);
    if (request.native) serialize(() => request.native.ankiTtsStop());
    state(request, false);
  }
  function fail(request, message) {
    if (!current(request)) return;
    stop();
    unavailable(request.item, message);
  }

  // Android uses a mutable engine locale. A late setter or stop must finish
  // before the next request, including after replacement of the entire card.
  function serialize(operation) {
    const task = (shared.pending || Promise.resolve()).then(operation);
    const barrier = task.catch(() => {}).then(() => {
      if (shared.pending === barrier) shared.pending = null;
    });
    shared.pending = barrier;
    return task;
  }
  function android(request) {
    if (!current(request)) return;
    if (typeof AnkiDroidJS === "undefined" || typeof AnkiDroidJS.init !== "function") {
      fail(request);
      return;
    }
    const { locale, value } = request.item;
    let api;
    try {
      api = shared.api || (shared.api = AnkiDroidJS.init({
        developer: "https://github.com/FABRAM27/ANKICARDSMAKER", version: "0.0.3"
      }));
      if (!["ankiTtsSetLanguage", "ankiTtsSpeak", "ankiTtsStop", "ankiTtsIsSpeaking"]
        .every(method => typeof api[method] === "function")) return fail(request);
    } catch (_) { return fail(request); }

    const timeout = schedule(request, () => fail(request), 3500);
    async function poll() {
      try {
        const result = await api.ankiTtsIsSpeaking();
        if (!current(request)) return;
        if (!result || result.success !== true) return fail(request);
        if (result.value === true) {
          request.started = true;
          clearTimeout(timeout);
        } else if (request.started) {
          request.native = null;
          stop();
          return;
        }
        schedule(request, poll, 100);
      } catch (_) { fail(request); }
    }
    function attempt(retry) {
      serialize(async () => {
        if (!current(request)) return;
        const support = await api.ankiTtsSetLanguage(locale.replace("-", "_"));
        if (!current(request)) return;
        if (!support || support.success !== true) return fail(request);
        // 0 promises only a language family. Require country or exact variant.
        if (support.value !== 1 && support.value !== 2) {
          if (retry && support.value < 0) schedule(request, () => attempt(false), 350);
          else fail(request);
          return;
        }
        request.native = api;
        state(request, true);
        const spoken = await api.ankiTtsSpeak(value, 0);
        if (!current(request)) return;
        if (!spoken || spoken.success !== true || spoken.value !== 0) return fail(request);
        poll();
      }).catch(() => fail(request));
    }
    attempt(true);
  }

  function tryVoice(request, preferLocal) {
    if (!current(request)) return;
    const { profile, locale, value } = request.item;
    const pool = inventory(request).filter(v => !request.tried.has(identity(v)));
    const voice = (preferLocal && pool.find(local)) || pool[0];
    if (!voice || request.tried.size >= 3) return android(request);
    request.tried.add(identity(voice));
    let utterance, startup;
    function valid() { return current(request) && request.utterance === utterance; }
    function error(event) {
      if (!valid()) return;
      clearTimeout(startup);
      const reason = event && (event.error || event.name);
      if (reason === "not-allowed" || reason === "NotAllowedError") {
        return fail(request, "Tap Play to listen.");
      }
      if (request.started || reason === "canceled" || reason === "interrupted") return fail(request);
      cancelBrowser(request);
      schedule(request, () => tryVoice(request, !local(voice)), 80);
    }
    try {
      utterance = new SpeechSynthesisUtterance(value);
      request.utterance = utterance;
      utterance.voice = voice;
      utterance.lang = voices.localeFor(voice.lang, profile) || locale;
      utterance.onstart = () => {
        if (!valid()) return;
        clearTimeout(startup);
        request.started = true;
        state(request, true);
      };
      utterance.onerror = error;
      utterance.onend = () => {
        if (!valid()) return;
        if (!request.started) return error();
        request.utterance = null;
        stop();
      };
      startup = schedule(request, error, 3500);
      request.synth.speak(utterance);
    } catch (exception) {
      if (!utterance) fail(request);
      else error(exception);
    }
  }
  function identity(voice) {
    return [voice.voiceURI, voice.lang, voice.name].join("|");
  }
  function inventory(request) {
    const { profile, locale } = request.item;
    try {
      const list = voices.rank(request.synth.getVoices(), profile, locale);
      return online() ? list : list.filter(local);
    } catch (_) { return []; }
  }
  function discover(request) {
    if (!current(request)) return;
    try { request.synth = window.speechSynthesis; } catch (_) { /* No Web Speech. */ }
    const synth = request.synth;
    if (!synth || !window.SpeechSynthesisUtterance || !synth.getVoices) return android(request);
    let ready = false;
    function begin(expired) {
      if (ready || !current(request)) return;
      if (!expired && !inventory(request).length) return;
      ready = true;
      if (request.detach) request.detach();
      tryVoice(request, false);
    }
    begin(false);
    if (ready) return;
    const changed = () => begin(false);
    try {
      synth.addEventListener("voiceschanged", changed);
      request.detach = () => {
        request.detach = null;
        try { synth.removeEventListener("voiceschanged", changed); } catch (_) { /* Already inert. */ }
      };
    } catch (_) { /* Fall back to the bounded polls below. */ }
    schedule(request, changed, 200);
    schedule(request, changed, 500);
    schedule(request, () => begin(true), 1000);
  }
  function play(item, auto) {
    stop();
    const request = active = { item, auto, timers: new Set(), tried: new Set() };
    // Until autoplay actually starts, tapping Play replaces it immediately.
    if (!auto) state(request, true);
    schedule(request, () => fail(request), 120000);
    if (shared.pending) {
      const timeout = schedule(request, () => fail(request), 3500);
      shared.pending.then(() => { clearTimeout(timeout); discover(request); });
    } else discover(request);
  }
  function toggle(item) {
    if (active && active.item === item && (!active.auto || active.started || active.native)) stop();
    else play(item, false);
  }
  return { play, toggle, stop, stopAuto() { if (active && active.auto) stop(); } };
}
