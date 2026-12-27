// Knight text. Each row is [en, zh-TW, es, pt-BR, ja]. Numbers are placeholders filled from config.js.
export const KNIGHT_LANGUAGES = Object.freeze(["en", "zh-TW", "es", "pt-BR", "ja"]);

export const skillNames = {
  riding: ["Riding", "騎乘術", "Riding", "Montaria", "ライディング"],
  brandish_spear: ["Brandish Spear", "騎乘攻擊", "Brandish Spear", "Brandir Lança", "ブランディッシュスピア"],
  pierce: ["Spear Stab", "長矛刺擊", "Spear Stab", "Estocada", "スピアスタブ"],
  spear_boomerang: ["Spear Boomerang", "投擲長矛攻擊", "Spear Boomerang", "Lança Bumerangue", "スピアブーメラン"],
  two_hand_quicken: ["Two-Hand Quicken", "雙手劍攻擊速度增加", "Two-Hand Quicken", "Rapidez com Duas Mãos", "ツーハンドクイッケン"],
  bowling_bash: ["Bowling Bash", "怪物互擊", "Bowling Bash", "Impacto de Tyr", "ボウリングバッシュ"]
};

export const branches = [
  {
    name: ["Riding", "騎乘", "Caballería", "Cavalaria", "騎乗"],
    desc: [
      "Riding and Brandish Spear: movement, mount collisions and attacks on the move.",
      "騎乘術與騎乘攻擊：以移動、坐騎碰撞及移動中的武器攻擊為核心。",
      "Riding y Brandish Spear: movimiento, embestidas de la montura y ataques en marcha.",
      "Montaria e Brandir Lança: movimento, colisões da montaria e ataques em movimento.",
      "ライディングとブランディッシュスピア：移動、騎乗衝突、移動中の武器攻撃が中心。"
    ]
  },
  {
    name: ["Spear", "長矛", "Lanza", "Lança", "槍"],
    desc: [
      "Spear Stab and Spear Boomerang: physical skills that pierce lines of enemies.",
      "長矛刺擊與投擲長矛攻擊：以貫穿敵陣的物理技能為核心。",
      "Spear Stab y Spear Boomerang: habilidades físicas que atraviesan filas de enemigos.",
      "Estocada e Lança Bumerangue: habilidades físicas que atravessam fileiras de inimigos.",
      "スピアスタブとスピアブーメラン：敵の列を貫く物理スキルが中心。"
    ]
  },
  {
    name: ["Swordsmanship", "劍術", "Esgrima", "Esgrima", "剣術"],
    desc: [
      "Two-Hand Quicken and Bowling Bash: two-handed sword basic attacks.",
      "雙手劍攻擊速度增加與怪物互擊：以雙手劍普攻為核心。",
      "Two-Hand Quicken y Bowling Bash: ataques básicos con espada a dos manos.",
      "Rapidez com Duas Mãos e Impacto de Tyr: ataques básicos com espada de duas mãos.",
      "ツーハンドクイッケンとボウリングバッシュ：両手剣の通常攻撃が中心。"
    ]
  }
];

