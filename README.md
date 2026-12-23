# BankOnMe

Android app that shows an estimated balance of all your bank accounts without logging in to any bank. With cameras and AI everywhere, a bank code typed in public is no longer safe. So BankOnMe never asks for one. At home you export each bank's transactions as a CSV file and import them. Until your next import, the app shows the balance as of that export.

The app opens with the code **1111**. That is on purpose: it is a decoy anyone may see or film. The app holds no bank login, only the estimate you imported. You can change the code in the settings (the sliders icon at the top). Never use a real bank code there.

<p align="center"><img src="docs/demo.gif" width="300" alt="BankOnMe: the code screen, the estimated balance, an account, Every month, a ticket scan and the English screen with pounds (made-up test data)"></p>

## What's new in 0.3.10

Fixes from a second review of the code:

- A **Ticket** or **Amount +/−** line no longer counts twice once a CSV without a balance column books the same payment: the bank's line replaces yours when it has the same amount, booked within a week of your line's date.
- Typing the code and leaving the app straight away could still open it behind your back. It stays locked now.
- Android 12 and older: the recent-apps view shows a blank card instead of the balance.
- Bank files: an impossible date like 31 February is refused, an amount with the minus after it ("12,50-") is read as minus, and UTF-16 files (Excel's "Unicode text") can be read.

0.3.9 fixed a lost Every month line, a question over the lock screen, pasted amounts and a share offered twice. 0.3.8 put a **Stop** button on the sheet that stops an Every month line. 0.3.7 added **Every month**: rent, bills and salary booked by themselves on a set day of the month, replaced by the real bank line when a newer CSV reaches that day. 0.3.6 taught **Ticket** to read a whole receipt; 0.3.5 added **Amount +/−** and the **Ticket** button (the total read on the phone with Tesseract OCR, no internet). Still no permissions.

Older releases: see [CHANGELOG.md](CHANGELOG.md).

## What it does

- Reads exports by their column names (Dutch, French, English, German, Spanish). It tries `;`, `,` and tab as separators, and UTF-8, UTF-16 or Windows-1252 text. Checked against made-up files in each bank's header layout:
  - Belgium: KBC, Belfius, BNP Paribas Fortis, ING, Argenta, Crelan. Netherlands: ING.
  - Germany: Sparkasse, DKB, ING, N26, Commerzbank, Deutsche Bank / Postbank, Volksbank / Raiffeisenbank. Austria: Erste Bank / Sparkasse (George).
  - France: Société Générale, La Banque Postale, BoursoBank, Crédit Mutuel, BNP Paribas. Spain: imagin.
  - UK: Barclays, Lloyds, NatWest / RBS, Monzo, Starling, Nationwide. Ireland: AIB, Bank of Ireland.
  - Revolut and Wise.
  - Older layouts too: the DKB export from before 2023, N26's 2019-21 English and German exports, Nationwide's card export.

  Other banks work if their columns have the usual names. Not supported: banks that export only Excel (most Spanish banks), Raiffeisen Austria (no header line), old Volksbank files, the old Postbank export (it holds the next 14 days' planned lines). Each account keeps its own currency: UK accounts show in pound, the rest in euro (or the currency the file names), and the total shows one amount per currency. Pounds and euros are never added together.
- Balance: taken from the file's balance column (Crelan, KBC, Revolut), or from a start balance you enter once (Argenta, Belfius, BNP, ING). Every line booked after it is added. Overlapping exports are merged. Refused, reverted and pending lines are skipped.
- In Dutch, English, French, German and Spanish. It follows the phone's language; pick another under settings, **Language**.
- A 4-digit code you can change in the settings (current code first, then the new code twice). If you forget it, the only way back in is to clear the app's data in Android's settings, which also deletes the imported data.
- No permissions: no internet, no camera, no backup, no phone-to-phone transfer. Your data stays in the app on the phone. Ticket photos are taken by the phone's own camera app, read on the phone and deleted. The app locks as soon as it leaves the screen, and Android's recent-apps view gets no screenshot of it.

## Install

1. On your phone, download `BankOnMe-0.3.10.apk` from the [latest release](https://github.com/LudaLunizz/BankOnMe/releases/latest) and open it. Android asks you to allow installs from your browser or file manager.
2. Optional check: compare the file with `SHA256SUMS` in the release. The APK is signed with a certificate whose SHA-256 is
   `11496498ba8d6c8370ce2fff4df03e0a743a15ae6b86f3cf91faff43325e7057`
   (`apksigner verify --print-certs BankOnMe-0.3.10.apk`).

## Use

1. At home, export the transactions of each account as CSV from your bank's app or website.
2. Open BankOnMe with 1111 (or your own code), tap **Import CSV** and pick one or more files. Or share the CSV to BankOnMe from your bank app or Files app: the app asks for your code, then whether to import it.
3. If a file has no balance column, enter the booked balance once (**Start balance**), as your bank app shows it at the end of that day. If a file names no account, the app asks which account it belongs to.
4. Delete the CSV files afterwards (the app reminds you). They hold all your transactions, and anyone or any app that can open your files can read them. BankOnMe keeps only what it needs, inside its own app folder.

No CSV? Tap **By hand** instead, name the account and type the balance from your bank app; update it with **Start balance** when it changes.

Between imports, keep the balance close: tap **Ticket** after you pay and photograph the receipt, or open the account and tap **Amount +/−**. A line you add counts on top of the balance you set before it; once a newer CSV or start balance comes in, that balance already holds the payment, so the line stops counting. A CSV without a balance column that books the same amount within a week replaces your line.

Rent, bills, salary: open the account, tap **Every month** and give the amount and the day of the month. BankOnMe books it by itself on that day each month (day 29 to 31 falls on the last day of a shorter month). A newer CSV that reaches that day replaces it with the real line from the bank. Tap the line under **Every month** to stop it.

Import the new exports every day or so. Lines you already imported are recognised and not counted twice.

## Build and test

You need the Android SDK (build-tools 36.1.0, platform android-36; `ANDROID_HOME`, default `~/Android/sdk`), a JDK 17, Node.js and Python 3. You do not need Gradle. The UI test also needs Playwright's `chrome-headless-shell` (`npx playwright install chromium-headless-shell`); set `CHROME` to use another headless Chrome.

- `./build.sh` runs the tests, then builds `dist/BankOnMe-<version>.apk`. On its first run it makes a signing key in `~/.config/bankonme-release/`.
- `test/run.sh` runs the engine self-check and the UI flow in headless Chromium, then saves screenshots in `screenshots/`. The first time it runs `./ocr.sh`, which downloads the receipt reader (Tesseract, pinned versions checked by SHA-256) into `assets/ocr/`; that needs `curl` and an internet connection.
- `node test/try.js [--start ACCOUNT=1234,56@2026-12-18]... FILE.csv...` runs your own exports through the engine on a PC. Keep them in `test/real/`; that folder is ignored by git.

Files:

- `assets/core.js`: the CSV engine.
- `assets/index.html` and `assets/app.js`: the screens.
- `src/tech/bankonme/Main.java`: the WebView shell (file picker, camera hand-off, lock on pause, back). `Shot.java`: the one file the camera app may write the ticket photo to.
- `assets/ocr/`: Tesseract and its English model, made by `./ocr.sh` (not in git).
- `test/`: made-up exports and the tests.

## License

Copyright © 2026 LudaLunizz.

BankOnMe is licensed under the GNU General Public License v3.0 only (GPL-3.0-only, see [LICENSE](LICENSE)). It comes with no warranty. The balance it shows is an estimate, not your bank's figure.

The receipt reader in the app is Tesseract OCR (Apache-2.0) with its English model; see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

Contact: hello@ludalunizz.com.
