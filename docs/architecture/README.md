# Plate — architecture documentation

Plate is a **local-first** nutrition tracker: one HTML shell (`www/index.html`), a small gamification module (`www/lib/plate-backend.js`), and a **Capacitor 6** Android wrapper. There is **no backend server** owned by the app; optional calls go to **Groq** from the device using the user’s API key.

| Document | Contents |
|----------|----------|
| [System architecture](system-architecture.md) | Layers, runtime, build/CI, external services, component map |
| [Data model](data-model.md) | `localStorage` keys, schemas, formulas, persistence boundaries |
| [User journeys](user-journeys.md) | End-to-end flows (onboarding, logging, AI, settings, gamification) |

**Related (release, not runtime):** [GOOGLE_PLAY.md](../GOOGLE_PLAY.md), [store/CHECKLIST.md](../../store/CHECKLIST.md).

**Preview in browser:** serve `www/` (e.g. `python -m http.server` from `www/`) — same UI as the Android WebView.