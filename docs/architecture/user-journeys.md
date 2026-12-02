# User journey flows

These diagrams match the current implementation in `www/index.html` and `www/lib/plate-backend.js`.

## App lifecycle (first open → return visit)

```mermaid
stateDiagram-v2
  [*] --> CheckSignedIn: load page
  CheckSignedIn --> Login: no dl_signed_in
  CheckSignedIn --> CheckProfile: dl_signed_in
  Login --> Profile: Log in, no profile
  Login --> Dashboard: Log in, profile exists
  Profile --> Dashboard: Save profile
  CheckProfile --> Profile: signed in, no profile
  CheckProfile --> Dashboard: signed in, has profile
  Dashboard --> Login: Sign out (clears dl_signed_in)
  Dashboard --> Profile: Edit profile from Settings
```

**Bootstrap side effects on every load:**

- `loadGoals()`, `loadProfile()`, `loadEntries(today)`
- `PlateBackend.updateStreak()` if module present
- Route: `login` unless `dl_signed_in`; force `profile` if signed in but no profile

---

## Onboarding: login + profile

```mermaid
flowchart TD
  A[Login screen] --> B{User taps Log in}
  B --> C[Set dl_signed_in = 1]
  C --> D{dl_profile exists?}
  D -->|No| E[Profile screen — About you]
  D -->|Yes| F[Dashboard]
  E --> G[User enters age, height, weight, activity, goal, city, diet]
  G --> H[Live target preview — computeTargets]
  H --> I{Valid age/height/weight?}
  I -->|No| J[Show error]
  J --> G
  I -->|Yes| K[saveProfile + saveGoals]
  K --> F
```

**Profile edit (returning user):** Settings → Edit profile → same form with **Cancel** → `screen = app` without save.

---

## Daily dashboard usage

```mermaid
flowchart TD
  D[Dashboard — screen app]
  D --> Date[Date bar ← →]
  Date --> LoadDay[loadEntries selected date]
  LoadDay --> Render[Rings, limits, micros, trend, log list]
  D --> Hunter[Hunter card — rank, XP, protein vs rank target]
  D --> Meal[Meal suggestion card]
  Meal --> Chip[Pick meal type]
  Meal --> AI[Get AI meal idea — Groq text]
  D --> Gear[Settings modal]
  D --> Add[+ Log food modal]
  D --> Del[Delete entry ×]
  Del --> Save[saveEntries for state.date]
```

**Date rules:** Cannot navigate past today (`next` disabled when `state.date === today`).

---

## Log food — decision tree

```mermaid
flowchart TD
  Start[+ Log food] --> Choose[addStep: choose]
  Choose --> Photo[Photo file input]
  Choose --> Desc[Describe what you ate]
  Choose --> Manual[Enter manually]
  Choose --> Close[Close sheet]

  Photo --> Key1{API key?}
  Key1 -->|No| Err1[Error — Settings or manual]
  Key1 -->|Yes| Resize[resizeImage max 800px]
  Resize --> Load1[addStep: loading]
  Load1 --> Vision[Groq vision JSON]
  Vision --> Confirm[addStep: confirm]

  Desc --> Key2{API key?}
  Key2 -->|No| Err2[Error]
  Key2 -->|Yes| Load2[loading]
  Load2 --> TextAI[Groq text + description]
  TextAI --> Confirm

  Manual --> ManualForm[addStep: manual]
  ManualForm --> Commit

  Confirm --> Portion[Optional portion slider 0.25–3×]
  Portion --> Commit[Add to log]
  Commit --> Save[(dl_entries_DATE)]
  Commit --> XP{protein_g > 0?}
  XP -->|Yes| Award[PlateBackend.awardNutritionXP]
  XP -->|No| Done[Close modal, re-render]
  Award --> Done

  Vision -->|401/429/error| Back[Return to choose or describe]
```

---

## Groq vision pipeline (photo or text)

```mermaid
sequenceDiagram
  participant U as User
  participant P as index.html
  participant G as Groq API

  U->>P: Photo or "Estimate nutrition"
  P->>P: getApiKey from localStorage
  alt No key
    P-->>U: Error banner
  else Has key
    P->>P: buildPrompt + image base64 or description
    P->>G: POST chat/completions (qwen/qwen3.6-27b)
    G-->>P: message.content JSON
    P->>P: parseJsonResponse + normalizeParsed
    P-->>U: Confirm screen + portion slider
    U->>P: Add to log
    P->>P: commitEntry → localStorage
  end
```

**User-visible errors:** invalid key (401), rate limit (429), network/parse failure → friendly message; step returns to `choose` or `describe`.

---

## Settings journey

```mermaid
flowchart LR
  S[Settings sheet] --> K[Groq API key]
  S --> G[Edit macro/limit/micro targets]
  S --> P[Edit profile → profile screen]
  S --> SO[Sign out]
  K --> Save[Save settings]
  G --> Save
  Save --> Store[(dl_api_key + dl_goals)]
  Save --> Toast[Saved note → auto-close ~600ms]
  SO --> Login[login screen, dl_signed_in removed]
```

Sign out does **not** wipe profile, goals, entries, XP, or API key — only the signed-in flag.

---

## Gamification touchpoints

```mermaid
flowchart TD
  Init[App init] --> US[PlateBackend.updateStreak]
  Log[commitEntry with protein] --> AX[awardNutritionXP]
  AX --> Rank{Rank changed?}
  Rank -->|Yes| Toast[rank-toast on dashboard]
  Rank -->|No| Dash[Refresh hunter card]
  Toast --> Dismiss[User taps toast]
  Dismiss --> Clear[clearRankUpMessage]
  Dash --> ProteinBar[Protein vs rank-based daily target]
  MealBtn[Get AI meal idea] --> MS[generateMealSuggestion]
  MS --> Card[Meal card + local protein sources list]
```

Meal suggestions are **informational only** — they do not auto-create log entries.

---

## “Goal hit” and streak (7-day chart)

```mermaid
flowchart TD
  Day[For each of last 7 days] --> Tot[computeTotals entries]
  Tot --> Hit{calories 85–110% of goal AND protein ≥ goal AND fiber ≥ goal?}
  Hit -->|Yes| Green[Green bar]
  Hit -->|No, logged| Amber[Amber bar]
  Hit -->|No entries| Gray[Gray bar]
  Streak[currentStreak] --> Today{Today hits?}
  Today -->|No| StartY[Count from yesterday]
  Today -->|Yes| StartT[Count including today]
  StartY --> Walk[Walk backwards day by day while hit]
  StartT --> Walk
```

---

## Release journey (developer — not in-app)

```mermaid
flowchart LR
  Code[www + android] --> Sync[cap sync]
  Sync --> Sign[keystore.properties]
  Sign --> AAB[bundleRelease / CI]
  AAB --> Play[Play Console]
  Gfx[store/graphics] --> Play
  Policy[privacy-policy.html host] --> Play
```

See [store/CHECKLIST.md](../../store/CHECKLIST.md) for the full Play submission checklist.