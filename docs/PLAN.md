# SpeekEnglish – plan za pravu aplikaciju (login, PWA, mobilni, Vercel + Supabase)

Cilj: aplikacija dostupna na internetu, gde se ljudi registruju, prođu test nivoa, a zatim svakodnevno vežbaju (sastanci i trening). Radi na telefonu kao instalirana aplikacija (PWA). Sve na besplatnim planovima.

---

## 1. Arhitektura

```
 Telefon / računar (PWA, Angular)
   │  login (Supabase Auth)            ┌──────────────────────────┐
   ├────────────────────────────────▶  │ Supabase (besplatno)     │
   │  čitanje/upis podataka (RLS)       │  • Auth (email + Google)  │
   │                                    │  • Postgres baza          │
   │                                    │  • Storage (po potrebi)   │
   │  /api/* (sa JWT tokenom)           └──────────────────────────┘
   ▼
 Vercel (besplatno, Hobby)
   • statički Angular build (CDN)
   • Vercel Functions: /api/chat, /api/transcribe, /api/tts …
       – proveravaju Supabase JWT
       – broje potrošnju po korisniku (kvote)
       – zovu Groq sa ključem koji je SAMO na serveru
   ▼
 Groq API (LLM, Whisper, Orpheus)
```

- Sadašnji `server.js` prelazi u **Vercel Functions** (`api/*.ts`). Logika ostaje ista, uz dodatu proveru korisnika i kvota.
- Angular aplikacija ostaje; dodaju se login, onboarding, profil, sinhronizacija sa bazom, PWA i mobilni izgled.
- Groq ključ ostaje u Vercel environment varijablama i nikad ne stiže do pregledača.

---

## 2. ⚠️ Najvažnije ograničenje: Groq besplatni limiti

Groq limiti važe **za ceo nalog (organizaciju), a ne po korisniku**. Prema dokumentaciji (vrednosti iz tabele, potrebno ih je potvrditi na stranici limita u tvom nalogu):

| Model | Zahteva/dan | Tokena/dan |
|---|---|---|
| gpt-oss-120b (razgovor) | 1.000 | 200.000 |
| gpt-oss-20b | 1.000 | 200.000 |
| whisper-large-v3-turbo (govor → tekst) | 2.000 | 28.800 s zvuka/dan |
| orpheus (AI glas) | 100 | 3.600 |

Jedan 10-minutni sastanak troši otprilike **40–80 hiljada tokena** (odgovori, ispravke i izveštaj). **Sa jednim besplatnim ključem to je samo 3–5 sastanaka dnevno za SVE korisnike zajedno.**

**Preporuka: „donesi svoj ključ” (BYOK) + mala proba**
1. Svaki korisnik u onboarding-u napravi **svoj besplatan Groq ključ** (vodič korak po korak, oko 1 minut), pa svako ima svojih 200K tokena dnevno, što je dovoljno za 2–4 sesije dnevno.
2. Ključ se čuva **šifrovan** u bazi (AES-GCM, tajna je u Vercel env-u), a koriste ga samo serverske funkcije. Korisnik ga može obrisati.
3. Bez sopstvenog ključa korisnik dobija **probu na tvom ključu** (npr. 1 kratka sesija dnevno), uz brojač u bazi i ukupni dnevni limit za aplikaciju.
4. Pametnije trošenje: ispravke i prevode prebaciti na `gpt-oss-20b` (ima poseban dnevni limit), a istoriju razgovora skratiti.
5. AI glas (Orpheus, 100 zahteva/dan) ostaje opcija samo uz korisnikov ključ.

Alternativa bez BYOK je plaćeni Groq plan („Developer”, plaća se po potrošnji). Tehnički je jednostavnija, ali nije besplatna.

---

## 3. Login (Supabase Auth)

- **Prijava emailom** (magic link, bez lozinke) i **Google nalogom** (OAuth). Kasnije se može dodati Apple.
- Angular: `@supabase/supabase-js`, `AuthService` (signal sa korisnikom) i route guard-ovi (`/app/**` traži login, `/onboarding` se otvara ako profil nije završen).
- Vercel funkcije proveravaju `Authorization: Bearer <access_token>` preko Supabase JWT ključa (JWKS).
- Stranice: `/login`, `/auth/callback`, `/onboarding`, `/profil` (podešavanja, Groq ključ, brisanje naloga).

---

## 4. Baza (Supabase Postgres + RLS)

Svaka tabela ima **Row Level Security**: korisnik vidi i menja samo svoje redove (`user_id = auth.uid()`).