export const paths = {
  "riding.light": {
    name: ["Light Cavalry", "輕騎兵", "Caballería ligera", "Cavalaria Ligeira", "軽騎兵"],
    desc: [
      "Faster riding whose speed becomes collision damage, up to Lance Charge.",
      "提高移動速度並將速度轉為碰撞傷害，最終取得衝鋒攻擊。",
      "Cabalgas más rápido y la velocidad se convierte en daño de embestida, hasta Carga de lanza.",
      "Cavalgada mais rápida cuja velocidade vira dano de colisão, até Investida de Lança.",
      "移動速度を高め、速度を衝突ダメージに変える。最終は突撃。"
    ]
  },
  "riding.heavy": {
    name: ["Heavy Cavalry", "重騎兵", "Caballería pesada", "Cavalaria Pesada", "重騎兵"],
    desc: [
      "Armored riding with heavier collisions that stun, up to Iron Cavalry.",
      "提高騎乘期間的防護與單次碰撞傷害並附帶暈眩，最終取得鋼鐵騎兵。",
      "Monta acorazada con embestidas más pesadas que aturden, hasta Caballería de hierro.",
      "Montaria blindada com colisões mais pesadas que atordoam, até Cavalaria de Ferro.",
      "騎乗中の防御と衝突ダメージを高め、スタンを与える。最終は鋼鉄騎兵。"
    ]
  },
  "brandish_spear.dance": {
    name: ["Lance Dance", "槍舞", "Danza de lanza", "Dança da Lança", "槍舞"],
    desc: [
      "A stronger, faster Brandish Spear that becomes a flurry of sweeps.",
      "強化騎乘攻擊的傷害與頻率，最終轉為連續揮擊。",
      "Brandish Spear más fuerte y rápido que se convierte en una ráfaga de barridos.",
      "Brandir Lança mais forte e rápido, que vira uma sequência de varreduras.",
      "ブランディッシュスピアの威力と頻度を高め、最終的に連続薙ぎ払いになる。"
    ]
  },
  "brandish_spear.skirmish": {
    name: ["Skirmish", "掠陣", "Escaramuza", "Escaramuça", "掠陣"],
    desc: [
      "A wider Brandish Spear that becomes a zone moving with you.",
      "擴大騎乘攻擊的範圍並削弱敵人，最終轉為跟隨移動的攻擊區域。",
      "Brandish Spear más amplio que se convierte en una zona que te acompaña.",
      "Brandir Lança mais amplo, que vira uma zona que acompanha você.",
      "ブランディッシュスピアの範囲を広げ、最終的に追従する攻撃領域になる。"
    ]
  },
  "pierce.multi": {
    name: ["Pierce", "連刺", "Pierce", "Perfurar", "ピアース"],
    desc: [
      "Harder, faster thrusts that become a rapid series.",
      "強化刺擊的傷害與頻率，最終轉為多段快速穿刺。",
      "Estocadas más fuertes y rápidas que se convierten en una serie veloz.",
      "Estocadas mais fortes e rápidas, que viram uma série veloz.",
      "突きの威力と頻度を高め、最終的に連続突きになる。"
    ]
  },
  "pierce.sweep": {
    name: ["Spear Sweep", "揮擊", "Barrido de lanza", "Varredura de Lança", "薙ぎ払い"],
    desc: [
      "Longer thrusts that wound, followed by a half-circle sweep.",
      "延長刺擊並附加減益，最終在突刺後追加半圓橫掃。",
      "Estocadas más largas que hieren, seguidas de un barrido en semicírculo.",
      "Estocadas mais longas que ferem, seguidas de uma varredura em semicírculo.",
      "突きの射程を伸ばして弱体を与え、最終的に半円の薙ぎ払いを追加する。"
    ]
  },
  "spear_boomerang.recall": {
    name: ["Spear Recall", "回收", "Lanza de retorno", "Retorno da Lança", "回収"],
    desc: [
      "Faster throws that stun; the spear finally returns to you.",
      "加快投擲並附帶暈眩，最終使長矛返回手中。",
      "Lanzamientos más rápidos que aturden; al final la lanza vuelve a ti.",
      "Arremessos mais rápidos que atordoam; por fim a lança volta para você.",
      "投擲を速めてスタンを与え、最終的に槍が手元に戻る。"
    ]
  },
  "spear_boomerang.cloud": {
    name: ["Cloud Piercer", "穿雲", "Rompenubes", "Rompe-Nuvens", "穿雲"],
    desc: [
      "A heavier spear that finally grows with every enemy it pierces.",
      "強化長矛的傷害與大小，最終每貫穿一個敵人都會成長。",
      "Una lanza más pesada que al final crece con cada enemigo que atraviesa.",
      "Uma lança mais pesada que, por fim, cresce a cada inimigo atravessado.",
      "槍の威力と大きさを高め、最終的に貫通するたびに成長する。"
    ]
  },
  "two_hand_quicken.riposte": {
    name: ["Riposte", "反擊", "Contraataque", "Contragolpe", "反撃"],
    desc: [
      "A longer, sturdier Quicken that finally answers every blow.",
      "延長增益並提高防護，最終在受擊時反擊。",
      "Un Quicken más largo y resistente que al final responde a cada golpe.",
      "Uma Rapidez mais longa e resistente que, por fim, responde a cada golpe.",
      "効果時間と防御を高め、最終的に被弾時に反撃する。"
    ]
  },
  "two_hand_quicken.focus": {
    name: ["Blade Focus", "劍勢集中", "Filo concentrado", "Foco da Lâmina", "剣勢集中"],
    desc: [
      "Faster, sharper basic attacks; spare targets finally become extra slashes.",
      "強化普攻的攻速與爆擊，最終將多餘的目標數轉為追加斬擊。",
      "Ataques básicos más rápidos y certeros; al final los objetivos sobrantes se vuelven tajos extra.",
      "Ataques básicos mais rápidos e precisos; por fim, alvos sobrando viram cortes extras.",
      "通常攻撃の速度とクリティカルを高め、最終的に余った対象数が追加斬撃になる。"
    ]
  },
  "bowling_bash.rhythm": {
    name: ["Battle Rhythm", "戰鬥節奏", "Ritmo de batalla", "Ritmo de Batalha", "戦闘リズム"],
    desc: [
      "A stronger Bowling Bash that basic attacks finally bring back sooner.",
      "強化怪物互擊的傷害與頻率，最終以普攻縮短其冷卻。",
      "Un Bowling Bash más fuerte que al final tus ataques básicos recargan antes.",
      "Um Impacto de Tyr mais forte que, por fim, seus ataques básicos recarregam antes.",
      "ボウリングバッシュの威力と頻度を高め、最終的に通常攻撃でクールダウンを短縮する。"
    ]
  },
  "bowling_bash.inertia": {
    name: ["Inertia Transfer", "慣性傳遞", "Transferencia de inercia", "Transferência de Inércia", "慣性伝達"],
    desc: [
      "Wider, longer launches whose momentum finally passes from enemy to enemy.",
      "擴大範圍並強化擊飛，最終讓動能在敵人之間傳遞。",
      "Lanzamientos más amplios y largos cuyo impulso al final pasa de enemigo a enemigo.",
      "Lançamentos mais amplos e longos cujo impulso, por fim, passa de inimigo para inimigo.",
      "範囲と吹き飛ばしを強化し、最終的に運動量が敵から敵へ伝わる。"
    ]
  }
};

