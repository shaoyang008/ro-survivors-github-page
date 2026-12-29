// Preserve the native Bioethics branch, its skill learn nodes, Flora paths
// and common passives. Retire only the obsolete Homunculus path IDs.
export function reviseBioethics(native, branch) {
  const retired = new Set(["s1a1","s1a2","s1a3","s1af","s1b1","s1b2","s1b3","s1bf"]);
  const tr = (en, zh) => {
    native.translations["zh-TW"][en] = zh;
    return en;
  };
  const decorate = (name, zh, icon, maxRank, path, fields, desc) => ({
    name: tr(name,zh), icon, maxRank, ...(path ? {path} : {}), ...fields,
    desc: rank => {
      const [en, chinese] = desc(rank);
      return tr(en,chinese);
    }
  });
  const at = native.talentPosition;
  const spec = "call_homunculus.a", army = "call_homunculus.b";
  const nodes = branch.talents.filter(n=>!retired.has(n.key)).map(n =>
    // Keep Cultivation's ID, rank and row; make room for shared evolution.
    n.key==="p3" ? {...n,col:0} : n);
  nodes.push(
    at(1,0,"homun_spec_power",decorate("Biological Enhancement","生物強化","am_healhomun",3,spec,
      {mod:{skill:"call_homunculus",also:["summon_flora"],per:{dmg:.08}}},
      r=>[`Summon damage +${8*r}%.`,`召喚物傷害 +${8*r}%。`]),"s1"),
    at(3,0,"homun_specialist",decorate("Homunculus Specialization","生命體專精","am_resurrecthomun",1,spec,
      {stat:s=>s.ext.mochiHomunMode=2},
      ()=>["Choose two distinct Homunculi, occupying two skill slots.","取得人工生命體時選擇兩隻不同生命體，占用兩格。"]),"homun_spec_power"),
    at(6,0,"homun_spec_haste",decorate("Biological Activation","生物活化","am_drillmaster",3,spec,
      {mod:{skill:"call_homunculus",also:["summon_flora"],per:{cd:.06}}},
      r=>[`Summon skill haste +${6*r}%.`,`召喚技能冷卻加速 +${6*r}%。`]),"homun_specialist"),
    at(1,1,"homun_army_haste",decorate("Action Training","行動訓練","am_drillmaster",3,army,
      {mod:{skill:"call_homunculus",per:{cd:.06}}},
      r=>[`Homunculus skill haste +${6*r}%.`,`人工生命體冷卻加速 +${6*r}%。`]),"s1"),
    at(3,1,"homun_army",decorate("Homunculus Army","召喚軍團","am_resurrecthomun",1,army,
      {stat:s=>s.ext.mochiHomunMode=4},
      ()=>["Start the run with all four Homunculi, occupying four skill slots.","開局取得四隻人工生命體，占用四格。"]),"homun_army_haste"),
    at(6,1,"homun_army_power",decorate("Complete Cultivation","完全培育","bo_bionics_m",3,army,
      {mod:{skill:"call_homunculus",per:{dmg:.08}},stat:(s,r)=>s.ext.mochiHomunHealing=.08*r},
      r=>[`Homunculus damage and healing +${8*r}%.`,`人工生命體傷害與治療量 +${8*r}%。`]),"homun_army"),
    at(4,2,"homun_evolution",decorate("Homunculus Evolution","生命體進化","mh_goldene_tone",1,null,
      {stat:s=>s.ext.mochiHomunEvolution=1},
      ()=>["All Homunculi evolve and change their action pattern.","所有人工生命體進化並改變行動模式。"]),"s1")
  );
  return {...branch,talents:nodes,paths:{...branch.paths,
    [spec]:{name:tr("Homunculus Specialization","生命體專精"),desc:tr("Choose two companions and combine summon skills.","自選兩隻生命體，搭配其他召喚技能。")},
    [army]:{name:tr("Homunculus Army","召喚軍團"),desc:tr("Command all four companions.","指揮四隻人工生命體。")}
  }};
}
