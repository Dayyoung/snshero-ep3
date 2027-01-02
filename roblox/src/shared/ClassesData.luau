--!strict
-- ReplicatedStorage/Shared/ClassesData (ModuleScript)
-- Phase 2-A: All 8 Playable Diablo II Classes backed by SkillsData (240 Skills)

local SkillsData = require(script.Parent:WaitForChild("SkillsData"))

export type ClassSummary = {
	id: string,
	i18nKey: string,
	descKey: string,
	spriteKey: string,
	accent: Color3,
	baseHp: number,
	baseMp: number,
	baseAtk: number,
	baseDef: number,
	walkSpeed: number,
	starterSkillId: string,
}

local ClassesData: { [string]: ClassSummary } = {}

for _, cid in SkillsData.CLASS_ORDER do
	local c = SkillsData.CLASSES[cid]
	ClassesData[cid] = {
		id = cid,
		i18nKey = "cls_" .. cid,
		descKey = "cls_" .. cid .. "_desc",
		spriteKey = c.spriteKey,
		accent = c.accent,
		baseHp = math.floor(c.baseHp * 2.2),
		baseMp = math.floor(c.baseMp * 2.4),
		baseAtk = 26,
		baseDef = 12,
		walkSpeed = c.walkSpeed,
		starterSkillId = c.starterSkillId,
	}
end

return ClassesData
