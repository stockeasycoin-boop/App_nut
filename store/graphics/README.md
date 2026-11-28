# Play Store graphics — Plate brand

All PNGs below use Plate colors (`#eeeadf` paper, `#6b2d5c` plum, macro rings) and show **calories, macros, micronutrients, and meal logging**.

## Upload these in Google Play Console

| File | Size | Use |
| --- | --- | --- |
| `play-hires-icon-512.png` | 512×512 | **App icon** |
| `play-feature-graphic-1024x500.png` | 1024×500 | **Feature graphic** |
| `phone-screenshot-dashboard-1080x1920.png` | 1080×1920 | Screenshot 1 — calorie ring + macros + micros |
| `phone-screenshot-log-1080x1920.png` | 1080×1920 | Screenshot 2 — food log + rank/XP |
| `phone-screenshot-nutrition-1080x1920.png` | 1080×1920 | Screenshot 3 — meal suggestion + protein |

## Regenerate

```bash
python scripts/generate-plate-store-graphics.py
```

Edit `scripts/generate-plate-store-graphics.py` to tweak copy or colors, then re-run.