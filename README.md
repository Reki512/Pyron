# PYRON – evakuační simulace

Webová aplikace pro modelování scénářů evakuace osob v požární ochraně. Jeden HTML soubor s JavaScriptem, bez sestavování a bez serveru.

> **Orientační výpočet.** Jde o zjednodušený model (mřížka 0,25 m, jednopodlažní). Výsledek nedokládá splnění požadavků předpisů a nenahrazuje odborné posouzení ani validovaný výpočetní software. Kritický čas ASET je vstup uživatele, ne výsledek výpočtu.

## Spuštění

Otevřete `index.html` v prohlížeči (Chrome, Edge, Firefox, Safari). Půdorys 2D, simulace a výsledky fungují offline. 3D zobrazení a import 3D modelu (OBJ, GLB/GLTF, STL) fungují také offline: Three.js 0.160 (MIT) je přiložen v `assets/vendor/`. Projekty se ukládají v prohlížeči (modul Projekty) a lze je exportovat do JSON.

Doporučeno spustit přes lokální server (kvůli písmům a modulům):

```
python3 -m http.server 8000
```

a otevřít `http://localhost:8000`.

## Funkce

| Oblast | Co aplikace umí |
|---|---|
| Import 3D | GLB, GLTF, OBJ, STL. Nastavení jednotek, osy Z, průhlednosti. IFC je potřeba převést do GLB. |
| 2D půdorys | Z importovaného modelu se vykreslí řez ve zvolené výšce (výchozí 1,2 m) jako podklad. Nad ním se kreslí zdi, dveře, východy a místnosti. |
| Osoby | Plochy s osobami na podlaze ve 2D i 3D: počet, hustota, podíl normálních osob a osob s omezenou mobilitou (rychlost invalidů se nastavuje ve scénáři). |
| Požár a kouř | Zdroj požáru nebo kouře kamkoli: podlaha, stěna, strop (ve 3D klikem na plochu modelu). |
| Hořlavost | Třída reakce na oheň místností A1 až F. Ovlivňuje rychlost a dosah šíření kouře. Materiál stěn (beton, cihla, sádrokarton, dřevo, ocel, sklo) je informativní. |
| Bezpečnostní prvky | Kouřová a tepelná čidla, tlačítkové hlásiče, sprinklery, odvod kouře a tepla (OTK), požárně odolné dveře ovlivňují výpočet. Hasicí přístroje, hydranty, nouzové osvětlení a sirény se zobrazují bez vlivu na výpočet. |
| Simulace | Přehrání ve 2D a 3D, popisky ve scéně, grafy v doku, KPI pás. |
| Výsledky | RSET, ASET, rezerva, využití východů, fronty, předpoklady a zařízení, tisk do PDF. |

Podrobný popis modelu a jeho omezení: [`docs/model.md`](docs/model.md).

## Struktura repozitáře

```
index.html            aplikace
nahled.html           náhled: celá aplikace v jednom souboru (písma uvnitř)
css/pyron.css         styl HUD a tokeny
css/fonts.css         lokální písma
js/app.js             engine, editor 2D/3D, výsledky
assets/               logo, favicon, písma (SIL OFL)
identity/             vizuální identita (HTML + PDF)
docs/model.md         popis modelu a omezení
```

## Identita

`identity/pyron-identita.html` a `identity/pyron-identita.pdf`: logo, barvy, písmo, HUD komponenty, tón a text, tokeny.

## Licence písem

Inter je pod licencí SIL Open Font License 1.1 (`assets/fonts/`).

## Stav

Hotovo a ověřeno: 2D editor, engine, výsledky, HUD (headless test v Chromiu). Ověřeno v headless Chromiu (swiftshader): 3D scéna, popisky, import OBJ, uložení a otevření projektu. Neověřeno: reálné soubory GLB/GLTF, skutečná GPU, mobilní zařízení.

## Testy
`tests/eng.js` (scénáře enginu) a `tests/t2.js` (celý tok v Chromiu, vyžaduje Playwright). Cesty v nich upravte podle svého prostředí.
