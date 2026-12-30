# RO Survivors — Mochi Developer Guide

> 給維護者、開發者與 coding agents。這是 Mochi fork 的工程契約（engineering contract），不是玩家操作手冊。開始修改前先讀完；若與實際 checkout 不一致，以當前程式碼為準，並在 PR 說明差異。不要以本文件中的歷史 hash 或 minified identifier 當成永遠有效的 API。

## 1. 專案目標與不可違反的原則

Mochi 是 RO Survivors 的私人伺服器 fork。我們希望持續跟進 upstream 的地圖、劇情、裝備與系統更新，同時保留自己的職業設計、私人帳號存檔及城鎮服務。不是另起一套遊戲引擎，也不是完整的 source reconstruction 專案。

優先順序：**correctness > native reuse > maintainability / upstream mergeability > implementation speed**。

- **Reuse native systems first.** 新技能先找相似的原生技能，沿用其 targeting、damage、cooldown、cards、deity、FX、save/resume 和 multiplayer 行為。不能因為修改一個技能就換掉共用引擎。
- **Isolate custom code.** 客製行為盡可能寫在 Mochi 自己的可讀 ESM 模組中；核心 bundle 僅保留註冊、依賴注入及必要的窄接點。不要把整段新系統塞進 minified line。
- **Preserve scope.** 每個 agent 只負責被指派的職業或功能。不順手重做其他職業、不格式化整個 bundle、不全面 rename、不把別的 fork 的完整 bundle 蓋過來。
- **One runtime, one registry.** 不複製 Pixi、Soul Linker、Game class 或建立第二份技能 registry；不能從 custom module 以不同 URL 重新 import 核心 bundle。
- **Stable persistent IDs.** 技能、天賦、物品、職業與存檔 key 是相容性契約，不是可以隨意改名的 UI 字串。
- **Design authority.** 已批准的設計或交付包是該功能的數值與行為依據；不要自行平衡、修正作者刻意保留的取捨或引入未批准功能。共用引擎仍以 Mochi 當前版本為準。
- **Evidence before implementation.** 追蹤完整 call path，區分 source observation、unit test、browser/runtime observation、未驗證假設。產生 installer 不等於安裝成功，語法正確不等於遊戲行為正確。
- **No automatic architecture rewrite.** 先前的全域架構重構已取消。若真的需要擴展共用 API，先提出最小相容性方案與影響範圍，由維護者批准。

## 2. Repository、版本與來源

| 項目 | 值 |
| --- | --- |
| Upstream | https://github.com/Unknown-ai-game/ro-survivors-github-page |
| Mochi fork | https://github.com/shaoyang008/ro-survivors-github-page |
| 正式分支 | `private-server` |
| Frontend directory | `ro-survivors-frontend-2026-12-02/`（以下簡稱 `FRONT`） |
| VM checkout | `/opt/ro-survivors`（部署環境慣例，不應硬編入遊戲模組） |

本文件的已知基準為 2026-12-14 的 Mochi 1.8.0 整合，以及其後製作的忍者移植 installer。以下 hash 是歷史定位點，不代表最新 HEAD：

| Revision | Commit |
| --- | --- |
| 上次 upstream 1.5.2 / merge base | `3cb290a8c3e33ead47e7d5c320c92428c18112de` |
| 合併前 Mochi | `fa1ac670461d3ae20d19dbd2d5e023ae7bf37eda` |
| Upstream 1.8.0 audit | `10a14dac445eb85f74f92ced4ce298cef1093303` |
| Mochi 1.8.0 merge / 已回報可進遊戲 | `5cef5d5737696160d921f8110371cd5b846dd861` |
| 忍者外部交付包的 pre-rework baseline | `f51df3ec4d113597e3fdce57f25ab49d2d0e9580` |

忍者 installer 的實際安裝 commit 尚須從 checkout 確認；不得僅依本文件宣稱已部署。其他 agent 的更新也可能已推進 HEAD。

```bash
 git status --short --branch
 git rev-parse HEAD
 git log -8 --oneline
 git remote -v
```

來源優先序：**當前完整 checkout / 實際部署檔案 > 相同 HEAD 的完整 installer payload > 歷史 snapshot > audit excerpts / handoff**。若手上只有舊 bundle 或不完整 diff，先取得當前相關檔案。不從 MMORPG 的官方機制推斷 Survivors 的實作。

## 2026-12-29 upstream integration

