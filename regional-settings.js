(function (global) {
  'use strict';
  const api = Object.freeze({
    ready: Promise.resolve(true),
    getReady: () => true
  });
  global.HomaRegional = api;
  global.HomaRegionalReady = true;
})(window);
