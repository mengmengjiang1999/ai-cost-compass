import {sameLoad,weekly,needsSample,isPlan,families,setSample,sampleMap} from './equivalent.mjs'
import {price,volume} from './token-plan.mjs'
import {limits} from './calc.mjs'

const opt=(k,label)=>`<option value="${k}">${label}</option>`
const fmt=n=>n.toLocaleString('zh-CN',{maximumFractionDigits:2})
const percent=n=>n>0&&n<.01?'＜0.01%':n>100+1e-8&&n<100.005?'＞100%':fmt(n)+'%'
const inputs=`<label>样本总 Token<input data-count type="number" min="1" max="1000000000000" step="1" placeholder="如 1000000"></label>
  <label><b data-window></b><input data-percent type="number" min="0.001" max="100" step="0.001" placeholder="如 15"></label>
  <button data-clear>清除</button>`
function sampleEditor(el,update){
 const count=el.querySelector('[data-count]'),pct=el.querySelector('[data-percent]')
 let active,previous
 const save=()=>{
   if(!count.value||!pct.value||!count.validity.valid||!pct.validity.valid){
     if(sampleMap(previous).has(active))update({samples:setSample(previous,active,0,0)})
     return
   }
   update({samples:setSample(previous,active,+count.value,+pct.value)})
 }
 count.oninput=pct.oninput=save
 el.querySelector('[data-clear]').onclick=()=>{
   count.value=pct.value=''
   update({samples:setSample(previous,active,0,0)})
 }
 return (item,s)=>{
   if(active!==item.id||previous!==s.samples){
     const sample=sampleMap(s.samples).get(item.id)
     if(count!==document.activeElement)count.value=sample?.count||''
     if(pct!==document.activeElement)pct.value=sample?.percent||''
     el.querySelector('[data-window]').textContent=(weekly(item)?'周':'月')+'额度消耗 %'
   }
   previous=s.samples
   active=item.id
 }
}

