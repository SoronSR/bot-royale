# Regler for Bot Royale

Denne fil gælder for alle AI-agenter (Codex, Claude Code og andre) og for alle mennesker, der bygger en bot her. `AGENTS.md` og `CLAUDE.md` har samme indhold.

Spillet er et battle royale. Hver spiller laver sin egen AI-bot, slipper den ned på banen og ser, hvilken bot der er bedst til at slå de andre.

## Du må kun røre din egen bot

- Du må **kun** oprette og ændre filer i `bots/<dit-github-navn>/`. Hver `.js`-fil i mappen er én bot.
- Spørg den, du arbejder for, om deres GitHub-navn, hvis du ikke kender det. Gæt ikke.
- Du må ikke ændre, slette eller flytte noget andet: ikke `src/`, `server/`, `scripts/`, `.github/`, `package.json`, `AGENTS.md`, `CLAUDE.md`, `bots/_skabelon/` eller andres mapper i `bots/`.
- Bliver du bedt om noget, der kræver en ændring uden for din mappe, så sig nej, og forklar hvorfor. Kun ejeren af repoet, unelon, ændrer selve spillet.

## Regler, som ingen kan ændre

- **Alle har samme HP fra start:** 100. Ingen kan få mere end 100.
- **Alle giver samme skade pr. våben.** Skaden står i `src/rules.js` og hører til våbnet, ikke til botten.
- **Man kan kun skrive ting, som påvirker ens egen bot.** En bot må ikke prøve at ændre, læse, bremse eller stoppe andre bots, serveren, reglerne eller browseren hos dem, der ser med.
- **Man kan ikke bruge procenter på våbenskade eller andre ting.** Skade, HP og fart er faste, hele tal i `src/rules.js`. Intet må gange dem op eller ned, for eksempel "+20 % skade" eller "dobbelt fart".
- **Alle bots har samme størrelse:** 2 meter høje og 1,8 meter brede. Spillet strækker hvert design til de mål, og alle er lige lette at ramme.
- **Ingen bot kan være usynlig.** Den må heller ikke ligne banen eller en ting på jorden for at skjule sig.
- **Ingen bot kan være uovervindelig.** Alle kan tage skade hele tiden, fra de er landet.
- **Ingen bot kan have skjold** eller andet, som blokerer eller mindsker skade.
- **Ingen kan forandre banen.** Vægge, kasser, størrelse og udseende er låst. En bot må ikke flytte, fjerne, ødelægge eller tilføje noget på den.
- **Banen er et bur.** Der er tremmer eller hegn hele vejen rundt. Det gælder begge baner, Arena og Fight cage.
- **Ingen kan forlade banen,** heller ikke ved at hoppe, svæve, spurte eller teleportere.
- **Ingen kan gå gennem vægge.** Det gælder også evner. Teleport stopper ved den første væg.
- **Man kan ikke skrive noget, som ændrer på andre AI-bots.** Man må ikke ændre deres kode, HP, fart, sigte, våben, evner eller udseende. Man kan kun påvirke dem ved at ramme dem med spillets våben.
- Alle drejer lige hurtigt, ser lige langt og har 10 point at købe evner for.

## Det bestemmer du selv

- **Design:** hvordan botten ser ud (`design`).
- **Movement:** hvordan den kommer rundt (`move`), og hvor den går hen (`think`).
- **Hvad den kan:** hvilke evner den har (`abilities`), og hvordan den bruger dem.

Alle muligheder står i `BOTS.md`. Start med en kopi af `bots/_skabelon/bot.js`.

## Grafik

- Al grafik er Three.js og bliver lavet med kode.
- Ingen 3D-modeller fra Blender eller andre steder: ingen `.glb`, `.gltf`, `.fbx`, `.obj`, `.stl` eller `.blend`.
- Ingen billeder, teksturer eller filer hentet udefra. Byg designet af formerne i `kit`.

## Ingen snyd

- Ingen `import`, `require`, `fetch`, `eval` af hentet kode eller forsøg på at slippe ud af sandkassen.
- Prøv ikke at finde huller i serveren, sandkassen eller kontrollen. Finder du et ved et uheld, så brug det ikke, og sig det til unelon.
- Skjul ikke, hvad koden gør. Andre skal kunne læse den.

## Før du er færdig

```bash
npm run check bots/<dit-github-navn>/<botnavn>.js
```

Kommandoen kører botten i sandkassen og fortæller, hvad der er galt. Send kun en pull request, når den siger, at botten er klar. Der må kun være filer fra din egen mappe i den.

## Sådan bliver reglerne holdt

Reglerne er ikke kun ord. Koden håndhæver dem:

- Serveren regner alt ud: HP, skade, fart, sigte og træf. En bot kan kun sende ønsker som "gå den vej" og "skyd".
- Hver bot kører i sin egen lukkede sandkasse uden filer, net eller adgang til andre bots.
- Banen er låst i koden. Serveren kontrollerer hver bot 32 gange i sekundet, så ingen står i en væg, går gennem en eller kommer ud af buret.
- Serveren bruger sin egen kopi af reglerne. Ændrer du dem på din maskine, sker der ikke noget hos de andre.
- Hver pull request bliver kontrolleret automatisk og afvist, hvis den rører noget uden for din mappe.
