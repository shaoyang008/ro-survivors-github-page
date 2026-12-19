// Mochi: independent permanent shop. Fixed ids, native item/equip/affix/save adapters.
export const PRICE = 2000;
export const ODDS = Object.freeze([30,30,23,12,4,1]);
const QUALITIES = Object.freeze(["普通","優良","稀有","史詩","傳說","Relic"]);
const COLORS = ["#a3a3a3","#3db95b","#438df1","#a76be0","#e99936","#e05252"];
const AFFIX_COUNTS = [0,1,2,4,5,5]; // native WJ/ey structure, independent of rolled stat
export const SLOTS = Object.freeze({
  weapon:"主手武器", shield:"副手／盾牌", head:"頭飾", armor:"鎧甲",
  garment:"披肩", shoes:"鞋子", acc:"飾品"
});
export const POOLS = Object.freeze({
  3: Object.freeze([1105, 1107, 1126, 1158, 1163, 1207, 1214, 1216, 1219, 1220, 1228, 1254, 1262, 1302, 1304, 1351, 1355, 1377, 1407, 1416, 1452, 1460, 1466, 1505, 1508, 1513, 1550, 1553, 1555, 1557, 1558, 1607, 1612, 1613, 1704, 1708, 1711, 1718, 1803, 1813, 1901, 1905, 1909, 1913, 1950, 1954, 1958, 1964, 2104, 2107, 2110, 2114, 2115, 2124, 2205, 2209, 2212, 2214, 2235, 2248, 2251, 2252, 2253, 2255, 2256, 2260, 2263, 2265, 2268, 2274, 2275, 2276, 2277, 2280, 2285, 2286, 2291, 2296, 2297, 2299, 2305, 2306, 2307, 2314, 2316, 2320, 2321, 2329, 2330, 2333, 2335, 2336, 2402, 2406, 2411, 2502, 2504, 2505, 2511, 2604, 2605, 2607, 2608, 2609, 2614, 2617, 2619, 2626, 2700, 2715, 5010, 5012, 5017, 5087, 5088, 5089, 5090, 5113, 13001, 13006, 13011, 13104, 13151, 13156, 13160, 13301, 13303, 28560]),
  4: Object.freeze([1163, 1214, 1216, 1234, 1254, 1262, 1351, 1407, 1460, 1508, 1513, 1553, 1557, 1607, 1613, 1711, 1809, 1813, 1905, 1913, 1954, 1964, 2104, 2107, 2205, 2255, 2265, 2274, 2277, 2306, 2314, 2329, 2333, 2336, 2402, 2406, 2411, 2504, 2505, 2511, 2605, 2609, 5017, 5038, 13104, 13151, 13156, 13160, 13301, 13303]),
});

