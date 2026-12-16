import { doubleAttackSkill } from "./double_attack.js";
import { envenomSkill } from "./envenom.js";
import { sandAttackSkill } from "./sand_attack.js";
import { throwStoneSkill } from "./throw_stone.js";
import { hidingSkill } from "./hiding.js";

export const skillPhases = {
  initial: [doubleAttackSkill, envenomSkill],
  attacks: [sandAttackSkill, throwStoneSkill],
  buffs: [hidingSkill]
};
