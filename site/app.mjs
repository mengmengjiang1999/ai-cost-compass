import {crossUI} from './cross-ui.mjs'
import {sourceModels,team} from './equivalent.mjs'
import {tasks,profile,changeLevel} from './workloads.mjs'
import {chatGuide,isChatGPT,grants} from './chatgpt.mjs'
import {availableTerms,effective,meters,flashSale} from './subscriptions.mjs'
import {planGuide} from './catalog.mjs'
import {usageControls,reverseQuote,price,volume} from './token-plan.mjs'
import {directUsage,habitUsage,directFields,defaults,limits,scenes,preset,readParams,usage,estimate,toolUsage,modelChoices,compareCosts} from './calc.mjs'
const $=q=>document.querySelector(q)
const paths={
 research:'M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
 review:'M5 3h14v18H5zM8 7h8M8 11h5M9 15l2 2 4-4',
 ocr:'M4 7V4h4m8 0h4v3M4 17v3h4m8 0h4v-3M8 8h8M3 12h18M8 16h6',
 dsh:'M3 4h18v16H3zM6 8l4 4-4 4m7 0h5',
 code:'M8 6l-6 6 6 6m8-12 6 6-6 6M14 3l-4 18',
 chat:'M21 11a9 9 0 0 1-13 8L3 21l1-5A9 9 0 1 1 21 11ZM8 11h.1m4 0h.1m4 0h.1',
 write:'M14 5l5 5M4 20l5-1L21 7a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L5 15Z',
 agent:'M12 7V3m-2 0h4M6 7h12q3 0 3 3v7q0 3-3 3H6q-3 0-3-3v-7q0-3 3-3ZM8 12v3m8-3v3M1 12v3m22-3v3',
 reset:'M3 4v6h6M4 9a8.5 8.5 0 1 1 1 9',
 sliders:'M3 6h5m4 0h9M3 17h9m4 0h5M8 4h4v4H8zM12 15h4v4h-4z',
 link:'M10 13a5 5 0 0 0 7 .5l4-4a5 5 0 0 0-7-7l-2 2m2 6a5 5 0 0 0-7-.5l-4 4a5 5 0 0 0 7 7l2-2',
 token:'M12 2l10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5',
 api:'M13 2 3 14h8l-1 8 11-13h-9z',
 card:'M5 4h14q3 0 3 3v10q0 3-3 3H5q-3 0-3-3V7q0-3 3-3ZM2 9h20M6 15h4',
 right:'M9 6l6 6-6 6',
 github:'M9 22v-4c-4 1-4-2-6-3m12 7v-4a4 4 0 0 0-1-2.5c3.5-.5 7-2 7-7a5 5 0 0 0-1.5-3.6A5 5 0 0 0 19 1s-1.5 0-4 1.5a12 12 0 0 0-6 0C6.5 1 5 1 5 1a5 5 0 0 0-.5 3.9A5 5 0 0 0 3 8.5c0 5 3.5 6.5 7 7A4 4 0 0 0 9 18'
}
const icon=k=>`<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`
const db=await fetch('prices.json',{cache:'no-cache'}).then(r=>r.json()).catch(()=>{
  $('#stamp').textContent='价格读取失败，请刷新'
  throw Error('未能读取价格表')
})
const query=new URLSearchParams(location.hash.startsWith('#scene=')?location.hash.slice(1):location.search)
if(!['pace','asks','input','output','cache','calls','flow','prior','scanIn'].some(k=>query.has(k)))query.set('pace','2')
let s=readParams(query), tab='all'
const kinds={all:'全部方案',api:'API 按量',sub:'订阅套餐',ocr:'按页计费'}
const sym=c=>c==='USD'?'$':'¥'
const fmt=n=>n.toLocaleString('zh-CN',{maximumFractionDigits:5})
const money=(n,c=s.currency)=>n>0&&n<0.01?'＜'+sym(c)+'0.01':sym(c)+(Math.round((n+Number.EPSILON)*1e8)/1e8).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})
const tokens=n=>n>=1e6?fmt(+(n/1e6).toFixed(2))+'M':n>=1000?fmt(+(n/1000).toFixed(1))+'K':fmt(n)
const logo=x=>`<img width="25" height="25" src="icons/${x.icon}.svg" alt="">`
const timeText='北京时间周一至周五 9–12 点、14–18 点为 DeepSeek 高峰，法定节假日除外。其他时间按空闲价。'
const steps={asks:['每日任务量','项'],days:['每月使用','天'],hours:['每天使用','小时'],peak:['DeepSeek 高峰占比','%']}
const fields={calls:'每项任务调用次数',input:'每次调用输入 Token',output:'每次调用输出 Token',cache:'输入缓存命中率 (%)',rate:'美元兑人民币参考汇率'}
function number(k,label){
 const [min,max]=limits[k]
 return `<input type="number" id="${k}" min="${min}" max="${max}" step="${['rate','perThousand','cache','rawHit','rawOut','scanCache','readCache'].includes(k)?0.01:1}" aria-label="${label}" data-field="${k}">`
}
$('#sliders').innerHTML=Object.entries(steps).map(([k,[label,unit]])=>`<div class="slider"><label for="${k}">${label}<span>${number(k,label)} ${unit}</span></label><input aria-label="${label}滑块" type="range" min="${limits[k][0]}" max="${limits[k][1]}" data-range="${k}"></div>`).join('')+'<p class="tip">'+timeText+'</p>'
$('.fields').innerHTML=Object.entries(fields).map(([k,label])=>`<label>${label}${number(k,label)}</label>`).join('')+'<p class="tip">预设仅作示例。按账单填写平均值，输出应包含计费的思考 Token。汇率可手动调整。</p>'
const pdfFields={totalPages:'本批总页数',files:'本批 PDF 份数',pages:'每份平均页数',ratio:'需识别页数占比 (%)',extractRatio:'需提取内容的页数 (%)',prior:'Google 本月已用页数'}
$('#ocrPanel .ocr-fields').innerHTML=Object.entries(pdfFields).map(([k,label])=>`<label><span id="title-${k}">${label}</span>${number(k,label)}</label>`).join('')
const choices=modelChoices(db.items)
const formRows=fields=>Object.entries(fields).map(([k,label])=>`<label><span id="title-${k}">${label}</span>${number(k,label)}</label>`).join('')
for(const [key,title,desc] of [['scan','视觉转写','图片及提示词 → OCR 文本'],['read','文本提取','转写文本及提示词 → 提取结果']]){
 const options=choices[key]
 const field=key+'Model'
 $('#'+key+'Stage').innerHTML=`<h3>${key==='scan'?'①':'②'} ${title}</h3><small>${desc}</small>
  <select id="${field}" aria-label="${title}模型"><option value="all">全部 ${options.length} 款模型</option>
  ${options.map(x=>'<option value="'+x.id+'">'+x.name+'</option>').join('')}</select>
  <div class="tokenFields">${['In','Out'].map((part,i)=>{
    const label='每页'+(i?'输出':'输入')+' Token'
    return '<label>'+label+number(key+part,title+label)+'</label>'
  }).join('')}</div>`
 $('#'+field).onchange=e=>{s[field]=e.target.value;sync()}
}
$('#rawFields').innerHTML=formRows({rawTotal:'总 Token',rawOut:'输出占总量 (%)',rawHit:'输入缓存命中率 (%)'})
$('#splitFields').innerHTML=formRows({rawInput:'未缓存输入',rawCached:'缓存读取',rawOutput:'输出（含思考）'})
$('#habitCache').append($('#cache').closest('label'))
$('#habitCache').insertAdjacentHTML('beforeend','<input type="range" min="0" max="100" step="0.01" data-range="cache" aria-label="输入缓存命中率滑块">')
$('#sessionFields').innerHTML=formRows({misses:'未缓存输入 + 缓存写入',hits:'缓存读取 Token',generated:'输出 Token'})
$('#localFields').innerHTML=formRows({localCalls:'本地工具调用次数',replyTokens:'每次额外输入 Token'})
$('#paidFields').innerHTML=formRows(Object.fromEntries(db.tools.map(x=>[x.id,x.name+'（次）'])))+
 formRows({customCalls:'其他计费调用（次）',perThousand:'自定义价（元 / 千次）'})
