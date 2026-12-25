// 원소별 발견자·이름 유래·주요 활용을 한국어와 영어로 정리했습니다.
// 발견 연도는 PubChem이 비워 둔 고대 원소와 예외만 다시 적었습니다.
export type LocalizedText = { ko: string; en: string };

export type ElementFact = {
  discoveredBy: LocalizedText;
  nameOrigin: LocalizedText;
  uses: { ko: string[]; en: string[] };
  discoveryYear?: number | "ancient";
};

export const FACT_SOURCE = "wikipedia-element" as const;

export const elementFactsByNumber: Record<number, ElementFact> = {
  1: {
    discoveredBy: { ko: "헨리 캐번디시 (1766)", en: "Henry Cavendish (1766)" },
    nameOrigin: { ko: "그리스어 'hydro'(물) + 'genes'(만들다)", en: "Greek 'hydro' (water) + 'genes' (forming)" },
    uses: { ko: ["로켓 연료", "암모니아 생산"], en: ["Rocket fuel", "Ammonia production"] },
  },
  2: {
    discoveredBy: { ko: "피에르 장센·노먼 로키어 (1868)", en: "Pierre Janssen and Norman Lockyer (1868)" },
    nameOrigin: { ko: "그리스어 'helios'(태양)", en: "Greek 'helios' (sun)" },
    uses: { ko: ["기구·풍선", "MRI 냉각"], en: ["Balloons", "MRI cooling"] },
  },
  3: {
    discoveredBy: { ko: "요한 아우구스트 아르프베드손 (1817)", en: "Johan August Arfwedson (1817)" },
    nameOrigin: { ko: "그리스어 'lithos'(돌)", en: "Greek 'lithos' (stone)" },
    uses: { ko: ["충전 배터리", "내열 유리"], en: ["Rechargeable batteries", "Heat-resistant glass"] },
  },
  4: {
    discoveredBy: { ko: "루이 니콜라 보클랭 (1798)", en: "Louis-Nicolas Vauquelin (1798)" },
    nameOrigin: { ko: "광물 '베릴'(beryl)에서", en: "From the mineral beryl" },
    uses: { ko: ["항공 합금", "X선 창"], en: ["Aerospace alloys", "X-ray windows"] },
  },
  5: {
    discoveredBy: { ko: "게이뤼삭·테나르 (1808)", en: "Gay-Lussac and Thénard (1808)" },
    nameOrigin: { ko: "아랍어 '부라크'(붕사)", en: "Arabic 'buraq' (borax)" },
    uses: { ko: ["내열 유리", "세제"], en: ["Borosilicate glass", "Detergents"] },
  },
  6: {
    discoveredBy: { ko: "고대부터 알려짐", en: "Known since ancient times" },
    nameOrigin: { ko: "라틴어 'carbo'(숯)", en: "Latin 'carbo' (charcoal)" },
    uses: { ko: ["철강", "흑연 전극"], en: ["Steel making", "Graphite electrodes"] },
    discoveryYear: "ancient",
  },
  7: {
    discoveredBy: { ko: "대니얼 러더퍼드 (1772)", en: "Daniel Rutherford (1772)" },
    nameOrigin: { ko: "그리스어 'nitron genes'(초석을 만든다)", en: "Greek 'nitron genes' (saltpetre forming)" },
    uses: { ko: ["비료", "식품 포장 가스"], en: ["Fertilizer", "Food packaging gas"] },
  },
  8: {
    discoveredBy: { ko: "카를 빌헬름 셸레 (1771)", en: "Carl Wilhelm Scheele (1771)" },
    nameOrigin: { ko: "그리스어 'oxys genes'(산을 만든다)", en: "Greek 'oxys genes' (acid forming)" },
    uses: { ko: ["의료용 산소", "제강"], en: ["Medical oxygen", "Steel making"] },
  },
  9: {
    discoveredBy: { ko: "앙리 무아상 (1886)", en: "Henri Moissan (1886)" },
    nameOrigin: { ko: "라틴어 'fluere'(흐르다)", en: "Latin 'fluere' (to flow)" },
    uses: { ko: ["치약", "코팅제"], en: ["Toothpaste", "Non-stick coatings"] },
  },
  10: {
    discoveredBy: { ko: "윌리엄 램지·모리스 트래버스 (1898)", en: "William Ramsay and Morris Travers (1898)" },
    nameOrigin: { ko: "그리스어 'neos'(새로운)", en: "Greek 'neos' (new)" },
    uses: { ko: ["네온 사인", "레이저"], en: ["Neon signs", "Lasers"] },
  },
  11: {
    discoveredBy: { ko: "험프리 데이비 (1807)", en: "Humphry Davy (1807)" },
    nameOrigin: { ko: "영어 'soda', 라틴어 'natrium'", en: "English 'soda', Latin 'natrium'" },
    uses: { ko: ["가로등", "소금·비누"], en: ["Street lamps", "Salt and soap"] },
  },
  12: {
    discoveredBy: { ko: "험프리 데이비 (1808)", en: "Humphry Davy (1808)" },
    nameOrigin: { ko: "그리스 지명 '마그네시아'", en: "From Magnesia, Greece" },
    uses: { ko: ["경량 합금", "불꽃제"], en: ["Light alloys", "Fireworks"] },
  },
  13: {
    discoveredBy: { ko: "한스 크리스티안 외르스테드 (1825)", en: "Hans Christian Ørsted (1825)" },
    nameOrigin: { ko: "라틴어 'alumen'(명반)", en: "Latin 'alumen' (alum)" },
    uses: { ko: ["항공기·포일", "전선"], en: ["Aircraft and foil", "Power lines"] },
    discoveryYear: 1825,
  },
  14: {
    discoveredBy: { ko: "옌스 야코브 베르셀리우스 (1824)", en: "Jöns Jacob Berzelius (1824)" },
    nameOrigin: { ko: "라틴어 'silex'(부싯돌)", en: "Latin 'silex' (flint)" },
    uses: { ko: ["반도체 칩", "태양 전지"], en: ["Computer chips", "Solar cells"] },
  },
  15: {
    discoveredBy: { ko: "헤닝 브란트 (1669)", en: "Hennig Brand (1669)" },
    nameOrigin: { ko: "그리스어 'phosphoros'(빛을 내는 것)", en: "Greek 'phosphoros' (light bearer)" },
    uses: { ko: ["비료", "성냥"], en: ["Fertilizer", "Matches"] },
  },
  16: {
    discoveredBy: { ko: "고대부터 알려짐", en: "Known since ancient times" },
    nameOrigin: { ko: "라틴어 'sulpur'", en: "Latin 'sulpur'" },
    uses: { ko: ["황산", "고무 가공"], en: ["Sulfuric acid", "Vulcanized rubber"] },
    discoveryYear: "ancient",
  },
  17: {
    discoveredBy: { ko: "카를 빌헬름 셸레 (1774)", en: "Carl Wilhelm Scheele (1774)" },
    nameOrigin: { ko: "그리스어 'chloros'(연한 녹색)", en: "Greek 'chloros' (pale green)" },
    uses: { ko: ["수돗물 소독", "PVC 플라스틱"], en: ["Water treatment", "PVC plastic"] },
  },
  18: {
    discoveredBy: { ko: "레일리 경·윌리엄 램지 (1894)", en: "Lord Rayleigh and William Ramsay (1894)" },
    nameOrigin: { ko: "그리스어 'argos'(게으른)", en: "Greek 'argos' (lazy)" },
    uses: { ko: ["용접 보호 가스", "백열 전구"], en: ["Welding shield gas", "Light bulbs"] },
  },
  19: {
    discoveredBy: { ko: "험프리 데이비 (1807)", en: "Humphry Davy (1807)" },
    nameOrigin: { ko: "영어 'potash', 라틴어 'kalium'", en: "English 'potash', Latin 'kalium'" },
    uses: { ko: ["비료", "신경·근육 기능"], en: ["Fertilizer", "Nerve and muscle function"] },
  },
  20: {
    discoveredBy: { ko: "험프리 데이비 (1808)", en: "Humphry Davy (1808)" },
    nameOrigin: { ko: "라틴어 'calx'(석회)", en: "Latin 'calx' (lime)" },
    uses: { ko: ["시멘트", "뼈와 치아"], en: ["Cement", "Bones and teeth"] },
    discoveryYear: 1808,
  },
  21: {
    discoveredBy: { ko: "라르스 프레드리크 닐손 (1879)", en: "Lars Fredrik Nilson (1879)" },
    nameOrigin: { ko: "라틴어 'Scandia'(스칸디나비아)", en: "Latin 'Scandia' (Scandinavia)" },
    uses: { ko: ["항공 합금", "자전거 프레임"], en: ["Aerospace alloys", "Bike frames"] },
  },
  22: {
    discoveredBy: { ko: "윌리엄 그레고어 (1791)", en: "William Gregor (1791)" },
    nameOrigin: { ko: "그리스 신화의 티탄", en: "The Titans of Greek myth" },
    uses: { ko: ["제트 엔진", "인공 관절"], en: ["Jet engines", "Implants"] },
  },
  23: {
    discoveredBy: { ko: "안드레스 마누엘 델 리오 (1801)", en: "Andrés Manuel del Río (1801)" },
    nameOrigin: { ko: "북유럽 여신 '바나디스'", en: "The Norse goddess Vanadis" },
    uses: { ko: ["강철 합금", "촉매"], en: ["Strong steel alloys", "Catalysts"] },
  },
  24: {
    discoveredBy: { ko: "루이 니콜라 보클랭 (1797)", en: "Louis-Nicolas Vauquelin (1797)" },
    nameOrigin: { ko: "그리스어 'chroma'(색)", en: "Greek 'chroma' (color)" },
    uses: { ko: ["스테인리스강", "크롬 도금"], en: ["Stainless steel", "Chrome plating"] },
  },
  25: {
    discoveredBy: { ko: "요한 고틀리브 간 (1774)", en: "Johan Gottlieb Gahn (1774)" },
    nameOrigin: { ko: "라틴어 'magnes'(자석)", en: "Latin 'magnes' (magnet)" },
    uses: { ko: ["제강", "건전지"], en: ["Steel making", "Batteries"] },
  },
  26: {
    discoveredBy: { ko: "고대부터 알려짐", en: "Known since ancient times" },
    nameOrigin: { ko: "라틴어 'ferrum'(철)", en: "Latin 'ferrum' (iron)" },
    uses: { ko: ["철강·건축", "헤모글로빈"], en: ["Steel and building", "Hemoglobin"] },
    discoveryYear: "ancient",
  },
  27: {
    discoveredBy: { ko: "게오르그 브란트 (1735)", en: "Georg Brandt (1735)" },
    nameOrigin: { ko: "독일어 'kobold'(요정)", en: "German 'kobold' (goblin)" },
    uses: { ko: ["배터리 양극", "청색 안료"], en: ["Battery cathodes", "Blue pigment"] },
  },
  28: {
    discoveredBy: { ko: "악셀 프레드리크 크론스테트 (1751)", en: "Axel Fredrik Cronstedt (1751)" },
    nameOrigin: { ko: "독일어 'kupfernickel'(가짜 구리)", en: "German 'kupfernickel' (false copper)" },
    uses: { ko: ["스테인리스강", "동전·배터리"], en: ["Stainless steel", "Coins and batteries"] },
  },
  29: {
    discoveredBy: { ko: "고대부터 알려짐", en: "Known since ancient times" },
    nameOrigin: { ko: "라틴어 'cuprum'(키프로스섬)", en: "Latin 'cuprum' (Cyprus)" },
    uses: { ko: ["전기 배선", "배관"], en: ["Electrical wiring", "Plumbing"] },
    discoveryYear: "ancient",
  },
  30: {
    discoveredBy: { ko: "안드레아스 마르그라프 (1746)", en: "Andreas Marggraf (1746)" },
    nameOrigin: { ko: "독일어 'zink'", en: "German 'zink'" },
    uses: { ko: ["철 도금", "황동"], en: ["Galvanizing steel", "Brass"] },
  },

  31: {
    discoveredBy: { ko: "폴 에밀 르콕 드 부아보드랑 (1875)", en: "Paul-Émile Lecoq de Boisbaudran (1875)" },
    nameOrigin: { ko: "라틴어 'Gallia'(프랑스)", en: "Latin 'Gallia' (France)" },
    uses: { ko: ["LED", "태양 전지"], en: ["LEDs", "Solar cells"] },
  },
  32: {
    discoveredBy: { ko: "클레멘스 빙클러 (1886)", en: "Clemens Winkler (1886)" },
    nameOrigin: { ko: "라틴어 'Germania'(독일)", en: "Latin 'Germania' (Germany)" },
    uses: { ko: ["광섬유", "적외선 렌즈"], en: ["Fiber optics", "Infrared lenses"] },
  },
  33: {
    discoveredBy: { ko: "알베르투스 마그누스 (1250년경)", en: "Albertus Magnus (about 1250)" },
    nameOrigin: { ko: "그리스어 'arsenikon'", en: "Greek 'arsenikon'" },
    uses: { ko: ["반도체", "목재 방부제"], en: ["Semiconductors", "Wood preservative"] },
    discoveryYear: 1250,
  },
  34: {
    discoveredBy: { ko: "옌스 야코브 베르셀리우스 (1817)", en: "Jöns Jacob Berzelius (1817)" },
    nameOrigin: { ko: "그리스어 'selene'(달)", en: "Greek 'selene' (moon)" },
    uses: { ko: ["복사기", "유리 착색"], en: ["Photocopiers", "Glass making"] },
  },
  35: {
    discoveredBy: { ko: "앙투안 제롬 발라르 (1826)", en: "Antoine Jérôme Balard (1826)" },
    nameOrigin: { ko: "그리스어 'bromos'(악취)", en: "Greek 'bromos' (stench)" },
    uses: { ko: ["난연제", "사진 필름"], en: ["Flame retardants", "Photo film"] },
  },
  36: {
    discoveredBy: { ko: "윌리엄 램지·모리스 트래버스 (1898)", en: "William Ramsay and Morris Travers (1898)" },
    nameOrigin: { ko: "그리스어 'kryptos'(숨은)", en: "Greek 'kryptos' (hidden)" },
    uses: { ko: ["고효율 램프", "레이저"], en: ["High-performance lamps", "Lasers"] },
  },
  37: {
    discoveredBy: { ko: "분젠·키르히호프 (1861)", en: "Bunsen and Kirchhoff (1861)" },
    nameOrigin: { ko: "라틴어 'rubidus'(진한 빨강)", en: "Latin 'rubidus' (deep red)" },
    uses: { ko: ["원자 시계", "연구"], en: ["Atomic clocks", "Research"] },
  },
  38: {
    discoveredBy: { ko: "애들레이어 크로퍼드 (1790)", en: "Adair Crawford (1790)" },
    nameOrigin: { ko: "스코틀랜드 지명 '스트론티언'", en: "Strontian, a village in Scotland" },
    uses: { ko: ["빨간 불꽃", "축광 도료"], en: ["Red fireworks", "Glow paint"] },
    discoveryYear: 1790,
  },
  39: {
    discoveredBy: { ko: "요한 가돌린 (1794)", en: "Johan Gadolin (1794)" },
    nameOrigin: { ko: "스웨덴 마을 '위테르비'", en: "Ytterby, a village in Sweden" },
    uses: { ko: ["LED", "초전도체"], en: ["LEDs", "Superconductors"] },
  },
  40: {
    discoveredBy: { ko: "마르틴 하인리히 클라프로트 (1789)", en: "Martin Heinrich Klaproth (1789)" },
    nameOrigin: { ko: "페르시아어 'zargun'(금빛)", en: "Persian 'zargun' (gold-like)" },
    uses: { ko: ["핵연료 피복", "세라믹"], en: ["Nuclear fuel cladding", "Ceramics"] },
  },
  41: {
    discoveredBy: { ko: "찰스 해칫 (1801)", en: "Charles Hatchett (1801)" },
    nameOrigin: { ko: "그리스 신화의 니오베", en: "Niobe of Greek myth" },
    uses: { ko: ["초전도 자석", "강철"], en: ["Superconducting magnets", "Steel"] },
  },
  42: {
    discoveredBy: { ko: "카를 빌헬름 셸레 (1778)", en: "Carl Wilhelm Scheele (1778)" },
    nameOrigin: { ko: "그리스어 'molybdos'(납)", en: "Greek 'molybdos' (lead)" },
    uses: { ko: ["고강도 강철", "윤활제"], en: ["Strong steel", "Lubricants"] },
  },
  43: {
    discoveredBy: { ko: "페리에·세그레 (1937)", en: "Carlo Perrier and Emilio Segrè (1937)" },
    nameOrigin: { ko: "그리스어 'technetos'(인공의)", en: "Greek 'technetos' (artificial)" },
    uses: { ko: ["의료 영상", "연구"], en: ["Medical imaging", "Research"] },
  },
  44: {
    discoveredBy: { ko: "카를 클라우스 (1844)", en: "Karl Klaus (1844)" },
    nameOrigin: { ko: "라틴어 'Ruthenia'(러시아)", en: "Latin 'Ruthenia' (Russia)" },
    uses: { ko: ["전자 접점", "촉매"], en: ["Electrical contacts", "Catalysts"] },
  },
  45: {
    discoveredBy: { ko: "윌리엄 월러스턴 (1804)", en: "William Wollaston (1804)" },
    nameOrigin: { ko: "그리스어 'rhodon'(장미)", en: "Greek 'rhodon' (rose)" },
    uses: { ko: ["자동차 촉매", "장신구 도금"], en: ["Catalytic converters", "Jewelry plating"] },
  },
  46: {
    discoveredBy: { ko: "윌리엄 월러스턴 (1802)", en: "William Wollaston (1802)" },
    nameOrigin: { ko: "소행성 '팔라스'에서", en: "From the asteroid Pallas" },
    uses: { ko: ["자동차 촉매", "전자 부품"], en: ["Catalytic converters", "Electronics"] },
  },
  47: {
    discoveredBy: { ko: "고대부터 알려짐", en: "Known since ancient times" },
    nameOrigin: { ko: "라틴어 'argentum'(은)", en: "Latin 'argentum' (silver)" },
    uses: { ko: ["장신구", "전자·거울"], en: ["Jewelry", "Electronics and mirrors"] },
    discoveryYear: "ancient",
  },
  48: {
    discoveredBy: { ko: "프리드리히 슈트로마이어 (1817)", en: "Friedrich Stromeyer (1817)" },
    nameOrigin: { ko: "라틴어 'cadmia'(아연 광석)", en: "Latin 'cadmia' (zinc ore)" },
    uses: { ko: ["충전 배터리", "안료"], en: ["Rechargeable batteries", "Pigments"] },
  },
  49: {
    discoveredBy: { ko: "라이히·리히터 (1863)", en: "Ferdinand Reich and Hieronymous Richter (1863)" },
    nameOrigin: { ko: "스펙트럼의 남색 선(indigo)에서", en: "From the indigo line in its spectrum" },
    uses: { ko: ["터치스크린", "솔더"], en: ["Touchscreens", "Solders"] },
  },
  50: {
    discoveredBy: { ko: "고대부터 알려짐", en: "Known since ancient times" },
    nameOrigin: { ko: "라틴어 'stannum'(주석)", en: "Latin 'stannum' (tin)" },
    uses: { ko: ["솔더", "주석 캔"], en: ["Solder", "Tin cans"] },
    discoveryYear: "ancient",
  },
  51: {
    discoveredBy: { ko: "고대부터 알려짐", en: "Known since ancient times" },
    nameOrigin: { ko: "라틴어 'stibium', 그리스어 'anti-monos'", en: "Latin 'stibium', Greek 'anti-monos'" },
    uses: { ko: ["난연제", "납 합금"], en: ["Flame retardants", "Lead alloys"] },
    discoveryYear: "ancient",
  },
  52: {
    discoveredBy: { ko: "프란츠 요제프 뮐러 (1782)", en: "Franz-Joseph Müller (1782)" },
    nameOrigin: { ko: "라틴어 'tellus'(땅)", en: "Latin 'tellus' (earth)" },
    uses: { ko: ["태양 전지", "합금"], en: ["Solar panels", "Alloys"] },
  },
  53: {
    discoveredBy: { ko: "베르나르 쿠르투아 (1811)", en: "Bernard Courtois (1811)" },
    nameOrigin: { ko: "그리스어 'iodes'(보랏빛)", en: "Greek 'iodes' (violet)" },
    uses: { ko: ["소독제", "요오드 소금"], en: ["Antiseptics", "Iodized salt"] },
  },
  54: {
    discoveredBy: { ko: "윌리엄 램지·모리스 트래버스 (1898)", en: "William Ramsay and Morris Travers (1898)" },
    nameOrigin: { ko: "그리스어 'xenon'(낯선 것)", en: "Greek 'xenon' (stranger)" },
    uses: { ko: ["자동차 헤드램프", "마취"], en: ["Car headlights", "Anesthesia"] },
  },
  55: {
    discoveredBy: { ko: "분젠·키르히호프 (1860)", en: "Bunsen and Kirchhoff (1860)" },
    nameOrigin: { ko: "라틴어 'caesius'(하늘색)", en: "Latin 'caesius' (sky blue)" },
    uses: { ko: ["원자 시계", "시추 용액"], en: ["Atomic clocks", "Drilling fluid"] },
  },
  56: {
    discoveredBy: { ko: "카를 빌헬름 셸레 (1772)", en: "Carl Wilhelm Scheele (1772)" },
    nameOrigin: { ko: "그리스어 'barys'(무거운)", en: "Greek 'barys' (heavy)" },
    uses: { ko: ["X선 조영제", "유리"], en: ["X-ray contrast", "Glass"] },
    discoveryYear: 1772,
  },
  57: {
    discoveredBy: { ko: "카를 구스타프 모산데르 (1839)", en: "Carl Gustaf Mosander (1839)" },
    nameOrigin: { ko: "그리스어 'lanthanein'(숨어 있다)", en: "Greek 'lanthanein' (to lie hidden)" },
    uses: { ko: ["카메라 렌즈", "배터리"], en: ["Camera lenses", "Batteries"] },
  },
  58: {
    discoveredBy: { ko: "베르셀리우스·히싱어 (1803)", en: "Berzelius and Hisinger (1803)" },
    nameOrigin: { ko: "소행성 '케레스'에서", en: "From the asteroid Ceres" },
    uses: { ko: ["유리 연마", "자기 세척 오븐"], en: ["Glass polishing", "Self-cleaning ovens"] },
  },
  59: {
    discoveredBy: { ko: "카를 아우어 폰 벨스바흐 (1885)", en: "Carl Auer von Welsbach (1885)" },
    nameOrigin: { ko: "그리스어 'prasios didymos'(초록 쌍둥이)", en: "Greek 'prasios didymos' (green twin)" },
    uses: { ko: ["자석", "항공기 엔진"], en: ["Magnets", "Aircraft engines"] },
  },
  60: {
    discoveredBy: { ko: "카를 아우어 폰 벨스바흐 (1885)", en: "Carl Auer von Welsbach (1885)" },
    nameOrigin: { ko: "그리스어 'neos didymos'(새 쌍둥이)", en: "Greek 'neos didymos' (new twin)" },
    uses: { ko: ["강력 자석", "레이저"], en: ["Strong magnets", "Lasers"] },
  },

  61: {
    discoveredBy: { ko: "마린스키·글렌데닌·코리엘 (1945)", en: "Marinsky, Glendenin and Coryell (1945)" },
    nameOrigin: { ko: "그리스 신화의 프로메테우스", en: "Prometheus of Greek myth" },
    uses: { ko: ["핵 배터리", "두께 측정기"], en: ["Nuclear batteries", "Thickness gauges"] },
  },
  62: {
    discoveredBy: { ko: "폴 에밀 르콕 드 부아보드랑 (1879)", en: "Paul-Émile Lecoq de Boisbaudran (1879)" },
    nameOrigin: { ko: "광물 '사마르스카이트'에서", en: "From the mineral samarskite" },
    uses: { ko: ["자석", "원자로 제어봉"], en: ["Magnets", "Reactor control rods"] },
  },
  63: {
    discoveredBy: { ko: "외젠 아나톨 드마르세 (1901)", en: "Eugène-Anatole Demarçay (1901)" },
    nameOrigin: { ko: "유럽(Europe)에서", en: "From Europe" },
    uses: { ko: ["적색 형광체", "지폐 위조 방지"], en: ["Red phosphors", "Banknote security"] },
  },
  64: {
    discoveredBy: { ko: "장 샤를 갈리사르 드 마리냐크 (1880)", en: "Jean Charles Galissard de Marignac (1880)" },
    nameOrigin: { ko: "화학자 '요한 가돌린'에서", en: "Named after Johan Gadolin" },
    uses: { ko: ["MRI 조영제", "자석"], en: ["MRI contrast", "Magnets"] },
  },
  65: {
    discoveredBy: { ko: "카를 구스타프 모산데르 (1843)", en: "Carl Gustaf Mosander (1843)" },
    nameOrigin: { ko: "스웨덴 마을 '위테르비'", en: "Ytterby, a village in Sweden" },
    uses: { ko: ["녹색 형광체", "센서"], en: ["Green phosphors", "Sensors"] },
  },
  66: {
    discoveredBy: { ko: "폴 에밀 르콕 드 부아보드랑 (1886)", en: "Paul-Émile Lecoq de Boisbaudran (1886)" },
    nameOrigin: { ko: "그리스어 'dysprositos'(얻기 어려운)", en: "Greek 'dysprositos' (hard to get)" },
    uses: { ko: ["전기차 모터 자석", "레이저"], en: ["EV motor magnets", "Lasers"] },
  },
  67: {
    discoveredBy: { ko: "클레베·소레 (1878)", en: "Per Teodor Cleve and Jacques-Louis Soret (1878)" },
    nameOrigin: { ko: "라틴어 'Holmia'(스톡홀름)", en: "Latin 'Holmia' (Stockholm)" },
    uses: { ko: ["레이저 수술", "자석"], en: ["Laser surgery", "Magnets"] },
  },
  68: {
    discoveredBy: { ko: "카를 구스타프 모산데르 (1843)", en: "Carl Gustaf Mosander (1843)" },
    nameOrigin: { ko: "스웨덴 마을 '위테르비'", en: "Ytterby, a village in Sweden" },
    uses: { ko: ["광섬유 증폭기", "분홍 유리"], en: ["Fiber-optic amplifiers", "Pink glass"] },
  },
  69: {
    discoveredBy: { ko: "페르 테오도르 클레베 (1879)", en: "Per Teodor Cleve (1879)" },
    nameOrigin: { ko: "북쪽 땅 '툴레'(Thule)에서", en: "From Thule, the far north" },
    uses: { ko: ["휴대용 X선", "레이저"], en: ["Portable X-ray sources", "Lasers"] },
  },
  70: {
    discoveredBy: { ko: "장 샤를 갈리사르 드 마리냐크 (1878)", en: "Jean Charles Galissard de Marignac (1878)" },
    nameOrigin: { ko: "스웨덴 마을 '위테르비'", en: "Ytterby, a village in Sweden" },
    uses: { ko: ["원자 시계", "광섬유 레이저"], en: ["Atomic clocks", "Fiber lasers"] },
  },
  71: {
    discoveredBy: { ko: "조르주 위르뱅·폰 벨스바흐 (1907)", en: "Georges Urbain and Carl Auer von Welsbach (1907)" },
    nameOrigin: { ko: "라틴어 'Lutetia'(파리)", en: "Latin 'Lutetia' (Paris)" },
    uses: { ko: ["PET 스캐너", "촉매"], en: ["PET scanners", "Catalysts"] },
  },
  72: {
    discoveredBy: { ko: "코스터·헤베시 (1923)", en: "Dirk Coster and George de Hevesy (1923)" },
    nameOrigin: { ko: "라틴어 'Hafnia'(코펜하겐)", en: "Latin 'Hafnia' (Copenhagen)" },
    uses: { ko: ["원자로 제어봉", "반도체 절연막"], en: ["Reactor control rods", "Chip insulation layers"] },
  },
  73: {
    discoveredBy: { ko: "안데르스 구스타프 에케베리 (1802)", en: "Anders Gustaf Ekeberg (1802)" },
    nameOrigin: { ko: "그리스 신화의 탄탈로스", en: "Tantalus of Greek myth" },
    uses: { ko: ["휴대폰 축전기", "수술용 임플란트"], en: ["Phone capacitors", "Surgical implants"] },
  },
  74: {
    discoveredBy: { ko: "페르베르 형제 (1783)", en: "Juan José and Fausto Elhuyar (1783)" },
    nameOrigin: { ko: "스웨덴어 'tung sten'(무거운 돌)", en: "Swedish 'tung sten' (heavy stone)" },
    uses: { ko: ["절삭 공구", "전구 필라멘트"], en: ["Cutting tools", "Bulb filaments"] },
  },
  75: {
    discoveredBy: { ko: "노닥·타케·베르크 (1925)", en: "Noddack, Tacke and Berg (1925)" },
    nameOrigin: { ko: "라틴어 'Rhenus'(라인강)", en: "Latin 'Rhenus' (the Rhine)" },
    uses: { ko: ["제트 엔진 합금", "촉매"], en: ["Jet engine alloys", "Catalysts"] },
  },
  76: {
    discoveredBy: { ko: "스미스슨 테넌트 (1803)", en: "Smithson Tennant (1803)" },
    nameOrigin: { ko: "그리스어 'osme'(냄새)", en: "Greek 'osme' (smell)" },
    uses: { ko: ["만년필 펜촉", "전기 접점"], en: ["Fountain pen tips", "Electrical contacts"] },
  },
  77: {
    discoveredBy: { ko: "스미스슨 테넌트 (1803)", en: "Smithson Tennant (1803)" },
    nameOrigin: { ko: "라틴어 'iris'(무지개)", en: "Latin 'iris' (rainbow)" },
    uses: { ko: ["스파크 플러그", "펜촉"], en: ["Spark plugs", "Pen tips"] },
  },
  78: {
    discoveredBy: { ko: "안토니오 데 울로아 (1735)", en: "Antonio de Ulloa (1735)" },
    nameOrigin: { ko: "스페인어 'platina'(작은 은)", en: "Spanish 'platina' (little silver)" },
    uses: { ko: ["자동차 촉매", "장신구"], en: ["Catalytic converters", "Jewelry"] },
  },
  79: {
    discoveredBy: { ko: "고대부터 알려짐", en: "Known since ancient times" },
    nameOrigin: { ko: "라틴어 'aurum'(금)", en: "Latin 'aurum' (gold)" },
    uses: { ko: ["장신구", "전자 접점"], en: ["Jewelry", "Electronics contacts"] },
    discoveryYear: "ancient",
  },
  80: {
    discoveredBy: { ko: "고대부터 알려짐", en: "Known since ancient times" },
    nameOrigin: { ko: "라틴어 'hydrargyrum'(액체 은)", en: "Latin 'hydrargyrum' (liquid silver)" },
    uses: { ko: ["형광등", "온도계"], en: ["Fluorescent lamps", "Thermometers"] },
    discoveryYear: "ancient",
  },
  81: {
    discoveredBy: { ko: "윌리엄 크룩스 (1861)", en: "William Crookes (1861)" },
    nameOrigin: { ko: "그리스어 'thallos'(푸른 새싹)", en: "Greek 'thallos' (green shoot)" },
    uses: { ko: ["적외선 검출기", "특수 유리"], en: ["Infrared detectors", "Specialty glass"] },
  },
  82: {
    discoveredBy: { ko: "고대부터 알려짐", en: "Known since ancient times" },
    nameOrigin: { ko: "라틴어 'plumbum'(납)", en: "Latin 'plumbum' (lead)" },
    uses: { ko: ["자동차 배터리", "방사선 차폐"], en: ["Car batteries", "Radiation shielding"] },
    discoveryYear: "ancient",
  },
  83: {
    discoveredBy: { ko: "클로드 프랑수아 조프루아 (1753)", en: "Claude François Geoffroy (1753)" },
    nameOrigin: { ko: "독일어 'wismut'(희고 덩어리진 금속)", en: "German 'wismut' (white mass)" },
    uses: { ko: ["위장약", "저융점 합금"], en: ["Stomach medicine", "Low-melt alloys"] },
  },
  84: {
    discoveredBy: { ko: "마리·피에르 퀴리 (1898)", en: "Marie and Pierre Curie (1898)" },
    nameOrigin: { ko: "조국 '폴란드'(Poland)에서", en: "From Poland, Marie Curie's homeland" },
    uses: { ko: ["정전기 제거", "우주선 열원"], en: ["Antistatic brushes", "Space heat sources"] },
  },
  85: {
    discoveredBy: { ko: "코슨·매켄지·세그레 (1940)", en: "Corson, MacKenzie and Segrè (1940)" },
    nameOrigin: { ko: "그리스어 'astatos'(불안정한)", en: "Greek 'astatos' (unstable)" },
    uses: { ko: ["연구", "표적 암 치료"], en: ["Research", "Targeted cancer therapy"] },
  },
  86: {
    discoveredBy: { ko: "프리드리히 에른스트 도른 (1900)", en: "Friedrich Ernst Dorn (1900)" },
    nameOrigin: { ko: "'라듐'에서 나오는 기체", en: "The gas that comes from radium" },
    uses: { ko: ["연구", "지질 추적"], en: ["Research", "Geology tracing"] },
  },
  87: {
    discoveredBy: { ko: "마르게리트 페레 (1939)", en: "Marguerite Perey (1939)" },
    nameOrigin: { ko: "조국 '프랑스'(France)에서", en: "From France" },
    uses: { ko: ["연구용"], en: ["Research only"] },
  },
  88: {
    discoveredBy: { ko: "마리·피에르 퀴리 (1898)", en: "Marie and Pierre Curie (1898)" },
    nameOrigin: { ko: "라틴어 'radius'(빛줄기)", en: "Latin 'radius' (ray)" },
    uses: { ko: ["초기 암 치료", "연구"], en: ["Early cancer therapy", "Research"] },
  },
  89: {
    discoveredBy: { ko: "앙드레루이 드비에른 (1899)", en: "André-Louis Debierne (1899)" },
    nameOrigin: { ko: "그리스어 'aktis'(빛줄기)", en: "Greek 'aktis' (ray)" },
    uses: { ko: ["연구", "중성자 발생원"], en: ["Research", "Neutron sources"] },
  },
  90: {
    discoveredBy: { ko: "옌스 야코브 베르셀리우스 (1829)", en: "Jöns Jacob Berzelius (1829)" },
    nameOrigin: { ko: "북유럽 신 '토르'에서", en: "Thor of Norse myth" },
    uses: { ko: ["가스 맨틀", "핵연료 연구"], en: ["Gas mantles", "Nuclear fuel research"] },
  },

  91: {
    discoveredBy: { ko: "하恩·마이트너 (1913)", en: "Otto Hahn and Lise Meitner (1913)" },
    nameOrigin: { ko: "그리스어 'protos'(첫째) + 악티늄", en: "Greek 'protos' (first) + actinium" },
    uses: { ko: ["연구", "연대 측정"], en: ["Research", "Dating"] },
  },
  92: {
    discoveredBy: { ko: "마르틴 하인리히 클라프로트 (1789)", en: "Martin Heinrich Klaproth (1789)" },
    nameOrigin: { ko: "행성 '천왕성'(Uranus)에서", en: "From the planet Uranus" },
    uses: { ko: ["원자력 발전", "잠수함 연료"], en: ["Nuclear power", "Submarine fuel"] },
  },
  93: {
    discoveredBy: { ko: "맥밀런·아벨슨 (1940)", en: "Edwin McMillan and Philip Abelson (1940)" },
    nameOrigin: { ko: "행성 '해왕성'(Neptune)에서", en: "From the planet Neptune" },
    uses: { ko: ["중성자 검출기"], en: ["Neutron detectors"] },
  },
  94: {
    discoveredBy: { ko: "시보그 팀 (1940)", en: "Glenn Seaborg and co-workers (1940)" },
    nameOrigin: { ko: "왜소행성 '명왕성'(Pluto)에서", en: "From the dwarf planet Pluto" },
    uses: { ko: ["우주 탐사선 전원", "원자력"], en: ["Space probe power", "Nuclear power"] },
  },
  95: {
    discoveredBy: { ko: "시보그 팀 (1944)", en: "Glenn Seaborg and co-workers (1944)" },
    nameOrigin: { ko: "아메리카 대륙에서", en: "From the Americas" },
    uses: { ko: ["연기 감지기"], en: ["Smoke detectors"] },
  },
  96: {
    discoveredBy: { ko: "시보그 팀 (1944)", en: "Glenn Seaborg and co-workers (1944)" },
    nameOrigin: { ko: "퀴리 부부의 이름에서", en: "Named for the Curies" },
    uses: { ko: ["우주 전원", "X선 분석기"], en: ["Space power sources", "X-ray spectrometers"] },
  },
  97: {
    discoveredBy: { ko: "시보그 팀 (1949)", en: "Glenn Seaborg and co-workers (1949)" },
    nameOrigin: { ko: "미국 버클리(Berkeley)에서", en: "From Berkeley, California" },
    uses: { ko: ["연구용"], en: ["Research only"] },
  },
  98: {
    discoveredBy: { ko: "시보그 팀 (1950)", en: "Glenn Seaborg and co-workers (1950)" },
    nameOrigin: { ko: "미국 캘리포니아(California)에서", en: "From California" },
    uses: { ko: ["중성자 발생원", "암 치료"], en: ["Neutron sources", "Cancer therapy"] },
  },
  99: {
    discoveredBy: { ko: "기오르소 팀 (1952)", en: "Albert Ghiorso and co-workers (1952)" },
    nameOrigin: { ko: "알베르트 아인슈타인에서", en: "Named for Albert Einstein" },
    uses: { ko: ["연구용"], en: ["Research only"] },
  },
  100: {
    discoveredBy: { ko: "기오르소 팀 (1952)", en: "Albert Ghiorso and co-workers (1952)" },
    nameOrigin: { ko: "엔리코 페르미에서", en: "Named for Enrico Fermi" },
    uses: { ko: ["연구용"], en: ["Research only"] },
  },
  101: {
    discoveredBy: { ko: "기오르소 팀 (1955)", en: "Albert Ghiorso and co-workers (1955)" },
    nameOrigin: { ko: "드미트리 멘델레예프에서", en: "Named for Dmitri Mendeleev" },
    uses: { ko: ["연구용"], en: ["Research only"] },
  },
  102: {
    discoveredBy: { ko: "노벨 연구소 (1966)", en: "Nobel Institute team (1966)" },
    nameOrigin: { ko: "알프레드 노벨에서", en: "Named for Alfred Nobel" },
    uses: { ko: ["연구용"], en: ["Research only"] },
  },
  103: {
    discoveredBy: { ko: "기오르소 팀 (1961)", en: "Albert Ghiorso and co-workers (1961)" },
    nameOrigin: { ko: "어니스트 로런스에서", en: "Named for Ernest Lawrence" },
    uses: { ko: ["연구용"], en: ["Research only"] },
  },
  104: {
    discoveredBy: { ko: "두브나·버클리 연구팀 (1964)", en: "Dubna and Berkeley teams (1964)" },
    nameOrigin: { ko: "어니스트 러더퍼드에서", en: "Named for Ernest Rutherford" },
    uses: { ko: ["연구용"], en: ["Research only"] },
  },
  105: {
    discoveredBy: { ko: "두브나 연구팀 (1968)", en: "Dubna team (1968)" },
    nameOrigin: { ko: "러시아 도시 '두브나'에서", en: "From Dubna, Russia" },
    uses: { ko: ["연구용"], en: ["Research only"] },
  },
  106: {
    discoveredBy: { ko: "버클리 연구팀 (1974)", en: "Berkeley team (1974)" },
    nameOrigin: { ko: "글렌 시보그에서", en: "Named for Glenn Seaborg" },
    uses: { ko: ["연구용"], en: ["Research only"] },
  },
  107: {
    discoveredBy: { ko: "GSI 다름슈타트 팀 (1981)", en: "GSI Darmstadt team (1981)" },
    nameOrigin: { ko: "닐스 보어에서", en: "Named for Niels Bohr" },
    uses: { ko: ["연구용"], en: ["Research only"] },
  },
  108: {
    discoveredBy: { ko: "GSI 다름슈타트 팀 (1984)", en: "GSI Darmstadt team (1984)" },
    nameOrigin: { ko: "독일 헤센(Hesse) 지방에서", en: "From Hesse, Germany" },
    uses: { ko: ["연구용"], en: ["Research only"] },
  },
  109: {
    discoveredBy: { ko: "GSI 다름슈타트 팀 (1982)", en: "GSI Darmstadt team (1982)" },
    nameOrigin: { ko: "리제 마이트너에서", en: "Named for Lise Meitner" },
    uses: { ko: ["연구용"], en: ["Research only"] },
  },
  110: {
    discoveredBy: { ko: "GSI 다름슈타트 팀 (1994)", en: "GSI Darmstadt team (1994)" },
    nameOrigin: { ko: "독일 도시 '다름슈타트'에서", en: "From Darmstadt, Germany" },
    uses: { ko: ["연구용"], en: ["Research only"] },
  },
  111: {
    discoveredBy: { ko: "GSI 다름슈타트 팀 (1994)", en: "GSI Darmstadt team (1994)" },
    nameOrigin: { ko: "빌헬름 뢴트겐에서", en: "Named for Wilhelm Röntgen" },
    uses: { ko: ["연구용"], en: ["Research only"] },
  },
  112: {
    discoveredBy: { ko: "GSI 다름슈타트 팀 (1996)", en: "GSI Darmstadt team (1996)" },
    nameOrigin: { ko: "니콜라우스 코페르니쿠스에서", en: "Named for Nicolaus Copernicus" },
    uses: { ko: ["연구용"], en: ["Research only"] },
  },
  113: {
    discoveredBy: { ko: "이화학연구소(RIKEN) 팀 (2004)", en: "RIKEN team (2004)" },
    nameOrigin: { ko: "일본의 이름 '니혼'(Nihon)에서", en: "From Nihon, a name for Japan" },
    uses: { ko: ["연구용"], en: ["Research only"] },
  },
  114: {
    discoveredBy: { ko: "두브나 연구팀 (1999)", en: "Dubna team (1999)" },
    nameOrigin: { ko: "플레로프 연구소에서", en: "Named for the Flerov Laboratory" },
    uses: { ko: ["연구용"], en: ["Research only"] },
  },
  115: {
    discoveredBy: { ko: "두브나 연구팀 (2003)", en: "Dubna team (2003)" },
    nameOrigin: { ko: "러시아 수도 '모스크바'에서", en: "From Moscow" },
    uses: { ko: ["연구용"], en: ["Research only"] },
  },
  116: {
    discoveredBy: { ko: "두브나·리버모어 팀 (2000)", en: "Dubna and Livermore teams (2000)" },
    nameOrigin: { ko: "미국 리버모어 연구소에서", en: "Named for Livermore Laboratory" },
    uses: { ko: ["연구용"], en: ["Research only"] },
  },
  117: {
    discoveredBy: { ko: "두브나·오크리지 팀 (2010)", en: "Dubna and Oak Ridge teams (2010)" },
    nameOrigin: { ko: "미국 테네시(Tennessee)주에서", en: "From Tennessee, USA" },
    uses: { ko: ["연구용"], en: ["Research only"] },
  },
  118: {
    discoveredBy: { ko: "유리 오가네시안 팀 (2006)", en: "Yuri Oganessian and co-workers (2006)" },
    nameOrigin: { ko: "유리 오가네시안에서", en: "Named for Yuri Oganessian" },
    uses: { ko: ["연구용"], en: ["Research only"] },
  },
};
