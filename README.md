# 🎙️ SpeekEnglish – vežbanje engleskog kroz sastanke

Svakodnevno vežbaj govorni engleski u **simuliranim video sastancima** sa AI avatarom.
Sve je **besplatno**: AI je Groq (besplatan nalog), glas avatara je ugrađen u pregledač, prijava i baza su na Supabase-u, a aplikacija je na Vercel-u: **https://speek-english.vercel.app** (radi i kao instalirana aplikacija na telefonu – PWA).

## Šta aplikacija ima

- **10 tema za sastanke** (A2–B1): prvi dan na poslu, weekly check-in, small talk, razgovor za posao, žalba klijenta, planiranje putovanja…
- **🎯 Trening sa ispravljanjem**: avatar te zaustavi na svaku grešku, objasni je na srpskom i traži da rečenicu ponoviš tačno (detalji ispod)
- **Freestyle**: upišeš bilo koju temu ili ostaviš prazno za slobodan razgovor, i izabereš sagovornika
- **Sastanak dana**: tema se menja svaki dan, a brojač 🔥 prati koliko dana zaredom vežbaš
- **3D realističan avatar** (TalkingHead + three.js) sa pokretima usana, treptanjem, pogledom i pokretima glave; **2D crtani avatar** kao brža alternativa (i automatska rezerva ako 3D ne može da se učita)
- **Dva glasa**: glas pregledača (bez limita) ili **Groq AI glas** (prirodniji, sa tačnim pokretima usana)
- **Govor u realnom vremenu**: pričaš u mikrofon (Groq Whisper), a avatar ti odgovara glasom
- **Hands-free režim**: mikrofon se sam uključi kad avatar završi i sam pošalje kad ućutiš
- **Ispravke tokom razgovora** u bočnom panelu, sa objašnjenjem na srpskom
- **💡 Pomoć**: kad ne znaš šta da kažeš, dobiješ 3 predloga sa prevodom
- **🇷🇸 Prevedi** svaku rečenicu avatara, **🔁 Ponovi** da je čuješ još jednom
- **Izveštaj posle sastanka**: ocena, procenjen nivo, greške, prirodnije fraze, novi vokabular i savet za sledeći put
- **Prijava** emailom (link bez lozinke) ili Google nalogom; istorija i podešavanja su isti na svim uređajima
- **Test nivoa** (A1–C1): adaptivni kviz od 15 pitanja + govorni deo koji AI ocenjuje po CEFR kriterijumima
- **Moj napredak**: ocene kroz vreme, procenjen nivo po sesiji, tipične greške, a aplikacija sama predloži promenu nivoa
- **PWA**: instalira se na telefon, mobilni raspored sastanka

## Kako radi Groq ključ

Svaki korisnik koristi **svoj besplatan Groq ključ**. Aplikacija ga traži uz uputstvo. Ključ se čuva **šifrovan u Supabase Vault-u** uz nalog (samo vlasnik može da ga pročita, preko funkcija u bazi) i šalje se samo našem `/api`, koji ga prosleđuje Groq-u.

## Baza i prijava (Supabase)

- Šema je u [supabase/migrations](supabase/migrations): `profiles`, `placement_tests`, `sessions`, `daily_usage`, sve sa Row Level Security; Groq ključ u Vault-u; `delete_my_account()` briše nalog i sve podatke.
- Javni URL i *publishable* ključ su u `src/app/core/supabase.ts` (bezbedni su u pregledaču zbog RLS-a).
- `/api/*` na Vercel-u prihvata samo prijavljene korisnike: proverava Supabase JWT (ES256) preko javnog JWKS-a, pa **nijedna tajna nije potrebna na serveru**.

## Pokretanje lokalno

1. Instaliraj zavisnosti:
   ```bash
   npm install
   ```
2. *(Opciono)* Za lokalni razvoj možeš staviti svoj ključ u `.env` (`cp .env.example .env`), pa ne moraš da ga unosiš u aplikaciji.

## Deploy (Vercel)

- Frontend je statički Angular build, a `/api/*` su Vercel Functions (`api/*.js`), koje koriste istu logiku kao lokalni server (`server/core.js`).
- Podešavanja su u `vercel.json`. Na Vercel-u **ne treba** postavljati nikakve env varijable (ni `GROQ_API_KEY`).

## Svakodnevno korišćenje

```bash
npm start
```

Ova komanda napravi Angular build i pokrene server. Zatim otvori **http://localhost:3000** u **Google Chrome-u** i dozvoli mikrofon.

| Komanda | Namena |
|---|---|
| `npm start` | build i pokretanje (za svakodnevnu upotrebu) |
| `npm run serve` | pokretanje bez ponovnog build-a (brže, ako nisi menjao kod) |
| `npm run dev` | razvoj: API server + `ng serve` sa automatskim osvežavanjem na http://localhost:4200 |
| `npm run mock` | probni režim bez AI-ja, sa unapred zadatim odgovorima |

> Preporučeni Node je LTS verzija (22 ili 24). Na Node 23 sve radi, ali Angular CLI ispisuje upozorenje.

## 🎯 Trening sa ispravljanjem

