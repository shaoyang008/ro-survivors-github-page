import {PVP_SECONDS} from "./standalone-pvp-protocol.js";
const age=seconds=>Math.max(0,Math.min(PVP_SECONDS,Number.isFinite(seconds)?seconds:0));

export function pvpNaturalGrowth(seconds){
  const progress=age(seconds)/PVP_SECONDS;
  return {hp:1+progress,damage:1+progress*.5};
}

// Keep Orc Village's opening calibration, then replace its overlapping ramp,
// climb and reference-stage curves with the one gradual PvP strength curve.
// Infinity is runtime-only: the script is never part of a network packet.
export function pvpBattleScript(script,openingCurve={hp:1,dmg:1}){
  const ramp=script.ramp;
  return {...script,mobHp:(script.mobHp??1)*openingCurve.hp,mobAtk:(script.mobAtk??1)*openingCurve.dmg,bosses:[],rare:undefined,runLength:PVP_SECONDS,hpGrowth:Infinity,climb:undefined,hpClimb:undefined,mobCurve:undefined,
    ramp:ramp?{hp:ramp.hp*(ramp.early?.hp??1),damage:ramp.damage,gems:ramp.gems,full:Infinity}:undefined};
}

// EXP progression keeps the map's native gem curve instead of being frozen
// along with the strength ramp. Forwarding itself does not multiply rewards.
export function pvpGemGrowth(script,seconds){
  const ramp=script.ramp;if(!ramp||!ramp.gems)return 1;
  const progress=Math.max(0,Math.min(1,age(seconds)/ramp.full));
  return (ramp.gems+(1-ramp.gems)*progress)/ramp.gems;
}