| Tabela | Sadržaj |
|---|---|
| `profiles` | id (= auth.users.id), ime, `level` (A1–C1), `level_confidence`, `level_source` (test/ručno/automatski), podešavanja (jsonb: glas, avatar, trajanja…), `onboarding_done`, datum kreiranja |
| `placement_tests` | rezultat testa nivoa: delovi (kviz, govor), procena po veštinama, konačni nivo, datum |
| `sessions` | sastanak ili trening: tip, tema, trajanje, transkript (jsonb), izveštaj (jsonb), statistika treninga, procenjen nivo |
| `mistakes` | pojedinačne greške (original, ispravka, kategorija: glagolsko vreme / član / predlog…, broj ponavljanja): za statistiku i ponavljanje „tvojih tipičnih grešaka” |
| `daily_usage` | user_id + dan: tokeni, sekunde zvuka, broj sesija (za kvote i probu) |
| `user_secrets` | šifrovani Groq ključ (pristup **samo** server, bez RLS pristupa iz pregledača) |

- Migracije se čuvaju u repou (`supabase/migrations/*.sql`).
- Pri prvom loginu postojeća lokalna istorija (localStorage) može da se prebaci u bazu.
- Snimci glasa se **ne čuvaju**: zvuk ide samo do Whisper-a, a čuva se tekst. To je važno zbog privatnosti (GDPR).

---

## 5. Kako znamo koji je nivo korisnika

Kombinacija **početnog testa** i **stalne procene**, prema CEFR nivoima (A1–C1).

### 5.1 Početni test (onboarding, oko 6–8 minuta)

1. **Samoprocena (30 s)**: „Kako bi opisao svoj engleski?” sa opisima nivoa na srpskom. Određuje početnu težinu testa.
2. **Adaptivni kviz (oko 12 pitanja, 3 min)**: gramatika i vokabular iz **fiksne banke pitanja** (oko 150 pitanja označenih nivoom A1–C1). Posle tačnog odgovora sledi teže pitanje, posle netačnog lakše. Boduje se **bez AI-ja**, pa je rezultat objektivan, ponovljiv i ne troši Groq.
3. **Govorni deo sa avatarom (3–4 min)**: 4 zadatka rastuće težine (predstavi se → opiši prošli vikend → planovi i poređenje → mišljenje i argumentacija). Za svaki odgovor:
   - **AI ocena po CEFR opisima** (raspon, tačnost, tečnost, povezanost i interakcija), 1–5 za svaku veštinu, uz JSON šemu i fiksne primere za kalibraciju;
   - **objektivne metrike iz govora**: reči u minuti (Whisper vraća trajanje), prosečna dužina rečenice, broj grešaka na 100 reči, raznovrsnost reči.
4. **Konačni nivo** = ponderisano: kviz 40% + govor 60% (govor je cilj aplikacije). Uz nivo se čuva i **pouzdanost**; ako se kviz i govor jako razlikuju, uzima se niži nivo i prikazuje „probni nivo”.
5. Korisnik vidi rezultat sa objašnjenjem na srpskom: šta već zna, šta mu fali i preporuku za prve teme. Nivo uvek može ručno da promeni.

### 5.2 Stalna procena (posle svake sesije)

- Svaki izveštaj već vraća procenjen nivo. Uz to se računaju i iste objektivne metrike.
- **Klizni prosek poslednjih 5 sesija** (novije imaju veću težinu). Ako je 3 sesije zaredom iznad ili ispod trenutnog nivoa, aplikacija predloži promenu („Spreman si za B2 – da podignemo težinu?”).
- U treningu se meri i **procenat tačnih rečenica iz prve**; iznad 85% kroz nekoliko sesija znači da je nivo prelak.
- Stranica **„Moj napredak”**: grafikon nivoa i metrika kroz vreme, najčešće kategorije grešaka i niz dana zaredom.

---

## 6. PWA i mobilni

- `ng add @angular/pwa`: `manifest.webmanifest` (ime, ikonice, boje, `display: standalone`) i Angular service worker (keširanje aplikacije, offline početni ekran).
- **Instalacija**: dugme „Instaliraj aplikaciju” na Android-u/desktopu (`beforeinstallprompt`) i uputstvo za iOS („Share → Add to Home Screen”).
- **Mikrofon** traži HTTPS, a Vercel ga ima automatski. Sve što aplikacija trenutno koristi (MediaRecorder, Web Speech, WebGL) radi u modernim mobilnim pregledačima, ali iOS ima specifičnosti (audio mora da krene posle dodira, drugačiji format snimka). Testirati na pravom iPhone-u i Android-u.
- **Mobilni raspored sastanka**: avatar preko celog ekrana, veliko dugme za mikrofon na dnu (palac), transkript i ispravke kao **bottom sheet** koji se izvlači, titlovi iznad dugmeta, hands-free podrazumevano.
- **3D na telefonu**: modeli su 5–14 MB. Kompresovati ih (`gltf-transform` + meshopt/draco: 70–80% manji), keširati u service worker-u, a na slabim uređajima ili mobilnim podacima podrazumevano koristiti 2D avatar (`navigator.connection`, `deviceMemory`).
- **Srpski glas na telefonu**: Android (Google TTS) najverovatnije ima srpski glas; iOS ima hrvatski. To proveriti na uređajima, a opcija „samo tekst” ostaje.

