# Model simulace a jeho omezení

Všechny souřadnice jsou v metrech. Výpočet běží v prohlížeči.

## Mřížka a pohyb
- Mřížka 0,25 m. Zdi blokují buňky do vzdálenosti 0,16 m, dveře a východy je uvolní.
- Cesta k nejbližšímu východu: Dijkstra se 8 sousedy. V zakouřených buňkách je cena cesty ×4.
- Osoby se pohybují krokem 0,25 s po gradientu cesty. Rychlost = rychlost skupiny × (0,9 až 1,1). Osoby s omezenou mobilitou mají rychlost × koeficient `handF` (výchozí 0,6, nastavitelné).
- Východ propouští šířka × průtok (výchozí 1,3 os/s/m).

## Poplach
Doba do poplachu = nejmenší z:
1. čas detekce nejdříve reagujícím čidlem + zpoždění ústředny (výchozí 10 s),
2. čas ručního poplachu (výchozí 60 s), pokud je v modelu tlačítkový hlásič,
3. oznámení bez zařízení (výchozí 120 s).

Předevakuační doba skupiny se počítá až po poplachu.

## Kouř
- Kouř se šíří geodeticky (po průchozích buňkách) od zdroje. Požárně odolné dveře kouř zadrží, osoby jimi procházejí.
- Efektivní vzdálenost buňky = vzdálenost / koeficient třídy reakce na oheň místnosti. Čas vzniku kouře v buňce roste lineárně se vzdáleností do dosahu kouře.
- Koeficienty tříd (A1 0,5 · A2 0,7 · B 0,85 · C 1 · D 1,3 · E 1,7 · F 2,2) jsou **parametry modelu, ne hodnoty z normy**. Doplnit z ověřeného zdroje.
- Sprinkler se aktivuje, když čelo kouře dosáhne jeho polohy, plus prodleva (výchozí 30 s). Po aktivaci se další šíření kouře zastaví (v celém modelu, zjednodušení).
- OTK po poplachu + prodleva (výchozí 30 s) odvětrá kouř do 8 m od sebe.
- Čidla: kouřové reaguje, když čelo kouře dosáhne vzdálenosti dosah × 0,6, tepelné dosah × 0,25. Koeficienty jsou parametry modelu.
- Cesta osob se počítá ze statického rozsahu kouře (konzervativně), dynamicky se nepřepočítává.

## Omezení
- Jedno podlaží. Výška Z skupin a požáru se použije jen pro zobrazení ve 3D.
- Bez tepla, toxicity a viditelnosti. ASET zadává uživatel.
- Bez interakce mezi osobami (fronty jen u východů).
- Hasicí přístroje, hydranty, nouzové osvětlení a sirény nemají vliv na výpočet.
- Požární odolnost konstrukcí se nepočítá, materiál stěny je informativní.
- Ukázková budova má vymyšlené údaje pro ukázku, nejde o skutečný objekt.

## Patra (v této verzi)
- Model je rozdělen na patra. Každé patro má vlastní zdi, dveře, východy, místnosti, osoby, bezpečnostní prvky a zdroj požáru; přepínač pater je nad pracovní plochou.
- U importovaného 3D modelu se počet pater odhadne z výšky modelu a výšky podlaží (výchozí 3,0 m, lze změnit). 2D podklad je řez ve zvolené výšce nad podlahou aktuálního patra. Ve 3D lze zobrazit celou budovu, model do aktuálního patra, nebo jen aktuální patro.
- Simulace běží vždy pro jedno (aktuální) patro. Schodiště zadejte jako východ. Přechod osob mezi patry a šíření kouře mezi patry se nepočítají.

## Vyhýbání se zdroji požáru
- Kolem zdroje požáru je okruh vyhýbání (výchozí 1,5 m, nastavitelný 0–6 m). Trasa evakuace jím vede jen tehdy, pokud neexistuje jiná cesta. Navíc se 1,5 m za okruhem trasa mírně penalizuje.
- Osoby, které na začátku stojí uvnitř okruhu, ho opouštějí nejkratší cestou. Pohyb v okolí je navíc rozptýlen drobným náhodným posunem (±0,45 m), takže jednotlivé osoby se mohou k požáru přiblížit o něco blíž než je okruh.
- Je to zjednodušení modelu. Nezohledňuje sálavé teplo ani chování lidí v panice.
