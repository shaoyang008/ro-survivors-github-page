import {homunculusMode,canChooseHomunculus} from "./loadout.js";
const forms = [
  ["filir", "Filir", "飛裡勒", "フィーリル", "Single-target strikes", "單體攻擊・額外暴擊"],
  ["vanilmirth", "Vanilmirth", "巴尼米勒斯", "バニルミルト", "Random elemental bolts", "隨機元素箭術"],
  ["amistr", "Amistr", "艾咪斯可魯", "アミストル", "Taunt and shockwave", "吸引怪物・範圍震擊"],
  ["lif", "Lif", "麗扶", "リーフ", "Party regeneration", "群體持續治療"],
];

export function chooseHomunculusForm(game, card, accept, picker, translate, deadline) {
  if (card.id !== "call_homunculus" || game.skillLevel(card.id) > 0) {
    accept(card);
    return;
  }
  if (!canChooseHomunculus(game)) {
    // A restored stale offer can predate the slot reservation rules.
    if (game.events?.onLevelUp) game.events.onLevelUp(game.rollChoices());
    return;
  }
  const count = homunculusMode(game);
  if (count === 4) { accept(card); return; }
  const selected = [];
  const show = () => {
    const choices = forms.filter(([id]) => !selected.includes("homun_"+id));
    const cards = choices.map(([id, name, chinese, japanese, role, zhRole]) => ({
      name: translate(name, name, chinese, name, japanese),
      icon: new URL("../../assets/icons/homun_" + id + ".png", import.meta.url).href,
      color: "#79b980",
      lines: [translate(role, role, zhRole, role, role)],
    }));
    let chosen = false;
    picker({
      title: translate("Elige un homúnculo", "Choose a Homunculus", "選擇人工生命體", "Escolha um homúnculo", "ホムンクルスを選択") + (count===2 ? ` (${selected.length+1}/2)` : ""),
      cards, compact: false, deadline: deadline(),
      onPick(index) {
        if (chosen || !choices[index]) return;
        chosen = true;
        selected.push("homun_"+choices[index][0]);
        if (selected.length < count) { show(); return; }
        game.mochiHomunculusChoices = selected;
        game.mochiHomunculusSheet = selected[0];
        accept(card);
      },
    });
  };
  show();
}