$('#toolPanel').insertAdjacentHTML('beforeend','<div class="tip">'+db.tools.map(x=>x.name+' '+sym(x.currency)+x.prices[0]+' / 千次'+(stale(db.sources[x.source])?' · 待核验':'')).join('<br>')+'</div>')
$('.fields').insertAdjacentHTML('beforeend','<div id="stageCache" class="ocr-fields">'+formRows({scanCache:'转写输入缓存命中率 (%)',readCache:'提取输入缓存命中率 (%)'})+'</div>')
const peakSlider=$('#peak').closest('.slider')
let expanded=false
$('#flow').onclick=e=>{if(e.target.dataset.flow){s.flow=Number(e.target.dataset.flow);sync()}}
$('#same').onchange=e=>{s.same=Number(e.target.checked);sync()}
$('#showAll').onclick=()=>{expanded=true;render()}
function syncPipeline(ocr){
 const pair=ocr&&s.flow, session=!s.entry&&s.scene==='dsh'
 $('#session').hidden=!session
 $('#pipeline').hidden=$('#stageCache').hidden=$('#flowTip').hidden=!pair
 $('#ocrPeak').hidden=!pair
 $('#title-prior').parentNode.hidden=!!pair
 $('#title-ratio').textContent=pair?'需视觉转写的页数 (%)':'需识别页数占比 (%)'
 $('#title-extractRatio').parentNode.hidden=!pair
 for(const el of document.querySelectorAll('#flow button'))el.setAttribute('aria-pressed',Number(el.dataset.flow)===s.flow)
 $('#same').checked=!!s.same
 for(const k of ['scanModel','readModel']){
   const sel=$('#'+k)
   if(![...sel.options].some(o=>o.value===s[k]))s[k]='all'
   sel.disabled=k==='readModel'&&!!s.same
   sel.value=sel.disabled?s.scanModel:s[k]
 }
 const host=s.entry?$('#timeParams'):session?$('#session'):pair?$('#ocrPeak'):$('#sliders')
 if(peakSlider.parentNode!==host)host.insertBefore(peakSlider,host.querySelector('.tip'))
 $('#toolBasis').textContent=(s.months?'以下按每月次数填写，随周期累加。':'以下按本批累计次数填写。')+
  (pair?'额外输入按第二步模型计价。':'仅按量模型计算额外输入费。')
}
function toolText(row){
 const usage=toolUsage(s,db.tools)
 const parts=usage.lines.map(x=>x.name+' '+fmt(x.count)+' 次 × '+sym(x.currency)+x.prices[0]+' / 千次 = '+money(x.fee))
 if(usage.extra)parts.push('工具额外回传 '+fmt(usage.extra)+' Token · '+(row.rates||row.read?money(row.extraCost):'该方案不另计输入费'))
 return parts.length?'<p>'+parts.join('<br>')+'</p>':''
}
function stageInfo(x,n,title){
 const price=(count,rate)=>money(count*rate/1e6,x.currency)
 return `<div><strong>${title} · ${x.name}</strong>
 <p>${fmt(n)} 页 · 普通输入 ${fmt(x.input-x.cached)} Token（${price(x.input-x.cached,x.rates[0])}），缓存读取 ${fmt(x.cached)} Token（${price(x.cached,x.rates[2])}），输出 ${fmt(x.output)} Token（${price(x.output,x.rates[1])}）</p>
 <p>${rates(x)} · ${x.note}</p>${source(x.source)}</div>`
}
function renderPairs(u,list,period,tool){
 const best=list[0],rows=$('#sort').value==='down'?[...list].reverse():list
 const max=list.at(-1).cost||1
 const total=best.scan.input+best.scan.output+best.read.input+best.read.output+tool.extra
 const ties=list.filter(x=>x.cost===best.cost).length
 $('.stats').innerHTML=stat('ocr','PDF 总量',fmt(u.total)+' <em>页</em>','转写 '+fmt(u.pages)+' · 提取 '+fmt(u.reads))+
   stat('token','两步用量',tokens(total)+' <em>Tokens</em>','含工具额外输入 '+tokens(tool.extra))+
   stat('api',s.months?'最低'+period+'费':'本批最低费用',money(best.cost),ties>1?ties+' 组并列最低':'含独立工具费 '+money(tool.fee))
 $('#pairCount').textContent=list.length+' 种组合 · 两步总费用'
 $('#rows').innerHTML=rows.slice(0,expanded?rows.length:12).map(x=>{
   const part=m=>`<div class="name">${logo(m)}<div>${m.name}<small>${money(m.cost)}${stale(db.sources[m.source])?' · 价格待核验':''}</small></div></div>`
   return `<details class="row pair"><summary>${part(x.scan)}${part(x.read)}
   <div class="sum"><strong>${money(x.cost)}</strong><div class="track"><i style="width:${100*x.scan.cost/max}%"></i><i style="width:${100*x.read.cost/max}%"></i><i style="width:${100*(x.fee+x.extraCost)/max}%"></i></div></div>${icon('right')}</summary>
   <div class="breakdown">${stageInfo(x.scan,u.pages,'视觉转写')}${stageInfo(x.read,u.reads,'文本提取')}${toolText(x)}
   <p>合计 ${money(x.cost)} · 转写 ${money(x.scan.cost)} + 提取 ${money(x.read.cost)} + 工具及额外输入 ${money(x.fee+x.extraCost)}</p></div></details>`
 }).join('')
 $('#showAll').hidden=expanded||rows.length<=12
 $('#showAll').textContent='查看全部 '+rows.length+' 种组合'
 $('#note').textContent='蓝色为转写，绿色为提取，橙色为工具及额外输入。各模型按相同 Token 用量比较，实际分词和图片计量会有差异。按标准 API 价，1 USD ≈ '+s.rate+' CNY。'
}

const nightLabel='小米夜间用量占比'
$('#nightPanel').innerHTML=`<div class="slider"><label for="night">${nightLabel}<span>${number('night',nightLabel)} %</span></label><input type="range" min="0" max="100" data-range="night" aria-label="小米夜间用量占比滑块"></div>
 <p class="tip">北京时间 0–8 点，小米个人月包按 0.8 倍扣 Credits。按量 API 不享受此折扣。</p>`
for(const key of ['compareApi','comparePlan']){
 $('#'+key).onchange=e=>{s[key]=e.target.value;render()}
}
function fillSelect(key,items,selected){
 const node=$('#'+key)
 const signature=items.map(x=>x.id).join(',')
 if(node.dataset.options!==signature){
   node.replaceChildren(...items.map(x=>new Option(x.name,x.id)))
   node.dataset.options=signature
 }
 node.value=selected
}
function comparisonBill(row,other,label){
 const width=row.cost/Math.max(row.cost,other.cost,0.00001)*100
 return `<div class="bill">${logo(row)}<strong>${money(row.cost)}</strong><small>${label}</small></div>
 <div class="track"><div style="width:${width}%"></div></div>`
}
$('#measure').innerHTML=Object.entries({...meters,actualTasks:'完成任务数'}).map(([k,v])=>
 '<label>实测每月'+v+'（0 表示未知）'+number(k,v)+'</label>').join('')