Na početnoj strani izaberi temu (ili upiši svoju) i trajanje (15–60 minuta ili bez ograničenja), pa klikni **Počni trening**.

1. Avatar postavi pitanje na engleskom.
2. Ako odgovoriš tačno, nastavlja razgovor.
3. Ako pogrešiš, zaustavi te i **na srpskom** objasni šta je problem, pa traži da celu rečenicu kažeš ponovo.
4. Ako pogrešiš i drugi put, kaže ti tačnu rečenicu da je ponoviš za njim.
5. Posle trećeg pokušaja pokaže ti tačnu rečenicu i ide dalje.

Gore desno vidiš koliko si rečenica rekao tačno iz prve (✓), koliko si ispravio (🔁) i koliko je preskočeno (⏭). Na kraju dobijaš izveštaj.

**Glas za srpski:** Chrome na Mac-u nema srpski glas, pa koristi hrvatsku „Lanu”, koja ne zvuči dobro. Najbolje besplatne srpske glasove (prirodne, neuronske, npr. Sophie i Nicholas) ima **Microsoft Edge**: otvori http://localhost:3000 u Edge-u i aplikacija će ih sama izabrati. Tada i engleski glasovi zvuče prirodnije (npr. Aria i Guy). U podešavanjima možeš ručno da izabereš glas za srpski ili da ga isključiš (*Bez glasa – samo tekst*). Engleske reči unutar objašnjenja uvek izgovara engleski glas.

## Groq AI glas (opciono)

1. Otvori https://console.groq.com/playground?model=canopylabs%2Forpheus-v1-english i jednom prihvati uslove modela.
2. U podešavanjima aplikacije izaberi **Glas avatara → Groq AI glas**.

AI glas ima besplatan dnevni limit. Kada se potroši, ili ako uslovi nisu prihvaćeni, aplikacija sama prelazi na glas pregledača.

## Kontrole na sastanku

| Taster / dugme | Šta radi |
|---|---|
| **Space** ili 🎤 | uključi mikrofon / pošalji šta si rekao |
| **Esc** | prekini avatara dok govori |
| **C** ili 💬 Titlovi | sakrij/prikaži titlove avatara |
| **T** ili 📝 Razgovor | sakrij/prikaži transkript (bočni panel); ispravke vidiš u izveštaju |
| Polje za kucanje | otkucaj odgovor umesto da ga izgovoriš |
| 💡 Pomoć | predlozi šta možeš da kažeš |
| ⏹ Završi | kraj sastanka i izveštaj |

## Saveti

- **Glas avatara**: Chrome koristi Google glasove, koji zvuče prirodnije. Na Mac-u možeš da dodaš kvalitetnije glasove u *System Settings → Accessibility → Spoken Content → System Voice → Manage Voices* (npr. „Samantha (Enhanced)”, „Ava (Premium)”).
- **Besplatni limit**: Groq ima dnevni limit. Kad se potroši, aplikacija automatski prelazi na manji model. Za jedan do dva sastanka dnevno limit je više nego dovoljan.
- U podešavanjima možeš da menjaš nivo (A2/B1/B2), trajanje, brzinu govora i pauzu pre automatskog slanja. Ako te prekida dok razmišljaš, povećaj pauzu.
- Koristi slušalice: tako mikrofon ne hvata glas avatara.

## Struktura

```
server/core.js                 – API logika (Groq: razgovor, govor → tekst, AI glas), deljena lokalno i na Vercel-u
api/*.js                       – Vercel Functions (tanki omotači oko server/core.js)
server.js                      – lokalni server: servira Angular build i /api
src/app/pages/home/            – početna: teme, freestyle, podešavanja, istorija
src/app/pages/meeting/         – sastanak: avatar, mikrofon, razgovor, ispravke, pomoć
src/app/pages/report/          – izveštaj posle sastanka
src/app/avatar/                – animirani 2D SVG avatar (komponenta + renderer)
src/app/core/ai.service.ts     – promptovi (sagovornik, ispravke, pomoć, prevod, izveštaj)
src/app/core/voice.service.ts  – glas avatara (Web Speech API)
src/app/core/recorder.service.ts – snimanje mikrofona i detekcija tišine
src/app/core/storage.service.ts  – podešavanja i istorija (localStorage)
src/app/data/topics.ts         – likovi i teme
```

Novu temu dodaješ tako što dopišeš objekat u `TOPICS` u `src/app/data/topics.ts`.

## 3D modeli i licence

3D modeli u `public/avatars/` potiču iz primera biblioteke [TalkingHead](https://github.com/met4citizen/TalkingHead) (MIT) i služe **samo za nekomercijalnu upotrebu**:

- `brunette.glb` (Sofia), napravljen na Ready Player Me, licenca [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)
- `avaturn.glb` (Emma), napravljen na [Avaturn](https://avaturn.me), za nekomercijalnu upotrebu
- `avatarsdk.glb` (James i Michael), napravljen na [AvatarSDK](https://avatarsdk.com), za nekomercijalnu upotrebu

Model zamenjuješ tako što ubaciš svoj `.glb` (sa ARKit i Oculus viseme blendshape-ovima) u `public/avatars/` i promeniš `model3d.url` za lika u `src/app/data/topics.ts`.