function matches(character,def,slot,api) {
  if(!def || def.starter || !def.slot || !api.canEquip(character,def)) return false;
  const native = api.equipSlots(def,character.job);
  if(!Array.isArray(native) || !native.length) return false;
  if(slot==="weapon") return def.slot==="weapon" && native.includes("weapon");
  if(slot==="shield") return native.includes("shield");
  if(slot==="head") return ["head_top","head_mid","head_low"].includes(def.slot);
  return def.slot===slot;
}
export function eligible(character,tier,slot,api) {
  if(!character?.job || !Object.hasOwn(POOLS,tier) || !Object.hasOwn(SLOTS,slot)) return [];
  return POOLS[tier].filter(id=>!api.excluded(id)&&matches(character,api.definition(id),slot,api));
}
export function expectedResale(ids,tier,api) {
  if(!ids.length) return Infinity;
  let sum=0;
  for(const itemId of ids) for(let quality=0;quality<ODDS.length;quality++) {
    const value=api.sellPrice({itemId,tier,quality,affixes:Array(AFFIX_COUNTS[quality]).fill(null),cards:Array(api.cardSlots(itemId,quality)).fill(null)});
    if(!Number.isFinite(value)||value<0) throw new Error("原生回收價格異常");
    sum+=value*ODDS[quality]/100;
  }
  return sum/ids.length;
}
export function rollQuality(random=Math.random) {
  const v=random();
  if(!Number.isFinite(v)||v<0||v>=1) throw new Error("抽獎亂數異常");
  let r=v*100;
  for(let q=0;q<ODDS.length;q++) if((r-=ODDS[q])<0) return q;
  return ODDS.length-1;
}
export function purchase(characterId,tier,slot,api,random=Math.random) {
  if(!api.available()) throw new Error("此商人目前無法使用");
  const character=api.character(characterId), stash=api.read();
  if(!character?.job || !stash || !Array.isArray(stash.inventory)) throw new Error("找不到目前角色");
  if(!Number.isSafeInteger(stash.kafra)||stash.kafra<PRICE) throw new Error("卡普拉點數不足");
  const ids=eligible(character,tier,slot,api);
  if(!ids.length) throw new Error("此部位沒有本職業可用的商品");
  // Fail closed if a future upstream price change could turn the pool into a currency faucet.
  if(expectedResale(ids,Number(tier),api)>=PRICE) throw new Error("獎池回收價超出限制，請通知管理員");
  const r=random();
  if(!Number.isFinite(r)||r<0||r>=1) throw new Error("抽獎亂數異常");
  const itemId=ids[Math.floor(r*ids.length)],quality=rollQuality(random);
  const ilvl=api.itemLevel(Number(tier)),affixes=api.affixes(quality,Number(tier),itemId,character.job);
  const cards=api.cardSlots(itemId,quality);
  if(!Array.isArray(affixes)||affixes.length!==AFFIX_COUNTS[quality]||!Number.isSafeInteger(cards)||cards<0||!Number.isSafeInteger(ilvl)||ilvl<1) throw new Error("原生裝備生成失敗");
  const gear={...api.make(itemId,cards),quality,affixes,ilvl,tier:Number(tier),isNew:true};
  if(!gear.uid||gear.itemId!==itemId||!Array.isArray(gear.cards)||gear.cards.length!==cards||stash.inventory.some(x=>x.uid===gear.uid)) throw new Error("原生裝備資料異常");
  const next={...stash,kafra:stash.kafra-PRICE,inventory:[...stash.inventory,gear]};
  // One native stash commit, no temporary ticket, no partial currency/item writes.
  api.commit(next);
  const saved=api.read();
  if(saved.kafra!==next.kafra||!saved.inventory.some(i=>i.uid===gear.uid)) throw new Error("交易存檔未確認，請檢查背包與餘額");
  return gear;
}
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);

