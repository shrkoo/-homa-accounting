export async function onRequest({ env }) {
  const commit = env.CF_PAGES_COMMIT_SHA || null;
  const branch = env.CF_PAGES_BRANCH || null;
  return new Response(JSON.stringify({
    app: "HomaAI Accounting",
    branch,
    commit,
    deployedAt: new Date().toISOString()
  }), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}
