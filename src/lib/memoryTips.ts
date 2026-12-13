// 암기 팁: 원소별 한 줄 팁이 있으면 그것을, 없으면 족(분류)별 팁을 씁니다.
type Tip = { ko: string; en: string };

export const elementMemoryTips: Record<number, Tip> = {
  1: { ko: "수헬리베붕탄의 시작. 우주에서 가장 흔한 원소예요.", en: "Start of H-He-Li-Be-B-C. The most common element in space." },
  2: { ko: "수헬리베의 '헬'. 다른 원소와 거의 반응하지 않아요.", en: "The He in H-He-Li-Be. It almost never reacts." },
  3: { ko: "리베붕탄의 '리'. 배터리 재료로 유명해요.", en: "The Li in Li-Be-B-C. Famous for batteries." },
  4: { ko: "베릴륨은 가볍고 단단해요. 에메랄드에 들어 있어요.", en: "Beryllium is light and hard. It is in emeralds." },
  5: { ko: "붕탄질산플네의 '붕'. 붕사와 유리로 기억하세요.", en: "The B in B-C-N-O-F-Ne. Think borax and glass." },
  6: { ko: "탄소는 다이아몬드와 연필심의 주인공이에요.", en: "Carbon makes both diamonds and pencil lead." },
  7: { ko: "질산플네의 '질'. 공기의 약 78%가 질소예요.", en: "The N in N-O-F-Ne. About 78% of air is nitrogen." },
  8: { ko: "산소는 숨쉬기, 플루오르는 '플', 네온은 '네'.", en: "Oxygen for breathing, F for fluorine, Ne for neon." },
  9: { ko: "플루오르는 반응을 아주 좋아해요. 치약 속 불소예요.", en: "Fluorine reacts easily. It is the fluoride in toothpaste." },
  10: { ko: "네온사인의 '네'. 빛나는 간판이 바로 네온이에요.", en: "The Ne in neon signs. That glowing light is neon." },
  11: { ko: "나마알규인이황염아칼의 시작. 소금의 '나'예요.", en: "Start of Na-Mg-Al-Si-P-S-Cl-Ar-K-Ca. Salt is sodium." },
  12: { ko: "마그네슘은 불꽃이 아주 밝게 타요.", en: "Magnesium burns with a bright white flame." },
  13: { ko: "알루미늄은 가볍고 녹슬지 않아요. 캔과 비행기에 쓰여요.", en: "Aluminium is light and does not rust. Cans and planes use it." },
  14: { ko: "규소는 모래와 반도체의 주인공이에요.", en: "Silicon is in sand and in computer chips." },
  15: { ko: "인이황염아칼의 '인'. 성냥 머리에 들어 있어요.", en: "The P in P-S-Cl-Ar-K-Ca. It is in match heads." },
  16: { ko: "황은 노란색. 화산 근처와 계란 썩은 냄새로 기억하세요.", en: "Sulfur is yellow. Think volcanoes and rotten egg smell." },
  17: { ko: "염소는 수영장 냄새와 소독약이에요.", en: "Chlorine is the pool smell and disinfectant." },
  18: { ko: "아르곤은 '아'. 전구 속을 채우는 기체예요.", en: "The Ar in argon. It fills light bulbs." },
  19: { ko: "칼륨은 '칼'. 바나나에 많이 들어 있어요.", en: "The K in potassium. Bananas have a lot." },
  20: { ko: "칼슘은 뼈와 치아, 그리고 석회암이에요.", en: "Calcium is in bones, teeth and limestone." },
  24: { ko: "크롬은 반짝이는 도금으로 기억하세요.", en: "Chromium is the shiny plating metal." },
  26: { ko: "철은 'Fe'. 피 속 헤모글로빈에 들어 있어요.", en: "Iron is Fe. It is in the haemoglobin in your blood." },
  29: { ko: "구리는 'Cu'. 전선과 동전에 쓰여요.", en: "Copper is Cu. Wires and coins use it." },
  30: { ko: "아연은 'Zn'. 철의 녹을 막는 도금에 쓰여요.", en: "Zinc is Zn. It coats iron to stop rust." },
  47: { ko: "은은 'Ag'. 반짝이는 장식과 사진에 쓰여요.", en: "Silver is Ag. Jewellery and photography use it." },
  53: { ko: "요오드는 'I'. 소독약과 소금에 들어 있어요.", en: "Iodine is I. It is in disinfectant and salt." },
  74: { ko: "텅스텐은 'W'. 전구 필라멘트로 기억하세요.", en: "Tungsten is W. Think light bulb filaments." },
  79: { ko: "금은 'Au'. 녹슬지 않는 노란 금속이에요.", en: "Gold is Au. A yellow metal that does not tarnish." },
  80: { ko: "수은은 'Hg'. 상온에서 액체인 유일한 금속이에요.", en: "Mercury is Hg. The only metal that is liquid at room temperature." },
  82: { ko: "납은 'Pb'. 무겁고 잘 늘어나요.", en: "Lead is Pb. Heavy and easy to bend." },
  92: { ko: "우라늄은 'U'. 원자력 발전의 연료예요.", en: "Uranium is U. It is fuel for nuclear power." },
};

