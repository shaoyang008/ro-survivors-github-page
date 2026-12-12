// Mochi special refining: all inventory mutations go through one native stash write.
export const TRANSFER_ORES=10, INSURANCE_MULT=5;
const TRANSFER_REFINE_RESET=4;
export function special(item){
  const aff=item?.affixes;
  if(!Array.isArray(aff))return null;
  const matches=aff.map((a,i)=>({a,i})).filter(({a})=>a?.stat==='skill'||a?.stat==='basic');
  return matches.length===1&&matches[0].i===aff.length-1&&Number.isFinite(matches[0].a.value)&&matches[0].a.value>0?matches[0]:null;
}
const high=i=>i?.quality===4||i?.quality===5;
const safe=(i,api)=>!!i&&!!api.def(i)&&!i.owner&&!i.unid;
export function transferCheck(stash,target,source,api){
  if(!safe(target,api)||!high(target)||!api.kind(target)||(target.refine??0)<7||!special(target))return '目標必須是 +7 以上且具有特殊詞條的橘裝或紅裝。';
  if(!safe(source,api)||source.uid===target.uid||!high(source)||source.quality!==target.quality||api.equipped().has(source.uid)||!special(source))return '來源必須為未裝備、相同品質且具有特殊詞條的裝備。';
  const a=special(source).a;
  if(a.stat==='skill'&&(!a.skill||!api.pool(target).includes(a.skill)))return '此技能不適用於目標裝備。';
  if(a.stat==='basic'&&a.value>api.basicCap(target)+1e-9)return '普攻詞條超過目標裝備的原生數值上限。';
  return '';
}
export function insuranceQuote(item,api){
  const n=item?.refine??0,kind=item&&api.kind(item);
  if(!safe(item,api)||!kind||!Number.isInteger(n)||n<0||n>=api.max||api.other(item.uid))return null;
  const ore=api.ore(kind,n+1);
  const safeLevel=api.rate(n+1)===100;
  return {ore,count:safeLevel?1:INSURANCE_MULT,money:safeLevel?0:api.price(ore)*INSURANCE_MULT,rate:api.rate(n+1),n};
}
const find=(s,id)=>s.inventory.find(i=>i.uid===id);
const has=(s,q)=>(s.materials[q.ore]??0)>=q.count&&s.kafra>=(q.money??0);
function pay(s,q){s.materials[q.ore]-=q.count;if(!s.materials[q.ore])delete s.materials[q.ore];s.kafra-=q.money??0;}
export function performTransfer(s,targetId,sourceId,api){
  const target=find(s,targetId),source=find(s,sourceId),error=transferCheck(s,target,source,api);
  if(error)throw Error(error);
  if(api.other(target.uid))throw Error('目標裝備已被其他角色使用。');
  const q={ore:api.ore(api.kind(target),8),count:TRANSFER_ORES,money:0};
  if(!has(s,q))throw Error('礦石不足。');
  const {i}=special(target);target.affixes[i]={...special(source).a};
  target.refine=TRANSFER_REFINE_RESET;
  s.inventory=s.inventory.filter(x=>x.uid!==sourceId);pay(s,q);
  return {removed:sourceId,level:target.refine};
}
export function performInsurance(s,id,api){
  const item=find(s,id),q=insuranceQuote(item,api);
  if(!q||!has(s,q))throw Error('裝備狀態或材料不足，請重新選擇。');
  const success=api.roll(item);if(!success){if(q.rate===100)throw Error('安全精煉結果異常。');item.refine=Math.max(0,q.n-1);}
  if(item.refine!==(success?q.n+1:Math.max(0,q.n-1)))throw Error('精煉結果異常。');
  pay(s,q);return {success,level:item.refine};
}
export function openMochiRefine(api,onClose){
  const id='mochi-special-refine';if(document.getElementById(id))return;
  const native=document.getElementById('smith');if(!native)throw Error('Native smith panel missing');
  const root=native.cloneNode(true);root.id=id;
  for(const el of root.querySelectorAll('[id]'))el.id='mochi-'+el.id;
  const get=k=>root.querySelector('#mochi-smith-'+k);
  for(const k of ['filters','list','detail','go','close'])if(!get(k))throw Error('Native smith UI missing '+k);
  // Preserve the original panel's layout and classes. Only the clone is edited.
  const heading=root.querySelector('.panel-title,.ro-title,.modal-title,h2,h3');if(heading)heading.textContent='Mochi 神奇精煉師';
  const filters=get('filters'),list=get('list'),detail=get('detail'),go=get('go');
  const style=document.createElement('style');
  style.textContent=`
    #mochi-special-refine .smith-body{height:min(610px,calc(100dvh - 190px));min-height:0;overflow:hidden;box-sizing:border-box}
    #mochi-special-refine .smith-side{display:flex;flex-direction:column;min-height:0;overflow:hidden}
    #mochi-special-refine #mochi-smith-list{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden}
    #mochi-special-refine #mochi-smith-detail{min-height:0;overflow-y:auto;overflow-x:hidden}
    #mochi-special-refine .mochi-filter-row{display:flex;flex-wrap:wrap;gap:5px;width:100%;margin:2px 0}
    #mochi-special-refine .mochi-costs{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}
    #mochi-special-refine .mochi-costs .ref-ore{flex:1 1 210px;min-width:0;max-width:none;box-sizing:border-box}
    #mochi-special-refine .mochi-costs .cand-info{flex:1;min-width:0;white-space:normal;overflow-wrap:normal}
    #mochi-special-refine .mochi-costs .mochi-money{display:flex;align-items:center;gap:8px;padding:10px}
    #mochi-special-refine .mochi-short{color:#b53535}
    #mochi-special-refine .mochi-rules{font-size:.85em;line-height:1.5;margin:6px 0}
    #mochi-special-refine .mochi-source-list{max-height:240px;overflow:auto}
    #mochi-special-refine .mochi-preview{margin-top:8px}
    @media(max-width:650px){#mochi-special-refine .smith-body{height:min(610px,calc(100dvh - 145px));overflow:auto}#mochi-special-refine .mochi-costs .ref-ore{flex-basis:100%}}
  `;
  root.appendChild(style);
  let mode='transfer',targetId=null,sourceId=null,message='',busy=false,closed=false,targetPage=0,sourcePage=0,category='all';
  const PAGE=24;
  const pages=(items,page)=>Math.max(0,Math.min(page,Math.ceil(items.length/PAGE)-1));
  const pager=(items,page,which)=>items.length>PAGE?`<div style="display:flex;align-items:center;justify-content:space-between;padding:4px;gap:6px"><button class="ro-btn" data-page="${which}:-1" ${page===0?'disabled':''}>上一頁</button><small>${page+1} / ${Math.ceil(items.length/PAGE)}（${items.length} 件）</small><button class="ro-btn" data-page="${which}:1" ${page>=Math.ceil(items.length/PAGE)-1?'disabled':''}>下一頁</button></div>`:'';
  const bindPages=el=>el.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{const [which,delta]=b.dataset.page.split(':');if(which==='target')targetPage+=Number(delta);else sourcePage+=Number(delta);render();});
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const label=i=>esc(api.name(i)),color=i=>esc(api.color(i.quality)),aff=(i,refine=i.refine??0)=>{const a=special(i)?.a;return a?`${a.stat==='basic'?'普通攻擊':esc(api.skillName(a.skill))}傷害 +${Math.round(a.value*api.mult(refine)*1000)/10}%`:'無特殊詞條';};
  const row=(i,selected)=>`<div class="cand q${Number(i.quality??0)}${selected?' sel':''}" data-uid="${esc(i.uid)}"><div class="ico"><img loading="lazy" src="${esc(api.icon(i.itemId))}"></div><div class="cand-info"><b style="color:${color(i)}">${label(i)}</b><small>${aff(i,mode==='transfer'?0:(i.refine??0))}${mode==='transfer'?'（基礎值）':''}</small></div></div>`;
  const cost=(s,q)=>`<div class="ref-ores mochi-costs"><div class="ref-ore sel"><img src="${esc(api.icon(q.ore))}"><span class="cand-info"><b>${esc(api.itemName(q.ore))} ×${q.count}</b><small class="${(s.materials[q.ore]??0)<q.count?'mochi-short':''}">持有 ${(s.materials[q.ore]??0).toLocaleString()}</small></span></div>${q.money?`<div class="ref-ore mochi-money"><span class="cand-info"><b>卡普拉點數 ${q.money.toLocaleString()}</b><small class="${s.kafra<q.money?'mochi-short':''}">持有 ${s.kafra.toLocaleString()}</small></span></div>`:''}</div>`;
  const ladder=n=>`<div class="ref-ladder">${Array.from({length:api.max},(_,i)=>{const level=i+1,rate=api.rate(level);return `<span class="${[level<=n?'done':'',level===n+1?'next':'',rate<100?'risk':''].filter(Boolean).join(' ')}">+${level}<b>${rate}%</b></span>`;}).join('')}</div>`;
  const preview=(item,level)=>{const before=api.stats(item,item.refine??0),after=api.stats(item,level);const rows=[];for(const k of ['atk','matk','def'])if(before.base[k]||after.base[k])rows.push([k.toUpperCase()+' '+before.base[k],after.base[k],before.base[k]===after.base[k]]);before.lines.forEach((x,i)=>rows.push([x,after.lines[i]??'',x===after.lines[i]]));return `<div class="mochi-preview"><div class="box-title">精煉至 +${level}</div><div class="ref-gain">${rows.map(([a,b,same])=>`<span${same?' class="same"':''}>${esc(a)}</span><span${same?' class="same"':''}>▶</span><i${same?' class="same"':''}>${esc(b)}</i>`).join('')}</div></div>`;};
  function close(){if(busy||closed)return;closed=true;window.removeEventListener('keydown',key,true);root.remove();onClose?.();}
  function key(e){if(e.key==='Escape'&&document.getElementById('npc-dialog')?.classList.contains('hidden')){e.stopImmediatePropagation();close();}}
  function render(){if(closed)return;const s=api.read();
    // Snapshot ownership once; do not parse the character save per candidate.
    const equipped=api.equipped(),other=api.otherSet();
    let pool=null;
    const viewApi={...api,equipped:()=>equipped,other:uid=>other.has(uid),pool:i=>pool??(pool=api.pool(i))};
    filters.innerHTML=['transfer','insurance'].map((x,i)=>`<button class="inv-chip${mode===x?' active':''}" data-mode="${x}">${['詞條移植','保險精煉'][i]}</button>`).join('');
    filters.querySelectorAll('button').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;targetId=sourceId=null;targetPage=sourcePage=0;category='all';message='';render();});
    const all=s.inventory.filter(i=>mode==='insurance'?insuranceQuote(i,viewApi):safe(i,viewApi)&&high(i)&&viewApi.kind(i)&&(i.refine??0)>=7&&special(i)&&!viewApi.other(i.uid)).sort((a,b)=>Number(equipped.has(b.uid))-Number(equipped.has(a.uid))||(b.quality??0)-(a.quality??0)||(b.refine??0)-(a.refine??0));
    const match=(i,k)=>k==='all'||api.kind(i)===k;
    const categoryRow=document.createElement('div');categoryRow.className='mochi-filter-row';
    categoryRow.innerHTML=['all','weapon','armor'].map((k,i)=>`<button class="inv-chip${category===k?' active':''}" data-kind="${k}">${['全部','武器','防具'][i]} <small>${all.filter(x=>match(x,k)).length}</small></button>`).join('');
    filters.appendChild(categoryRow);categoryRow.querySelectorAll('button').forEach(b=>b.onclick=()=>{category=b.dataset.kind;targetPage=sourcePage=0;targetId=sourceId=null;message='';render();});
    const items=all.filter(i=>match(i,category));
    if(!items.some(i=>i.uid===targetId))targetId=sourceId=null;
    const listScroll=list.scrollTop,detailScroll=detail.scrollTop;
    targetPage=pages(items,targetPage);
    list.innerHTML=(items.slice(targetPage*PAGE,(targetPage+1)*PAGE).map(i=>row(i,i.uid===targetId)).join('')||'<div class="empty-note">沒有符合條件的裝備。</div>')+pager(items,targetPage,'target');bindPages(list);list.scrollTop=listScroll;
    list.querySelectorAll('.cand').forEach(el=>el.onclick=()=>{targetId=el.dataset.uid;sourceId=null;sourcePage=0;message='';render();});
    const rules=mode==='insurance'?'<div class="ref-safe">+1～+4：原版安全精煉，消耗 1 顆礦石，不扣卡普拉點數。</div><div class="ref-warn">+5～+10：消耗 5 顆礦石及額外卡普拉點數。失敗降一階，裝備、卡片及寶石不會損毀。按下即執行。</div>':'<div class="ref-warn">成功率 100%；僅限相同品質的橘裝或紅裝，目標須 +7 以上。移植後目標精煉重置為 +4，來源裝備及其卡片、寶石將永久消失。</div>';
    const target=find(s,targetId);go.disabled=true;go.textContent=mode==='transfer'?'確認移植':'精煉';
    if(!target){detail.innerHTML=rules+'<div class="empty-note">請選擇目標裝備。</div>'+esc(message);return;}
    let html=rules+`<div class="eq-item"><img class="big" src="${esc(api.icon(target.itemId))}"><div class="eq-info"><b style="color:${color(target)}">${label(target)}</b><div>${aff(target,mode==='transfer'?0:(target.refine??0))}${mode==='transfer'?'（基礎值）':''}</div></div></div>`;
    let q,source;
    if(mode==='transfer'){
      const sources=s.inventory.filter(i=>!transferCheck(s,target,i,viewApi)).sort((a,b)=>special(b).a.value-special(a).a.value);
      if(!sources.some(i=>i.uid===sourceId))sourceId=null;
      sourcePage=pages(sources,sourcePage);
      source=find(s,sourceId);q={ore:api.ore(api.kind(target),8),count:TRANSFER_ORES,money:0};
      html+=`<div class="box-title">選擇來源裝備（將銷毀）</div><div class="cand-list" style="max-height:240px;overflow:auto">${sources.slice(sourcePage*PAGE,(sourcePage+1)*PAGE).map(i=>row(i,i.uid===sourceId)).join('')||'<div class="empty-note">沒有相容的來源裝備。</div>'}</div>${pager(sources,sourcePage,'source')}`;
      if(source)html+=`<div class="ref-safe">精煉 +${target.refine??0} → +${TRANSFER_REFINE_RESET}<br>基礎詞條：${aff(target,0)} → ${aff(source,0)}<br>移植後實際值：${aff(source,TRANSFER_REFINE_RESET)}</div>`;
      html+=cost(s,q);
      go.disabled=!source||!has(s,q)||busy;
    }else{
      q=insuranceQuote(target,api);html+=cost(s,q)+ladder(q.n)+`<div class="ref-safe">成功 ${q.rate}%：+${q.n+1}</div>`+(q.rate===100?'':`<div class="ref-warn">失敗 ${100-q.rate}%：+${Math.max(0,q.n-1)}，裝備不損毀。</div>`);html+=preview(target,q.n+1);go.textContent=`${q.rate===100?'安全精煉':'保險精煉'}至 +${q.n+1}`;go.disabled=!has(s,q)||busy;
    }
    detail.innerHTML=html+`<div class="ref-result">${esc(message)}</div>`;detail.scrollTop=detailScroll;
    bindPages(detail);
    detail.querySelectorAll('.cand').forEach(el=>el.onclick=()=>{sourceId=el.dataset.uid;message='';render();});
    go.onclick=()=>{
      if(busy||go.disabled)return;
      const capturedMode=mode,t=targetId,u=sourceId,signature=JSON.stringify([target,source??null]);
      const execute=()=>{
        if(busy||closed)return;busy=true;
        try{
          const next=api.read();if(JSON.stringify([find(next,t),find(next,u)??null])!==signature)throw Error('裝備已變動，請重新選擇。');
          const result=capturedMode==='transfer'?performTransfer(next,t,u,api):performInsurance(next,t,api);
          api.commit(next,result.removed);api.sound(result.success!==false);
          message=capturedMode==='transfer'?`移植成功！目標裝備精煉已重置為 +${result.level}。`:`${result.success?'精煉成功':'精煉失敗'}：+${result.level}`;sourceId=null;
        }catch(e){console.error('Mochi special refine',e);message=e.message;}
        finally{busy=false;render();}
      };
      if(capturedMode==='insurance')execute();
      else api.confirm('Mochi 神奇精煉師',`確定銷毀 ${label(source)}（含卡片及寶石），將 ${aff(source,0)}（基礎值）移植至 ${label(target)}？<div class="ref-warn">目標精煉將由 +${target.refine??0} 重置為 +${TRANSFER_REFINE_RESET}。</div>`,'確定',execute);
    };
  }
  get('close').onclick=close;document.body.appendChild(root);root.classList.remove('hidden');window.addEventListener('keydown',key,true);
  // Use the native overlay show routine; preserve the existing game UI lifecycle.
  api.show(id);render();
}
