export interface OfficialGuideFaqItem {
  q: string;
  a: string;
}

export interface OfficialGuideSeed {
  id: string;
  slug: string;
  guide_key: string;
  category: 'guide';
  is_official_guide: true;
  pinned: true;
  author_nickname: string;
  title_ko: string;
  title_en: string;
  summary_ko: string;
  summary_en: string;
  body_ko: string;
  body_en: string;
  image_urls: string[];
  image_urls_en: string[];
  local_image_urls: string[];
  local_image_urls_en: string[];
  tags: string[];
  how_to_steps_ko: string[];
  how_to_steps_en: string[];
  faq_ko: OfficialGuideFaqItem[];
  faq_en: OfficialGuideFaqItem[];
  created_at: string;
  updated_at: string;
  views: number;
  likes: number;
  comment_count: number;
}

const SUPABASE_GUIDE_STORAGE_BASE =
  'https://wejvbrmytnaplxweapag.supabase.co/storage/v1/object/public/community-images/guides';

function guideImagePair(koFile: string, enFile: string) {
  return {
    koStorage: `${SUPABASE_GUIDE_STORAGE_BASE}/${koFile}`,
    enStorage: `${SUPABASE_GUIDE_STORAGE_BASE}/${enFile}`,
    koLocal: `/hs-assets/screenshots/community/${koFile}`,
    enLocal: `/hs-assets/screenshots/community/${enFile}`,
  };
}

const IMG_START = guideImagePair('guide_01_start_ko.webp', 'guide_01_start_en.webp');
const IMG_INTER = guideImagePair('guide_02_intermediate_ko.webp', 'guide_02_intermediate_en.webp');
const IMG_ADV = guideImagePair('guide_03_advanced_ko.webp', 'guide_03_advanced_en.webp');
const IMG_FACTIONS = guideImagePair('guide_04_factions_ko.webp', 'guide_04_factions_en.webp');
const IMG_BOGART = guideImagePair('guide_05_bogart_ko.webp', 'guide_05_bogart_en.webp');
const IMG_REALTIME = guideImagePair('guide_06_realtime_ko.webp', 'guide_06_realtime_en.webp');

