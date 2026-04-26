// ─────────────────────────────────────────────
//  GestureOS — app.js
//  Teachable Machine → Command Mapper
// ─────────────────────────────────────────────

// ── 1. COMMAND MAP ──────────────────────────────────────────────────────────
// Map your Teachable Machine class labels to commands.
// Add/remove entries to match your trained gesture classes.
const COMMAND_MAP = {
  "thumbs_up":        { name: "Volume Up",       desc: "Increases system volume by 10%.",      action: () => simulateAction("volume_up") },
  "thumbs_down":      { name: "Volume Down",      desc: "Decreases system volume by 10%.",      action: () => simulateAction("volume_down") },
  "open_palm":        { name: "Play / Pause",     desc: "Toggles media playback.",              action: () => simulateAction("play_pause") },
  "fist":             { name: "Stop",             desc: "Stops current media or process.",      action: () => simulateAction("stop") },
  "peace":            { name: "Screenshot",       desc: "Takes a screenshot.",                  action: () => simulateAction("screenshot") },
  "point_up":         { name: "Scroll Up",        desc: "Scrolls the active window up.",        action: () => simulateAction("scroll_up") },
  "point_down":       { name: "Scroll Down",      desc: "Scrolls the active window down.",      action: () => simulateAction("scroll_down") },
  "ok":               { name: "Confirm / Enter",  desc: "Sends Enter / confirm key.",           action: () => simulateAction("enter") },
  // Add more gestures here ↓
};

// Background class — no command fires for this label
const IDLE_CLASS = "idle";

// Minimum confidence to trigger a command (0–1)
const CONFIDENCE_THRESHOLD = 0.80;

// Debounce: ms between consecutive command fires
const COMMAND_DEBOUNCE_MS = 1500;

// ── 2. STATE ────────────────────────────────────────────────────────────────
let model = null;
let webcam = null;
let isRunning = false;
let lastCommandTime = 0;
let animFrameId = null;

// Retrieve saved model URL (falls back to demo URL placeholder)
let modelURL = localStorage.getItem("tm_model_url") || "";

// ── 3. DOM REFS ──────────────────────────────────────────────────────────────
const video      = document.getElementById("webcam");
const startBtn   = document.getElementById("startBtn");
const gestureName = document.getElementById("gestureName");
const confidenceBar = document.getElementById("confidenceBar");
const confidenceVal = document.getElementById("confidenceVal");
const cmdName    = document.getElementById("cmdName");
const cmdDesc    = document.getElementById("cmdDesc");
const predList   = document.getElementById("predList");
const logList    = document.getElementById("logList");
const scanLine   = document.getElementById("scanLine");
const camDot     = document.getElementById("camDot");
const camStatus  = document.getElementById("camStatus");
const modelDot   = document.getElementById("modelDot");
const modelStatus = document.getElementById("modelStatus");
const settingsBtn = document.getElementById("settingsBtn");
const modalBg    = document.getElementById("modalBg");
const modelUrlInput = document.getElementById("modelUrlInput");
const cancelModal = document.getElementById("cancelModal");
const saveModal  = document.getElementById("saveModal");

// ── 4. MODEL LOADING ─────────────────────────────────────────────────────────
async function loadModel(url) {
  if (!url) {
    setModelStatus("No URL set — click ⚙ to configure.", false);
    return false;
  }

  setModelStatus("Loading…", false);
  try {
    const mURL   = url.endsWith("/") ? url : url + "/";
    const modelJsonUrl   = mURL + "model.json";
    const metadataUrl    = mURL + "metadata.json";

    model = await tmImage.load(modelJsonUrl, metadataUrl);
    setModelStatus("Model Ready ✓", true);
    buildPredList(model.getTotalClasses());
    startBtn.disabled = false;
    return true;
  } catch (err) {
    console.error("Model load error:", err);
    setModelStatus("Load failed — check URL", false);
    return false;
  }
}

function buildPredList(count) {
  predList.innerHTML = "";
  for (let i = 0; i < count; i++) {
    const div = document.createElement("div");
    div.className = "pred-item";
    div.id = "pred-" + i;
    div.innerHTML = `
      <span class="pred-label">Class ${i}</span>
      <div class="pred-bar-wrap"><div class="pred-bar" style="width:0%"></div></div>
      <span class="pred-pct">0%</span>`;
    predList.appendChild(div);
  }
}

// ── 5. CAMERA ────────────────────────────────────────────────────────────────
async function startCamera() {
  if (!model) { alert("Model not loaded yet."); return; }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: 640, height: 480 },
      audio: false
    });
    video.srcObject = stream;
    await new Promise(res => video.onloadedmetadata = res);
    video.play();

    isRunning = true;
    startBtn.textContent = "⏹ STOP";
    startBtn.onclick = stopCamera;
    setCamStatus(true);
    scanLine.classList.add("active");
    loop();
  } catch (err) {
    alert("Camera error: " + err.message);
  }
}

function stopCamera() {
  isRunning = false;
  cancelAnimationFrame(animFrameId);
  if (video.srcObject) {
    video.srcObject.getTracks().forEach(t => t.stop());
    video.srcObject = null;
  }
  startBtn.textContent = "▶ START CAMERA";
  startBtn.onclick = startCamera;
  setCamStatus(false);
  scanLine.classList.remove("active");
  resetDisplay();
}

