# Data model (detailed)

All persistent user data lives in **browser `localStorage`** on the device. There is no encryption layer beyond OS/WebView sandboxing.

## Storage key index

| Key | Owner | Format | Written when |
|-----|--------|--------|--------------|
| `dl_signed_in` | `index.html` | `"1"` flag | User taps **Log in** |
| `dl_profile` | `index.html` | JSON profile | Profile save |
| `dl_goals` | `index.html` | JSON daily targets | Profile save or Settings save |
| `dl_api_key` | `index.html` | string | Settings save |
| `dl_entries_YYYY-MM-DD` | `index.html` | JSON array of entries | Each log save / delete |
| `plate_player_v1` | `plate-backend.js` | JSON gamification store | XP, streak, rank-up message |

### Entity relationship (logical)

```mermaid
erDiagram
  PROFILE ||--|| GOALS : "computeTargets on save"
  PROFILE ||--o{ DAY_LOG : "views per date"
  DAY_LOG ||--|{ FOOD_ENTRY : contains
  PLAYER_STATS ||--o{ DAY_LOG : "XP from protein on commit"
  API_KEY ||--o{ FOOD_ENTRY : "optional AI estimate"

  PROFILE {
    string name
    number age
    string sex
    number height_cm
    number weight_kg
    string activity
    string goal
    string locationCity
    boolean isVegetarian
  }

  GOALS {
    number calories
    number protein_g
    number carbs_g
    number fat_g
    number fiber_g
    number sugar_g
    number sodium_mg
    number vitamin_c_mg
    number vitamin_a_mcg
    number calcium_mg
    number iron_mg
    number potassium_mg
  }

  FOOD_ENTRY {
    string id
    number ts
    string name
    object nutrition
    string thumb
  }

  PLAYER_STATS {
    number totalXP
    number streakDays
    string lastActiveDate
    string rank
  }
```

## `dl_profile` schema

```json
{
  "name": "string (optional)",
  "age": 30,
  "sex": "male | female | \"\"",
  "height_cm": 170,
  "weight_kg": 70,
  "activity": "sedentary | light | moderate | very | athlete",
  "goal": "lose | maintain | gain",
  "locationCity": "Hyderabad",
  "isVegetarian": false
}
```

**Defaults on init:** if `locationCity` missing → `Hyderabad`; if `isVegetarian` missing → `false`.

## `dl_goals` schema

All numeric daily targets. Initialized from `DEFAULT_GOALS` then replaced by `computeTargets(profile)` unless user overrides in Settings.

| Field | Typical source | Notes |
|-------|----------------|-------|
| `calories` | TDEE + goal adjust | Rounded to nearest 10; calorie floor applied |
| `protein_g` | `weight_kg × proteinPerKg` | 1.6 maintain, 1.8 gain, 2.0 lose |
| `carbs_g` | Caloric remainder | After protein (4 kcal/g) and fat (9 kcal/g) |
| `fat_g` | 27% of calories | |
| `fiber_g` | 14 g per 1000 kcal | |
| `sugar_g` | ~10% of calories / 4 | WHO-style cap |
| `sodium_mg` | 2300 | Default unless edited |
| `vitamin_*`, `calcium_mg`, `iron_mg`, `potassium_mg` | `DEFAULT_GOALS` | User-editable |

## `dl_entries_YYYY-MM-DD` — food entry

Each day is an **array** of entries (order = log order; UI displays reversed).

```json
{
  "id": "e1730abc123",
  "ts": 1730123456789,
  "name": "Chicken salad",
  "nutrition": {
    "calories": 420,
    "protein_g": 35,
    "carbs_g": 28,
    "fat_g": 18,
    "fiber_g": 6,
    "sugar_g": 8,
    "sodium_mg": 640,
    "vitamin_c_mg": 12,
    "vitamin_a_mcg": 120,
    "calcium_mg": 80,
    "iron_mg": 2.1,
    "potassium_mg": 450
  },
  "thumb": "data:image/jpeg;base64,..." 
}
```