export function openMochiMysteryMerchant(characterId,api) {
  if(!api.available()) return;
  let tier=3, result=null, error="", busy=false, active=true;
  const price=PRICE.toLocaleString();
  function draw(slot) {
    if(!active||busy) return;
    busy=true; error="";
    try { result=purchase(characterId,tier,slot,api); }
    catch(e) { error=e?.message||"購買失敗"; result=null; }
    finally {busy=false;}
    render();
  }
  function render() {
    if(!active||!api.available()) return;
    const character=api.character(characterId), stash=api.read();
    if(!character||!stash){api.show("Mochi 神秘裝備商人","<p>找不到目前角色。</p>",[{label:"關閉",primary:true,run:()=>{active=false;}}]);return;}
    const rows=Object.entries(SLOTS).map(([slot,name])=>{
      const ids=eligible(character,tier,slot,api);
      const valid=ids.length&&expectedResale(ids,tier,api)<PRICE;
      const info=!ids.length?"無可用裝備":valid?ids.length+" 種裝備":"獎池暫停";
      return '<div class="ore-row sc-item-row sc-item-row--text" style="grid-template-columns:minmax(0,1fr) auto;gap:12px;padding:6px 10px;min-width:0"><div class="cand-info" style="min-width:0"><b style="white-space:normal;overflow:visible;text-overflow:clip">'+esc(name)+'</b><small style="white-space:normal;overflow:visible;text-overflow:clip">'+esc(info)+'</small></div><div class="ore-buy" style="grid-column:auto;justify-self:end"><button type="button" class="ro-btn small" style="white-space:nowrap" data-mm-buy="'+slot+'" '+(!valid||stash.kafra<PRICE?'disabled':'')+'>購買 · '+price+'</button></div></div>';
    }).join("");
    const tabs=[3,4].map(t=>'<button type="button" class="inv-chip'+(tier===t?' active':'')+'" data-mm-tier="'+t+'">T'+t+'</button>').join("");
    const odds=ODDS.map((p,q)=>'<span style="color:'+COLORS[q]+';white-space:nowrap">'+QUALITIES[q]+' '+p+'%</span>').join(" · ");
    // Fixed-height result footer; rows scroll independently on short/mobile viewports.
    const oldRoot=api.root();
    const oldList=oldRoot?.querySelector?.("[data-mm-list]");
    const previousScroll=oldList?.scrollTop??0;
    const reward=result
      ? '<img src="'+esc(api.icon(result.itemId))+'" alt="" style="width:32px;height:32px;image-rendering:pixelated;flex:none;object-fit:contain"><div class="cand-info" style="flex:1;min-width:0"><b title="'+esc(api.name(result))+'" style="color:'+COLORS[result.quality]+'">'+esc(api.name(result))+'</b><small>T'+result.tier+' · '+QUALITIES[result.quality]+' · 已放入背包</small></div>'
      : error
      ? '<div class="cand-info" style="min-width:0;flex:1"><b style="color:#b53535">購買失敗</b><small title="'+esc(error)+'" style="white-space:normal;overflow-wrap:anywhere">'+esc(error)+'</small></div>'
      : '<div class="cand-info" style="min-width:0;flex:1"><b>購買結果</b><small>獲得的裝備將顯示於此</small></div>';
    const footer='<div data-mm-result role="'+(error?'alert':'status')+'" aria-live="polite" class="ore-row" style="display:flex;align-items:center;gap:10px;height:68px;min-height:68px;max-height:68px;flex:0 0 68px;box-sizing:border-box;padding:8px 10px;margin-top:8px;overflow:hidden;min-width:0;'+(!result&&!error?'background:transparent;':'')+'">'+reward+'</div>';
    api.show("Mochi 神秘裝備商人", '<div class="standalone-collection" style="display:flex;flex-direction:column;overflow:hidden;scrollbar-gutter:auto"><div style="flex:none;min-width:0"><div class="inv-filters">'+tabs+'</div><p style="display:flex;justify-content:space-between;align-items:baseline;gap:6px 12px;flex-wrap:wrap;margin:10px 0"><span>目前角色：<b>'+esc(character.name)+'</b></span><span style="white-space:nowrap;font-variant-numeric:tabular-nums">卡普拉點數：<b>'+esc(stash.kafra.toLocaleString())+'</b></span></p><p class="muted" style="margin:6px 0">限目前職業可用的裝備。每次 '+price+' 點，不限購買次數。</p><p style="font-size:.85em;line-height:1.5;margin:6px 0 8px">'+odds+'</p></div><div data-mm-list class="ore-list" style="flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;margin:0;padding:0;scrollbar-gutter:stable">'+rows+'</div>'+footer+'</div>',[{label:"關閉",primary:true,run:()=>{active=false;}}]);
    const root=api.root();
    const list=root?.querySelector?.("[data-mm-list]");
    if(list) list.scrollTop=previousScroll;
    root?.querySelectorAll("[data-mm-tier]").forEach(b=>b.onclick=()=>{const t=Number(b.dataset.mmTier);if(active&&[3,4].includes(t)){tier=t;result=null;error="";render();}});
    root?.querySelectorAll("[data-mm-buy]").forEach(b=>b.onclick=()=>draw(b.dataset.mmBuy));
  }
  render();
}
