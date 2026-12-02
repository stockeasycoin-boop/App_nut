# System architecture

## High-level topology

Plate follows a **thin native shell + thick web client** pattern. All product logic runs in JavaScript in the WebView; Android provides installation, icons, splash, and file/camera affordances via the system browser APIs inside the WebView.

```mermaid
flowchart TB
  subgraph Device["User device"]
    subgraph Android["Android app (com.stockeasy.plate)"]
      MA["MainActivity.java"]
      WV["WebView"]
      MA --> WV
    end
    LS[("localStorage")]
    WV --> LS
  end

  subgraph Optional["Optional — user-initiated"]
    Groq["Groq Chat Completions API"]
    Fonts["Google Fonts CDN"]
  end

  WV -->|"Bearer API key"| Groq
  WV --> Fonts

  subgraph Repo["Repository"]
    WWW["www/index.html + plate-backend.js"]
    CAP["capacitor.config.json"]
    AND["android/ Gradle project"]
    WWW --> CAP
    CAP --> AND
  end

  AND -. "npx cap sync copies www → assets" .-> WV
```

## Repository layout

| Path | Role |
|------|------|
| `www/index.html` | UI (inline CSS), app state, persistence, Groq vision/text analysis, dashboards |
| `www/lib/plate-backend.js` | XP/ranks, streak store, city nutrition DB, meal-suggestion Groq calls (text model) |
| `capacitor.config.json` | `appId`, `webDir: www` |
| `android/` | Capacitor-generated Android project; release signing via `keystore.properties` |
| `store/` | Play Console listing, privacy policy, graphics (not loaded at runtime) |
| `scripts/` | AAB build helper, Play graphics generator, keystore helper |
| `.github/workflows/` | Debug APK + signed Play AAB CI |

## Runtime component map

```mermaid
flowchart LR
  subgraph UI["index.html — presentation"]
    R["render() router"]
    Screens["login · profile · app"]
    Modals["settings · add-food sheet"]
    R --> Screens
    R --> Modals
  end

  subgraph Domain["index.html — nutrition domain"]
    CT["computeTargets()"]
    Tot["computeTotals()"]
    Trend["lastNDays() · currentStreak()"]
    Vision["callVisionModel()"]
  end

  subgraph Gamification["plate-backend.js"]
    XP["awardNutritionXP()"]
    Rank["getRankForXP()"]
    Meal["generateMealSuggestion()"]
    City["NUTRITION_DB"]
  end

  UI --> Domain
  UI --> Gamification
  Domain --> LS[("localStorage")]
  Gamification --> LS
  Vision --> GroqV["Groq — qwen/qwen3.6-27b vision JSON"]
  Meal --> GroqT["Groq — llama-3.1-8b-instant JSON"]
```

## Screen and navigation model

There is **no SPA router library**. A single `state.screen` enum drives the root view:

| `state.screen` | Purpose |
|----------------|---------|
| `login` | First-run gate; sets `dl_signed_in` |
| `profile` | Onboarding or edit-from-settings; writes `dl_profile` + recalculates `dl_goals` |
| `app` | Main dashboard for `state.date` |

Overlays use `state.modal`: `settings` | `add` (with nested `state.addStep`).

## External integrations

| Service | Used for | Model / endpoint | Data sent |
|---------|----------|------------------|-----------|
| Groq | Photo + text food estimation | `qwen/qwen3.6-27b` via `index.html` | JPEG (base64) and/or description; strict JSON schema prompt |
| Groq | Meal ideas | `llama-3.1-8b-instant` via `plate-backend.js` | City, rank, diet, remaining protein (no photos) |
| Google Fonts | Typography | CSS `@import` | Page load only |

**Privacy boundary:** No Plate-owned server. The Groq API key (`dl_api_key`) and all logs never leave the device except in HTTPS requests the user enables by adding a key.

## Target calculation pipeline

Profile inputs feed **Mifflin–St Jeor BMR → TDEE → goal adjustment → macro split**:

1. BMR from age, sex, height, weight.
2. Multiply by activity factor (`ACTIVITY_LEVELS`).
3. Add goal delta: lose −500 kcal, maintain 0, gain +400 kcal; floor 1200 (female) / 1500 (male).
4. Protein: `weight_kg × proteinPerKg` (1.6–2.0 g/kg by goal).
5. Fat: 27% of calories; carbs: remainder; fiber: 14 g per 1000 kcal; sugar cap ~10% energy.

Editable overrides persist in `dl_goals` via Settings.

## Build and delivery

```mermaid
flowchart LR
  Dev["Developer / CI"]
  Dev --> npm["npm install"]
  npm --> sync["npx cap sync android"]
  sync --> gradle["./gradlew bundleRelease"]
  gradle --> AAB["AAB → Play Console"]
  Dev --> gh["GitHub Actions"]
  gh --> sync
```

- **Local:** `scripts/build-play-aab.sh` (requires JDK, Android SDK, `keystore.properties`).
- **CI:** `build-play-aab.yml` uses repository secrets for signing.

## Design constraints (intentional)

- **Vanilla JS** — no React/Vue; full re-render via `innerHTML` + event wiring.
- **Per-day log shards** — `dl_entries_YYYY-MM-DD` arrays; avoids one giant JSON blob.
- **Dual Groq models** — vision/reasoning model for nutrients; lighter chat model for meal copy.
- **Gamification is additive** — `plate-backend.js` can be omitted in theory; UI guards with `window.PlateBackend`.

## Extension points

| Change | Touch points |
|--------|----------------|
| New micronutrient | `MICROS`, `NUTRITION_KEYS`, `DEFAULT_GOALS`, AI prompt in `buildPrompt()`, Settings rows |
| New city tips | `NUTRITION_DB` in `plate-backend.js` |
| Account / cloud sync | New service layer; today everything is `localStorage` |
| iOS | `npx cap add ios` + same `www/` |