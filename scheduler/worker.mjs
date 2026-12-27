export default {
  async scheduled(event, env) {
    const scheduled = event.scheduledTime;
    const intended = new Date(scheduled);
    const now = Date.now();
    if (!Number.isSafeInteger(scheduled) ||
        ![0, 4, 8, 12].includes(intended.getUTCHours()) ||
        intended.getUTCMinutes() !== 7) throw new Error("unsupported_slot");
    intended.setUTCMinutes(0, 0, 0);
    const slot = intended.toISOString().replace(".000Z", "Z");
    if (now < +intended || now >= +intended + 55 * 60_000) {
      throw new Error("expired_slot " + slot);
    }
    if (!env.GH_DISPATCH_TOKEN) throw new Error("missing_dispatch_token");
    const delivery_id = String(scheduled);
    const response = await fetch(
      "https://api.github.com/repos/guojiananGitHub/ant_step/actions/workflows/run.yml/dispatches",
      {method: "POST", headers: {
        "Authorization": "Bearer " + env.GH_DISPATCH_TOKEN,
        "Accept": "application/vnd.github+json",
        "Content-Type": "application/json",
        "X-GitHub-Api-Version": "2026-03-10",
        "User-Agent": "ant-step-cron"
      }, body: JSON.stringify({ref: "master", inputs: {
        slot_start_utc: slot, scheduler_source: "cloudflare", delivery_id
      }})}
    );
    if (response.status !== 200) throw new Error("dispatch_http_" + response.status + " " + slot);
    const result = await response.json();
    if (!Number.isSafeInteger(result.workflow_run_id)) throw new Error("dispatch_run_id_unverified " + slot);
    console.log(JSON.stringify({outcome: "accepted_not_completed", slot, delivery_id,
      worker_arrival_ms: now, run_id: result.workflow_run_id}));
  }
};