$('#glmParams').innerHTML='<div class="ocr-fields"><label>智谱高峰占比 (%)'+number('glmPeak','智谱高峰占比')+'</label><label>套餐 MCP 次数 / 月'+number('mcp','套餐 MCP 次数')+'</label></div><p class="tip">周一至周五 14–18 点为高峰，其他时段模型扣分减半。MCP 每次扣 1.2 分，API 端如需同等工具请另填，避免重复计费。</p><label id="promoOption"><input id="promo" type="checkbox">模拟 Flash 限时半价（至 2026-12-24，假设全部在活动期完成）</label>'
$('#promo').onchange=e=>{s.promo=Number(e.target.checked);render()}
function quotaAmount(n){
 return n>=1e8?fmt(+(n/1e8).toFixed(3))+' 亿':fmt(+n.toFixed(3))
}
function unitCost(fee,q,pct){
 const v=effective(fee,q,pct)
 return v===null?'—':money(v)
}
function planRule(plan){
 const {q,type}=plan
 if(q.measured)return q.method+'。'+(q.estimate?q.estimate.detail+' <a href="'+q.estimate.url+'" target="_blank" rel="noopener">估值来源 ↗</a>':'仅按个人样本的周或月比例判断。')
 if(type==='credit')return '普通输入 / 缓存读取 / 输出每 Token 各扣 '+q.rates.join(' / ')+' Credits。夜间占 '+s.night+'%，<a target="_blank" rel="noopener" href="https://mimo.mi.com/docs/zh-CN/quick-start/faq/token-plan/Usage%26Quota">夜间按 0.8 倍 ↗</a>。混用假设用尽后手动切回同款 API，保持用量结构不变。'
 if(type==='points')return '普通输入 / 缓存读取 / 输出每万 Token 各扣 '+q.rates.join(' / ')+' 积分。高峰占 '+s.glmPeak+'%，其余时段模型半价。搜索、网页读取和开源仓库 MCP 每次 1.2 积分，已计 '+fmt(s.mcp)+' 次。视觉理解按 Flash 扣减。'+(q.sale?'已按限时半价模拟全部 Flash 用量。':'按常规系数。')+' 30 天额度按周额 × 30 ÷ 7 估算，实际按周刷新。'
 if(type==='go')return 'OpenCode 内部扣费按每百万普通输入 / 缓存读取 / 输出 $'+q.rates.join(' / $')+' 估算。'+(q.model.startsWith('ds')?'工作日北京时间 9–12、14–18 点按双倍扣，沿用高峰比例 '+s.peak+'%。':'')+'只模拟单模型短上下文，未计缓存写入溢价。余额续用走 <a href="https://opencode.ai/docs/console/models/" target="_blank" rel="noopener">Console 按量价 ↗</a>，不含充值手续费。'
 if(type==='calls')return '每个工作单位按 '+s.calls+' 次模型请求，实际会受任务复杂度、模型和路由影响。'
 if(type==='meter')return '请按同样工作量在厂商账单实际消耗的额度填写。没有提供时仅对比基础费。'
 return '厂商未给固定 Token 数。请参考实际用量面板和重置时间。'
}
const tokenControls=usageControls($('#tokenControls'),'tokenFill',patch=>{
 if(patch.customMix===0)s.fromDirect=0
 Object.assign(s,patch)
 if(patch.customMix!==undefined)syncScene()
 render()
})
$('#usedPlan').onchange=e=>{s.comparePlan=e.target.value;render()}
$('#tokenResult').onclick=e=>{if(e.target.id==='jumpPlans')$('#alternatives').scrollIntoView({block:'start'})}
$('#usedModel').onchange=e=>{s.compareApi=e.target.value;render()}
function renderComparison(list){
 const comparison=compareCosts(s,list)
 $('#comparison').hidden=$('#nightPanel').hidden=!comparison
 if(!comparison)return
 const {api,plan,quota,matched,difference,parity,capacity,mixedCost}=comparison
 const {q,type,uncertain,bill}=plan
 $('#billingMode').hidden=s.months<=1
 $('#prepay').checked=!!s.prepay
 $('#series').dataset.family=plan.source==='opro'?'plus':plan.source
 const method=({1:'月付',3:'季付',6:'半年付',12:'年付'})[bill.term]
 const coding=s.scene==='code'&&!s.entry
 const cycle={1:'月度',3:'季度',6:'半年',12:'全年'}[s.months]
 const plans=db.items.filter(x=>list.some(row=>row.kind==='sub'&&row.id===x.id))
 fillSelect('comparePlan',plans,plan.id)
 fillSelect('compareApi',choices.read,api.id)
 for(const k of Object.keys(meters))$('#'+k).closest('label').hidden=plan.source!==k
 $('#actualTasks').closest('label').hidden=type!=='dynamic'
 $('#glmParams').hidden=type!=='points'
 $('#promoOption').hidden=!flashSale()||s.months>1||q.model!=='glm1'
 $('#promo').checked=!!s.promo
 const noQuota=!!plan.reason
 $('#scope').textContent=uncertain?'仅比基础费':matched?'同模型对比':'跨模型预算'
 $('#planBill').innerHTML=comparisonBill(plan,api,noQuota||uncertain?'仅基础费':s.months?cycle:'一个月')
 $('#apiBill').innerHTML=comparisonBill(api,plan,s.months?cycle:'本次用量')
 const saving=Math.abs(difference)
 const summary=noQuota?'预计超出'+plan.reason+'额度':uncertain?'额度需核对实际账单':saving<1e-8?'两者费用持平':
   (difference>0?'套餐':'API')+' 少花 '+money(saving)
 const unit=coding?(s.pace?' 开发小时 / 天':' 项任务 / 天'):' 倍当前用量'
 const formatPoint=v=>v>0&&v<0.01?'不足 0.01':fmt(+v.toFixed(2))
 let cross=parity===null?'当前没有可变的 API 用量':parity===0?'额外输入已达到套餐基础价':
   '基础费持平点约为 '+formatPoint(parity)+unit
 if(capacity!==null){
   const limit=coding?fmt(Math.floor(capacity+1e-9)):formatPoint(capacity)
   cross+='，套餐约可覆盖 '+limit+unit
   if(parity!==null&&parity>capacity+1e-8)cross+='。达到持平点前已超额'
 }
 if(plan.id==='free0')cross='免费档没有订阅费，实际能否完成取决于账号限额'
 let detail=''
 if(noQuota){
   detail=mixedCost===null?'仅列套餐基础费，未含超额后的追加费用。':
    '若用完后手动切回同模型 API，合计约 '+money(mixedCost)+'。'+
    (Math.abs(mixedCost-api.cost)<1e-8?'与纯 API 持平。':(mixedCost<api.cost?'混用':'纯 API')+' 少花 '+money(Math.abs(mixedCost-api.cost))+'。')
 }
 const scope=q.measured?q.method+' · '+(q.modelName||'同档样本'):q.modelName?'套餐按 '+q.modelName+' 估算'+(matched?'':'，与所选 API 仅比价格'):q.terms
 const review=[...new Set([api.source,plan.source])].filter(key=>stale(db.sources[key]))
 const warning=review.length?review.map(key=>db.sources[key].title).join('、')+' 价格待核验':''
 $('#verdict').innerHTML=`<div class="outcome ${noQuota||uncertain?'exceeded':''}"><b>${summary}</b>
 <span>${scope}</span></div>${detail?'<p>'+detail+'</p>':''}<p>${cross}。</p>
 <p>${plan.note}</p>
 ${s.months>1?'<p>'+method+' × '+(s.months/bill.term)+'，每期 '+sym(plan.currency)+fmt(bill.upfront)+(bill.saved>0?'，比按月累计省 '+sym(plan.currency)+fmt(bill.saved):'')+'。'+(type==='credit'&&bill.term===12?'全年额度按月均摊。':'')+'</p>':''}
 ${isChatGPT(plan)?'<p>本页仅比基础费与独立 API。'+(grants(db)[plan.id]?'符合条件可另领每月最多 $'+grants(db)[plan.id]+' 的 API 赠额。':'')+'<button id="cgMore">比较 ChatGPT 各档与赠额 →</button></p>':''}
 ${api.source==='zai'?'<p>右侧为 Z.ai 国际 API 美元价，按当前汇率折算。</p>':''}
 ${type==='points'&&s.mcp?'<p class="warn">套餐已扣 MCP 积分，API 端未自动加等效服务费。</p>':''}
 ${q.modelName?'<p>'+q.terms+'。切换右侧 API 可联动已收录的对应型号。</p>':''}
 ${!coding?'<p>汇总 Token 无法判断短时限额。仅供预算参考，实际任务需符合套餐使用范围。</p>':''}
 ${warning?'<p class="warn">'+warning+'</p>':''}`
 const suffix=q.measured?'%':{go:' 美元',points:' 积分',calls:' 次',credit:' Credits',meter:plan.source==='afp'?' AFP':' Credits'}[type]
 $('#quotas').innerHTML=quota.map(({label,used,cap})=>{
   const percent=100*used/cap
   return `<div class="quota ${used>cap?'over':''}"><div><span>${label}</span>
   <span>${q.measured?quotaAmount(percent)+'%':quotaAmount(used)+' / '+quotaAmount(cap)+suffix}</span></div>
   <div class="track"><div style="width:${Math.min(percent,100)}%"></div></div></div>`
 }).join('')
 const monthlyFee=(plan.cost-plan.fee)/(s.months||1)
 $('#compareExact').textContent=s.withPlans?'收起同量对比 ↑':'用这批 Token 比较其他套餐 ↓'
 if(s.withPlans){
   const u=directUsageOrHabit()
   const total=u.input+u.output
   const q=plan.q
   compareAlternatives({...s,week:0,singleWeek:0},{
     input:u.input,hit:u.input?u.cached/u.input:0,out:total?u.output/total:0,result:{tokens:total},
     row:{...plan,q,type:plan.type},selected:true
   })
 }
 $('#usePlan').hidden=!sourceModels({...plan,kind:plan.type},db.rates).length
 $('#usePlan').dataset.id=plan.id
 $('#usePlan').dataset.model=q.model||''
 $('#usePlan').dataset.fill=plan.base===undefined?'':Math.min(100,Math.round(plan.base/q.total*10000)/100)
 const pct=100*plan.used/q.total
 const actual=plan.used===undefined||noQuota?null:pct
 $('#economics').innerHTML=q.total?`<b>每${q.label}成本</b> · 基础月费 ${money(monthlyFee)}，未用满仍全额收取${type==='points'?'（按 30 天折算）':''}
 <div class="costCells">${[25,50,100,actual].map((p,i)=>'<div><small>'+(i===3?'当前'+(p===null?'': ' '+formatPoint(p)+'%'):'用 '+p+'%')+'</small><strong>'+unitCost(monthlyFee,q,p)+'</strong></div>').join('')}</div>`:
 '额度随任务变化。'+(s.actualTasks?'按每月实际完成 '+fmt(s.actualTasks)+' 项，每项分摊 '+money(monthlyFee/s.actualTasks)+'。':'填写实测月任务数可算每项成本。')
 if(capacity>=1&&coding){
   const tasks=Math.floor(capacity)*s.days
   const avg=n=>(monthlyFee/n).toLocaleString('zh-CN',{maximumSignificantDigits:4})
   $('#economics').innerHTML+='<p>按当前强度，每月约可覆盖 '+fmt(Math.floor(capacity)*s.days)+(s.pace?' 开发小时':' 项任务')+'。按此用量的一半计算，每单位约 '+sym(s.currency)+avg(tasks/2)+'，用满约 '+sym(s.currency)+avg(tasks)+'。仅摊基础费。</p>'
 }
 const factor=s.currency==='CNY'?1:s.rate
 const apiCurrency=api.currency==='CNY'?1:s.rate
 const converted=api.parts.map(v=>money(v*apiCurrency/factor))
 $('#comparisonNotes').innerHTML=`<p>套餐基础费 ${money(plan.cost-plan.fee)}，按${method}价格估算。API 普通输入 ${converted[0]} + 缓存读取 ${converted[2]} + 输出 ${converted[1]} + 额外输入 ${money(api.extraCost)}。两边另计相同的独立工具费 ${money(api.fee)}。</p>
 <p>${planRule(plan)} 估算持平点时固定工具次数和额外回传。按日均匀使用、最忙一周连续使用至多 7 天估算，集中使用可能提前超额。</p>
 <p>按厂商允许的个人使用范围估算，不覆盖后端服务或批处理。未计首月优惠或已有余额。</p>
 <p>${source(plan.source)}<br>${source(api.source)}</p>`
}

