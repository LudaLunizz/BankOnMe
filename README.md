# BankOnMe

Android app that shows an estimated balance of all your bank accounts without logging in to any bank. With cameras and AI everywhere, a bank code typed in public is no longer safe. So BankOnMe never asks for one. At home you export each bank's transactions as a CSV file and import them. Until your next import, the app shows the balance as of that export.

The app opens with the code **1111**. That is on purpose: it is a decoy anyone may see or film. The app holds no bank login, only the estimate you imported. You can change the code under **Instellingen** (the sliders icon at the top). Never use a real bank code there.

## What's new in 0.1.0

First release.

- Several banks and accounts side by side, with a total.
- Green, bank-style screens (in Dutch), locked with the decoy code 1111.
- Reads the CSV exports of Argenta, Crelan, KBC, Belfius, BNP Paribas Fortis, ING (BE + NL) and Revolut.

## What it does

- Reads exports by their column names (NL/FR/EN/DE). It tries `;`, `,` and tab as separators, and UTF-8 or Windows-1252 text. Checked layouts: KBC, Belfius, BNP Paribas Fortis, ING (BE + NL), Argenta, Crelan, Revolut. Other banks work if their columns have the usual names.
- Balance: taken from the file's balance column (Crelan, KBC, Revolut), or from a start balance you enter once (Argenta, Belfius, BNP, ING). Every line booked after it is added. Overlapping exports are merged. Refused, reverted and pending lines are skipped.
- A 4-digit code you can change in the settings (current code first, then the new code twice). If you forget it, the only way back in is to clear the app's data in Android's settings, which also deletes the imported data.
- No permissions: no internet, no backup. Your data stays in the app on the phone. The app locks as soon as it leaves the screen, and Android's recent-apps view gets no screenshot of it (Android 13+).

## Install

1. On your phone, download `BankOnMe-0.1.0.apk` from the [latest release](https://github.com/LudaLunizz/BankOnMe/releases/latest) and open it. Android asks you to allow installs from your browser or file manager.
2. Optional check: compare the file with `SHA256SUMS` in the release. The APK is signed with a certificate whose SHA-256 is
   `11496498ba8d6c8370ce2fff4df03e0a743a15ae6b86f3cf91faff43325e7057`
   (`apksigner verify --print-certs BankOnMe-0.1.0.apk`).

## Use

1. At home, export the transactions of each account as CSV from your bank's app or website.
2. Open BankOnMe with 1111 (or your own code), tap **CSV importeren** and pick one or more files.
3. If a file has no balance column, enter the booked balance once (**Startsaldo**), as your bank app shows it at the end of that day. If a file names no account, the app asks which account it belongs to.

Import the new exports every day or so. Lines you already imported are recognised and not counted twice.

## Build and test

You need the Android SDK (build-tools 36.1.0, platform android-36; `ANDROID_HOME`, default `~/Android/sdk`), a JDK 17, Node.js and Python 3. You do not need Gradle. The UI test also needs Playwright's `chrome-headless-shell` (`npx playwright install chromium-headless-shell`); set `CHROME` to use another headless Chrome.

- `./build.sh` runs the tests, then builds `dist/BankOnMe-<version>.apk`. On its first run it makes a signing key in `~/.config/bankonme-release/`.
- `test/run.sh` runs the engine self-check and the UI flow in headless Chromium, then saves screenshots in `screenshots/`.
- `node test/try.js [--start ACCOUNT=1234,56@2026-12-18]... FILE.csv...` runs your own exports through the engine on a PC. Keep them in `test/real/`; that folder is ignored by git.

Files:

- `assets/core.js`: the CSV engine.
- `assets/index.html` and `assets/app.js`: the screens.
- `src/tech/bankonme/Main.java`: the WebView shell (file picker, lock on pause, back).
- `test/`: made-up exports and the tests.

## License

Copyright © 2026 LudaLunizz.

BankOnMe is licensed under the GNU General Public License v3.0 only (GPL-3.0-only, see [LICENSE](LICENSE)). It comes with no warranty. The balance it shows is an estimate, not your bank's figure.
