# Sådan laver du en bot

1. Kopiér `bots/_skabelon/bot.js` til `bots/<dit-github-navn>/<botnavn>.js`.
2. Find selv på din bot. En AI må skrive den kode, du har beskrevet, men den må ikke finde på noget eller foreslå noget. De gamle bots er forbudt.
3. Kør scanningen, som siger, om den følger reglerne:

```bash
npm run scan bots/<dit-github-navn>
```

Botten er én fil uden `import`. Den må fylde 64 KB.

## Felter

| Felt | Hvad det er |
| --- | --- |
| `name` | Navnet, op til 18 tegn |
| `about` | Én linje om botten |
| `color` | Farve som `#ffc61a` |
| `move` | Bevægelse, se herunder |
| `abilities` | Liste med evner for højst 10 point |
| `design(kit)` | Bygger kroppen |
| `drop(map)` | Giver `{ x, z }`. Den lander på den ledige plads, der er tættest på. Pladserne ligger i udkanten med præcis lige langt imellem |
| `start(me, map)` | Kaldes én gang, når en runde starter |
| `think(me, world)` | Kaldes 16 gange i sekundet og giver det tilbage, botten vil gøre |

Der er to baner, og værten vælger før kampen. Begge er bure. Ingen kan komme ud, og ingen kan gå gennem vægge. Midten er `x: 0, z: 0`.

| Bane | Form | Fra midten til kanten |
| --- | --- | --- |
| Arena | Rund (`map.sides` er 0) | 42 meter |
| Fight cage | Ottekantet og lukket med låg (`map.sides` er 8) | 48 meter, og 52 meter ud til hjørnerne |

Brug `map.size` i stedet for et fast tal, så passer din bot til begge.

En kamp kan have flere runder. Hver runde starter forfra med 100 HP, og `start` bliver kaldt igen. Botten husker ikke noget fra runden før. Vinkler er i radianer, hvor 0 peger mod +x og `Math.PI / 2` mod +z.

## Bevægelse

| `move` | Fart | Godt og skidt |
| --- | --- | --- |
| `walker` | 6, til siden 4 | Stopper og vender hurtigt |
| `wheels` | 8, til siden 5 | Hurtigst, men skrider ud |
| `hover` | 6, til siden 5 | Svæver over kasser, men skrider og kan ikke hoppe |
| `hopper` | 5, til siden 4, i luften 8 | Hopper højt |
| `spider` | 5 i alle retninger | Stopper og vender hurtigst |

## Evner

| Evne | Point | Hvad den gør |
| --- | --- | --- |
| `smoke` | 2 | Røgsky på 5 meter, som ingen kan se igennem. Højst 4 meter fra dig |
| `magnet` | 2 | Trækker ting på jorden hen til dig fra 12 meter |
| `dash` | 3 | Skyder dig 7 meter frem |
| `radar` | 3 | Viser alle bots inden for 60 meter i et øjeblik, i `world.radar` |
| `decoy` | 3 | En falsk udgave af dig, som andre bots tror på. Starter hos dig |
| `repair` | 4 | 10 HP i sekundet i 3 sekunder, mens du står stille |
| `blink` | 5 | Flytter dig op til 9 meter. Stopper ved den første væg |

`smoke` og `decoy` virker først 5 sekunder efter landing. `me.ready` og `me.cooldown` tager højde for det.

## Våben

Alle starter med en pistol. Resten ligger på banen, og man kan bære to ud over pistolen.

| Våben | Skade | Skud i sekundet | Rækkevidde |
| --- | --- | --- | --- |
| `pistol` | 12 | 3,3 | 34 |
| `smg` | 8 | 10 | 30 |
| `shotgun` | 9 × 7 | 1,1 | 15 |
| `rifle` | 17 | 5 | 50 |
| `sniper` | 62 | 0,6 | 80 |
| `rocket` | 55 inden for 1 meter, 35 inden for 2 og 15 inden for 4 | 0,7 | 45 |

## Det kan `think` give tilbage

Alt er frivilligt. `{}` betyder: stå stille. Bliver botten inden for 5 meter i mere end 8 sekunder, mister den 5 HP i sekundet, til den flytter sig.

| Felt | Eksempel |
| --- | --- |
| `move` | `{ x: 1, z: 0 }`, en retning. Kortere end 1 er langsommere |
| `aim` | En vinkel eller et punkt `{ x, z }` |
| `fire` | `true` for at skyde |
| `weapon` | `'rifle'` for at skifte til et våben, du har |
| `reload`, `jump`, `take` | `true` for at lade, hoppe eller samle op inden for 1,8 meter |
| `heal` | `true` i 2,5 sekunder bruger førstehjælp og giver 40 HP |
| `use` | `'dash'` eller `{ id: 'dash', x, z }` for at bruge en evne mod et punkt |
| `say` | En taleboble på op til 28 tegn. De andre bots kan ikke læse den |

