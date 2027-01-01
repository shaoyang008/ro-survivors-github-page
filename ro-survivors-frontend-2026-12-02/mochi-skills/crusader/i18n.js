// Crusader text. Each row is [en, zh-TW, es, pt-BR, ja].
export const CRUSADER_LANGUAGES = Object.freeze(["en", "zh-TW", "es", "pt-BR", "ja"]);

export const skillNames = {
  trust: ["Trust", "信任", "Trust", "Confiança", "フェイス"],
  grand_cross: ["Grand Cross", "聖十字審判", "Grand Cross", "Crux Magnum", "グランドクロス"],
  auto_guard: ["Auto Guard", "自動防禦", "Auto Guard", "Bloqueio", "オートガード"],
  shield_charge: ["Shield Charge", "盾擊", "Shield Charge", "Choque Rápido", "シールドチャージ"],
  spear_quicken: ["Spear Quicken", "長矛加速術", "Spear Quicken", "Rapidez com Lança", "スピアクイッケン"],
  holy_cross: ["Holy Cross", "聖十字攻擊", "Holy Cross", "Crux Divinum", "ホーリークロス"]
};

export const branches = [
  {
    name: ["Holy", "聖光", "Sagrado", "Sagrado", "聖光"],
    desc: [
      "Trust and Grand Cross: holy conversion, area judgment and light reactions.",
      "信任與聖十字審判：以聖屬性轉換、大範圍審判與聖光聯動為核心。",
      "Trust y Grand Cross: conversión sagrada, juicio en área y reacciones de luz.",
      "Confiança e Crux Magnum: conversão sagrada, julgamento em área e reações de luz.",
      "フェイスとグランドクロス：聖属性変換、広範囲審判、聖光反応が中心。"
    ]
  },
  {
    name: ["Shield", "盾系", "Escudo", "Escudo", "盾"],
    desc: [
      "Auto Guard and Shield Charge: blocking, counters and shield crowd control.",
      "自動防禦與盾擊：以格擋、反擊與盾牌重擊控場為核心。",
      "Auto Guard y Shield Charge: bloqueo, contraataques y control con escudo.",
      "Bloqueio e Choque Rápido: bloqueio, contra-ataques e controle com escudo.",
      "オートガードとシールドチャージ：ガード、反撃、盾の行動妨害が中心。"
    ]
  },
  {
    name: ["Spear", "敏槍", "Lanza", "Lança", "槍"],
    desc: [
      "Spear Quicken and Holy Cross: high-speed spear attacks and cross slashes.",
      "長矛加速術與聖十字攻擊：以高速長矛普攻與本體交叉聖斬為核心。",
      "Spear Quicken y Holy Cross: ataques rápidos con lanza y tajos cruzados.",
      "Rapidez com Lança e Crux Divinum: ataques rápidos de lança e cortes em cruz.",
      "スピアクイッケンとホーリークロス：高速槍攻撃と十字斬撃が中心。"
    ]
  }
];