$('#levels').onclick=e=>{
 const n=Number(e.target.closest('button')?.dataset.level)
 if(n){Object.assign(s,changeLevel(s,n));sync()}
}
const glmField=$('#glmPeak').closest('label')
const daysSlider=$('#days').closest('.slider')
function syncScene(){
 const direct=s.entry===1,reverse=s.entry===2
 const ocr=!s.entry&&s.scene==='ocr'
 const session=!s.entry&&s.scene==='dsh'
 for(const el of document.querySelectorAll('[data-entry]'))el.setAttribute('aria-pressed',Number(el.dataset.entry)===s.entry)
 for(const el of document.querySelectorAll('[data-split]'))el.setAttribute('aria-pressed',Number(el.dataset.split)===s.split)
 $('#manual').hidden=!direct
 $('#rawFields').hidden=!!s.split
 $('#splitFields').hidden=!s.split
 $('#directTitle').textContent=(s.months?'每月':'本次')+' Token 用量'
 $('#habitCache').hidden=!!s.entry||ocr||session
 $('#cacheStudy').hidden=s.scene!=='code'||direct||reverse&&(s.customMix||s.fromDirect)
 $('#cacheStudy summary').textContent='命中率 '+s.cache+'% · 查看研究与适用场景'
 $('#timeParams').hidden=!s.entry
 $('#reverse').hidden=!reverse
 $('#reversePeak').hidden=true
 const glmHost=reverse?$('#reversePeak'):$('#glmParams .ocr-fields')
 if(glmField.parentNode!==glmHost)glmHost.prepend(glmField)
 $('#months').hidden=reverse
 $('#toolPanel').hidden=reverse
 const task=tasks[s.scene],code=s.scene==='code'&&s.pace
 $('#intensity').hidden=!task||direct||ocr&&!s.flow||reverse&&(s.customMix||s.fromDirect)
 if(task){
   if($('#levels').dataset.scene!==s.scene){
     $('#levels').dataset.scene=s.scene
     $('#levels').innerHTML=task.levels.map(([label],i)=>'<button data-level="'+(i+1)+'"><small>'+['轻量','常规','高强度'][i]+'</small>'+label+'</button>').join('')
   }
   for(const b of document.querySelectorAll('[data-level]'))b.setAttribute('aria-pressed',+b.dataset.level===s.pace)
 }
 $('#asks').closest('.slider').hidden=!!code
 $('#hours').closest('.slider').hidden=s.scene!=='code'
 const daily=task?.daily&&!code?task.daily:'每日任务量'
 const askLabel=$('#asks').closest('label')
 askLabel.firstChild.nodeValue=daily
 askLabel.querySelector('span').lastChild.nodeValue=' '+(code?'项':task?.unit||'项')
 $('#asks').setAttribute('aria-label',daily)
 $('[data-range=asks]').setAttribute('aria-label',daily+'滑块')
 $('#hours').closest('label').firstChild.nodeValue=code?'每天开发时长':'每天使用时长'
 $('#calls').closest('label').firstChild.nodeValue=code?'每小时模型调用次数':s.scene==='write'?'每篇生成与修改轮次':'每项任务调用次数'
 $('#habitNote').textContent=direct?'场景只作标注，切换不会修改已填用量。初始数字为示例。':reverse?
   (s.fromDirect||s.customMix?'沿用已填的输入输出和缓存比例。':'按所选场景估算输入输出和缓存比例，可在换算区调整。'):
   ocr?(s.flow?'每页先转写再提取，默认缓存命中率分别为 '+s.scanCache+'% 和 '+s.readCache+'%，可在高级参数调整。':'按识别页数计费。'):session?'从会话明细计算总量和命中率。':
   (code?'每开发小时':'每项任务')+s.calls+' 次调用，每次输入 '+fmt(s.input)+'、输出 '+fmt(s.output)+' Token。强度与缓存命中率为示例，可手动调整。'
 if(direct){
   const {input,cached,output}=directUsage(s)
   $('#manualTip').textContent=(s.split?'三项互不重叠，输入总量已含缓存时请先扣除缓存。':'总量包含未缓存输入、缓存读取和输出。')+
    '当前合计 '+fmt(input+output)+' Token，缓存读取 '+fmt(cached)+'。'
 }
 $('.result h2').textContent=reverse?'额度换算':direct?'账单估算':'费用预估'
 syncPipeline(ocr)
 $('#once').hidden=!(ocr||session||direct)
 $('#once').textContent=session?'本次会话':'本批任务'
 $('#ocrPanel').hidden=!ocr
 $('#sliders').hidden=ocr||session||!!s.entry
 for(const el of document.querySelectorAll('#basis button')) el.setAttribute('aria-pressed',Number(el.dataset.mode)===s.byTotal)
 $('#title-totalPages').textContent=s.months?'每天总页数':'本批总页数'
 $('#title-totalPages').parentNode.hidden=!s.byTotal
 $('#title-files').parentNode.hidden=$('#title-pages').parentNode.hidden=!!s.byTotal
 $('#title-files').textContent=s.months?'每天 PDF 份数':'本批 PDF 份数'
 $('#title-prior').textContent=s.months?'Google 每月其他用量（页）':'Google 本月已用页数'
 const anchor=ocr&&s.months?$('#title-pages').parentNode:$('#asks').closest('.slider')
 if(anchor.nextElementSibling!==daysSlider) anchor.after(daysSlider)
 for(const label of document.querySelectorAll('.fields > label')) label.hidden=(ocr||session||!!s.entry)&&!label.contains($('#rate'))
 $('.fields .tip').hidden=ocr||session||!!s.entry
}
$('#scenes').innerHTML=Object.entries(scenes).map(([k,o])=>`<button data-scene="${k}">${icon(k)}${o.label}</button>`).join('')
$('#tabs').innerHTML=Object.entries(kinds).map(([k,title])=>`<button data-tab="${k}">${title}</button>`).join('')
$('#share').innerHTML=icon('link')
$('#github').innerHTML=icon('github')
$('#usageTitle').insertAdjacentHTML('afterbegin',icon('sliders'))
$('#reset').insertAdjacentHTML('afterbegin',icon('reset'))
function stale(src){return src.termReview||src.status==='review'||Date.now()-Date.parse(src.verified+'T00:00:00+08:00')>3*864e5}
const pending=Object.values(db.sources).filter(stale).length
$('#stamp').textContent=db.checked+' 已检查'+(pending?' · '+pending+' 项待核验':'')
$('#stamp').classList.toggle('warn',!!pending)
$('#prepay').onchange=e=>{s.prepay=Number(e.target.checked);render()}
function sync(){
 syncScene()
 for(const el of document.querySelectorAll('[data-field]')) if(el!==document.activeElement) el.value=s[el.dataset.field]
 for(const el of document.querySelectorAll('[data-range]')){
   el.value=s[el.dataset.range]
   el.style.setProperty('--p',100*(el.value-el.min)/(el.max-el.min)+'%')
 }
 for(const el of document.querySelectorAll('[data-scene]')) el.setAttribute('aria-pressed',el.dataset.scene===s.scene)
 for(const k of ['months','currency']) $('#'+k).value=s[k]
 render()
}
function stat(iconName,title,value,caption){
 return `<div class="card stat"><div><i>${icon(iconName)}</i>${title}</div><strong>${value}</strong><small>${caption}</small></div>`
}
function ocrStats(u,list,period){
 const first=list[0]
 const free=list.find(x=>x.source==='vision')?.free||0
 return stat('ocr','待识别页数',fmt(u.pages)+' <em>页</em>',(s.byTotal?'':fmt(u.files)+' 份 PDF · ')+'共 '+fmt(u.total)+' 页')+
 stat('api',s.months?'最低'+period+'费':'本批最低费用',money(first.cost),u.pages?first.name:'无需调用 OCR')+
 stat('card','Google 免费用量',fmt(free*u.cycles)+' <em>页</em>','本次用量中可抵扣的页数')
}
function directUsageOrHabit(){
 return s.entry===1?directUsage(s):habitUsage(s)
}
$('#compareExact').onclick=()=>{
 s.withPlans=Number(!s.withPlans)
 render()
 if(s.withPlans)$('#alternatives').scrollIntoView({block:'start'})
}
const compareAlternatives=crossUI(db,patch=>{Object.assign(s,patch);render()},logo,source)
function renderReverse(){
 const quote=reverseQuote(s,db.items,db.rates)
 const {plans,options,model,row,result:r,input,hit,out,list,selected}=quote
 compareAlternatives(s,quote)
 const {q}=row
 const period=s.week?'本周':'本月'
 fillSelect('usedPlan',plans.map(x=>{
   const suffix={plus:'Codex',opro:'Codex',obiz:'Codex',kim:'Kimi Code',pro:'Claude Code',cteam:'Claude Code'}[x.source]
   return suffix?{...x,name:x.name+' · '+suffix}:x
 }),row.id)
 fillSelect('usedModel',options,model.id)
 tokenControls(s,[row])
 $('#nightPanel').hidden=false
 $('#timeParams').hidden=false
 $('#reversePeak').hidden=false
 $('#comparison').hidden=$('.stats').hidden=$('#tabs').hidden=true
 $('.filters').classList.remove('pdf')
 $('.tablehead').hidden=$('.pairHeader').hidden=$('#pairCount').hidden=$('#showAll').hidden=true
 $('.board').hidden=!selected
 const unit=q.measured?'%':row.source==='cop'?' AI Credits':{points:' 积分',go:' 美元额度'}[row.type]||' Credits'
 const amount=n=>volume(n)+unit
 const base=!s.week?(q.caps[1]&&!q.caps[2]?'30 天折算':'月额度'):q.caps[1]?'周额度':s.singleWeek?'月额度':'周预算'
 const heading=`<div class="tokenBasis">${scenes[s.scene].label} · ${base}已用 ${q.measured?s.fill+'%':amount(r.used)+' / '+amount(r.budget)+' · '+s.fill+'%'}</div>`
 if(!selected){
   $('#tokenResult').innerHTML=q.estimate?'<p class="tip">当前比例下估算扣量为零，无法反推总量。请调整缓存或输出占比，或填写实测值。</p>':q.measured?'<p class="tip">该档没有固定 Token 额度。填写上方实测样本后即可换算，并与其他厂商比较。</p>':heading+'<p class="tip">百炼不同模型的扣费比例不同。请展开上方账单，填入所选模型同一批调用的 Credits 和总 Token，再估算裸 API 费用。</p>'
   $('#rows').replaceChildren()
   return
 }
 const actual=selected.cost
 const factor=(model.currency==='USD'?s.rate:1)/(s.currency==='USD'?s.rate:1)
 const normal=money(input*(1-hit)*selected.rates[0]*factor/1e6)
 const cache=money(input*hit*(selected.rates[2]??selected.rates[0])*factor/1e6)
 const output=money(selected.parts[1]*factor)
 const over=s.week&&!s.singleWeek&&r.used>q.total*7/30+1e-6
 const delta=actual-r.fee
 const decision=over?'每周都这样用会超出月额度，无法按此速度持续使用。':
   Math.abs(delta)<1e-6?'两者费用持平':(delta>0?'套餐':'裸 API')+' 少花 '+money(Math.abs(delta))
 const origin=q.measured?q.method+'，仅供相似模型和用法参考。':row.source==='atp'?'按账单样本换算，请确保样本与所选模型和比例一致。':''
 const cap=row.bill.term>1?row.bill.term+' 个月预付，按月均成本计算。':''
 const note=selected.rates[2]===null?'此 API 未列缓存价，缓存按普通输入计费。':''
 const share=s.week&&!s.singleWeek?'周分摊':'月均费'
 const apiUnit=r.tokens?actual*1e6/r.tokens:null
 const unitText=r.tokens?'每百万 Token · 裸 API '+price(apiUnit,s)+' · 套餐 '+price(r.unit,s):'零用量无单价，订阅费照收。'
 const parity=r.parity&&r.parity<=100&&!over?' · 用到约 '+fmt(+r.parity.toFixed(2))+'% 持平':''
 const detail=(title,count,cost)=>`<div><span>${title}</span><b>${fmt(Math.round(count))}</b><small>${cost}</small></div>`
 $('#tokenResult').innerHTML=heading+`
 <div class="rawQuote"><div>${period}裸 API 费用<strong>${money(actual)}</strong><small>${model.name}</small></div>
 <div>折算 Token<strong>${volume(r.tokens)}</strong><small>输入缓存命中 ${fmt(+(hit*100).toFixed(2))}%</small></div>
 <div>套餐${share}<strong>${money(r.fee)}</strong><small>${s.week&&!s.singleWeek?'月均 '+money(row.monthly):'用满每百万 '+price(r.full,s)}</small></div></div>
 <div class="rawDecision">${decision} <button id="jumpPlans">同量比套餐 ↓</button></div><div class="tip">${unitText}${parity}</div>
 <div class="rawParts">${detail('普通输入',input*(1-hit),normal)}${detail('缓存读取',input*hit,cache)}${detail('输出',r.tokens*out,output)}</div>
 <p class="tip">${origin}${note}${cap}按模型 Token 结算，不含独立工具费。${s.week&&!s.singleWeek?'周分摊按月费的 7/30 计算。':''}短时限额与实际分词可能影响结果。</p>
 <div class="tierSources">${source(row.source)}<br>${source(model.source)}</div>`
 $('#tabs').hidden=true
 $('#apiHeading').hidden=false
 $('#apiHeading').textContent='相同 Token 用量的裸 API 费用'
 $('.tablehead').hidden=false
 $('#costhead').textContent=period+'总价'
 const max=list.at(-1).cost||1
 if($('#sort').value==='down')list.reverse()
 $('#rows').innerHTML=list.map(x=>{
   const fx=(x.currency==='USD'?s.rate:1)/(s.currency==='USD'?s.rate:1)
   const [a,b,c]=x.parts.map(n=>money(n*fx))
   return `<details class="row api"><summary><div class="name">${logo(x)}<div>${x.name}${x.id===model.id?'<small>所选模型</small>':''}${stale(db.sources[x.source])?'<small class="warn">待核验</small>':''}</div></div><span><b>API 按量</b></span><div class="track"><div style="width:${100*x.cost/max}%"></div></div><strong>${money(x.cost)}</strong>${icon('right')}</summary>
    <div class="breakdown"><p>${rates(x)}</p><p>普通输入 ${a} + 缓存读取 ${c} + 输出 ${b}</p>${source(x.source)}</div></details>`
 }).join('')
 $('#note').textContent='所有模型都按上方同一批 Token 估价。没有缓存价时按普通输入计费。所需能力、模型分词与长上下文费率可能不同。'
}
function render(){
 $('#alternatives').hidden=s.entry!==2
 $('#apiHeading').hidden=true
 if(s.entry===2)return renderReverse()
 $('.stats').hidden=$('.board').hidden=false
 const u=usage(s), list=estimate(s,db.items,db.tools)
 const direct=s.entry===1,ocr=!direct&&s.scene==='ocr'
 const period={0:'本批',1:'月',3:'季度',6:'半年',12:'年'}[s.months]
 const pair=!!(ocr&&s.flow), tool=toolUsage(s,db.tools)
 $('#toolSubtotal').textContent=tool.fee?' + '+money(tool.fee):''
 $('#tabs').hidden=ocr
 $('.filters').classList.toggle('pdf',ocr&&!pair)
 $('.tablehead').hidden=pair
 $('.pairHeader').hidden=$('#pairCount').hidden=!pair
 $('#showAll').hidden=true
 renderComparison(list)
 if(pair){tab='all';return renderPairs(u,list,period,tool)}
 const plan=ocr||direct||s.scene==='dsh'?null:list.find(x=>x.kind==='sub'&&!team(x)&&!x.reason&&!x.uncertain)
 if(ocr){
   $('.stats').innerHTML=ocrStats(u,list,period)
 }else{
   const first=list.find(x=>x.kind==='api')
   const ties=list.filter(x=>x.kind==='api'&&x.cost===first.cost).length
   const last=plan?stat('card','额度内最低月费'.replace('月',period),money(plan.cost),plan.name+' · '+(plan.q.method||'估算额度内')):
     direct||s.scene==='dsh'?stat('card','输入缓存命中率',(u.input?100*u.cached/u.input:0).toFixed(2)+'%',scenes[s.scene].label+' · '+(direct?'手填 Token':'会话明细')):
   stat('card','输入缓存命中率',s.cache+'%',fmt(u.calls)+' 次模型调用')
   $('.stats').innerHTML=stat('token',direct?scenes[s.scene].label+' · '+(s.months?period:'本次'):s.scene==='dsh'&&!s.months?'会话总用量':'预计'+period+'用量',tokens(u.input+u.output+tool.extra)+' <em>Tokens</em>','输入 '+tokens(u.input+tool.extra)+' · 输出 '+tokens(u.output))+
   stat('api',direct&&!s.months?'本次最低 API 费':s.scene==='dsh'&&!s.months?'最低会话费用':'最低 API '+period+'费',money(first.cost),first.name+(ties>1?' 等 '+ties+' 款并列':''))+last
 }
 $('#costhead').textContent=s.months?'预估'+period+'费':'本批费用'
 if(ocr) tab='all'
 for(const el of document.querySelectorAll('[data-tab]')){
   const k=el.dataset.tab
   el.hidden=k!=='all'&&!list.some(x=>x.kind===k)
   if(el.hidden&&tab===k)tab='all'
 }
 for(const el of document.querySelectorAll('[data-tab]')) el.setAttribute('aria-pressed',tab===el.dataset.tab)
 const rows=list.filter(x=>tab==='all'||x.kind===tab)
 if($('#sort').value==='down')rows.sort((a,b)=>Number(!!a.reason)-Number(!!b.reason)||b.cost-a.cost)
 const max=Math.max(...rows.map(x=>x.cost))||1
 $('#rows').innerHTML=rows.map(x=>{
   const info=ocr?sym(x.currency)+x.prices[0]+' / 千页'+(x.source==='vision'?' · 阶梯价':''):x.kind==='api'?'':x.reason?'预计超出'+x.reason+'额度':x.uncertain?'仅基础费 · 额度待确认':(x.q.method||x.q.modelName||'')+' 预计额度内'
   return `<details class="row ${x.kind}"><summary><div class="name">${logo(x)}<div>${x.name}${info?'<small class="'+(x.reason?'warn':'')+'">'+info+'</small>':''}${stale(db.sources[x.source])?'<small class="warn">价格待核验</small>':''}</div></div><span><b>${kinds[x.kind]}</b></span><div class="track"><div style="width:${x.cost/max*100}%"></div></div><strong>${money(x.cost)}</strong>${icon('right')}</summary><div class="breakdown">${breakdown(x,u,plan)}</div></details>`
 }).join('')
 if(direct||s.scene==='dsh'){
   $('#note').textContent=scenes[s.scene].label+' · 按已填 Token 对比公开 API 单价与按 Token 扣减的订阅。超额月包只列基础价。仅对比同等用量，不代表第三方渠道或套餐实扣。含独立工具费 '+money(tool.fee)+'。长上下文、缓存写入与其他附加费未另计。'
   return
 }
 $('#note').textContent=ocr?'按实际送识别的页数估算，点击方案查看分档单价。未含存储、传输和后续模型处理费。1 USD ≈ '+s.rate+' CNY。':'点击方案查看单价与明细。'+(s.prepay&&s.months>1?'优先优惠预付':'按月累计')+'，超额套餐置底，仅列基础费用。1 USD ≈ '+s.rate+' CNY（可在高级参数修改）。'
}
function source(id){
 const src=db.sources[id]
 return `<a href="${src.url}" target="_blank" rel="noopener noreferrer">${src.title} ↗</a> ${src.rules?'<a target="_blank" rel="noopener" href="'+src.rules+'">额度规则 ↗</a>':''} · ${src.verified} ${stale(src)?'上次核验，待复查':src.status==='manual'?'人工核验':'自动核验'}${src.termReview?' · 预付价待复查':''}`
}
function rates(x){
 const price=p=>p.map(v=>v===null?'未计折扣':sym(x.currency)+v).join(' / ')
 if(x.kind==='ocr')return x.source==='vision'?
   '每月前 1,000 页免费。第 1,001 至 500 万页每千页 $'+x.prices[0]+'，超出部分每千页 $'+x.prices[1]+'。':
   '每千页 '+sym(x.currency)+x.prices[0]+'，按页折算。'
 if(x.kind==='sub')return sym(x.currency)+x.prices[0]+' / 月'+Object.entries(availableTerms(x)).map(([n,v])=>' · '+n+' 个月 '+sym(x.currency)+fmt(v)).join('')+' · '+x.q.terms+(x.q.modelName?' · '+x.q.modelName:'')
 if(x.kind==='api')return '每百万 Token（输入 / 输出 / 缓存读取）<br>'+(x.offpeak?'高峰 '+price(x.prices)+'<br>空闲 '+price(x.offpeak):price(x.prices))

}
function breakdown(x,u,plan){
 let text
 if(x.kind==='ocr'){
   const split=x.source==='vision'?'免费 '+fmt(x.free)+' 页，常规 '+fmt(x.normal)+' 页，超 500 万档 '+fmt(x.high)+' 页':fmt(x.normal)+' 页 × '+sym(x.currency)+x.prices[0]+' ÷ 1,000'
   text=(s.months?'每月':'本批')+split+'。'+(s.months?'共 '+s.months+' 个月，':'')+'合计 '+money(x.original,x.currency)+'。'
 }else if(x.parts){
   const [i,o,c]=x.parts.map(n=>money(n,x.currency))
   text='普通输入 '+i+' + 输出 '+o+' + 缓存读取 '+c+' ≈ '+money(x.original,x.currency)
   if(x.offpeak)text+='（高峰占 '+s.peak+'%）'
   if(plan&&!s.entry&&x.original>0&&s.scene!=='code'){
     const threshold=Math.max(0,plan.cost-plan.fee-x.extraCost)/(x.cost-x.fee-x.extraCost)*s.asks
     text+='<br>其余参数不变，每天约 '+fmt(+threshold.toFixed(2))+' 项任务时，API 费用与 '+plan.name+' 基础月费相当。仅比较金额，需另查套餐额度和可用模型。'
   }
 }else{
   text=(x.bill.term>1?'按 '+x.bill.term+' 个月预付，每期 '+sym(x.currency)+fmt(x.bill.upfront)+'。':'')+planRule(x)
   if(x.q.measured)text+=' 月均额度预计用掉 '+quotaAmount(x.used*100/x.q.total)+'%。'
   else if(x.used!==undefined)text+=' 每月预计消耗 '+quotaAmount(x.used)+' '+({go:'美元额度',points:'积分',calls:'次请求'}[x.type]||(x.source==='afp'?'AFP':'Credits'))+'。'
   if(x.reason)text+=' 预计超额，仅列基础费。'
 }
 return `<p>${x.note}</p><p>${rates(x)}</p><p>${text}</p>${toolText(x)}${source(x.source)}`
}
document.addEventListener('input',e=>{
 const k=e.target.dataset.range||e.target.dataset.field
 if(!k||!e.target.validity.valid||!e.target.value)return
 s[k]=Number(e.target.value)
 if(k==='hours'&&s.pace&&s.scene==='code')s.asks=s.loadHours=s.hours
 sync()
})
document.addEventListener('focusout',e=>{
 if(e.target.dataset.field)e.target.value=s[e.target.dataset.field]
})
$('#basis').onclick=e=>{
 if(!e.target.hasAttribute('data-mode'))return
 const mode=Number(e.target.dataset.mode)
 if(mode&&!s.byTotal)s.totalPages=Math.min(limits.totalPages[1],s.files*s.pages)
 s.byTotal=mode
 sync()
}
function switchEntry(entry){
 if(entry===s.entry)return
 if(entry===1)s.customMix=0
 if(entry===2){
   s.fromDirect=Number(s.entry===1)
   s.customMix=0
 }
 if(!entry&&!s.months&&!['dsh','ocr'].includes(s.scene))s.months=1
 s.entry=entry
 tab='all'
 sync()
}
$('#entry').onclick=e=>{
 const el=e.target.closest('[data-entry]')
 if(el)switchEntry(Number(el.dataset.entry))
}
$('#usePlan').onclick=e=>{
 const {id,fill,model}=e.currentTarget.dataset
 if(model)s.compareApi=model
 s.comparePlan=id
 if(fill!=='')Object.assign(s,{fill:Number(fill),week:0})
 switchEntry(2)
 $('#reverse').scrollIntoView({block:'start'})
}
$('#directMode').onclick=e=>{
 const split=Number(e.target.dataset.split)
 if(!Number.isInteger(split)||split===s.split)return
 const converted=directFields(directUsage(s))
 if(split){
   if(s.rawTotal>1e12&&Math.max(converted.rawInput,converted.rawCached,converted.rawOutput)>1e12){
     $('#manualTip').textContent='明细单项最多支持一万亿 Token。'
     return
   }
   const previous=directFields(directUsage({...s,split:1}))
   if(['rawTotal','rawHit','rawOut'].some(key=>previous[key]!==s[key]))Object.assign(s,converted)
 }else Object.assign(s,converted)
 s.split=split
 sync()
}
$('#useEstimate').onclick=()=>{
 const values=directFields(habitUsage(s))
 if(Math.max(values.rawInput,values.rawCached,values.rawOutput)>1e12){
   $('#manualTip').textContent='估算量超过手填范围，请按较小批次计算。'
   return
 }
 Object.assign(s,values,{split:1})
 sync()
}
$('#scenes').onclick=e=>{
 const el=e.target.closest('button')
 if(el&&s.scene!==el.dataset.scene){
   tab='all'
   const months=s.months
   if(!s.months)s.months=1
   Object.assign(s,preset(el.dataset.scene),profile(el.dataset.scene))
   if(s.entry)s.months=months
   sync()
 }
}
$('#tabs').onclick=e=>{if(e.target.dataset.tab){tab=e.target.dataset.tab;render()}}
$('#sort').onchange=render
$('#months').onchange=e=>{s.months=Number(e.target.value);sync()}
$('#currency').onchange=e=>{s.currency=e.target.value;render()}
$('#reset').onclick=()=>{
 s={...defaults,...profile('code')};tab='all';expanded=false;$('#sort').value='up'
 history.replaceState(null,'',location.pathname);sync()
}
$('#share').onclick=async()=>{
 const params=new URLSearchParams({scene:s.scene})
 const baseline={...defaults,...preset(s.scene),...profile(s.scene,s.pace),pace:0}
 const inactive=s.scene==='dsh'?[]:['misses','hits','generated']
 for(const [key,value] of Object.entries(s)){
   if(key.startsWith('raw')&&!(s.entry===1||s.entry===2&&s.fromDirect))continue
   if(key!=='scene'&&!inactive.includes(key)&&(value!==baseline[key]||key==='months'||key==='flow'))params.set(key,value)
 }
 const url=location.origin+location.pathname+'#'+params
 try{await navigator.clipboard.writeText(url);$('#toast').textContent='已复制当前用量和参数链接';setTimeout(()=>$('#toast').textContent='',2500)}
 catch{prompt('复制参数链接',url)}
}
function show(title,content){
 $('#dialogTitle').textContent=title
 $('#body').innerHTML=content
 $('dialog').showModal()
 $('dialog').scrollTop=0
}
function extraPrices(id){
 return db.rates.filter(x=>x.source===id).map(x=>'<p>'+x.name+' · 每百万普通输入 / 缓存读取 / 输出 '+x.prices.join(' / ')+(id==='crate'?' 积分':' 美元')+'</p>').join('')+db.extras.filter(x=>x.source===id).map(({name,prices:p})=>'<p>'+name+' · '+(id==='ogrant'?'$'+p[0]+' / 月':'Plus '+p[0]+'–'+p[1]+'，Business Standard '+p[2]+'–'+p[3]+' 条 / 5 小时（估计）')+'</p>').join('')
}
$('#prices').onclick=$('#sources').onclick=$('#stamp').onclick=()=>show('价格数据',
 '<p>北京时间每天 08:23 计划检查已有型号和套餐。若来源不可访问、结构改变或价格异常，沿用上次核验值。新型号需人工收录。</p>'+
 Object.keys(db.sources).map(id=>'<article>'+source(id)+extraPrices(id)+db.tools.filter(x=>x.source===id).map(x=>'<p>'+x.name+' '+sym(x.currency)+x.prices[0]+' / 千次</p>').join('')+[...estimate(defaults,db.items),...estimate({...defaults,...preset('ocr'),flow:0},db.items)].filter(x=>x.source===id).map(x=>'<p><strong>'+x.name+'</strong><br>'+rates(x)+'</p>').join('')+'</article>').join(''))
