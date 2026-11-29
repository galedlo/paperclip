# Ontwikkellog, testresultaten en beperkingen

## Ontwikkellog

1. **Foundation.** Namespace, deterministische RNG die in de spelstaat wordt opgeslagen (zodat saves reproduceerbaar zijn), datums, grootboek (omzet en kosten per categorie, capex gescheiden van P&L) en data-driven content.
2. **AI-modellen en training.** Parameters worden afgeleid uit lagen, hidden, vocab en experts. Kwaliteit volgt een Chinchilla-schaalwet (`L = E + A/N^α + B/D^β`) met architectuur-efficiëntie per domein (taal, vision, audio). Alle trainingsinstellingen werken door op effectieve data, divergentierisico, geheugen of doorvoer: LR, batch, warmup, optimizer, scheduler, weight decay, dropout, precisie, mixed precision, checkpointing en TP/PP/EP/ZeRO/offloading. Training kan mislukken door OOM, divergentie, hardwaredefecten of stroomuitval, met terugval naar het laatste checkpoint.
3. **Platform en abonnementen.** Logit-keuze per doelgroep over alle aanbiedingen (speler en concurrenten, met dezelfde regels) plus een niet-gebruiken-optie. Lognormaal verbruik met analytische `E[min(X,L)]` voor limieten, adverse selectie bij onbeperkt gebruik, 7 modi voor modeltoewijzing met veiligheidslimiet en preview, een router, intelligentieniveaus, capaciteit met piekfactor, externe compute en prioriteiten.
4. **Hardware en datacenters.** Systeembouwer met socket, lanes, slots, RAM, PSU, koeling, ruimte en stroom. Interconnect-schaling, slijtage, defecten, reparatie, afschrijving, tweedehandsmarkt, prijsindices en levertijden bij tekorten. Datacenters met PUE per koeltype, noodstroom en eigen energie.
5. **Chips en fabs.** Oppervlaktebudget per CU, cache en geheugen-PHY. Vermogen met throttling, Poisson-yield, dies per wafer, binning en salvage. Zeven ontwikkelfasen met respin-risico, foundry-offertes, eigen fabs met vaste kosten, bezetting, yield-leercurve en externe klanten.
6. **Bedrijf.** Personeel als individuen of groepen met moraal, loyaliteit, verloop en managementcapaciteit. Onderzoeksboom met 104 nodes en uitkomsten (mislukking, doodlopend, klein, verwacht, doorbraak, ontdekking). Opdrachten, leningen, belasting met verliescompensatie, investeerders met onderhandeling, bestuur, IPO, koers, dividend, inkoop, overnames, noodplan en beveiliging.
7. **Concurrenten en wereld.** Concurrenten trainen met dezelfde schaalwetten op compute die ze met eigen geld kopen. Ze halen geld op, verhogen of verlagen prijzen en limieten, gaan failliet en nemen elkaar over. Daarnaast macro-economie, 20 gebeurtenissen met keuzes en tapse marktgroei.
8. **Automatisering en sandbox.** 13 regeltypen met budgetlimieten. Toekomstige hardware en nodes worden logisch gegenereerd (met afnemende winst en nieuwe beperkingen zoals vloeistofkoeling). Benchmarkgeneraties worden oneindig doorgezet.
9. **Mobiele interface.** Vaste bovenbalk en navigatie, subtabs, modals en uitklapbare geavanceerde instellingen. De spellus heeft een vaste tijdstap, losgekoppeld van de framerate, met gedempte re-renders. Daarnaast autosave, back-ups, export en import.
10. **Testen en balans.** Zie hieronder. Bugs die de tests vonden en die gerepareerd zijn:
    - De API-omzet explodeerde (zwakke modellen met een prijs van bijna nul).
    - Markten groeiden exponentieel en onbegrensd.
    - Personeel en modelgrootte van concurrenten liepen weg.
    - Failliete concurrenten bleven gebruikers houden.
    - De latentiestraf was onbegrensd bij overbelasting.
    - Opdrachten werden beoordeeld op de frontier-benchmarkgeneratie.
    - De oprichter kon alleen "res"-onderzoek doen.
    - Annoteren vereiste ten onrechte een brondataset.
    - Bij magazijnoverloop werden eerst goede chips weggegooid.
    - Post-training erfde de parallelisme-instellingen niet.
    - Concurrenten reageerden niet op een duidelijk beter of goedkoper aanbod van de speler.

## Uitgevoerde tests (alleen daadwerkelijk gedraaide tests)

### `node test/systems.js`: 39/39 geslaagd

Nieuw spel, eerste hardware, socket- en voedingscontroles, eerste model, "groter ≠ beter", divergentie, OOM vooraf, publiceren, platform, abonnement, datacenter, cluster-training (9B), SFT zonder hertraining, automatische modeltoewijzing (Latest), conversie gratis→betaald, distillation, router, verliesgevend abonnement, limieten verlagen de kosten, serveroverbelasting, externe compute, API, personeel, lening afsluiten en aflossen, chip ontwikkelen, chip produceren (yield en binning), GPU's verkopen, compute verhuren, fab exploiteren, concurrentiereacties, opslaan en laden, determinisme na laden, export en import, corrupte export geweigerd, back-up bij corrupte save, migratie v1→v3, financiële verliezen en faillissement.