合併基準：Mochi `845ae9b`、upstream 2.15.1 `1aace0c7`、共同祖先 `476b0e5`。完整原版玩家與自架文件請參閱 [upstream README](https://github.com/Unknown-ai-game/ro-survivors-github-page/blob/1aace0c70d6a85e83bcc78a1067e7c47263dd220/README.md)。本分支保留 Mochi 工程契約與私人 JSON backend；整合期間不得部署，直到 runtime、存檔、組隊、素材生成與相容性驗證完成。

## 3. Code map

**技能與天賦開發請先讀 [Mochi Skills 開發指南](ro-survivors-frontend-2026-12-02/mochi-skills/README.md)**。該文件是 Phase 1–4 模組化後的現行開發入口，本 README 保留跨系統工程契約。

此 fork 以 upstream 發布的 JS bundle 為主要執行程式，並含可讀的 standalone modules。檔名中的日期與 hash 不保證會隨每次修改改變。不要假設已存在可直接重新 build 的完整 `src/` tree；外部忍者交付包的 `src/classes/ninja/` 註解不代表這些 source 路徑存在於 Mochi repo。

### 現有檔案與目錄（以整合產物為準）

```text
repository/
├── ro-survivors-frontend-2026-12-02/
│   ├── index.html                     # 頁面、bootstrap、私人登入接點
│   ├── build/
│   │   ├── main-B5fPZH1M.js             # Game loop、角色、存檔、UI、傷害、連線
│   │   ├── soul_linker-JI7_ZzFw.js      # Pixi、技能/物品/天賦 registry、基礎 classes
│   │   ├── talents-C3qgea03.js          # 獨立天賦瀏覽 UI（不是唯一的天賦 UI）
│   │   └── ...                         # Renderer、其他 chunks、CSS
│   ├── mochi-skills/
│   │   ├── overrides.js                # 舊 native 接口的相容性 re-export
│   │   ├── content.js                  # registry/class 相容性 re-export
│   │   ├── engine/                     # bridge、lazy bindings、adapter、legacy injection
│   │   ├── registry/                   # class/skill/talent compiler 與 validation
│   │   ├── rules/talents/              # 點數、終極互斥、舊 ID migration
│   │   ├── swordsman/ archer/ acolyte/ merchant/ # native-style 職業覆寫
│   │   ├── thief/                      # authored class/skills/talents/mechanics
│   │   ├── translations.js             # 共用客製技能/天賦字串
│   │   ├── mage-balance.js             # 法師卡片規則
│   │   ├── auto-equip.js               # 一鍵最高 GS 換裝 planner/UI
│   │   └── ninja/                      # authored class/skills/talents/mechanics
│   │       ├── runtime.js              # mark/deity/talent adapters
│   │       └── fx.js                   # STR/atlas/程序化特效 runtime
│   ├── mochi-services/
│   │   └── special-refine.js           # 神奇精煉師
│   ├── mochi-mail.js                   # 郵件 UI、附件領取
│   ├── private-account.js              # 私人帳號、storage proxy、revision/lease
│   ├── private-account.css
│   ├── private-i18n.js
│   ├── standalone-*.js                 # upstream 功能；部分有 Mochi 相容性修改
│   ├── standalone-party-config.json
│   ├── save-transfer.js                # 上游匯入/匯出入口，現行停用
│   └── assets/
│       ├── manifest.json               # 素材 registry
│       ├── icons/                      # 技能與天賦 icon
│       ├── items/                      # 物品圖示（900001.png = Mochi Gacha）
│       ├── fxtex/                      # FX texture
│       └── str/                        # 忍者 STR manifest 與 atlas（若已安裝）
├── server/
│   ├── party-server.mjs                # 私人組隊、HTTP/WS protocol
│   ├── save-server.mjs                 # 私人 JSON 存檔及郵件 API
│   ├── gm-mail.py / gm-item.py / gm-clear.py
│   └── ...                            # upstream server modules、部署設定
└── tests/                             # upstream Node tests
```

### Runtime 責任邊界

```mermaid
flowchart TD
  Entry[index.html / private-account bootstrap] --> Main[Main: Game / UI / equipment / save]
  Main --> Soul[Soul Linker: native engine + registries + Pixi]
  Soul --> Custom[mochi-skills: injected adapters and definitions]
  Main --> Services[mochi-services / mochi-mail / auto-equip]
  Main --> Standalone[standalone modules: maps / progression / party]
  Entry --> Storage[account-scoped storage proxy]
  Main --> Storage
  Storage --> Save[private Save Server]
  Standalone --> Party[private Party Server]
```

依賴圖表達責任方向，不是精確的 ESM import graph。Main/Soul 的 native chunks 有既有循環依賴；新增客製模組應保持依賴方向簡單，避免引入額外循環及 TDZ（temporal dead zone）。

### 新檔案放置規範（建議新建，不代表全部已存在）

| 類型 | 放置位置 |
| --- | --- |
| 單一職業新邏輯 | `FRONT/mochi-skills/<job>/`（`runtime.js`、必要時 `skills.js`、`talents.js`、`fx.js`） |
| 共用但純客製 helper | `FRONT/mochi-skills/` 下具體命名的 module；只有實際重用時才抽象化 |
| NPC、精煉、經濟服務 | `FRONT/mochi-services/<feature>.js`；既有 `mochi-mail.js` 不為了統一目錄而搬移 |
| 原生功能修正 | 原有 `standalone-*.js` 或最小 bundle hook；先確認是否可透過 adapter 完成 |
| 自訂素材 | `FRONT/assets/` 對應類別；新 FX 使用明確的 feature-specific ID/子目錄 |
| 自動化測試 | 建議 `tests/mochi/<feature>.test.mjs`；保留原有 upstream tests |
| 安裝、audit、migration 工具 | 建議 `tools/mochi/`；若 repo 尚無此目錄可於該功能 PR 新增 |
| 架構補充及 merge notes | 建議 `docs/mochi/`；根 README 保留穩定的工程契約 |

不要提交 VM 私人存檔、郵件資料、log、備份、token、Basic Auth 憑證、`.env`、解壓的臨時 bundle 或大型中間 audit。外部來源的原始素材及授權資訊應保留；不應默認所有可取得的遊戲素材皆可再散布。

## 4. 如何接入原生引擎

### 4.1 先找 runtime，再寫規格

對任何技能修改，最少追蹤：

```text
class/job eligibility -> skill registry -> talent/loadout compilation
 -> skill instance -> target / cast / cooldown -> damage & statuses / FX
 -> cards & deity -> UI / localization -> run save/resume / multiplayer
```

使用技能 ID（例如 `flaming_petals`、`call_homunculus`）定位，不只搜尋 minified name。大部分 bundle 是超長單行，應使用 AST parser（如 Acorn，若已安裝）或精準 source extraction，不將數 MB 的行整段貼入 prompt。讀取 Main 與 Soul import/export 以確定 alias。相同 symbol 在兩個檔案內可能代表完全不同的函式。

### 4.2 Native registry 與 dependency injection

| Symbol（歷史 snapshot 中的名稱） | 責任 |
| --- | --- |
| `rt`, `PT`, `ET`, `AT`, `CT`, `Kf` | 技能 registry、類型、tags、reference CD、卡片效果、詠唱設定 |
| `Ye`, `Ct`, `Eo` | 主動技能、被動技能、普攻註冊 |
| `cr`, `P`, `Js`, `dK` | 天賦樹註冊、節點、天賦/branch registry |
| `aT`, `dM`, `ha` | 神器定義、效果選擇與 native event hooks |
| `DE` | localization tables |
| `Mn`, `Gt`, `Kt`, `kt`, `d8`, `Cn`, `Ao`, `ba` | 技能基底及不同攻擊模式；逐一核對 current implementation |
| `yg`, `MJ` | Main loadout 與 stat pipeline（確認目前所在模組和 alias） |
| `Lo`, `Ae`, `Xo` | 物品/技能定義與查詢介面（以 current imports 為準） |

原生 bundle 透過 `engine/bridge.js` 接入 Mochi；`engine/bindings.js` 將 lazy native getter 映射為語意名稱，`engine/legacy-injection.js` 維持既有反向注入介面。`overrides.js` 與 `content.js` 僅保留相容性 export，新內容放在對應職業目錄；共用 compiler 在 `registry/`。不得新建第二份 registry。

以下為忍者 installer 中實際接點的縮短示意（不是可直接貼上的完整 patch）：

```js
// Soul Linker: import once, use the existing registry initialization point.
import { registerMochiNinjaSkills } from "../mochi-skills/ninja/runtime.js";

// ... after all required native dependencies are initialized ...
registerMochiNinjaSkills({
  skills: rt,
  translations: DE,
  targeting: PT,
  referenceCooldowns: AT,
  tags: ET,
  deities: aT,
  upgrades: CT,
  castMetadata: Kf,
  register: Ye,
  registerPassive: Ct,
  hooks: ha,
  language: () => sa.lang,
  constructors: { Container: fe, Sprite: Pt },
  // Also pass the actual deity and engine objects; see the full call site.
});
```

實際的 `registerMochiNinjaSkills` 需要完整 `engine` 與 `deity` 依賴，上述省略部分不可省略於正式程式。它會拒絕重複註冊；port 時應替換舊忍者註冊入口，而不是先註冊原生技能後再任意覆蓋 `rt`。同理，天賦只應註冊一次，並確認與原版 advanced registration 的先後順序。

**禁止：**在 custom module 內再次 import `soul_linker-*.js?v=...`、複製 `legacy-soul.js` 或額外建立 Pixi runtime。先前曾因此出現 `Extension type environment already has a handler`。

## 5. 技能、傷害、卡片與神器

### 5.1 選擇最接近的 native class

| 功能 | 優先研究的原生實作 |
| --- | --- |
| 投射物、槍械、飛鏢 | `Gt` / `FP` projectile spawn & collision |
| 單體近戰、指定目標攻擊 | `Kt` / `kt`（兩者不可混用） |
| 扇形、多波攻擊 | `d8`（Arrow Shower / Mochi Spread Attack） |
| 地面區域、延遲落點 | `Cn`、`clusterSpot`、`leadPoint`、`game.schedule` |
| 自身範圍、Buff、自訂 callback | `Ao`、`ba` |
| 生命體、持續區域 | 既有 summon / zone lifecycle；`i5`、`Wr` 是歷史搜尋線索 |

`Mn` 的 update/release/fire 流程包含 targeting claim、cast、double cast、cooldown。技能找不到有效目標時不應啟動 cooldown；保留原生動畫及 callback 的語意。

### 5.2 數值不能只看 `cfg.dmg` / `cfg.cd`

- `Ye` 的 `AT[id]` 是 reference cooldown；歷史實作會設定 `cdBase`，並依 reference CD 與 factory CD 差距加上 `dmgScale`。因此只調 `cfg.cd` 可能不改實際 CD，或意外改變傷害。必須核對兩者、詠唱、haste soft cap。
- `Mn.mod(game)` 包含 skill mods、cards、power、特殊倍率等；`Do`/`Wo` 可沿用 native damage/hit config。不要再手動乘一次 `skill.power()` 或 global damage。
- `game.damageEnemy` 是傷害、暴擊、Boss、status、hit/kill hooks 的共用入口；附上正確 `src`。不要直接扣 `enemy.hp` 來繞過 pipeline。DoT 亦要沿用 T4 半血傷害預算及正常結算。
- `atk_` 普攻通常有不同的 power exponent；不能以一般主動技能的倍率衡量。普攻神器也有獨立的 `T7`/`dM` 分支。
- `count`（每組投射物/波數/召喚數）與 `targets`（不同目標）不等價；`pierce` 的正整數不必然代表固定穿透次數，先確認 `a8`/sentinel 與 roll 邏輯。
- Projectile `aimX/Y/Dist` 不代表固定落點爆炸。碰撞、穿透、expiry、splash 和 native ground AoE 是不同路徑。
- Boss、菁英、普通魔物與 Easy mode 必須分開驗證；任何重疊爆炸、多生命體及 DoT 都可能成為倍率漏洞。

卡片實作應同時核對 `aspects()`、候選卡片、`CT` metadata、`countCardCap`/`targetCardCap`、累積上限、UI 描述與實際使用效果。不要只新增 card label。

實際可讀 module 範例：`mochi-skills/mage-balance.js` 的 `overrideMageTargetCard(skill, card, rarity, room)` 只處理指定法師技能、對應 aspect 與有效 `room`，使用 `Math.min(requested, Math.floor(room))` 保留原生累積上限，其他技能回傳 `null` 讓 caller 使用原生邏輯。新 override 應採類似的窄範圍及明確 fallback。

### 5.3 神器與事件 hook

神器的描述、數值 `mod` 和實際行為可能位於不同地方。不要把 `aT` 裡的文字改掉就當作新神器已實裝。追蹤 `deityLevel(skill.id)`、`ha.hit`、`ha.cast`、`ha.kill`、`ha.tick` 和原生 runtime 分支；確定 hooks 不會被重複安裝。

以下是建議寫法的概念示例，參數及 registry 安裝點仍需核對：

```js
// custom module: no import of the engine bundle
export function installFeatureHitHook({ hooks, skillId, onHit }) {
  hooks.hit.push((game, enemy, damage, hit) => {
    if (hit?.src !== skillId || !(damage > 0)) return;
    const rank = game.runItems.deityLevel(skillId);
    if (!rank) return;
    onHit(game, enemy, rank, hit);
  });
}
```

若 `onHit` 再造成傷害，必須依 native hit contract 加入可辨識的 recursion guard 或使用合適的非遞迴事件入口；上例本身沒有遞迴防護，不可直接拿來做 secondary damage。每場戰鬥的暫態資料優先使用 per-game/per-enemy state 或 `WeakMap`，避免跨角色、跨場次污染。不要每次建構技能都 push global hook。

## 6. 天賦、職業、裝備與存檔相容性

### 6.1 天賦樹

`cr(job, branches)` 與 `P(row, col, key, spec, req, req2)` 是現有主要註冊方式。完整 ID 通常為 `${job}.${branchIndex}.${key}`。調整效果可保留 ID，但搬動 branch 或改 key 會改變存檔識別。前置條件、層數門檻、點數、終極互斥、UI 與 loadout compiler 必須一致。

```js
// 示意：在既有 branch 的節點陣列中新增或修改單一節點。
// 實際 helper 簽名請先確認，不要重註冊整個 job。
P(row, col, "existing_key", {
  name: "Example talent",
  icon: "existing_icon",
  maxRank: 3,
  desc: rank => `Example ${rank}`,
  stat: stats => { /* use the native stat contract */ },
});
```

這只是節點結構示意；正式 per-rank `stat`/`mod` 使用現行 native helper（例如 `la`, `Na`, `Ht`, `Zt`, `ut`, `se`, `st`, `yt`），不可把無作用的 placeholder 當作完成效果。`learnSkill`（開場學會或解鎖）與 skill pool 不等價，追蹤 compiler 實際語意。

- `rules/talents/` 管理客製終極互斥與規則，透過 `engine/legacy-injection.js` 保持 native 呼叫契約。修改終極 ID 時要同步更新。
- 1.8.0 透過 `standalone-advanced-skills.js` 動態追加進階技能/天賦；`standalone-advanced-progression.js` 管理進階成長。不要在 custom registration 時覆蓋已追加的節點，也不能任意套用普通 tier gate 到進階節點。
- 進階職業使用既有二轉 ID 加 `advancedJob`、第二專精等欄位，保留舊角色。修改 primary/secondary specialization 必須涵蓋 loadout、點數驗證、重置與兩套天賦 UI。
- 忍者 installer 新增 optional `reqRanks` / `reqRoute`；未設定的其他職業仍沿用原生前置點滿規則。若增加新前置類型，購買、退點、正規化、連線繪製及獨立 `talents` viewer 均要測。
- 不可假定 invalid talent 自動退款一定符合需求；用舊角色存檔副本測試實際可用點數。若真的需要 migration，提供明確 old→new mapping、版本、備份與重複執行安全性，並先取得批准。

### 6.2 裝備與物品

物品 `itemId`、instance `uid`、`owner`、`wtype`、`slot` 各有不同用途。`wtype` 可能是韓文原生識別字（例如 `권총`、`라이플`、`샷건`、`그레네이드건`），不是顯示名稱或技能 tag。

裝備修改不能只改 UI：追蹤 item registry、drop/shop/affix pools、job eligibility、slot compatibility、two-hand constraint、equip operation、save normalization、loadout、appearance、gear score、preset、auto-equip、party serialization。歷史搜尋點：`oK`, `jO`, `HO`, `V5`, `W5`, `uI`, `X5`, `Y5`, `Vo`, `Dc`, `zo`, `yg`, `ty`, `Gw`, `D8`, `w8`。確認 current aliases 與 signatures。

`X5` 在 1.8.0 支援 `preferredSlot`；不要用舊版 `X5` 覆蓋它。Mochi `auto-equip.js` 的 `planMochiGear(c, api)` 在 trial character 上透過 native equip/unequip 驗證配置，不自行移動別的角色的裝備或卡片。新的換裝入口應同樣重用 native validation。

新增物品必須檢查 ID 衝突、素材 manifest、實際獲取來源、掉落權重、品質、詞綴與升級限制；有 definition 不代表已可掉落，沒有 monster drop 也不代表不可取得。現有物品改 tag 時，原 `itemId`/instance UID/卡片/寶石應保留。

## 7. 現有 Mochi 客製功能（regression inventory）

下列功能屬於既有 fork 的維護範圍。部分歷史細節需從當前 checkout 重驗，不應以本表重新安裝舊版。任何職業 agent 不得把本清單中的其他功能覆蓋掉。

| 功能 | 位置 / 接點 | 保護的行為 |
| --- | --- | --- |
| 私人帳號、中文登入與公告 | `private-account.js`, `private-i18n.js`, `index.html` | ID 登入、帳號隔離、revision/lease、正確顯示名稱 |
| 私人存檔 | `server/save-server.mjs` | JSON 原子寫入、revision conflict、備份、保留 pending progress |
| 郵差、GM 郵件 | `mochi-mail.js`, `server/save-server.mjs`, `server/gm-*.py` | 附件、gear、receipt、防重領、ownership |
| Mochi Gacha | Main/Soul/城鎮接點、item `900001` | 前期加速，原有 T2 池，不自動加入 T4/Relic/寶石孔；維持品質權重 |
| 神奇精煉師 | `mochi-services/special-refine.js` | 非安全精煉 5 倍費用、失敗降一級不銷毀；詞綴移植品質/來源/目標驗證 |
| 一鍵最高 GS | `mochi-skills/auto-equip.js` | 遵守 native slot/ownership/雙持規則，不任意移轉卡片 |
| 一轉重製與中文化 | `mochi-skills/<job>/`, `registry/`, `translations.js` | 已核准的技能、天賦、神器與終極互斥 |
| 法師卡片 | `mage-balance.js` + Soul hook | Soul Strike 與 Bolt 目標卡常見至史詩 +1/+1/+2/+4，保留 cap；Bolt 傷害卡 |
| 盜賊毒素 | `mochi-skills/thief/` / Main poison tick | 混合毒素、毒素暴擊、30 點施毒精通開場 Envenom |
| 鍊金生命體 | Main/Soul summon、FX、Boss hook | 不重疊、6+12 站位、單次最多 6 / 場上 18、FIFO、Boss ×0.4（Easy 例外） |
| 神槍手 V27 | Main/Soul `MOCHI_GUNSLINGER_*`、auto-equip | 主副手槍械、傷害歸屬、開場技能、投射物/地面 AoE、神器 |
| 忍者 port（安裝狀態待核實） | `mochi-skills/ninja/` + Main/Soul/talents hooks | 上傳版技能池、數值、三棵天賦樹、念/禪、元素印記、神器、STR |
| 私人房號組隊 | `standalone-party-*`, `server/party-server.mjs` | same-origin HTTP、Basic Auth、私人 endpoint、同步與結算 |
| 1.8.0 功能限制 | `save-transfer.js`, `standalone-world-boss.js`, party client/UI/server | PVP、世界王、本機存檔移轉/還原、公共南門連線停用 |

### 7.1 精煉與郵件的額外不變量

已檢閱的 1.5.2 Mochi source 中，`TRANSFER_ORES=10`、`INSURANCE_MULT=5`、`TRANSFER_REFINE_RESET=4`；安全精煉走原價（1 個 ore、0 money），移植只允許相同品質的橘/紅裝，目標至少 +7，來源不可已裝備，移植後來源銷毀、目標重設 +4。核對 current file 後才引用數值。`transferCheck` 也驗證技能詞綴適用池與普攻詞綴 cap，不能單純複製 affix array。所有變動經單次 native stash write。郵件領裝備的 server-side validation、receipt 及 client grant 必須一起保留；UI 驗證不能替代 server 驗證。

### 7.2 神槍手重製的界線

主手為手槍/來福槍，副手為霰彈槍/榴彈槍（沿用 `shield` slot，不代表有盾牌）；只保留一個 `atk_gun`。副手 base/refine ATK 不算進主手攻擊，其他加成需循現行程式核對。依副手取得 Spread Attack 或 Ground Drift。Tracking 具武器限制；地面榴彈使用固定落點，不應退回碰撞爆炸。保留所有 V27 marker 及行為，不重跑 V24 等已淘汰 installer。若改 equip/stat/FX/damage 等共用系統，必須回歸此職業。

### 7.3 忍者移植案例

來源為外部 `ro-survivors-ninja-rework.zip`，其 runtime bundles 經另一套 Class Refactor，不能直接用來取代 Mochi 的 Main/Soul/talents。已製作 semantic port：`runtime.js` 將原始 definitions 接入 native registry，`fx.js` 接收 native Pixi constructors；主程式只接入 stats、movement、FX cleanup 等必要路徑。installer 包含 7 個素材檔案與 manifest icon mapping，並修改原生 talent viewer 的必要 anchors。

`runtime.js` 的實際 exports 包括 `registerMochiNinjaSkills`、`registerMochiNinjaTalents`、`ninjaSkillPool`、`applyMochiNinjaStats`、`mochiNinjaMovementMultiplier`、`ninjaMarkVisualTint`、`ninjaReworkMetadata`。不要重新引入外部 fork 的 global stat registry / movement registry；只沿用這些已限定範圍的接點。念的 STR/INT modifier 應於屬性衍生攻擊力計算前生效；冰霜緩速與 native movement/Boss rules 共存。

以交付包的忍者數值、天賦及 skill pool 為準；舊忍者專屬額外倍率不能重複疊加。現行交付 pool 為 `shuriken`, `kunai`, `huuma`, `flaming_petals`, `freezing_spear`, `wind_blade`, `ninja_soul`。不要擅自補回移出的雷擊碎或分身術到可選池。底層定義是否仍存在與可選池是兩件事。此 port 的 runtime/舊存檔/FX 驗證須以實際安裝結果確認。

## 8. FX、素材與 UI

- 只使用已載入的 Pixi `Container`、`Sprite`、`Graphics` 等依賴。constructor 必須由 native runtime 注入，避免不同 URL 的第二份 module。
- 沿用 `game.addFx` 與原生時間、世界座標/投影、entityLayer 深度排序；`game.schedule` 的時間單位通常為秒，FX 更新通常為毫秒，確認 actual signature。不要用 browser `setTimeout` 代替遊戲時間，避免 pause/resume/倍速錯誤。
- 視覺大小不是 hit radius。特效位置、方向、地面落點和實際 damage geometry 必須一致；不要為了視覺效果改碰撞邏輯。
- FX 需要正確清除：死亡、過期、離場、重新開局、非同步素材載入失敗。忍者 STR adapter 有自訂 `destroy()`/disposed 狀態；不要直接繞過它去 destroy view。既有一般 FX、生命體維持各自原生 lifecycle。重複 destroy 與晚到的 async callback 都要測。
- 素材在 `assets/manifest.json` 以原生 schema 登記；新增 ID 不覆蓋不相關 mapping，JSON merge 以 key 為單位而非整份取 ours/theirs。STR atlas/manifest 必須成對保留並驗證路徑、時序、frame bounds。
- 本地化優先 `DE` / `translations.js` 或該 class module 的 authored text；至少保留 en、zh-TW，其他 locale 使用合法 fallback。不用翻譯名稱當作 registry key。UI tooltip、卡片、神器及實際行為應一致。
- 沿用 native UI class、window layout、輸入/關閉操作；新增 NPC 檢查城鎮座標是否與既有服務重疊。新增 menu/按鈕需檢查所有入口及生命週期，不能只把畫面藏起來就當作功能停用。

## 9. 私人伺服器與資料安全

本節屬於維護者控制範圍。一般職業或平衡修改不得改動。

### 9.1 帳號與 storage

私人站點由 Nginx Basic Auth 保護，玩家再輸入 ID。這是熟人伺服器的信任模式，不等於每個帳號有獨立的強認證，也不適合直接作為公共經濟系統。原生 `en() = !!se && !Mt()` 並非單純登入 flag；會切換商店、精煉、郵件、寶石等遠端 API。**禁止全域 force online mode。**

`private-account.js` 使用原版 `save-slots.js` 的 account namespace、`save-transfer.js` 的序列化／驗證／還原，以及 Mochi HTTP backend 的 tab lease、revision 與 dirty marker。原生進度 storage wrapper 透過 `writeSaveSlot` 通知 private adapter，不再 Proxy window.localStorage。進度 key 使用明確 allowlist，包括：

```text
ro-survivors.characters.v1
ro-survivors.account.v1
ro-survivors.pets.v1
ro-survivors.achievements.v1
ro-survivors.cosmetics.v1
ro-survivors.presets.v1
ro-survivors.run.v1.<id>
ro-survivors.stages-seen.v1.<id>
```

上例來自 1.8.0 整合 payload，非全部 browser key。session ID、pending journal、lease 不應誤列為玩家進度。新增任何持久化資料（localStorage、IndexedDB、cache、server state）前先確認 account scope、snapshot、restore、revision 與跨 tab 行為。玩家匯入及歷史還原維持停用，避免繞過私人經濟與郵件 receipt 驗證。舊版 pending journal 僅用於單次遷移，成功驗證後移除；未同步進度保存在原版帳號 namespace。

存檔格式為 `ro-survivors-save` v1；現行私人 API 使用 `PUT /api/private/save/{id}` 與 `{revision, save}`。HTTP 409 不能靜默蓋掉 pending progress。郵件 claim 需保留 receipt/idempotence 與現行保存流程；不要為新功能直接寫玩家 JSON 或改 revision 來避開 validation。

### 9.2 VM 部署拓撲（已回報的設定）

| 服務 | 角色 |
| --- | --- |
| `nginx.service` | 靜態 `FRONT`，反向代理 `/party/`、`/api/private/` |
| `ro-party-server.service` | `server/party-server.mjs`，loopback 8787 |
| `ro-save-server.service` | `server/save-server.mjs`，loopback 8788 |

私人資料在 repository 外的 `/opt/ro-survivors-data/`（`saves/`、`backups/`、`mailboxes/`）。備份與資料權限應在 VM 另外管理。不將正式資料拷到測試 worktree，也不在 git commit 中加入玩家資料。Frontend-only patch 通常不需重啟服務；server code、Nginx 或資料格式更動需要獨立的維護及 rollback 計畫。

### 9.3 1.8.0 停用功能政策

PVP、世界王、本機存檔移轉/還原及公共南門連線暫停開放，保留原版程式碼，避免未來 merge 困難。不要擅自重新啟用。PVP/世界王須同時考慮 UI、HTTP、WebSocket、capabilities、背景 scheduler、持久化及原版 public endpoint；不能只隱藏 NPC。一般組隊仍需運作。

私人 Party Client 必須保持 same-origin HTTP 與 credentials，不能回退到原版 `credentials:"omit"` 或連到公共服務。Protocol 變更需同步 server/client，測試版本相容性與獎勵結算。

## 10. 開發與交付流程

1. 從當前 `private-server` 建 feature branch/worktree，記錄完整 base hash、scope、涉及的檔案及其他 agent 正在修改的共享接點。
2. 讀完整原生程式、現行 Mochi override、相關測試；先提出機制與 tradeoff。需求尚在討論時不要先寫 patch。
3. 優先在 readable custom module 實作；只有缺少接點時才加 bundle hook。記錄 hook 的 logical purpose、native skill ID、所在 module、預期 anchor、dependencies 及執行順序。
4. 在隔離 worktree 修改、測試、review diff。使用小範圍 commit；同一 commit 應含 feature 與其測試，不夾帶格式化、無關重構、版本合併。
5. 交付可 review 的 Git diff/commit 或 standalone installer，說明前置 HEAD、測試結果、風險、資料相容性、rollback 方式。不要只交 opaque bundle ZIP；若必須提供完整 bundle overlay，另附可追溯的 semantic diff 與 source/hash。
6. 維護者整合、驗證後才部署正式版本；其他 agent 不直接修改正式 VM。

```bash
# Example: run from repository root; choose a unique branch/worktree name.
git worktree add -b mochi/feature-example ../mochi-feature-example HEAD
cd ../mochi-feature-example
# edit only the agreed feature files
# inspect staged diff and run checks before commit
git diff --check
git diff --stat
```

### 10.1 若需要 installer

Python standalone installer 是現有 VM 交付慣例。預設 dry-run；`--apply` 明確表示寫入。不要提供一條命令就下載並執行未驗證的遠端程式。

- 驗證 repo、branch、HEAD、clean tree（含 untracked）、expected source SHA256、唯一 anchors、無 symlink/ignored-file 覆蓋。
- 所有目標先 patch in memory 或獨立 worktree，完成整套驗證後才更新正式 branch。使用共享 lock（既有 Git 型 installers 使用 `~/.mochi-deploy.lock`）並於最後重新 preflight。新工具應遵守同一把鎖，避免和其他 installer 同時寫入。
- 使用 exact replacement、AST-aware extraction，不以寬鬆 regex 吞掉其他 class/registry。例：

```python
def replace_once(source: str, old: str, new: str) -> str:
    if source.count(old) != 1:
        raise RuntimeError(f"Anchor mismatch: {old[:100]!r}")
    return source.replace(old, new, 1)
```

- Git 型交付優先建立候選 commit、記錄 backup ref，最後 `merge --ff-only --no-overwrite-ignore`；不可 force overwrite 歷史。若非 Git 型直接修改，需保留權限、bytes/hash、atomic replacement、partial-write rollback 與檔案一致性檢查。
- 已安裝的 marker 不能單獨當作成功判斷；檢查所有相關檔案/hash。遇到 partial state 或未知新版立即停止。
- Rollback 需 HEAD/ancestry 或每個檔案 post-install hash guard，不回復到比其他 agent 新修改更舊的狀態。不可默默覆蓋玩家資料；新版存檔不必然可無損降版。
- Dry-run 的 coverage 與 `--apply` 的完整候選驗證要明確區分；錯誤時保留 diagnostics，不宣稱已成功部署。

## 11. Upstream merge / external feature port

**我們的目標不是零 conflict，而是每個 conflict 都能由清楚的客製接點及測試重新建立。**

### Upstream release merge

1. 取得 current local HEAD、latest upstream HEAD、所有 merge bases、working-tree/ignored-file 狀態；未 commit 修改不能無視。
2. 使用 `git merge-tree`（確認 Git 版本支援）做初步模擬；不在正式 branch `git pull` 來碰運氣。
3. 以 upstream 新版為底進行 feature-level three-way merge，重新套用 Mochi semantic changes。針對超長 minified line，使用 AST/token-aware compare；不要盲目執行舊 installers，也不要全檔案選 ours 或 theirs。
4. 檢查自動 merge 的檔案是否仍有 semantic conflict，尤其 imports/exports、registry order、shared damage、equip/loadout、storage key、NPC、manifest、party protocol。
5. 在獨立 integration worktree 產生候選 commit，保留兩方歷史；完成 static/tests/runtime 後才 fast-forward 正式 branch。

```bash
# Read-only comparison, once the intended upstream ref is fetched and verified.
LOCAL=$(git rev-parse HEAD)
UPSTREAM=$(git rev-parse refs/remotes/upstream/main) # adjust to actual local ref
 git merge-base --all "$LOCAL" "$UPSTREAM"
 git merge-tree --write-tree "$LOCAL" "$UPSTREAM"
```

`merge-tree --write-tree` 可新增 Git objects，但不會切換 working tree/branch。若有多個共同祖先或 Git 版本不支援，不應任意挑一個 hash 當唯一真相。

### External agent / fork 的功能交付

要求提供 baseline hash、修改後 source/module、可重建 diff、素材清單、依賴、數值規格與測試。若它基於不同 refactor（忍者為實例），做 semantic port：只提取已批准的功能及必要 runtime 接點，不引入整套他方架構。外部完整 bundle ZIP 是來源證據，不是覆蓋正式檔案的授權。

## 12. Mandatory self-tests / Definition of Done

### Gate A — Source / static（所有 patch）

- [ ] 當前 HEAD、scope、source hash、exact anchors 及檔案清單已確認。
- [ ] `git diff --check`；沒有無關 bundle reformat、刪除既有 Mochi marker、秘密資料、其他 class 改動。
- [ ] 所有修改的 JS/MJS 完整檔案語法檢查；Python installer `py_compile`；修改的 JSON 可 parse 且 schema 合法。
- [ ] 完整相關 ESM graph 的 link 驗證（不是只 parse 單一檔案）。處理 `?v=`、fragment、URL identity 與實體檔案路徑；確認不存在重複 Main/Soul/Pixi module identity。對 dynamic imports 與 browser-only path 做額外 smoke test。
- [ ] 素材及 manifest reference 均存在；舊 ID、save key 和 exports 仍相容。
- [ ] Dry-run、錯誤 anchor、版本不符、rollback guard、重複執行/partial install 等失敗路徑均驗證。

```bash
FRONT=ro-survivors-frontend-2026-12-02
# For browser ESM files, force module parsing even without package.json type:module.
node --input-type=module --check < "$FRONT/build/main-B5fPZH1M.js"
node --input-type=module --check < "$FRONT/build/soul_linker-JI7_ZzFw.js"
# Repeat for every modified .js/.mjs file; also validate relevant unchanged import targets.
# For Python, run against the actual installer path (if present):
# python3 -m py_compile tools/mochi/<installer>.py
```

既有 1.8.0 resume/merge 與忍者 installer 內含 URL-aware `vm.SourceTextModule` linker，執行方式為 `node --experimental-vm-modules ...`。它驗證靜態 import/export，不 evaluate 遊戲或替代 browser test。不要使用把 `?v=6` 當作檔名的舊 validator；亦不可用統一移除 query 的方式掩蓋重複 module identity。

### Gate B — Automated behavior / upstream regression

至少加入該功能可重複的測試，使用 native helper 或受控 mock；驗證成功及拒絕路徑。若修改共用 runtime、裝備、天賦、FX、party、存檔或 upstream merge，至少跑以下六組已使用的 upstream tests（從 repo root）：

```bash
node --test \
  tests/standalone-advanced-skills.test.mjs \
  tests/standalone-advanced-outfits.test.mjs \
  tests/standalone-boss-fury.test.mjs \
  tests/standalone-geffen-dungeon.test.mjs \
  tests/standalone-presets.test.mjs \
  tests/standalone-party-protocol.test.mjs
```

若該 checkout 提供其他與修改相關的測試或 CI scripts，也要執行。新測試建議使用 Node `node:test`，純函式單元測試可直接 import 自訂可讀 module（視 package type 設定必要 ESM flag）；不要為了讓測試跑而改全 repo module type。

歷史參考：Mochi 1.8.0 merge `5cef5d5` 曾在 VM 通過 137 個 syntax checks、93 個 static ESM modules、36/36 個上述 upstream subtests。這不是任何新 patch 的測試結果。忍者 installer 包含局部測試及六組 upstream tests，但其 VM 執行結果尚待確認。新 commit 必須重新驗證。

### Gate C — Gameplay runtime（依修改範圍）

| 範圍 | 最低驗證內容 |
| --- | --- |
| 所有 frontend patch | 冷啟動/重新整理、無 console exception、角色選擇、進入城鎮、開始戰鬥、結算、重登；確認提供的是同一版本資源 |
| 技能 | 無目標、正常施放、CD/詠唱、命中、暴擊、無效目標、各 rank、cards/deity、疊加 cap、Boss/普通怪、簡單模式、double cast、run resume |
| 天賦 | 解鎖、買點、退款、前置 rank、互斥、UI 線、舊存檔 migration、進階節點、第二專精（相關時） |
| 裝備 | 合法/非法欄位、雙持、ownership、手動與自動換裝、preset、卡片移轉、affix/GS、存檔、角色外觀 |
| FX/召喚 | 位置與命中範圍、深度排序、生命週期、失敗清除、多場戰鬥、倍速/暫停、非同步素材、效能 |
| 經濟/郵件/精煉 | 成功、材料不足、拒絕條件、重複請求、來源裝備刪除、receipt、持久化；以測試帳號/資料副本執行 |
| 存檔 | 帳號 A/B 隔離、同帳號多 tab、revision conflict、pending recovery、舊存檔、裝備與天賦不遺失 |
| 組隊 | 本機 same-origin、兩人建房/入房、同步戰鬥、倍速、Boss、斷線、結算與各自存檔；公共 endpoint 不應被呼叫 |
| 停用政策 | PVP HTTP/WS 拒絕、世界王不啟動/通知、還原入口不可用、一般組隊/單人內容仍正常 |
| 全版本 merge | 上述所有核心系統，加上新增地圖/職業升格、T4 半血傷害預算與素材完整性 |

職業重製還要用代表性 build 比較相同等級、裝備及天賦投入的結果；若此次只要求等效移植，不因測得強弱而自行調數值。建議針對每個新 mechanic 建最小 reproduction case。未測的項目標記 NOT RUN，不能用 unit test 結果推論所有 runtime 已通過。

### Gate D — Review / handoff

每份 PR、installer 或 agent handoff 必須附以下內容：

```text
Feature / scope:
Base HEAD / candidate HEAD:
Approved spec / source of truth:
Changed paths / native hooks / new assets:
Persistent IDs, schema changes, migration (or none):
Preserved Mochi features / upstream behavior:
Tests run (commands and actual results):
Browser observations / reproduction steps:
Not run / known limitations / decisions not explicitly approved:
Rollback procedure and guards:
Upstream merge notes / potential conflicts:
```

通過必要 gates、沒有未解決的 blocker、且取得維護者批准才可正式部署。對未完成的驗證交付候選版本即可，不將候選版本描述為 production-ready。部署後不盲目清除所有瀏覽器資料：若遇 ESM export missing，先核對 Git HEAD、實際 served bytes、HTTP cache 與 Service Worker，再做必要的 resource refresh；不能清除玩家 localStorage 來修 JS 問題。

---

## 13. 文件維護

本 README 是初始工程基準。新增功能時更新相關 code map、接點、regression inventory、測試及 migration 說明；不要把每次討論紀錄或所有數值 dump 塞進這裡。大型職業設計可另放 `docs/mochi/`，並在此加入索引。任何超出本契約的架構變更必須先獲維護者批准。

本文以已提供的 class handoff、architecture audit、1.8.0 merge audit/installer、忍者交付包與 installer payload 為依據；沒有直接查詢目前 VM。歷史數值及 minified aliases 應視為導航線索，現行 checkout 與測試才是最終依據。
