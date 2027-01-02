--!strict
-- ReplicatedStorage/Shared/D2Formulas (ModuleScript)
-- Authentic Diablo II Stat, Resistance, Hit Chance, Block, FCR/IAS/FRW Breakpoints & Combat Formulas
-- Ported faithfully from src/dia/diaD2CombatFormulas.ts & src/dia/diaRpgState.ts

local SkillsData = require(script.Parent:WaitForChild("SkillsData"))
local StoryData = require(script.Parent:WaitForChild("StoryData"))

local D2Formulas = {}

export type StatAlloc = {
	str: number,
	dex: number,
	vit: number,
	ene: number,
}

export type DerivedStats = {
	str: number,
	dex: number,
	vit: number,
	ene: number,
	maxHp: number,
	maxMp: number,
	atk: number,
	spellPowerPct: number,
	attackRating: number,
	def: number,
	blockChance: number,
	crit: number,
	fcrPct: number,
	iasPct: number,
	frwPct: number,
	fcrMult: number,
	iasMult: number,
	frwMult: number,
	lifeLeech: number,
	manaLeech: number,
	crushingBlow: number,
	physDr: number,
	fireRes: number,
	coldRes: number,
	lightRes: number,
	poisonRes: number,
	allSkills: number,
	statPointsTotal: number,
	statPointsLeft: number,
	skillPointsTotal: number,
	skillPointsLeft: number,
}

-- Authentic D2R FCR Frame Breakpoints: { { fcrThreshold, frames } }
local FCR_TABLES: { [string]: { { number } } } = {
	sorceress = { { 0, 13 }, { 9, 12 }, { 20, 11 }, { 37, 10 }, { 63, 9 }, { 105, 8 }, { 200, 7 } },
	barbarian = { { 0, 13 }, { 9, 12 }, { 20, 11 }, { 37, 10 }, { 63, 9 }, { 105, 8 }, { 200, 7 } },
	paladin = { { 0, 15 }, { 9, 14 }, { 18, 13 }, { 30, 12 }, { 48, 11 }, { 75, 10 }, { 125, 9 } },
	necromancer = { { 0, 15 }, { 9, 14 }, { 18, 13 }, { 30, 12 }, { 48, 11 }, { 75, 10 }, { 125, 9 } },
	assassin = { { 0, 16 }, { 8, 15 }, { 16, 14 }, { 27, 13 }, { 42, 12 }, { 65, 11 }, { 102, 10 }, { 174, 9 } },
	amazon = { { 0, 19 }, { 7, 18 }, { 14, 17 }, { 22, 16 }, { 32, 15 }, { 48, 14 }, { 68, 13 }, { 99, 12 }, { 152, 11 } },
	druid = { { 0, 18 }, { 4, 17 }, { 10, 16 }, { 19, 15 }, { 30, 14 }, { 46, 13 }, { 68, 12 }, { 99, 11 }, { 163, 10 } },
	warlock = { { 0, 14 }, { 9, 13 }, { 20, 12 }, { 37, 11 }, { 63, 10 }, { 105, 9 }, { 175, 8 } },
}

function D2Formulas.getFcrMult(classId: string, fcrPct: number): number
	local tbl = FCR_TABLES[classId] or FCR_TABLES.barbarian
	local baseFrames = tbl[1][2]
	local frames = baseFrames
	for _, entry in tbl do
		if fcrPct >= entry[1] then
			frames = entry[2]
		end
	end
	return math.clamp(frames / baseFrames, 0.5, 1.0)
end

function D2Formulas.getIasMult(iasPct: number, wsm: number?): number
	local ias = math.max(0, iasPct)
	local eias = math.floor(120 * ias / (120 + ias)) - math.clamp(wsm or 0, -35, 25)
	local effRate = math.clamp(100 + eias, 55, 220)
	return math.clamp(100 / effRate, 0.45, 1.32)
end

function D2Formulas.getFrwMult(frwPct: number): number
	local frw = math.max(0, frwPct)
	local eff = math.floor(150 * frw / (150 + frw))
	return math.min(1.72, 1 + eff / 115)
