/* Homa i18n-boot-guard.js - language preparation must never block startup. Load AFTER i18n.js and BEFORE app.js. */
(function () {
  'use strict';
  try {
    var I = window.HomaI18n;
    if (!I) return;
    var BOOT_MS = 1500, APPLY_MS = 2500, LOAD_MS = 4000;
    function cap(p, ms) {
      return new Promise(function (resolve) {
        var done = false;
        var t = setTimeout(function () { if (!done) { done = true; resolve(undefined); } }, ms);
        Promise.resolve(p).then(function (v) { if (!done) { done = true; clearTimeout(t); resolve(v); } },
          function () { if (!done) { done = true; clearTimeout(t); resolve(undefined); } });
      });
    }
    function removeStuckToasts() {
      try {
        var nodes = document.querySelectorAll('[class*="toast"],[role="status"],[role="alert"]');
        for (var i = 0; i < nodes.length; i++) {
          var el = nodes[i];
          if (el.textContent && el.textContent.indexOf('در حال آماده\u200cسازی زبان') !== -1) el.style.display = 'none';
        }
      } catch (e) {}
    }
    if (I.ready && typeof I.ready.then === 'function') {
      var origReady = I.ready;
      try { I.ready = cap(origReady, BOOT_MS); } catch (e) {}
    }
    ['apply', 'load', 'setLanguage', 'setLang'].forEach(function (name) {
      var fn = I[name];
      if (typeof fn !== 'function' || fn.__bootGuarded) return;
      var ms = name === 'load' ? LOAD_MS : APPLY_MS;
      var wrapped = function () {
        var self = this, args = arguments, out;
        try { out = fn.apply(self, args); } catch (e) { return Promise.resolve(undefined); }
        if (out && typeof out.then === 'function') {
          var capped = cap(out, ms);
          capped.then(function () { setTimeout(removeStuckToasts, 0); });
          return capped;
        }
        return out;
      };
      wrapped.__bootGuarded = true;
      try { I[name] = wrapped; } catch (e) {}
    });
    window.addEventListener('load', function () { setTimeout(removeStuckToasts, APPLY_MS + 500); });
    window.HomaBootGuard = { cap: cap, removeStuckToasts: removeStuckToasts };
  } catch (err) { try { console.warn('i18n-boot-guard disabled', err); } catch (e) {} }
})();
