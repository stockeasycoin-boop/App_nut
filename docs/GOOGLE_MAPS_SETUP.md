# Google Maps / Places setup (Explore nearby)

Plate uses **Google Places API (New)** from the phone to list nearby grocery stores and restaurants for each protein source. No Plate server is involved.

## 1. Create a Google Cloud project

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Create or select a project.
3. Enable billing (Google gives monthly free Places credits; watch usage).

## 2. Enable APIs

In **APIs & Services → Library**, enable:

- **Places API (New)** (required for in-app lists)
- Optionally **Geolocation** is handled by the device browser/WebView — no separate API key needed for GPS.

## 3. Create an API key

1. **APIs & Services → Credentials → Create credentials → API key**.
2. Restrict the key (recommended):
   - **Application restrictions:** Android app — package name `com.stockeasy.plate` + your upload certificate SHA-1  
     *For local debug builds, add the debug keystore SHA-1 from Android Studio.*
   - **API restrictions:** Restrict to **Places API (New)** only.

## 4. Put the key in Plate

Choose one or both:

| Where | Who it’s for |
|--------|----------------|
| `www/lib/app-secrets.js` → `window.PLATE_GOOGLE_MAPS_API_KEY = 'AIza...'` | Shipped in your APK/AAB (same pattern as Groq). **Gitignored** — do not commit. |
| **Settings → Google Maps** field | Per-device override stored in local storage only. |

Copy from `www/lib/app-secrets.example.js` if `app-secrets.js` is missing locally.

## 5. Rebuild / refresh

```bash
npx cap sync android
```

Browser preview: hard-refresh after editing `app-secrets.js`. Allow **location** when the app asks (used to bias search near you; falls back to your profile city).

## 6. Filters (Settings)

Default: **≥ 4.0★** and **≥ 500 reviews** — only well-reviewed supermarkets and restaurants. Lower **Min reviews** if your area has fewer listed places.

## 7. Privacy

- Location is read on the device and sent to **Google** only when you tap **Explore nearby**.
- Results are not stored on a Plate backend.

## Troubleshooting

| Issue | Fix |
|--------|-----|
| “No Google Maps API key” | Add key in `app-secrets.js` or Settings |
| `403` / `API key not valid` | Enable Places API (New); check restrictions |
| Empty list | Lower min reviews; check location permission |
| Browser CORS errors | Prefer Android WebView build; key restrictions must allow your origin or app |

Support: **stockeasy.co.in@gmail.com**