// ── 6. PREDICTION LOOP ───────────────────────────────────────────────────────
async function loop() {
  if (!isRunning) return;

  if (video.readyState === 4) {
    const predictions = await model.predict(video);
    updateDisplay(predictions);
    maybeFireCommand(predictions);
  }

  animFrameId = requestAnimationFrame(loop);
}

function updateDisplay(predictions) {
  // Find top prediction
  let top = predictions.reduce((a, b) => a.probability > b.probability ? a : b);

  gestureName.textContent = top.className;
  const pct = Math.round(top.probability * 100);
  confidenceBar.style.width = pct + "%";
  confidenceVal.textContent = pct + "%";

  // Update per-class bars
  predictions.forEach((p, i) => {
    const row = document.getElementById("pred-" + i);
    if (!row) return;
    const pctI = Math.round(p.probability * 100);
    row.querySelector(".pred-label").textContent = p.className;
    row.querySelector(".pred-bar").style.width = pctI + "%";
    row.querySelector(".pred-pct").textContent = pctI + "%";
  });
}

function maybeFireCommand(predictions) {
  const now = Date.now();
  if (now - lastCommandTime < COMMAND_DEBOUNCE_MS) return;

  const top = predictions.reduce((a, b) => a.probability > b.probability ? a : b);
  if (top.probability < CONFIDENCE_THRESHOLD) return;
  if (top.className.toLowerCase() === IDLE_CLASS) return;

  const cmd = COMMAND_MAP[top.className];
  if (!cmd) return;

  lastCommandTime = now;
  cmdName.textContent = cmd.name;
  cmdDesc.textContent = cmd.desc;

  // Visual flash
  cmdName.style.textShadow = "0 0 30px rgba(255,62,108,0.9)";
  setTimeout(() => cmdName.style.textShadow = "", 400);

  cmd.action();
  addLog(top.className, cmd.name, Math.round(top.probability * 100));
}

// ── 7. ACTIONS ───────────────────────────────────────────────────────────────
// In a browser context we can't directly call OS-level shortcuts,
// but we dispatch keyboard events and postMessage for a desktop bridge if needed.
function simulateAction(type) {
  console.log("[GestureOS] Action triggered:", type);

  // Try keyboard event dispatch (works in some browser contexts / Electron)
  const keyMap = {
    volume_up:   { key: "ArrowUp",   code: "ArrowUp" },
    volume_down: { key: "ArrowDown", code: "ArrowDown" },
    play_pause:  { key: " ",         code: "Space" },
    stop:        { key: "Escape",    code: "Escape" },
    screenshot:  { key: "s",         code: "KeyS", ctrlKey: true },
    scroll_up:   { key: "PageUp",    code: "PageUp" },
    scroll_down: { key: "PageDown",  code: "PageDown" },
    enter:       { key: "Enter",     code: "Enter" },
  };

  const k = keyMap[type];
  if (k) {
    document.dispatchEvent(new KeyboardEvent("keydown", { ...k, bubbles: true }));
  }

  // Post message for Electron / desktop shell integration
  if (window.electronAPI) {
    window.electronAPI.sendGesture(type);
  }

  // Post message for any parent iframe / PWA bridge
  window.parent.postMessage({ type: "gesture_command", command: type }, "*");
}

// ── 8. LOG ───────────────────────────────────────────────────────────────────
function addLog(gesture, command, confidence) {
  const li = document.createElement("li");
  const time = new Date().toLocaleTimeString();
  li.innerHTML = `<span>${time}</span>${gesture} → ${command} (${confidence}%)`;
  logList.prepend(li);
  if (logList.children.length > 30) logList.lastChild.remove();
}

// ── 9. UI HELPERS ─────────────────────────────────────────────────────────────
function setCamStatus(on) {
  camDot.classList.toggle("active", on);
  camStatus.textContent = on ? "Camera ON" : "Camera OFF";
}
function setModelStatus(msg, ready) {
  modelStatus.textContent = msg;
  modelDot.classList.toggle("ready", ready);
}
function resetDisplay() {
  gestureName.textContent = "—";
  confidenceBar.style.width = "0%";
  confidenceVal.textContent = "0%";
  cmdName.textContent = "Waiting…";
  cmdDesc.textContent = "Point camera at your hand to begin.";
}

// ── 10. SETTINGS MODAL ───────────────────────────────────────────────────────
settingsBtn.addEventListener("click", () => {
  modelUrlInput.value = modelURL;
  modalBg.classList.add("open");
});
cancelModal.addEventListener("click", () => modalBg.classList.remove("open"));
saveModal.addEventListener("click", async () => {
  const url = modelUrlInput.value.trim();
  if (!url) { alert("Please enter a model URL."); return; }
  localStorage.setItem("tm_model_url", url);
  modelURL = url;
  modalBg.classList.remove("open");
  await loadModel(url);
});

// ── 11. INIT ──────────────────────────────────────────────────────────────────
startBtn.disabled = true;
startBtn.addEventListener("click", startCamera);

(async () => {
  if (modelURL) {
    await loadModel(modelURL);
  } else {
    setModelStatus("No model URL — click ⚙ to configure.", false);
  }
})();