## Det ved botten

**`me`:** `x`, `z`, `y`, `vx`, `vz`, `angle`, `hp`, `weapon`, `ammo`, `weapons` (`id`, `ammo`, `reserve`), `medkits`, `canFire`, `reloading`, `healing`, `onGround`, `blocked`, `kills`, `still` (sekunder på samme sted), `ready` (`{ dash: true }`) og `cooldown` (sekunder).

**`world`:**

| Felt | Indhold |
| --- | --- |
| `time`, `alive` | Sekunder siden start og antal bots tilbage |
| `enemies` | Dem, du kan se, nærmeste først: `id`, `x`, `z`, `vx`, `vz`, `angle`, `hp`, `weapon`, `distance` |
| `loot` | Ting, du kan se: `id`, `what` (et våben, `medkit` eller `ammo`), `x`, `z`, `distance` |
| `shots` | Skud i luften nær dig: `x`, `z`, `vx`, `vz`, `rocket`, `distance` |
| `sounds` | Skud, du hører: `kind`, `weapon`, `angle` og `distance`. Vinkel og afstand er kun cirka |
| `hits` | Når du bliver ramt: `damage`, `weapon` og `angle` hen mod skytten |
| `radar` | Svar fra evnen `radar`: `id`, `x`, `z` |
| `zone` | Stormen: `x`, `z`, `r`, `next` (den næste ring), `closing`, `seconds`, `damage`, `inside` |

Du ser 45 meter frem i en vinkel på 2,4 radianer og 5 meter hele vejen rundt. Vægge og røg spærrer.

**`map`:** `size` (fra midten til kanten), `sides`, `walls` og `low` (kasser, man kan se og skyde over). Begge er lister af `{ x, z, w, d }` med midten i `x, z`.

## Hjælpere

| Hjælper | Giver |
| --- | --- |
| `goTo(p)` | Retning hen til et punkt, uden om vægge |
| `toward(p)`, `away(p)`, `around(p, 1)` | Retning lige mod, væk fra eller rundt om et punkt. Brug `-1` for den anden vej rundt |
| `lead(enemy)` | Punktet, du skal sigte på for at ramme en fjende i bevægelse |
| `canSee(p)` | Er der frit udsyn til punktet? |
| `distance(a, b)`, `angleTo(p)`, `turnTo(vinkel)` | Afstand, vinkel til et punkt og forskel fra din egen vinkel |
| `random(a, b)` | Et tilfældigt tal |
| `log(...)` | Skriver til dig. Kun du kan se det |
| `WEAPONS`, `ABILITIES`, `MOVES`, `RULES` | Spillets tal, for eksempel `WEAPONS.rifle.range` |

Gem ting på `this`, så husker botten dem til næste gang.

## Design

`y` er op, og `z` er fremad. Vinkler i `turn` er i grader. Alle bots bliver strakt til præcis 2 meter i højden og 1,8 meter på det bredeste sted, så byg den i de mål, hvis den ikke skal ændre form. Alle er lige lette at ramme. Du kan bruge 80 dele.

| Form | Mål |
| --- | --- |
| `kit.box` | `size: [bredde, højde, dybde]`, `round` |
| `kit.ball` | `r` |
| `kit.cylinder` | `r`, `top`, `h`, `sides` |
| `kit.cone` | `r`, `h`, `sides` |
| `kit.capsule` | `r`, `h` |
| `kit.ring` | `r`, `thick`, `arc` |
| `kit.crystal` | `r`, `faces` (4, 8, 12 eller 20) |
| `kit.lathe` | `points: [[r, y], …]`, drejet rundt om midten |
| `kit.plate` | `points: [[x, y], …]`, `thick`, `round` |
| `kit.tube` | `points: [[x, y, z], …]`, `r` |
| `kit.group` | Samler dele, så de kan bevæge sig sammen |

Alle former kan have `at: [x, y, z]`, `turn: [x, y, z]`, `stretch: [x, y, z]`, `color`, `metal` (0 til 1), `rough` (0 til 1), `glow` (0 til 3) og `clear` (0 til 0,3).

Hver form giver et nummer tilbage. Skriv `in: nummer` på en anden del for at sætte den fast på den.

Bevægelse: `spin: { axis: 'x', speed: 8 }`, `swing: { axis: 'x', deg: 30, speed: 2, phase: 0 }` og `bob: { by: 0.05, speed: 1 }`. Skriv `when: 'walk'`, hvis delen kun skal bevæge sig, når botten går.

`kit.gun(x, y, z)` bestemmer, hvor våbnet sidder.