export const OFFICIAL_GUIDES_SEED: OfficialGuideSeed[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    slug: 'guide-start',
    guide_key: 'guide-start',
    category: 'guide',
    is_official_guide: true,
    pinned: true,
    author_nickname: 'SNSHero Official',
    title_ko: '[공식] 눈히어로 게임시작가이드 — 무설치 3초 입문·첫 10팩 전설 확정·기초 전투법',
    title_en: "[Official] SNSHero Beginner's Start Guide — 3-Second Entry, First-10-Pack Legendary & Combat Basics",
    summary_ko:
      '설치·회원가입 없이 접속 즉시 무료 3팩 + 250G + 160가루 수령! 첫 10팩 전설 확정 규칙, 멀리건 손패 교체, 마나 크리스탈 운영 및 스토리모드 3장=3배 각성 입문법을 정리했습니다.',
    summary_en:
      'Claim 3 Free Packs + 250G + 160 Dust on arrival with zero download! Learn the guaranteed Legendary within 10 packs, opening mulligan, Mana Curve basics, and 3-copy = 3x Awakening.',
    body_ko: `## 1. 설치·가입 0초! 첫 방문 무료 스타터 보상 챙기기
눈히어로(SNSHero)는 PC·모바일 웹 브라우저에서 \`/game\` 접속 즉시 플레이할 수 있습니다.
- **첫 방문 즉시 지급**: 무료 카드팩 **3개** + **250 골드** + **160 신비 가루**
- **첫 10팩 천장**: 게임 시작 후 처음 개봉하는 **10팩 이내에 전설 등급 카드 1장이 100% 확정** 등장합니다.
- **로컬스토리지 1차 보존 + 클라우드 복구 코드**: 모든 카드·골드·전적은 브라우저 \`localStorage\`에 즉시 저장되며, 설정(⚙️) → 백업 탭의 복구 코드로 기기 간 안전 이전이 가능합니다.

## 2. 카드팩 개봉 & 스타터 덱 선택
1. 성소 로비에서 **카드팩 제단**에 입장해 무료 3팩을 모두 개봉하세요.
2. 보유 골드(250G)로는 **눈히어로 1팩(100G)** 2개를 추가 개봉하거나 **5팩 묶음(450G, 10% 할인)**을 위해 모아두는 것을 추천합니다.
3. 처음에는 **인간(수호/공격 밸런스)** 또는 **불(폭발적 주문 화력)** 프리셋 덱으로 스토리모드 제1화부터 시작하면 규칙을 가장 빠르게 익힐 수 있습니다.

## 3. 전투 기본 흐름: 멀리건 · 마나 · 하수인 교환
- **멀리건(첫 손패 교체)**: 1~3코스트 저비용 하수인을 남기고 5코스트 이상 고비용 카드는 교체해 초반 템포를 잡으세요.
- **마나 크리스탈**: 매 턴 최대 마나가 1씩 증가(최대 10)합니다. 1턴 1코스트 → 2턴 2코스트처럼 마나를 남기지 않고 쓰는 것이 승리의 기본입니다.
- **스토리모드 3장=3배 각성**: 스토리모드(카단의 여정)에서는 동일 카드를 **3장 이상 보유**하면 공격력·체력이 **3배(×3)** 로 자동 각성해 어려운 보스전도 무과금으로 쾌적하게 돌파할 수 있습니다.`,
    body_en: `## 1. Instant Browser Entry & Starter Rewards
SNSHero runs directly in desktop and mobile browsers at \`/game\` with zero downloads or registration.
- **Arrival Bonus**: **3 Free Card Packs** + **250 Gold** + **160 Arcane Dust** immediately upon entry.
- **First-10-Pack Pity**: You are **100% guaranteed a Legendary card** within your first 10 opened packs.
- **LocalStorage-First + Cloud Recovery**: Your collection, gold, and match stats are saved instantaneously in \`localStorage\`, backed by a one-click Cloud Recovery Code in Options (⚙️).

## 2. Opening Packs & Picking Your First Deck
1. Visit the **Pack Altar** first and open all 3 starter packs.
2. With your 250G, either open 2 extra single packs (100G each) or save up to 450G for the **5-Pack Bundle (10% OFF)**.
3. Start Story Mode Episode 1 with **Human** (balanced board control) or **Fire** (direct spell damage) preset decks.

## 3. Core Combat Loop: Mulligan, Mana & Trades
- **Opening Mulligan**: Keep 1–3 Mana minions and mulligan away 5+ Mana cards so you never miss early turns.
- **Mana Curve**: You gain +1 max Mana every turn (up to 10). Spending all available Mana each turn creates winning board tempo.
- **3 Copies = 3x Awakening (Story Mode)**: Owning **3+ copies** of a card automatically awakens it to **3x Attack & Health** in Story Mode, letting F2P players clear tough bosses smoothly.`,
    image_urls: [IMG_START.koStorage, IMG_INTER.koStorage],
    image_urls_en: [IMG_START.enStorage, IMG_INTER.enStorage],
    local_image_urls: [IMG_START.koLocal, IMG_INTER.koLocal],
    local_image_urls_en: [IMG_START.enLocal, IMG_INTER.enLocal],
    tags: ['게임시작가이드', '입문', '무료3팩', '멀리건', '3배각성'],
    how_to_steps_ko: [
      '게임(/game) 접속 후 첫 방문 무료 3팩과 250G, 160가루를 수령합니다.',
      '카드팩 제단에서 무료 3팩을 개봉해 신규 영웅과 하수인을 획득합니다.',
      '스토리모드 1화에 입장해 멀리건 단계에서 1~3코스트 카드를 확보합니다.',
      '매 턴 마나를 모두 소모하며 도발/돌진 하수인으로 필드를 장악합니다.',
    ],
    how_to_steps_en: [
      'Open /game to receive 3 Free Card Packs, 250 Gold, and 160 Dust.',
      'Unseal all 3 packs at the Pack Altar to unlock new minions and spells.',
      'Enter Story Episode 1 and mulligan for 1–3 Mana early-game cards.',
      'Spend all Mana each turn and control the board with Taunt and Charge minions.',
    ],
    faq_ko: [
      {
        q: '눈히어로는 회원가입이나 앱 설치가 필요한가요?',
        a: '아니요. 웹 브라우저에서 /game 접속 즉시 로그인·설치 없이 100% 무료로 플레이할 수 있습니다.',
      },
      {
        q: '첫 전설 카드는 몇 팩 안에 나오나요?',
        a: '최초 개봉 10팩 이내에 전설 카드 1장이 100% 확정 지급되며, 일반 천장은 40팩입니다.',
      },
    ],
    faq_en: [
      {
        q: 'Do I need to install an app or register an account?',
        a: 'No. SNSHero launches directly in your browser at /game with zero download or sign-up.',
      },
      {
        q: 'When is my first Legendary card guaranteed?',
        a: 'A Legendary card is 100% guaranteed within your first 10 packs opened (40-pack pity thereafter).',
      },
    ],
    created_at: '2026-11-28T09:00:00Z',
    updated_at: '2026-11-29T07:00:00Z',
    views: 1840,
    likes: 142,
    comment_count: 0,
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    slug: 'guide-intermediate',
    guide_key: 'guide-intermediate',
    category: 'guide',
    is_official_guide: true,
    pinned: true,
    author_nickname: 'SNSHero Official',
    title_ko: '[공식] 눈히어로 게임중급가이드 — 유리한 하수인 교환·가루 제작·카단+실리아 합동 필살기',
    title_en: '[Official] SNSHero Intermediate Strategy Guide — Value Trades, Dust Crafting & Dual Ultimates',
    summary_ko:
      '초보를 벗어나 승률을 2배로 올리는 핵심 전술! 2:1 유리한 교환, 382장 카드첩 신비 가루 제작 우선순위, 카단 눈보라 + 실리아 3종 합동 필살기, 오카리나 리듬 오토 판정 활용법.',
    summary_en:
      'Double your win rate with value minion trades, smart Dust crafting across 382 cards, Kadan + Silia 3-type Dual Ultimates, and BeatSync Ocarina Rhythm timing.',
    body_ko: `## 1. 승리하는 필드 싸움: 유리한 교환(Value Trade)
단순히 적 영웅 명치만 치는 것보다, **내 하수인이 살아남고 상대 하수인만 처치하는 교환**이 승리의 핵심입니다.
- 예: 내 \`3/4\` 하수인으로 상대 \`3/2\` 하수인을 잡으면 내 필드에 \`3/1\`이 남아 카드 이득(2:1 교환)을 봅니다.
- **도발(Taunt)** 뒤에 고공격력/저체력 하수인을 숨기고, **천상의 보호막(Divine Shield)**으로 상대 대형 하수인의 첫 타격을 흡수하세요.

## 2. 카단 & 실리아 합동 필살기 · 오카리나 리듬 오토
- 전투 중 좌측/우하단 지휘 오브를 통해 **카단 눈보라(광역 빙결·피해)**와 **실리아 3종 필살기(공격·방어·회복)** 를 타이밍에 맞춰 연계할 수 있습니다.
- **정박 오카리나 리듬 판정**: BGM 박자에 맞춰 카드를 내거나 탭하면 \`PERFECT (±45ms = 2.0x)\` · \`GOOD (±110ms = 1.5x)\` 보너스가 발동합니다.
  - 스토리모드에서는 성소 방어도 +2/+4 공명 버스트가, 랭킹대전·보가트 도박장에서는 **스탯 변화 0%(완전 공정)** 대신 **골드 피버 보너스(1.5x~2.0x)** 가 적립됩니다.

## 3. 382장 카드첩 · 신비 가루 제작 & 분해 공식
- 눈히어로는 **9대 종족 × 25장(225장) + 중립 157장 = 총 382장**으로 구성됩니다.
- 남는 중복 카드(2장 초과분, 단 스토리 3배 각성 목표 카드는 3장 유지!)를 분해해 얻은 가루로 핵심 희귀(100가루)·영웅(400가루) 카드를 먼저 제작하면 덱 파워가 급상승합니다.
- **추천 중급 골드 루틴**: 일일 퀘스트 완료 + 5화 단위 스토리 보스(팩+1) + 보가트 일반(100~1,200G)으로 골드를 모아 **10팩 상자(850G, 15% 할인)** 구매!`,
    body_en: `## 1. Winning the Board: Value Trades & Keywords
Instead of blindly attacking face, aim for trades where **your minion survives while removing an enemy threat**.
- Example: Trading a \`3/4\` minion into a \`3/2\` leaves a \`3/1\` on board—generating card advantage.
- Protect high-attack/low-health threats behind **Taunt**, and pop **Divine Shield** into big enemy bodies for maximum value.

## 2. Kadan & Silia Dual Ultimates + Ocarina BeatSync
- Use the Command Orb during battle to trigger **Kadan's Blizzard** and **Silia's 3-Stance Ultimate (Attack / Defense / Heal)** at decisive turns.
- **Ocarina Rhythm Timing**: Playing on the beat grants \`PERFECT (±45ms = 2.0x)\` or \`GOOD (±110ms = 1.5x)\` rhythm resonance.
  - In Story Mode, this grants Sanctuary Armor bursts; in Ranked Arena & Bogart's Den, **combat stats stay 100% fair (0% change)** while filling your **Gold Fever Gauge (1.5x–2.0x bonus rewards)**.

## 3. 382-Card Collection & Arcane Dust Economy
- SNSHero features **382 collectible cards** (9 Factions × 25 = 225 + 157 Neutral).
- Disenchant excess duplicates (keep 3 copies of cards you rely on for Story 3x Awakening!) and craft high-impact Rares (100 Dust) and Epics (400 Dust) before chasing Legendaries (1,600 Dust).
- Save Gold from Daily Quests and Story milestones (every 5th episode grants +1 Pack) to buy the **10-Pack Box (850G, 15% OFF)**.`,
    image_urls: [IMG_INTER.koStorage, IMG_ADV.koStorage],
    image_urls_en: [IMG_INTER.enStorage, IMG_ADV.enStorage],
    local_image_urls: [IMG_INTER.koLocal, IMG_ADV.koLocal],
    local_image_urls_en: [IMG_INTER.enLocal, IMG_ADV.enLocal],
    tags: ['게임중급가이드', '하수인교환', '가루제작', '합동필살기', '리듬오토'],
    how_to_steps_ko: [
      '유리한 2:1 하수인 교환으로 상대 패를 고갈시키고 필드 우위를 점합니다.',
      '전투 중 위기 턴에 카단 눈보라와 실리아 방어/회복 필살기를 연계합니다.',
      '오카리나 비트 링에 맞춰 카드를 내 피버 게이지(골드 보너스)를 채웁니다.',
      '카드첩에서 850G 10팩 상자와 가루 제작으로 핵심 시너지 카드를 보강합니다.',
    ],
    how_to_steps_en: [
      'Execute favorable 2-for-1 minion trades to out-resource your opponent.',
      'Chain Kadan Blizzard with Silia Defense/Heal Ultimates on swing turns.',
      'Time card plays with the Ocarina Beat Ring to build Fever Gold multipliers.',
      'Upgrade your deck via 850G 10-Pack Boxes and targeted Dust crafting.',
    ],
    faq_ko: [
      {
        q: '오카리나 리듬 오토가 랭킹대전 밸런스를 해치지는 않나요?',
        a: '랭킹대전과 보가트의 도박장에서는 리듬 판정에 따른 스탯 변화가 0%이며, 오직 보상 골드 피버 보너스만 부여되어 완전한 공정 경쟁이 보장됩니다.',
      },
      {
        q: '중복 카드는 몇 장까지 남겨두는 것이 좋나요?',
        a: '랭킹대전은 최대 2장(전설 1장)이 사용되지만, 스토리모드 3배 각성을 위해 주력 카드는 3장까지 보유하는 것이 유리합니다.',
      },
    ],
    faq_en: [
      {
        q: 'Does Ocarina Rhythm affect Ranked PvP card stats?',
        a: 'No. In Ranked Arena and Bogart Den, card stats change by 0%—rhythm only boosts post-match Fever Gold rewards.',
      },
      {
        q: 'How many copies of a card should I keep before disenchanting?',
        a: 'Decks allow up to 2 copies (1 for Legendaries) in PvP, but keeping 3 copies activates 3x Awakening stats in Story Mode.',
      },
    ],
    created_at: '2026-11-28T10:00:00Z',
    updated_at: '2026-11-29T07:05:00Z',
    views: 1520,
    likes: 118,
    comment_count: 0,
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    slug: 'guide-advanced',
    guide_key: 'guide-advanced',
    category: 'guide',
    is_official_guide: true,
    pinned: true,
    author_nickname: 'SNSHero Official',
    title_ko: '[공식] 눈히어로 게임고급가이드 — 덱 아키타입 상성·40화 무한 환생·3배 각성 극대화',
    title_en: '[Official] SNSHero Advanced Mastery Guide — Deck Archetypes, 40-Ep Reincarnation & 3x Optimization',
    summary_ko:
      '상위 1% 랭커의 사고법! 어그로·미드레인지·컨트롤 덱 상성과 킬각(Lethal) 계산, 40화 완주 후 무한 환생 루프, 황금 주화 프레스티지 명예 상점 완벽 공략.',
    summary_en:
      'Master top-tier CCG theory: Aggro vs Midrange vs Control matchups, Lethal damage math, 40-episode Endless Reincarnation, and Gold Prestige mastery.',
    body_ko: `## 1. 3대 덱 아키타입과 역할 전환 (Who's the Beatdown?)
눈히어로 고수들은 매 판 시작과 동시에 자신의 역할이 **공격자(Aggro/Beatdown)**인지 **수비자(Control)**인지 판단합니다.
- **어그로 덱** (바람·동물·불): 1~3코스트 저코 하수인 + 돌진·직접 피해 주문으로 5~7턴 내 승부. 상대를 정리하느라 템포를 잃지 말고 명치 압박 타이밍을 잡으세요.
- **미드레인지 덱** (인간·엘프·드워프): 3~6코스트 고효율 하수인으로 필드를 장악하고 광역 정리 후 역공.
- **컨트롤 덱** (물·땅·언데드): 제압기, 빙결, 회복, 도발로 초반을 버틴 뒤 7~10코스트 전설 카드로 게임을 끝냅니다.

## 2. 킬각(Lethal) & 상대 광역기 카운터
- 턴 시작 시 **내 필드 공격력 + 손패 돌진/주문 피해**를 먼저 합산해 2턴 내 킬각이 나오는지 계산하세요.
- 상대가 물(눈보라/빙결)이나 불(화염 광역) 종족이라면 필드에 체력 2 이하 하수인을 5기 이상 무리하게 전개하지 말고, 2~3기만 유지하며 패를 아끼는 **과전개 방지(Playing Around AoE)** 가 필수입니다.

## 3. 40화 스토리 완주 & 무한 환생(Endless Reincarnation) 메타
- 카단의 여정 **제40화 완주 시 +300G & 카드팩 +3개**가 지급되며 **무한 환생 모드**가 해금됩니다.
- 환생 회차가 올라갈수록 승리 골드 보상(45G → 240G+)이 폭발적으로 증가하므로, 핵심 **3장=3배 각성** 카드풀을 갖춘 뒤 환생을 반복하면 골드와 황금 주화를 빠르게 수급할 수 있습니다.`,
    body_en: `## 1. Archetype Matchups: Who's the Beatdown?
Top SNSHero players immediately identify whether they are the **Aggressor** or the **Defender** in every matchup:
- **Aggro** (Wind, Beast, Fire): Flood early 1–3 Mana threats and close games by Turn 5–7 with Charge & burn spells.
- **Midrange** (Human, Elf, Dwarf): Curve out with sticky 3–6 Mana minions, seize board control, and push lethal after stabilizing.
- **Control** (Water, Earth, Undead): Neutralize early pressure with AoE, Freeze, Taunt, and Healing before closing with 7–10 Mana Legendaries.

## 2. Lethal Math & Playing Around Board Clears
- Every turn, count **Board Attack + Hand Reach (Charge/Burn)** first so you never miss lethal.
- Against AoE-heavy factions (Water freeze/blizzard or Fire sweepers), avoid over-committing 5+ low-HP minions when 2–3 threats already force removal.

## 3. 40-Episode Endless Reincarnation & Prestige Economy
- Clearing **Episode 40** awards **+300G + 3 Card Packs** and unlocks **Endless Reincarnation**.
- Higher reincarnation tiers scale match Gold rewards sharply (45G up to 240G+), fueling pack openings and **24K Gold Prestige Shop** unlocks (Titles, Badges, Card Frames, and Card Backs).`,
    image_urls: [IMG_ADV.koStorage, IMG_START.koStorage],
    image_urls_en: [IMG_ADV.enStorage, IMG_START.enStorage],
    local_image_urls: [IMG_ADV.koLocal, IMG_START.koLocal],
    local_image_urls_en: [IMG_ADV.enLocal, IMG_START.enLocal],
    tags: ['게임고급가이드', '덱상성', '무한환생', '킬각계산', '프레스티지'],
    how_to_steps_ko: [
      '매치 시작 시 내 덱과 상대 종족 상성을 보고 공격/수비 역할을 결정합니다.',
      '상대 광역기 턴(4~7코스트) 직전에는 하수인을 2~3기만 유지해 손패를 보존합니다.',
      '스토리 40화 완주 후 무한 환생을 개방해 고효율 골드 파밍 루프를 구축합니다.',
      '수집한 골드와 황금 주화로 24K 프레임과 명예 호칭을 해금합니다.',
    ],
    how_to_steps_en: [
      'Assess the faction matchup on Turn 1 to decide whether you are Aggro or Control.',
      'Hold back extra minions before opponent AoE turns (Mana 4–7) to avoid blowouts.',
      'Clear Story Episode 40 to unlock Endless Reincarnation for scaled Gold farming.',
      'Invest surplus Gold into Prestige 24K Frames, Badges, and Card Backs.',
    ],
    faq_ko: [
      {
        q: '무한 환생을 하면 기존에 모은 카드나 골드가 사라지나요?',
        a: '절대 사라지지 않습니다. 보유 카드 382종 컬렉션, 덱, 골드, 가루, 치장 아이템은 모두 100% 유지된 채 스테이지 보상만 상향됩니다.',
      },
    ],
    faq_en: [
      {
        q: 'Do I lose my cards or Gold when entering Endless Reincarnation?',
        a: 'Never. Your entire card collection, decks, Gold, Dust, and Prestige cosmetics stay 100% intact while Story rewards scale higher.',
      },
    ],
    created_at: '2026-11-28T11:00:00Z',
    updated_at: '2026-11-29T07:10:00Z',
    views: 1290,
    likes: 109,
    comment_count: 0,
  },
  {
    id: '00000000-0000-4000-8000-000000000004',
    slug: 'guide-factions',
    guide_key: 'guide-factions',
    category: 'guide',
    is_official_guide: true,
    pinned: true,
    author_nickname: 'SNSHero Official',
    title_ko: '[공식] 눈히어로 종족별전략가이드 — 9대 수호자 종족(225종) 특징·영웅능력·필승 시너지',
    title_en: '[Official] SNSHero 9 Factions Strategy Guide — Hero Powers, Strengths & Winning Synergies',
    summary_ko:
      '물·불·바람·땅·인간·언데드·엘프·드워프·동물 9대 종족별 25종 고유 카드(총 225종)와 영웅 능력, 카운터 관계, 입문/랭킹 추천 종족을 한눈에 정리했습니다.',
    summary_en:
      'Complete breakdown of all 9 Factions (25 cards each = 225 Faction cards): Water, Fire, Wind, Earth, Human, Undead, Elf, Dwarf, and Beast.',
    body_ko: `## 9대 종족 수호자 한눈에 보기 (각 25종 + 중립 157종 = 382종)

1. **물 (Water · 마법사 아키타입)** — 광역 빙결·고효율 공격 주문·영웅 능력 1피해. 초반을 버틴 뒤 폭풍 주문으로 필드를 뒤집는 컨트롤 최강자.
2. **불 (Fire · 흑마법/화염 아키타입)** — 폭발적인 화염 주문과 공격적 드로우. 자해 리스크를 감수하고 빠른 킬각을 노리는 화력 중심 종족.
3. **바람 (Wind · 도적/질풍 아키타입)** — 0~2코스트 연계(Combo)·은신·즉발 피해. 한 턴에 여러 카드를 몰아치며 템포를 장악합니다.
4. **땅 (Earth · 주술/대지 아키타입)** — 강력한 도발(Taunt), 방어도/마나 부스트, 대지의 토템 시너지로 단단한 벽을 세우는 수비·후반 강자.
5. **인간 (Human · 성기사/수호 아키타입)** — 아군 버프·천상의 보호막·체력 회복. 공수 균형이 가장 뛰어나 초보자에게 1순위 추천!
6. **언데드 (Undead · 암흑/죽음의 메아리 아키타입)** — 죽음의 메아리(Deathrattle) 연쇄 소환과 제압기. 쓰러져도 필드 이득을 남기는 끈질긴 운영이 강점.
7. **엘프 (Elf · 성직/자연 아키타입)** — 영웅·하수인 치유와 드로우, 마법 저항. 장기전에서 체력 우위를 잃지 않는 안정적인 운영형 종족.
8. **드워프 (Dwarf · 전사/방어 아키타입)** — 무기 장착과 방어도 중첩, 묵직한 돌진·격노 하수인. 무기 효율로 2:1 교환을 지배합니다.
9. **동물 (Beast · 사냥꾼/야수 아키타입)** — 야수 종족 시너지와 영웅 직접 피해. 압도적인 초반 템포로 컨트롤 덱의 천적으로 군림합니다.

### 추천 덱 조합 팁
- **무과금 입문 1순위**: **인간** 또는 **동물** (저코스트 위주로 덱 구성이 저렴하고 직관적)
- **랭킹 고승률 메타**: **바람(템포)**, **물(컨트롤)**, **드워프(무기·방어)**`,
    body_en: `## The 9 Guardian Factions (25 Cards Each + 157 Neutral = 382 Total)

1. **Water (Arcane / Freeze)** — AoE Freeze, burst spells, and 1-damage Hero Power. Premier late-game control faction.
2. **Fire (Flame / Burn)** — Explosive spell burst and aggressive card draw. Converts resources directly into lethal pressure.
3. **Wind (Gale / Combo)** — Low-cost Combo chains, Stealth, and tempo removal. Punishes slow openings brutally.
4. **Earth (Stone / Ramp)** — Heavy Taunts, Armor/Mana ramping, and resilient board anchors that outlast Aggro.
5. **Human (Vanguard / Buff)** — Divine Shield, minion buffs, and balanced stats. **#1 recommended starter faction**.
6. **Undead (Deathrattle / Shadow)** — Sticky Deathrattle chains and hard removal. Maintains board presence even through wipes.
7. **Elf (Sylvan / Sustain)** — Healing, card draw, and value spells that win long attrition battles.
8. **Dwarf (Forge / Weapon)** — Weapons, Armor stacking, and Enrage finishers that dominate 2-for-1 combat trades.
9. **Beast (Wild / Rush)** — Fast Beast tribal synergy and consistent Hero Power pressure. Punishes greedy decks.

### Quick Faction Recommendations
- **Best for Beginners**: **Human** or **Beast** (affordable low-curve cards, intuitive trades).
- **Top Ranked Ladder Picks**: **Wind (Tempo)**, **Water (Control)**, and **Dwarf (Weapon Control)**.`,
    image_urls: [IMG_FACTIONS.koStorage, IMG_ADV.koStorage],
    image_urls_en: [IMG_FACTIONS.enStorage, IMG_ADV.enStorage],
    local_image_urls: [IMG_FACTIONS.koLocal, IMG_ADV.koLocal],
    local_image_urls_en: [IMG_FACTIONS.enLocal, IMG_ADV.enLocal],
    tags: ['종족별전략가이드', '9대종족', '물불바람땅', '시너지', '덱추천'],
    how_to_steps_ko: [
      '내 플레이 성향(속공 vs 버티기 vs 콤보)에 맞는 종족을 선택합니다.',
      '종족 고유 카드(25종) 중 핵심 시너지 카드와 중립 드로우/도발 카드를 6:4 비율로 섞습니다.',
      '보가트 도박장 9종족 수련을 통해 각 종족의 특징과 약점을 직접 체험합니다.',
    ],
    how_to_steps_en: [
      'Pick a faction matching your preferred style (Aggro, Midrange, Combo, or Control).',
      'Blend faction synergy cards (~60%) with neutral draw and Taunt staples (~40%).',
      'Practice against all 9 factions in Bogart Den to learn every matchup firsthand.',
    ],
    faq_ko: [
      {
        q: '입문자가 가장 먼저 키워야 할 종족은 무엇인가요?',
        a: '공격·방어·버프가 고르게 갖춰진 인간(Human)과 초반 템포가 빠른 동물(Beast) 종족을 가장 추천합니다.',
      },
    ],
    faq_en: [
      {
        q: 'Which faction is easiest for new players to learn?',
        a: 'Human (balanced buffs & Divine Shield) and Beast (fast, straightforward pressure) are the most beginner-friendly.',
      },
    ],
    created_at: '2026-11-28T12:00:00Z',
    updated_at: '2026-11-29T07:15:00Z',
    views: 1675,
    likes: 156,
    comment_count: 0,
  },
  {
    id: '00000000-0000-4000-8000-000000000005',
    slug: 'guide-bogart',
    guide_key: 'guide-bogart',
    category: 'guide',
    is_official_guide: true,
    pinned: true,
    author_nickname: 'SNSHero Official',
    title_ko: '[공식] 눈히어로 보가트공략가이드 — 주사위 배팅·랜덤 30장 진검승부·9종족 +2팩 정복',
    title_en: "[Official] SNSHero Bogart's Den Guide — Dice Stakes, 30-Card Random Draft & 9-Faction +2 Packs",
    summary_ko:
      '보유 카드가 부족해도 실력 100%로 대박 골드를 노리는 보가트의 도박장! 일반(100~1,200G)·숙련(×10배 1,000~12,000G) 주사위 규칙, 뱅크롤 관리 및 9종족 올클리어 +2팩 공략.',
    summary_en:
      "Win massive Gold with pure skill using 100% randomized 30-card decks! Master Normal (100–1,200G) & Master (1,000–12,000G) dice stakes, bankroll discipline, and the +2 Pack clear bonus.",
    body_ko: `## 1. 보가트의 도박장(Bogart's Den) 핵심 규칙
- **100% 랜덤 30장 진검승부**: 내 카드 컬렉션 보유 여부와 무관하게 공정한 랜덤 30장 덱이 주어집니다(실력 & 상황 판단 100% 승부!).
- **주사위 2개(1~12) 자동 배팅**:
  - **일반 등급**: 주사위 합 × 100G → **100G ~ 1,200G** 판돈 자동 설정
  - **숙련 등급 (×10배)**: **1,000G ~ 12,000G** 하이리스크·하이리턴! 승리 시 판돈 **2배(최대 +24,000G 상금)** 즉시 지급!
- **9종족 수련 통합 보상**: 종족별 최초 제압 시 **+25G / +50G**, 숙련 모드 **9종족 올클리어 시 무료 카드팩 +2개** 즉시 지급!

## 2. 랜덤 덱 실전 운영 3원칙
1. **첫 턴 멀리건에서 덱 전체 성향 파악**: 랜덤 덱은 콤보보다 **하수인 스탯 교환**이 절대적으로 중요합니다. 2~4코스트 튼튼한 하수인을 최우선 확보하세요.
2. **무리한 명치 금지 · 보드 클린 유지**: 랜덤 덱에서는 상대가 갑작스런 광역기나 버프를 낼 수 있으므로 상대 필드를 항상 깨끗하게 정리해 역전 변수를 차단하세요.
3. **영웅 능력 적극 활용**: 패가 마르는 중반 이후에는 매 턴 영웅 능력을 눌러 카드 1장 이상 효율을 뽑아내야 승리합니다.

## 3. 안전한 골드(뱅크롤) 관리 & 구제 시스템
- 보유 골드의 **25% 이하** 구간에서만 **숙련(1,000~12,000G)** 에 도전하세요. 골드가 1,500G 미만이라면 일반(100~1,200G)에서 시드를 불리는 것이 안전합니다.
- 만약 골드가 바닥나더라도 일일 **보가트 파산 구제 지원금**과 무료 스토리·랭킹 보상을 통해 언제든 재기할 수 있습니다.`,
    body_en: `## 1. How Bogart's Den Works
- **100% Random 30-Card Fair Duel**: Regardless of your personal collection, both sides fight with randomized 30-card decks—pure tactical skill decides the winner.
- **2-Dice Auto-Betting (1–12)**:
  - **Normal Tier**: **100G – 1,200G** stake per match.
  - **Master Tier (×10)**: **1,000G – 12,000G** high-stakes matches—win to earn **2x payout (up to +24,000G!)**.
- **9-Faction Mastery Bonus**: Earn **+25G / +50G** for each first faction defeat, plus **+2 Free Card Packs** when clearing all 9 factions on Master!

## 2. 3 Rules for Winning with Random 30-Card Decks
1. **Mulligan for Sturdy Bodies**: Without guaranteed deck combos, solid 2–4 Mana minions dominate early board control.
2. **Always Clear the Enemy Board**: Random decks rarely have huge come-from-behind burst unless you leave enemy minions alive to receive buffs.
3. **Hero Power Every Mid-Game Turn**: Squeeze maximum value out of your Hero Power whenever you have spare Mana.

## 3. Bankroll Discipline
- Enter **Master Tier** only when your Gold reserve can cover 4× the maximum stake, or farm **Normal Tier (100–1,200G)** first to build your bankroll safely.`,
    image_urls: [IMG_BOGART.koStorage, IMG_FACTIONS.koStorage],
    image_urls_en: [IMG_BOGART.enStorage, IMG_FACTIONS.enStorage],
    local_image_urls: [IMG_BOGART.koLocal, IMG_FACTIONS.koLocal],
    local_image_urls_en: [IMG_BOGART.enLocal, IMG_FACTIONS.enLocal],
    tags: ['보가트공략가이드', '보가트의도박장', '주사위배팅', '랜덤덱', '골드파밍'],
    how_to_steps_ko: [
      '보가트 도박장에 입장해 보유 골드에 맞는 등급(일반/숙련)을 선택합니다.',
      '랜덤 30장 덱의 첫 손패에서 2~4코스트 하수인을 우선 확보합니다.',
      '매 턴 상대 하수인을 우선 정리하며 카드 1장 이상 이득을 누적합니다.',
      '9종족을 모두 제압해 +25G/+50G 보너스와 무료 카드팩 +2개를 수령합니다.',
    ],
    how_to_steps_en: [
      'Enter Bogart Den and choose Normal (100–1,200G) or Master (1,000–12,000G) stakes.',
      'Mulligan for resilient 2–4 Mana minions from your random 30-card deck.',
      'Prioritize full board clears to deny surprise buff swings.',
      'Defeat all 9 factions on Master to claim +2 Free Card Packs.',
    ],
    faq_ko: [
      {
        q: '보가트 도박장은 내 카드 컬렉션이 약하면 불리한가요?',
        a: '전혀 불리하지 않습니다. 보유 카드 수나 3배 각성과 무관하게 100% 랜덤 30장 덱으로 대결하므로 신규 유저도 첫날부터 대박 골드를 획득할 수 있습니다.',
      },
    ],
    faq_en: [
      {
        q: 'Am I at a disadvantage in Bogart Den if I have few cards?',
        a: 'Not at all! Both players use 100% randomized 30-card decks regardless of personal collection size.',
      },
    ],
    created_at: '2026-11-28T13:00:00Z',
    updated_at: '2026-11-29T07:20:00Z',
    views: 1960,
    likes: 184,
    comment_count: 0,
  },
  {
    id: '00000000-0000-4000-8000-000000000006',
    slug: 'guide-realtime',
    guide_key: 'guide-realtime',
    category: 'guide',
    is_official_guide: true,
    pinned: true,
    author_nickname: 'SNSHero Official',
    title_ko: '[공식] 눈히어로 실시간공략가이드 — LIVE 랭킹대전 매칭·공정 1배 룰·길드/관전 심리전',
    title_en: '[Official] SNSHero Real-Time PvP & Ranked Arena Guide — Fair 1x Rules, Streaks & Mind Games',
    summary_ko:
      '전 세계 플레이어와 1:1로 맞붙는 LIVE 실시간 랭킹대전 완전 정복! 공정 1배 룰, 1승 +25G & ★+1 / 3연승 ★+2 연승 보너스, 길드 친선전·골드 내기·실시간 관전 활용법.',
    summary_en:
      'Conquer LIVE 1v1 Ranked Arena against real players! Fair 1x rules, +25G & ★+1 per win, 3-win streak ★+2 bonus, Guild sparring, Gold wagers, and mind-game tactics.',
    body_ko: `## 1. LIVE 실시간 랭킹대전 규칙 & 공식 보상
- **공정 1배 룰 (100% 실력 승부)**: 스토리모드의 '3장=3배 각성' 보너스가 적용되지 않고 모든 카드가 기본 스탯(1배)으로 맞붙어 공정한 경쟁 환경을 제공합니다.
- **승리 보상**: 1승당 **+25 골드 + 등급 별 ★+1** (친선/골드 내기 방에서는 판돈 **2배** 정산)
- **연승·누적 보너스**: **3승 달성마다 +30G 추가**, **3연승 시 등급 별 ★+2 상승!**
- **영구 랭킹 & 길드 연동**: 모든 전적과 등급(25급 → 1급 → 전설)은 공식 글로벌 랭킹(\`/community\` 랭킹 탭에서도 확인 가능)과 길드에 실시간 반영됩니다.

## 2. 실시간 PvP 심리전 4대 비법
1. **상대 손패(Hand) 위치 추적**: 상대가 초반부터 계속 쥐고 안 쓰는 좌측 카드는 고비용 피니셔나 핵심 제압기일 확률이 높습니다.
2. **턴 타임 압박 & 블러핑**: 상대 킬각이 애매할 때 도발 하수인과 비밀/반격 가능성을 열어두면 상대가 무리한 교환을 하게 만들 수 있습니다.
3. **매치업 맞춤형 테크 카드 1~2장 투입**: 랭킹에 무기 종족(드워프/바람)이 많으면 무기 파괴 카드를, 어그로가 많으면 광역 피해/도발 카드를 1~2장 커스텀 덱에 편성하세요.
4. **관전 & 길드 스파링**: 우측 LIVE 커뮤니티 채팅에서 방을 열거나 상위 랭커 경기를 관전하며 최신 메타 덱을 연구하세요!`,
    body_en: `## 1. LIVE Ranked Arena Rules & Rewards
- **Fair 1x Rule**: Story Mode's 3x Awakening multiplier is disabled in Ranked PvP—every card fights at fair base stats.
- **Win Rewards**: **+25 Gold + ★+1 Rank Star** per win (or **2x Stake** in Gold wager rooms).
- **Streak & Milestone Bonuses**: **+30G every 3 wins**, and **★+2 Rank Stars** on a 3-win streak!
- **Global Leaderboard & Guild Sync**: Every match updates your official Global Ranking (viewable in-game and on \`/community\`) and Guild roster.

## 2. 4 Real-Time PvP Mind-Game Tips
1. **Track Held Cards**: Cards sitting untouched in your opponent's left hand since Turn 1 are usually high-cost finishers or key board clears.
2. **Play Around Swing Turns**: Represent removal or Taunt walls to force awkward defensive trades from your opponent.
3. **Tech Against the Meta**: Slot 1–2 anti-weapon or anti-aggro tech cards depending on what factions you face most on ladder.
4. **Spectate & Guild Sparring**: Watch live matches or challenge Guildmates via the LIVE Community Widget to sharpen your reads.`,
    image_urls: [IMG_REALTIME.koStorage, IMG_START.koStorage],
    image_urls_en: [IMG_REALTIME.enStorage, IMG_START.enStorage],
    local_image_urls: [IMG_REALTIME.koLocal, IMG_START.koLocal],
    local_image_urls_en: [IMG_REALTIME.enLocal, IMG_START.enLocal],
    tags: ['실시간공략가이드', '랭킹대전', 'LIVEPvP', '연승보너스', '길드대전'],
    how_to_steps_ko: [
      '랭킹대전 입장 전 내 카드첩에서 30장 커스텀 덱의 마나 커브(1~3코 최소 10장)를 점검합니다.',
      'LIVE 매칭 대기실에서 친선전 또는 골드 내기 방에 입장해 1:1 실시간 대결을 시작합니다.',
      '상대 종족의 핵심 광역기와 피니셔 턴을 의식하며 유리한 교환을 이어갑니다.',
      '3연승 ★+2 보너스와 글로벌 랭킹 TOP 100 진입에 도전하세요.',
    ],
    how_to_steps_en: [
      'Verify your 30-card custom deck curve (at least 10 cards at 1–3 Mana) before queuing.',
      'Enter LIVE Matchmaking for standard Ranked or Gold Wager 1v1 duels.',
      'Track opponent hand holds and play around their signature removal turns.',
      'Chain 3-win streaks (★+2 Stars) to climb into the Global Top 100 Leaderboard.',
    ],
    faq_ko: [
      {
        q: '실시간 랭킹대전에서도 3장=3배 각성이 적용되나요?',
        a: '아니요. LIVE 실시간 랭킹대전은 공정한 1배 룰로 진행되어 모든 플레이어가 동등한 카드 스탯으로 승부합니다.',
      },
      {
        q: '네트워크가 끊기거나 오프라인일 때는 전적이 사라지나요?',
        a: '모든 전적은 로컬스토리지에 1차 보존되며, Circuit Breaker 기반 자동 재동기화 큐를 통해 복구 시 안전하게 랭킹 서버에 반영됩니다.',
      },
    ],
    faq_en: [
      {
        q: 'Is 3x Awakening active in LIVE Ranked Arena?',
        a: 'No. LIVE Ranked Arena strictly uses the Fair 1x Rule so every player competes on equal card stats.',
      },
      {
        q: 'Will my rank or match stats be lost if Supabase is temporarily unreachable?',
        a: 'Never. Your localStorage profile preserves every match immediately, and the Circuit Breaker sync queue replays updates once connectivity returns.',
      },
    ],
    created_at: '2026-11-28T14:00:00Z',
    updated_at: '2026-11-29T07:25:00Z',
    views: 2150,
    likes: 203,
    comment_count: 0,
  },
];
