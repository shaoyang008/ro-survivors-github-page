# Mochi Skills — 開發指南

本目錄是 Mochi 的可讀 ESM 客製層。原生 RO Survivors 引擎、遊戲迴圈、registry、傷害結算、素材與存檔系統仍由 upstream bundle 提供。原則是 **優先沿用 native 功能，客製內容獨立開發，統一接口反向注入**。不是重建整個引擎。跨系統工程規範見 [根 README](../../README.md)。

## 1. 開發入口

從 repository root 開始；維護者的重構 workspace 為 `/opt/rework/ro-survivors-github-page`，正式部署 checkout 為 `/opt/ro-survivors`。開發不要直接在正式 checkout 修改。

```bash
cd /opt/rework/ro-survivors-github-page
git fetch origin
git status --short --branch
git rev-parse origin/private-server
# 確認工作樹乾淨後，從最新正式分支建新的 feature branch：
git switch -c mochi/<feature> origin/private-server
```

將命令中的 `<feature>` 換成實際功能名稱。不要替使用者自行切換 branch、push、merge 或部署。

## 2. 目錄與責任

| 目錄 / 檔案 | 責任 |
| --- | --- |
| `engine/bridge.js` | 供 native bundles 使用的統一注入入口 |
| `engine/bindings.js` | semantic name → version-specific native symbol、lazy getter |
| `engine/adapter.js` | 將 native 依賴組成既有 runtime context |
| `engine/legacy-injection.js` | native 需要的 tree/pool/metadata/constants/hooks 等相容映射 |
| `registry/index.js`, `validation.js` | class content 契約與 declarations 檢查 |
| `registry/{skill,class,talent}-api.js` | native 註冊及 compilation helpers |
| `swordsman/`, `archer/`, `acolyte/`, `merchant/` | 現有 native-style tree、pool、技能、runtime |
| `thief/`, `ninja/` | authored content：class、skills、passives、talents、mechanics 及 runtime |
| `rules/talents/` | 終極互斥、層級與點數分配、存檔 ID migration |
| `content.js`, `overrides.js` | 舊接口 compatibility exports；不放新功能 |
| `translations.js` | 共用客製文字；先檢查 native 是否已提供 |
| `mage-balance.js`, `auto-equip.js` | 既有獨立模組 |

依賴方向：

```text
native bundles
  → engine/bridge.js
  → adapter / legacy-injection / compatibility exports
  → job modules / registry / rules
  → 注入的 semantic native interface
  → 原生 registry / combat runtime
```

客製 module 不可直接 import 另一份 core bundle。native getter 必須延後到原生註冊階段使用，不能在 module top level 提前讀取尚未初始化的 class、registry 或常數。

## 3. 如何選擇修改位置

| 功能 | 首要修改位置 |
| --- | --- |
| 調整既有技能天賦、增加原生效果 | 該職業 `talents.js`（native-style）或 `talents/`（authored） |
| 新增技能 | 該職業 `skills/<id>.js`、skills export / registration、pool 或 class |
| 改職業的技能池 | 該職業 `pool.js` 或 authored `class.js` |
| 被動能力 | 該職業 `passives.js` 或既有 native 註冊處 |
| 客製戰鬥行為 | 該職業 `mechanics/`；由既有 runtime hook 接入 |
| 存檔天賦 ID 搬移 | `rules/talents/legacy-moves.js` |
| 新增共用 native 依賴 | 先查 `engine/bindings.js`；確有缺口才經審核修改 binding 與 native getter |
| 新增職業的反向注入入口 | 先確認既有 registry/API，再集中於 `engine/legacy-injection.js` 或 bridge |

兩種既有 class contract 目前並存；不要為了增加小天賦將整個職業轉換 schema。Swordsman 可直接使用 native-style factory；Thief/Ninja 則按各自的 authored 模組、runtime 和 registry 契約增加內容。新 shared helper 只有實際重複需求才抽取。

## 4. 標準功能開發流程

