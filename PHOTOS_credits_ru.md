# Фото и изображения прототипа «fromblueice»: кредиты и атрибуция

_Сводка по файлу `PHOTOS_credits.csv`. Это не юридическая консультация: здесь только то, что написано в источниках, и рабочая классификация._

## Что нашлось

- **Сам сайт картинок не использует.** В `amn/site/` (index.html, search.html, 108 страниц issues/*.html, data/) нет ни одного `<img>`, CSS-фона или файла изображения. Архив только ссылается на оригинальные PDF и страницы NASA.
- **Карта `index.html`** рисуется кодом: D3 и 3 элемента `<svg>`. Данные взяты из API коллекции NASA JSC, контуры стран из `world-atlas@2` (cdn.jsdelivr.net). Подписи источника в коде сейчас нет.
- `screenshot.png` (в корне `antmet/`) — собственный скриншот прототипа, на сайте не используется.
- **Изображения внутри исходных PDF-выпусков** (папка `amn/pdf`, 99 файлов vXXnY, из них 98 разных выпусков: v25n1 совпадает с v26n1; ещё 4 файла-дубликата пропущены). `pdfimages` находит 5068 объектов-изображений, но в сканах это в основном куски страниц и полосы текста. Поэтому инвентарь собран по **реальным иллюстрациям**: фото, карты, графики, шапки, клипарт. Где картинка порезана на фрагменты, считается одна строка на иллюстрацию или на страницу.
- **Изображения на веб-страницах NASA** для HTML-выпусков (т.21 №1 и т.46–49): 26 картинок с подписями. Страницы образцов `petdes.cfm` записаны одной сводной строкой.

Всего строк в CSV: **503** (PDF: 473, веб-страницы NASA: 27, файлы самого сайта: 3).

## Сколько в каждой категории

| Категория | Всего | PDF | Веб | Сайт |
|---|---|---|---|---|
| A — NASA/JSC (или нет другого кредита в издании NASA) | 346 | 338 | 7 | 1 |
| B — указан сторонний автор/владелец | 25 | 17 | 8 | 0 |
| C — неясно | 132 | 118 | 12 | 2 |

По правилам классификации: **A** означает, что кредит NASA/JSC указан явно или другого кредита нет, а материал из раздела NASA (шапки, карты расположения находок, фото образцов в «Petrographic Descriptions», лаборатория JSC, графики куратора). **B** означает, что в подписи прямо назван сторонний фотограф или владелец. **C** означает, что кредита нет, но фото стоит в разделе стороннего автора (отчёты ANSMET, отчёты Смитсоновского института, воспоминания коллег), а также клипарт, спутниковые подложки без источника и любые сомнительные случаи.

## Категория B: нужна ссылка на автора или разрешение

- т.9 №2 (1986), с.32: Reprinted article "Unique meteorites attract researchers" (Michael E. Lipschutz, Purdue University; Geotimes) with photo: "John Annexstad (NASA Johnson Space Center) photographs a meteorite in Antarctica, while a Navy helicopter crewman...". **Кредит:** none stated for photo; article from Geotimes, author M.E. Lipschutz, Purdue Univ. [Источник](https://curator.jsc.nasa.gov/antmet/amn/previous_newsletters/ANTARCTIC_METEORITE_NEWSLETTER_VOL_9_NUMBER_2.pdf#page=32)
- т.9 №2 (1986), с.33: Map of Antarctica with meteorite find locations + ice-flow diagram (same Geotimes reprint). **Кредит:** Map from Lunar & Planetary Institute. [Источник](https://curator.jsc.nasa.gov/antmet/amn/previous_newsletters/ANTARCTIC_METEORITE_NEWSLETTER_VOL_9_NUMBER_2.pdf#page=33)
- т.26 №1 (2003), с.3: Photo: 2002-2003 ANSMET Team (names listed: Jamie Pierce, John Schutt, Cady Coleman, ...). **Кредит:** photo by Elizabeth Morton and Daniel Glavin. [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnfeb03/AntMetfeb03.pdf#page=3)
- т.26 №1 (2003), с.3: Photo: "2002-2003 ANSMET Team with Meteorite". **Кредит:** photo by Elizabeth Morton and Daniel Glavin (credit printed with team caption on this page). [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnfeb03/AntMetfeb03.pdf#page=3)
- т.27 №1 (2004), с.3: Photo for "Tribute to Dr. Robert Walker". **Кредит:** Photos courtesy of Washington University; text by Scott Messenger. [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnfeb04/AntMetfeb04.pdf#page=3)
- т.27 №1 (2004), с.3: Photo for "Tribute to Dr. Robert Walker" (portrait). **Кредит:** Photos courtesy of Washington University. [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnfeb04/AntMetfeb04.pdf#page=3)
- т.27 №1 (2004), с.3: Photo for "Tribute to Dr. Robert Walker". **Кредит:** Photos courtesy of Washington University. [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnfeb04/AntMetfeb04.pdf#page=3)
- т.31 №1 (2008), с.5: Photo: "Group photo of 07-08 team" (names listed). **Кредит:** Photo courtesy of Lucy McFadden. [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnfeb08/AMNfeb2008.pdf#page=5)
- т.33 №2 (2010), с.3: Photo: weather conditions experienced at the Davis-Ward icefields. **Кредит:** photo courtesy of Joe Boyce. [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnsep10/AMNFall10.pdf#page=3)
- т.36 №1 (2013), с.2: Raman spectra: PCA 02007,17 vs "Anhydrite from Moundhouse, Nevada USA (from RRUFF project database; rruff.info)". **Кредит:** reference spectrum "from RRUFF project database; rruff.info". [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnfeb13/AMNSpring2013.pdf#page=2)
- т.38 №1 (2015), с.3: Photo: "A view of 'Meteorite Beach'... Davis-Ward icefields... Each flag marks the location of at least one meteorite.". **Кредит:** photo by Ryan Zeigler. [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnfeb15/AMNSpring2015.pdf#page=3)
- т.41 №2 (2018), с.2: CT-scan slice images of LAP 031047 and LAP 03788. **Кредит:** image of LAP 03788 courtesy of J. Friedrich, Fordham Univ., and image of LAP 031047 from Wittmann et al., 2011 (GCA 75). [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnsep18/AMNFall2018.pdf#page=2)
- т.43 №2 (2020), с.3: Photo: "Figure 1. 1980-81 Field Season John Annexstad at Allan Hills". **Кредит:** photo credit: John Schutt. [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnsep20/AMN432.pdf#page=3)
- т.43 №2 (2020), с.4: Photo: "Figure 2. 1988-89 Field Season - Bill Napping in Beardmore Camp Hut". **Кредит:** photo credit: Ralph Harvey. [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnsep20/AMN432.pdf#page=4)
- т.43 №2 (2020), с.4: Photo: "Figure 3. Bill Cassidy - 1980-1981 Field Season". **Кредит:** photo credit: John Schutt. [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnsep20/AMN432.pdf#page=4)
- т.43 №2 (2020), с.7: Photo: "Figure 8. Bill Cassidy and John Schutt 1988/98 field season". **Кредит:** photo credit: Robbie Score. [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnsep20/AMN432.pdf#page=7)
- т.43 №2 (2020), с.9: Photo: "Figure 9. On the occasion of Bill's 60th birthday, Jan 3, 1989, 'the girls', Robbie Score and Monica Grady...". **Кредит:** photo credit: Randy Korotev. [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnsep20/AMN432.pdf#page=9)
- т.21 №1 (1998), веб-страница: "1997-98 ANSMET field team working at the Lewis Cliff region.". **Кредит:** Photo courtesy of Dave Mittlefehldt. [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnfeb98/ANSMET.htm)
- т.21 №1 (1998), веб-страница: "Scenic view of McMurdo base.". **Кредит:** Photo courtesy of Dave Mittlefehldt. [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnfeb98/ANSMET.htm)
- т.46 №2 (2023), веб-страница: "Figure 5. Satellite mosaic showing both the Dominion Range Main icefield and the Davis Ward icefields.". **Кредит:** Imagery © 2019 Maxar. [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnsep23/ProgramNews.cfm)
- т.48 №1 (2025), веб-страница: "Figure 3. Flying into DOM Main..." (alt text). **Кредит:** Photo: ANSMET/Lauren Edgar. [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnapr25/ProgramNews.cfm)
- т.48 №1 (2025), веб-страница: "Figure 4. ANSMET mountaineer Brian Rougeux secures the cache at DOM Main...". **Кредит:** Photo: ANSMET/Lauren Edgar. [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnapr25/ProgramNews.cfm)
- т.49 №1 (2026), веб-страница: "Figure 1. Satellite image of the DOM Main icefield (light blue)...". **Кредит:** Imagery © 2021 Maxar; provided by the Polar Geospatial Center-PGC. [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnmay26/ProgramNews.cfm)
- т.49 №1 (2026), веб-страница: "Figure 2. The southern end of the DOM Main icefield running up against the Dominion Range mountains.". **Кредит:** Photo: ANSMET/John Schutt. [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnmay26/ProgramNews.cfm)
- т.49 №1 (2026), веб-страница: "Figure 3. ANSMET cache at the DOM Main icefield...". **Кредит:** Photo: ANSMET/Brian Rougeux. [Источник](https://curator.jsc.nasa.gov/antmet/amn/amnmay26/ProgramNews.cfm)

**Самое важное:** спутниковые снимки с пометкой **«Imagery © Maxar»** (т.46 №2, рис. 5; т.49 №1, рис. 1) защищены коммерческим копирайтом, их стоит только ссылать. Фото Роберта Уокера «courtesy of Washington University» (т.27 №1). Изображение КТ «courtesy of J. Friedrich, Fordham Univ.» и рисунок из статьи Wittmann et al. 2011 (т.41 №2). Эталонный спектр из базы RRUFF (т.36 №1). Перепечатка статьи из Geotimes с картой «from Lunar & Planetary Institute» (т.9 №2). Личные фото в мемориальном выпуске т.43 №2 (John Schutt, Ralph Harvey, Robbie Score, Randy Korotev). Фото «ANSMET/Lauren Edgar», «ANSMET/John Schutt», «ANSMET/Brian Rougeux», «courtesy of Dave Mittlefehldt», «Lucy McFadden», «Joe Boyce», «Ryan Zeigler», «Elizabeth Morton and Daniel Glavin».

## Категория C: неясно, лучше не копировать, а ставить ссылку

**Файлы прототипа** (2):
- —, ANSMET collection map page: Map/charts drawn in-browser with D3 (no raster images); basemap from world-atlas@2 countries-50m.json via cdn.jsdeliv…
- —, not referenced by any page: Screenshot of the prototype map page (387 KB PNG)

**Прочее (нет подписи или происхождение неясно)** (12):
- т.18 №1 (1995), с.19: Graphic banner "Announcing a NEW World Wide Web Site!" (Meteorites On Line)
- т.20 №2 (1997), с.2: Photo of Jim Gooding ("Farewell to a Superb Curator / Gooding Leaves NASA") + cartoon "No doubt these shoes belonged …
- т.21 №2 (1998), с.2: Cover image "Mars Meteorite Compendium 1998"; asteroid image ("Asteroids, Comets and Meteorites in the News"); image …
- т.22 №1 (1999), с.2: B/W portrait photo under "Special Invitation" (person not identified in caption)
- т.23 №1 (2000), с.2: Photo: "Picture of meteorite from the arm's camera (spectrometer probe at lower left)"
- т.23 №2 (2000), с.1: Photo: "NOMAD and field team" (front page)
- т.23 №2 (2000), с.2: Small graphic: Earth/Moon/Mars montage (header art)
- т.26 №1 (2003), с.3: Photo: "Blue Man pointing to meteorite"
- т.30 №2 (2007), с.2: Photo: speaker at podium, "Meteoritical Society Meeting, August 2007"
- т.30 №2 (2007), с.2: Photo: "John Schutt with Sir Edmund Hillary in Antarctica"
- т.32 №1 (2009), с.2: Painting reproduction (historical portrait) in ANSMET report
- т.45 №2 (2022), с.1: Chart: oxygen isotope plot (Δ17O vs δ18O; MIL 091004 etc.) next to Day et al. 2017 reference

**Клипарт (компьютер на страницах «Meteorites On-Line», баннеры, мультяшки)** (27):
- т.19 №2 (1996), с.16: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.20 №1 (1997), с.14: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.20 №2 (1997), с.16: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.21 №2 (1998), с.21: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.22 №1 (1999), с.12: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.22 №2 (1999), с.16: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.23 №1 (2000), с.23: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.24 №1 (2001), с.16: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.25 №2 (2002), с.17: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.26 №1 (2003), с.25: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.26 №2 (2003), с.23: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.27 №1 (2004), с.21: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.27 №3 (2004), с.22: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.28 №1 (2005), с.25: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.28 №2 (2005), с.19: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.29 №1 (2006), с.27: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.29 №2 (2006), с.41: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.30 №1 (2007), с.20: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.30 №2 (2007), с.32: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.31 №1 (2008), с.29: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.31 №2 (2008), с.23: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.32 №1 (2009), с.16: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.32 №2 (2009), с.3: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.32 №2 (2009), с.21: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.33 №1 (2010), с.25: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.33 №2 (2010), с.22: Clip-art illustration (computer) on "Meteorites On-Line" page
- т.34 №1 (2011), с.29: Clip-art illustration (computer) on "Meteorites On-Line" page

**Полевые фото ANSMET без кредита (отчёты ANSMET / CWRU / Univ. of Utah)** (52):
- т.22 №2 (1999), с.2: B/W photo: person on snowmobile with sledge, "Upcoming ANSMET Field Season Update"
- т.23 №1 (2000), с.2: Photo: "Nomad deploys arm to rock sample, for analysis" (Nomad robot, ANSMET field report)
- т.23 №1 (2000), с.2: Photo: "Nomad and the field team" (top right)
- т.24 №1 (2001), с.2: Photo: "Ben Bussey enjoys the view from the pinnacles at the top of the Bates North icefield."
- т.24 №2 (2001), с.2: Photo: field team member in cold-weather gear with snowmobile (text: John "Johnny Alpine" Schutt's 21st field season)
- т.25 №2 (2002), с.2: Portrait photo of author (Ralph Harvey, ANSMET) next to field season article
- т.26 №1 (2003), с.2: Portrait photo of Ralph Harvey, ANSMET ("Report on the 2002-2003 Field Season")
- т.26 №1 (2003), с.2: Photo: "Ob Hill near McMurdo, left to right: Kevin Righter, Andreas Weigel, Henning Haack, Ralph Harvey, Rene Martine…
- т.26 №2 (2003), с.1: Photo: "Field photo of LAP 02205" (lunar basalt in the field)
- т.26 №2 (2003), с.2: Photo: field team member with meteorite on ice ("Upcoming ANSMET Field Season")
- т.27 №1 (2004), с.2: Portrait photo of Ralph Harvey, ANSMET (Report on the 2003-2004 ANSMET Season)
- т.27 №1 (2004), с.2: Photos: "Field Team 2003-2004" and "Rene and Oz"
- т.28 №1 (2005), с.2: Photo: "2004-2005 Field Team" (names listed: Shaun Norman, Joe Boyce, ...)
- т.28 №1 (2005), с.3: Photo: "ANSMET Mountaineer John Schutt with new meteorite find (sporting a 'Real Men Collect Meteorites' cap)"
- т.29 №1 (2006), с.2: Photo: "2005-2006 ANSMET field teams" (names listed)
- т.29 №1 (2006), с.3: Photo: "The reconnaissance team's DeWitt camp in the Taylor Valley region, their third camp of the season."
- т.30 №1 (2007), с.1: Field photo: "RBT 04262, the larger of the two shergottites" (with field counter/tag)
- т.30 №1 (2007), с.3: Photo: field team with meteorite on ice (ANSMET 2006-07 report)
- т.30 №1 (2007), с.3: Photo: 2006-07 ANSMET team group photo (names listed; "Not in photo: Matt Genge")
- т.31 №1 (2008), с.3: Photo: "Presumed meteorite enclosed in ice"
- т.31 №2 (2008), с.3: Photo: "Caption Contest" (meteorite pieces in processing cabinet)
- т.32 №1 (2009), с.2: Photo: "View from the flank of Mount Ward, part of the icefield searched in '08-09 season"
- т.32 №1 (2009), с.3: Photos: "The team arrives at Pegasus Field, Antarctica" and "The team collecting a 'very small' meteorite"
- т.32 №2 (2009), с.3: Photo: "Field Photo of DOM 08006" (meteorite with field counter)
- т.33 №1 (2010), с.2: Photo: "The 2009-2010 ANSMET field team enjoying Christmas dinner al fresco" (names listed)
- т.34 №1 (2011), с.3: Photo: "Recon Team: John Schutt, Serena Anoun, Melissa Lane and Stephen Ballou"
- т.34 №1 (2011), с.4: Three ANSMET team photos with names (Systematic Team etc.)
- т.35 №1 (2012), с.2: Field photo: "One of many interesting achondrites that will be part of the MIL 11xxx sample collection." (with field …
- т.35 №1 (2012), с.2: Photo: windy field camp with flags (ANSMET 2011-12 season)
- т.35 №1 (2012), с.3: Group photos with names ("From left to right: Jake Maule, Katie Joy, ..."; "Clockwise from upper left: ...")
- т.35 №2 (2012), с.3: Field photo "MIL 11111" (with field counter, dated 2012/01/15)
- т.36 №2 (2013), с.3: Photo: "Systematic searching on the southern Miller Range icefield"
- т.37 №1 (2014), с.2: Photo: "The reunited 2013-2014 ANSMET field team, finding meteorites" (names listed)
- т.37 №2 (2014), с.4: Photo: "'The Trough' at the foot of Mt. Ward, with 27 meteorite flags in view."
- т.38 №2 (2015), с.3: Photo: "Alex Meshik and Morgan Nunn Martinez collecting a meteorite in the Miller Range, 2013-2014 field season"
- т.39 №1 (2016), с.3: Photo: "Windrows at an icefield in the north Miller Range with flags marking meteorites."
- т.40 №1 (2017), с.7: Photo: "Figure 1. ANSMET team members search for meteorites near their camp at EET."
- т.41 №1 (2018), с.4: Photo: "2017-18 ANSMET team: (l-r) Scott Van Bommel, Jim Karner, ..."
- т.42 №1 (2019), с.3: Photo: "John Schutt at the Beach"
- т.42 №1 (2019), с.3: Photo: team "Elena Dobrica, John McBrine, Paul Scholar, Jim Karner, ... (left to right)"
- т.43 №1 (2020), с.4: Photo: "Figure 1. ANSMET's Nicole Lunning spots a meteorite in a wind-row."
- т.43 №1 (2020), с.4: Photo: "Figure 2. An ANSMET team member heads out to the vast fields of blue ice north of Mt. Ward."
- т.44 №2 (2021), с.2: Photo: "Figure 1. Indoors, absolutely no social distancing, and no masks?!? That was ANSMET life pre-pandemic."
- т.45 №1 (2022), с.3: Photo: "Figure 1. The aptly nicknamed 'Klondike Moraine' at DW..."
- т.45 №2 (2022), с.8: Photo: "Figure 4. Snowmobile sweeps across the vast blue ice at Davis-Ward!"
- т.46 №1 (2023), веб-страница: "Figure 2. Jacob Morgan of science project I-165 gets ready to collect meteorite from the Allan Hills area of Antarct…
- т.46 №2 (2023), веб-страница: "Figure 3. An uphill view of the Davis-Ward icefields."
- т.47 №1 (2024), веб-страница: "Figure 1. The 2023-24 ANSMET team searching through the numerous moraines at DW."
- т.47 №1 (2024), веб-страница: "Figure 2. A chunky meteorite on the blue-ice at DW."
- т.47 №1 (2024), веб-страница: "Figure 3. Lauren, Erin and Daniela taking inventory of the recovered meteorites."
- т.47 №2 (2024), веб-страница: "Figure 1. ANSMET teams from (top left and clockwise) 2010-11, 2023-24, 2014-15, 2019-20, and 2018-19."
- т.48 №1 (2025), веб-страница: "Figure 2. The Dominion Range Main icefield."

**Карты и спутниковые снимки без указанного источника подложки** (11):
- т.25 №2 (2002), с.2: Map: Walcott Névé / Beardmore region icefields (topographic map with Antarctica inset), ANSMET field season preview
- т.26 №2 (2003), с.2: Map: LaPaz icefields / South Pole / McMurdo reconnaissance area map
- т.28 №1 (2005), с.4: Map: "Meteorite Recovery Sites, Transantarctic Mountains, East Antarctica" (satellite base, Antarctica inset)
- т.31 №2 (2008), с.2: Map: satellite image with red dots — GRO (Grosvenor Mtns) dense collection area meteorites
- т.39 №2 (2016), с.2: Map: "Target icefields to be visited during the 2016-17 field season" (satellite base, Shackleton camp)
- т.40 №2 (2017), с.3: Map: "Target icefields for the 2017-18 field season" (satellite base, Shackleton camp)
- т.41 №2 (2018), с.4: Satellite image: "Figure 1. Composite satellite image of the Davis-Ward icefields..."
- т.42 №2 (2019), с.5: Satellite image: "Figure 1. Composite satellite image of the Davis-Ward icefields... Areas that need further searchin…
- т.45 №2 (2022), с.2: Map: "Figure 2: Larkman Nunatak Beardmore Region LL3.8 Chondrites" (aerial/satellite base with green points)
- т.46 №2 (2023), веб-страница: "Figure 4. Progress map of Davis-Ward icefields. Green dots represent meteorite finds..."
- т.47 №2 (2024), веб-страница: "Figure 2. ANSMET tracklogs of one GPS-equipped skidoo over seven search seasons at DW."

**Фото в отчётах Смитсоновского института (без кредита)** (18):
- т.35 №1 (2012), с.3: Portrait photo "Tim Gooding" (Smithsonian report)
- т.35 №2 (2012), с.2: Portrait photo "Sheri Singerling"
- т.36 №1 (2013), с.4: Photo: "Smithsonian post-doc Andrew in Antarctica during the 2012 ANSMET season"
- т.37 №2 (2014), с.3: Portrait photo: Dr. Devin Schrader / Dr. Pamela Salyer joined Smithsonian's Division of Meteorites
- т.37 №2 (2014), с.3: Portrait photo: Dr. Devin Schrader / Dr. Pamela Salyer (Smithsonian)
- т.37 №2 (2014), с.3: Portrait photo: Dr. Devin Schrader / Dr. Pamela Salyer (Smithsonian)
- т.38 №2 (2015), с.4: Photo: "Julie Hoskin, Collections Manager, at Glacier National Park"
- т.39 №1 (2016), с.4: Portrait photo: "Chris Anders, Smithsonian Institution"
- т.39 №2 (2016), с.3: Specimen photo: "Photo of MIL 13013, Iron IAB"
- т.40 №1 (2017), с.8: Portrait photo: "Greg Polley - SI Volunteer"
- т.40 №1 (2017), с.8: Photo: "Cari Corrigan and Tim Rose and the HYPER PROBE"
- т.40 №1 (2017), с.8: Portrait photo: "Doug Ross - SI Volunteer"
- т.40 №2 (2017), с.2: Photo: "The new electron microprobe (JEOL 8530F Hyperprobe) at the Smithsonian Institution"
- т.45 №1 (2022), с.2: Portrait photo "Kelsey Falquero"
- т.45 №2 (2022), с.7: Photo: "Figure 3: New SEM at the Smithsonian Institution"
- т.46 №1 (2023), веб-страница: "Figure 1: Dr. John Christoph as a Peter J. Buck Postdoctoral Fellow in the Department of Mineral Sciences."
- т.48 №1 (2025), веб-страница: "Figure 1. Dr. Zoë Wilbur" (portrait)
- т.48 №2 (2025), веб-страница: "Figure 2. Dr. Moshammat Mijjum" (portrait)

**Личные фото в воспоминаниях (т.43 №2) без кредита** (10):
- т.43 №2 (2020), с.10: Photos: "Figure 10. Bill is welcomed to the Allan Hills Camp" / "Figure 11. And then someone asked where the mail was…
- т.43 №2 (2020), с.11: Photo: "Figure 12" Bill Cassidy portrait in field (contributed remembrance)
- т.43 №2 (2020), с.12: Photo: "Figure 13. Bill with his airplane-crash face on..."
- т.43 №2 (2020), с.13: Photo: "Figure 14. Bill reading 'Vixens of Venus' in 3D while waiting at Beardmore camp... Field season 1988/89"
- т.43 №2 (2020), с.14: Photo: "Figure 15. John Annexstad and Bill Cassidy (... 1985 Bordeaux MetSoc meeting)"
- т.43 №2 (2020), с.15: Photo: "Figure 16. Bill approaching the South Pole Clean Air Station..."
- т.43 №2 (2020), с.15: Photo: "Figure 17. A 1994 workshop organized by John Annexstad, Ludolf Schultz and myself... Nordlingen"
- т.43 №2 (2020), с.16: Photo: "Figure 18. Ludolf Schultz is giving an engaging talk..."
- т.43 №2 (2020), с.17: Photo: "Figure 19. Bill Cassidy walking from a Hercules plane... Beardmore South Camp, December 1986."
- т.43 №2 (2020), с.17: Photo: "Figure 20. Our fancy Christmas tree with most of the 1986-87 expedition members..."

## Как подписывать (рекомендуемые форматы)

Категория A (NASA/JSC):
- `Фото: NASA/JSC, Antarctic Meteorite Newsletter, т. 31, № 1 (2008), с. 4. Источник: <ссылка на PDF#page=4>`
- `Image: NASA Johnson Space Center (Astromaterials Acquisition & Curation Office), Antarctic Meteorite Newsletter vol. 43 no. 2, p. 5 — <URL>`
- Если в подписи указан сотрудник NASA: `Фото: Mark Cintala, JSC/NASA (AMN т.31 №1, с.4)`.
- Логотип NASA («meatball») и эмблемы миссий (например, нашивка STS-107) не используйте как оформление сайта: у NASA свои ограничения на использование символики. Достаточно упомянуть источник ссылкой.

Категория B (сторонний автор):
- Лучше не копировать файл, а дать ссылку: `Фото: John Schutt (photo credit as stated), опубликовано в Antarctic Meteorite Newsletter т.43 №2 (2020), с.3 — <URL>`.
- Если нужно показать саму картинку, сначала получите разрешение автора или владельца и подпишите точно как в оригинале: `Photo: ANSMET/Lauren Edgar`, `Imagery © 2021 Maxar; provided by the Polar Geospatial Center (PGC)`.

Категория C:
- Использовать только как ссылку на страницу NASA: `Иллюстрация из Antarctic Meteorite Newsletter т.X №Y, с.Z (NASA JSC); автор снимка не указан — <URL>`. Для ANSMET-фото можно уточнить автора у ANSMET (Case Western Reserve University / University of Utah). Для фото из отчётов Смитсоновского института — у Smithsonian NMNH.

Для карты на `index.html` (своя графика):
- `Данные: NASA JSC Antarctic Meteorite Collection (curator.jsc.nasa.gov/antmet). Контуры: world-atlas (проверить лицензию исходных данных).`

## Замечания по данным

- т.25 №1 (февраль 2002) в `index.csv`/`dl.txt` указывает на PDF за февраль 2003 (`AntMetfeb03.pdf`): `pdf/v25n1.pdf` побайтно совпадает с `v26n1.pdf`. Настоящего выпуска за февраль 2002 в архиве нет. В CSV изображения засчитаны только для т.26 №1.
- Дубликаты PDF (`ANTARCTIC_…VOL_7/16/19…pdf`, `AMNFall2022.pdf`) идентичны v07n1, v16n3, v19n1 и v45n2 и не учитывались.
- В старых сканах (1978–1998) иллюстрации внутри страницы проверялись по OCR-тексту и миниатюрам. Мелкие картинки там могли быть пропущены.
- Номер страницы в CSV — номер страницы PDF (для ссылки `#page=N`), а не печатный номер.
