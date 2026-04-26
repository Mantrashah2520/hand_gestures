# GestureOS — Hand Gesture Recognition
Deploy your Teachable Machine model to Vercel in minutes.

---

## 📁 File Structure
```
gesture-recognition/
├── index.html      ← App shell & UI
├── style.css       ← Terminal/HUD aesthetic styling
├── app.js          ← Model loading, prediction loop, command map
├── vercel.json     ← Vercel deployment config (camera permissions)
└── README.md
```

---

## 🚀 Deploy to Vercel

### Option A — Vercel CLI (fastest)
```bash
npm i -g vercel
cd gesture-recognition
vercel
```

### Option B — Vercel Dashboard
1. Push this folder to a GitHub repo.
2. Go to https://vercel.com → **Add New Project** → Import your repo.
3. Leave all settings as default → **Deploy**.

> ⚠️ The `vercel.json` already sets the `Permissions-Policy: camera=*` header,  
> which is **required** for webcam access on Vercel's HTTPS domain.

---

## ⚙️ Connect Your Teachable Machine Model

1. Go to https://teachablemachine.withgoogle.com
2. Open your image project → **Export Model**
3. Choose **Upload (shareable link)** → copy the URL (e.g. `https://teachablemachine.withgoogle.com/models/XXXXXX/`)
4. In the deployed app, click the **⚙ gear button** (bottom-right)
5. Paste your URL → **Load Model**

The URL is saved in `localStorage`, so it persists across sessions.

---

## 🖐️ Customizing Gesture → Command Mapping

Edit the `COMMAND_MAP` in `app.js`:

```js
const COMMAND_MAP = {
  "your_gesture_class_name": {
    name: "Display Name",
    desc: "What this command does.",
    action: () => simulateAction("action_key")
  },
  // Add more...
};
```

**The keys must exactly match your Teachable Machine class labels.**

### Available built-in actions:
| Action key     | Behavior                        |
|----------------|---------------------------------|
| `volume_up`    | Dispatches ArrowUp key          |
| `volume_down`  | Dispatches ArrowDown key        |
| `play_pause`   | Dispatches Space key            |
| `stop`         | Dispatches Escape key           |
| `screenshot`   | Dispatches Ctrl+S               |
| `scroll_up`    | Dispatches PageUp key           |
| `scroll_down`  | Dispatches PageDown key         |
| `enter`        | Dispatches Enter key            |

You can add custom actions by extending `simulateAction()` in `app.js`.

---

## 🎛️ Tuning Parameters (in app.js)

| Variable               | Default | Description                                   |
|------------------------|---------|-----------------------------------------------|
| `CONFIDENCE_THRESHOLD` | `0.80`  | Min confidence (0–1) to fire a command        |
| `COMMAND_DEBOUNCE_MS`  | `1500`  | Cooldown between commands (milliseconds)       |
| `IDLE_CLASS`           | `"idle"`| Class label that suppresses command firing    |

---

## 🖥️ Desktop Integration (Optional)
If you wrap this in **Electron**, expose an `electronAPI.sendGesture(type)` preload bridge — `app.js` will call it automatically when a gesture fires.

For a PWA or iframe setup, listen for `window.postMessage` events with `{ type: "gesture_command", command: "..." }`.

---

## 🔧 Troubleshooting

| Problem | Fix |
|---|---|
| Camera not starting | Ensure site is on HTTPS (Vercel auto-provides this) |
| Model fails to load | Check URL ends with `/`, and model was uploaded (not downloaded) |
| Low accuracy | Lower `CONFIDENCE_THRESHOLD` slightly, or retrain with more samples |
| Commands firing too fast | Increase `COMMAND_DEBOUNCE_MS` |
| Runtime error on HuggingFace | HuggingFace Spaces has stricter COEP/COOP headers — Vercel is the right choice |