Een aantal late-game-scenario's gebruikt debug-hulp om de opstelling te versnellen (extra kas, alle onderzoek, tijdsprong) en test daarna het mechanisme zelf. In de test voor concurrentiereacties is het spelersmodel via debug versterkt, zodat de reactie van concurrenten geïsoleerd getest wordt.

### `node test/ui-play.js`: 12/12 geslaagd (telefoonformaat 430×932)

Nieuw spel, modelontwerp met schatting, training via de UI, modeldetails, chat, opdrachtenmarkt, onderzoek, lening, hardware kopen, opslaan, export→import en geen JavaScript-fouten.

### `node test/ui-all.js`

Elke navigatieknop en elke subtab op 430×932 (portrait), 932×430 (landscape), 375×667 en 1280×800: geen JavaScript-fouten en geen horizontale overflow.

### `node test/strategy.js 6`: eerlijke gescripte spelers zonder debuggeld, 2012 tot 2017

| Moeilijkheid | Strategie | Resultaat |
|---|---|---|
| Normal | alleen opdrachten, overmatig hardware kopen | failliet in apr 2016 |
| Normal | platform/API | "Established Technology Company", €17,6 mln omzet en €8,7 mln winst in het laatste jaar |
| Casual | platform/API | "AI Startup", €1,5 mln omzet, licht verlies |
| Hardcore | platform/API | failliet in dec 2015 |

Slechte beslissingen hebben dus echte gevolgen, en een redelijke strategie groeit.

### `node test/longrun.js`

Invarianten: geen NaN of Infinity, geen dubbele of weesachtige compute-toewijzing, geen negatieve voorraden of gebruikers, gebruikers ≤ markt, en geen economische explosie.

| Run | Resultaat |
|---|---|
| Passief 10 jaar (tot 2021) | geen problemen; 10 concurrenten actief, frontier 0,87 |
| Passief 50 jaar (tot 2061) | geen problemen; 16 actief, 52 gegenereerde GPU's, benchmarkgeneratie 8 |
| Passief 100 jaar (tot 2111) | geen problemen; 16 actief, frontier 1,91 |
| Passief 500 jaar (tot 2511) | geen problemen; 16 actief van 32 ooit opgerichte concurrenten, frontier 3,44, 727 gegenereerde GPU's, benchmarkgeneratie 15; ~294 s rekentijd (~0,6 s per gesimuleerd jaar, ook na 200 jaar niet trager) |
| Actief 10 / 50 / 100 jaar | geen invariant-schendingen; 71–97 van de 104 technologieën onderzocht |

De passieve speler gebruikt `noBankrupt` (debugvlag), zodat de wereld kan doorlopen.

De actieve speler is een simpele automatische bot met automatiseringsregels, onderzoek, jaarlijkse training, releases, platform en API. Hij gaat in alle drie de runs herhaaldelijk failliet: hij neemt te veel personeel aan, koopt te veel hardware en traint kleine modellen. De test laat hem na elk faillissement met €1 mln doorspelen om de late-game-systemen te blijven belasten. Dit is geen bewijs dat late-game-groei haalbaar is, alleen dat de systemen stabiel blijven.

### `node test/calib.js`

De frontier van concurrenten volgt een realistische tijdlijn: zwak tot ~2018, een sprong in 2021–2022 ("chat-moment") en daarna een geleidelijke stijging. De adoptie groeit over meerdere jaren.

## Bekende beperkingen (eerlijk)

- **Speeltijd en balans:** getest met gescripte bots, niet met menselijke spelers. De doelduur van 5–6 uur is een ontwerpdoel. De werkelijke duur hangt af van speelstijl en snelheidsgebruik (1× = 0,25 dag/s, 100× = 25 dagen/s).
- **Afdelingen:** niet als aparte entiteit met eigen budget. Projecten hebben prioriteit, rol, voortgang en kosten, en capaciteit wordt per rol verdeeld.
- **Gebouwen:** het magazijn heeft een capaciteit en opslagkosten. Transport is gemodelleerd als levertijd, niet als aparte logistieke kosten.
- **Robotica en quantum:** zijn onderzoeks-mijlpalen met effecten op multipliers, geen aparte markten met eigen gameplay.
- **Partnerschappen:** ontstaan via gebeurtenissen; er is geen vrij onderhandelbaar partnerscherm. Hetzelfde geldt voor patentgeschillen (gebeurtenis en maandelijkse afhandeling).
- **Subsidiaries:** keren winst uit. Er is geen apart beheerscherm per dochter, alleen overnemen of integreren.
- **Chatomgeving:** gebruikt sjabloonantwoorden waarvan de kwaliteit uit de modelvaardigheden volgt. Rekenvragen worden echt uitgerekend, met kans op fouten.
- **CDN-afhankelijkheid:** React, htm en de lettertypen komen van een CDN; offline laadt de standalone-HTML niet.
- **Opslag:** `localStorage` werkt per browser en apparaat. Export en import is de veilige manier om voortgang te bewaren.
- **Prestaties:** na ~100 in-game jaren groeit het aantal concurrenten en wordt elke dag iets duurder om te simuleren (zie de lange-termijntest).