export const paths = {
  "trust.demon_bane": {
    name: ["Demon Bane", "天使之擊", "Azote de demonios", "Flagelo dos Demônios", "デーモンベイン"],
    desc: [
      "Holy hits apply Bane marks that erupt into Smite at full stacks.",
      "聖屬性攻擊附加破邪印記，疊滿觸發天罰閃擊。",
      "Los golpes sagrados aplican marcas que estallan en castigo al máximo.",
      "Golpes sagrados aplicam marcas que explodem em punição no máximo.",
      "聖属性攻撃で破邪の印を付与し、最大で天罰の閃撃を発動する。"
    ]
  },
  "trust.divine_protection": {
    name: ["Divine Protection", "天使之護", "Protección divina", "Proteção Divina", "ディバインプロテクション"],
    desc: [
      "Holy damage builds a regenerating Holy Shield and steady mitigation.",
      "造成聖屬性傷害累積再生型聖光護盾與常駐減傷。",
      "El daño sagrado genera un escudo sagrado regenerable y mitigación.",
      "Dano sagrado gera um escudo sagrado regenerável e mitigação.",
      "聖属性ダメージで再生する聖光シールドと常時軽減を得る。"
    ]
  },
  "grand_cross.consecrated_ground": {
    name: ["Consecrated Ground", "聖化之地", "Tierra consagrada", "Terra Consagrada", "聖別された地"],
    desc: [
      "Grand Cross leaves consecrated ground dealing Holy damage over time.",
      "聖十字審判後留下持續造成聖屬性傷害的區域。",
      "Grand Cross deja suelo consagrado que inflige daño sagrado continuo.",
      "Crux Magnum deixa solo consagrado causando dano sagrado contínuo.",
      "グランドクロス後に継続聖属性ダメージを与える聖域を残す。"
    ]
  },
  "grand_cross.golden_cross": {
    name: ["Golden Cross", "黃金十字架", "Cruz dorada", "Cruz Dourada", "ゴールデン・クロス"],
    desc: [
      "Spend part of your HP to unleash a heavier critical Grand Cross.",
      "消耗部分生命值換取更高爆發的黃金十字架審判。",
      "Gasta parte de tu HP para desatar una cruz dorada más poderosa.",
      "Gaste parte do HP para liberar uma cruz dourada mais poderosa.",
      "HPの一部を消費してより高威力の黄金十字を放つ。"
    ]
  },
  "auto_guard.reflect_shield": {
    name: ["Reflect Shield", "反射盾", "Escudo reflejo", "Escudo Refletor", "リフレクトシールド"],
    desc: ["Counter attackers within melee reach. Divine Grace widens the strike to a 45° cone.", "僅反擊近戰射程內的攻擊者，神祐之光使反擊擴為 45° 扇形。", "Contraataca en alcance cuerpo a cuerpo. Gracia Divina amplía a un cono de 45°.", "Contra-ataca no alcance corpo a corpo. Graça Divina amplia para um cone de 45°.", "近接射程内のみ反撃。神祐の光で45°の扇状に拡大。"]
  },
  "auto_guard.shield_of_light": {
    name: ["Shield of Light", "光之盾", "Escudo de luz", "Escudo de Luz", "光の盾"],
    desc: [
      "Blocks restore HP; grants stacking physical damage during Divine Grace.",
      "格擋回復實血；神祐之光期間疊加物理傷害加成。",
      "Bloquear restaura HP; con Gracia Divina acumula daño físico.",
      "Bloquear restaura HP; com Graça Divina acumula dano físico.",
      "ガード時にHPを回復。神祐の光中は物理ダメージが上昇する。"
    ]
  },
  "shield_charge.heavy_shield": {
    name: ["Heavy Shield Impact", "重盾衝擊", "Impacto pesado", "Impacto Pesado", "ヘビーシールド"],
    desc: [
      "Stronger Shield Charge with heavier knockback and stun control.",
      "強化盾擊的傷害、擊退與暈眩控場能力。",
      "Shield Charge más fuerte con mayor empuje y aturdimiento.",
      "Choque Rápido mais forte com mais repulsão e atordoamento.",
      "シールドチャージの威力・ノックバック・スタンを強化する。"
    ]
  },
  "shield_charge.shield_boomerang": {
    name: ["Shield Boomerang", "迴旋盾擊", "Escudo bumerán", "Escudo Bumerangue", "シールドブーメラン"],
    desc: [
      "Extends Shield Charge range while inheriting its knockback and stun.",
      "延伸盾牌的範圍攻擊能力，並繼承盾擊的控場效果。",
      "Extiende el alcance del escudo heredando su control.",
      "Estende o alcance do escudo herdando seu controle.",
      "盾撃の妨害効果を継承したまま射程を延長する。"
    ]
  },
  "spear_quicken.peerless_flurry": {
    name: ["Peerless Flurry", "無雙亂舞", "Ráfaga sin igual", "Rajada Sem Igual", "無双乱舞"],
    desc: [
      "Spear Quicken turns basic attacks into a flurry. Each target slot adds one strike. Spare strikes repeat against available enemies.",
      "長矛加速術期間，普攻轉為亂舞。每個普攻目標名額提供一段攻擊，敵人不足時可重複攻擊同一目標。",
      "Con Rapidez con lanza, cada ataque básico se vuelve una ráfaga. Cada objetivo máximo aporta un golpe. Si faltan enemigos, los golpes se repiten.",
      "Com Rapidez com Lança, ataques básicos viram rajadas. Cada alvo máximo concede um golpe. Se faltarem inimigos, os golpes se repetem.",
      "スピアクイッケン中は通常攻撃が乱舞に変化。最大対象数だけ攻撃し、敵が少なければ同じ敵を繰り返し攻撃する。"
    ]
  },
  "spear_quicken.peco_guard": {
    name: ["Peco Guard", "大嘴鳥守護", "Guardia de Peco", "Guarda do Peco", "ペコガード"],
    desc: [
      "Grants damage reduction and unleashes Peco wing knockback waves periodically or when hit.",
      "獲得減傷，並於定時或受擊時由大嘴鳥振翅推開周圍敵人；搭配神祇可捲起巨型羽翼風暴。",
      "Otorga reducción de daño y libera ondas de alas de Peco periódicamente o al recibir golpes.",
      "Concede redução de dano e libera ondas de asas do Peco periodicamente ou ao sofrer golpes.",
      "被ダメージ軽減を得て、一定間隔または被弾時にペコの羽ばたきで周囲を吹き飛ばす。"
    ]
  },
  "holy_cross.penta_cross": {
    name: ["Five-Hit Cross", "五連擊", "Cruz de cinco golpes", "Cruz de Cinco Golpes", "五連撃"],
    desc: [
      "Up to 5 strikes; remaining hits jump to nearby enemies or finish with a star burst.",
      "目標死亡後轉移剩餘斬擊；同目標打滿變米字五連擊並造成小範圍爆炸。",
      "Hasta 5 golpes; los restantes saltan o rematan con una explosión.",
      "Até 5 golpes; os restantes saltam ou finalizam com explosão.",
      "最大5連撃。倒すと次へ移り、同一対象なら爆発で締めくくる。"
    ]
  },
  "holy_cross.cross_projection": {
    name: ["Cross Projection", "光之投影", "Proyección de cruz", "Projeção da Cruz", "光の投影"],
    desc: [
      "Projects delayed piercing Holy blades along the cross axes from the target.",
      "施放後於目標位置延遲沿十字方向射出純聖屬性貫穿光刃。",
      "Proyecta hojas sagradas perforantes en cruz desde el objetivo.",
      "Projeta lâminas sagradas perfurantes em cruz a partir do alvo.",
      "対象の十字方向へ遅延して聖属性の貫通光刃を放つ。"
    ]
  }
};