end

function D2Formulas.getTotalStatPoints(level: number): number
	-- 5 starter points at Lv1 + 5 per level up
	return math.max(1, level) * 5
end

function D2Formulas.getTotalSkillPoints(level: number): number
	-- Starter skill Rank 1 + 1 free point at Lv1 + 1 per level up
	return math.max(1, level) + 1
end

function D2Formulas.getAutoStatWeights(classId: string, hardSkills: { [string]: number }): (number, number, number, number)
	-- Returns (strW, dexW, vitW, eneW) summing to 1.0
	if classId == "barbarian" then
		return 0.35, 0.15, 0.50, 0.0
	elseif classId == "paladin" then
		return 0.25, 0.25, 0.50, 0.0
	elseif classId == "amazon" or classId == "assassin" then
		return 0.20, 0.35, 0.45, 0.0
	elseif classId == "druid" then
		if (hardSkills["dru_werewolf"] or 0) > 0 or (hardSkills["dru_werebear"] or 0) > 0 then
			return 0.30, 0.20, 0.50, 0.0
		end
		return 0.15, 0.0, 0.55, 0.30
	else
		-- sorceress, necromancer, warlock
		return 0.15, 0.0, 0.55, 0.30
	end
end

function D2Formulas.computeMonsterAr(mlvl: number, isBoss: boolean): number
	if isBoss then
		return 110 + mlvl * 20
	end
	return 40 + mlvl * 12
end

function D2Formulas.computeMonsterDef(mlvl: number, isBoss: boolean): number
	if isBoss then
		return 45 + mlvl * 14
	end
	return 16 + mlvl * 8
end

function D2Formulas.computeHitChance(ar: number, enemyDef: number, clvl: number, mlvl: number): number
	local a = math.max(25, ar)
	local d = math.max(10, enemyDef)
	local c = math.max(1, clvl)
	local m = math.max(1, mlvl)
	return math.clamp(math.floor(200 * (a / (a + d)) * (c / (c + m)) + 0.5), 5, 95)
end

function D2Formulas.computeEnemyHitChance(monsterAr: number, playerDef: number, mlvl: number, clvl: number, isRunning: boolean): number
	if isRunning then
		-- D2 classic running penalty softened slightly for mobile ARPG feel (88% instead of 95%)
		return 88
	end
	local a = math.max(20, monsterAr)
	local d = math.max(10, playerDef)
	local m = math.max(1, mlvl)
	local c = math.max(1, clvl)
	return math.clamp(math.floor(200 * (a / (a + d)) * (m / (m + c)) + 0.5), 5, 95)
end

function D2Formulas.applyElementalRes(rawDmg: number, resVal: number): number
	local clamped = math.clamp(resVal, -100, 95)
	return math.max(1, math.floor(rawDmg * math.max(0.05, 1 - clamped / 100) + 0.5))
end

function D2Formulas.computeCrushingBlowDmg(currentHp: number, isBoss: boolean, isRanged: boolean): number
	if currentHp <= 1 then return 0 end
	local pct = if isBoss then 0.125 else 0.25
	if isRanged then pct *= 0.5 end
	return math.max(1, math.floor(currentHp * pct))
end

