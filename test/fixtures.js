// Made-up exports in the layouts of the banks, shared by core.test.js (node) and ui.html (browser). No real data.
'use strict';
const FIX = {
  // Argenta (layout of the bank crate's test file): account on the line above the header, Windows-1252, no balance.
  argenta: `Nr v/d rekening :;BE11 9731 2593 6548;Giro +
Valutadatum;Ref. v/d verrichting;Beschrijving;Bedrag v/d verrichting;Munt;Datum v. verrichting;Rekening tegenpartij;Naam v/d tegenpartij :;Mededeling 1 :;Mededeling 2 :
18-12-2026;B6L18AR0001;Betaling Bancontact;-80,28;EUR;17-12-2026;;DELHAIZE;;
16-12-2026;B6L16AR0002;Overschrijving;1.500,00;EUR;16-12-2026;BE33 3333 3333 3333;WERKGEVER;loon december;
`,
  // Crelan (header from the reconciled importer): dot decimals with ';', balance after each line, own account in "Rekening opdrachtgever".
  crelan: `Datum;Bedrag;Saldo na verrichting;Munt;Tegenpartij;Rekening tegenpartij;Type verrichting;Mededeling;Rekening opdrachtgever
18/12/2026;-21.85;478.15;EUR;Ethias;BE44 4444 4444 4444;Overschrijving;Verzekeringstaks;BE91 1030 1234 5676
17/12/2026;-2.00;500.00;EUR;;;Beheerskosten;;BE91 1030 1234 5676
`,
  // KBC: newest first, comma decimals, Saldo, two accounts in one file.
  kbc: `Rekeningnummer;Rubrieknaam;Naam;Munt;Afschriftnummer;Datum;Omschrijving;Valuta;Bedrag;Saldo;credit;debet;rekeningnummer tegenpartij;BIC tegenpartij;Naam tegenpartij;Adres tegenpartij;gestructureerde mededeling;Vrije mededeling
BE68 5390 0754 7034;Zichtrekening;TEST;EUR;2026012;18/12/2026;BETALING DEBITKAART BAKKER;18/12/2026;-3,50;1.496,50;;3,50;;;BAKKER;;;
BE68 5390 0754 7034;Zichtrekening;TEST;EUR;2026012;18/12/2026;BETALING DEBITKAART BAKKER;18/12/2026;-3,50;1.500,00;;3,50;;;BAKKER;;;
BE68 5390 0754 7034;Zichtrekening;TEST;EUR;2026012;17/12/2026;LOON;17/12/2026;1.200,00;1.503,50;1.200,00;;BE11 1111 1111 1111;;WERKGEVER;;;december
BE05 7350 0000 0075;Spaarrekening;TEST;EUR;2026003;15/12/2026;STORTING;15/12/2026;100,00;5.100,00;100,00;;;;;;;
`,
  // Belfius: lines before the header, transaction numbers, no balance column.
  belfius: `Boekingsdatum vanaf;01/12/2026
Boekingsdatum tot en met;18/12/2026

Rekening;Boekingsdatum;Rekeninguittrekselnummer;Transactienummer;Rekening tegenpartij;Naam tegenpartij bevat;Straat en nummer;Postcode en plaats;Transactie;Valutadatum;Bedrag;Devies;BIC;Landcode;Mededelingen
BE71 0961 2345 6769;18/12/2026;12;B6L18AA0001;;COLRUYT;;;Betaling met debetkaart;18/12/2026;-42,17;EUR;;BE;
BE71 0961 2345 6769;16/12/2026;12;B6L16AA0004;BE22 2222 2222 2222;HUISBAAS;;;Doorlopende opdracht;16/12/2026;-650,00;EUR;;BE;huur
`,
  // BNP Paribas Fortis: refused lines must not count.
  bnp: `Volgnummer;Uitvoeringsdatum;Valutadatum;Bedrag;Valuta rekening;Rekeningnummer;Type verrichting;Tegenpartij;Naam van de tegenpartij;Mededeling;Details;Status;Reden van weigering
2026-0101;18/12/2026;18/12/2026;-20,00;EUR;BE62 5100 0754 7061;Kaartbetaling;;SHELL;;;Geaccepteerd;
2026-0100;18/12/2026;18/12/2026;-99,00;EUR;BE62 5100 0754 7061;Kaartbetaling;;WEBSHOP;;;Geweigerd;Onvoldoende saldo
`,
  // ING BE: no balance; two equal coffees on one day are two lines.
  ing: `Rekeningnummer;Naam van de rekening;Rekening tegenpartij;Nummer van de verrichting;Boekingsdatum;Valutadatum;Bedrag;Munteenheid;Omschrijving;Detail van de omzet;Bericht
BE45 3631 2345 6789;Zichtrekening;;;18/12/2026;18/12/2026;-2,80;EUR;Koffie;;
BE45 3631 2345 6789;Zichtrekening;;;18/12/2026;18/12/2026;-2,80;EUR;Koffie;;
`,
  // ING NL: comma separated, quoted, yyyymmdd, positive amounts with an Af/Bij column.
  ingnl: `"Datum","Naam / Omschrijving","Rekening","Tegenrekening","Code","Af Bij","Bedrag (EUR)","Mutatiesoort","Mededelingen"
"20261218","Albert Heijn","NL91ABNA0417164300","","BA","Af","12,34","Betaalautomaat",""
"20261217","Werkgever","NL91ABNA0417164300","NL20INGB0001234567","OV","Bij","100,00","Overschrijving",""
`,
  // Revolut: two products in one file, fee on top, reverted and pending skipped, quoted comma.
  revolut: `Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance
CARD_PAYMENT,Current,2026-12-17 09:00:00,2026-12-17 09:01:00,Train,-12.40,0.00,EUR,COMPLETED,87.60
CARD_PAYMENT,Current,2026-12-18 12:00:00,2026-12-18 12:01:00,"Lunch, big",-15.00,0.50,EUR,COMPLETED,72.10
CARD_PAYMENT,Current,2026-12-18 13:00:00,2026-12-18 13:01:00,Refund test,-5.00,0.00,EUR,REVERTED,72.10
CARD_PAYMENT,Current,2026-12-19 08:00:00,,Pending,-1.00,0.00,EUR,PENDING,
TRANSFER,Savings,2026-12-18 12:00:00,2026-12-18 12:00:01,To pocket,20.00,0.00,EUR,COMPLETED,220.00
`,
  // A bank with separate credit and debit columns and no account number.
  split: `Date;Description;Debit;Credit
18/12/2026;Shop;12,00;
17/12/2026;Refund;;5,00
`,
};
if (typeof module !== 'undefined') module.exports = FIX;
