// Mochi: maximize native gear score, without moving cards or other characters' gear.
export function planMochiGear(c, api) {
  const {slots,definition,allowed,owned,other,fits,twoHand,score,equip,unequip}=api;
  const current={...c.equipped};
  const items=new Map(c.inventory.map(i=>[i.uid,i]));
  const gs=i=>i?score(c,i):0;
  const candidates=c.inventory.filter(i=>definition(i)&&allowed(c,definition(i))&&owned(c,i)&&!other(c,i.uid));
  const ids=slots.map(s=>s.id);
  // Slots with a common gear type share candidates (e.g. accessories).
  const groups=[];
  const hands=ids.filter(s=>s==='weapon'||s==='shield');
  if(hands.length)groups.push(hands);
  for(const s of slots.filter(s=>!hands.includes(s.id))){
    let g=groups.find(g=>!g.some(x=>hands.includes(x))&&slots.find(x=>x.id===g[0]).gear===s.gear);
    if(g)g.push(s.id);else groups.push([s.id]);
  }
  let desired={...current};
  const total=(map,group)=>group.reduce((sum,s)=>sum+gs(items.get(map[s])),0);
  for(const group of groups){
    let best=Object.fromEntries(group.map(s=>[s,current[s]]));
    let bestScore=total(best,group);
    const lists=group.map(s=>{
      const sorted=candidates.filter(i=>fits(c,definition(i),s)).sort((a,b)=>gs(b)-gs(a)||Number(b.uid===current[s])-Number(a.uid===current[s]));
      // At most group.length distinct choices can be used; keep each hand category separately.
      const options=s==='weapon'? [...sorted.filter(i=>!twoHand(definition(i))).slice(0,group.length),...sorted.filter(i=>twoHand(definition(i))).slice(0,group.length)]:sorted.slice(0,group.length);
      return [null,...options];
    });
    const visit=(index,map,used,value)=>{
      if(index===group.length){
        const w=items.get(map.weapon);
        if(c.job!=="gunslinger"&&w&&twoHand(definition(w))&&map.shield)return;
        if(value>bestScore){best={...map};bestScore=value;}return;
      }
      const s=group[index];
      for(const i of lists[index]){
        if(i&&used.has(i.uid))continue;
        if(i)used.add(i.uid);
        map[s]=i?.uid;
        visit(index+1,map,used,value+gs(i));
        if(i)used.delete(i.uid);
      }
    };
    visit(0,{},new Set(),0);
    for(const s of group){if(best[s])desired[s]=best[s];else delete desired[s];}
  }
  const before=total(current,ids),after=total(desired,ids);
  if(after<=before)return {before,after:before,changed:0,equipped:current};
  // Run the native equip/unequip functions on a trial character. They only mutate equipped.
  const trial={...c,equipped:{...current}};
  for(const s of ids)if(current[s]!==desired[s])unequip(trial,s);
  for(const s of ids)if(desired[s]&&trial.equipped[s]!==desired[s])equip(trial,desired[s],s);
  for(const s of ids)if(trial.equipped[s]!==desired[s])throw Error('Native equip rejected slot '+s);
  return {before,after,changed:ids.filter(s=>current[s]!==desired[s]).length,equipped:trial.equipped};
}
export function mountMochiAutoEquip(api){
  const panel=document.getElementById('cp-tab-equip');
  if(!panel)throw Error('Mochi equip panel missing');
  let button=document.getElementById('mochi-auto-equip');
  if(!button){
    button=document.createElement('button');button.id='mochi-auto-equip';button.type='button';button.className='ro-btn primary';button.textContent='一鍵最高 GS 裝備';
    button.style.cssText='grid-column:1/-1;align-self:start;flex-basis:100%;margin:4px;';
    panel.prepend(button);
  }
  button.onclick=()=>{
    try{
      const c=api.getCharacter();const result=planMochiGear(c,api);
      if(!result.changed){button.textContent='已是最高 GS';return;}
      c.equipped=result.equipped;api.refresh();
      button.textContent=`GS ${result.before} → ${result.after}（${result.changed} 格）`;
    }catch(error){console.error('Mochi auto equip',error);button.textContent='換裝失敗，請重新開啟介面';}
  };
  button.textContent='一鍵最高 GS 裝備';
}
