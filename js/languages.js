(function (A) {
  "use strict";
  // Inline vector flags stay available offline, including on Windows systems
  // whose emoji font renders regional-indicator letters instead of flag images.
  const svg = body => '<svg viewBox="0 0 60 60" aria-hidden="true" focusable="false">' + body + '</svg>';
  const stripes = colors => colors.map((c, i) => `<rect y="${i * 20}" width="60" height="20" fill="${c}"/>`).join("");
  const vertical = colors => colors.map((c, i) => `<rect x="${i * 20}" width="20" height="60" fill="${c}"/>`).join("");
  const cross = (background, color, inset) => svg(
    `<rect width="60" height="60" fill="${background}"/>` +
    `<path d="M22 0v60M0 30h60" stroke="${color}" stroke-width="${inset ? 15 : 11}"/>` +
    (inset ? `<path d="M22 0v60M0 30h60" stroke="${inset}" stroke-width="8"/>` : ""));
  const flags = {
    pl: svg('<path fill="#fff" d="M0 0h60v30H0z"/><path fill="#dc143c" d="M0 30h60v30H0z"/>'),
    // Saudi Arabia artwork adapted from HatScripts/circle-flags (sa.svg).
    // Use the card's circular clipping instead of repeating an SVG mask ID.
    ar: svg('<!-- # MIT License Copyright (c) 2026 HatScripts Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE. -->' +
      '<g transform="scale(0.1171875)"><path fill="#006c35" d="M0 0h512v512H0Z"/><path fill="#fff" d="M336 356v16H128l24 24h184v16h16v-16h32v-24h-32v-16zM131.4 174v41.4h-15.8v-26.7H97.8q-6.3 0-10.8 2.3a15 15 0 0 0-6.7 6.4 22 22 0 0 0-2.3 10.5q0 6 2.3 10.3 2.3 4 6.7 6 4.5 2.1 10.8 2.1H173V174h-13v41.4h-15.8V174zm52.9 0v52.3h12.8V174zm55.3 0v41.4h-11v-31h-12.8v31h-9.3v10.9h45.9V174zm24.3 0v52.3h12.8V174zm77.8 0v41.4H326v-26.7h-17.8q-6.3 0-10.8 2.3a15 15 0 0 0-6.7 6.4 22 22 0 0 0-2.3 10.5q0 6 2.3 10.3 2.3 4 6.7 6 4.5 2.1 10.8 2.1h46.5V174zm24.2 0v52.3h12.8V174zm55.3 0v41.4h-11v-31h-12.8v31h-9.3v10.9h46V174ZM97.8 199.6h5v15.8h-5q-2.4 0-4-.4-1.5-.5-2.2-2a13 13 0 0 1-.8-5.1q0-3.7.8-5.4 1-1.8 2.5-2.3 1.5-.6 3.7-.6m210.3 0h5v15.8h-5q-2.4 0-4-.4-1.5-.5-2.2-2a13 13 0 0 1-.8-5.1q0-3.7.8-5.4 1-1.8 2.5-2.3 1.6-.6 3.7-.6M114.8 247v28.5h-10.9V257H91.6q-4.4 0-7.4 1.6-3 1.4-4.6 4.4t-1.6 7.2q0 4.3 1.6 7 1.5 2.9 4.6 4.3t7.4 1.4h51.7v-36h-8.8v28.5h-10.9V247Zm36.3 0v36h8.8v-36Zm39.7 0v35.8q0 1.5-.6 2.7t-2 2q-1.5.6-4 .7t-4.2-.7-2.4-2q-.9-1.3-.9-3.1l.2-2.8 1.5-10.8-8.7-1.1-1.2 8.4-.6 6.4q0 3.7 2 6.7a14 14 0 0 0 5.9 4.8q3.6 1.7 8.3 1.7 4.5 0 8-1.6 3.6-1.6 5.5-4.6 2-2.8 2-6.7V247Zm159.5 10a36 36 0 0 0-10 1.4 40 40 0 0 0-1.3 7.4 57 57 0 0 0 0 9.6h-11v-2a20 20 0 0 0-1.9-9.2q-1.8-3.6-5.4-5.3a20 20 0 0 0-8.7-1.8h-4.2v7.5h4.2q2.7 0 4.3.8 1.5.7 2.2 2.6.6 1.8.7 5.4v2h-12.7v7.6H434v-12.8q0-5-1.6-7.8-1.5-3-4.7-4.1-3.2-1.4-8-1.3a36 36 0 0 0-10 1.4 40 40 0 0 0-1.4 7.4 57 57 0 0 0 0 9.6h-10.9v-4.8q0-4.2-2-7.2t-5.5-4.6a18 18 0 0 0-7.9-1.7q-2.1 0-4.2.4l-4.3.8.7 7a48 48 0 0 1 6.7-.6q4 0 6 1.5 1.7 1.5 1.7 4.4v4.9h-23.9v-5.3q0-5-1.6-7.8-1.6-3-4.8-4.1-3-1.4-8-1.3m-131.7.1q-4.3 0-7.4 1.6-3 1.4-4.6 4.4t-1.6 7.2q0 4.3 1.6 7 1.6 2.9 4.6 4.3t7.4 1.4h3.5v1.6q0 2.3-1.5 3.4-1.4 1.2-4.7 1.2l-3-.2q-1.8 0-4.3-.4l-1.2 7a59 59 0 0 0 8.5 1q4.5 0 7.8-1.4 3.4-1.5 5.3-4.2a11 11 0 0 0 1.9-6.4V283h22.9a15 15 0 0 0 7.9-2q1 .6 2.2 1 2.3 1 4.7 1h13.9v-14l-.3-3.3-1.3-8.6-8.7 1.3a118 118 0 0 1 1.4 10.5v6.6h-5l-1.9-.4-.9-.5q.7-2.7.7-6.2v-8.6h-8.8v8.6q0 3-.4 4.6-.3 1.5-1 2a5 5 0 0 1-2.5.5h-3v-13h-9v13H231V257zm73.8 0v26.6q0 2.7-1 4-1 1.5-2.8 1.5h-2.8l-.2 7.3 3.1.2q3.8 0 6.6-1.7t4.3-4.6 1.6-6.7V257zm58 7.4q2.1 0 3.3.5t1.7 1.7q.4 1.3.4 3.4v5.4h-8a71 71 0 0 1 0-8.6l.2-2.3zm69.3 0q2.2 0 3.4.5t1.6 1.7q.5 1.3.5 3.4v5.4h-8a71 71 0 0 1-.1-8.6l.2-2.3zm-328.1.1H95v10.9h-3.4q-1.7 0-2.7-.3-1-.4-1.6-1.4a9 9 0 0 1-.5-3.5q0-2.6.6-3.7A3 3 0 0 1 89 265a8 8 0 0 1 2.5-.4m127 0h3.5v10.9h-3.5q-1.6 0-2.7-.3-1-.4-1.6-1.4a9 9 0 0 1-.5-3.5q0-2.6.6-3.7a3 3 0 0 1 1.7-1.6 8 8 0 0 1 2.5-.4"/></g>'),
    gb: svg('<rect width="60" height="60" fill="#012169"/><path d="M0 10l60 40M0 50l60-40" stroke="#fff" stroke-width="12"/><path d="M0 10l60 40M0 50l60-40" stroke="#c8102e" stroke-width="5"/><path d="M30 0v60M0 30h60" stroke="#fff" stroke-width="19"/><path d="M30 0v60M0 30h60" stroke="#c8102e" stroke-width="11"/>'),
    spain: svg('<rect width="60" height="60" fill="#aa151b"/><rect y="15" width="60" height="30" fill="#f1bf00"/><path d="M15 25h10v9l-5 3-5-3z" fill="#aa151b" stroke="#fff"/>'),
    portugal: svg('<rect width="60" height="60" fill="#da291c"/><rect width="24" height="60" fill="#046a38"/><circle cx="24" cy="30" r="12" fill="#ffcd00"/><path d="M18 23h12v10l-6 5-6-5z" fill="white" stroke="#da291c" stroke-width="3"/>'),
    sv: cross("#006aa7", "#fecc02"),
    da: cross("#c8102e", "#fff"),
    fi: cross("#fff", "#002f6c"),
    is: cross("#02529c", "#fff", "#dc1e35"),
    en: svg('<rect width="60" height="60" fill="#fff"/><path d="M0 4h60M0 14h60M0 24h60M0 34h60M0 44h60M0 54h60" stroke="#b22234" stroke-width="5"/><path d="M0 0h32v32H0z" fill="#3c3b6e"/><path d="M6 7h2m6 0h2m6 0h2M6 15h2m6 0h2m6 0h2M6 23h2m6 0h2m6 0h2" stroke="#fff" stroke-width="3"/>'),
    es: svg(vertical(['#006847', '#fff', '#ce1126']) + '<path d="M26 36q4 6 8 0M27 27l7 6-6 2z" fill="#876332" stroke="#536d32" stroke-width="2"/>'),
    pt: svg('<rect width="60" height="60" fill="#009b3a"/><path d="M4 30L30 10l26 20-26 20z" fill="#ffdf00"/><circle cx="30" cy="30" r="12" fill="#002776"/><path d="M19 26q12-2 22 9" fill="none" stroke="#fff" stroke-width="3"/>'),
    fr: svg(vertical(['#002395', '#fff', '#ed2939'])),
    it: svg(vertical(['#009246', '#fff', '#ce2b37'])),
    de: svg(stripes(['#151515', '#d00', '#ffce00'])),
    nb: cross("#ba0c2f", "#fff", "#00205b"),
    ru: svg(stripes(['#fff', '#0039a6', '#d52b1e'])),
    zh: svg('<rect width="60" height="60" fill="#de2910"/><path d="m17 10 2.4 7.2H27l-6.2 4.5 2.4 7.3-6.2-4.5-6.2 4.5 2.4-7.3L7 17.2h7.6z" fill="#ffde00"/><g fill="#ffde00"><circle cx="31" cy="10" r="2"/><circle cx="38" cy="17" r="2"/><circle cx="38" cy="26" r="2"/><circle cx="31" cy="33" r="2"/></g>'),
    ja: svg('<rect width="60" height="60" fill="#fff"/><circle cx="30" cy="30" r="16" fill="#bc002d"/>'),
    ko: svg('<rect width="60" height="60" fill="#fff"/><circle cx="30" cy="30" r="13" fill="#cd2e3a"/><path d="M17 30a13 13 0 0 0 26 0c0-7-13-7-13 0s-13 7-13 0" fill="#0047a0"/><g stroke="#111" stroke-width="2.5"><path d="m8 16 9-8m-7 11 9-8m-7 11 9-8M39 48l9-8m-6 11 9-8m-6 11 9-8M8 43l9 8m-7-11 9 8m-7-11 9 8M39 11l9 8m-6-11 9 8m-6-11 9 8"/></g>')
  };
  // The only language registry. Locale order is also the regional priority.
  // Known names break ties; they do not prove natural/neural quality.
  A.languages = Object.freeze({
    en: { name: "English", locales: ["en-US", "en-GB"], anki: "en_US", flag: flags.en, regionalFlags: { "en-GB": flags.gb }, aliases: { en: "en-us" }, names: { "en-US": ["ava", "emma", "jenny", "aria", "guy"], "en-GB": ["sonia", "ryan", "libby"] } },
    es: { name: "Spanish", locales: ["es-MX", "es-ES"], anki: "es_MX", flag: flags.es, regionalFlags: { "es-ES": flags.spain }, names: { "es-MX": ["dalia", "jorge"], "es-ES": ["elvira", "alvaro", "abril", "ximena"] } },
    pt: { name: "Portuguese", locales: ["pt-BR", "pt-PT"], anki: "pt_BR", flag: flags.pt, regionalFlags: { "pt-PT": flags.portugal }, names: { "pt-BR": ["francisca", "antonio", "thalita"], "pt-PT": ["raquel", "duarte"] } },
    fr: { name: "French", locales: ["fr-FR"], anki: "fr_FR", flag: flags.fr, names: { "fr-FR": ["denise", "henri", "eloise"] } },
    it: { name: "Italian", locales: ["it-IT"], anki: "it_IT", flag: flags.it, names: { "it-IT": ["elsa", "diego", "isabella"] } },
    de: { name: "German", locales: ["de-DE"], anki: "de_DE", flag: flags.de, names: { "de-DE": ["katja", "conrad", "amala"] } },
    nb: { name: "Norwegian", locales: ["nb-NO"], anki: "nb_NO", flag: flags.nb, aliases: { "no-no": "nb-no", no: "nb-no", nb: "nb-no" }, names: { "nb-NO": ["pernille", "finn", "iselin"] } },
    sv: { name: "Swedish", locales: ["sv-SE"], anki: "sv_SE", flag: flags.sv, names: { "sv-SE": ["sofie", "mattias", "hillevi"] } },
    da: { name: "Danish", locales: ["da-DK"], anki: "da_DK", flag: flags.da, names: { "da-DK": ["christel", "jeppe"] } },
    fi: { name: "Finnish", locales: ["fi-FI"], anki: "fi_FI", flag: flags.fi, names: { "fi-FI": ["selma", "harri", "noora"] } },
    is: { name: "Icelandic", locales: ["is-IS"], anki: "is_IS", flag: flags.is, names: { "is-IS": ["gudrun", "gunnar"] } },
    pl: { name: "Polish", locales: ["pl-PL"], anki: "pl_PL", flag: flags.pl, aliases: { pl: "pl-pl" }, names: { "pl-PL": ["agnieszka", "marek", "zofia"] } },
    ar: { name: "Arabic", locales: ["ar-SA"], anki: "ar_SA", flag: flags.ar, aliases: { ar: "ar-sa" }, names: { "ar-SA": ["zariyah", "hamed"] } },
    ru: { name: "Russian", locales: ["ru-RU"], anki: "ru_RU", flag: flags.ru, names: { "ru-RU": ["svetlana", "dmitry"] } },
    zh: { name: "Chinese", locales: ["zh-CN"], anki: "zh_CN", flag: flags.zh, names: { "zh-CN": ["xiaoxiao", "yunxi"] } },
    ja: { name: "Japanese", locales: ["ja-JP"], anki: "ja_JP", flag: flags.ja, names: { "ja-JP": ["nanami", "keita", "aoi"] } },
    ko: { name: "Korean", locales: ["ko-KR"], anki: "ko_KR", flag: flags.ko, names: { "ko-KR": ["sunhi", "injoon", "hyunsu"] } }
  });
})(globalThis.AnkiMaker = globalThis.AnkiMaker || {});