$('#help').onclick=()=>show('计算说明',s.entry===1?
'<h3>直接填 Token</h3><p>使用习惯作为场景标注。总量包括普通输入、缓存读取和输出。输出占比以总量为分母，命中率以输入为分母。按明细填入账单时，普通输入应先扣除缓存读取。账单已含的工具回传请勿重复添加。</p><p>本次用量只算一次。多月周期按每月重复相同用量计费。汇总数据无法判断短时窗口，编程订阅仅供预算参考。PDF 多模型分别计价请用按使用习惯估算。</p>':s.entry===2?
'<h3>套餐换算 API</h3><p>选取实际使用的套餐和模型，将指定周期内用掉的额度除以每 Token 加权扣费，得到总用量。普通输入、缓存读取和输出再分别按 API 牌价计费。不含工具或额外服务费。</p><p>有周上限时以该上限为基准，仅有月额度时按 7/30 作为每周预算。勾选只用一周时将月费全部分摊到本周。后台显示的额度如包含非模型消费，请先扣除。</p>':s.scene==='dsh'?`
<h3>按 DSH 会话统计</h3><p>累加每条 assistant/message 的 usage。未缓存输入填 inputTokens 加 cacheWriteTokens，缓存读取填 cacheReadTokens，输出填 outputTokens。totalTokens 已含这些项，请勿重复加入。其他平台若输入数包含缓存，请先扣减缓存。</p>
<p>按总量比较 API 和订阅。会话模式按一个月内完成估算，周期模式按每月重复同样的会话用量估算。仅限符合平台要求的编程任务，不代表 Token Plan、转发服务或其他订阅实扣。按单月模拟时，各月重复相同用量。DeepSeek 用高峰比例加权。未单独加收缓存写入溢价。工具已回传的内容通常在输入账单里，无需重复计入。</p>`:s.scene==='ocr'&&s.flow?`
<h3>视觉转写 + 文本提取</h3><p>两步分别计算实际页数 ×（每页输入量 × 输入单价 + 每页输出量 × 输出单价）。转写输出重新送入模型时，按第二步输入再计一次。两步独立设置用量和缓存命中率，最后加入工具费。</p>
<p>第一步输入应包含图像折算的 Token、提示词与上下文。第二步输入包括转写文本和提取指令。按实际调用记录将计费 Token 除以对应处理页数，包含重试和计费思考。切勿把已计入账单的工具回传再相加。</p>
<p>两步比例都以 PDF 总页数为基数。按月向上取整，季度与年度累加相同月份。仅比较按量 API 标准短上下文价，分词、图片折算、长上下文和写缓存附加费可能导致实际差异。汇率可改。</p>`:s.scene==='ocr'?`
<h3>PDF 转文本</h3>
<p>总页数可以直接填写，也可按份数乘以每份平均页数计算。待识别页数等于总页数乘以需识别页数占比，向上取整。按月计算时还要乘以每月处理天数，再向上取整。季度和年度假设每月工作量相同。</p>
<p>默认所有页面均送识别。若本地程序先提取文字层，仅将扫描页送 OCR，可按扫描页实际占比调整。重试时请把重复计费的页数也算进去。</p>
<h3>按页与免费额度</h3>
<p>每千页价格按实际页数折算。Google 先扣除同一计费账号下已用的档位，按本次新增页数估价。单批假设在同一自然月完成。周期模式下，其他用量按每月相同处理，免费额度每月重置。</p>
<p>示例汇率为 1 美元兑 7 元，可在高级参数调整。估算仅覆盖标准文字识别，不含额外标注、存储、税费或后续大模型处理。请先抽样核对复杂排版的识别效果。</p>`:`
<h3>如何按任务强度估算？</h3>
<p>编程按每天开发小时 × 每小时调用次数估算。其他任务按每天对话段数、文章篇数、自动化任务数、课题数或文档份数 × 每项调用次数估算，再乘活跃天数。强度档位会带入调用量、输入输出与缓存命中率。示例假设长任务会复用更多上下文，可按账单修改。</p>
<h3>按量 API</h3>
<p>总费用 = 普通输入量 × 输入价 + 缓存命中量 × 读取价 + 输出量 × 输出价。用量以百万 Token 为单位。当前输入命中率为 ${s.cache}%。未列读取价的模型按全额输入计费。</p>
<p>${timeText}按同一比例分摊输入和输出。按标准文本推理价加上已填的工具费用，不含缓存写入附加费、存储、图片、税费及优惠。不同模型分词、能力和完成任务所需调用数不同。</p>
<h3>套餐与时间</h3>
<p>编程场景支持从对比区选择套餐与 API。小米按 Credits 核算，选择 MiMo Pro 时按 Pro 扣减，其他模型默认用 Flash 估计套餐用量。腾讯云与百炼按调用次数核算。按每天均匀使用估算最忙 5 小时，按最多连续使用 7 天估算周用量，并检查月额度。智谱默认用 Flash，选择 GLM-5.4 时联动切换。OpenCode 跟随已收录的对应模型，否则按 DeepSeek Flash 估算。动态限额需自行确认。自动化场景仅对比 API。只收录部分方案，购买地区、库存与实际扣费以官方为准。</p>
<p>多月默认按月续订。开启优惠预付后，从可整除统计周期的已收录付款方案中选择总价最低的一种。假设用量和续订价格不变。默认汇率 7 为可编辑的估算参数。最低费用仅指当前收录方案中的基础价格，不代表能力等价或保证够用。</p>`)
$('#close').onclick=()=>$('dialog').close()
sync()

