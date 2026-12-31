--!strict
-- ReplicatedStorage/Shared/I18n (ModuleScript)
-- Global English (default) + Korean (ko-kr) localization dictionary for SNSHero Roblox v1.0 (Act 1)

local I18n = {}

export type Lang = "en" | "ko"

local DICT: { [string]: { en: string, ko: string } } = {
	-- Branding & Zones
	game_title = { en = "SNSHero · Act 1", ko = "SNSHero · Act 1" },
	zone_elwin_town = { en = "Elwin Village (Safe Hub)", ko = "엘윈 마을 (안전 허브)" },
	zone_act1_wilds = { en = "Northern Wilds (Lv 1–4)", ko = "북방 설원 들판 (Lv 1~4)" },
	zone_redglass_court = { en = "Red Glass Courtyard (Lv 5–8)", ko = "붉은 유리 궁정 광장 (Lv 5~8)" },
	zone_lucian_sanctum = { en = "Red Court Sanctum · Boss", ko = "붉은 궁정 성소 · 보스전" },
	zone_abyss_tower = { en = "Abyssal Infinite Tower", ko = "심연의 무한의 탑" },

	-- Classes
	cls_barbarian = { en = "Barbarian", ko = "바바리안" },
	cls_barbarian_desc = { en = "Mighty melee warrior. Cleaves hordes with Whirlwind & boosts party HP.", ko = "강력한 근접 전사. 소용돌이로 적을 휩쓸고 파티 체력을 증폭합니다." },
	cls_sorceress = { en = "Sorceress", ko = "소서리스" },
	cls_sorceress_desc = { en = "Elemental archmage. Blasts foes with Fire Ball, Frost Nova & Meteor.", ko = "원소 대마법사. 화염구·서릿발·운석 낙하와 순간이동으로 전장을 지배합니다." },
	cls_amazon = { en = "Amazon", ko = "아마존" },
	cls_amazon_desc = { en = "Agile ranger. Rains Multi-Shot volleys, Freezing Arrows & Lightning Fury.", ko = "민첩한 원거리 궁수. 다발 사격·빙결 화살·번개의 격노로 적을 관통합니다." },

	-- Skills (3 Classes x 4)
	sk_bar_bash = { en = "Bash", ko = "강타" },
	sk_bar_whirlwind = { en = "Whirlwind", ko = "소용돌이" },
	sk_bar_leap_attack = { en = "Leap Slam", ko = "도약 강타" },
	sk_bar_battle_orders = { en = "War Cry", ko = "전투 지시" },

	sk_sor_fire_ball = { en = "Fire Ball", ko = "화염구" },
	sk_sor_frost_nova = { en = "Frost Nova", ko = "서릿발" },
	sk_sor_teleport = { en = "Teleport", ko = "순간이동" },
	sk_sor_meteor = { en = "Meteor", ko = "운석 낙하" },

	sk_ama_magic_arrow = { en = "Arrow", ko = "마법 화살" },
	sk_ama_multiple_shot = { en = "Multi-Shot", ko = "다발 사격" },
	sk_ama_freezing_arrow = { en = "Frost Arrow", ko = "빙결 화살" },
	sk_ama_lightning_fury = { en = "Thunder", ko = "번개 격노" },

	sk_dash = { en = "Dash", ko = "대시" },
	pot_hp = { en = "HP Pot", ko = "체력 물약" },
	pot_mp = { en = "MP Pot", ko = "마나 물약" },

	-- Enemies & Bosses
	mob_frostwolf = { en = "Northern Frostwolf", ko = "북방 서리늑대" },
	mob_crimsonraider = { en = "Crimson Raider", ko = "진홍 약탈자" },
	mob_redglass_lancer = { en = "Red Glass Lancer", ko = "붉은 유리 창병" },
	mob_palaceguard = { en = "Imperial Palace Guard", ko = "황궁 친위대" },
	mob_necrotic_viper = { en = "Necrotic Viper", ko = "사령 독사" },
	boss_artus = { en = "Death Knight Artus", ko = "토벌대장 아르투스" },
	boss_lucian = { en = "Chancellor Lucian", ko = "재상 루시안" },
	boss_lucian_sub = { en = "ACT I BOSS · LORD OF THE RED COURT", ko = "ACT I 보스 · 붉은 궁정의 권신" },
	boss_lucian_quote = { en = "You walked straight into the lion's den! Burn in crimson flame and venom!", ko = "호랑이 굴에 제 발로 들어왔구나! 진홍의 독과 불꽃 속에 잿더미가 되어라!" },
	pat_poison_nova = { en = "POISON NOVA!", ko = "독성 노바!" },
	pat_venom_bolts = { en = "5-WAY VENOM!", ko = "5갈래 맹독탄!" },
	pat_crimson_beam = { en = "CRIMSON BEAM!", ko = "진홍 처형 광선!" },

	-- NPCs
	npc_gawain = { en = "Gawain · Armory", ko = "가웨인 · 무기고" },
	npc_grimli = { en = "Grimli · Forge & Shop", ko = "그림리 · 대장간" },
	npc_elwin = { en = "Elwin · Vault Bank", ko = "엘윈 · 금고 은행" },
	npc_balian = { en = "Balian · Tavern", ko = "발리안 · 선술집" },
	npc_malfuon = { en = "Malfuon · Portal Guide", ko = "말퓨온 · 포탈 안내" },
	npc_celia = { en = "Celia · Starlight Altar", ko = "실리아 · 별빛 제단" },

	-- Starlight Altar & Act 1 Quest Tracker
	altar_hp = { en = "Starlight Vitality (+12% Max HP)", ko = "별빛 생명력 (최대 HP +12%)" },
	altar_atk = { en = "Starlight Might (+10% ATK)", ko = "별빛 권능 (공격력 +10%)" },
	altar_crit = { en = "Starlight Precision (+4% Crit)", ko = "별빛 정밀 (치명타 +4%)" },
	lbl_bless = { en = "Bless", ko = "축복" },
	lbl_maxed = { en = "MAX", ko = "최대" },
	lbl_rank = { en = "Rank", ko = "랭킹" },
	lbl_leaderboard = { en = "Infinite Tower Leaderboard", ko = "무한의 탑 랭킹" },
	lbl_bgm_on = { en = "BGM ON", ko = "음악 켬" },
	lbl_bgm_off = { en = "BGM OFF", ko = "음악 끔" },
	q_title = { en = "ACT I QUEST", ko = "ACT I 퀘스트" },
	q_step1 = { en = "Hunt 3 Field Monsters", ko = "필드 몬스터 3마리 처치" },
	q_step2 = { en = "Equip, Reinforce, or Bless Altar", ko = "장비 장착·강화 또는 별빛 제단 축복" },
	q_step3 = { en = "Clear Tower F1 or Defeat Lucian", ko = "무한의 탑 1층 또는 루시안 격파" },
	q_done = { en = "Act I Mastery Complete!", ko = "Act I 여정 완료!" },

	-- Prompts & Co-op Staging
	prompt_talk = { en = "Talk", ko = "대화하기" },
	prompt_pickup = { en = "Pick Up", ko = "줍기" },
	prompt_chest = { en = "Open Reward Chest", ko = "보상 상자 열기" },
	prompt_warp_boss = { en = "Warp to Boss & Tower Plaza", ko = "보스·타워 광장 이동" },
	prompt_warp_town = { en = "Return to Elwin Village", ko = "엘윈 마을 귀환" },

	boss_pad_title = { en = "ACT I BOSS: CHANCELLOR LUCIAN", ko = "ACT I 보스: 재상 루시안" },
	boss_pad_sub = { en = "Lv.5+ · Step on ring (1–4P Co-op)", ko = "권장 Lv.5+ · 링 위 1~4인 보스 협동" },
	tower_pad_title = { en = "INFINITE TOWER CO-OP", ko = "무한의 탑 협동 도전" },
	tower_pad_sub = { en = "Lv.1+ · Step on ring · Nearby Join!", ko = "권장 Lv.1+ · 보스 근처 유저 즉시 합류!" },

	coop_nearby_banner = { en = "Tower Co-op Recruiting nearby! Join Party", ko = "근처에서 무한의 탑 협동 모집 중! 함께 도전" },
	coop_join_btn = { en = "JOIN NOW", ko = "즉시 합류" },
	coop_ready_btn = { en = "START NOW", ko = "바로 출발" },
	coop_leave_btn = { en = "LEAVE", ko = "대기 취소" },
	coop_reviving = { en = "Reviving fallen ally...", ko = "쓰러진 동료 부활 중..." },
	coop_downed = { en = "DOWNED! Stand near ally to revive", ko = "전투 불능! 동료가 가까이 오면 부활합니다" },

	tower_floor_hdr = { en = "INFINITE TOWER · FLOOR", ko = "무한의 탑 · 층" },
	tower_clear_title = { en = "FLOOR CLEARED!", ko = "층 클리어!" },
	tower_next_btn = { en = "NEXT FLOOR (+50% HP/MP)", ko = "다음 층 계속 (+50% 회복)" },
	tower_extract_btn = { en = "EXTRACT TO PLAZA", ko = "보상 챙겨 광장 귀환" },

	boss_victory = { en = "CHANCELLOR LUCIAN DEFEATED!", ko = "재상 루시안 격파!" },
	boss_defeat = { en = "PARTY DEFEATED · RETURNING TO PLAZA", ko = "파티 전멸 · 광장으로 복귀합니다" },

	-- HUD & Modals
	btn_bag = { en = "Gear", ko = "장비/가방" },
	btn_town = { en = "Town", ko = "마을 귀환" },
	lang_toggle = { en = "한국어", ko = "EN" },
	lbl_level = { en = "Lv.", ko = "Lv." },
	lbl_gold = { en = "Gold", ko = "골드" },
	lbl_bank_gold = { en = "Bank Vault", ko = "은행 예치금" },
	lbl_best_tower = { en = "Best Floor", ko = "최고 탑 층" },
	lbl_equip = { en = "Equip", ko = "장착" },
	lbl_sell = { en = "Sell", ko = "판매" },
	lbl_close = { en = "Close", ko = "닫기" },
	lbl_buy = { en = "Buy", ko = "구매" },
	lbl_reinforce = { en = "Reinforce Weapon (+15% ATK)", ko = "무기 강화 (공격력 +15%)" },
	lbl_deposit = { en = "Deposit All Gold", ko = "전액 예치" },
	lbl_withdraw = { en = "Withdraw All Gold", ko = "전액 출금" },
	lbl_rest = { en = "Rest & Full Restore (Free)", ko = "화롯가 휴식 (HP/MP 전회복 · 무료)" },
	lbl_switch_class = { en = "Switch Class", ko = "직업 전환" },
	lbl_active = { en = "ACTIVE", ko = "장착중" },
	lbl_free_tag = { en = "100% Free v1.0 · No Pay-to-Win", ko = "v1.0 100% 무료 · 무과금 플레이" },

	-- Slots & Rarities
	slot_weapon = { en = "Weapon", ko = "무기" },
	slot_offhand = { en = "Off-Hand", ko = "보조" },
	slot_helm = { en = "Helm", ko = "투구" },
	slot_armor = { en = "Armor", ko = "갑옷" },
	slot_gloves = { en = "Gloves", ko = "장갑" },
	slot_belt = { en = "Belt", ko = "벨트" },
	slot_boots = { en = "Boots", ko = "부츠" },
	slot_amulet = { en = "Amulet", ko = "목걸이" },
	slot_ring1 = { en = "Ring 1", ko = "반지1" },
	slot_ring2 = { en = "Ring 2", ko = "반지2" },

	rar_normal = { en = "Normal", ko = "일반" },
	rar_magic = { en = "Magic", ko = "매직" },
	rar_rare = { en = "Rare", ko = "레어" },
	rar_unique = { en = "Unique", ko = "유니크" },

	toast_levelup = { en = "LEVEL UP!", ko = "레벨 업!" },
	toast_rested = { en = "Rested at Elwin Tavern! HP & MP fully restored.", ko = "엘윈 선술집에서 휴식하여 HP·MP가 모두 회복되었습니다!" },
	toast_loot = { en = "Obtained:", ko = "획득:" },
	toast_reinforced = { en = "Weapon reinforced!", ko = "무기 강화 성공!" },
	toast_no_gold = { en = "Not enough Gold!", ko = "골드가 부족합니다!" },
	toast_quest_clear = { en = "Quest Complete!", ko = "퀘스트 완료!" },
	toast_altar = { en = "Starlight Blessing upgraded!", ko = "별빛 축복 강화 성공!" },
	toast_sold = { en = "Sold for", ko = "판매 완료:" },
}

function I18n.detectLocale(localeId: string?): Lang
	if type(localeId) == "string" and string.sub(string.lower(localeId), 1, 2) == "ko" then
		return "ko"
	end
	return "en"
end

function I18n.t(lang: Lang, key: string): string
	local entry = DICT[key]
	if not entry then return key end
	return if lang == "ko" then entry.ko else entry.en
end

return I18n
