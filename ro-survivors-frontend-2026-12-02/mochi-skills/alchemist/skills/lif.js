export const lif = {
  id: "homun_lif", name: "Lif", zhName: "麗扶",
  description: "Grants regeneration to the owner and nearby allies. Cards improve healing per second, duration or frequency.",
  zhDescription: "為範圍內的主人與隊友施加持續回血。可提升每秒治療量、持續時間與施放頻率。",
  type: "buff", cd: 9, tags: ["buff"], cards: ["cd", "duration"],
  effects: engine => engine.skillUpgrades.aqua_benedicta.filter(effect => effect.key === "heal").map(effect => ({...effect, base: 8})),
  act({game, pet, weapon, engine}) {
    const rate = weapon.eff("heal") * (1 + game.stats.matk / 150);
    const duration = 5 * (1 + weapon.mod(game).duration);
    if (Math.hypot(game.player.x - pet.x, game.player.y - pet.y) <= 280) {
      game.addBuff("regen", rate, duration, weapon.id);
      engine.healEffect(game, game.player.x, game.player.y, () => game.player);
    }
    game.shareParty({src: weapon.id, area: [pet.x, pet.y, 280], buffs: [["regen", rate, duration]]});
    pet.attack(); engine.sound.play("heal", .5, 3);
    engine.healEffect(game, pet.x, pet.y);
    return true;
  }
};