function choose(item,model){
 if(s.entry===2&&sourceModels(item,db.rates).length){
   s.comparePlan=item.id
   if(item.kind==='go')s.compareApi=model
   sync()
   $('#reverse').scrollIntoView({block:'start'})
   return
 }
 if(s.entry===2||s.entry===1&&!estimate(s,db.items).some(x=>x.id===item.id))s.entry=0
 if(!s.entry&&s.scene!=='code')Object.assign(s,preset('code'),profile('code'),{months:s.months||1})
 if(!s.entry&&!s.months)s.months=1
 s.comparePlan=item.id
 if(isChatGPT(item)&&!s.compareApi.startsWith('gpt'))s.compareApi=sourceModels(item)[0]||'gpt3'
 if(item.kind==='go')s.compareApi=model
 if(item.kind==='points'&&s.compareApi!=='glm3')s.compareApi='glm1'
 if(item.kind==='credit'&&s.compareApi!=='mi2')s.compareApi='mi1'
 tab='all'
 sync()
 $('#comparison').scrollIntoView({block:'start'})
}
function openChat(){chatGuide({db,state:s,show,source,choose,stale})}
$('#chatgpt').onclick=openChat
$('#verdict').onclick=e=>{if(e.target.id==='cgMore')openChat()}
function openPlans(initial){planGuide({db,state:s,show,source,logo,choose,openChat,initial})}
$('#plans').onclick=$('#openGuide').onclick=()=>openPlans()
$('#tokenGuide').onclick=$('#allTokens').onclick=()=>openPlans('tokens')
$('#series').onclick=()=>openPlans($('#series').dataset.family)
for(const button of document.querySelectorAll('nav button'))button.disabled=false
if(new URLSearchParams(location.search).get('view')==='plans')$('#plans').click()
if(new URLSearchParams(location.search).get('view')==='tokens')openPlans('tokens')
if(new URLSearchParams(location.search).get('view')==='chatgpt')openChat()
