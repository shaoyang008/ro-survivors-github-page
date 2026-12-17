# 冷卻系統稽核報告(唯讀)

範圍:`ro-survivors-frontend-2026-12-02` 的原生引擎(`build/soul_linker-JI7_ZzFw.js`、`build/main-B5fPZH1M.js`,皆為壓縮檔,以下函式名為壓縮後名稱,位置為大約字元偏移)與 Mochi 技能層(`mochi-skills/`)。

標記說明:**[已驗證]** = 直接讀到原始碼;**[假設]** = 推論或未完整追蹤。

> **更新(已實施)**:Ninja 技能已簡化為單一欄位 `cooldown`(即實際冷卻)。`ninja/runtime.js` 現在寫入 `referenceCooldowns[id] = stats.cooldown`,所以原生 `ref == cd`、`dmgScale = 1`、`cdBase = cooldown`。8 個技能檔已移除 `referenceCooldown`;shuriken 4、kunai 5、huuma 8、lightning_strike 12、ninja_soul 25;原本被補償 ×1.5 的傷害已直接寫入數值(shuriken 19.5、kunai 16.5、huuma 39、lightning 39)。盜賊技能也已遷移(`registry/skill-api.js` 與 `thief/native-metadata.js` 改為輸出 `stats.cooldown`,驗證不再要求 `referenceCooldown`):envenom 2.5(傷害 92→138)、sand_attack 7(22→33)、throw_stone 6(傷害 ×1.5)、hiding 20,double_attack 僅移除冗餘欄位。以下各節描述的是**遷移前**的行為。

> **更正**:先前我回答「`cooldown` 是真實冷卻、`referenceCooldown` 只是中繼資料」是**錯的**。實際上真實基礎冷卻是 `referenceCooldown`,`cooldown` 只用於計算傷害補償。你實測 Shuriken 4 秒、Kunai 5 秒與此一致。

---

## 1. 基礎冷卻

### 1.1 各名詞關係 [已驗證]

| 名稱 | 位置 | 意義 |
|---|---|---|
| `stats.cooldown` → `cfg.cd(level)` → `cooldown()` | Mochi 技能檔 `behavior` 內 `cd: engine.constant(stats.cooldown)`;原生 `cooldown()` 回傳 `cfg.cd(level)` | 「作者設定冷卻」。**不是**實際施放間隔,僅作為傷害補償的分母 |
| `stats.referenceCooldown` | `ninja/runtime.js` 第 49 行 `r.referenceCooldowns[id]=stats.referenceCooldown` → 原生表 `AT`(bindings 中 `referenceCooldowns:"AT"`) | 實際基礎冷卻 |
| `cdBase` | `Mn` 類別欄位,預設 `null` | 註冊時被設為 `AT[id]` |
| `finalCooldown(e)` | `Mn`(約 2547726) | 套用急速後的實際間隔 |
| `dmgScale` | `Mn` 欄位,預設 1 | 傷害補償倍率 |

註冊函式 `Ye`(約 2723300)的 `create` 內(已還原為可讀形式):

```js
const l = AT[t];                 // referenceCooldown;缺少則丟 "Skill sin enfriamiento"
const d = i.cooldown();          // 作者設定的 cfg.cd(level)
if (type !== "buff" && type !== "control" && type !== "orbit" && d > 0 && l > d)
  i.dmgScale = Math.min(Uf, Math.sqrt(l / d));   // Uf = 1.5
// ...(SECOND_JOB / FIRST_JOB 傷害調整,Ninja 皆不適用)
i.cdBase = l;
```

`finalCooldown`:

```js
const interval = (this.cdBase ?? this.cooldown()) * sf(haste總和) * (e.endless?.cdMult ?? 1);
return this.id === e.basicAttack ? interval / (1 + (e.stats.ext.basicAttackSpeed ?? 0)) : interval;
```

### 1.2 為何有兩個值 [已驗證 + 推論]

- 原版遊戲的真實冷卻長(例如 Shuriken 4 秒)。Mochi 想讓技能「看起來」更頻繁、傷害較分散,所以給一個較短的 `cooldown`。
- 引擎反向處理:冷卻**實際**仍為 `referenceCooldown`,但依 `sqrt(ref/cd)` 把單發傷害放大,上限 1.5。也就是「把短冷卻的設計意圖換算成更高單發傷害」。
- 動機屬 **[假設]**(程式碼只證明機制,未註明設計原因)。

### 1.3 例外 [已驗證]