1. 確認 base commit、限定 scope、閱讀職業的 index / tree / pool / runtime。
2. 找 upstream 或 compile bundle 裡等價功能。追蹤註冊資料、效果 consumer、文字、素材及保存 ID；不要只看名稱猜測機制。
3. 優先使用現有 semantic native helper。在職業所屬的檔案定義效果。若 helper 已存在，原生 bundle、bridge、registry 均不必改。
4. 對 tree 檢查 branch index、row、col、rank、前置、weapon restrictions、ultimate status；同一 branch 不可有重複座標或 ID。
5. 完整 ID 為 `job.branch.key`。移動 branch 或更改 key 必須記錄 save migration。不要為清理存檔維護方便而破壞既有玩家 loadout。
6. 先查 native locales，再決定是否新增翻譯。新技能同時檢查 metadata（targeting、tags、cooldown、upgrades、deity 等）和 pool，依實際 class contract 註冊。
7. 加入 focused regression test：對應功能、註冊、ID、限制及未改動的鄰近資料。只在需證明既有行為完全等價時使用跨 checkout parity；功能 intentional delta 不應假裝 parity 完全相同。
8. 確認 diff 僅含批准的目標，實機驗證後由維護者 merge、部署。

### Ninja 職業進階

忍者在 Job Lv 50 通過普隆德拉城堡後轉為中忍；中忍達 Job Lv 50、
擊敗巴風特並完成古城救援後轉為上忍。沿用原生二轉／進階二轉經驗與等級規則。
中忍和上忍暫無新增技能或天賦；二轉點數保留供未來使用。
已覺醒的忍者存檔會轉換為中忍階段：舊 Job Lv 51–100 對應中忍 1–50，
保留原天賦、經驗與物品。舊版一轉樹超過 50 點的配點會保留並占用二轉點數，
但退還後不能再超過原生一轉樹的 50 點上限。有進行中遠征時延後遷移。

### Ninja 投擲天賦存檔相容性

保留 `ninja.0.dagger_throwing`、`ninja.0.shuriken_dmg`、`ninja.0.wrist`、
`ninja.0.pierce` 與終極天賦
`ninja.0.blaze_shuriken`，但其效果或數值已依新樹調整。退役的 key
（皆屬於 `ninja.0.`）為 `shuriken_cd`、`shuriken_count`、
`huuma_dmg`、`huuma_cd`、`zeny_throw`、`huuma_pierce`、`barrage`、
`huuma_basic`、`kunai_rain`、`giant_wheel`；沒有自動轉換成新天賦。
原生讀檔會捨棄不存在的 ID 並將保留的 rank 限制在新上限；若剩餘配置無效，
還原規則會依層級與前置條件重新分配可保留的點數，既有終極互斥衝突則保留供玩家處理。
未保留的點數不計入已使用點數，
仍可按既有職業等級規則重新分配；若無法滿足 30 點門檻，舊終極天賦也可能被退回。
Learn Shuriken 和 Learn Kunai 使用原生開場技能機制，各佔一般技能欄位。
單一武器路線可連同其對應開場技能達到 30 點；若兩個開場技能都不選，
至少需要投入另一武器路線 1 點才能達到終極天賦門檻。
Huuma 與陷阱專精保留給未來進階職業，不屬於本分支。

### Ninja 專用武器

`equipment/specialist-weapons.js` 定義 Ninja 武器、固有屬性及怪物掉落；
每個武器的 T1 和 T2 掉落使用同一個物品 ID。純 MATK 短劍使用通用
weapon-stat profile，沿用法杖的階級、品質與精煉數值，不改變短劍外觀或裝備規則。
裝備數值由原生計算決定，`base` 內的參考 ATK/MATK 及等級資料不是新的裝備門檻。

新增的 iRO 參考 ID 為 13012、13014、13076、13078、13300、13304。
沒有參考 `elv` 的 13078 採用既有短劍 13007 的 35；13300、13304 採用既有
風魔手裏劍 13301 的 42。卡槽參考資料與物品註冊資料分開保存；既有物品不改原資料。
`drainliar` 的 13076 掉落也會出現在 T3 金字塔，因為該怪物共用掉落表。

