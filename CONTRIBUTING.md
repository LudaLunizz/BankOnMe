# Contributing

BankOnMe is licensed under GPL-3.0-only (see [LICENSE](LICENSE)); by sending a contribution you agree to license it the same way. Issues and pull requests are welcome. This file is the setup and the exact
commands; the [README](README.md) says what BankOnMe does.

**Never put real bank exports in an issue, a pull request or the test fixtures.** Use made-up data like `test/fixtures.js`; a layout can be shown with its header line and invented values.

## Setup

| Path | What it is |
|---|---|
| `assets/core.js` | the CSV engine: finds columns, reads amounts and dates, merges imports, estimates the balance (runs in the app and in Node) |
| `assets/index.html`, `assets/app.js` | the screens: lock, home, account, import questions |
| `src/tech/bankonme/Main.java` | the WebView shell: file picker, lock on pause, back |
| `res/`, `AndroidManifest.xml` | icon, colours, manifest (no permissions) |
| `test/` | `fixtures.js` (made-up exports), `core.test.js`, `ui.html` + `run.sh` (UI flow in headless Chromium), `try.js` (run your own files) |

To build you need the Android SDK (build-tools 36.1.0, platform android-36) in `ANDROID_HOME` (default `~/Android/sdk`), a JDK 17, Node.js and Python 3. You do not need Gradle. The UI test needs Playwright's `chrome-headless-shell`, or another headless Chrome in `CHROME`. `build.sh` makes a signing key in `~/.config/bankonme-release/` on its first run.

## Before you open a pull request

There is no CI yet. Run this: it runs the engine tests and the UI flow first, and stops if they fail.

```sh
./build.sh
```

To run only the tests, use `test/run.sh`. A new bank layout needs a made-up sample in `test/fixtures.js` and a check in `test/core.test.js`.

## Conventions

- **GitHub Actions are pinned to a full commit SHA** with the version in a
  comment; Dependabot proposes updates.

## Issues and pull requests

Open an issue first for anything beyond a typo, saying what you want and why.
Work on a branch named `<issue number>-short-name`, and start the pull request
description with `Closes #<number>`. Wait for CI to be green; the maintainer
merges with a rebase (linear history).
