/**
 * Plate tier/XP layer — local-only; persists under localStorage key plate_player_v1.
 */
(function (global) {
  const STORE_KEY = 'plate_player_v1';
  const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
  function mealModelList() {
    const fromWindow = global.PLATE_GROQ_MEAL_MODELS;
    if (Array.isArray(fromWindow) && fromWindow.length) return fromWindow.slice();
    return ['qwen/qwen3.8-27b', 'openai/gpt-oss-20b'];
  }

  const RANKS = [
    { rank: 'Bronze', minXP: 0, maxXP: 500, multiplier: 1.0, title: 'Getting started' },
    { rank: 'Silver', minXP: 500, maxXP: 1500, multiplier: 1.2, title: 'Steady habits' },
    { rank: 'Gold', minXP: 1500, maxXP: 3500, multiplier: 1.5, title: 'On a roll' },
    { rank: 'Platinum', minXP: 3500, maxXP: 7000, multiplier: 1.8, title: 'Consistent pro' },
    { rank: 'Diamond', minXP: 7000, maxXP: 999999, multiplier: 2.2, title: 'Peak plate' },
  ];

  const LEGACY_RANK_MAP = { E: 'Bronze', D: 'Silver', C: 'Gold', B: 'Platinum', A: 'Diamond', S: 'Diamond' };

  const NUTRITION_DB = [
    {
      city: 'Hyderabad',
      topSources: [
        { name: 'Paneer (Cottage Cheese)', proteinPerServing: 18, isVegetarian: true, localTip: 'Amul or Heritage — widely available', placeKind: 'grocery', placeQuery: 'supermarket grocery dairy paneer' },
        { name: 'Eggs (whole)', proteinPerServing: 8, isVegetarian: true, containsEggs: true, localTip: 'Country eggs ~₹7/egg', placeKind: 'grocery', placeQuery: 'grocery store eggs' },
        { name: 'Moong Dal (cooked)', proteinPerServing: 18, isVegetarian: true, isVegan: true, localTip: 'Post-workout: add ghee and jeera', placeKind: 'grocery', placeQuery: 'grocery store dal pulses' },
        { name: 'Roasted Chana', proteinPerServing: 6, isVegetarian: true, isVegan: true, localTip: 'Evening snack at local kirana', placeKind: 'grocery', placeQuery: 'kirana grocery roasted chana' },
        { name: 'Soya Chunks (cooked)', proteinPerServing: 18, isVegetarian: true, isVegan: true, localTip: 'Nutrela — affordable', placeKind: 'grocery', placeQuery: 'supermarket soya chunks' },
      ],
      localTips: [
        'Egg bhurji (3 eggs) ≈ 24g protein for under ₹30',
        'Budget paneer curry + roti is an easy high-protein dinner',
      ],
    },
    {
      city: 'Mumbai',
      topSources: [
        { name: 'Chicken Breast', proteinPerServing: 47, isVegetarian: false, placeKind: 'restaurant', placeQuery: 'grilled chicken restaurant' },
        { name: 'Paneer', proteinPerServing: 18, isVegetarian: true, placeKind: 'grocery', placeQuery: 'dairy paneer supermarket' },
        { name: 'Eggs', proteinPerServing: 8, isVegetarian: true, containsEggs: true, placeKind: 'grocery', placeQuery: 'eggs grocery' },
        { name: 'Legumes (mix dal)', proteinPerServing: 18, isVegetarian: true, isVegan: true, placeKind: 'grocery', placeQuery: 'dal pulses grocery' },
      ],
      localTips: ['Egg bhurji pav ≈ 16g protein', 'Irani cafe keema dishes — affordable protein'],
    },
    {
      city: 'Default',
      topSources: [
        { name: 'Chicken Breast', proteinPerServing: 47, isVegetarian: false, placeKind: 'restaurant', placeQuery: 'chicken restaurant protein' },
        { name: 'Eggs', proteinPerServing: 8, isVegetarian: true, containsEggs: true, placeKind: 'grocery', placeQuery: 'grocery eggs' },
        { name: 'Greek Yogurt', proteinPerServing: 20, isVegetarian: true, placeKind: 'grocery', placeQuery: 'greek yogurt supermarket' },
        { name: 'Lentils (cooked)', proteinPerServing: 18, isVegetarian: true, isVegan: true, placeKind: 'grocery', placeQuery: 'lentils grocery' },
        { name: 'Whey Protein (1 scoop)', proteinPerServing: 22, isVegetarian: true, placeKind: 'grocery', placeQuery: 'supplement nutrition store whey protein' },
      ],
      localTips: ['Aim for 1.6–2.2g protein per kg bodyweight', 'Spread protein across 4–5 meals'],
    },
  ];

  const MEAL_TYPE_LABELS = {
    breakfast: 'Breakfast',
    lunch: 'Lunch',
    dinner: 'Dinner',
    snack: 'Snack',
  };

  const PROTEIN_RANGE = {
    breakfast: { min: 12, max: 30, default: 20 },
    lunch: { min: 25, max: 50, default: 35 },
    dinner: { min: 25, max: 50, default: 35 },
    snack: { min: 8, max: 20, default: 12 },
  };

  const FALLBACK_MEAL = {
    breakfast: { mealName: 'Pesarattu with peanut chutney', proteinGrams: 18 },
    lunch: { mealName: 'Curd rice with dal & sambar', proteinGrams: 28 },
    dinner: { mealName: 'Paneer curry with roti', proteinGrams: 32 },
    snack: { mealName: 'Sprouts chaat with curd', proteinGrams: 12 },
  };

  function defaultStore() {
    return {
      stats: {
        totalXP: 0,
        streakDays: 0,
        lastActiveDate: null,
        rank: 'Bronze',
      },
      lastRankUpMessage: null,
    };
  }

  function getRankForXP(totalXP) {
    for (let i = RANKS.length - 1; i >= 0; i--) {
      if (totalXP >= RANKS[i].minXP) return RANKS[i];
    }
    return RANKS[0];
  }

  function syncRankFromXP(store) {
    if (!store.stats) return store;
    store.stats.rank = getRankForXP(store.stats.totalXP || 0).rank;
    return store;
  }

  function migrateLegacyTierStore(store) {
    if (!store.stats) return store;
    const r = store.stats.rank;
    if (LEGACY_RANK_MAP[r]) store.stats.rank = LEGACY_RANK_MAP[r];
    return syncRankFromXP(store);
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const data = Object.assign(defaultStore(), JSON.parse(raw));
        return migrateLegacyTierStore(data);
      }
    } catch (e) {}
    return defaultStore();
  }

  function saveStore(store) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(store));
    } catch (e) {}
  }

  let store = loadStore();
  store = migrateLegacyTierStore(store);
  saveStore(store);

  function streakBonus(days) {
    if (days >= 30) return 2.0;
    if (days >= 14) return 1.75;
    if (days >= 7) return 1.5;
    if (days >= 3) return 1.25;
    return 1.0;
  }

  function xpWithBonuses(baseXP, rank, streakDays) {
    const rankDef = RANKS.find((r) => r.rank === rank) || RANKS[0];
    const mult = rankDef.multiplier * streakBonus(streakDays);
    return { total: Math.round(baseXP * mult), multiplier: mult };
  }

  function calculateStreak(lastActiveDate, currentStreak) {
    if (!lastActiveDate) return { newStreak: 1, streakBroken: false };
    const last = new Date(lastActiveDate);
    const today = new Date();
    const diffMs = today.setHours(0, 0, 0, 0) - last.setHours(0, 0, 0, 0);
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return { newStreak: currentStreak, streakBroken: false };
    if (diffDays === 1) return { newStreak: currentStreak + 1, streakBroken: false };
    return { newStreak: 1, streakBroken: true };
  }

  function getNutritionProfile(city) {
    const found = NUTRITION_DB.find((p) => p.city.toLowerCase() === String(city || '').toLowerCase());
    return found || NUTRITION_DB.find((p) => p.city === 'Default');
  }

  /** Indian-style vegetarian = no meat, no eggs. */
  function filterProteinSources(sources, profile) {
    const list = sources || [];
    if (!profile) return list;
    return list.filter((src) => {
      if (profile.isVegetarian) {
        if (src.isVegetarian === false) return false;
        if (src.containsEggs) return false;
        return true;
      }
      return true;
    });
  }

  function displayTierName(rank) {
    if (LEGACY_RANK_MAP[rank]) return LEGACY_RANK_MAP[rank];
    return rank || 'Bronze';
  }

  function calculateDailyProteinTarget(weightKg, rank) {
    const tier = displayTierName(rank);
    const mult = { Bronze: 1.6, Silver: 1.8, Gold: 2.0, Platinum: 2.2, Diamond: 2.2 }[tier] || 1.6;
    return Math.round((Number(weightKg) || 70) * mult);
  }

  function getXPProgress(totalXP) {
    const current = getRankForXP(totalXP);
    const idx = RANKS.findIndex((r) => r.rank === current.rank);
    const next = idx < RANKS.length - 1 ? RANKS[idx + 1] : null;
    const xpIntoRank = totalXP - current.minXP;
    const xpNeeded = next ? next.minXP - current.minXP : 0;
    const progressPct = xpNeeded > 0 ? Math.min((xpIntoRank / xpNeeded) * 100, 100) : 100;
    return { current, next, progressPct, xpIntoRank, xpNeeded };
  }

  function updateStreak() {
    const { newStreak } = calculateStreak(store.stats.lastActiveDate, store.stats.streakDays);
    store.stats.streakDays = newStreak;
    store.stats.lastActiveDate = new Date().toISOString().split('T')[0];
    saveStore(store);
  }

  function awardNutritionXP(proteinGrams) {
    const base = Math.min(80, Math.max(5, Math.round(Number(proteinGrams) * 2)));
    const prevXP = store.stats.totalXP;
    const { total } = xpWithBonuses(base, store.stats.rank, store.stats.streakDays);
    const newTotal = prevXP + total;
    const prevRank = getRankForXP(prevXP).rank;
    const newRankDef = getRankForXP(newTotal);
    const rankedUp = newRankDef.rank !== prevRank;
    store.stats.totalXP = newTotal;
    store.stats.rank = newRankDef.rank;
    if (rankedUp) {
      store.lastRankUpMessage = `Level up: ${prevRank} → ${newRankDef.rank} · ${newRankDef.title}`;
    }
    saveStore(store);
    return { finalXP: total, rankedUp, message: store.lastRankUpMessage };
  }

  function clearRankUpMessage() {
    store.lastRankUpMessage = null;
    saveStore(store);
  }

  function guessMealTypeForNow() {
    const h = new Date().getHours();
    if (h < 11) return 'breakfast';
    if (h < 15) return 'lunch';
    if (h < 21) return 'dinner';
    return 'snack';
  }

  async function generateMealSuggestion(params, apiKey) {
    const mealType = params.mealType || 'lunch';
    const range = PROTEIN_RANGE[mealType];
    const fb = FALLBACK_MEAL[mealType];
    const fallback = {
      mealName: fb.mealName,
      proteinGrams: fb.proteinGrams,
      description: 'Meal ideas need an internet connection. Add your own key in Settings or ask the app maintainer to configure the built-in key.',
      mealType,
      isFallback: true,
    };
    if (!apiKey) return fallback;

    const remaining = Math.max(0, params.targetProtein - params.consumedToday);
    const dietBlock = params.isVegetarian
      ? 'Diet: VEGETARIAN (no meat, fish, or eggs). Dairy and legumes allowed.'
      : 'Diet: NON-VEGETARIAN. Rotate eggs, dairy, legumes, and meat.';

    const avoid = params.avoidMeal ? `\nDo NOT suggest "${params.avoidMeal}" again — pick a different dish.` : '';
    const variety = params.requestId ? `\nVariety token: ${params.requestId}` : '';

    const userPrompt = `Suggest ONE ${mealType} for:
- City: ${params.city}
- Tier: ${params.rank}
${dietBlock}
- Protein remaining today: ${remaining}g of ${params.targetProtein}g
Protein per serving roughly ${range.min}–${range.max}g. Use a real, specific local dish name.${avoid}${variety}`;

    function messageText(msg) {
      if (!msg) return '';
      if (msg.content && String(msg.content).trim()) return String(msg.content);
      if (Array.isArray(msg.content)) {
        return msg.content
          .map((p) => (p && p.text) || (p && p.type === 'text' && p.content) || '')
          .join('\n');
      }
      return '';
    }

    const REASONING_LEAK =
      /\b(wait,|let'?s |i will |actually,|invalid:|suggesting |must output|constraints|sticking to|or maybe|one json|output only|debating|no, |instead\?)/i;
    const MEAT_IN_NAME =
      /\b(mutton|chicken|fish|meat|keema|beef|pork|lamb|prawn|shrimp|omelette|egg bhurji)\b/i;

    function stripReasoningPreamble(text) {
      let cleaned = String(text || '').trim();
      cleaned = cleaned.replace(/<think[\s\S]*?<\/think>/gi, '').trim();
      const closeThink = '<' + '/think>';
      const orphanEnd = cleaned.toLowerCase().lastIndexOf(closeThink);
      if (orphanEnd !== -1) cleaned = cleaned.slice(orphanEnd + closeThink.length).trim();
      return cleaned.replace(/^```json/i, '').replace(/^```/, '').replace(/```$/,'').trim();
    }

    function parseMealJson(text) {
      const cleaned = stripReasoningPreamble(text);
      const candidates = [];
      const re = /\{[\s\S]*?\}/g;
      let chunk;
      while ((chunk = re.exec(cleaned)) !== null) candidates.push(chunk[0]);
      if (!candidates.length) {
        const greedy = cleaned.match(/\{[\s\S]*\}/);
        if (greedy) candidates.push(greedy[0]);
      }
      for (let i = candidates.length - 1; i >= 0; i--) {
        try {
          const obj = JSON.parse(candidates[i]);
          return {
            mealName: obj.mealName || obj.meal_name || obj.name || '',
            proteinGrams: obj.proteinGrams ?? obj.protein_grams ?? obj.protein,
            description: obj.description || obj.notes || '',
          };
        } catch (e) {}
      }
      throw new Error('no json');
    }

    function sanitizeMealCopy(str, maxLen) {
      let s = String(str || '').replace(/\s+/g, ' ').trim();
      s = s.replace(/[\r\n]+/g, ' ');
      if (REASONING_LEAK.test(s)) return '';
      if (s.length > maxLen) s = s.slice(0, maxLen - 1) + '…';
      return s;
    }

    function validateMealSuggestion(parsed, isVegetarian) {
      const name = sanitizeMealCopy(parsed.mealName, 70);
      const desc = sanitizeMealCopy(parsed.description, 200);
      if (!name || name.length < 2) return null;
      if (desc && (REASONING_LEAK.test(desc) || desc.split(/\s+/).length > 30)) return null;
      if (isVegetarian && MEAT_IN_NAME.test(name)) return null;
      if (/^(invalid|error|wait)/i.test(name)) return null;
      return {
        mealName: name,
        proteinGrams: parsed.proteinGrams,
        description: desc || 'Fits your protein target for this meal.',
      };
    }

    function buildMealBody(modelId, useJsonMode) {
      const isQwen = modelId.indexOf('qwen/') === 0;
      const body = {
        model: modelId,
        max_tokens: 400,
        temperature: 0.65,
        messages: [
          {
            role: 'system',
            content:
              'You are a concise Indian nutrition coach. Reply with ONE JSON object only: {"mealName":"...","proteinGrams":number,"description":"..."}. ' +
              'Never show reasoning, apologies, or rule-checking. description is max 120 characters, one friendly tip for the user. ' +
              'Respect the diet in the user message exactly.',
          },
          { role: 'user', content: userPrompt },
        ],
      };
      if (isQwen) body.reasoning_effort = 'none';
      else body.reasoning_effort = 'low';
      if (useJsonMode) body.response_format = { type: 'json_object' };
      return body;
    }

    let lastError = '';
    let parsed = null;
    const models = mealModelList();

    modelLoop: for (let m = 0; m < models.length; m++) {
      const modelId = models[m];
      for (let attempt = 0; attempt < 2; attempt++) {
        const useJson = attempt === 0;
        try {
          const response = await fetch(GROQ_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
            body: JSON.stringify(buildMealBody(modelId, useJson)),
          });
          if (!response.ok) {
            let detail = '';
            try {
              const err = await response.json();
              detail = (err.error && err.error.message) ? String(err.error.message) : '';
            } catch (e) {}
            lastError = detail || ('HTTP ' + response.status);
            if (/does not exist|model_not_found/i.test(lastError)) continue modelLoop;
            if (/validate JSON|failed_generation/i.test(lastError) && useJson) continue;
            break modelLoop;
          }
          const data = await response.json();
          const msg = data.choices && data.choices[0] && data.choices[0].message;
          const raw = messageText(msg);
          try {
            const draft = parseMealJson(raw);
            const safe = validateMealSuggestion(draft, params.isVegetarian);
            if (safe) {
              parsed = safe;
              break modelLoop;
            }
            lastError = 'model output failed safety checks';
          } catch (e) {
            lastError = 'invalid JSON from model';
            if (!useJson) continue modelLoop;
          }
        } catch (e) {
          lastError = e.message || 'network error';
        }
      }
    }

    if (!parsed) {
      return {
        mealName: 'Meal unavailable',
        proteinGrams: fb.proteinGrams,
        description: 'Could not fetch meal idea (' + (lastError || 'all models failed') + ').',
        mealType,
        isFallback: true,
      };
    }

    try {
      const proteinGrams = Math.max(
        range.min,
        Math.min(range.max + 10, Math.round(Number(parsed.proteinGrams)) || fb.proteinGrams)
      );
      return {
        mealName: String(parsed.mealName || fb.mealName).trim(),
        proteinGrams,
        description: String(parsed.description || '').trim(),
        mealType,
      };
    } catch (e) {
      return { ...fallback, description: 'Could not reach nutrition AI.' };
    }
  }

  global.PlateBackend = {
    RANKS,
    MEAL_TYPE_LABELS,
    displayTierName,
    getStats: () => {
      store = migrateLegacyTierStore(store);
      saveStore(store);
      return { ...store.stats };
    },
    getXPProgress,
    getNutritionProfile,
    filterProteinSources,
    calculateDailyProteinTarget,
    updateStreak,
    awardNutritionXP,
    clearRankUpMessage,
    getRankUpMessage: () => store.lastRankUpMessage,
    guessMealTypeForNow,
    generateMealSuggestion,
    reloadStore: () => {
      store = loadStore();
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);