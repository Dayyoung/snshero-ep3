--!strict
-- ReplicatedStorage/Shared/I18n (ModuleScript)
-- English default + Korean localization (matches Roblox LocaleId, with manual toggle)

local I18n = {}

export type Lang = "en" | "ko"

local DICT: { [string]: { en: string, ko: string } } = {
	game_title = { en = "SNSHero · HD-2D Tech Spike", ko = "SNSHero · HD-2D 기술 검증" },
	class_barbarian = { en = "Barbarian", ko = "바바리안" },
	mob_frostwolf = { en = "Northern Frostwolf", ko = "북방 서리늑대" },
	skill_bash = { en = "Bash", ko = "강타" },
	skill_whirlwind = { en = "Whirlwind", ko = "소용돌이" },
	skill_dash = { en = "Dash", ko = "회피 대시" },
	hud_kills = { en = "Slain", ko = "처치" },
	hud_hp = { en = "HP", ko = "생명력" },
	hud_mp = { en = "MP", ko = "마나" },
	hint_pc = { en = "WASD Move · LMB/J Bash · Q/1 Whirlwind · Space Dash", ko = "WASD 이동 · 좌클릭/J 강타 · Q/1 소용돌이 · Space 대시" },
	hint_touch = { en = "Stick Move · Tap Action Buttons to Fight", ko = "조이스틱 이동 · 우측 버튼 터치로 전투" },
	crit_label = { en = "CRIT!", ko = "치명타!" },
	respawn_mob = { en = "Frostwolf prowls again...", ko = "서리늑대가 다시 나타났습니다..." },
	lang_toggle = { en = "한국어", ko = "EN" },
}

function I18n.detectLocale(localeId: string?): Lang
	if type(localeId) == "string" and string.sub(string.lower(localeId), 1, 2) == "ko" then
		return "ko"
	end
	return "en"
end

function I18n.t(lang: Lang, key: string): string
	local entry = DICT[key]
	if not entry then
		return key
	end
	return if lang == "ko" then entry.ko else entry.en
end

return I18n
