module.exports = function languageCard(profiles, voices, createPlayer) {
  "use strict";
  const sibling = document.currentScript && document.currentScript.previousElementSibling;
  const root = sibling && sibling.matches(".ll2") ? sibling :
    Array.from(document.querySelectorAll(".ll-card.ll2")).pop();
  if (!root || root.dataset.ready) return;
  root.dataset.ready = "true";
  // Anki can replace just the reviewer contents, with no pagehide event.
  const shared = window.__ll2Reviewer || (window.__ll2Reviewer = {});
  if (shared.dispose) shared.dispose();
  const key = "language-learning:ll2:v1";
  const prefs = shared.prefs || { flags: true, text: true, autoplay: true };
  if (!shared.prefs) {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      for (const option of Object.keys(prefs)) {
        if (saved && typeof saved[option] === "boolean") prefs[option] = saved[option];
      }
    } catch (_) { /* Per-page preferences also work without storage. */ }
    shared.prefs = prefs;
  }

  const items = [];
  const controls = root.querySelector(".ll-prefs");
  const status = root.querySelector(".ll-status");
  let statusTimer, frame, observer;
  function announce(message) {
    clearTimeout(statusTimer);
    status.textContent = message;
    if (message) statusTimer = setTimeout(() => { status.textContent = ""; }, 4500);
  }
  function display() {
    for (const input of controls.querySelectorAll("input")) input.checked = prefs[input.dataset.pref];
    for (const item of items) {
      item.flag.hidden = !prefs.flags;
      item.row.classList.toggle("ll-no-flag", !prefs.flags);
      item.text.hidden = !prefs.text && !item.failed;
      item.row.classList.toggle("ll-listen", item.text.hidden);
    }
  }
  function unavailable(item, message) {
    item.failed = true;
    display();
    announce(message || item.profile.name + " voice unavailable.");
  }
  function cancelAuto() { cancelAnimationFrame(frame); }
  const player = createPlayer(root, shared, voices, unavailable);

  root.querySelectorAll(".ll-row").forEach(row => {
    const text = row.querySelector(".ll-text");
    const raw = text.textContent;
    const split = raw.indexOf("•");
    const tag = split < 0 ? "" : raw.slice(0, split).trim();
    const value = raw.slice(split + 1);
    if (!value.replace(/[\s\u200b\ufeff]/g, "")) { row.remove(); return; }
    text.textContent = value;
    row.classList.toggle("ll-long", value.length > 32);
    const profile = profiles.find(p => voices.localeFor(tag, p));
    if (!profile) {
      // Keep useful text for unknown languages, without a guessed speaker.
      if (/^[a-z]{2,3}([-_][a-z0-9]{2,8})*$/i.test(tag)) row.lang = tag.replace(/_/g, "-");
      return;
    }
    const locale = voices.localeFor(tag, profile);
    row.lang = locale;
    const button = document.createElement("button");
    button.className = "ll-play tappable";
    button.type = "button";
    button.setAttribute("aria-label", "Play " + profile.name);
    button.setAttribute("aria-pressed", "false");
    const flag = document.createElement("span");
    flag.className = "ll-flag";
    flag.setAttribute("aria-hidden", "true");
    // SVG comes exclusively from the bundled registry.
    flag.innerHTML = (profile.regionalFlags || {})[locale] || profile.flag;
    row.prepend(button);
    row.append(flag);
    const item = { row, button, flag, text, value, profile, locale };
    items.push(item);
    button.onclick = event => {
      event.preventDefault();
      cancelAuto();
      announce("");
      player.toggle(item);
    };
  });

  if (!items.length) return;
  controls.hidden = false;
  display();
  controls.onchange = event => {
    const input = event.target;
    prefs[input.dataset.pref] = input.checked;
    if (!prefs.autoplay) {
      cancelAuto();
      player.stopAuto();
    }
    try { localStorage.setItem(key, JSON.stringify(prefs)); } catch (_) { /* Memory only. */ }
    display();
  };
  // Leave clicks elsewhere, reveal, navigation and grading to the reviewer.
  function guard(event) {
    if (!event.target.closest(".ll-play, .ll-prefs")) return;
    if (event.type.startsWith("key") && event.key !== " " && event.key !== "Enter") return;
    event.stopPropagation();
  }
  const events = ["click", "dblclick", "pointerdown", "pointerup", "mousedown", "mouseup",
    "touchstart", "touchend", "keydown", "keypress", "keyup"];
  events.forEach(name => root.addEventListener(name, guard));

  function pause() {
    cancelAuto();
    player.stop();
  }
  function visibility() { if (document.hidden) pause(); }
  function dispose() {
    pause();
    clearTimeout(statusTimer);
    if (observer) observer.disconnect();
    window.removeEventListener("pagehide", dispose);
    document.removeEventListener("visibilitychange", visibility);
    events.forEach(name => root.removeEventListener(name, guard));
    controls.onchange = null;
    items.forEach(item => { item.button.onclick = null; });
    shared.dispose = null;
  }
  shared.dispose = dispose;
  window.addEventListener("pagehide", dispose);
  document.addEventListener("visibilitychange", visibility);
  observer = new MutationObserver(() => { if (!root.isConnected) dispose(); });
  observer.observe(document.body, { childList: true, subtree: true });

  // Let the cleaned text paint before any voice discovery. A manual tap wins.
  const target = root.classList.contains("ll-revealed") ? "ll-answer" : "ll-cue";
  const fresh = items.find(item => item.row.classList.contains(target));
  function allowsAutoplay() {
    try {
      const policy = document.permissionsPolicy || document.featurePolicy;
      if (policy && policy.allowsFeature("autoplay") === false) return false;
      if (navigator.getAutoplayPolicy && navigator.getAutoplayPolicy("mediaelement") !== "allowed") return false;
    } catch (_) { /* The playback engine can still deny a request. */ }
    return true;
  }
  if (fresh && prefs.autoplay && allowsAutoplay()) {
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (root.isConnected && !document.hidden && prefs.autoplay) player.play(fresh, true);
      });
    });
  }
}