export const talentNames = {
  // Branch 0: Holy shared
  holy_power: ["Holy Power", "聖光之力", "Poder sagrado", "Poder Sagrado", "聖なる力"],
  holy_vitality: ["Holy Vitality", "聖光體魄", "Vitalidad sagrada", "Vitalidade Sagrada", "聖なる活力"],
  holy_haste: ["Holy Haste", "聖光急速", "Celeridad sagrada", "Aceleração Sagrada", "聖なるヘイスト"],
  holy_area: ["Holy Area", "聖光擴散", "Área sagrada", "Área Sagrada", "聖域拡大"],
  holy_judgment: ["Holy Judgment", "神聖審判", "Juicio sagrado", "Julgamento Sagrado", "神聖審判"],
  holy_ward: ["Holy Ward", "神聖庇護", "Resguardo sagrado", "Proteção Sagrada", "神聖なる加護"],
  // Trust A: Demon Bane
  bane_dmg: ["Bane Training", "破邪鍛鍊", "Entrenamiento de azote", "Treino de Flagelo", "破邪鍛錬"],
  bane_stacks: ["Deepened Bane", "破邪強化", "Marcas profundas", "Marcas Profundas", "破邪深化"],
  bane_boss: ["Smite the Wicked", "懲戒強敵", "Castigar al malvado", "Punir os Ímpios", "強敵懲戒"],
  demon_bane: ["Demon Bane", "天使之擊", "Azote de demonios", "Flagelo dos Demônios", "デーモンベイン"],
  // Trust B: Divine Protection
  protect_dur: ["Sustained Trust", "持久信任", "Confianza sostenida", "Confiança Prolongada", "フェイス延長"],
  protect_haste: ["Quick Trust", "迅捷信任", "Confianza rápida", "Confiança Rápida", "迅速なフェイス"],
  protect_guard: ["Sacred Mitigation", "神聖減傷", "Mitigación sagrada", "Mitigação Sagrada", "神聖軽減"],
  divine_protection: ["Divine Protection", "天使之護", "Protección divina", "Proteção Divina", "ディバインプロテクション"],
  // Grand Cross A: Consecrated Ground
  gc_area: ["Wide Cross", "廣域十字", "Cruz amplia", "Cruz Ampla", "広域クロス"],
  gc_duration: ["Lingering Light", "聖光留存", "Luz persistente", "Luz Persistente", "聖光残存"],
  gc_tick_dmg: ["Sanctified Burn", "聖化灼傷", "Ardor santificado", "Ardor Santificado", "聖化の灼熱"],
  consecrated_ground: ["Consecrated Ground", "聖化之地", "Tierra consagrada", "Terra Consagrada", "聖別された地"],
  // Grand Cross B: Golden Cross
  gc_power: ["Cross Mastery", "審判強化", "Dominio de la cruz", "Domínio da Cruz", "クロス強化"],
  gc_crit: ["Radiant Edge", "耀光爆擊", "Filo radiante", "Fio Radiante", "輝きの刃"],
  gc_crit_dmg: ["Judgment Surge", "審判重擊", "Auge del juicio", "Surto de Julgamento", "審判の激昂"],
  golden_cross: ["Golden Cross", "黃金十字架", "Cruz dorada", "Cruz Dourada", "ゴールデン・クロス"],
  // Branch 1: Shield shared
  shield_armor: ["Shield Wall", "盾牆", "Muro de escudos", "Muralha de Escudos", "シールドウォール"],
  shield_hp: ["Stalwart Body", "堅毅體魄", "Cuerpo firme", "Corpo Firme", "強固な体"],
  shield_dr: ["Bulwark", "堡壘", "Baluarte", "Baluarte", "城壁"],
  shield_stun: ["Concussive Guard", "震盪守備", "Guardia conmocionante", "Guarda Concussiva", "衝撃ガード"],
  shield_haste: ["Shield Rhythm", "盾擊節奏", "Ritmo de escudo", "Ritmo de Escudo", "盾のリズム"],
  shield_phys: ["Shield Mastery", "盾術熟練", "Maestría con escudo", "Perícia com Escudo", "盾熟練"],
  // Auto Guard A: Reflect Shield
  reflect_chance: ["Keen Guard", "敏銳格擋", "Guardia aguda", "Guarda Aguçada", "鋭敏ガード"],
  reflect_power: ["Spiked Rim", "尖刺盾緣", "Borde con púas", "Borda Espinhosa", "棘の盾縁"],
  reflect_area: ["Shocking Guard", "震波防禦", "Guardia de onda", "Guarda de Onda", "衝撃防御"],
  reflect_shield: ["Reflect Shield", "反射盾", "Escudo reflejo", "Escudo Refletor", "リフレクトシールド"],
  // Auto Guard B: Shield of Light
  light_dur: ["Sustained Guard", "持久防禦", "Guardia sostenida", "Guarda Prolongada", "ガード延長"],
  light_heal: ["Mending Block", "癒合格擋", "Bloqueo sanador", "Bloqueio Curativo", "癒やしのガード"],
  light_guard: ["Radiant Ward", "光輝護壁", "Resguardo radiante", "Proteção Radiante", "光輝の護り"],
  shield_of_light: ["Shield of Light", "光之盾", "Escudo de luz", "Escudo de Luz", "光の盾"],
  // Shield Charge A: Heavy Shield Impact
  heavy_dmg: ["Shield Training", "盾擊鍛鍊", "Entrenamiento de escudo", "Treino de Escudo", "盾撃鍛錬"],
  heavy_stun: ["Staggering Bash", "暈眩重擊", "Golpe aturdidor", "Golpe Atordoante", "衝撃強打"],
  heavy_mark: ["Armor Crack", "破甲重盾", "Grieta en armadura", "Fenda na Armadura", "鎧割り"],
  heavy_shield: ["Heavy Shield Impact", "重盾衝擊", "Impacto pesado", "Impacto Pesado", "ヘビーシールド"],
  // Shield Charge B: Shield Boomerang
  boom_area: ["Wide Toss", "廣域投盾", "Lanzamiento amplio", "Arremesso Amplo", "広域投盾"],
  boom_haste: ["Quick Toss", "迅捷投盾", "Lanzamiento rápido", "Arremesso Rápido", "迅速な投盾"],
  boom_speed: ["Swift Shield", "疾速飛盾", "Escudo veloz", "Escudo Veloz", "高速の盾"],
  shield_boomerang: ["Shield Boomerang", "迴旋盾擊", "Escudo bumerán", "Escudo Bumerangue", "シールドブーメラン"],
  // Branch 2: Spear shared
  p0: ["Grand Peco", "神聖大嘴鳥", "Grand Peco", "Grand Peco", "グランドペコ"],
  spear_line_basic: ["Linear Thrust", "直線穿刺", "Estocada lineal", "Estocada Linear", "直線貫通突き"],
  spear_speed: ["Spear Rhythm", "長矛節奏", "Ritmo de lanza", "Ritmo de Lança", "槍のリズム"],
  spear_crit: ["Sharp Tip", "銳利矛尖", "Punta afilada", "Ponta Afiada", "鋭い穂先"],
  spear_crit_dmg: ["Deep Thrust", "貫心刺擊", "Estocada profunda", "Estocada Profunda", "深突き"],
  spear_edge: ["Spear Training", "長矛修練", "Maestría con lanza", "Perícia com Lança", "槍修練"],
  spear_move: ["Light Footwork", "輕盈步伐", "Paso ligero", "Passo Leve", "軽やかな歩法"],
  spear_phys: ["Martial Spear", "槍技熟練", "Lanza marcial", "Lança Marcial", "槍技熟練"],
  // Spear Quicken A: Peerless Flurry
  flurry_dur: ["Sustained Quicken", "持久加速", "Rapidez sostenida", "Rapidez Prolongada", "クイッケン延長"],
  flurry_haste: ["Quick Quicken", "迅速備戰", "Rapidez presta", "Rapidez Pronta", "即応クイッケン"],
  flurry_crit: ["Focused Thrust", "精準突刺", "Estocada precisa", "Estocada Precisa", "精密な突き"],
  peerless_flurry: ["Peerless Flurry", "無雙亂舞", "Ráfaga sin igual", "Rajada Sem Igual", "無双乱舞"],
  // Spear Quicken B: Peco Guard
  peco_hp: ["Mount Vitality", "坐騎活力", "Vitalidad montada", "Vitalidade Montada", "騎乗の活力"],
  peco_armor: ["Mount Barding", "坐騎護甲", "Barda de montura", "Barda da Montaria", "騎乗の鎧"],
  peco_dr: ["Mount Resilience", "坐騎韌性", "Resistencia montada", "Resistência Montada", "騎乗の耐性"],
  peco_guard: ["Peco Guard", "大嘴鳥守護", "Guardia de Peco", "Guarda do Peco", "ペコガード"],
  // Holy Cross A: Five-Hit Cross
  hc_dmg: ["Cross Training", "十字鍛鍊", "Entrenamiento en cruz", "Treino em Cruz", "十字鍛錬"],
  hc_haste: ["Quick Cross", "迅捷十字", "Cruz rápida", "Cruz Rápida", "迅速な十字"],
  hc_crit_dmg: ["Cross Finisher", "十字終結", "Remate en cruz", "Finalizador em Cruz", "十字フィニッシュ"],
  penta_cross: ["Five-Hit Cross", "五連擊", "Cruz de cinco golpes", "Cruz de Cinco Golpes", "五連撃"],
  // Holy Cross B: Cross Projection
  proj_area: ["Extended Projection", "光刃延伸", "Proyección amplia", "Projeção Ampla", "光刃拡大"],
  proj_haste: ["Swift Projection", "迅捷投影", "Proyección rápida", "Projeção Rápida", "迅速な投影"],
  proj_dmg: ["Radiant Projection", "耀光強化", "Proyección radiante", "Projeção Radiante", "耀光強化"],
  cross_projection: ["Cross Projection", "光之投影", "Proyección de cruz", "Projeção da Cruz", "光の投影"]
};