export const categoryMemoryTips: Record<string, Tip> = {
  nonmetal: { ko: "비금속은 오른쪽 위에 모여 있어요. 산소·질소·탄소를 먼저 외우세요.", en: "Nonmetals sit at the top right. Learn oxygen, nitrogen and carbon first." },
  noble: { ko: "18족은 비활성 기체. 헬·네·아·크·제·라로 외워요.", en: "Group 18 has the noble gases: He, Ne, Ar, Kr, Xe, Rn." },
  alkali: { ko: "1족은 물과 격하게 반응해요. 리·나·칼로 외워요.", en: "Group 1 reacts strongly with water: Li, Na, K." },
  alkaline: { ko: "2족은 알칼리 토금속. 베·마·칼로 외워요.", en: "Group 2 has the alkaline earth metals: Be, Mg, Ca." },
  metalloid: { ko: "준금속은 금속과 비금속 사이. 붕·규·게로 기억해요.", en: "Metalloids sit between metals and nonmetals: B, Si, Ge." },
  halogen: { ko: "17족은 할로젠. 플·염·브·요로 외워요.", en: "Group 17 has the halogens: F, Cl, Br, I." },
  metal: { ko: "전이 후 금속은 주기율표 가운데 아래쪽에 있어요.", en: "Post-transition metals sit below the middle of the table." },
  transition: { ko: "전이 금속은 가운데 덩어리. 철·구리·아연이 대표예요.", en: "Transition metals form the middle block: iron, copper, zinc." },
  lanthanide: { ko: "란타넘족은 아래 첫 줄. 희토류라고 불러요.", en: "Lanthanides are the first bottom row. They are rare earth metals." },
  actinide: { ko: "악티늄족은 아래 둘째 줄. 우라늄이 여기에 있어요.", en: "Actinides are the second bottom row. Uranium is here." },
};

// 주기별 두음 암기 문장. 각 원소 이름의 첫 글자만 이어 붙였습니다.
export type PeriodMnemonic = { period: string; periodEn: string; ko: string; symbols: string };

export const periodMnemonics: PeriodMnemonic[] = [
  { period: "1주기", periodEn: "Period 1", ko: "수헬", symbols: "H He" },
  { period: "2주기", periodEn: "Period 2", ko: "리베붕탄질산플네", symbols: "Li Be B C N O F Ne" },
  { period: "3주기", periodEn: "Period 3", ko: "나마알규인이황염아칼", symbols: "Na Mg Al Si P S Cl Ar K Ca" },
  { period: "4주기", periodEn: "Period 4", ko: "칼칼티바크망철코니구아갈게비셀브크", symbols: "K Ca Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr" },
  { period: "5주기", periodEn: "Period 5", ko: "루스이지나몰테루로파은카인주안텔아크", symbols: "Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe" },
  { period: "6주기", periodEn: "Period 6", ko: "세바란하프탄텅레오이백금수탈납비폴아라", symbols: "Cs Ba La Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn" },
  { period: "7주기", periodEn: "Period 7", ko: "프라악러더시보하마다뢴코니플모리테오", symbols: "Fr Ra Ac Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og" },
  { period: "란타넘족", periodEn: "Lanthanides", ko: "란세프네프사유가터디홀에툴이루", symbols: "La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu" },
  { period: "악티늄족", periodEn: "Actinides", ko: "악토프우넵플아큐버캘아페몰노로", symbols: "Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr" },
];

// 족별 두음 암기 문장. 각 원소 이름의 첫 글자를 이어 붙였고, symbols로 기호 버튼을 만든다.
export type MnemonicLine = { key: string; label: string; labelEn: string; phrase: string; symbols: string[] };

export const groupMnemonics: MnemonicLine[] = [
  { key: "g1", label: "1족", labelEn: "Group 1", phrase: "수리나칼루세프", symbols: ["H", "Li", "Na", "K", "Rb", "Cs", "Fr"] },
  { key: "g2", label: "2족", labelEn: "Group 2", phrase: "베마칼스바라", symbols: ["Be", "Mg", "Ca", "Sr", "Ba", "Ra"] },
  { key: "g13", label: "13족", labelEn: "Group 13", phrase: "붕알갈인타", symbols: ["B", "Al", "Ga", "In", "Tl"] },
  { key: "g14", label: "14족", labelEn: "Group 14", phrase: "탄규게주납", symbols: ["C", "Si", "Ge", "Sn", "Pb"] },
  { key: "g15", label: "15족", labelEn: "Group 15", phrase: "질인비안비스", symbols: ["N", "P", "As", "Sb", "Bi"] },
  { key: "g16", label: "16족", labelEn: "Group 16", phrase: "산황셀텔폴", symbols: ["O", "S", "Se", "Te", "Po"] },
  { key: "g17", label: "17족", labelEn: "Group 17", phrase: "플염브아이", symbols: ["F", "Cl", "Br", "I", "At"] },
  { key: "g18", label: "18족", labelEn: "Group 18", phrase: "헬네아크제라", symbols: ["He", "Ne", "Ar", "Kr", "Xe", "Rn"] },
];

export function memoryTipFor(
  element: { number: number; category: string },
  language: "ko" | "en",
): string {
  const tip = elementMemoryTips[element.number] ?? categoryMemoryTips[element.category];
  return tip ? tip[language] : "";
}
