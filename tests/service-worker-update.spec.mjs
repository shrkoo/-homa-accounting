import { test, expect } from "@playwright/test";

async function installServiceWorkerFixture(page, hasActiveWorker) {
  await page.addInitScript(({ hasActiveWorker }) => {
    const target = () => {
      const listeners = new Map();
      return {
        addEventListener(type, listener) {
          const entries = listeners.get(type) || [];
          entries.push(listener);
          listeners.set(type, entries);
        },
        dispatchEvent(event) {
          for (const listener of listeners.get(event.type) || []) listener.call(this, event);
        }
      };
    };
    const oldWorker = hasActiveWorker
      ? { state: "activated", scriptURL: location.origin + "/sw.js?build=26" }
      : null;
    const installingWorker = Object.assign(target(), {
      state: "installing",
      scriptURL: location.origin + "/sw.js?build=27",
      postMessage(message) { window.__homaSkipWaitingMessage = message; }
    });
    const registration = Object.assign(target(), {
      active: oldWorker,
      installing: installingWorker,
      waiting: null,
      scope: location.origin + "/"
    });
    const serviceWorker = Object.assign(target(), {
      controller: oldWorker,
      getRegistration: async () => hasActiveWorker ? registration : undefined,
      register: async () => registration
    });
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: serviceWorker
    });
    window.__triggerHomaServiceWorkerInstall = () => {
      registration.dispatchEvent({ type: "updatefound" });
      installingWorker.state = "installed";
      installingWorker.dispatchEvent({ type: "statechange" });
    };
  }, { hasActiveWorker });
}

test("first service worker installation never shows an update notice", async ({ page }) => {
  await installServiceWorkerFixture(page, false);
  await page.goto("/");
  await page.waitForFunction(() => window.HomaReady === true);
  await page.waitForFunction(() => window.HomaSwRegistrationStatus?.hadActiveWorker === false);
  const swResponse = await page.request.get("/sw.js?build=27");
  expect(swResponse.ok()).toBeTruthy();
  expect(await swResponse.text()).not.toContain("HOMA_UPDATE_READY");
  await page.evaluate(() => window.__triggerHomaServiceWorkerInstall());
  await expect(page.locator("#homa-update-notice")).toHaveCount(0);
});

test("a real service worker update shows a flow notice that can be dismissed", async ({ page }) => {
  await installServiceWorkerFixture(page, true);
  await page.goto("/");
  await page.waitForFunction(() => window.HomaReady === true);
  await page.waitForFunction(() => window.HomaSwRegistrationStatus?.hadActiveWorker === true);
  await page.evaluate(() => window.__triggerHomaServiceWorkerInstall());
  const notice = page.locator("#homa-update-notice");
  await expect(notice).toBeVisible();
  const layout = await page.evaluate(() => {
    const banner = document.querySelector("#homa-update-notice");
    const main = document.querySelector("main");
    const noticeRect = banner.getBoundingClientRect();
    const mainRect = main.getBoundingClientRect();
    return {
      position: getComputedStyle(banner).position,
      zIndex: getComputedStyle(banner).zIndex,
      reloadBottom: banner.querySelector("button.primary").getBoundingClientRect().bottom,
      noticeBottom: noticeRect.bottom,
      mainTop: mainRect.top
    };
  });
  expect(layout.position).toBe("relative");
  expect(layout.zIndex).toBe("1");
  expect(layout.reloadBottom).toBeLessThanOrEqual(layout.mainTop + 1);
  expect(layout.noticeBottom).toBeLessThanOrEqual(layout.mainTop + 1);
  await notice.getByRole("button", { name: "بستن اعلان به‌روزرسانی" }).click();
  await expect(notice).toHaveCount(0);
});