export const talentNames = {
  // Riding
  cavalier_mastery: ["Cavalier Mastery", "騎兵修練", "Maestría de caballería", "Perícia em Montaria", "騎兵修練"],
  war_saddle: ["War Saddle", "戰鞍", "Silla de guerra", "Sela de Guerra", "軍用鞍"],
  armored_peco: ["Armored Peco", "鎧裝大嘴鳥", "Peco acorazado", "Peco Blindado", "重装ペコペコ"],
  dual_sweep: ["Left and Right Sweep", "左右揮擊", "Barrido a ambos lados", "Varredura Dupla", "左右薙ぎ"],
  vigor: ["Vigor", "氣勢", "Brío", "Vigor", "気勢"],
  spurs: ["Spurs", "馬刺", "Espuelas", "Esporas", "拍車"],
  long_ride: ["Long Ride", "長途奔馳", "Cabalgada larga", "Longa Cavalgada", "長駆"],
  light_gallop: ["Swift Gallop", "輕騎疾行", "Galope ligero", "Galope Ligeiro", "軽騎疾走"],
  light_momentum: ["Riding Momentum", "乘勢", "Inercia de carrera", "Embalo", "乗勢"],
  light_pursuit: ["Pursuit", "追擊步調", "Persecución", "Perseguição", "追撃"],
  lance_charge: ["Lance Charge", "衝鋒攻擊", "Carga de lanza", "Investida de Lança", "突撃"],
  heavy_barding: ["Heavy Barding", "重裝鞍具", "Barda pesada", "Barda Pesada", "重装馬鎧"],
  heavy_impact: ["Crushing Impact", "重擊衝撞", "Impacto aplastante", "Impacto Esmagador", "重撃衝突"],
  heavy_trample: ["Trample", "踐踏", "Pisoteo", "Pisoteio", "蹂躙"],
  iron_cavalry: ["Iron Cavalry", "鋼鐵騎兵", "Caballería de hierro", "Cavalaria de Ferro", "鋼鉄騎兵"],
  brandish_power: ["Brandish Training", "揮擊鍛鍊", "Entrenamiento de barrido", "Treino de Varredura", "薙ぎ払い鍛錬"],
  brandish_tempo: ["Quick Brandish", "迅捷揮擊", "Barrido rápido", "Varredura Rápida", "迅速な薙ぎ払い"],
  brandish_fervor: ["Keen Sweep", "銳利橫掃", "Barrido certero", "Varredura Certeira", "鋭い薙ぎ払い"],
  lance_dance: ["Galloping Lance Dance", "疾馳槍舞", "Danza de lanza al galope", "Dança da Lança a Galope", "疾駆槍舞"],
  brandish_reach: ["Wide Brandish", "廣域揮擊", "Barrido amplio", "Varredura Ampla", "広域薙ぎ払い"],
  brandish_mark: ["Exposed Flank", "破陣標記", "Flanco expuesto", "Flanco Exposto", "陣崩し"],
  brandish_weaken: ["Shaken Ranks", "動搖軍心", "Filas quebradas", "Fileiras Abaladas", "動揺"],
  skirmish: ["Skirmish", "掠陣", "Escaramuza", "Escaramuça", "掠陣"],
  // Spear
  spear_mastery: ["Spear Mastery", "長矛修練", "Maestría con lanza", "Perícia com Lança", "槍修練"],
  tempered_tip: ["Tempered Tip", "淬鍊矛尖", "Punta templada", "Ponta Temperada", "鍛えた穂先"],
  spear_reach: ["Spear Reach", "長矛延伸", "Alcance de lanza", "Alcance da Lança", "槍の間合い"],
  impetus: ["Impetus", "銳氣", "Ímpetu", "Ímpeto", "鋭気"],
  sure_strike: ["Sure Strike", "精準刺擊", "Golpe certero", "Golpe Certeiro", "正確な一撃"],
  lancer: ["Lancer", "槍騎兵", "Lancero", "Lanceiro", "槍騎兵"],
  fortitude: ["Fortitude", "堅毅", "Fortaleza", "Fortitude", "不屈"],
  stab_power: ["Stab Training", "刺擊鍛鍊", "Entrenamiento de estocada", "Treino de Estocada", "突き鍛錬"],
  stab_haste: ["Quick Stab", "迅捷刺擊", "Estocada rápida", "Estocada Rápida", "迅速な突き"],
  stab_precision: ["Vital Point", "要害穿刺", "Punto vital", "Ponto Vital", "急所突き"],
  multi_pierce: ["Pierce", "連刺攻擊", "Pierce", "Perfurar", "ピアース"],
  stab_reach: ["Long Thrust", "長距突刺", "Estocada larga", "Estocada Longa", "長い突き"],
  stab_break: ["Armor Breaker", "破甲", "Rompearmaduras", "Quebra-Armadura", "鎧砕き"],
  stab_bleed: ["Open Wound", "撕裂傷口", "Herida abierta", "Ferida Aberta", "裂傷"],
  spear_sweep: ["Spear Sweep", "長矛揮擊", "Barrido de lanza", "Varredura de Lança", "槍薙ぎ"],
  throw_speed: ["Swift Throw", "疾速投擲", "Lanzamiento veloz", "Arremesso Veloz", "高速投擲"],
  throw_haste: ["Quick Throw", "迅捷投擲", "Lanzamiento rápido", "Arremesso Rápido", "迅速な投擲"],
  throw_stun: ["Stunning Spear", "震懾長矛", "Lanza aturdidora", "Lança Atordoante", "衝撃の槍"],
  spear_recall: ["Spear Recall", "回收長矛", "Lanza de retorno", "Retorno da Lança", "槍回収"],
  throw_power: ["Heavy Spear", "沉重長矛", "Lanza pesada", "Lança Pesada", "重い槍"],
  throw_size: ["Broad Spearhead", "寬刃矛頭", "Punta ancha", "Ponta Larga", "幅広の穂先"],
  throw_bleed: ["Barbed Spear", "倒鉤長矛", "Lanza dentada", "Lança Farpada", "返しのある槍"],
  cloud_piercer: ["Cloud Piercer", "穿雲長矛", "Lanza rompenubes", "Lança Rompe-Nuvens", "穿雲の槍"],
  // Swordsmanship
  greatsword_edge: ["Greatsword Edge", "巨劍鋒刃", "Filo de espadón", "Fio do Montante", "大剣の刃"],
  blade_rhythm: ["Blade Rhythm", "劍刃節奏", "Ritmo de espada", "Ritmo da Lâmina", "剣のリズム"],
  keen_edge: ["Keen Edge", "銳利劍鋒", "Filo agudo", "Fio Afiado", "鋭い刃"],
  duelist: ["Duelist", "決鬥者", "Duelista", "Duelista", "決闘者"],
  high_guard: ["High Guard", "上段架式", "Guardia alta", "Guarda Alta", "上段の構え"],
  cold_blood: ["Cold Blood", "冷血", "Sangre fría", "Sangue Frio", "冷血"],
  temperance: ["Temperance", "沉著", "Templanza", "Temperança", "沈着"],
  quicken_duration: ["Sustained Quicken", "持久加速", "Quicken sostenido", "Rapidez Prolongada", "持続クイッケン"],
  quicken_guard: ["Guarded Stance", "守勢架式", "Postura defensiva", "Postura Defensiva", "守りの構え"],
  quicken_haste: ["Ready Quicken", "迅速備戰", "Quicken presto", "Rapidez Pronta", "即応クイッケン"],
  riposte: ["Riposte", "反擊", "Contraataque", "Contragolpe", "反撃"],
  quicken_speed: ["Fierce Quicken", "熾烈加速", "Quicken feroz", "Rapidez Feroz", "激しいクイッケン"],
  quicken_crit: ["Precise Edge", "精準劍鋒", "Filo preciso", "Fio Preciso", "精密な刃"],
  quicken_targets: ["Wide Stance", "開闊劍路", "Postura abierta", "Postura Aberta", "広い構え"],
  blade_focus: ["Blade Focus", "劍勢集中", "Filo concentrado", "Foco da Lâmina", "剣勢集中"],
  bowling_power: ["Bowling Training", "互擊鍛鍊", "Entrenamiento de Bowling", "Treino de Impacto", "ボウリング鍛錬"],
  bowling_haste: ["Quick Bowling", "迅捷互擊", "Bowling rápido", "Impacto Rápido", "迅速なボウリング"],
  bowling_stun: ["Stunning Blow", "震懾重擊", "Golpe aturdidor", "Golpe Atordoante", "衝撃の一撃"],
  battle_rhythm: ["Battle Rhythm", "戰鬥節奏", "Ritmo de batalla", "Ritmo de Batalha", "戦闘リズム"],
  bowling_area: ["Wide Arc", "寬廣劍弧", "Arco amplio", "Arco Amplo", "広い剣弧"],
  bowling_launch: ["Long Launch", "強力擊飛", "Lanzamiento largo", "Lançamento Longo", "強力な吹き飛ばし"],
  bowling_collision: ["Heavy Collision", "沉重碰撞", "Choque pesado", "Colisão Pesada", "重い衝突"],
  inertia_transfer: ["Inertia Transfer", "慣性傳遞", "Transferencia de inercia", "Transferência de Inércia", "慣性伝達"]
};

