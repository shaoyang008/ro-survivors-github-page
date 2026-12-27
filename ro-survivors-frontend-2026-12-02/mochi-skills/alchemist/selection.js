const forms = [
  ["filir", "Filir", "飛裡勒", "フィーリル"],
  ["vanilmirth", "Vanilmirth", "巴尼米勒斯", "バニルミルト"],
  ["amistr", "Amistr", "艾咪斯可魯", "アミストル"],
  ["lif", "Lif", "麗扶", "リーフ"],
];

export function chooseHomunculusForm(game, card, accept, picker, translate, deadline) {
  if (card.id !== "call_homunculus" || game.skillLevel(card.id) > 0) {
    accept(card);
    return;
  }
  const cards = forms.map(([id, name, chinese, japanese]) => ({
    name: translate(name, name, chinese, name, japanese),
    icon: new URL("../../assets/icons/homun_" + id + ".png", import.meta.url).href,
    color: "#79b980",
    lines: [],
  }));
  let chosen = false;
  picker({
    title: translate("Elige un homúnculo", "Choose a Homunculus", "選擇人工生命體", "Escolha um homúnculo", "ホムンクルスを選択"),
    cards,
    compact: true,
    deadline: deadline(),
    onPick(index) {
      if (chosen || !forms[index]) return;
      chosen = true;
      game.mochiHomunculusSheet = "homun_" + forms[index][0];
      accept(card);
    },
  });
}
