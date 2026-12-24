/**
 * Uživatelský manuál. Jeden zdroj pro nápovědu v aplikaci (/napoveda), hledání i PDF (npm run build:manual).
 * Soubor nesmí nic importovat, čte ho i sestavovací skript. Snímky: public/manual/<shot>.jpg (npm run manual:shots).
 */
export type Sec = { h: string; p?: string; steps?: string[]; list?: string[]; tip?: string; warn?: string; shot?: string; cap?: string; go?: [string, string] };
export type Chapter = { id: string; title: string; lead: string; group: string; who: 'tym' | 'klient' | 'vsichni'; match: string[]; secs: Sec[] };

export const MANUAL: Chapter[] = [
  { id: 'zaciname', title: 'První kroky', group: 'Začínáme', who: 'tym', match: ['/prehled', '/zalozit-organizaci'], lead: 'Od registrace po první budovu za několik minut.', secs: [
    { h: 'Účet a organizace', steps: ['Na úvodní stránce zvolte **Registrace** a vyplňte jméno, e-mail a heslo (aspoň 10 znaků).', 'Přijde vám e-mail s odkazem. Kliknutím potvrdíte adresu a můžete se přihlásit.', 'Založte organizaci. Je to vaše firma: všechna data, uživatelé i dokumenty patří pod ni a jiná organizace je nevidí.'] },
    { h: 'Jak jsou data uspořádaná', p: 'Vše se váže na budovu. Budova patří do areálu a areál klientovi. Spravujete-li jen vlastní objekty, založte jako klienta svoji firmu.', list: ['**Klient:** firma nebo osoba, pro kterou objekt spravujete.', '**Areál:** místo, kde stojí jedna nebo více budov.', '**Budova:** má podlaží, místnosti, zařízení, kontroly, závady, dokumenty a půdorysy.'] },
    { h: 'Doporučené pořadí', steps: ['V části **Klienti** přidejte klienta a u něj první areál.', 'V části **Objekty** založte budovu a její podlaží.', 'V **Zařízení** přidejte hasicí přístroje, hydranty, požární dveře a další. Větší počet naimportujte z tabulky.', 'V **Kontroly a revize** naplánujte nejbližší kontrolu.', 'V **Nastavení → Uživatelé** pozvěte kolegy a klienty.'], shot: 'prehled', cap: 'Přehled: co je potřeba řešit a co vás čeká.', go: ['/prehled', 'Otevřít přehled'] },
  ] },
  { id: 'orientace', title: 'Orientace v aplikaci', group: 'Začínáme', who: 'vsichni', match: ['/oznameni'], lead: 'Menu, hledání, oznámení a používání na telefonu.', secs: [
    { h: 'Menu a horní lišta', list: ['Vlevo je menu. Zobrazuje jen části, ke kterým máte oprávnění. Skupiny lze sbalit a panel zúžit tlačítkem **Sbalit panel**.', 'Tlačítko **Přidat** nahoře založí nový záznam odkudkoli.', 'Zvonek ukazuje nová oznámení. Měsíc nebo slunce přepíná tmavý a světlý vzhled.', 'Pod svými iniciálami vpravo nahoře najdete účet a odhlášení.'] },
    { h: 'Hledání', p: 'Stiskněte **Ctrl + K** nebo klávesu **/** a začněte psát. Najdete budovy, zařízení, závady, dokumenty i jednotlivé části aplikace. Mezi výsledky se pohybujete šipkami, otevřete klávesou Enter.', shot: 'hledani', cap: 'Hledání v celé aplikaci.' },
    { h: 'Seznamy', list: ['Nad každým seznamem jsou stavy a filtry. Po změně filtru stiskněte **Použít**.', 'Zaškrtnutím více řádků můžete hromadně upravit společné údaje.', '**Export** stáhne aktuální výběr do tabulky nebo PDF.'] },
    { h: 'Telefon a tablet', p: 'Pyron otevřete v běžném prohlížeči telefonu. V nabídce prohlížeče zvolte **Přidat na plochu** a bude se chovat jako aplikace. Technici mají vlastní zobrazení **V terénu**, které funguje i bez signálu.' },
  ] },
  { id: 'objekty', title: 'Objekty, podlaží a místnosti', group: 'Požární ochrana', who: 'tym', match: ['/objekty'], lead: 'Karta budovy drží pohromadě všechno, co se jí týká.', secs: [
    { h: 'Založení budovy', steps: ['Otevřete **Objekty → Nová budova**.', 'Vyplňte název a areál. Ostatní údaje můžete doplnit později.', 'Zadáte-li GPS souřadnice, budova se ukáže na mapě v přehledu.', 'V kartě budovy na záložce **Podlaží a místnosti** přidejte podlaží.'], tip: 'Podobnou budovu vytvoříte nejrychleji tlačítkem **Duplikovat**.' },
    { h: 'Karta budovy', p: 'Záložky ukazují požární ochranu, půdorysy, dokumenty, simulace a historii změn. Tlačítko **Report** vytvoří souhrn objektu do PDF.', shot: 'budova', cap: 'Karta budovy.' },
    { h: 'Archivace', p: 'Budovu, kterou už nespravujete, archivujte. Zmizí z běžných seznamů, ale data zůstanou a lze ji obnovit. Trvale smazat jde jen archivovaná budova.' },
  ] },
  { id: 'zarizeni', title: 'Zařízení a QR štítky', group: 'Požární ochrana', who: 'tym', match: ['/zarizeni'], lead: 'Evidence hasicích přístrojů, hydrantů, dveří, detektorů a dalších prvků.', secs: [
    { h: 'Přidání zařízení', steps: ['Zvolte **Zařízení → Přidat**.', 'Vyberte typ, budovu a umístění.', 'Vyplňte datum poslední kontroly a **interval kontrol**. Pyron dopočítá další termín a včas upozorní.', 'Do pole **Zdroj intervalu** napište, odkud lhůta je (předpis, návod výrobce, smlouva).'], warn: 'Pyron lhůty sám nenavrhuje. Zadejte je podle předpisů a dokumentace výrobce.', shot: 'zarizeni', cap: 'Karta zařízení s QR štítkem a historií.' },
    { h: 'Import z tabulky', steps: ['Zvolte **Zařízení → Import** a stáhněte vzorový soubor.', 'Vyplňte ho v Excelu a uložte jako CSV.', 'Vyberte soubor. Pyron ho nejdřív jen zkontroluje a ukáže chyby po řádcích.', 'Když je vše v pořádku, import potvrďte.'], go: ['/zarizeni/import', 'Otevřít import'] },
    { h: 'QR štítky', steps: ['Zvolte **Zařízení → QR štítky** a vyberte budovu.', 'Štítky vytiskněte a nalepte na zařízení.', 'Naskenováním fotoaparátem telefonu se otevře karta zařízení.'], tip: 'Kartu zařízení uvidí jen přihlášený uživatel s oprávněním.' },
    { h: 'Servis a dokumenty', p: 'Do karty zařízení zapisujte opravy a servis (**Přidat záznam**) a nahrávejte technické listy a certifikáty (**Nahrát dokument**).' },
  ] },
  { id: 'kontroly', title: 'Kontroly a revize', group: 'Požární ochrana', who: 'tym', match: ['/kontroly', '/sablony-kontrol'], lead: 'Od naplánování přes vyplnění až po schválený protokol.', secs: [
    { h: 'Šablona kontroly', p: 'Šablona je seznam bodů, které se při kontrole procházejí. Vytvoříte ji jednou v **Kontroly a revize → Šablony kontrol** a použijete opakovaně. Bod může mít odpověď Vyhovuje / Nevyhovuje, měřenou hodnotu nebo text.' },
    { h: 'Průběh kontroly', steps: ['**Přidat:** vyberte budovu, šablonu, termín a technika. Technik dostane oznámení.', 'Přidejte zařízení, která se budou kontrolovat.', 'Technik vyplní body a u každého zařízení výsledek. Tlačítko **Zbývající označit jako vyhovující** ušetří čas.', 'Nedostatek zapíše tlačítkem **Nahlásit závadu**. Závada zůstane s kontrolou propojená.', 'Doplní závěr a jméno a zvolí **Odeslat ke schválení**.', 'Oprávněná osoba zvolí **Schválit protokol**, nebo ho vrátí k doplnění.'], shot: 'kontrola', cap: 'Vyplňování kontroly.' },
    { h: 'Protokol', p: 'Protokol stáhnete v nabídce **⋯** jako PDF nebo DOCX. Schválením se u zařízení posune termín další kontroly.', warn: 'Potvrzení jménem v aplikaci je záznam v systému, ne kvalifikovaný elektronický podpis.' },
  ] },
  { id: 'zavady', title: 'Závady', group: 'Požární ochrana', who: 'tym', match: ['/zavady'], lead: 'Každá závada má odpovědnou osobu, termín a doklad o odstranění.', secs: [
    { h: 'Nahlášení', p: 'Závadu zapíšete z přehledu, z karty zařízení, při kontrole, v terénu, nebo ji nahlásí klient. Přidejte fotografii a přesné umístění.' },
    { h: 'Postup řešení', steps: ['**Nová:** posuďte závažnost.', '**Přidělená:** vyberte odpovědnou osobu a termín odstranění.', '**V řešení:** odpovědná osoba pracuje na nápravě.', '**K ověření:** přiložte fotografii opravy.', '**Odstraněná** a **Uzavřená:** oprávněná osoba potvrdí výsledek.'], tip: 'Není-li náprava v pořádku, vraťte závadu k řešení. Celý postup zůstane v historii.', shot: 'zavada', cap: 'Detail závady.' },
    { h: 'Zprávy klientovi', p: 'Komentář vidí jen váš tým. Zaškrtnete-li **Viditelné pro klienta**, uvidí ho i klient.' },
  ] },
  { id: 'rizika', title: 'Rizika, incidenty a cvičení', group: 'Požární ochrana', who: 'tym', match: ['/rizika', '/metodiky', '/knihovna-rizik', '/incidenty', '/cviceni'], lead: 'Hodnocení rizik podle vaší metodiky a poučení z událostí.', secs: [
    { h: 'Hodnocení rizika', steps: ['V **Rizika → Metodiky** zkontrolujte stupnice a hranice úrovní. Připravená je obecná matice 5 × 5, můžete si vytvořit vlastní.', 'Přidejte riziko a odhadněte pravděpodobnost a následek před opatřením.', 'Přidejte opatření, odpovědnou osobu a termín.', 'Odhadněte stav po opatření a odešlete ke schválení.'], shot: 'rizika', cap: 'Matice rizik.', warn: 'Skóre je výsledek vašich odhadů a zvolené metodiky. Není to potvrzení bezpečnosti objektu.' },
    { h: 'Incidenty', p: 'Zapište požár, planý poplach nebo skoronehodu, příčinu a nápravná opatření. Zjištěné závady s incidentem propojíte.' },
    { h: 'Evakuační cvičení', p: 'Naplánujte cvičení, po něm zapište počet účastníků, naměřený čas a nedostatky. Pyron porovná cvičení v jedné budově mezi sebou.' },
  ] },
  { id: 'kalendar', title: 'Kalendář a úkoly', group: 'Požární ochrana', who: 'tym', match: ['/kalendar', '/ukoly', '/udalosti'], lead: 'Všechny termíny na jednom místě, i ve vašem telefonu.', secs: [
    { h: 'Kalendář', p: 'Ukazuje kontroly, závady, úkoly, školení, cvičení, zakázky a konec platnosti dokumentů. Přepínejte den, týden, měsíc a časovou osu a filtrujte podle pracovníka nebo objektu.', shot: 'kalendar', cap: 'Měsíční pohled.' },
    { h: 'Propojení s telefonem', steps: ['V kalendáři zvolte **Propojit s telefonem** a vytvořte odkaz.', 'Odkaz vložte do Kalendáře Google, Outlooku nebo iPhonu jako odběr kalendáře.', 'Termíny se budou obnovovat samy. Jak často, určuje váš kalendář.'], warn: 'Odkaz je osobní. Kdo ho má, vidí vaše termíny. Když se dostane do cizích rukou, vytvořte nový a starý přestane platit.' },
    { h: 'Úkoly', p: 'Úkoly můžete zobrazit jako seznam nebo kanban a nastavit jim opakování. Po splnění opakovaného úkolu se založí další.' },
  ] },
  { id: 'teren', title: 'Práce v terénu', group: 'Požární ochrana', who: 'tym', match: ['/teren'], lead: 'Zobrazení pro telefon, které funguje i ve sklepě bez signálu.', secs: [
    { h: 'Před odjezdem', p: 'Otevřete **V terénu**, dokud máte signál. Do telefonu se uloží vaše kontroly, úkoly, objekty a zařízení. Vpravo nahoře vidíte, kdy se data naposledy obnovila.', shot: 'teren', cap: 'Zobrazení V terénu na telefonu.' },
    { h: 'Na místě', steps: ['Klepněte na kontrolu a vyplňte ji. Rozdělanou uložíte tlačítkem **Uložit a pokračovat později**.', 'Zařízení najdete přes **Skenovat** (QR štítek) nebo v seznamu.', 'Závadu zapište přes **Závada** a přidejte fotku.'] },
    { h: 'Odeslání dat', p: 'Bez signálu se vše ukládá do **Fronty** v telefonu. Jakmile je připojení, data se odešlou sama. Zelený štítek znamená, že je vše odeslané.', warn: 'Neodeslaná data jsou jen v telefonu. Neodhlašujte se a nemažte data prohlížeče, dokud ve Frontě něco čeká.' },
  ] },
  { id: 'pudorysy', title: 'Půdorys', group: 'Studio', who: 'tym', match: ['/studio/pudorys', '/pozarni-useky'], lead: 'Jeden půdorys poslouží pro 3D model, digitální dvojče i simulace. Mezi nimi přecházíte záložkami pod názvem budovy.', secs: [
    { h: 'Vyzkoušejte si to na vzorovém domě', p: 'Ve **Studio → Půdorys a 3D** klikněte na **Otevřít vzorový rodinný dům**. Vloží se smyšlený třípodlažní dům s vybavením, hlásiči a únikovými cestami, na kterém si můžete cokoli vyzkoušet. Najdete ho v Objektech u klienta **Ukázky** a kdykoli ho můžete archivovat a smazat.' },
    { h: 'Začněte výkresem nebo od nuly', steps: ['Otevřete **Studio → Půdorys a 3D** a vyberte budovu. Příště se otevře rovnou ta poslední; jinou vyberete kliknutím na název budovy nahoře.', 'Máte-li výkres, zvolte **Vložit výkres** (PDF, JPG, PNG, SVG nebo DXF). Soubor DWG nejdřív uložte jako DXF.', 'Nastavte měřítko: klikněte na dva body a zadejte skutečnou vzdálenost v metrech.', 'Místnosti nakreslete tažením nástrojem **Místnost**, vzniknou rovnou i se stěnami. Jednotlivé stěny kreslete klikáním rohů, Esc kreslení ukončí.', 'Na stěny klikáním vložte dveře a okna. Dveře vedoucí ven označte jako **Východ ven**.'], shot: 'pudorys', cap: 'Editor půdorysu s knihovnou vybavení.' },
    { h: 'Zařízení a vybavení', p: 'Z knihovny vlevo vkládejte požární zařízení, nábytek i osoby. Zařízení, která už máte v evidenci, najdete pod **Z evidence, zatím nezakreslené**. Po zakreslení zůstanou propojená s kartou.' },
    { h: 'Požární úseky a únikové cesty', p: 'V části **Oblasti** zakreslete požární úsek a propojte ho s evidencí. Nástrojem **Úniková cesta** nakreslete trasu.' },
    { h: 'Ovládání', list: ['**V** výběr, **R** místnost, **W** stěna, **D** dveře, **O** okno, **U** úniková cesta, **K** kóta, **T** popisek, **M** měření, **H** posun.', 'Kolečko myši přibližuje. **Shift** drží stěnu vodorovně nebo svisle.', '**Ctrl + Z** krok zpět, **Ctrl + Y** znovu.', 'Vpravo upravíte rozměry vybraného prvku přesným číslem.', 'Vrstvy lze skrýt nebo zamknout.'] },
    { h: 'Ukládání a verze', p: 'Tlačítko **Uložit** vytvoří novou verzi. Starší verzi si můžete kdykoli prohlédnout a obnovit v nabídce **Verze**. **Export** uloží poslední uloženou verzi do PDF, SVG nebo DXF.' },
  ] },
  { id: 'model3d', title: '3D model a digitální dvojče', group: 'Studio', who: 'tym', match: ['/studio/3d', '/studio/dvojce'], lead: 'Prostorový pohled na budovu a její aktuální stav.', secs: [
    { h: '3D model', p: 'Vznikne automaticky z půdorysů. Tlačítky nahoře zobrazíte celou budovu nebo jedno podlaží, u něj i popisky místností. V **Zobrazení** lze budovu rozložit po podlažích nebo skrýt vybrané prvky. Můžete se budovou projít, udělat řez, měřit a uložit obrázek.', list: ['Tažením otáčíte, pravým tlačítkem posouváte, kolečkem přibližujete.', 'Kliknutím na prvek zobrazíte jeho údaje.', 'Vložit lze i vlastní model: IFC, GLB, GLTF, OBJ, FBX, STL nebo mračno bodů PLY a XYZ do 50 MB.'], shot: 'model3d', cap: '3D model vytvořený z půdorysu.' },
    { h: 'Digitální dvojče', p: 'Stejný model obarvený podle skutečného stavu. Přepínejte **Kontroly**, **Závady**, **Provoz**, **Rizika** a **Požární úseky**. Kliknutím na zařízení otevřete jeho kartu.', shot: 'dvojce', cap: 'Digitální dvojče: stav kontrol v prostoru.' },
  ] },
  { id: 'simulace-pozaru', title: 'Simulace požáru', group: 'Studio', who: 'tym', match: ['/studio/pozar', '/materialy'], lead: 'Šíření kouře a tepla počítá program FDS od amerického institutu NIST.', secs: [
    { h: 'Co je potřeba', p: 'Výpočet neběží na webu, ale na počítači, který připojíte (viz kapitola Integrace). Bez něj můžete scénář připravit a stáhnout vstupní soubor pro FDS, úloha ale zůstane čekat ve frontě.' },
    { h: 'Scénář', steps: ['Založte projekt nad budovou, která má zakreslený půdorys.', 'Projděte kroky 1 až 7: délka děje, zdroj požáru, otevřené dveře a okna, větrání, konstrukce, místa měření a předpoklady.', 'U hodnot, které mění výsledek, vyplňte zdroj (norma, kniha, zkouška, technický list).', 'Zvolte **Spustit výpočet**. Stránku můžete zavřít, po dokončení přijde oznámení.'], tip: 'První výpočet spusťte s hrubší sítí. Poloviční buňka znamená zhruba šestnáctkrát delší výpočet.', shot: 'pozar-scenar', cap: 'Nastavení scénáře.' },
    { h: 'Výsledky', p: 'Přehrajte teplotu, viditelnost, CO a proudění v půdorysu, ve svislém řezu nebo ve 3D. Tabulka ukáže, kdy se v místě měření překročí mez, kterou jste zadali. Výsledek uložíte jako obrázek, video, CSV nebo report.', shot: 'pozar-vysledek', cap: 'Přehrávání výsledku FDS.' },
    { h: 'Odpovědnost', warn: 'Pyron připraví vstupy a zobrazí výsledky. Vhodnost modelu, vstupů a mezí musí posoudit kvalifikovaný odborník a potvrdit tlačítkem **Ověřit scénář**.' },
  ] },
  { id: 'simulace-evakuace', title: 'Simulace evakuace', group: 'Studio', who: 'tym', match: ['/studio/evakuace', '/studio/kombinace'], lead: 'Jak dlouho lidem trvá odejít a kde se tvoří fronty.', secs: [
    { h: 'Výpočet', steps: ['Vyberte budovu a zvolte **Otevřít simulátor**. Půdorys se načte sám.', 'Nástrojem **Skupina osob** rozmístěte lidi a nastavte jejich vlastnosti.', 'Podle potřeby přidejte zdroj požáru nebo kouře. Lidé se mu vyhýbají.', 'Hodnoty nastavte posuvníkem nebo zápisem čísla.', 'Zvolte **Spustit simulaci**, výsledek přehrajte a scénář uložte.'], shot: 'evakuace', cap: 'Evakuační simulátor.' },
    { h: 'Porovnání s požárem', p: 'V části **Porovnání simulací** vyberte výpočet požáru a evakuaci. Uvidíte na jedné ose, kdy se podmínky v místnostech zhorší a kdy je lidé opustí. Vložit můžete i výsledek z jiného programu jako CSV.' },
    { h: 'Omezení', warn: 'Evakuační model je orientační a není ověřený proti validačním případům. Hodí se k porovnání variant. Pro odborné posouzení použijte ověřený software.' },
  ] },
  { id: 'pbr', title: 'Požárně bezpečnostní řešení', group: 'Studio', who: 'tym', match: ['/pbr'], lead: 'Příprava dokumentu po oddílech, s výpočty a výstupem do Wordu.', secs: [
    { h: 'Zpracování', steps: ['Přidejte PBŘ a vyberte budovu a typ objektu.', 'Procházejte oddíly vlevo. Text pište do editoru, údaje o budově, úsecích a zařízeních vložíte jako tabulky.', 'Oddíl, který se netýká, označte jako **Tohoto projektu se netýká**.', 'V **Nový výpočet** vyberte výpočet. U každého je uvedený vzorec a zdroj.', 'Stáhněte **Náhled PDF** nebo **DOCX** a odešlete ke schválení.'], shot: 'pbr', cap: 'PBŘ rozdělené do oddílů.' },
    { h: 'Omezení', warn: 'Výpočty podle norem ČSN 73 08xx jsou neaktivní, protože texty norem jsou placené a chráněné. PBŘ zpracovává a podepisuje oprávněná osoba.' },
  ] },
  { id: 'dokumenty', title: 'Dokumenty, šablony a reporty', group: 'Dokumentace', who: 'tym', match: ['/dokumenty', '/sablony', '/reporty', '/legislativa'], lead: 'Dokumentace s verzemi, schvalováním a hlídáním platnosti.', secs: [
    { h: 'Dokumenty', steps: ['Zvolte **Nahrát dokument**, vyberte soubor do 50 MB, kategorii a budovu.', 'Vyplníte-li **Platnost do**, Pyron upozorní předem.', 'Novější soubor nahrajte v detailu jako **novou verzi**. Starší zůstane dostupná.', 'Dokument odešlete ke schválení. Změna schváleného dokumentu ho vrátí do rozpracovaného stavu.'], shot: 'dokumenty', cap: 'Seznam dokumentů.' },
    { h: 'Seznámení s dokumentem', p: 'U schváleného dokumentu mohou lidé v detailu potvrdit, že dokument znají. Potvrzení platí pro konkrétní verzi, po nové verzi ho Pyron vyžádá znovu.' },
    { h: 'Šablony', p: 'V šabloně napíšete text jednou a místa jako název budovy nebo tabulka zařízení se doplní sama. Vytvoříte tak třeba požární řád pro každou budovu. Obsah vždy zkontrolujte.' },
    { h: 'Reporty', p: 'Hotové sestavy vyberte v **Reporty**. Přes **Sestavit vlastní** zvolíte data, sloupce, filtry a graf. Uložit jde do PDF, DOCX, XLSX nebo CSV.' },
  ] },
  { id: 'skoleni', title: 'Zaměstnanci a školení', group: 'Tým a obchod', who: 'tym', match: ['/zamestnanci', '/academy', '/moje-skoleni'], lead: 'Kurzy, testy a přehled, komu školení končí.', secs: [
    { h: 'Vytvoření kurzu', steps: ['V **Školení** přidejte kurz a v něm lekce s textem, videem nebo soubory.', 'Přidejte otázky závěrečného testu a potřebnou úspěšnost.', 'Kurz **publikujte** a přidělte zaměstnancům s termínem.', 'Prezenční školení zapíšete přes **Zapsat prezenční školení**.'], shot: 'skoleni', cap: 'Přehled školení zaměstnanců.' },
    { h: 'Absolvování', p: 'Zaměstnanec najde kurz v **Moje školení**. Po prostudování lekcí se odemkne test, po splnění si stáhne certifikát s ověřovacím odkazem.', warn: 'Certifikát potvrzuje absolvování interního kurzu. Nenahrazuje odbornou způsobilost.' },
  ] },
  { id: 'obchod', title: 'Klienti, zakázky a faktury', group: 'Tým a obchod', who: 'tym', match: ['/klienti', '/zakazky', '/nabidky', '/faktury', '/smlouvy'], lead: 'Od poptávky po zaplacenou fakturu.', secs: [
    { h: 'Karta klienta', p: 'Areály, budovy, kontakty, zakázky, nabídky, smlouvy, faktury i zprávy s klientem na jednom místě.' },
    { h: 'Obchodní postup', steps: ['Založte **zakázku**. Poptávku přesouvejte v kanbanu podle stavu.', 'Vytvořte **nabídku** s položkami a zvolte **Zpřístupnit klientovi**. Klient ji přijme nebo odmítne ve svém přístupu.', 'Z přijaté nabídky vytvořte zakázku nebo **Vystavit fakturu**.', 'Hodiny a náklady zapisujte k zakázce. Uvidíte zisk a marži.', 'K faktuře zapisujte úhrady. Po splatnosti Pyron upozorní.'], shot: 'nabidka', cap: 'Nabídka.' },
    { h: 'QR platba a účetnictví', p: 'Vyplníte-li v **Nastavení → Organizace** IBAN, bude na faktuře QR platba. Do účetnictví fakturu předáte souborem **ISDOC**, který načte většina českých účetních programů.', warn: 'Pyron faktury neposílá do účetního programu sám a nenahrazuje účetnictví.' },
  ] },
  { id: 'klientsky-pristup', title: 'Jak dát přístup klientovi', group: 'Tým a obchod', who: 'tym', match: [], lead: 'Klient uvidí jen svoje objekty a jen to, co mu patří.', secs: [
    { h: 'Postup', steps: ['Klient se zaregistruje na úvodní stránce. Organizaci nezakládá.', 'V **Nastavení → Uživatelé** zadejte jeho e-mail.', 'Vyberte roli **Klient** a v poli **Omezit na klienta** jeho firmu.', 'Po přihlášení uvidí vlastní zjednodušený přehled.'], warn: 'Bez výběru v poli **Omezit na klienta** by uživatel viděl data celé organizace podle své role.', go: ['/nastaveni/uzivatele', 'Otevřít uživatele'] },
    { h: 'Co klient vidí', list: ['svoje objekty, kontroly, závady a dokumenty', 'nabídky a faktury, které jste mu zpřístupnili', 'komentáře označené **Viditelné pro klienta**', 'výsledky dokončených simulací'] },
  ] },
  { id: 'nastaveni', title: 'Nastavení, role a zálohy', group: 'Správa', who: 'tym', match: ['/nastaveni', '/platforma'], lead: 'Uživatelé, oprávnění, vzhled dokumentů a export dat.', secs: [
    { h: 'Organizace', p: 'Údaje firmy, IBAN, logo, barva a zápatí se propisují do dokumentů a faktur.' },
    { h: 'Uživatelé a role', list: ['**Správce organizace:** vše včetně uživatelů a nastavení.', '**Specialista PO:** odborná agenda a schvalování.', '**Projektant:** půdorysy, simulace a PBŘ.', '**Technik:** kontroly, závady a práce v terénu.', '**Správce objektů**, **Zaměstnanec**, **Klient**, **Auditor** a **Čtenář:** užší přístup.', 'Vlastní roli vytvoříte z existující a upravíte její oprávnění v matici.'], shot: 'uzivatele', cap: 'Správa uživatelů.' },
    { h: 'Vlastní pole a kategorie', p: 'Do evidencí přidáte vlastní údaje. Zobrazí se ve formuláři, detailu, exportu i importu.' },
    { h: 'Oznámení a heslo', p: 'V **Můj účet** vyberete, co vám má chodit do aplikace a co e-mailem, změníte heslo a odhlásíte ostatní zařízení.' },
    { h: 'Záloha a historie', p: 'V **Data a zálohy** stáhnete všechny evidence jako ZIP (JSON a CSV). **Historie změn** ukazuje, kdo, kdy a co změnil.' },
  ] },
  { id: 'integrace', title: 'Integrace', group: 'Správa', who: 'tym', match: ['/integrace'], lead: 'Připojení výpočtů FDS, kalendáře, senzorů a účetnictví.', secs: [
    { h: 'Počítač pro výpočty FDS', steps: ['Na počítač nainstalujte zdarma FDS od NIST a Node.js 20 nebo novější.', 'V **Integrace** zvolte **Přidat worker** a zkopírujte token. Zobrazí se jen jednou.', 'Stáhněte soubor **pyron-worker.mjs** a spusťte ho podle návodu na stránce.', 'Nechte okno otevřené. Stav se změní na **Online**.'], tip: 'Počítač se sám ptá na úlohy. Nemusíte otevírat porty ani měnit nastavení sítě.', shot: 'integrace', cap: 'Stránka Integrace.', go: ['/integrace', 'Otevřít integrace'] },
    { h: 'EPS, BMS a senzory', p: 'Přidejte zdroj a získáte adresu a token, kam brána posílá stavy. Pyron je jen přijímá a zobrazuje.', warn: 'Pyron nenahrazuje EPS ani pult centrální ochrany. Zařízení z něj nelze ovládat.' },
  ] },
  { id: 'klient', title: 'Váš klientský přístup', group: 'Pro klienty', who: 'klient', match: ['/portal', '/objekty', '/zarizeni', '/kontroly', '/zavady', '/rizika', '/dokumenty', '/reporty'], lead: 'Přehled o vašich budovách a komunikace se správcem požární ochrany.', secs: [
    { h: 'Přehled', p: 'Po přihlášení vidíte, co na vás čeká, stav objektů, plánované kontroly a otevřené závady. Dole najdete kontakt na správce.', shot: 'portal', cap: 'Klientský přehled.' },
    { h: 'Nahlášení problému', steps: ['Zvolte **Nahlásit problém**.', 'Vyberte objekt a popište, co se děje.', 'Odešlete. Správce dostane oznámení a odpoví ve **Zprávách**.'], warn: 'Při požáru volejte 150 nebo 112. Hlášení v aplikaci neslouží k tísňovému volání.' },
    { h: 'Nabídky a faktury', p: 'Nabídku otevřete tlačítkem **Rozhodnout** a přijmete nebo odmítnete. Fakturu stáhnete jako PDF. Pokud má správce vyplněný účet, je na ní QR kód pro platbu v bankovní aplikaci.' },
    { h: 'Dokumenty', p: 'Dokumenty si prohlédnete a stáhnete. Pokud vás správce požádá, potvrďte v detailu, že jste se s dokumentem seznámili.' },
    { h: 'Účet', p: 'V **Můj účet** změníte heslo a vyberete, která oznámení chcete dostávat.' },
  ] },
  { id: 'potize', title: 'Časté otázky a potíže', group: 'Pomoc', who: 'vsichni', match: [], lead: 'Nejčastější situace a co s nimi.', secs: [
    { h: 'Nepřišel mi potvrzovací e-mail', p: 'Podívejte se do nevyžádané pošty. Pokud tam není, obraťte se na správce Pyronu, může být potřeba nastavit odesílání e-mailů.' },
    { h: 'Po přihlášení nevidím žádná data', p: 'Správce vás ještě nepřidal do organizace, nebo máte vybranou jinou. Organizaci přepnete vlevo nahoře.' },
    { h: 'Chybí mi tlačítko nebo část menu', p: 'Vaše role k ní nemá oprávnění. Požádejte správce organizace.' },
    { h: 'Výpočet požáru čeká ve frontě', p: 'Není zapnutý žádný počítač s workerem. Zkontrolujte v **Integrace**, zda je Online.' },
    { h: 'Výkres se vložil ve špatné velikosti', p: 'V editoru půdorysu otevřete podklad a znovu zvolte **Nastavit měřítko**.' },
    { h: 'Smazal jsem dokument', p: 'Najdete ho v **Dokumenty → Koš**, odkud ho obnovíte.' },
    { h: 'Aplikace na telefonu ukazuje stará data', p: 'Otevřete **V terénu** s připojením a klepněte na štítek vpravo nahoře. Data se obnoví.' },
  ] },
];
export const chaptersFor = (client: boolean) => MANUAL.filter((c) => c.who === 'vsichni' || c.who === (client ? 'klient' : 'tym'));
/** Dvojice adresa → kapitola pro tlačítko nápovědy v horní liště. */
export const helpMapFor = (client: boolean): [string, string][] => chaptersFor(client).flatMap((c) => c.match.map((m): [string, string] => [m, c.id]));
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const secText = (s: Sec) => [s.h, s.p, ...(s.steps || []), ...(s.list || []), s.tip, s.warn].filter(Boolean).join(' ').replace(/\*\*/g, '');
export const slugOf = (h: string) => norm(h).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export function searchManual(q: string, client: boolean) { const w = norm(q).split(/\s+/).filter((x) => x.length > 1); if (!w.length) return []; const out: { c: Chapter; s: Sec; n: number }[] = []; for (const c of chaptersFor(client)) for (const s of c.secs) { const h = norm(s.h + ' ' + c.title), t = norm(secText(s)); if (w.every((x) => t.includes(x) || h.includes(x))) out.push({ c, s, n: w.filter((x) => h.includes(x)).length }); } return out.sort((a, b) => b.n - a.n); }