export const messages = {
  "card.guard_heal": ["Max HP per block", "格擋回血量（最大 HP）", "HP máx. por bloqueo", "HP máx. por bloqueio", "ガード時回復率（最大HP）"],
  "card.guard_reduction": ["Shield of Light damage reduction", "光之盾減傷率", "Reducción de Escudo de luz", "Redução do Escudo de Luz", "光の盾・軽減率"],
  "card.guard_block": ["Block chance", "格擋率", "Probabilidad de bloqueo", "Chance de bloqueio", "ガード率"],
  "skill.trust": [
    "For {d}s, convert Neutral basic attacks and Neutral physical skills to Holy. Holy damage +{n}%.",
    "持續 {d} 秒，將無屬性的普攻與無屬性的物理技能轉為聖屬性，聖屬性傷害 +{n}%。",
    "Durante {d} s, convierte ataques básicos neutros y habilidades físicas neutras en sagrados. Daño sagrado +{n}%.",
    "Por {d} s, converte ataques básicos neutros e habilidades físicas neutras em sagrados. Dano sagrado +{n}%.",
    "{d}秒間、無属性の通常攻撃と無属性の物理スキルを聖属性に変え、聖属性ダメージ +{n}%。"
  ],
  "level.trust": ["Holy damage +{n} percentage points.", "聖屬性傷害 +{n} 個百分點。", "+{n} puntos porcentuales de daño sagrado.", "+{n} pontos percentuais de dano sagrado.", "聖属性ダメージ +{n}ポイント。"],
  "skill.grand_cross": [
    "After a {delay} s buildup, strike a large cross-shaped area centered on your casting position {n} times for Holy damage, {s} s apart.",
    "聖光凝聚 {delay} 秒後，以施放位置為中心，在大範圍十字區域內造成 {n} 次聖屬性傷害，每段間隔 {s} 秒。",
    "Tras {delay} s, inflige daño sagrado {n} veces a intervalos de {s} s en una gran cruz centrada en el punto de lanzamiento.",
    "Após {delay} s, causa dano sagrado {n} vezes a intervalos de {s} s em uma grande cruz centrada no local da conjuração.",
    "聖光が集まり、{delay}秒後に発動地点を中心とした広い十字範囲に、{s}秒間隔で{n}回の聖属性ダメージを与える。"
  ],
  "skill.auto_guard": ["For {d}s with a shield, {c}% base block chance (max {cap}%). A block reduces hit damage by {r}%.", "裝盾時持續 {d} 秒，基礎格擋率 {c}%（上限 {cap}%）。成功格擋使本次傷害降低 {r}%。", "Con escudo, {c}% de bloqueo (máx. {cap}%) por {d} s. Bloquear reduce el daño del golpe un {r}%.", "Com escudo, {c}% de bloqueio (máx. {cap}%) por {d} s. Bloquear reduz o dano do golpe em {r}%.", "盾装備時、{d}秒間ガード率{c}%（上限{cap}%）。成功時、その一撃のダメージを{r}%軽減。"],
  "skill.shield_charge": [
    "Smash enemies in front of you with your shield, dealing damage with knockback and a chance to stun.",
    "使用盾牌重擊前方敵人，造成物理傷害並附帶擊退與暈眩機率。",
    "Golpea con tu escudo a los enemigos frente a ti, con empuje y probabilidad de aturdir.",
    "Golpeia com o escudo os inimigos à frente, com repulsão e chance de atordoar.",
    "盾で前方の敵を強打し、ノックバックとスタン確率を与える。"
  ],
  "skill.spear_quicken": [
    "For {d} s, basic attacks with a spear are {n}% faster. Has no effect with any other weapon.",
    "持續 {d} 秒，長矛普攻攻速提高 {n}%。對其他武器無效。",
    "Durante {d} s, los ataques básicos con lanza son un {n}% más rápidos.",
    "Por {d} s, ataques básicos com lança ficam {n}% mais rápidos.",
    "{d}秒間、槍の通常攻撃速度が{n}%上昇する。"
  ],
  "level.spear_quicken": ["Basic attack speed +{n} percentage points.", "普攻攻速 +{n} 個百分點。", "+{n} puntos porcentuales de velocidad de ataque básico.", "+{n} pontos percentuais de velocidade de ataque básico.", "通常攻撃速度 +{n}ポイント。"],
  "skill.holy_cross": [
    "Deliver 2 crossing Holy slashes directly through the target, inheriting basic attack effects.",
    "對敵人本體施展 2 道交叉的聖屬性斬擊，並繼承普攻效果。",
    "Asesta 2 tajos sagrados cruzados al objetivo, heredando efectos de ataque básico.",
    "Desfere 2 cortes sagrados cruzados no alvo, herdando efeitos do ataque básico.",
    "敵本体に2回の交差する聖属性斬撃を与え、通常攻撃の効果を継承する。"
  ],
  "level.damage": ["+{n}% damage.", "傷害 +{n}%。", "+{n}% de daño.", "+{n}% de dano.", "ダメージ +{n}%。"],
  // Deity descriptions
  "deity.trust": [
    "Sacred Armament — While Trust is active, fire {count} piercing Holy arrows every {interval}s. Fire one extra arrow per primary basic target or one per Flurry strike. Each arrow deals {atk}% ATK + {matk}% MATK. Holy elemental multiplier is at least {floor}%.",
    "聖光武裝｜信任期間，每 {interval} 秒發射 {count} 支貫穿聖光箭。普攻對每個主目標追加 1 支箭，無雙亂舞則每段追加 1 支。每支箭造成 {atk}% ATK + {matk}% MATK 的聖屬性傷害。聖屬性對所有屬性的傷害倍率至少為 {floor}%。",
    "Armamento sagrado — Con Trust, dispara {count} flechas sagradas perforantes cada {interval} s. Dispara una flecha adicional por objetivo principal del ataque básico o por golpe de Ráfaga sin igual. Cada flecha inflige {atk}% ATK + {matk}% MATK. Multiplicador elemental sagrado mínimo del {floor}%.",
    "Armamento Sagrado — Com Confiança, dispara {count} flechas sagradas perfurantes a cada {interval} s. Dispara uma flecha extra por alvo principal do ataque básico ou por golpe de Rajada Sem Igual. Cada flecha causa {atk}% ATK + {matk}% MATK. Multiplicador elemental sagrado mínimo de {floor}%.",
    "聖光武装｜フェイス中、{interval}秒ごとに貫通する聖光の矢を{count}本放つ。通常攻撃の主対象ごとに1本、無双乱舞では各段につき1本追加で放つ。矢1本の威力はATK {atk}% + MATK {matk}%。聖属性の相性倍率は最低{floor}%。"
  ],
  "deity.grand_cross": [
    "Converging Light grows with each of the three strikes. After Grand Cross fades, one Holy wave surrounds the cross at the cast site.",
    "聖光歸一 · 光球隨三段審判逐次成形。十字消退後，於施放點爆發一次聖屬性衝擊波，包覆整座十字。",
    "Luz Convergente crece con cada uno de los tres golpes. Al desvanecerse la cruz, una onda sagrada rodea la zona de lanzamiento.",
    "Luz Convergente cresce a cada um dos três golpes. Quando a cruz desaparece, uma onda sagrada envolve o local de conjuração.",
    "聖光合一 · 3段の攻撃ごとに光球が成長する。十字が消えた後、発動地点を中心に十字全体を包む聖属性の衝撃波を1回放つ。"
  ],
  "deity.auto_guard": ["Casting or blocking grants Divine Grace for {d}s. +{c} points of block chance (60% cap). ×{m} to reflection, Light reduction and healing. Reflect in a 45° cone.", "施放或格擋獲得 {d} 秒神祐之光。格擋率加 {c} 個百分點（上限 60%）。反傷、光之盾減傷與回血 ×{m}，反擊擴為 45° 扇形。", "Al usar o bloquear, Gracia Divina por {d} s. +{c} puntos de bloqueo (máx. 60%). Reflejo en cono de 45°, daño reflejado, reducción y cura de Luz ×{m}.", "Ao usar ou bloquear, Graça Divina por {d} s. +{c} pontos de bloqueio (máx. 60%). Reflexo em cone de 45°, dano refletido, redução e cura de Luz ×{m}.", "発動・ガード時に神祐の光を{d}秒付与。ガード率+{c}ポイント（上限60%）。反射は45°の扇状。反射ダメージと光の盾の軽減・回復が{m}倍。"],
  "deity.shield_charge": ["Sword & Shield Combo (TBD).", "劍盾合擊（待設計細節）。", "Combo Espada y Escudo.", "Combo Espada e Escudo.", "剣盾合撃。"],
  "deity.spear_quicken": [
    "Cyclone Spear: Spear attacks conjure Holy cyclones (multi-cyclone with Peerless Flurry; giant wing storm with Peco Guard).",
    "旋風槍：長矛攻擊捲出聖光旋風（搭配無雙亂舞化為多發飛散旋風；搭配大嘴鳥守護化為貼身巨型羽翼風暴）。",
    "Lanza Ciclón: Los ataques invocan ciclones sagrados (múltiples con Ráfaga; gran tormenta con Guardia de Peco).",
    "Lança Ciclone: Ataques conjuram ciclones sagrados (múltiplos com Rajada; grande tempestade com Guarda do Peco).",
    "旋風槍：槍攻撃で聖光旋風を発生（無双乱舞で多発拡散、ペコガードで周囲の巨大嵐に変化）。"
  ],
  "deity.holy_cross": [
    "Cross Brand: Holy Cross brands targets; death or Holy damage detonates a cross-shaped blast.",
    "十字烙印：聖十字攻擊命中附加烙印，目標死亡或再受聖屬性傷害時連鎖引爆十字衝擊波。",
    "Marca de Cruz: Holy Cross marca objetivos; al morir o recibir daño sagrado estallan en cruz.",
    "Marca da Cruz: Crux Divinum marca alvos; ao morrer ou sofrer dano sagrado explodem em cruz.",
    "十字の烙印：命中時に烙印を付与し、撃破または聖属性ダメージで十字衝撃波を連鎖爆発させる。"
  ],
  // Shared talent templates
  "hit.crit": ["{skill} critical chance +{n}%.", "{skill}的爆擊率 +{n}%。", "Probabilidad de crítico de {skill} +{n}%.", "Chance de crítico de {skill} +{n}%.", "{skill}のクリティカル率 +{n}%。"],
  "hit.critDamage": ["{skill} critical damage +{n}%.", "{skill}的爆擊傷害 +{n}%。", "Daño crítico de {skill} +{n}%.", "Dano crítico de {skill} +{n}%.", "{skill}のクリティカルダメージ +{n}%。"],
  "hit.mark": ["Enemies hit by {skill} take +{n}% damage for 4 s.", "被{skill}命中的敵人在 4 秒內受到的傷害 +{n}%。", "Los enemigos golpeados por {skill} reciben un +{n}% de daño durante 4 s.", "Inimigos atingidos por {skill} recebem +{n}% de dano por 4 s.", "{skill}が命中した敵は4秒間、被ダメージ +{n}%。"],
  "hit.stun": ["{skill} has a {n}% chance to stun.", "{skill}有 {n}% 機率造成暈眩。", "{skill} aturde con un {n}% de probabilidad.", "{skill} tem {n}% de chance de atordoar.", "{skill}が{n}%の確率でスタンさせる。"],
  "mod.duration": ["{skill} lasts {n}% longer.", "{skill}的持續時間 +{n}%。", "{skill} dura un {n}% más.", "{skill} dura {n}% a mais.", "{skill}の効果時間 +{n}%。"],
  "mod.speed": ["{skill} flies {n}% faster.", "{skill}的飛行速度 +{n}%。", "{skill} vuela un {n}% más rápido.", "{skill} voa {n}% mais rápido.", "{skill}の飛行速度 +{n}%。"],
  "basic.speed": ["Basic attack speed +{n}%.", "普攻攻速 +{n}%。", "Velocidad de ataque básico +{n}%.", "Velocidade de ataque básico +{n}%.", "通常攻撃速度 +{n}%。"],
  "basic.crit": ["Basic attack critical chance +{n}%.", "普攻爆擊率 +{n}%。", "Probabilidad de crítico del ataque básico +{n}%.", "Chance de crítico do ataque básico +{n}%.", "通常攻撃のクリティカル率 +{n}%。"],
  "physicalSkillDamage": ["Physical skill damage +{n}%.", "物理技能傷害 +{n}%。", "Daño de habilidades físicas +{n}%.", "Dano de habilidades físicas +{n}%.", "物理スキルダメージ +{n}%。"],
  // Crusader talent descriptions
  "talent.bane_stacks": [
    "Increase the damage bonus per Bane mark by {n} percentage points.",
    "每層破邪印記的增傷提高 {n} 個百分點。",
    "Cada marca aumenta la bonificación de daño en {n} puntos porcentuales adicionales.",
    "Cada marca aumenta o bônus de dano em mais {n} pontos percentuais.",
    "破邪の印1層あたりのダメージ増加率 +{n}ポイント。"
  ],
  "talent.bane_boss": [
    "Add {n} percentage points to the mark multiplier against bosses and elites.",
    "破邪印記對 Boss／菁英的增傷倍率提高 {n} 個百分點。",
    "El multiplicador de marcas contra jefes y élites sube {n} puntos porcentuales.",
    "O multiplicador das marcas contra chefes e elites aumenta {n} pontos percentuais.",
    "ボス・エリートに対する破邪の印の効果倍率 +{n}ポイント。"
  ],
  "talent.demon_bane": [
    "Holy hits mark enemies. Each mark increases damage taken by a base {n}% (×{b} vs. bosses and elites). At {max} marks, consume them to deal (ATK + MATK) × {p}% Holy damage with Smite.",
    "聖傷附加破邪印記，每層使目標受到的傷害增加基礎 {n}%（對 Boss／菁英為 {b} 倍）。疊滿 {max} 層時消耗印記，觸發天罰閃擊，造成（ATK + MATK）× {p}% 的聖屬性傷害。",
    "Los golpes sagrados marcan al objetivo. Cada marca aumenta el daño recibido un {n}% base (×{b} contra jefes y élites). Al llegar a {max}, consume las marcas para infligir daño sagrado equivalente al {p}% de (ATK + MATK).",
    "Golpes sagrados aplicam marcas. Cada marca aumenta o dano recebido em {n}% base (×{b} contra chefes e elites). Ao atingir {max}, consome as marcas e causa dano sagrado equivalente a {p}% de (ATK + MATK).",
    "聖属性攻撃で破邪の印を付与。1層ごとに被ダメージが基本{n}%増加（ボス・エリートには{b}倍）。{max}層で印を消費し、天罰の閃撃で（ATK + MATK）× {p}%の聖属性ダメージを与える。"
  ],
  "talent.protect_guard": ["Damage reduction while Trust is active +{n}%.", "信任期間常駐減傷 +{n}%。", "Reducción de daño con Trust +{n}%.", "Redução de dano com Trust +{n}%.", "フェイス中の被ダメージ軽減 +{n}%。"],
  "talent.divine_protection": ["Holy damage builds a regenerating shield up to {s}% Max HP and grants {r}% damage reduction.", "聖屬性傷害累積可再生的聖光護盾（最多 {s}% 最大 HP）並提供 {r}% 常駐減傷。", "El daño sagrado carga un escudo regenerable hasta {s}% HP máx. y {r}% de reducción.", "Dano sagrado gera escudo regenerável até {s}% HP máx. e {r}% de redução.", "聖属性ダメージで最大HP{s}%分の再生シールドと{r}%軽減を得る。"],
  "talent.consecrated_ground": ["Grand Cross leaves consecrated ground for {d} s dealing {p}% Holy damage per tick.", "聖十字審判後留下持續 {d} 秒的聖化之地，每次造成 {p}% 聖屬性傷害。", "Grand Cross deja suelo consagrado {d} s infligiendo {p}% de daño sagrado.", "Crux Magnum deixa solo consagrado por {d} s causando {p}% de dano sagrado.", "グランドクロス後に{d}秒間、聖域を残し{p}%の聖属性ダメージを与える。"],
  "talent.golden_cross": ["Grand Cross consumes {c}% HP to deal +{p}% damage.", "黃金十字架消耗 {c}% 生命值，使聖十字審判傷害 +{p}%。", "Grand Cross consume {c}% HP para infligir +{p}% de daño.", "Crux Magnum consome {c}% HP para causar +{p}% de dano.", "HPを{c}%消費し、グランドクロスのダメージ +{p}%。"],
  "talent.guard_chance": ["Auto Guard block chance +{n}%.", "自動防禦格擋機率 +{n}%。", "Probabilidad de bloqueo de Auto Guard +{n}%.", "Chance de bloqueio de Bloqueio +{n}%.", "オートガードのガード率 +{n}%。"],
  "talent.reflect_power": ["Reflect Shield damage +{n}%.", "反射盾反射傷害 +{n}%。", "Daño de Escudo reflejo +{n}%.", "Dano de Escudo Refletor +{n}%.", "リフレクトシールドの反射ダメージ +{n}%。"],
  "talent.reflect_shield": ["Only blocks within melee reach counter for ATK × ({p}% + 1% per VIT). Divine Grace hits a 45° cone.", "格擋時僅反擊近戰射程內的攻擊者。基礎傷害為 ATK ×（{p}% ＋ 每點 VIT 1%）。神祐之光使反擊擴為 45° 扇形。", "Solo contraataca al bloquear dentro del alcance cuerpo a cuerpo. ATK × ({p}% + 1% por VIT). Con Gracia Divina, cono de 45°.", "Só contra-ataca ao bloquear no alcance corpo a corpo. ATK × ({p}% + 1% por VIT). Com Graça Divina, cone de 45°.", "近接射程内の攻撃者にのみガード時反撃。ATK ×（{p}%＋VITごとに1%）。神祐の光で45°の扇状に拡大。"],
  "talent.light_heal": ["Auto Guard block heal +{n}% Max HP.", "光之盾格擋回復 +{n}% 最大 HP。", "Curación al bloquear +{n}% HP máx.", "Cura ao bloquear +{n}% HP máx.", "ガード時回復 +{n}% 最大HP。"],
  "talent.light_guard": ["Damage reduction while Auto Guard is active +{n}%.", "自動防禦期間額外減傷 +{n}%。", "Reducción de daño adicional con Auto Guard +{n}%.", "Redução de dano adicional com Bloqueio +{n}%.", "オートガード中の追加軽減 +{n}%。"],
  "talent.shield_of_light": ["{r}% reduction (max 60%, higher of this and Endure). Blocks heal {h}% Max HP. Each 10 VIT adds 1 and 0.1 points respectively. During Grace gain +{p}% physical damage per block, up to {max} stacks.", "常駐減傷 {r}%（上限 60%，與霸體取高），格擋回復最大 HP 的 {h}%。每 10 VIT 分別增加 1、0.1 個百分點。神祐期間每次格擋 +{p}% 物傷，最多 {max} 層。", "Reduce daño {r}% (máx. 60%, prevalece el mayor con Aguante). Bloquear cura {h}% HP máx. Cada 10 VIT añade 1 y 0,1 puntos. Con Gracia, +{p}% de daño físico por bloqueo, máx. {max}.", "Reduz dano em {r}% (máx. 60%, vale o maior com Vigor). Bloquear cura {h}% do HP máx. Cada 10 VIT soma 1 e 0,1 pontos. Com Graça, +{p}% de dano físico por bloqueio, máx. {max}.", "{r}%軽減（上限60%、インデュアと高い方のみ）。ガードで最大HPの{h}%回復。VIT10ごとに各1、0.1ポイント加算。神祐中はガードごとに物理ダメージ+{p}%（最大{max}累積）。"],
  "talent.heavy_shield": ["Shield Charge deals +{p}% damage and gains +{c}% stun chance.", "盾擊傷害 +{p}%，暈眩機率額外 +{c}%。", "Shield Charge hace +{p}% de daño y +{c}% de aturdimiento.", "Choque Rápido causa +{p}% de dano e +{c}% de atordoamento.", "シールドチャージのダメージ+{p}%、スタン確率+{c}%。"],
  "talent.shield_boomerang": ["Shield Charge extends into a returning shield throw that inherits knockback and stun.", "盾擊延伸為迴旋盾擊，並繼承盾擊的擊退與暈眩控場。", "Shield Charge se convierte en un escudo bumerán que hereda empuje y aturdimiento.", "Choque Rápido vira um escudo bumerangue que herda repulsão e atordoamento.", "シールドチャージが戻り盾に拡張され、ノックバックとスタンを継承する。"],
  "talent.p0": [
    "Mount your Grand Peco (+{n}% movement speed). Required to learn the Peco Guard path.",
    "騎乘十字軍專屬的神聖大嘴鳥（移動速度 +{n}%），並解鎖大嘴鳥守護路線。",
    "Montas tu Grand Peco (+{n}% de velocidad). Necesario para la rama Guardia de Peco.",
    "Monta seu Grand Peco (+{n}% de velocidade). Necessário para o caminho Guarda do Peco.",
    "クルセイダー専用のグランドペコに騎乗する（移動速度 +{n}%）。ペコガードルートの前提。"
  ],
  "talent.spear_line_basic": [
    "With a spear equipped, basic attacks become straight rectangular thrusts that pierce all enemies in line.",
    "裝備長矛時，普通攻擊變為直線長方形貫穿刺擊，命中路徑上所有敵人。",
    "Con lanza equipada, los ataques básicos se vuelven estocadas rectangulares rectas que atraviesan enemigos en línea.",
    "Com lança equipada, ataques básicos viram estocadas retangulares retas que perfuram inimigos na linha.",
    "槍装備時、通常攻撃が直線長方形の貫通突きになり、軌道上の敵すべてに命中する。"
  ],
  "talent.peerless_flurry": [
    "During Spear Quicken, replace each basic attack with one strike per target slot. Each strike inherits basic effects. Sweep up close (+{p}% base damage) or thrust at range (+{crit}% crit). At {n}+ strikes, end with a 360° spin. Strikes are {gap}s apart, faster if needed to finish before the next attack.",
    "長矛加速術期間，普攻改為亂舞，段數等於普攻目標上限，每段繼承普攻效果。近距離揮擊（基礎傷害 +{p}%），遠距離刺擊（爆擊率 +{crit}%）。達 {n} 段時，最後一段改為 360° 旋轉。每段間隔 {gap} 秒，攻速提高時自動縮短，於下次普攻前打完。",
    "Con Rapidez con lanza, cada ataque básico se convierte en tantos golpes como objetivos máximos. Cada golpe conserva los efectos básicos. Barrido de cerca (+{p}% de daño base), estocada de lejos (+{crit}% de crítico). Con {n} golpes o más, termina con un giro de 360°. Intervalo de {gap} s, menor si hace falta para terminar antes del siguiente ataque.",
    "Com Rapidez com Lança, cada ataque básico vira uma sequência com um golpe por alvo máximo. Cada golpe mantém os efeitos básicos. Varredura de perto (+{p}% de dano base), estocada de longe (+{crit}% de crítico). Com {n} golpes ou mais, termina com um giro de 360°. Intervalo de {gap} s, reduzido para terminar antes do próximo ataque.",
    "スピアクイッケン中、通常攻撃を最大対象数と同じ回数の乱舞に変更。各段が通常攻撃の効果を継承する。近距離は薙ぎ払い（基礎ダメージ+{p}%）、遠距離は突き（クリティカル率+{crit}%）。{n}段以上で最後は360°回転攻撃。間隔は{gap}秒で、次の通常攻撃に間に合うよう自動短縮。"
  ],
  "talent.peco_dr": ["Damage reduction while Spear Quicken is active +{n}%.", "長矛加速術期間額外減傷 +{n}%。", "Reducción de daño con Spear Quicken +{n}%.", "Redução de dano com Rapidez com Lança +{n}%.", "スピアクイッケン中の被ダメージ軽減 +{n}%。"],
  "talent.peco_guard": [
    "During Spear Quicken, take {r}% less damage and unleash Peco wing knockback waves periodically or when hit.",
    "長矛加速術期間受到的傷害降低 {r}%，且定時或受擊時大嘴鳥會振翅推開周圍敵人。",
    "Con Spear Quicken recibes {r}% menos de daño y liberas ondas de alas de Peco periódicamente o al ser golpeado.",
    "Com Rapidez com Lança recebe {r}% menos dano e libera ondas de asas do Peco periodicamente ou ao ser atingido.",
    "スピアクイッケン中の被ダメージ -{r}%。一定間隔または被弾時にペコの羽ばたきで敵を吹き飛ばす。"
  ],
  "talent.penta_cross": ["Holy Cross strikes {n} times; remaining hits jump on kill, or trigger a {p}% star burst on the same target.", "聖十字攻擊改為 {n} 連擊；目標死亡後轉移，同一目標打滿觸發米字終結與 {p}% 爆炸。", "Holy Cross golpea {n} veces; salta al matar o estalla por {p}% en el mismo objetivo.", "Crux Divinum acerta {n} vezes; salta ao abater ou explode por {p}% no mesmo alvo.", "ホーリークロスが{n}連撃になり、撃破で転移・同一対象なら{p}%爆発で締める。"],
  "talent.cross_projection": [
    "Holy Cross projects 4 delayed piercing Holy blades along the cross axes for {p}% damage.",
    "聖十字攻擊延遲於目標位置沿十字方向射出 4 道純聖屬性貫穿光刃，造成 {p}% 傷害。",
    "Holy Cross proyecta 4 hojas sagradas perforantes en cruz por {p}% de daño.",
    "Crux Divinum projeta 4 lâminas sagradas perfurantes em cruz causando {p}% de dano.",
    "ホーリークロスが対象の十字方向へ遅延して4本の聖属性貫通光刃を放ち、{p}%ダメージを与える。"
  ]
};

// --- i18n helpers ---
const prefix = "mochi.crusader.";
const index = language => {
  const position = CRUSADER_LANGUAGES.indexOf(language);
  return position < 0 ? 0 : position;
};
const pick = (row, language) => row?.[index(language)];

export function crusaderText(language, key) {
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

export const crusaderKey = (type, id) => `${prefix}${type}.${id}`;

export function crusaderMessage(language, key, values = {}) {
  const text = pick(messages[key], language);
  if (text === undefined) throw new Error(`Unknown crusader message: ${key}`);
  return text.replace(/\{(\w+)\}/g, (match, name) =>
    Object.hasOwn(values, name) ? String(values[name]) : match);
}