---

## 7. Vercel deploy (besplatno, Hobby)

- Repo `github.com/zirafica98/SpeekEnglish` se poveže sa Vercel-om, pa svaki push na `main` znači novi deploy, a svaki PR dobija preview URL.
- `vercel.json`: build komanda `ng build`, output `dist/speek-english/browser`, SPA rewrite na `index.html` i `api/` funkcije (Node runtime).
- Environment varijable na Vercel-u: `GROQ_API_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` (javni), `SUPABASE_SERVICE_ROLE_KEY` (samo server), `ENCRYPTION_KEY` (za korisničke Groq ključeve).
- Ograničenja Hobby plana koja treba imati na umu: telo zahteva najviše oko 4,5 MB (snimak od 30 s je oko 0,5 MB, što je u redu), ograničeno trajanje funkcija i **Hobby je namenjen nekomercijalnoj upotrebi**. Ako app ikad bude komercijalan, potreban je Pro plan.
- Supabase besplatni projekat se **pauzira posle 7 dana bez aktivnosti**. Uz svakodnevne korisnike to nije problem, a za mirne periode može pomoći mali dnevni „ping” (Vercel Cron).

---

## 8. Faze rada

| Faza | Šta se radi | Gotovo kada |
|---|---|---|
| **0. Repo i prvi deploy** | git init, `.gitignore` (bez `.env`), push na GitHub, Vercel projekat, `server.js` → `api/` funkcije | Postojeća aplikacija radi na `*.vercel.app` (još bez logina) |
| **1. Supabase + login** | Supabase projekat, Auth (email + Google), Angular `AuthService`, guard-ovi, `/login` | Može da se uloguje i izloguje, a `/api/*` odbija zahteve bez tokena |
| **2. Baza i sinhronizacija** | Migracije i RLS, profil i podešavanja u bazi, sesije i izveštaji u bazi, uvoz lokalne istorije | Istorija i podešavanja su isti na telefonu i računaru |
| **3. Groq ključevi i kvote** | Unos i šifrovanje korisnikovog ključa, `daily_usage`, proba na tvom ključu, jasne poruke o limitu | 10 korisnika istovremeno ne „pojede” tvoj ključ |
| **4. Test nivoa** | Banka pitanja, adaptivni kviz, govorni deo, AI ocenjivanje, ekran rezultata | Novi korisnik dobije nivo i pouzdanost za 6–8 minuta |
| **5. PWA + mobilni** | Manifest, service worker, ikonice, mobilni raspored, kompresija modela | Instalira se na telefon, a sastanak se udobno vodi jednom rukom |
| **6. Napredak** | Stalna procena nivoa, „Moj napredak”, tipične greške | Aplikacija sama predloži promenu nivoa |
| **7. Lansiranje** | Politika privatnosti i uslovi, brisanje naloga, test na iOS/Android, error logovi | Spremno za prve korisnike |

Faze 0–3 su osnova (oko 2–3 radne sesije). Faze 4–6 mogu i paralelno.

---

## 9. Ko šta radi

**Ti (jednom, potrebni su tvoji nalozi, lozinke i potvrde):**
- prijava ili registracija na **supabase.com** i **vercel.com** (preporuka: „Continue with GitHub”);
- odobrenje Vercel-u pristupa GitHub repou;
- za Google login: Google Cloud OAuth klijent (vodiću te kroz to);
- prihvatanje uslova servisa.

**Ja (u Chrome-u, kad se ti uloguješ):**
- kreiram Supabase projekat, pokrenem SQL migracije i podesim Auth (redirect URL-ove, email);
- kreiram Vercel projekat iz GitHub repoa i unesem env varijable;
- sav kod, migracije, deploy i testiranje.

---

## 10. Rizici i otvorena pitanja

- **Licence 3D modela**: modeli su „samo za nekomercijalnu upotrebu”. Za besplatnu javnu aplikaciju uglavnom je u redu (uz navođenje autora), ali za komercijalnu nije. Bolja dugoročna opcija su modeli sa slobodnom licencom (CC0, npr. MPFB) ili sopstveni.
- **Javni repo**: repo je trenutno javan. `.env` se nikad ne commit-uje, a ključevi idu samo u Vercel i Supabase.
- **Troškovi AI-ja** su glavni rizik za rast; BYOK ga rešava za početak.
- **Privatnost**: glas se šalje Groq-u na transkripciju. To treba navesti u politici privatnosti, a snimke ne čuvati.

### Odluke (potvrđeno)
1. **Groq ključ**: svaki korisnik koristi **svoj** besplatan ključ (BYOK), bez probe na zajedničkom ključu. Do faze 3 ključ se čuva samo u korisnikovom pregledaču i šalje se uz zahtev; u fazi 3 prelazi šifrovan u bazu.
2. **Login**: email (magic link) + Google.
3. **Ime**: SpeekEnglish, na `*.vercel.app`; domen naknadno.
4. **Repo**: ostaje javan.
