const ENDPOINT = "https://homa-accounting-4as.pages.dev/api/cron/send-reminders";

export default {
  async scheduled(_controller, env, ctx) {
    if (!env.CRON_SECRET) {
      console.error("CRON_SECRET is not configured");
      return;
    }
    ctx.waitUntil(fetch(ENDPOINT, {
      method: "POST",
      headers: { "X-Cron-Secret": env.CRON_SECRET, "content-type": "application/json" },
      body: "{}",
    }).then(async response => {
      let payload = null;
      if (response.status === 200 && /application\\/json/i.test(response.headers.get("content-type") || "")) {
        try { payload = await response.json(); } catch {}
      }
      if (response.status === 200 && payload?.success === true) {
        console.log("Reminder dispatch completed");
      } else {
        console.error("Reminder endpoint returned", response.status);
      }
    }).catch(error => console.error("Reminder dispatch failed", String(error))));
  },
};
