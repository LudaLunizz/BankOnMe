# Changelog

## 0.3.10 (2026-12-25)

Fixes from a second code review:

- A line added by hand or from a Ticket counted twice when a CSV without a balance column (Argenta, Belfius, BNP, ING) later held the same payment. On import, a hand line is removed when the file adds a line with the same amount dated on or up to 7 days after it. Each file line replaces one hand line.
- Typing the right code and leaving the app within about 0.1 s still unlocked it after the lock had run. The unlock now checks the code is still there.
- Android 12 and older: the recent-apps thumbnail could show the balance (the API that hides it is Android 13+). The window is marked secure while the app is in the background, and cleared when it comes back, so screenshots inside the app still work.
- CSV dates that do not exist (31 February, month 0) are refused instead of stored.
- Amounts with a trailing minus ("12,50-") are read as negative instead of refusing the file.
- UTF-16 files with a byte order mark are read.

## 0.3.9 (2026-12-22)

Fixes from a review of the app (#31):

- **Every month**: a line not due yet stayed only in memory until something else was saved, and was lost if Android stopped the app first. It is saved at once.
- Leaving the app during an import (Home, a call) showed the next question (account name, start balance) on top of the lock screen, where it could be answered without the code. While the app is locked no question opens and the page is not drawn; the import finishes with the default names.
- Typed or pasted amounts with the currency after them ("12,50 €" was read as 1,250.00, "1.234,56 €" as 1.23) or with a − or – sign (the minus was dropped) are read right. CSV amounts with a − sign too.
- A CSV shared to the app was offered again after Android rebuilt the screen (dark mode, font size).
- A Ticket photo that cannot be read leaves a line in the phone's log.

## 0.3.8 (2026-12-21)

- Every month: the sheet that stops a monthly line has a **Stop** button (it said Delete) in all five languages. The Spanish question "¿Dejar esta línea mensual?" could read as "keep this line?"; it is now "¿Detener esta línea mensual?".

## 0.3.7 (2026-12-21)

- **Every month** on the account page: a bill or income with an amount, a description and a day of the month (1-31). Every time the app is unlocked it books the lines that came due as normal lines; they count when dated after the base balance's day, like a line from a file. Day 29 to 31 falls on the last day of a shorter month. An import removes the monthly lines up to the newest day in the file, so the real bank line replaces them. Tap a monthly line to stop it (lines already booked stay), or a booked line to remove that one.

## 0.3.6 (2026-12-21)

- Ticket reads photos of a whole receipt. It finds the paper in a 300 px grey copy of the photo (the largest bright patch), reads only that, enlarged to about 1400 px wide with the table painted white, and reads the whole photo too when no total or card payment line shows. On 22 made-up whole-receipt photos (faded, bent, small in the frame, lower camera resolutions) the right total went from 5 to 12, and "no total found" from 13 to 2.
- The amounts found on the receipt show as buttons under the amount; tap one to use it.

## 0.3.5 (2026-12-21)

- **Amount +/−** on the account page: add or subtract a dated line at any time, with a description. It counts on top of the balance set before it, also on the same day; a newer CSV balance or start balance replaces it. Tap a line you added to remove it.
- **Ticket** on the home screen: the phone's camera app photographs the receipt into a private file of BankOnMe (no camera permission). Tesseract OCR reads the total and the shop name on the phone, the app asks which account paid and subtracts it. The photo is deleted when the app leaves the screen. If no total is found, you type it.
- Importing the same export twice no longer resets the base balance's time, so lines added since keep counting.
- The home screen buttons show their icon above the label, to fit three.

## 0.3.4 (2026-12-21)

- **Share to BankOnMe**: the app shows up in Android's share menu for CSV files (not for links or text). A shared file waits for the code, then the app asks whether to import it. Still no permissions.
- Hold an account on the home screen to remove it, with the same confirm panel as the **Delete** button on the account page.

## 0.3.3 (2026-12-20)

- **By hand** next to Import CSV: an account with a name, a currency (€ or £) and the balance from your bank app, no CSV needed. Update it with **Start balance**. A later CSV without an account number can still go into it (#15).
- The start balance form said "Balance in euro" on pound accounts (since 0.3.0); it now says "Balance" (#16).

## 0.3.2 (2026-12-20)

- After each import the app shows what it read and reminds you to delete the CSV files: they hold all your transactions, readable by anyone or any app with access to your files.
- No phone-to-phone transfer of the app's data. On Android 12+ `allowBackup="false"` still let a device-to-device transfer copy it to a new phone; the app now excludes everything from both cloud backup and device transfer.

## 0.3.1 (2026-12-20)

- The pound shows as £ in every language. French showed "£GB" and Spanish "GBP" (#10).

## 0.3.0 (2026-12-20)

- Older layouts: the DKB export from before 2023 (account read from the line above the header), N26's 2019-21 English and German exports and Nationwide's card export now show the other party as the title (#8).
- The app speaks Dutch, English, French, German and Spanish. It follows the phone's language; settings has a **Language** choice. Dates and amounts use the phone's region (#4).
- Reads the CSV exports of banks in Germany, Austria, France, Spain, the UK and Ireland, plus Wise (list in the README). New: two-digit years (18.12.26), dates like "18 Dec 2026", month/day files, an empty amount that falls back to debit/credit columns (#5).
- Pound support: each account keeps the currency its file shows (a currency column, "Amount (GBP)", "£" or a UK sort code; euro otherwise). The total shows one line per currency, and a pound file is never put into a euro account. A Revolut pocket with the same name in another currency gets its own account ("Current GBP") (#6).
- A column named only "IBAN" no longer counts as your own account (DKB and others use it for the other party), and a payment reference no longer counts as a unique id.
- Typed amounts in the English style (1,234.56) are read right; before, the comma was taken as the decimal sign.

## 0.2.0 (2026-12-19)

- Settings page (Instellingen) with a changeable 4-digit code: current code first, then the new code twice. 1111 stays the default (#2).

## 0.1.0 (2026-12-19)

First release.

- Imports CSV exports from Argenta, Crelan, KBC, Belfius, BNP Paribas Fortis, ING (BE + NL) and Revolut, found by column name (NL/FR/EN/DE).
- Shows several accounts and banks with a total. The balance comes from the file's balance column or from a start balance you enter once.
- Merges overlapping exports and skips refused, reverted and pending lines.
- Decoy code 1111, locks when the app leaves the screen, no permissions.
