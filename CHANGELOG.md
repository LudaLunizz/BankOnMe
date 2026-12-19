# Changelog

## 0.2.0 (2026-12-19)

- Settings page (Instellingen) with a changeable 4-digit code: current code first, then the new code twice. 1111 stays the default (#2).

## 0.1.0 (2026-12-19)

First release.

- Imports CSV exports from Argenta, Crelan, KBC, Belfius, BNP Paribas Fortis, ING (BE + NL) and Revolut, found by column name (NL/FR/EN/DE).
- Shows several accounts and banks with a total. The balance comes from the file's balance column or from a start balance you enter once.
- Merges overlapping exports and skips refused, reverted and pending lines.
- Decoy code 1111, locks when the app leaves the screen, no permissions.
