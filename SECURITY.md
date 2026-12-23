# Security policy

## Reporting a vulnerability

Please report it **privately**, not in a public issue.

Go to the **Security** tab of this repository, choose **Report a vulnerability**, and fill in the form. Only you and the maintainer can see the report.

Can't use the form (for example in a private repository)? Write to hello@ludalunizz.com instead, with "Security" in the subject.

Please include:

- what happens and why you think it is a security problem,
- the steps to reproduce it,
- the BankOnMe version (the commit or release) and your system.

You will get an acknowledgement as soon as I see the report. For a verified problem I aim to have a fix released within about 90 days, and I will tell you if it will take longer. If you want to be credited in the release notes, say so.

## Supported versions

Only the latest release (or the latest `main`, while there is no release) gets security fixes.

## What is in scope

- The Android app (`src/`, `assets/`). It reads only the CSV files you pick in Android's file picker, and keeps accounts, lines and balances in the WebView storage inside its own app folder.
- The app has no permissions at all (no internet) and no Android backup or phone-to-phone transfer. Anything that lets it send data off the phone, or read files you did not pick, is in scope.
- CSV files are untrusted input, so their text is escaped before it is shown. A crafted CSV that runs script in the app, or that destroys data already stored, is in scope.
- The lock. The app locks when it leaves the screen, and on Android 13+ the recent-apps view gets no screenshot. A way to see balances without entering the code is in scope.
- `build.sh` and the scripts in `test/`, if they could run code from outside the repository.

## What is not a vulnerability by itself

- The default code 1111 is public, by design. Like a code you set yourself, it is a decoy that hides the balance from a passing look or a camera. It does not stop someone who holds your unlocked phone and knows or guesses the code. There is no limit on wrong tries.
- A code you set yourself is stored on the phone as typed. Hashing cannot protect a 4-digit code, since all 10,000 codes are tried in an instant. So never reuse a bank code.
- The stored data is protected only by Android's own app sandbox and storage encryption. Someone with root, or with a debuggable build of the app, can read it.
- On Android 12 and older, the recent-apps preview may still show the screen from just before the lock.
- A wrong balance, for example from a bank layout that was read wrongly or a missing export, is a bug, not a security problem. Please open a normal issue, without your real bank data.

## Disclosure

Please give me the time above before you publish details. When a fix is released I will publish a GitHub security advisory that names the affected versions.