六個新增圖示取自 [iRO Wiki Dagger](https://irowiki.org/wiki/Dagger) 與
[Huuma Shuriken](https://irowiki.org/wiki/Huuma_Shuriken)；
使用者已確認具備使用及再散布權，素材包本身不提供額外授權。

## 5. 實例：恢復劍士普攻扇形斬擊

原生 tree 中原 ID 為 `swordsman.1.cleave`（Tajos encadenados / Chained Slashes / 連鎖斬擊）；Mochi 改版合併 Furia 到武器分支時漏掉該節點。原生 helper 已由 `engine/bindings.js` 暴露為 `basicAttackConeTalent`。

在 `swordsman/talents.js` 的第一個 branch 插入：

```js
native.talentPosition(1, 3, "cleave",
  native.basicAttackConeTalent("Tajos encadenados", "lg_cannonspear")),
```

原位置 row 3 col 3 被 Magnum talent 佔用；採用目前空位 row 1 col 3，無額外 prerequisite（解鎖比原版早；屬於明確的版面/進度決策）。保留 key，完整 ID 改為 `swordsman.0.cleave`，在 `rules/talents/legacy-moves.js` 的 Swordsman 武器系分支搬移集合加入 `cleave`。

原生 helper 為 rank 1、`basic` 攻擊的 `cone: 1`；前方射程內敵人完整傷害，主要目標額外 60%。原生已有 icon、名稱與效果翻譯。此實例只復原普攻扇形，不啟用舊節點附帶的 Sword Dance 範圍覆寫；Mochi 劍士目前技能池沒有 Sword Dance。也不修改 Bash 終極天賦、技能池或裝備限制。

實際修改：職業天賦檔 1 行、存檔 migration 集合 1 項、focused test 與文件。不需新增/修改任何 native binding 或 bundle。

## 6. 驗證與交付

在 repository root：

```bash
node --test tests/mochi-engine-adapter.test.mjs tests/mochi-content-registry.test.mjs
node --test tests/mochi-swordsman-cleave.test.mjs
git diff --check
git diff --stat
git status --short
```

原有 parity scripts（如 `mochi-class-modules-parity.mjs`、`mochi-content-registry-parity.mjs`、`mochi-talent-rules-parity.mjs`）接收兩個 repository 目錄，適合純重構。新增 gameplay node 時須明確處理預期差異，不修改舊測試來掩蓋 regression。VM 空間不足時不要複製整份 repo / assets；focused test 不需 browser、不需完整複製 checkout、不需 npm install。

實機 checklist：

- 天賦頁只出現一個新節點，文字、icon、解鎖與投入 1 點正常。
- 無天賦維持原普攻；點選後近戰主目標及前方多個敵人受傷，背後/射程外不受擊；確認距離、武器類型與既有攻速/爆擊。
- Bash、Magnum、Endure、既有天賦和衍生職業不受意外影響。
- 存檔/重登後點數保留；舊 cleave ID 若仍存在於輸入資料，migration 能轉到新 ID（已被舊版刪除的點數無法復原）。
- 發布沿用既有 precache 流程；`scripts/precache.py` 必須遞迴涵蓋 nested JS module。驗證實際 served bytes 與 cache identity；不要清除玩家存檔來解決快取問題。

### Upstream 更新

以 native bundle 新版為基準重新 audit bindings 與注入接點，核對 lazy initialization、參數/回傳與 native registry 行為；職業客製定義盡量原封不動搬移。核對 upstream 新增的職業天賦是否被整棵 Mochi tree/pool override 遮蔽。不要整包覆蓋 native bundle 或假設舊 obfuscated symbol 永遠不變。

Phase 1–4 已建立此邊界，但仍有既有 private-server、balance、UI、save/runtime patches；不是 upstream byte-for-byte 等同，也不是完整 source build system。Phase 5 完整驗證先前因 VM 空間不足而跳過，不能以 focused test 取代實機及整合驗證。

## 7. 投射物介面

`engine.ProjectileSkill` 的設定可選擇提供 `mochiProjectileCreate(game, context)` 和
`mochiProjectileHit(game, context)`。建立回呼對每個原生投射物執行一次：

```js
mochiProjectileCreate(game, { projectile, metadata, hit }) {
  metadata.element = engine.combatRandom(game) < 0.5 ? "fire" : "water";
  hit.elementOverride = metadata.element;
  projectile.view.tint = metadata.element === "fire" ? 0xff7777 : 0x7777ff;
}
```

建立回呼也收到原生選出的 `target`（非目標型投射物可能沒有目標）。設定
`mochiLockTarget: true` 可使投射物追蹤該目標並只與它碰撞；目標死亡、隱身或
移除時投射物會消失，不重新選擇目標，壽命仍由原生規則控制。鎖定投射物不貫穿。
此選項必須用於選擇敵人的投射物技能。

`metadata` 與 `hit` 是每顆投射物獨立的頂層物件；不要修改共用技能設定。
`hit.elementOverride` 可使用 native 元素 ID；未指定時沿用原本依技能 ID 的判定。
它只改變屬性相剋，不改變技能分類或自動附加狀態。無效元素會在傷害結算時報錯。

已結算傷害的次級效果可呼叫 `game.damageEnemy(enemy, damage, hit)`，並設定
`hit.final: true` 與 `hit.mochiFinalExact: true`，避免再次套用傷害倍率。
原生目標免疫、傷害上限、整數取整及命中副作用仍會生效；一般命中不受影響。

命中回呼只針對成功造成正數傷害的直接投射物命中執行，收到 `projectile`、
`metadata`、`enemy`、`source`、`impact: {x,y}`、單位向量 `direction: {x,y}`、
`damageCoefficient`（當次原生結算前的係數）和 `resolvedDamage`。`impact` 是本次
移動線段與原生碰撞圓的首次接觸位置；起點已重疊時為線段起點。原生命中、流血與
傷害計算不變。

```js
mochiProjectileHit(game, context) {
  engine.spawnProjectile(game, {
    position: context.impact, direction: context.direction, speed: 500,
    damageCoefficient: context.damageCoefficient * 0.25,
    sprite: "tex_shuriken", source: context.source,
    pierce: 0, lifetime: 1, radius: 10,
    tint: 0x405070, alpha: 0.5,
    hit: { bleed: 0.3 }, excludeEnemy: context.enemy
  });
}
```

Factory 的 `position` 使用世界座標；`direction` 會正規化，`speed` 為每秒速度。
`tint`、`alpha`、`scale`、`spin`、`orient`、`hit`、`metadata`、`excludeEnemy`
和 `lockedTarget`
為選填。`metadata` 使用 `structuredClone` 複製，必須可複製；`hit` 則是淺複製，
應明確選取要繼承的效果。不得傳入 `afterHit` 或內部命中欄位：子投射物不繼承
建立／命中回呼。`excludeEnemy` 排除該敵人的碰撞，不計入命中紀錄或消耗貫穿次數，
也不觸發貫穿後的傷害加成。Factory 不回傳即時投射物；更新前排入的建立工作會在
投射物更新開始時執行，更新中排入的工作則在本次更新結束後執行。場景清理時未執行的工作會取消。
`lockedTarget` 指向要追蹤的敵人，使用時 `pierce` 必須為 0；建立時的目標引用
不透過 `metadata` 複製。子投射物可選擇設定
`homing: { angleOffset, duration }`：角度為有號弧度，必須大於 -π/2 且小於 π/2；
時間以秒為單位且必須大於 0，並須同時提供 `lockedTarget`。投射物以二次曲線
控制點的切線偏轉，隨時間與目標距離減少偏轉，持續追蹤移動目標；速度及原生
線段碰撞不變。未指定時沿用原本直線追蹤。
選填的 `onVisualCreate(projectile)` 在佇列建立子投射物後執行，僅供附加本地視覺；
不得修改傷害或碰撞。未執行的佇列會隨場景清理而取消。

回呼只在本機權威的 `ProjectileSkill` 投射物執行；遠端視覺 ghost 不執行回呼、
不可呼叫 factory 或戰鬥 RNG，也不會自動顯示建立或命中後產生的子投射物，
或同步本機的追蹤與元素色調。若需同步額外
視覺，必須另行設計多人事件。`engine.combatRandom(game)` 使用原生戰鬥 RNG；只在
確實需要時呼叫，因為它會改變後續 RNG 序列。舊技能若不啟用回呼，不額外消耗 RNG。
