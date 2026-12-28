(function (A) {
  "use strict";
  // Self-contained so the same implementation can be embedded in exported cards.
  A.createVoiceTools = function () {
    function normalise(locale) { return String(locale || "").replace(/_/g, "-").toLowerCase(); }
    function quality(voice) {
      const description = [voice.name, voice.voiceURI, voice.quality].join(" ");
      if (/\bnatural\b|neural\d*\b/i.test(description)) return 0;
      // Android quality 500 is "very high", 400 is "high". Only
      // explicit evidence affects quality. Provider and name hints come later.
      if (/^very[ _-]?high$/i.test(voice.quality) || voice.quality >= 500) return 0;
      if (/enhanced|high[ _-]?quality/i.test(description) || /^high$/i.test(voice.quality) || voice.quality >= 400) return 1;
      return 2;
    }
    function available(voice) {
      return voice && voice.installed !== false && voice.available !== false &&
        !voice.paidOnly && !voice.paid && !voice.isPaid && !voice.requiresPayment && !voice.requiresSubscription &&
        !/\b(paid([- ]?only)?|subscription required|requires subscription|not installed|uninstalled)\b/i.test(voice.name);
    }
    function local(voice) {
      return voice.localService === true && !voice.networkRequired && !voice.requiresNetwork;
    }
    function localeFor(tag, profile) {
      const key = normalise(tag);
      const canonical = (profile.aliases && profile.aliases[key]) || key;
      return profile.locales.find(l => normalise(l) === canonical);
    }
    function rank(voices, profile, requested = profile.locales[0]) {
      const locales = [requested, ...profile.locales.filter(l => l !== requested)];
      return Array.from(voices || []).filter(available).map(function (voice, index) {
        const locale = localeFor(voice.lang, profile);
        if (!locale) return null;
        const region = locales.indexOf(locale);
        const names = profile.names[locale] || [];
        const preferred = names.findIndex(n => String(voice.name).toLowerCase().includes(n));
        return { voice: voice, order: [quality(voice), region, local(voice) ? 0 : 1, preferred < 0 ? 999 : preferred, index] };
      }).filter(Boolean).sort(function (a, b) {
        for (let i = 0; i < a.order.length; i++) if (a.order[i] !== b.order[i]) return a.order[i] - b.order[i];
        return 0;
      }).map(item => item.voice);
    }
    return { rank: rank, quality: quality, localeFor: localeFor, local: local };
  };
})(globalThis.AnkiMaker = globalThis.AnkiMaker || {});
