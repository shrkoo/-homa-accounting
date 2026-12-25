export async function onRequest({ env }) {
  return Response.json({
    app: "HomaAI Accounting",
    branch: env.CF_PAGES_BRANCH || null,
    commit: env.CF_PAGES_COMMIT_SHA || null,
    deployedAt: new Date().toISOString()
  }, { headers: { "cache-control": "no-store" } });
}
