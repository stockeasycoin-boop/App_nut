# Android upload signing (from `D:\Trial\solo-leveling-fitness`)

These files were copied from your Solo Leveling Fitness project so Plate can use the **same Play Console upload key** workflow.

| File | Purpose |
| --- | --- |
| `../plate-upload.keystore` | Upload keystore (gitignored). Copied from `android-signing/android-upload-keystore.jks`. |
| `../keystore.properties` | Local Gradle signing config (gitignored). Matches `android-signing/keystore-credentials.txt`. |
| `../play-upload-certificate.pem` | PEM certificate for Play Console → **App integrity** → upload key, if Google asks. |

**Do not commit** `keystore.properties`, `*.keystore`, or passwords.

Package for Plate: **`com.stockeasy.plate`** (different from fitness `com.stockeasy.solofitness`).