export const messages = {
  // Skill descriptions
  "skill.riding": [
    "For {d} s: while you are moving under your own power you take {r}% less damage, and your Peco rams the enemies it runs into for physical damage and knockback. An enemy is rammed again when you run into it again; one that stays in contact, such as a boss, is rammed at most once every {i} s.",
    "持續 {d} 秒：自主移動時受到的傷害降低 {r}%，大嘴鳥撞上敵人時造成物理傷害並將其擊退。同一敵人需再次撞上才會再受到碰撞傷害；持續接觸的敵人（例如 Boss）最多每 {i} 秒受到一次。",
    "Durante {d} s: mientras te mueves por tu cuenta recibes un {r}% menos de daño y tu Peco embiste a los enemigos con los que choca, con daño físico y empuje. Un enemigo vuelve a ser embestido cuando chocas otra vez con él; si sigue en contacto, como un jefe, lo es como mucho una vez cada {i} s.",
    "Por {d} s: enquanto você se move por conta própria, recebe {r}% menos dano e seu Peco atropela os inimigos em que esbarra, causando dano físico e repulsão. Um inimigo é atropelado de novo quando você esbarra nele outra vez; se continuar em contato, como um chefe, no máximo uma vez a cada {i} s.",
    "{d}秒間：自分で移動している間は被ダメージが{r}%減少し、ペコペコがぶつかった敵に物理ダメージとノックバックを与える。同じ敵には再びぶつかったときに衝突ダメージを与える。ボスなど接触し続ける敵には{i}秒に1回まで。"
  ],
  "level.riding": ["+{n}% collision damage.", "碰撞傷害 +{n}%。", "+{n}% de daño de embestida.", "+{n}% de dano de colisão.", "衝突ダメージ +{n}%。"],
  "skill.brandish_spear": [
    "Sweep your spear across the area in front of you, in the direction you are facing. It does not turn toward enemies.",
    "依照目前面向，以長矛橫掃正前方區域。不會自動轉向敵人。",
    "Barres con la lanza la zona que tienes delante, en la dirección en la que miras. No gira hacia los enemigos.",
    "Varre com a lança a área à sua frente, na direção em que você está virado. Não se volta para os inimigos.",
    "向いている方向の前方を槍で薙ぎ払う。敵の方へ自動で向きを変えない。"
  ],
  "skill.pierce": [
    "Thrust your spear through a narrow line toward the nearest enemy, damaging every enemy in the line.",
    "朝最近的敵人刺出長矛，對前方狹長直線上的所有敵人造成物理傷害。",
    "Clavas la lanza en una línea estrecha hacia el enemigo más cercano y dañas a todos los enemigos de la línea.",
    "Estoca com a lança em uma linha estreita rumo ao inimigo mais próximo, ferindo todos os inimigos na linha.",
    "最も近い敵へ向けて槍を突き出し、細い直線上のすべての敵にダメージを与える。"
  ],
  "skill.spear_boomerang": [
    "Throw a spear that pierces every enemy in its path and vanishes at the end of its flight.",
    "向前投擲貫穿所有敵人的長矛，抵達飛行終點後消失。",
    "Lanzas una lanza que atraviesa a todos los enemigos de su camino y desaparece al final del vuelo.",
    "Arremessa uma lança que atravessa todos os inimigos no caminho e some ao fim do voo.",
    "進路上のすべての敵を貫く槍を投げる。槍は飛行の終点で消える。"
  ],
  "skill.two_hand_quicken": [
    "For {d} s, basic attacks with a two-handed sword are {n}% faster. Has no effect with any other weapon.",
    "持續 {d} 秒，雙手劍的普攻攻速提高 {n}%。對其他武器無效。",
    "Durante {d} s, los ataques básicos con espada a dos manos son un {n}% más rápidos. No tiene efecto con otras armas.",
    "Por {d} s, os ataques básicos com espada de duas mãos ficam {n}% mais rápidos. Não tem efeito com outras armas.",
    "{d}秒間、両手剣の通常攻撃速度が{n}%上昇する。他の武器には効果がない。"
  ],
  "level.two_hand_quicken": ["Basic attack speed +{n} percentage points.", "普攻攻速 +{n} 個百分點。", "+{n} puntos porcentuales de velocidad de ataque básico.", "+{n} pontos percentuais de velocidade de ataque básico.", "通常攻撃速度 +{n}ポイント。"],
  "skill.bowling_bash": [
    "Strike the cone in front of you and launch the enemies you hit outward. A launched enemy deals {n}% of the hit it took to each enemy it collides with.",
    "攻擊前方扇形範圍並將命中的敵人向外擊飛。被擊飛的敵人撞上其他敵人時，造成其所受傷害 {n}% 的碰撞傷害。",
    "Golpeas el cono que tienes delante y lanzas hacia fuera a los enemigos alcanzados. Un enemigo lanzado inflige el {n}% del golpe recibido a cada enemigo con el que choca.",
    "Golpeia o cone à sua frente e lança para fora os inimigos atingidos. Um inimigo lançado causa {n}% do golpe recebido em cada inimigo com que colide.",
    "前方の扇状範囲を攻撃し、命中した敵を外側へ吹き飛ばす。吹き飛んだ敵は衝突した敵に、受けた一撃の{n}%のダメージを与える。"
  ],
  "level.damage": ["+{n}% damage.", "傷害 +{n}%。", "+{n}% de daño.", "+{n}% de dano.", "ダメージ +{n}%。"],
  // Deities
  "deity.two_hand_quicken": [
    "Rift Slash: during Two-Hand Quicken each normal basic attack leaves a slash mark where it was swung. After {n} swings every mark erupts where it was left, each for {p}% of basic attack damage. A mark fades after {t} s.",
    "時空斷斬：雙手劍攻擊速度增加期間，每次正常普攻會在揮擊處留下刀痕。累積 {n} 次揮擊後，所有刀痕在原位置同時爆發，各造成普攻傷害的 {p}%。刀痕會在 {t} 秒後消失。",
    "Tajo temporal: durante Two-Hand Quicken cada ataque básico normal deja una marca donde se dio. Tras {n} golpes todas las marcas estallan donde quedaron, cada una con el {p}% del daño de ataque básico. Una marca se desvanece a los {t} s.",
    "Corte Temporal: durante Rapidez com Duas Mãos, cada ataque básico normal deixa uma marca onde foi desferido. Após {n} golpes, todas as marcas explodem onde ficaram, cada uma com {p}% do dano de ataque básico. Uma marca some após {t} s.",
    "時空断斬：ツーハンドクイッケン中、通常攻撃のたびにその場に斬撃痕を残す。{n}回振ると、すべての斬撃痕がその場で同時に炸裂し、それぞれ通常攻撃ダメージの{p}%を与える。斬撃痕は{t}秒で消える。"
  ],
  "deity.bowling_bash": [
    "Clash: enemies on the left are launched to the right and enemies on the right to the left. Only the first damaging collision per cast releases a circular shockwave, with a radius of {r}% of Bowling Bash's attack range and {p}% of the launching hit's damage. Each enemy takes collision-class damage at most once per cast.",
    "對撞：左半邊的敵人向右飛、右半邊的敵人向左飛。每次施放只有首次造成傷害的碰撞會產生圓形震波，半徑為怪物互擊攻擊距離的 {r}%，造成擊飛傷害的 {p}%。每隻敵人在同一次施放中最多承受一次碰撞類傷害。",
    "Choque: los enemigos de la izquierda salen hacia la derecha y los de la derecha hacia la izquierda. Solo la primera colisión que inflige daño por lanzamiento libera una onda circular con un radio del {r}% del alcance de Bowling Bash y el {p}% del daño del golpe que los lanzó. Un enemigo recibe daño de choque como mucho una vez por lanzamiento.",
    "Colisão: os inimigos à esquerda são lançados para a direita e os da direita para a esquerda. Apenas a primeira colisão que causa dano por uso libera uma onda circular com raio de {r}% do alcance de Bowling Bash e {p}% do dano do golpe que os lançou. Um inimigo sofre dano de colisão no máximo uma vez por uso.",
    "激突：左側の敵は右へ、右側の敵は左へ吹き飛ぶ。1回の使用につき、最初に衝突ダメージを与えた衝突だけで円形の衝撃波が発生し、半径は攻撃射程の{r}%、ダメージは吹き飛ばした一撃の{p}%。敵が衝突系ダメージを受けるのは1回の使用につき最大1回。"
  ],
  "deity.pierce": [
    "Piercing Blast: each thrust erupts at the farthest enemy it hits and sends a shockwave on behind it, for {p}% of the thrust. A Spear Sweep adds a half-circle blast.",
    "貫穿震爆：每次穿刺在最遠命中的敵人位置產生震爆，並向其後方延伸衝擊波，造成該次穿刺 {p}% 的傷害。長矛揮擊會追加半圓形震爆。",
    "Estallido perforante: cada estocada estalla en el enemigo más lejano alcanzado y lanza una onda tras él, con el {p}% de la estocada. Barrido de lanza añade un estallido en semicírculo.",
    "Explosão Perfurante: cada estocada explode no inimigo mais distante atingido e lança uma onda de choque atrás dele, com {p}% da estocada. Varredura de Lança adiciona uma explosão em semicírculo.",
    "貫通震爆：突きのたびに、命中した最も遠い敵の位置で爆発し、その後方へ衝撃波が伸びる（その突きの{p}%）。槍薙ぎは半円の爆発を追加する。"
  ],
  "deity.spear_boomerang": [
    "Battlefield Spear: the spear leaves a mark for {t} s where its flight ends. The next throw strikes the line between the old mark and the new one for {p}% damage, then the old mark vanishes.",
    "戰場之槍：長矛抵達終點後在該處留下槍影，持續 {t} 秒。下一次投擲抵達新終點時，新舊落點之間產生一次直線衝擊，造成 {p}% 傷害，舊槍影隨即消失。",
    "Lanza del campo de batalla: la lanza deja durante {t} s una marca donde termina su vuelo. El siguiente lanzamiento golpea la línea entre la marca antigua y la nueva con un {p}% de daño; después la antigua desaparece.",
    "Lança do Campo de Batalha: a lança deixa por {t} s uma marca onde o voo termina. O próximo arremesso golpeia a linha entre a marca antiga e a nova com {p}% de dano; depois a antiga some.",
    "戦場の槍：槍は飛行の終点に{t}秒間、印を残す。次の投擲が新たな終点に届くと、古い印と新しい印を結ぶ直線に{p}%のダメージを与え、古い印は消える。"
  ],
  "deity.riding": [
    "Wing Current: while Riding and moving, every {n} s your Peco beats its wings and draws the enemies on both sides toward the path ahead of you. It deals no damage and does not move bosses.",
    "翼流聚敵：騎乘術有效且移動時，大嘴鳥每 {n} 秒振翅一次，將左右兩側的敵人拉向前方的行進路線。氣流不造成傷害，也不會移動 Boss。",
    "Corriente alada: con Riding activo y en movimiento, cada {n} s tu Peco bate las alas y atrae a los enemigos de ambos lados hacia el camino que tienes delante. No hace daño ni mueve a los jefes.",
    "Corrente Alada: com Montaria ativa e em movimento, a cada {n} s seu Peco bate as asas e puxa os inimigos dos dois lados para o caminho à sua frente. Não causa dano nem move chefes.",
    "翼流集敵：ライディング中に移動していると、{n}秒ごとにペコペコが羽ばたき、左右の敵を前方の進路へ引き寄せる。ダメージは与えず、ボスは動かせない。"
  ],
  "deity.brandish_spear": [
    "Phantom Riders: phantom riders on both sides repeat every Brandish Spear attack for {p}% damage.",
    "幻影騎兵：角色兩側出現騎兵殘影，協同進行每次騎乘攻擊，造成 {p}% 傷害。",
    "Jinetes fantasma: jinetes fantasma a ambos lados repiten cada ataque de Brandish Spear con un {p}% de daño.",
    "Cavaleiros Fantasmas: cavaleiros fantasmas dos dois lados repetem cada ataque de Brandir Lança com {p}% de dano.",
    "幻影騎兵：左右に現れる騎兵の幻影が、ブランディッシュスピアの各攻撃を{p}%のダメージで繰り返す。"
  ],
  // Shared talent templates
  "hit.crit": ["{skill} critical chance +{n}%.", "{skill}的爆擊率 +{n}%。", "Probabilidad de crítico de {skill} +{n}%.", "Chance de crítico de {skill} +{n}%.", "{skill}のクリティカル率 +{n}%。"],
  "hit.critDamage": ["{skill} critical damage +{n}%.", "{skill}的爆擊傷害 +{n}%。", "Daño crítico de {skill} +{n}%.", "Dano crítico de {skill} +{n}%.", "{skill}のクリティカルダメージ +{n}%。"],
  "hit.mark": ["Enemies hit by {skill} take +{n}% damage for 4 s.", "被{skill}命中的敵人在 4 秒內受到的傷害 +{n}%。", "Los enemigos golpeados por {skill} reciben un +{n}% de daño durante 4 s.", "Inimigos atingidos por {skill} recebem +{n}% de dano por 4 s.", "{skill}が命中した敵は4秒間、被ダメージ +{n}%。"],
  "hit.weaken": ["Enemies hit by {skill} deal {n}% less damage for 5 s.", "被{skill}命中的敵人在 5 秒內造成的傷害降低 {n}%。", "Los enemigos golpeados por {skill} hacen un {n}% menos de daño durante 5 s.", "Inimigos atingidos por {skill} causam {n}% menos dano por 5 s.", "{skill}が命中した敵は5秒間、与ダメージが{n}%減少する。"],
  "hit.bleed": ["{skill} makes enemies bleed for {n}% of its damage over 3 s.", "{skill}使敵人流血，在 3 秒內造成其傷害的 {n}%。", "{skill} hace sangrar un {n}% de su daño en 3 s.", "{skill} causa sangramento de {n}% do dano ao longo de 3 s.", "{skill}が敵を出血させ、3秒かけてそのダメージの{n}%を与える。"],
  "hit.stun": ["{skill} has a {n}% chance to stun.", "{skill}有 {n}% 機率造成暈眩。", "{skill} aturde con un {n}% de probabilidad.", "{skill} tem {n}% de chance de atordoar.", "{skill}が{n}%の確率でスタンさせる。"],
  "mod.duration": ["{skill} lasts {n}% longer.", "{skill}的持續時間 +{n}%。", "{skill} dura un {n}% más.", "{skill} dura {n}% a mais.", "{skill}の効果時間 +{n}%。"],
  "mod.speed": ["{skill} flies {n}% faster.", "{skill}的飛行速度 +{n}%。", "{skill} vuela un {n}% más rápido.", "{skill} voa {n}% mais rápido.", "{skill}の飛行速度 +{n}%。"],
  "basic.speed": ["Basic attack speed +{n}%.", "普攻攻速 +{n}%。", "Velocidad de ataque básico +{n}%.", "Velocidade de ataque básico +{n}%.", "通常攻撃速度 +{n}%。"],
  "basic.crit": ["Basic attack critical chance +{n}%.", "普攻爆擊率 +{n}%。", "Probabilidad de crítico del ataque básico +{n}%.", "Chance de crítico do ataque básico +{n}%.", "通常攻撃のクリティカル率 +{n}%。"],
  "physicalSkillDamage": ["Physical skill damage +{n}%.", "物理技能傷害 +{n}%。", "Daño de habilidades físicas +{n}%.", "Dano de habilidades físicas +{n}%.", "物理スキルダメージ +{n}%。"],
  // Riding talents
  "talent.dual_sweep": [
    "Base Brandish Spear becomes a left sweep and a right sweep, each for {n}% damage.",
    "基礎騎乘攻擊改為左、右各一次揮擊，每次造成 {n}% 傷害。",
    "El Brandish Spear básico pasa a ser un barrido a la izquierda y otro a la derecha, cada uno con un {n}% de daño.",
    "O Brandir Lança básico vira uma varredura à esquerda e outra à direita, cada uma com {n}% de dano.",
    "基礎ブランディッシュスピアが左右1回ずつの薙ぎ払いになり、それぞれ{n}%のダメージを与える。"
  ],
  "talent.light_momentum": [
    "Collision damage increases by {n}% of your movement speed bonus, up to +{cap}%.",
    "碰撞傷害提高，幅度為移動速度加成的 {n}%，最多 +{cap}%。",
    "El daño de embestida aumenta un {n}% de tu bonificación de velocidad de movimiento, hasta +{cap}%.",
    "O dano de colisão aumenta em {n}% do seu bônus de velocidade de movimento, até +{cap}%.",
    "衝突ダメージが移動速度ボーナスの{n}%分増加する（最大 +{cap}%）。"
  ],
  "talent.light_pursuit": [
    "Each collision grants +{n}% movement speed for {d} s, up to {max} stacks, and collision knockback is {k}% shorter.",
    "每次碰撞獲得 +{n}% 移動速度，持續 {d} 秒，最多疊加 {max} 層；碰撞的擊退距離縮短 {k}%。",
    "Cada embestida da +{n}% de velocidad de movimiento durante {d} s, hasta {max} cargas, y el empuje de la embestida es un {k}% más corto.",
    "Cada colisão concede +{n}% de velocidade de movimento por {d} s, até {max} acúmulos, e a repulsão da colisão fica {k}% mais curta.",
    "衝突するたびに{d}秒間、移動速度 +{n}%（最大{max}スタック）。衝突のノックバック距離が{k}%短くなる。"
  ],
  "talent.lance_charge": [
    "After riding {m} m without stopping, your next collision also releases a shockwave ahead of you for {p}% of collision damage. Your position and direction are never changed.",
    "騎乘期間持續移動 {m} 公尺後，下一次碰撞會額外向前方發動衝鋒震波，造成碰撞傷害的 {p}%。不會改變你的位置或移動方向。",
    "Tras cabalgar {m} m sin detenerte, tu siguiente embestida libera además una onda hacia delante con el {p}% del daño de embestida. Nunca cambia tu posición ni tu dirección.",
    "Após cavalgar {m} m sem parar, sua próxima colisão também libera uma onda de choque à frente com {p}% do dano de colisão. Sua posição e direção nunca mudam.",
    "止まらずに{m}m騎乗移動すると、次の衝突で前方へ衝撃波も放ち、衝突ダメージの{p}%を与える。位置や移動方向は変わらない。"
  ],
  "talent.heavy_barding": [
    "While Riding: damage reduction while moving +{r} percentage points, and armor +{a}.",
    "騎乘術期間：移動時的減傷 +{r} 個百分點，護甲 +{a}。",
    "Con Riding activo: +{r} puntos porcentuales de reducción de daño en movimiento y +{a} de armadura.",
    "Com Montaria ativa: +{r} pontos percentuais de redução de dano em movimento e +{a} de armadura.",
    "ライディング中：移動時のダメージ軽減 +{r}ポイント、防御 +{a}。"
  ],
  "talent.heavy_impact": [
    "Collision damage +{n}%, plus {a}% for each point of armor (up to +{cap}%).",
    "碰撞傷害 +{n}%，且每點護甲額外 +{a}%（最多 +{cap}%）。",
    "Daño de embestida +{n}%, más un {a}% por cada punto de armadura (hasta +{cap}%).",
    "Dano de colisão +{n}%, mais {a}% por ponto de armadura (até +{cap}%).",
    "衝突ダメージ +{n}%。さらに防御1ごとに +{a}%（最大 +{cap}%）。"
  ],
  "talent.heavy_trample": [
    "Collision knockback +{k}% and a {c}% chance to stun for {s} s.",
    "碰撞的擊退距離 +{k}%，並有 {c}% 機率暈眩 {s} 秒。",
    "Empuje de la embestida +{k}% y un {c}% de probabilidad de aturdir {s} s.",
    "Repulsão da colisão +{k}% e {c}% de chance de atordoar por {s} s.",
    "衝突のノックバック距離 +{k}%、{c}%の確率で{s}秒スタンさせる。"
  ],
  "talent.iron_cavalry": [
    "A collision shakes the ground where it lands: the other enemies nearby take {p}% of collision damage, and enemies in the area are stunned for {s} s. At most once every {i} s.",
    "碰撞時在撞擊位置產生重型震盪：周圍的其他敵人受到碰撞傷害的 {p}%，範圍內的敵人暈眩 {s} 秒。每 {i} 秒最多觸發一次。",
    "Una embestida sacude el suelo donde impacta: los demás enemigos cercanos reciben el {p}% del daño de embestida y los enemigos de la zona quedan aturdidos {s} s. Como mucho una vez cada {i} s.",
    "Uma colisão abala o chão onde acerta: os outros inimigos próximos sofrem {p}% do dano de colisão e os inimigos na área ficam atordoados por {s} s. No máximo uma vez a cada {i} s.",
    "衝突地点で地面が揺れる：周囲の他の敵に衝突ダメージの{p}%を与え、範囲内の敵を{s}秒スタンさせる。{i}秒に1回まで。"
  ],
  "talent.lance_dance": [
    "Brandish Spear becomes a {d} s flurry alternating left and right sweeps for {p}% damage each. The faster you move, the faster you sweep, up to once every {i} s.",
    "騎乘攻擊轉為持續 {d} 秒、左右交替的連續揮擊，每次造成 {p}% 傷害。移動速度越高揮擊越快，最快每 {i} 秒一次。",
    "Brandish Spear se convierte en una ráfaga de barridos alternos a izquierda y derecha de {d} s, cada uno con un {p}% de daño. Cuanto más rápido te mueves, más rápido barres, hasta una vez cada {i} s.",
    "Brandir Lança vira uma sequência de varreduras alternadas à esquerda e à direita de {d} s, cada uma com {p}% de dano. Quanto mais rápido você se move, mais rápido varre, até uma vez a cada {i} s.",
    "ブランディッシュスピアが{d}秒間の左右交互の連続薙ぎ払いになり、1回ごとに{p}%のダメージを与える。移動速度が高いほど速く薙ぎ払う（最短{i}秒に1回）。"
  ],
  "talent.skirmish": [
    "Brandish Spear becomes a zone in front of you that follows you for {d} s. The main zone hits each enemy every {i} s for {p}% damage.",
    "騎乘攻擊轉為持續 {d} 秒、跟隨你移動的前方攻擊區域。主攻擊區域每 {i} 秒對範圍內敵人造成 {p}% 傷害。",
    "Brandish Spear se convierte en una zona frente a ti que te sigue durante {d} s. La zona principal golpea cada {i} s con el {p}% de daño.",
    "Brandir Lança vira uma zona à sua frente que acompanha você por {d} s. A zona principal atinge cada inimigo a cada {i} s com {p}% de dano.",
    "ブランディッシュスピアが{d}秒間追従する前方の攻撃領域になる。メインの攻撃領域は{i}秒ごとに{p}%のダメージを与える。"
  ],
  // Spear talents
  "talent.multi_pierce": [
    "Spear Stab becomes {n} quick thrusts for {p}% damage each. Only the last thrust knocks enemies back.",
    "長矛刺擊轉為 {n} 次快速穿刺，每次造成 {p}% 傷害。只有最後一段會擊退敵人。",
    "Spear Stab pasa a ser {n} estocadas rápidas, cada una con un {p}% de daño. Solo la última empuja a los enemigos.",
    "Estocada vira {n} estocadas rápidas, cada uma com {p}% de dano. Só a última repele os inimigos.",
    "スピアスタブが{n}回の素早い突きになり、1回ごとに{p}%のダメージを与える。ノックバックは最後の突きだけ。"
  ],
  "talent.spear_sweep": [
    "After the thrust, sweep the half-circle in front of you for {p}% damage.",
    "突刺結束後，追加一次正前方半圓形的長矛橫掃，造成 {p}% 傷害。",
    "Tras la estocada, barres el semicírculo que tienes delante con un {p}% de daño.",
    "Após a estocada, varre o semicírculo à sua frente com {p}% de dano.",
    "突きの後、前方の半円を薙ぎ払い、{p}%のダメージを与える。"
  ],
  "talent.spear_recall": [
    "At the end of its flight the spear is recalled to wherever you are. It can hit each enemy once on the way out and once on the way back.",
    "長矛抵達終點後會被召回你目前的位置。同一敵人在去程與回程各最多命中一次。",
    "Al final del vuelo la lanza regresa a donde estés. Puede golpear a cada enemigo una vez a la ida y otra a la vuelta.",
    "Ao fim do voo, a lança retorna para onde você estiver. Pode atingir cada inimigo uma vez na ida e outra na volta.",
    "槍は飛行の終点から現在のあなたの位置へ戻る。各敵には往路と復路でそれぞれ1回まで命中する。"
  ],
  "talent.cloud_piercer": [
    "On the way out, each enemy pierced raises the spear's damage by {n}% (up to +{cap}%) and its size by {s}% (up to +{sizeCap}%) for the rest of its flight.",
    "去程每貫穿一個敵人，長矛在剩餘飛行路程的傷害 +{n}%（最多 +{cap}%）、大小 +{s}%（最多 +{sizeCap}%）。",
    "A la ida, cada enemigo atravesado aumenta el daño de la lanza un {n}% (hasta +{cap}%) y su tamaño un {s}% (hasta +{sizeCap}%) durante el resto del vuelo.",
    "Na ida, cada inimigo atravessado aumenta o dano da lança em {n}% (até +{cap}%) e seu tamanho em {s}% (até +{sizeCap}%) pelo resto do voo.",
    "往路で敵を貫くたびに、残りの飛行中の槍のダメージが{n}%（最大 +{cap}%）、大きさが{s}%（最大 +{sizeCap}%）増加する。"
  ],
  // Swordsmanship talents
  "talent.quicken_guard": [
    "During Two-Hand Quicken you take {n}% less damage.",
    "雙手劍攻擊速度增加期間，受到的傷害降低 {n}%。",
    "Durante Two-Hand Quicken recibes un {n}% menos de daño.",
    "Durante Rapidez com Duas Mãos, você recebe {n}% menos dano.",
    "ツーハンドクイッケン中、被ダメージが{n}%減少する。"
  ],
  "talent.quicken_speed": [
    "Two-Hand Quicken basic attack speed +{n} percentage points.",
    "雙手劍攻擊速度增加的普攻攻速加成 +{n} 個百分點。",
    "Two-Hand Quicken: +{n} puntos porcentuales de velocidad de ataque básico.",
    "Rapidez com Duas Mãos: +{n} pontos percentuais de velocidade de ataque básico.",
    "ツーハンドクイッケンの通常攻撃速度 +{n}ポイント。"
  ],
  "talent.riposte": [
    "During Two-Hand Quicken, when an enemy within reach hits you, you immediately strike it with an extra basic attack that does not use your attack cooldown. At most once every {i} s.",
    "雙手劍攻擊速度增加期間受到攻擊時，立即對攻擊距離內的攻擊者發動一次額外普攻，不消耗普攻冷卻。每 {i} 秒最多觸發一次。",
    "Durante Two-Hand Quicken, cuando un enemigo a tu alcance te golpea, le das de inmediato un ataque básico extra que no gasta tu enfriamiento de ataque. Como mucho una vez cada {i} s.",
    "Durante Rapidez com Duas Mãos, quando um inimigo ao alcance acerta você, você o golpeia de imediato com um ataque básico extra que não gasta sua recarga de ataque. No máximo uma vez a cada {i} s.",
    "ツーハンドクイッケン中、射程内の敵から攻撃を受けると、攻撃クールダウンを消費しない追加の通常攻撃で即座に反撃する。{i}秒に1回まで。"
  ],
  "talent.blade_focus": [
    "During Two-Hand Quicken, basic attack targets you could not use become extra slashes on the enemies you did hit: up to {n} slashes for {p}% damage each.",
    "雙手劍攻擊速度增加期間，普攻未用到的目標數會轉為對已命中敵人的追加斬擊：最多 {n} 段，每段造成 {p}% 傷害。",
    "Durante Two-Hand Quicken, los objetivos de ataque básico que no pudiste usar se convierten en tajos extra sobre los enemigos alcanzados: hasta {n} tajos con un {p}% de daño cada uno.",
    "Durante Rapidez com Duas Mãos, os alvos de ataque básico que você não pôde usar viram cortes extras nos inimigos atingidos: até {n} cortes com {p}% de dano cada.",
    "ツーハンドクイッケン中、通常攻撃で使い切れなかった対象数が、命中した敵への追加斬撃になる：最大{n}回、1回ごとに{p}%のダメージ。"
  ],
  "talent.battle_rhythm": [
    "Each normal basic attack that hits shortens Bowling Bash's remaining cooldown by {s} s. Counts once per swing.",
    "每次正常普攻命中時，怪物互擊的剩餘冷卻時間縮短 {s} 秒。每次揮擊只計算一次。",
    "Cada ataque básico normal que acierta reduce {s} s el enfriamiento restante de Bowling Bash. Cuenta una vez por golpe.",
    "Cada ataque básico normal que acerta reduz em {s} s a recarga restante de Impacto de Tyr. Conta uma vez por golpe.",
    "通常攻撃が命中するたびに、ボウリングバッシュの残りクールダウンが{s}秒短縮される。1振りにつき1回のみ。"
  ],
  "talent.bowling_launch": [
    "Bowling Bash launches enemies {n}% farther.",
    "怪物互擊的擊飛距離 +{n}%。",
    "Bowling Bash lanza a los enemigos un {n}% más lejos.",
    "Impacto de Tyr lança os inimigos {n}% mais longe.",
    "ボウリングバッシュの吹き飛ばし距離 +{n}%。"
  ],
  "talent.bowling_collision": [
    "Bowling Bash collision damage +{n}%.",
    "怪物互擊的碰撞傷害 +{n}%。",
    "Daño de choque de Bowling Bash +{n}%.",
    "Dano de colisão de Impacto de Tyr +{n}%.",
    "ボウリングバッシュの衝突ダメージ +{n}%。"
  ],
  "talent.inertia_transfer": [
    "When a launched enemy hits another enemy that can be knocked back, it stops and passes {p}% of its remaining distance to that enemy, up to {n} times. The number of flying enemies never increases.",
    "飛行中的敵人撞到另一隻可擊退的敵人時會停下，並將剩餘擊退距離的 {p}% 傳給對方，最多傳遞 {n} 次。同時飛行的敵人數量不會增加。",
    "Cuando un enemigo lanzado choca con otro que puede ser empujado, se detiene y le pasa el {p}% de la distancia que le quedaba, hasta {n} veces. El número de enemigos en vuelo nunca aumenta.",
    "Quando um inimigo lançado atinge outro que pode ser repelido, ele para e passa {p}% da distância restante para esse inimigo, até {n} vezes. O número de inimigos em voo nunca aumenta.",
    "吹き飛んだ敵がノックバック可能な別の敵に当たると停止し、残り距離の{p}%をその敵に渡す（最大{n}回）。飛んでいる敵の数は増えない。"
  ],
  // Upgrade card unit
  "card.thrust": ["+{0} thrust", "穿刺 +{0} 次", "+{0} estocada", "+{0} estocada", "突き +{0}回"],
  "card.thrusts": ["+{0} thrusts", "穿刺 +{0} 次", "+{0} estocadas", "+{0} estocadas", "突き +{0}回"]
};

