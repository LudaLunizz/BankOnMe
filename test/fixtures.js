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
  // ---- other countries: headers as the banks write them (from open-source importers' fixtures), made-up lines ----
  // Sparkasse (DE) CSV-CAMT: quoted, dd.mm.yy, own IBAN in Auftragskonto, pending lines marked in Info.
  sparkasse: `"Auftragskonto";"Buchungstag";"Valutadatum";"Buchungstext";"Verwendungszweck";"Glaeubiger ID";"Mandatsreferenz";"Kundenreferenz (End-to-End)";"Sammlerreferenz";"Lastschrift Ursprungsbetrag";"Auslagenersatz Ruecklastschrift";"Beguenstigter/Zahlungspflichtiger";"Kontonummer/IBAN";"BIC (SWIFT-Code)";"Betrag";"Waehrung";"Info"
"DE10100000000000000001";"19.12.26";"19.12.26";"KARTENZAHLUNG";"Baeckerei";"";"";"";"";"";"";"BAECKER";"DE10100000000000000091";"";"-3,20";"EUR";"Umsatz vorgemerkt"
"DE10100000000000000001";"18.12.26";"18.12.26";"LASTSCHRIFT";"Strom Dezember";"";"";"";"";"";"";"STADTWERKE";"DE10100000000000000092";"";"-45,90";"EUR";"Umsatz gebucht"
"DE10100000000000000001";"17.12.26";"17.12.26";"GUTSCHRIFT";"Lohn";"";"";"";"";"";"";"ARBEITGEBER";"DE10100000000000000093";"";"2.100,00";"EUR";"Umsatz gebucht"
`,
  // DKB (DE, 2023+): account above the header, the IBAN column is the other party's, Betrag (€), Status Vorgemerkt.
  dkb: `"Girokonto";"DE10100000000000000002"

"Kontostand vom 19.12.2026:";"1.234,56 €"

"Buchungsdatum";"Wertstellung";"Status";"Zahlungspflichtige*r";"Zahlungsempfänger*in";"Verwendungszweck";"Umsatztyp";"IBAN";"Betrag (€)";"Gläubiger-ID";"Mandatsreferenz";"Kundenreferenz"
"19.12.26";"";"Vorgemerkt";"Test Person";"Online Shop";"Bestellung 1";"Ausgang";"DE10100000000000000094";"-19,99";"";"";""
"18.12.26";"18.12.26";"Gebucht";"Test Person";"Supermarkt";"Einkauf";"Ausgang";"DE10100000000000000095";"-27,35";"";"";""
"17.12.26";"17.12.26";"Gebucht";"Arbeitgeber";"Test Person";"Lohn";"Eingang";"DE10100000000000000096";"2.000,00";"";"";""
`,
  // ING (DE): many lines above the header (IBAN among them), Saldo after each line.
  // DKB (before 2023): own IBAN above the header next to the account name, trailing ";", Windows-1252.
  dkbold: `"Kontonummer:";"DE10100000000000000007 / Girokonto";

"Von:";"01.12.2026";
"Bis:";"19.12.2026";
"Kontostand vom 19.12.2026:";"1.000,00 EUR";

"Buchungstag";"Wertstellung";"Buchungstext";"Auftraggeber / Begünstigter";"Verwendungszweck";"Kontonummer";"BLZ";"Betrag (EUR)";"Gläubiger-ID";"Mandatsreferenz";"Kundenreferenz";
"18.12.2026";"18.12.2026";"Lastschrift";"Supermarkt";"Einkauf";"DE10100000000000000095";"";"-27,35";"";"";"";
"17.12.2026";"17.12.2026";"Gutschrift";"Arbeitgeber";"Lohn";"DE10100000000000000096";"";"2.000,00";"";"";"";
`,
  ingde: `Umsatzanzeige;Datei erstellt am: 19.12.2026 08:00

IBAN;DE10 1000 0000 0000 0000 03
Kontoname;Girokonto
Bank;ING
Kunde;Test Person
Zeitraum;01.12.2026 - 19.12.2026
Saldo;1.180,40;EUR

Sortierung;Datum absteigend

In der CSV-Datei finden Sie alle bereits gebuchten Umsätze. Die vorgemerkten Umsätze werden nicht aufgenommen.

Buchung;Valuta;Auftraggeber/Empfänger;Buchungstext;Verwendungszweck;Saldo;Währung;Betrag;Währung
18.12.2026;18.12.2026;REWE;Lastschrift;Einkauf;1.180,40;EUR;-19,60;EUR
17.12.2026;17.12.2026;Arbeitgeber;Gehalt/Rente;Lohn;1.200,00;EUR;1.000,00;EUR
`,
  // N26: comma separated, one part per space (Account Name), Partner Iban is the other party.
  n26: `"Booking Date","Value Date","Partner Name","Partner Iban",Type,"Payment Reference","Account Name","Amount (EUR)","Original Amount","Original Currency","Exchange Rate"
2026-12-18,2026-12-18,"Cafe Test",,Presentment,,"Main Account",-4.5,,,
2026-12-17,2026-12-17,"Test Person","DE10100000000000000097",Credit Transfer,"Rent share","Main Account",300.0,,,
2026-12-17,2026-12-17,,,Space Transfer,,"Savings",50.0,,,
`,
  // Commerzbank (DE): own IBAN in "IBAN Auftraggeberkonto".
  // N26 (2019-21, English): Payee is the other party, "Account number" theirs too.
  n26old: `"Date","Payee","Account number","Transaction type","Payment reference","Category","Amount (EUR)","Amount (Foreign Currency)","Type Foreign Currency","Exchange Rate"
"2026-12-18","Cafe Test","","MasterCard Payment","Coffee","Food & Groceries","-4.5","","",""
"2026-12-17","Test Person","DE10100000000000000097","Income","Rent share","Income","300.0","","",""
`,
  // N26 (German): Empfänger is the other party.
  n26de: `Datum,Empfänger,Kontonummer,Transaktionstyp,Verwendungszweck,Kategorie,Betrag (EUR),Betrag (Fremdwährung),Fremdwährung,Wechselkurs
2026-12-18,Cafe Test,,MasterCard Zahlung,Kaffee,Essen,-4.5,,,
2026-12-17,Test Person,DE10100000000000000097,Gutschrift,Miete,Einnahmen,300.0,,,
`,
  commerzbank: `Buchungstag;Wertstellung;Umsatzart;Buchungstext;Betrag;Währung;Auftraggeberkonto;Bankleitzahl Auftraggeberkonto;IBAN Auftraggeberkonto;Kategorie
18.12.2026;18.12.2026;Lastschrift;Versicherung Dezember;-32,10;EUR;123456700;20040000;DE10100000000000000004;Versicherungen
17.12.2026;17.12.2026;Gutschrift;Erstattung;12,00;EUR;123456700;20040000;DE10100000000000000004;Sonstiges
`,
  // Deutsche Bank / Postbank (DE): Betrag plus Soll/Haben (an empty Betrag falls back to them), balance lines above and below.
  deutschebank: `Umsätze Girokonto;Zeitraum: 01.12.2026 - 19.12.2026
Letzter Kontostand;;;;1.000,00;EUR
Buchungstag;Wert;Umsatzart;Begünstigter / Auftraggeber;Verwendungszweck;IBAN / Kontonummer;BIC;Kundenreferenz;Mandatsreferenz;Gläubiger ID;Fremde Gebühren;Betrag;Abweichender Empfänger;Anzahl der Aufträge;Anzahl der Schecks;Soll;Haben;Währung
18.12.2026;18.12.2026;Kartenzahlung;TANKSTELLE;Tanken;;;;;;;-60,00;;;;-60,00;;EUR
17.12.2026;17.12.2026;Gutschrift;TEST PERSON;Rueckzahlung;DE10100000000000000098;;;;;;;;;;;25,00;EUR
Kontostand;19.12.2026;;;1.000,00;EUR
`,
  // Volksbank / Raiffeisenbank (DE, Atruvia): own IBAN and "Saldo nach Buchung" on every line, "-19,2" style amounts.
  volksbank: `Bezeichnung Auftragskonto;IBAN Auftragskonto;BIC Auftragskonto;Bankname Auftragskonto;Buchungstag;Valutadatum;Name Zahlungsbeteiligter;IBAN Zahlungsbeteiligter;BIC (SWIFT-Code) Zahlungsbeteiligter;Buchungstext;Verwendungszweck;Betrag;Waehrung;Saldo nach Buchung;Bemerkung;Gekennzeichneter Umsatz;Glaeubiger ID;Mandatsreferenz
Girokonto;DE10100000000000000006;GENODEF1XXX;Volksbank Test;18.12.2026;18.12.2026;Apotheke;DE10100000000000000099;;Kartenzahlung;Medikamente;-19,2;EUR;780,8;;;;
Girokonto;DE10100000000000000006;GENODEF1XXX;Volksbank Test;17.12.2026;17.12.2026;Test Person;;;Gutschrift;Taschengeld;100;EUR;800;;;;
`,
  // Erste Bank / Sparkasse (AT, George): no own account in the file.
  erste: `Buchungsdatum;Partnername;Partner IBAN;BIC/SWIFT;Partner Kontonummer;Bankleitzahl;Betrag;Währung;Buchungs-Details;Zahlungsreferenz
18.12.2026;BILLA;;;;;-23,45;EUR;Bezahlung Karte;
17.12.2026;Test Person;AT101000000000000001;;;;150,00;EUR;Gutschrift;Geschenk
`,
  // Société Générale (FR): a summary line and a blank line above the header.
  socgen: `="0123400012345678";01/12/2026;19/12/2026;2;19/12/2026;1234,37 EUR

Date de l'opération;Libellé;Détail de l'écriture;Montant de l'opération;Devise
18/12/2026;CARTE X1234 MONOPRIX;CARTE X1234 18/12 MONOPRIX PARIS;-15,30;EUR
16/12/2026;VIR RECU TEST;VIREMENT RECU DE TEST PERSON;200,00;EUR
`,
  // La Banque Postale (FR): account lines above, "Montant(EUROS)".
  banquepostale: `Numéro Compte   ;0123456A012
Type ;CCP
Compte tenu en ;euros
Date ;19/12/2026
Solde (EUROS) ;78,01

Date;Libellé;Montant(EUROS)
18/12/2026;"ACHAT CB BOULANGERIE 17.12.26";-4,20
15/12/2026;"VIREMENT DE TEST PERSON";50,00
`,
  // BoursoBank (FR): ISO dates, "1 718,70" amounts, own account in accountNum (accountbalance left out: not a per-line balance).
  boursorama: `dateOp;dateVal;label;category;categoryParent;supplierFound;amount;comment;accountNum;accountLabel;accountbalance
2026-12-18;2026-12-18;"CARTE 17/12/26 SUPERMARCHE";"Alimentation";"Vie quotidienne";"supermarche";-32,15;;00012345678;"BoursoBank";1686.55
2026-12-15;2026-12-15;"VIR SALAIRE";"Salaires";"Revenus";"";1 718,70;;00012345678;"BoursoBank";1718.70
`,
  // Crédit Mutuel (FR): separate Débit/Crédit, Solde.
  creditmutuel: `Date;Date de valeur;Débit;Crédit;Libellé;Solde
18/12/2026;18/12/2026;-12,50;;PAIEMENT CB PHARMACIE;487,50
17/12/2026;17/12/2026;;500,00;VIR SALAIRE;500,00
`,
  // BNP Paribas (FR): comma separated, dd-mm-yyyy, a balance line above the header.
  bnpfr: `Compte de chèques ****1234,Solde au 19/12/2026,1500.25,,
,,,,
Date operation,Categorie operation,Libelle operation,Montant operation,Pointage operation
18-12-2026,Alimentation,FACTURE CARTE DU 17122026 CARREFOUR,-45.80,0
16-12-2026,Revenus,VIREMENT RECU,250.00,0
`,
  // imagin (ES, CaixaBank): amounts with "EUR" glued on, Saldo.
  imagin: `Concepto;Fecha;Importe;Saldo
COMPRA TARJETA MERCADONA;18/12/2026;-9,99EUR;490,01EUR
TRANSFERENCIA RECIBIDA;17/12/2026;500,00EUR;500,00EUR
`,
  // Barclays (UK): sort code + account number in Account.
  barclays: `Number,Date,Account,Amount,Subcategory,Memo
,18/12/2026,20-00-00 12345678,-12.99,Debit,STREAMING SERVICE
,17/12/2026,20-00-00 12345678,1500.00,Credit,SALARY
`,
  // Lloyds (UK): Debit Amount / Credit Amount, Balance, trailing comma.
  lloyds: `Transaction Date,Transaction Type,Sort Code,Account Number,Transaction Description,Debit Amount,Credit Amount,Balance,
18/12/2026,DEB,'30-00-00,12345678,COFFEE SHOP,3.40,,996.60,
17/12/2026,FPI,'30-00-00,12345678,TEST PERSON,,1000.00,1000.00,
`,
  // NatWest / RBS (UK): blank lines around the header, "18 Dec 2026" dates, Value + Balance.
  natwest: `
Date,Type,Description,Value,Balance,Account Name,Account Number

18 Dec 2026,POS,"CARD 1234 18DEC26 , BOOKSHOP",-8.99,991.01,"TEST CURRENT","600000-12345678"
17 Dec 2026,BAC,"TEST PERSON , GIFT",1000.00,1000.00,"TEST CURRENT","600000-12345678"
`,
  // Monzo (UK): oldest first, Transaction ID, Balance.
  monzo: `Transaction ID,Date,Time,Type,Name,Emoji,Category,Amount,Currency,Local amount,Local currency,Notes and #tags,Address,Receipt,Description,Category split,Money Out,Money In,Balance,Balance currency
tx_0001,17/12/2026,09:00:00,Faster payment,Test Person,,Income,100.00,GBP,100.00,GBP,,,,GIFT,,,100.00,100.00,GBP
tx_0002,18/12/2026,12:30:00,Card payment,Bakery,,Eating out,-4.25,GBP,-4.25,GBP,,1 High St,,BAKERY LONDON,,-4.25,,95.75,GBP
`,
  // Starling (UK): Amount (GBP), Balance (GBP); Reference is the payment text.
  starling: `Date,Counter Party,Reference,Type,Amount (GBP),Balance (GBP),Spending Category,Notes
17/12/2026,Test Person,Rent share,FASTER PAYMENT,250.00,250.00,INCOME,
18/12/2026,Coffee Place,Coffee,CONTACTLESS,-3.10,246.90,EATING_OUT,
`,
  // Nationwide (UK): account lines above, "18 Dec 2026", Paid out / Paid in with £.
  nationwide: `"Account Name:","FlexAccount ****12345"
"Account Balance:","£1,234.56"
"Available Balance: ","£1,234.56"

"Date","Transaction type","Description","Paid out","Paid in","Balance"
"18 Dec 2026","Contactless Payment","CORNER SHOP","£5.44","","£994.56"
"17 Dec 2026","Bank credit TEST PERSON","TEST PERSON","","£1,000.00","£1,000.00"
`,
  // AIB (IE): spaces after the commas in the header, Debit/Credit Amount, Posted Account.
  // Nationwide (UK) card export: no balance, the shop in Transactions.
  nationwidecard: `"Date","Transactions","Location","Paid out","Paid in"
"18 Dec 2026","CORNER SHOP","LONDON","£5.44",""
"17 Dec 2026","REFUND","ONLINE","","£10.00"
`,
  aib: `Posted Account, Posted Transactions Date, Description1, Description2, Description3, Debit Amount, Credit Amount,Balance,Posted Currency,Transaction Type,Local Currency Amount,Local Currency
"123456-12345678",18/12/2026,"VDP-TESCO",,,23.10,,476.90,EUR,Debit,23.10,EUR
"123456-12345678",17/12/2026,"TEST PERSON","GIFT",,,500.00,500.00,EUR,Credit,500.00,EUR
`,
  // Bank of Ireland: Balance only on the last line of a day.
  boi: `Date,Details,Debit,Credit,Balance
17/12/2026,SALARY,,2000.00,
17/12/2026,RENT,800.00,,1200.00
18/12/2026,POS CAFE,4.50,,1195.50
`,
  // Wise: one file per currency, dd-mm-yyyy, Running Balance.
  wise: `"TransferWise ID",Date,"Date Time",Amount,Currency,Description,"Payment Reference","Running Balance","Exchange From","Exchange To","Exchange Rate","Payer Name","Payee Name","Payee Account Number",Merchant,"Card Last Four Digits","Card Holder Full Name",Attachment,Note,"Total fees","Exchange To Amount","Transaction Type","Transaction Details Type"
CARD-1001,18-12-2026,"18-12-2026 10:00:00.000",-7.50,EUR,"Card transaction of 7.50 EUR issued by Museum",,92.50,,,,,,,Museum,1234,"TEST PERSON",,,0.00,,DEBIT,CARD
TRANSFER-1000,17-12-2026,"17-12-2026 09:00:00.000",100.00,EUR,"Received money from TEST PERSON",,100.00,,,,"TEST PERSON",,,,,,,,0.00,,CREDIT,DEPOSIT
`,
};
if (typeof module !== 'undefined') module.exports = FIX;
