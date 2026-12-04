# Likovi za SpeekEnglish – prompt za ChatGPT

## Opisi likova

| Lik | Uloga | Kakav je | Izgled |
|---|---|---|---|
| **Laura Bennett** | menadžerka tima | topla, organizovana, ohrabruje | ~35 god., svetla put, talasasta kestenjasta kosa do ramena, plavo-sive oči, svetloplava bluza i bež sako |
| **James Miller** | kolega, koordinator projekta | opušten, prijatan, malo duhovit | ~32 god., kratka smeđa kosa, kratka uredna brada, okrugle naočare, smeđe oči, svetloplava košulja |
| **Sofia Martinez** | klijentkinja, šefica operacija | ljubazna ali direktna, drži do rokova | ~40 god., maslinasta put, tamna kosa u urednoj punđi, tamnosmeđe oči, bluza boje maline, male minđuše |
| **Michael Brown** | HR menadžer | smiren, profesionalan, strpljiv | ~45 god., tamna put, kratka crna kosa sa malo sedih na slepoočnicama, pravougaone naočare, ljubičasta košulja i teget sako |

## Prompt (kopiraj ceo u ChatGPT)

```text
I'm building a language-learning app called SpeekEnglish. I need 4 talking cartoon characters. The app will animate them by swapping the mouth and eyes, so every character needs 6 versions of THE SAME image where ONLY the mouth or eyes change.

STYLE (same for all characters)
- Stylized 3D cartoon, Pixar-like: big friendly expressive eyes, soft rounded features, smooth skin, soft studio lighting, warm and friendly, professional office clothes.
- All 4 characters must look like they come from the same movie.

FRAMING (identical in every image)
- Square 1024x1024 PNG with a TRANSPARENT background (no background, no shadow on the floor).
- Head and shoulders, centered, facing the camera straight on, looking directly at the viewer.
- Top of the head about 10% from the top edge; shoulders touch the bottom edge.
- Head size, position, lighting, clothes and hair must stay EXACTLY the same in all 6 versions of a character.

THE 4 CHARACTERS
1. emma – Laura Bennett, about 35, team manager, warm and organised. Light skin, wavy chestnut-brown shoulder-length hair, blue-grey eyes, light-blue blouse under a beige blazer.
2. james – James Miller, about 32, colleague, relaxed and a bit funny. Short brown hair, short neat beard, round glasses, brown eyes, light-blue shirt.
3. sofia – Sofia Martinez, about 40, client, polite but direct. Olive skin, dark hair in a neat bun, dark-brown eyes, raspberry-coloured blouse, small earrings.
4. michael – Michael Brown, about 45, HR manager, calm and patient. Dark skin, short black hair with a little grey at the temples, rectangular glasses, purple shirt and navy blazer.

THE 6 VERSIONS OF EACH CHARACTER (file names in brackets)
1. [NAME_base.png]   friendly neutral face, mouth CLOSED, eyes open. This is the main image.
2. [NAME_small.png]  same image, mouth slightly open (like saying "uh").
3. [NAME_wide.png]   same image, mouth wide open (like saying "ah").
4. [NAME_round.png]  same image, lips rounded and pushed forward (like saying "oo").
5. [NAME_teeth.png]  same image, lips apart showing the teeth (like saying "ee").
6. [NAME_blink.png]  same image, mouth closed, eyes fully closed (blink).

HOW TO WORK
- Do one character at a time. First make NAME_base.png. Then make versions 2–6 as EDITS of that exact image, changing ONLY the mouth or the eyes.
- After each character, show me the 6 images so I can check them, then continue with the next character.
- At the end, put all 24 PNG files into one ZIP called speekenglish-avatars.zip with one folder per character (emma/, james/, sofia/, michael/) and give me the download link.
- If you cannot put the images into a ZIP, tell me, and give me each image to download with its exact file name.
```

## Ako nešto pođe naopako

- **ChatGPT ne može da napravi ZIP sa slikama:** preuzmi ih jednu po jednu i nazovi ih tačno kao u promptu (`emma_base.png`, `emma_small.png`…).
- **Pozadina nije providna:** nije problem, napiši mi i ja ću je ukloniti.
- **Na nekoj izmeni se promeni kosa, odeća ili položaj glave:** traži ponovo, na primer „Same image as emma_base.png, change ONLY the mouth…“. Sitne razlike ne smetaju, jer sa tih slika uzimam samo usta i oči.
- **Ako dobiješ samo jedan lik:** pošalji mi i to. Probaću sa njim, pa nastavljamo.