- **buff / control / orbit** 類型:不計算 `dmgScale`,但 `cdBase` 仍被設為 `referenceCooldown`(Ninja Soul:cd 20、ref 25,實際 25)。
- `ref <= cd` 時 `dmgScale` 維持 1(Flaming Petals、Freezing Spear、Wind Blade)。
- 補償上限 1.5(Uf);Shuriken 的 √5=2.24、Kunai 2.04、Huuma 1.63、Lightning 1.73 皆被截到 1.5。
- 普通攻擊(`atk_*`,類別 `Eo`)沒有 `AT` 項目、沒有 `dmgScale`,`cdBase=null`,改用 `cooldown()`。
- `SECOND_JOB_SKILL_IDS`(下限 1.3)只對經 `Ae()` 註冊者生效;Ninja 直接用 `Ye`,不受影響。`SECOND_JOB_DAMAGE_TUNING`/`FIRST_JOB_DAMAGE_TUNING` 僅適用非自訂技能,表中無 Ninja ID。
- 盜賊(thief)技能採同樣 `referenceCooldown + cooldown` 模式,例如 `thief/skills/throw_stone.js`:cooldown 2.5、referenceCooldown 6(補償 √2.4=1.55→1.5)。
- 光環 `Ao/Cn`、投射物 `Gt`、定點打擊 `kt` 皆以 `cfg.cd(level)` 作為 `cooldown()`;軌道/波 `M1` 的 `cooldown()` 為 `cfg.wave?.every`,有 `waveWait = finalCooldown*wave.every/(cdBase??cooldown())`。

---

## 2. 冷卻計算

### 2.1 完整公式 [已驗證]

```
有效冷卻 = referenceCooldown
         × 1 / (1 + max(0, H))
         × endless.cdMult            (目前恆為 1)
         ÷ (1 + basicAttackSpeed)    (僅普攻)

H = stats.haste                      全域急速
  + mod.cd                           技能專屬(見下)
  + buffValue("haste") / 100
  + buffValue("adrenaline") / 100    (僅 kr.skills 內的盜賊技能)

mod.cd = 天賦/神明/元素 skillMod.cd + rush×rushStep + softcap(卡片 cd)
```

`sf(t) = 1 / (1 + Math.max(0, t))`。**所有急速項先相加、再進同一個 `sf`**,因此急速間彼此為「加法」,對基礎冷卻則是「乘以 1/(1+H)」。

### 2.2 各來源 [已驗證,標註者除外]

| 來源 | 方式 | 備註 |
|---|---|---|
| AGI | `haste += aU*agi`,`aU=(1/.6-1)/99≈0.00673` | 每點 AGI ≈ 0.67 急速。`MJ` 經 `recomputeStats` 最後的 finalizer 呼叫 **[假設:未驗證 Z0→MJ 連結]** |
| 全域天賦 | `t.haste += n`(如 Ninja 專注 +0.02/rank) | 加法 |
| 裝備 | `k1.cd:{bonus:Ze, base:.01}` | 加法 |
| 藥水/祝福 | `curve:"haste"` → `li(v, pd.haste=[.8,1.7])` | 每項軟上限 |
| `_w` 批次遞減 | 使用 `pd.haste` | **[假設]** 未完整追蹤呼叫點 |
| 技能專屬天賦 | `Na(skill, …, {cd:a})`,載入時 `L[$] += rank×a` | 加法進 `skillMod.cd` |
| 神明 | `runItems.deityMod` 經 `zQ` 合併 | 加法 |
| 升級卡 | 每張一般卡 `xu.cd.base=.06`(依稀有度放大),經 `li(t,[0.5,1.2])` | 見 2.3 |
| 暫時 buff | `buffValue("haste")/100` | 加法 |
| Adrenaline | 僅 `kr.skills`(盜賊 `fan_of_knives/throw_stone/sand_attack`) | 加法 |
| Endless | `Xz.cdMult` | 恆為 1 **[假設:未發現其他寫入者]** |

### 2.3 上限與下限 [已驗證]

- 卡片冷卻軟上限 `Ap.cd=[.5,1.2]`:`li(t,[k,max])` 在 `t<=k` 為線性,超過則 `k + a/(1+a/(max-k))`,漸近 1.2。若 `S1().off` 則 `_u` 跳過軟上限。
- 藥水/狀態急速軟上限 `pd.haste=[.8,1.7]`。
- **沒有最小冷卻**,也沒有全域急速硬上限;僅 `sf` 內 `max(0,·)` 防止負值。

### 2.4 單位:0.1 是 10 急速,不是 10% 冷卻縮減 [已驗證]

- `haste` 為小數,`0.1` = 顯示「10 急速」(面板 `Re(s.haste*100,1)`)。
- 冷卻倍率 = `1/(1+0.1)` = 0.909,即**減少約 9.09%**。
- 100 急速 → ×0.5;300 → ×0.25(說明文字:「100 點讓冷卻減半」)。
- 因此天賦文字「+2%」實為 0.02 急速(約 −1.96%)。