// --- i18n helpers ---
const prefix = "mochi.knight.";
const index = language => {
  const position = KNIGHT_LANGUAGES.indexOf(language);
  return position < 0 ? 0 : position;
};
const pick = (row, language) => row?.[index(language)];

// Resolves the static keys used for names. Returns undefined for foreign keys.
export function knightText(language, key) {
  if (typeof key !== "string" || !key.startsWith(prefix)) return undefined;
  const rest = key.slice(prefix.length), split = rest.indexOf(".");
  const type = rest.slice(0, split), id = rest.slice(split + 1);
  if (type === "skill") return pick(skillNames[id], language);
  if (type === "talent") return pick(talentNames[id], language);
  if (type === "branch") return pick(branches[id]?.name, language);
  if (type === "branchDesc") return pick(branches[id]?.desc, language);
  if (type === "path") return pick(paths[id]?.name, language);
  if (type === "pathDesc") return pick(paths[id]?.desc, language);
  return undefined;
}

export const knightKey = (type, id) => `${prefix}${type}.${id}`;

export function knightMessage(language, key, values = {}) {
  const text = pick(messages[key], language);
  if (text === undefined) throw new Error(`Unknown knight message: ${key}`);
  return text.replace(/\{(\w+)\}/g, (match, name) =>
    Object.hasOwn(values, name) ? String(values[name]) : match);
}
