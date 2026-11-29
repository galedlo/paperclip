# Intelligence Tycoon

**Standaardversie (simpel):** `lite/` (engine.js, ui.js, style.css) → `node lite/build.js` → `dist/intelligence-tycoon.html`. Vier tabbladen, trainen met één knop, opdrachten, licenties, eigen AI-app, 13 onderzoeken. Test: `node test/lite-ui.js`.

**Uitgebreide versie:** de oorspronkelijke diepe simulatie hieronder, gebouwd met `node build.js` naar `dist/intelligence-tycoon-advanced*.html`.

Een technologie- en bedrijfssimulator die volledig in de browser draait (React + htm via CDN, geen build-stap of backend). Je begint in januari 2012 met €5.000, één pc en een thuiskantoor, en bouwt een bedrijf dat AI-modellen traint, platforms en API's verkoopt, chips ontwerpt, datacenters en fabrieken bouwt en concurreert met twaalf fictieve bedrijven.

## Spelen

- **Artifact (iPhone):** de gepubliceerde Claude-artifact-pagina.
- **Zelfstandig:** open `dist/intelligence-tycoon-standalone.html` in een browser. Er is wel internet nodig voor React, htm en de lettertypen.
- **Bouwen:** `node build.js` maakt beide bestanden in `dist/`.

## Structuur

| Map | Inhoud |
|---|---|
| `src/engine/00_core.js` | Namespace, deterministische RNG (mulberry32), datums, formattering, grootboek |
| `src/engine/01_data.js` | Data-driven content: GPU's, onderdelen, gebouwen, locaties, architecturen, benchmarks, doelgroepen, functies, rollen, onderzoeksboom (104 nodes), concurrenten, nodes, moeilijkheden |
| `src/engine/02_hardware.js` | Catalogus en toekomstige hardware, prijsindices, systeembouwer met compatibiliteitscontroles, schaling, slijtage, storingen, energie, afschrijving |
| `src/engine/03_models.js` | Modelontwerp, trainingsschatting (Chinchilla-schaalwetten, geheugen, MFU, parallelisme), trainingsjobs, divergentie, checkpoints, post-training, benchmarks, arena, chatsimulatie |
| `src/engine/04_data.js` | Datamarkt, verzamelen, opschonen, dedupliceren, filteren, annoteren, synthetische data, samenvoegen, verkopen, opslag, juridisch risico |
| `src/engine/05_platform.js` | Abonnementen, modeltoewijzing (7 modi), router, intelligentieniveaus, gebruikersgedrag (logit-keuze, lognormaal verbruik), capaciteit, API, A/B-tests, releases |
| `src/engine/06_business.js` | Oprichter, personeel, projecten en onderzoek, opdrachten, leningen, belasting, investeerders, raad van bestuur, beurs, overnames, noodplan, beveiliging |
| `src/engine/07_industry.js` | Chipontwerp (oppervlak, vermogen, yield, binning), productiefasen, foundry's, eigen fabs, voorraad, GPU-verkoop, gebouwen, datacenters, energie, cloud |
| `src/engine/08_world.js` | Concurrenten (zelfde schaalwetten en economie), macro-economie, gebeurtenissen met keuzes, automatisering, prognoses, futures, leveranciers |
| `src/engine/09_sim.js` | Nieuw spel, dag- en maandtick, fasen, opslaan, laden, export, import, migratie, validatie |
| `src/ui/*.js` | Mobiele interface (overzicht, AI, product, infra, bedrijf, menu, tutorial, spellus) |
| `test/*.js` | Headless systeem-, balans-, lange-termijn- en browsertests |

Het ontwerp gebruikt geaggregeerde simulatie: er zijn geen objecten per klant, en personeel en chips worden als groepen en aantallen bijgehouden.

## Tests

```
node test/systems.js      # alle verplichte scenario's (39 checks)
node test/strategy.js 6   # eerlijke gescripte spelers op verschillende moeilijkheden
node test/longrun.js      # 10/50/100/500 jaar passief + 10/50/100 jaar actief, met invarianten
node test/calib.js 2030   # kalibratie van de frontier-tijdlijn van concurrenten
node test/ui-all.js       # elke navigatieknop en subtab op 4 schermformaten
node test/ui-play.js      # speelsessie via de echte UI (telefoonformaat)
```

De browsertests gebruiken Playwright. CDN-bibliotheken komen dan uit `node_modules` (`npm i --no-save react@18.3.1 react-dom@18.3.1 htm@3.1.1`).

Zie `DEVLOG.md` voor het ontwikkellog, de testresultaten en de bekende beperkingen.