---

## 3. 戰鬥生命週期

### 3.1 流程 [已驗證](`Mn.step/beginCast/tickCast/endCast/release/startCooldown`,約 2548400–2551800)

1. `timer` 僅在**非施放中**遞減。
2. `timer<=0`:若 `finalCastTime>0` → `beginCast`(取目標、施放動畫;**此時冷卻尚未開始**);否則直接 `release()`。
3. `release()` 呼叫 `fire()`(建立投射物/排程打擊)。成功後才執行 cast hooks、Sonic Blow adrenaline、雙重施放回音(0.2 秒後,buff/orbit 除外),然後 `startCooldown`。
4. `startCooldown`:`timer = cdTotal = finalCooldown(e) + cdExtra; casts++`。
5. `fire()` 失敗(無目標):`idle()` → `timer=.15`,**不消耗冷卻**。

結論:冷卻起點 = 施放完成且 `fire()` 成功之後;**早於**投射物飛行、`delay` 打擊、排程效果與傷害結算。

### 3.2 施放時間 [已驗證 + 部分假設]

- `finalCastTime`:`VP = castTime × max(0, 1 − dex/OP[kind]) × sf(castHaste)`,`OP={single:100, area:150}`;castHaste = `stats.castHaste + mod.cast + buff"castHaste"`。
- 施放時間與冷卻**串聯**:一個週期 = 施放時間 + 冷卻,每秒施放次數 = `1 / (finalCastTime + finalCooldown)`。急速不縮短施放時間,castHaste 不縮短冷卻。
- Ninja 魔法打擊的 `castKind` 來自 `castMetadata`(如 `["single","water"]`);實際基礎施放秒數 **[假設:`Tp/py/Kf` 只看了部分]**。

### 3.3 例外 [已驗證]

- **普攻**:無 `AT`/`dmgScale`;除以 `1+basicAttackSpeed`;`On(this)` 時執行 `tickRush`。
- **Buff(`ba`)**:`cooldown()=cd(level)`;`onLowHp` 觸發時直接 `startCooldown`。
- **反應型(`nk`)**:`onPlayerHit` 時 `startCooldown`,`update` 僅遞減 timer。
- **軌道/波(`M1`)**:`cdFromCast` 時於啟動時開始冷卻,且 `timer` 於 `activeLeft` 期間仍遞減。
- **被動**:無冷卻。
- **多段攻擊/排程效果**:冷卻在 `fire()` 後即開始,後續多段傷害不延長冷卻。`cdExtra`(例如延遲型效果)會一次性加到下次冷卻後歸零(約 2773972 的 Mochi 以外原生技能使用)。

---

## 4. Ninja 個案

計算:`有效冷卻 = ref / (1 + h)`,h = 0/25/50/100 急速(除數 1、1.25、1.5、2)。不含技能專屬天賦與施放時間。

| 技能 | 類別/類型 | cooldown | ref | 有效基礎冷卻 | dmgScale | 1 級傷害 | 有效係數(1 級) | 0 | 25 | 50 | 100 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| shuriken | Projectile | 0.8 | 4 | 4 | 1.5(√5 截斷) | 13 | 19.5 | 4.00 | 3.20 | 2.67 | 2.00 |
| kunai | Projectile | 1.2 | 5 | 5 | 1.5(√4.17 截斷) | 11 | 16.5 | 5.00 | 4.00 | 3.33 | 2.50 |
| huuma | Projectile | 3 | 8 | 8 | 1.5(√2.67 截斷) | 26 | 39 | 8.00 | 6.40 | 5.33 | 4.00 |
| flaming_petals | TargetedStrike | 2.4 | 2.4 | 2.4 | 1 | 72 | 72 | 2.40 | 1.92 | 1.60 | 1.20 |
| freezing_spear | TargetedStrike | 2.6 | 2.6 | 2.6 | 1 | 84 | 84 | 2.60 | 2.08 | 1.73 | 1.30 |
| wind_blade | TargetedStrike | 1.8 | 1.8 | 1.8 | 1 | 60 | 60 | 1.80 | 1.44 | 1.20 | 0.90 |
| lightning_strike | Aura | 4 | 12 | 12 | 1.5(√3 截斷) | 26 | 39 | 12.00 | 9.60 | 8.00 | 6.00 |
| ninja_soul | Buff | 20 | 25 | 25 | 無(buff) | — | — | 25.00 | 20.00 | 16.67 | 12.50 |

「有效係數」= 基礎傷害 × dmgScale,尚未乘功率、天賦、卡片等(`Mn.mod` 的傷害乘算鏈中另含 `dmgScale`)。最高等級 8(Soul 為 6)。

