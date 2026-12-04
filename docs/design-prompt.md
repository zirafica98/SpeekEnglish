Napravi dizajn (UI mockupe) za mobilnu i web aplikaciju **SpeekEnglish**.

## Šta je aplikacija
SpeekEnglish pomaže ljudima iz Srbije da svaki dan vežbaju **govorni engleski**. Korisnik naglas razgovara sa AI sagovornikom (3D avatar, kao video poziv/sastanak). Aplikacija ga sluša, odgovara mu na engleskom i ispravlja greške **na srpskom**. Besplatna je i radi kao web aplikacija koja se instalira na telefon (PWA).

## Ko je koristi (najvažnije)
- Obični ljudi, **netehnička lica**, od 18 do 60+ godina: zaposleni, studenti, roditelji. Mnogi se stide da pričaju engleski.
- Nivo engleskog im je od početnog (A1) do naprednog (C1).
- Najviše koriste **telefon**, jednom rukom.
- Dizajn mora biti **jednostavan, topao i ohrabrujuć**: bez tehničkih reči, krupna slova, velika dugmad, jedna glavna akcija po ekranu, dovoljno kontrasta (WCAG AA).
- Ceo interfejs je **na srpskom (latinica)**. Na engleskom je samo sadržaj razgovora.

## Ekrani koje treba nacrtati (mobilni 390×844; uz to početna i sastanak i na desktopu 1440×900)
1. **Prijava**: logo i kratka poruka („Vežbaj engleski pričajući, 10 minuta dnevno“), dugme „Nastavi sa Google nalogom“, polje za email + „Pošalji mi link za prijavu“ (bez lozinke).
2. **Dobrodošlica / prvi koraci** (čarobnjak u 3 koraka sa indikatorom napretka):
   a) „Kako da te zovemo?“ (ime);
   b) **Povezivanje besplatnog AI ključa (Groq)**: ovo je najteži korak za netehničke ljude. Treba ga prikazati kao vrlo jednostavan vodič sa ilustracijama: „1. Otvori stranicu → 2. Prijavi se Google nalogom → 3. Klikni ‚Create API Key‘ → 4. Kopiraj i nalepi ovde“, uz jedno polje i dugme „Proveri i sačuvaj“, plus umirujuću napomenu da je besplatno i bezbedno;
   c) poziv na test nivoa.
3. **Test nivoa**:
   - kviz sa 4 ponuđena odgovora (15 pitanja, traka napretka);
   - govorni zadatak (pitanje na engleskom, prevod na srpskom, veliko dugme mikrofona, tekst „Čuo sam: …“);
   - ekran rezultata (veliki nivo „B1“, opis nivoa na srpskom, 3 mala pokazatelja: Kviz / Govor / Pouzdanost, „Šta već znaš“ / „Na čemu da radiš“, dugme „Kreni sa vežbanjem“).
4. **Početna**:
   - pozdrav sa imenom i nizom dana zaredom (🔥 3 dana);
   - **jedno veliko glavno dugme „Započni današnji razgovor“** (tema dana + sagovornik, npr. „Weekly team check-in sa Džejmsom“, ~10 min);
   - dve sekundarne kartice: „🎯 Trening sa ispravljanjem“ (avatar te zaustavi na grešci i objasni na srpskom) i „💬 Slobodan razgovor“ (pričaš o čemu želiš);
   - mala kartica napretka (poslednja ocena, nivo);
   - eventualno baner „Spreman si za B2?“ sa dugmićima „Pređi na B2“ / „Ostani na B1“.
5. **Teme**: mreža kartica tema (ikonica, naziv, nivo, sagovornik, oznaka „✓ rađeno“), npr. „First day at a new company“, „Job interview“, „Small talk“, „Customer call“…
6. **Sastanak / razgovor**, najvažniji ekran:
   - gore traka: naziv teme, tajmer, dugme za izlaz;
   - preko većine ekrana **3D avatar sagovornika** (ostavi prostor/placeholder);
   - titl preko donjeg dela avatara (šta avatar govori);
   - jasan status velikim slovima: „Slušam te…“, „Razmišljam…“, „Tvoj red – pričaj“;
   - dole **jedno ogromno dugme mikrofona** i samo dva mala: „💡 Pomoć“ (predlozi šta da kažeš) i „Završi“;
   - izvlačeći panel odozdo (bottom sheet) „Razgovor i ispravke“: poruke sagovornika, moje poruke i ispod mojih poruka ispravke (precrtano pogrešno → zeleno tačno + kratko objašnjenje na srpskom).
7. **Trening sa ispravljanjem**: kao sastanak, ali kad pogrešim pojavi se kartica trenera: „🇷🇸 Trener: Pričaš o prošlosti, pa umesto ‚go‘ treba ‚went‘.“ + „Ponovi: Yesterday I went to the office.“; gore brojač ✓ 5 · 🔁 2 · ⏭ 0.
8. **Izveštaj posle razgovora**: velika ocena 7/10, kratak rezime, „Šta ti ide dobro“, „Greške“ (pogrešno → tačno + objašnjenje), „Lepši način da kažeš“, „Nove reči“, „Savet za sledeći put“; dugmad „Ponovi temu“ i „Početna“.
9. **Moj napredak**: kartice (nivo, broj razgovora, minuti, dani zaredom), jednostavan grafikon ocena kroz vreme, „Tvoje tipične greške“ sa trakama (Glagolska vremena, Članovi, Predlozi…).
10. **Profil i podešavanja**, jednostavno i grupisano:
   - Moj nivo (+ „Ponovi test“), Moje ime;
   - Razgovor: dužina razgovora, brzina govora sagovornika (sporije–brže), titlovi uključeni, ispravke tokom razgovora;
   - Glas: test glasa;
   - AI ključ: povezan ✓ / ukloni;
   - sve ostalo pod „Napredno“ (sklopljeno);
   - Odjava, Obriši nalog (crveno, u dnu).

Navigacija na telefonu: **donji meni sa 4 stavke**: Početna · Teme · Napredak · Profil (sastanak je preko celog ekrana, bez menija).

## Šta želim kao rezultat
1. **Slike (mockupe) svih gore navedenih ekrana**, mobilna verzija, u **svetloj i tamnoj** varijanti za Početnu i Sastanak.
2. **Kratak dizajn sistem** u tekstu, da programer može tačno da ga prenese u kod:
   - paleta boja sa **HEX kodovima** za svetlu i tamnu temu (pozadina, površine kartica, tekst, sekundarni tekst, glavna boja, uspeh/zeleno, upozorenje, greška);
   - font (besplatan Google Font) i veličine (naslov, podnaslov, tekst, mala slova);
   - zaobljenja, razmaci, senke;
   - stil dugmadi (glavno, sekundarno, opasno) i kartica;
   - stil ikonica (emoji ili set ikonica — predloži).
3. Atmosfera: prijateljska, moderna, pomalo razigrana (kao Duolingo / Headspace), ali dovoljno ozbiljna za poslovni engleski. **Ne** previše šareno i **ne** „hakerski“ tamno.
