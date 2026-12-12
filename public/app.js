import { initGame } from "./game.js";

const $ = (id) => document.getElementById(id);
const game = await initGame($("game-canvas"), {
  onAmmo: (mag, reserve) => $("ammo-hud").textContent = `${mag} / ${reserve}`,
  onHealth: (health) => $("health-hud").textContent = health,
  onTargets: (count) => $("target-hud").textContent = `TARGETS: ${count}`,
  onToast: (message) => toast(message)
});

function toast(message) {
  const el = $("game-toast");
  el.textContent = message;
  el.classList.remove("hidden");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.add("hidden"), 1800);
}

function showModal(title, message) {
  $("modal-title").textContent = title;
  $("modal-text").textContent = message;
  $("modal").classList.remove("hidden");
}
$("modal-close").onclick = $("modal-ok").onclick = () => $("modal").classList.add("hidden");

function switchView(name) {
  document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach(v => v.classList.toggle("active", v.dataset.view === name));
  $(`${name}-view`).classList.add("active");
}
document.querySelectorAll("[data-view]").forEach(b => b.addEventListener("click", () => switchView(b.dataset.view)));
document.querySelectorAll("[data-view-link]").forEach(b => b.addEventListener("click", () => switchView(b.dataset.viewLink)));

$("enter-game").onclick = async () => {
  $("game-overlay").classList.add("hidden");
  $("hud").classList.remove("hidden");
  await game.enter();
};
$("restart-btn").onclick = () => {
  game.reset();
  $("game-overlay").classList.remove("hidden");
  $("hud").classList.add("hidden");
};
$("fullscreen-btn").onclick = () => {
  const wrap = $("game-wrap");
  if (!document.fullscreenElement) wrap.requestFullscreen?.();
  else document.exitFullscreen?.();
};
$("publish-btn").onclick = () => showModal("Publishing not configured", "Connect this project to Cloudflare Pages and deploy the Worker before publishing a public game URL.");
$("export-btn").onclick = () => showModal("Export source from GitHub", "This starter is designed to be versioned in your GitHub repository. Use the repository's Code → Download ZIP action to export the complete source.");
$("asset-input").addEventListener("change", e => {
  const list = $("asset-list");
  const names = [...e.target.files].map(f => `${f.name} · ${(f.size/1024/1024).toFixed(2)} MB`);
  list.textContent = names.length ? names.join("  |  ") : "No assets selected.";
});

async function sendPrompt(prompt) {
  if (!prompt.trim()) return;
  const log = $("chat-log");
  const user = document.createElement("div");
  user.className = "chat-message user-message";
  user.textContent = prompt;
  log.append(user);
  $("prompt-input").value = "";
  const reply = document.createElement("div");
  reply.className = "chat-message";
  reply.textContent = "Checking AI backend…";
  log.append(reply);
  log.scrollTop = log.scrollHeight;
  try {
    const response = await fetch("/api/generate", {
      method: "POST",
      headers: {"Content-Type":"application/json"},
      body: JSON.stringify({prompt, projectId:"blacksite", context:"AI Game Studio / Operation Blacksite"})
    });
    if (!response.ok) throw new Error(`AI backend returned HTTP ${response.status}`);
    const data = await response.json();
    reply.textContent = data.output || data.message || "The AI backend returned no text.";
  } catch (err) {
    reply.textContent = `AI backend is not connected yet. ${err.message}. Deploy the Worker and configure its server-side AI_API_KEY secret. Your prompt has not been applied to project files.`;
  }
  log.scrollTop = log.scrollHeight;
}
$("prompt-form").addEventListener("submit", e => { e.preventDefault(); sendPrompt($("prompt-input").value); });
document.querySelectorAll(".suggestion").forEach(b => b.onclick = () => sendPrompt(b.dataset.prompt));

const tests = [
  ["Three.js renderer initialized", () => !!game.renderer && game.renderer.domElement === $("game-canvas")],
  ["Scene and camera created", () => !!game.scene && !!game.camera],
  ["Player controller initialized", () => !!game.player],
  ["Weapon ammunition initialized", () => game.getAmmo().magazine === 30],
  ["Targets spawned in scene", () => game.getTargetCount() >= 3],
  ["Game reset restores health", () => { game.reset(); return game.getHealth() === 100; }],
  ["Game reset restores ammunition", () => game.getAmmo().magazine === 30]
];
$("run-tests").onclick = async () => {
  switchView("qa");
  const list = $("test-list");
  list.innerHTML = "";
  let passed = 0;
  for (const [name, fn] of tests) {
    let ok = false, detail = "";
    try { ok = !!fn(); if (!ok) detail = "Assertion returned false"; }
    catch (e) { detail = e.message; }
    if (ok) passed++;
    const row = document.createElement("div");
    row.className = "test-row";
    const label = document.createElement("span"); label.textContent = name;
    const result = document.createElement("b"); result.className = ok ? "pass" : "fail"; result.textContent = ok ? "PASS" : "FAIL";
    row.append(label,result);
    if (!ok) row.title = detail;
    list.append(row);
    await new Promise(r => setTimeout(r, 120));
  }
  $("test-score").textContent = `${passed}/${tests.length}`;
  $("test-summary").textContent = passed === tests.length ? "All local smoke checks passed." : `${tests.length-passed} checks failed. Inspect the browser console and project code.`;
  $("test-progress").style.width = `${passed/tests.length*100}%`;
  $("test-time").textContent = new Date().toLocaleTimeString();
};

window.addEventListener("beforeunload", () => game.dispose());