技能專屬修飾 [已驗證,皆為加法急速,最高 3 級]:

- shuriken `shuriken_cd` 每級 0.05(`ninja/talents/throwing.js`)
- huuma `huuma_cd` 每級 0.06(`throwing.js`)
- kunai `kunai_cd` 每級 0.05(`stealth.js`)
- wind_blade `windBladeHastePerRank` 0.06(`ninjutsu.js`)
- ninja_soul `soulHastePerRank` 0.05(`ninjutsu.js`)
- 全域:專注 `hastePerRank` 0.02;咒文精通 castHaste 每級 0.05(最高 4 級)
- flaming_petals、freezing_spear、lightning_strike:未發現專屬冷卻天賦。

例:shuriken 配 3 級天賦(+0.15)與 50 急速:4 / (1+0.5+0.15) = 2.42 秒。

例外與備註:
- 魔法四技能(flaming/wind/freezing/lightning)在 `ninjutsu.js` 的 `NINJA_MAGIC_SKILLS` 內,受施放時間影響。
- `lightning_strike` 在 `skills/index.js` 有定義,但**我只確認 `ninja/class.js` 的 `skillPool` 列出 7 個 ID;是否含 lightning_strike 請以該檔為準 [假設:先前觀察為不含]**。
- Soul 的 `statModifiers` 只影響 STR/INT,不影響冷卻 [已驗證];`soulBalance.cooldownReductionStep 0.05` 的接線未追蹤 [假設]。
- dagger_throwing、cicada 為被動,無冷卻。

---

## 5. 架構建議

### 5.1 能否只保留單一作者冷卻值?

**短期不能直接移除,可以重新表達。** 原生 `Ye` 強制要求 `AT[id]`(缺少即丟錯),並同時用 `cooldown()` 作為補償分母。單一欄位無法同時表達「真實冷卻」與「補償強度」,除非 Mochi 明確派生出其中之一。可行設計:

- 作者只寫 `baseCooldown`(= 現 referenceCooldown)與 `damageCompensation`(明確倍率或「等效冷卻」);
- 轉接層(`ninja/runtime.js`、`registry/skill-api.js`)再輸出 `referenceCooldowns[id]=baseCooldown`,並計算 `cd = baseCooldown / damageCompensation²`,使 `sqrt(ref/cd)` 還原原補償值;
- 注意 1.5 上限:現有 shuriken/kunai/huuma/lightning 的實際補償都是截斷值 1.5,必須以 1.5 保存,不可用原 √ 值。

### 5.2 移除冗餘的風險 [已驗證]

1. 改 `cd` 會**靜默改變** `dmgScale`;令 `cd=ref` 會讓補償消失(Shuriken/Kunai/Huuma/Lightning 單發傷害 −33%)。
2. Buff(Soul)若把 `cd` 當真實冷卻,會由 25 變 20 秒。
3. `registry/skill-api.js`(約 113、136、185 行)對盜賊檢查兩欄皆為有限數,並比對 `referenceCooldowns[id]===stats.referenceCooldown`;`thief/native-metadata.js` 也映射此欄位。
4. UI 提示使用 `cdBase`(`finalCooldown / (cdBase ?? cooldown())`);`standalone-gear-score.js` 使用 `dmgScale`。
5. `tests/mochi-content-registry-parity.mjs`、`mochi-class-modules-parity.mjs`、`mochi-engine-adapter.test.mjs` 以 `referenceCooldowns` 作為對照快照。

### 5.3 建議遷移策略

1. **先建黃金快照(僅資料)**:每個 Mochi 技能輸出 `{id, ref, cd, dmgScale, 各急速下的有效冷卻}`,作為前後比對基準。
2. 新增語意清楚的欄位(`baseCooldown`、`damageCompensation`),保留舊欄位為派生值,並加入驗證「派生結果與快照一致」。
3. 先遷移 Ninja,再遷移盜賊(盜賊有 adrenaline 與 `native-metadata` 路徑)。
4. 不動原生 bundle;維持 `AT` 與 `cooldown()` 的輸出介面。
5. 文件與 UI 文案區分「實際冷卻」與「補償參考」,避免再次混淆。
6. 稍後再補:一次最小的執行期驗證,確認 `cdBase` 與 `dmgScale` 的實際值。

---

## 未驗證項目彙整

- Z0→MJ(AGI→haste)連結、`_w` 呼叫點。
- `endless.cdMult` 是否有其他寫入者。
- 魔法打擊的實際基礎施放秒數。
- Soul 卡片 `cooldownReduction` 的接線。
- `lightning_strike` 是否在 Ninja `skillPool`。
- 本次未執行任何遊戲或測試,所有結論來自靜態閱讀。