export function crossUI(db,update,logo,source){
 const $=id=>document.getElementById(id)
 const panel=$('alternatives')
 const plans=db.items.filter(isPlan)
 const field=(key,label)=>`<label>${label}<input type="number" data-alt="${key}" min="${limits[key][0]}" max="${limits[key][1]}" step="${key==='sampleCredits'?.01:1}"></label>`
 const select=(key,label,ids)=>`<label data-choice="${key}">${label}<select data-alt="${key}">${ids.map(id=>opt(id,db.items.find(x=>x.id===id).name)).join('')}</select></label>`
 $('sourceSample').innerHTML=`<b>用实测记录换算额度</b><div class="altFields">${inputs}</div><p class="tip">同一档位、模型和用法下，填写一段调用的总 Token 与额度消耗百分点。只统计模型用量，避免跨重置周期。改变用法后请重新校准。</p>`
 const editOrigin=sampleEditor($('sourceSample'),update)
 const options=Object.entries(families).map(([id,name])=>opt(id,name)).join('')
 panel.innerHTML=`<div class="heading"><h2>同样的 Token，换个套餐</h2><button id="jumpApi">看裸 API ↓</button></div>
 <p id="altBasis"></p>
 <div id="winner" aria-live="polite"></div>
 <div class="altBar"><select id="altFamily" aria-label="筛选编程套餐">${opt('','每家推荐')+opt('fits','仅看够用')+opt('all','全部档位')+options}</select>
 <button id="toggleAll">展开全部档位</button><button id="openCal">填实测额度</button></div>
 <details id="altOptions"><summary>切换对比模型、使用时段与请求均量</summary>
 <div class="altFields">
 ${select('altMi','小米',['mi1','mi2'])}
 ${select('altGlm','智谱 / Z.ai',['glm1','glm3'])}
 ${select('altGo','OpenCode',Object.keys(db.items.find(x=>x.kind==='go').goModels))}
 ${select('altCop','Copilot',db.rates.filter(x=>x.source==='coprate').map(x=>x.model))}
 ${select('altGpt','Codex 积分参考',['gpt3','gpt4','gpt5','gpt6'])}
 ${field('loadDays','每周活跃天数')+field('loadHours','每天活跃小时')+field('requestSize','每次请求总 Token')}
 ${field('sampleTokens','百炼样本总 Token')+field('sampleCredits','百炼样本实耗 Credits')}
 </div><p>同系列沿用上方的模型。按周均匀分布至活跃日和活跃时段。每次请求总 Token 为 0 时不估计按次套餐。百炼两项取同一批调用，换模型需重填。</p>
 </details>
 <details id="altCal"><summary>动态额度校准</summary>
 <div class="altFields"><label>校准档位<select id="benchPlan">${plans.filter(needsSample).map(x=>opt(x.id,x.name)).join('')}</select></label>${inputs}</div>
 <p>填同一批任务的总 Token 和实际消耗的额度百分点。按相同模型与用法线性估算。Claude 个人版和 Grok 可按公布的周倍率推算同系列，其余按档校准。结果只覆盖所填周期，短时限制需另查。样本数字会写入分享链接。</p></details>
 <div id="altRows"></div>
 <p class="altFoot" id="altFoot"></p>
 <details id="altRules"><summary>估算规则与数据来源</summary>
 <p>只比较相同输入、缓存和输出量下的基础订阅费。按月均成本排名，不含工具、额外缓存写入、长上下文附加费与超额包。仅限厂商允许的用途，模型能力及分词可能不同。按席套餐单列，不参加个人推荐。</p>
 <p>Codex 付费积分是标准速度下的等价用量，不能据此推算订阅内含额度。Claude 和 Gemini 的部分模型有额外上限。Kimi Code 使用月度共享池，Agent 倍率不用于推断编程额度。GitHub Copilot 按短上下文手选模型的标准费率，每美元 100 AI Credits，含当期浮动额度，不计自动路由折扣。</p>
 <div class="tierSources">${[...new Set([...plans.map(x=>x.source),'crate','coprate'])].map(source).join('<br>')}</div></details>`
 const editTarget=sampleEditor($('altCal'),update)
 let state,quote
 const draw=()=>{
   const rows=sameLoad(state,db,quote)
   const {input,hit,result:r}=quote
   const f=$('altFamily').value
   const cost=n=>price(n,state)
   const fits=rows.filter(x=>x.fits&&!x.seat)
   const best=fits[0]
   const original=rows.find(x=>x.current)
   const other=fits.find(x=>x.f!==original?.f)
   const mode=state.week?(state.singleWeek?'仅这一周':'每周重复'):state.months||state.entry===2?'单月模型用量':'本批按月内完成'
   $('altBasis').textContent=mode+' · 普通输入 '+volume(input*(1-hit))+' + 缓存 '+volume(input*hit)+' + 输出 '+volume(r.tokens-input)+' Token'
   const picks=new Map()
   for(const x of rows)if(!picks.has(x.f))picks.set(x.f,x)
   for(const x of rows){
     if(!picks.get(x.f).peak&&['plus14','google2'].includes(x.item.id))picks.set(x.f,x)
   }
   const shown=f==='all'?rows:f==='fits'?fits:f?rows.filter(x=>x.f===f):[...picks.values()]
   const saving=best&&original?original.monthly-best.monthly:0
   const cheapest=best?`<b>${best.item.name} · ${cost(best.monthly)}/月</b>
     <span>${best.current?'当前档位已是最低月费':saving>.001?'比当前每月少 '+cost(saving):original?.fits?'与当前月费相同':'当前套餐不足或待确认'} · ${fits.length} 档预计够用</span>
     ${other&&best.f===original?.f?'<span>其他厂商最低 · '+other.item.name+' '+cost(other.monthly)+'/月</span>':''}`:'<b>暂无已确认够用的个人档位</b>'
   $('winner').innerHTML=r.tokens?'<small>预计够用的个人套餐中，月费最低</small>'+cheapest:'当前用量为零，无需新增订阅。'
   $('toggleAll').textContent=f==='all'?'每家推荐':'全部 '+rows.length+' 档'
   $('altFoot').textContent=(state.week&&!state.singleWeek?'每周重复，月用量按本周 × 30/7 估算。':state.week?'本月只用这一周，整月付费。':'月用量按 30 天平均分布。')+
     '按每周 '+state.loadDays+' 天、每天 '+state.loadHours+' 小时估算。未校准、模型不可用和超额的档位不参与推荐。'
   const win=w=>w.label+' '+percent(w.pct)
   $('altRows').innerHTML=shown.map(x=>{
     const {item,peak:p}=x
     const top=x===best&&r.tokens>0
     const status=x.reason||(x.fits?(top?'最低月费':picks.get(x.f)===x?'本系列最低':'预计够用'):'超出'+p.label+'限额')
     const label=needsSample(item)?item.window||item.note.split('。')[0]:x.q.terms
     const unit=x.unit==='%'?'%':' '+x.unit
     const amount=n=>volume(n)+unit
     const remaining=p?Math.abs(p.cap-p.used):0
     const amountLine=p?`<div class="altRatio"><b>${p.label} ${percent(p.pct)}</b> · ${x.fits?'余':'超'} ${amount(remaining)}</div>
       <div class="altTrack"><i style="width:${Math.min(100,p.pct)}%"></i></div>
       <small>${amount(p.used)} / ${amount(p.cap)}${x.windows.length>1?' · '+x.windows.filter(w=>w!==p).map(win).join(' · '):''}</small>`:
       `<small>${label}</small>`
     const action=needsSample(item)?`<button data-bench="${item.id}">${p?'改实测':'填实测'}</button>`:x.reason?'<button data-setup>设置参数</button>':''
     const profile=x.q.measured?(x.q.method||'动态额度'):x.model||x.basis
     const note=x.q.measured&&p?' · 仅校准'+(weekly(item)?'周':'月')+'额':''
     return `<div class="altRow ${p&&!x.fits?'over':''} ${top?'best':''}" data-plan="${item.id}">
       <div class="altName">${logo(item)}<div><b>${item.name}</b>${x.current?' <em>当前</em>':''}
       <small>${profile}${note}</small>${x.creditNote?'<small>'+x.creditNote+'</small>':''}
       ${!f?'<button data-family="'+x.f+'">看同系列 '+rows.filter(y=>y.f===x.f).length+' 档 →</button>':''}</div></div>
       <div>${amountLine}</div>
       <div class="altFee"><b>${cost(x.monthly)}${x.seat?'/席':''}</b><small>${status}</small>${action}</div>
     </div>`
   }).join('')||'<p>当前筛选没有匹配档位。</p>'
 }
 const openCal=id=>{
   if(id)$('benchPlan').value=id
   $('altCal').open=true
   editTarget(plans.find(x=>x.id===$('benchPlan').value),state)
   $('altCal').scrollIntoView({block:'nearest'})
 }
 $('jumpApi').onclick=()=>document.querySelector('.board').scrollIntoView({block:'start'})
 $('benchPlan').onchange=()=>openCal()
 $('altFamily').onchange=draw
 $('toggleAll').onclick=()=>{$('altFamily').value=$('altFamily').value==='all'?'':'all';draw()}
 $('openCal').onclick=()=>openCal()
 $('altRows').onclick=e=>{
   const {family,bench,setup}=e.target.dataset
   if(family){$('altFamily').value=family;draw();panel.scrollIntoView({block:'start'})}
   if(bench)openCal(bench)
   if(setup!==undefined){$('altOptions').open=true;$('altOptions').scrollIntoView({block:'nearest'})}
 }
 $('altOptions').oninput=e=>{
   const k=e.target.dataset.alt
   if(!k||!e.target.validity.valid||!e.target.value)return
   update({[k]:e.target.tagName==='SELECT'?e.target.value:Number(e.target.value)})
 }
 return (s,current)=>{
   state=s
   quote=current
   const {row,selected}=quote
   $('sourceSample').hidden=!row.q.measured
   if(row.q.measured)editOrigin(row,s)
   panel.hidden=!selected
   if(!selected)return
   editTarget(plans.find(x=>x.id===$('benchPlan').value),s)
   for(const el of panel.querySelectorAll('[data-alt]')){
     const k=el.dataset.alt
     if(document.activeElement!==el)el.value=s[k]
     el.parentElement.hidden=({altMi:row.type==='credit',altGo:row.type==='go',altGlm:row.type==='points',altCop:row.source==='cop',altGpt:row.q.model?.startsWith('gpt')})[k]||false
   }
   draw()
 }
}