- `thumb` is optional; set when logging from a photo (resized max ~800px, JPEG 0.75).
- `id` = `'e' + Date.now() + random` at commit time.
- Deleting an entry rewrites the full day array (no tombstones).

## In-memory `state` (not persisted as one blob)

| Field | Role |
|-------|------|
| `screen` | `login` \| `profile` \| `app` |
| `date` | Active calendar day `YYYY-MM-DD` |
| `entries` | Cache for `state.date` |
| `goals`, `profile` | Mirrors localStorage |
| `modal`, `addStep` | UI overlay FSM |
| `draftEntry`, `draftText`, `draftImage*` | Add-food wizard |
| `portion` | 0.25–3× multiplier at confirm step |
| `mealType`, `mealSuggestion`, `mealLoading` | Meal card |

## `plate_player_v1` — gamification store

```json
{
  "stats": {
    "totalXP": 0,
    "streakDays": 0,
    "lastActiveDate": "2026-11-28",
    "rank": "E"
  },
  "lastRankUpMessage": null
}
```

### Rank ladder (`RANKS`)

| Rank | XP range | Multiplier | Title |
|------|----------|------------|-------|
| E | 0 – 499 | 1.0× | Novice Hunter |
| D | 500 – 1499 | 1.2× | Iron Fist |
| C | 1500 – 3499 | 1.5× | Steel Body |
| B | 3500 – 6999 | 1.8× | Elite Hunter |
| A | 7000 – 14999 | 2.2× | Shadow Monarch |
| S | 15000+ | 3.0× | Arise |

### XP award on log (`awardNutritionXP`)

- Base XP: `clamp(5, 80, round(protein_g × 2))`.
- Final: `base × rankMultiplier × streakBonus`.
- Streak bonus: 1.0 → 1.25 (3d) → 1.5 (7d) → 1.75 (14d) → 2.0 (30d).
- Rank-up sets `lastRankUpMessage` until dismissed.

### Streak semantics (two concepts)

1. **PlateBackend `stats.streakDays`** — updated on app init via `updateStreak()` (calendar gap logic on `lastActiveDate`).
2. **Dashboard “hit streak”** (`currentStreak` in `index.html`) — nutrition quality streak: each day must have calories 85–110% of goal **and** meet protein + fiber targets; today in progress does not break counting (starts from yesterday if today misses).

### Rank-based protein target

`calculateDailyProteinTarget(weight_kg, rank)`:

| Rank | g/kg multiplier |
|------|-----------------|
| E | 1.6 |
| D | 1.8 |
| C | 2.0 |
| B, A, S | 2.2 |

## AI request/response contracts

### Vision / text nutrient estimate (`index.html`)

**Request:** Groq chat completion, user message with multimodal `content` or text-only prompt + `buildPrompt()` schema.

**Expected response JSON:**

```json
{
  "name": "string",
  "calories": 0,
  "protein_g": 0,
  "carbs_g": 0,
  "fat_g": 0,
  "fiber_g": 0,
  "sugar_g": 0,
  "sodium_mg": 0,
  "vitamin_c_mg": 0,
  "vitamin_a_mcg": 0,
  "calcium_mg": 0,
  "iron_mg": 0,
  "potassium_mg": 0
}
```

Parsed via `parseJsonResponse()` (strips `` blocks and markdown fences).

### Meal suggestion (`plate-backend.js`)

**Expected response JSON:**

```json
{
  "mealName": "string",
  "proteinGrams": 0,
  "description": "string"
}
```

Falls back to `FALLBACK_MEAL[mealType]` when key missing or API error.

## City nutrition catalog

`NUTRITION_DB` entries: `city`, `topSources[]` (name, proteinPerServing, dietary flags, optional `localTip`), `localTips[]`. Lookup is case-insensitive; unknown city → `Default`.

## Aggregations

**Day totals:** sum of all `nutrition.*` across entries for that date.

**7-day chart:** rolling window ending on `state.date`; bar color = no log (gray), hit goals (green), logged miss (mustard).

**Calorie ring:** nested SVG circles for protein, carbs, fat, fiber progress vs goals; center shows total calories vs goal.