function D2Formulas.computeDerivedStats(
	classId: string,
	level: number,
	statAlloc: StatAlloc?,
	hardSkills: { [string]: number }?,
	equipped: { [string]: any }?,
	altarHp: number?,
	altarAtk: number?,
	altarCrit: number?,
	storyRelics: { [string]: boolean }?,
	rebirthCount: number?
): DerivedStats
	local cls = SkillsData.CLASSES[classId] or SkillsData.CLASSES.barbarian
	local lv = math.max(1, level)
	local alloc = statAlloc or { str = 0, dex = 0, vit = 0, ene = 0 }
	local skills = hardSkills or {}

	local invStr = math.max(0, math.floor(alloc.str or 0))
	local invDex = math.max(0, math.floor(alloc.dex or 0))
	local invVit = math.max(0, math.floor(alloc.vit or 0))
	local invEne = math.max(0, math.floor(alloc.ene or 0))

	local gearAtk, gearDef, gearHp, gearMp, gearCrit = 0, 0, 0, 0, 0
	local gearStr, gearDex, gearVit, gearEne = 0, 0, 0, 0
	local gearAr, gearBlock, gearSpellPct = 0, 0, 0
	local gearFcr, gearIas, gearFrw = 0, 0, 0
	local gearLl, gearMl, gearCb, gearDs, gearDr = 0, 0, 0, 0, 0
	local gearAllRes, gearFRes, gearCRes, gearLRes, gearPRes = 0, 0, 0, 0, 0
	local allSkills = 0
	local hasOffhand = false

	if equipped then
		for slot, item in equipped do
			if type(item) ~= "table" then continue end
			local rMult = 1 + (item.reinforce or 0) * 0.15
			gearAtk += math.floor((item.atk or 0) * rMult)
			gearDef += math.floor((item.def or 0) * rMult)
			gearHp += (item.hp or 0)
			gearMp += (item.mp or 0)
			gearCrit += (item.critPct or 0)
			gearStr += (item.str or 0)
			gearDex += (item.dex or 0)
			gearVit += (item.vit or 0)
			gearEne += (item.ene or 0)
			gearAr += (item.ar or 0)
			gearBlock += (item.blockPct or 0)
			gearSpellPct += (item.spellPct or 0)
			gearFcr += (item.fcrPct or 0)
			gearIas += (item.iasPct or 0)
			gearFrw += (item.frwPct or 0)
			gearLl += (item.lifeLeech or 0)
			gearMl += (item.manaLeech or 0)
			gearCb += (item.crushingBlow or 0)
			gearDs += (item.deadlyStrike or 0)
			gearDr += (item.physDr or 0)
			gearAllRes += (item.allRes or 0)
			gearFRes += (item.fireRes or 0)
			gearCRes += (item.coldRes or 0)
			gearLRes += (item.lightRes or 0)
			gearPRes += (item.poisonRes or 0)
			allSkills += (item.allSkills or 0)
			if slot == "offhand" then
				hasOffhand = true
				if (item.blockPct or 0) == 0 then
					gearBlock += 22 -- Default buckler/shield base block
				end
			end
			-- Grant subtle authentic D2 secondary stats from v1 rarity items
			if item.rarity == "unique" then
				gearAllRes += 10
				gearFcr += 10
				gearIas += 10
				gearLl += 3
				gearCb += 8
				allSkills += 1
			elseif item.rarity == "rare" then
				gearAllRes += 5
				gearFcr += 5
				gearIas += 5
				gearLl += 2
			elseif item.rarity == "magic" then
				gearAllRes += 2
			end
		end
	end

	-- Aggregate invested skill passive/stat bonuses (exact diaRpgState.ts rule)
	local skillAtkPct, skillSpellPct, skillHpFlat, skillMpFlat = 0, 0, 0, 0
	local skillDefPct, skillCritPct, skillBlockPct, skillArPct = 0, 0, 0, 0
	local skillAllRes, skillFRes, skillCRes, skillLRes, skillPRes = 0, 0, 0, 0, 0
	local skillPointsSpent = 0

	-- Apply permanent Act 1 Story Relics
	if storyRelics then
		for _, ep in StoryData.EPISODES do
			local rel = ep.relic
			if rel and storyRelics[rel.id] then
				gearAtk += (rel.atk or 0)
				gearHp += (rel.hp or 0)
				skillDefPct += (rel.defPct or 0)
				gearFrw += (rel.frwPct or 0)
			end
		end
	end

	for sid, hardRank in skills do
		local hr = math.max(0, math.floor(hardRank or 0))
		if hr <= 0 then continue end
		skillPointsSpent += hr
		local sk = SkillsData.SKILLS[sid]
		if not sk then continue end
		local eff = hr + allSkills
		local b = sk.bonus
		if b then
			skillAtkPct += (b.atkPct or 0) * eff
			skillSpellPct += (b.spellPct or 0) * eff
			skillHpFlat += (b.hpFlat or 0) * eff
			skillMpFlat += (b.mpFlat or 0) * eff
			skillDefPct += (b.defPct or 0) * eff
			skillCritPct += (b.critPct or 0) * eff
			skillBlockPct += (b.blockPct or 0) * eff
			skillArPct += (b.arPct or 0) * eff
			skillAllRes += (b.allRes or 0) * eff
			skillFRes += (b.fireRes or 0) * eff
			skillCRes += (b.coldRes or 0) * eff
			skillLRes += (b.lightRes or 0) * eff
			skillPRes += (b.poisonRes or 0) * eff
		end
		-- Authentic D2R defense / speed passive overrides
		if sid == "bar_iron_skin" then
			skillDefPct += 30 + (eff - 1) * 10
		elseif sid == "bar_increased_speed" then
			gearFrw += math.min(45, 10 + (eff - 1) * 3)
		elseif sid == "asn_burst_of_speed" then
			gearIas += math.min(45, 12 + (eff - 1) * 3)
			gearFrw += math.min(35, 10 + (eff - 1) * 2)
		elseif sid == "pal_fanaticism" then
			gearIas += math.min(35, 12 + (eff - 1) * 2)
		elseif sid == "pal_vigor" then
			gearFrw += math.min(35, 10 + (eff - 1) * 2)
		elseif sid == "bar_frenzy" then
			gearIas += math.min(30, 8 + (eff - 1) * 2)
		elseif sid == "pal_holy_shield" then
			skillDefPct += math.floor((25 + (eff - 1) * 15) * 0.25)
			skillBlockPct += math.floor((14 + math.min(24, math.floor((eff - 1) * 1.3))) * 0.25)
		elseif sid == "bar_bash" or sid == "pal_smite" or sid == "bar_whirlwind" then
			gearCb += math.min(15, eff)
		elseif sid == "asn_cobra_strike" or sid == "nec_life_tap" or sid == "dru_feral_rage" or sid == "dru_hunger" or sid == "war_hex_siphon" then
			gearLl += math.min(10, 2 + math.floor(eff * 0.5))
			gearMl += math.min(8, 1 + math.floor(eff * 0.4))
		end
	end

	local totalStr = cls.baseStr + invStr + gearStr
	local totalDex = cls.baseDex + invDex + gearDex
	local totalVit = cls.baseVit + invVit + gearVit
	local totalEne = cls.baseEne + invEne + gearEne

	-- Life & Mana (scaled comfortably for Act 1 ARPG HP pool while honoring VIT/ENE formulas)
	local baseHpPool = cls.baseHp * 2.2 + invVit * cls.hpPerVit * 2.0 + (lv - 1) * (cls.hpPerLevel * 8) + gearHp + skillHpFlat + gearVit * cls.hpPerVit * 2.0
	local baseMpPool = cls.baseMp * 2.4 + invEne * cls.mpPerEne * 2.0 + (lv - 1) * (cls.mpPerLevel * 5) + gearMp + skillMpFlat + gearEne * cls.mpPerEne * 2.0

	-- Starlight Altar blessings (Celia) & Reincarnation Blessing (+15% MaxHP & +15% ATK per rebirth)
	local aHp = altarHp or 0
	local aAtk = altarAtk or 0
	local aCrit = altarCrit or 0
	local rb = math.max(0, math.floor(rebirthCount or 0))
	if aHp > 0 then baseHpPool = math.floor(baseHpPool * (1 + aHp * 0.12)) end
	if rb > 0 then baseHpPool = math.floor(baseHpPool * (1 + rb * 0.15)) end

	-- Attack Rating, Defense, Block Chance
	local baseAr = math.max(25, totalDex * 5 - 35 + gearAr + lv * 10)
	local attackRating = math.floor(baseAr * (1 + skillArPct / 100) + 0.5)

	local baseDef = math.floor(totalDex / 4) + gearDef + 10 + lv * 2
	local defense = math.floor(baseDef * (1 + skillDefPct / 100) + 0.5)

	local totalBlocking = gearBlock + (if hasOffhand and gearBlock > 0 then cls.classBlockBonus else 0) + skillBlockPct
	local blockChance = if totalBlocking > 0
		then math.clamp(math.floor((totalBlocking * math.max(0, totalDex - 15)) / math.max(1, lv * 2)), 0, 75)
		else 0

	-- Weapon Stat ED & Spell Power
	local isRangedCls = (classId == "amazon")
	local statEdPct = if isRangedCls then totalDex * 1.0 elseif classId == "assassin" then (totalStr * 0.75 + totalDex * 0.75) else totalStr * 1.0
	local rawAtk = math.max(14, 18 + gearAtk + (lv - 1) * 3.8)
	local atk = math.floor(rawAtk * (1 + (statEdPct + skillAtkPct) / 100) + 0.5)
	if aAtk > 0 then atk = math.floor(atk * (1 + aAtk * 0.10)) end
	if rb > 0 then atk = math.floor(atk * (1 + rb * 0.15)) end

	local spellPowerPct = math.floor(totalEne * 1.25 + gearSpellPct + skillSpellPct + gearFcr * 0.35 + rb * 10 + 0.5)

	-- Critical Strike + Deadly Strike sequential roll
	local baseCrit = math.clamp(6 + totalDex * 0.15 + gearCrit + skillCritPct + aCrit * 4, 5, 85)
	local combinedCrit = math.min(95, math.floor(baseCrit + ((100 - baseCrit) * math.clamp(gearDs, 0, 100)) / 100 + 0.5))

	-- 4 Elemental Resistances (Normal cap 75%)
	local fireRes = math.clamp(math.floor(gearAllRes + gearFRes + skillAllRes + skillFRes + 0.5), -100, 75)
	local coldRes = math.clamp(math.floor(gearAllRes + gearCRes + skillAllRes + skillCRes + 0.5), -100, 75)
	local lightRes = math.clamp(math.floor(gearAllRes + gearLRes + skillAllRes + skillLRes + 0.5), -100, 75)
	local poisonRes = math.clamp(math.floor(gearAllRes + gearPRes + skillAllRes + skillPRes + 0.5), -100, 75)
	local physDr = math.clamp(gearDr, 0, 50)

	local statTotal = D2Formulas.getTotalStatPoints(lv)
	local statSpent = invStr + invDex + invVit + invEne
	local skillTotal = D2Formulas.getTotalSkillPoints(lv)

	return {
		str = totalStr,
		dex = totalDex,
		vit = totalVit,
		ene = totalEne,
		maxHp = math.max(80, math.floor(baseHpPool + 0.5)),
		maxMp = math.max(40, math.floor(baseMpPool + 0.5)),
		atk = math.max(12, atk),
		spellPowerPct = spellPowerPct,
		attackRating = attackRating,
		def = math.max(8, defense),
		blockChance = blockChance,
		crit = combinedCrit,
		fcrPct = gearFcr,
		iasPct = gearIas,
		frwPct = gearFrw,
		fcrMult = D2Formulas.getFcrMult(classId, gearFcr),
		iasMult = D2Formulas.getIasMult(gearIas, 0),
		frwMult = D2Formulas.getFrwMult(gearFrw),
		lifeLeech = math.min(25, gearLl),
		manaLeech = math.min(20, gearMl),
		crushingBlow = math.min(60, gearCb),
		physDr = physDr,
		fireRes = fireRes,
		coldRes = coldRes,
		lightRes = lightRes,
		poisonRes = poisonRes,
		allSkills = allSkills,
		statPointsTotal = statTotal,
		statPointsLeft = math.max(0, statTotal - statSpent),
		skillPointsTotal = skillTotal,
		skillPointsLeft = math.max(0, skillTotal - skillPointsSpent),
	}
end

return D2Formulas
