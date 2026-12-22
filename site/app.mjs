import {chatGuide,isChatGPT,grants} from './chatgpt.mjs'
import {availableTerms,effective,meters,flashSale} from './subscriptions.mjs'
import {planGuide} from './catalog.mjs'
import {usageControls,tokenPlan,tokenSummary} from './token-plan.mjs'
import {defaults,limits,scenes,preset,readParams,usage,estimate,toolUsage,modelChoices,compareCosts} from './calc.mjs'
const $=q=>document.querySelector(q)
const paths={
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
let s=readParams(location.hash.startsWith('#scene=')?location.hash.slice(1):location.search), tab='all'
const kinds={all:'全部方案',api:'API 按量',sub:'订阅套餐',ocr:'按页计费'}
const sym=c=>c==='USD'?'$':'¥'
const fmt=n=>n.toLocaleString('zh-CN',{maximumFractionDigits:5})
const money=(n,c=s.currency)=>n>0&&n<0.01?'＜'+sym(c)+'0.01':sym(c)+(Math.round((n+Number.EPSILON)*1e8)/1e8).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})
const tokens=n=>n>=1e6?fmt(+(n/1e6).toFixed(2))+'M':n>=1000?fmt(+(n/1000).toFixed(1))+'K':fmt(n)
const logo=x=>`<img width="25" height="25" src="icons/${x.icon}.svg" alt="">`
const timeText='北京时间周一至周五 9–12 点、14–18 点为 DeepSeek 高峰，法定节假日除外。其他时间按空闲价。'
const steps={asks:['每天提问','次'],days:['每月使用','天'],hours:['每天使用','小时'],peak:['高峰时段占比','%']}
const fields={calls:'每次提问的模型调用次数',input:'每次调用输入 Token',output:'每次调用输出 Token',cache:'输入缓存命中率 (%)',rate:'美元兑人民币参考汇率'}
function number(k,label){
 const [min,max]=limits[k]
 return `<input type="number" id="${k}" min="${min}" max="${max}" step="${['rate','perThousand'].includes(k)?0.01:1}" aria-label="${label}" data-field="${k}">`
}
$('#sliders').innerHTML=Object.entries(steps).map(([k,[label,unit]])=>`<div class="slider"><label for="${k}">${label}<span>${number(k,label)} ${unit}</span></label><input aria-label="${label}滑块" type="range" min="${limits[k][0]}" max="${limits[k][1]}" data-range="${k}"></div>`).join('')+'<p class="tip">'+timeText+'</p>'
$('.fields').innerHTML=Object.entries(fields).map(([k,label])=>`<label>${label}${number(k,label)}</label>`).join('')+'<p class="tip">预设仅作示例。按账单填写平均值，输出应包含计费的思考 Token。汇率可手动调整。</p>'
const pdfFields={totalPages:'本批总页数',files:'本批 PDF 份数',pages:'每份平均页数',ratio:'需识别页数占比 (%)',extractRatio:'需提取内容的页数 (%)',prior:'Google 本月已用页数'}
$('.ocr-fields').innerHTML=Object.entries(pdfFields).map(([k,label])=>`<label><span id="title-${k}">${label}</span>${number(k,label)}</label>`).join('')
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
 const pair=ocr&&s.flow, session=s.scene==='dsh'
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
 const host=session?$('#session'):pair?$('#ocrPeak'):$('#sliders')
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
 if(type==='credit')return '普通输入 / 缓存读取 / 输出每 Token 各扣 '+q.rates.join(' / ')+' Credits。夜间占 '+s.night+'%，<a target="_blank" rel="noopener" href="https://mimo.mi.com/docs/zh-CN/quick-start/faq/token-plan/Usage%26Quota">夜间按 0.8 倍 ↗</a>。混用假设用尽后手动切回同款 API，保持用量结构不变。'
 if(type==='points')return '普通输入 / 缓存读取 / 输出每万 Token 各扣 '+q.rates.join(' / ')+' 积分。高峰占 '+s.glmPeak+'%，其余时段模型半价。搜索、网页读取和开源仓库 MCP 每次 1.2 积分，已计 '+fmt(s.mcp)+' 次。视觉理解按 Flash 扣减。'+(q.sale?'已按限时半价模拟全部 Flash 用量。':'按常规系数。')+' 30 天额度按周额 × 30 ÷ 7 估算，实际按周刷新。'
 if(type==='go')return 'OpenCode 内部扣费按每百万普通输入 / 缓存读取 / 输出 $'+q.rates.join(' / $')+' 估算。'+(q.model.startsWith('ds')?'工作日北京时间 9–12、14–18 点按双倍扣，沿用高峰比例 '+s.peak+'%。':'')+'只模拟单模型短上下文，未计缓存写入溢价。余额续用走 <a href="https://opencode.ai/docs/console/models/" target="_blank" rel="noopener">Console 按量价 ↗</a>，不含充值手续费。'
 if(type==='calls')return '每次提问按 '+s.calls+' 次模型请求，实际会受任务复杂度、模型和路由影响。'
 if(type==='meter')return '请按同样工作量在厂商账单实际消耗的额度填写。没有提供时仅对比基础费。'
 return '厂商未给固定 Token 数。请参考实际用量面板和重置时间。'
}
const tokenControls=usageControls($('#tokenControls'),'tokenFill',patch=>{
 Object.assign(s,patch)
 drawTokens()
})
let tokenRow
function drawTokens(){
 tokenControls(s,[tokenRow])
 $('#tokenResult').innerHTML=tokenSummary(tokenRow,s,db.items)
}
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
 const coding=s.scene==='code'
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
 $('#apiBill').innerHTML=comparisonBill(api,plan,s.months?cycle:'本次会话')
 const saving=Math.abs(difference)
 const summary=noQuota?'预计超出'+plan.reason+'额度':uncertain?'额度需核对实际账单':saving<1e-8?'两者费用持平':
   (difference>0?'套餐':'API')+' 少花 '+money(saving)
 const unit=coding?' 次提问 / 天':' 倍当前用量'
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
 const scope=q.modelName?'套餐按 '+q.modelName+' 估算'+(matched?'':'，与所选 API 仅比价格'):q.terms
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
 ${!coding?'<p>仅模拟月内合规编程会话。汇总 Token 无法判断 5 小时或周限额。</p>':''}
 ${warning?'<p class="warn">'+warning+'</p>':''}`
 const suffix={go:' 美元',points:' 积分',calls:' 次',credit:' Credits',meter:plan.source==='afp'?' AFP':' Credits'}[type]
 $('#quotas').innerHTML=quota.map(({label,used,cap})=>{
   const percent=100*used/cap
   return `<div class="quota ${used>cap?'over':''}"><div><span>${label}</span>
   <span>${quotaAmount(used)} / ${quotaAmount(cap)}${suffix}</span></div>
   <div class="track"><div style="width:${Math.min(percent,100)}%"></div></div></div>`
 }).join('')
 const monthlyFee=(plan.cost-plan.fee)/(s.months||1)
 $('#tokenPanel').hidden=!tokenPlan(plan)
 if(tokenPlan(plan)){
   tokenRow={...plan,monthly:monthlyFee}
   drawTokens()
 }
 const pct=100*plan.used/q.total
 const actual=plan.used===undefined||noQuota?null:pct
 $('#economics').innerHTML=q.total?`<b>每${q.label}成本</b> · 基础月费 ${money(monthlyFee)}，未用满仍全额收取${type==='points'?'（按 30 天折算）':''}
 <div class="costCells">${[25,50,100,actual].map((p,i)=>'<div><small>'+(i===3?'当前'+(p===null?'': ' '+formatPoint(p)+'%'):'用 '+p+'%')+'</small><strong>'+unitCost(monthlyFee,q,p)+'</strong></div>').join('')}</div>`:
 '额度随任务变化。'+(s.actualTasks?'按每月实际完成 '+fmt(s.actualTasks)+' 项，每项分摊 '+money(monthlyFee/s.actualTasks)+'。':'填写实测月任务数可算每项成本。')
 if(capacity>=1&&coding){
   const tasks=Math.floor(capacity)*s.days
   const avg=n=>(monthlyFee/n).toLocaleString('zh-CN',{maximumSignificantDigits:4})
   $('#economics').innerHTML+='<p>按当前使用时段和每问调用量，每月约可提问 '+fmt(Math.floor(capacity)*s.days)+' 次。按此用量的一半计算，每问约 '+sym(s.currency)+avg(tasks/2)+'，用满约 '+sym(s.currency)+avg(tasks)+'。仅摊基础费。</p>'
 }
 const factor=s.currency==='CNY'?1:s.rate
 const apiCurrency=api.currency==='CNY'?1:s.rate
 const converted=api.parts.map(v=>money(v*apiCurrency/factor))
 $('#comparisonNotes').innerHTML=`<p>套餐基础费 ${money(plan.cost-plan.fee)}，按${method}价格估算。API 普通输入 ${converted[0]} + 缓存读取 ${converted[2]} + 输出 ${converted[1]} + 额外输入 ${money(api.extraCost)}。两边另计相同的独立工具费 ${money(api.fee)}。</p>
 <p>${planRule(plan)} 估算持平点时固定工具次数和额外回传。按日均匀使用、最忙一周连续使用至多 7 天估算，集中使用可能提前超额。</p>
 <p>按厂商允许的个人使用范围估算，不覆盖后端服务或批处理。未计首月优惠或已有余额。</p>
 <p>${source(plan.source)}<br>${source(api.source)}</p>`
}

const daysSlider=$('#days').closest('.slider')
function syncScene(){
 const ocr=s.scene==='ocr'
 const session=s.scene==='dsh'
 syncPipeline(ocr)
 $('#once').hidden=!(ocr||session)
 $('#once').textContent=session?'本次会话':'本批任务'
 $('#ocrPanel').hidden=!ocr
 $('#sliders').hidden=ocr||session
 for(const el of document.querySelectorAll('#basis button')) el.setAttribute('aria-pressed',Number(el.dataset.mode)===s.byTotal)
 $('#title-totalPages').textContent=s.months?'每天总页数':'本批总页数'
 $('#title-totalPages').parentNode.hidden=!s.byTotal
 $('#title-files').parentNode.hidden=$('#title-pages').parentNode.hidden=!!s.byTotal
 $('#title-files').textContent=s.months?'每天 PDF 份数':'本批 PDF 份数'
 $('#title-prior').textContent=s.months?'Google 每月其他用量（页）':'Google 本月已用页数'
 const anchor=ocr&&s.months?$('#title-pages').parentNode:$('#asks').closest('.slider')
 if(anchor.nextElementSibling!==daysSlider) anchor.after(daysSlider)
 for(const label of document.querySelectorAll('.fields > label')) label.hidden=(ocr||session)&&!label.contains($('#rate'))
 $('.fields .tip').hidden=ocr||session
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
function render(){
 const u=usage(s), list=estimate(s,db.items,db.tools)
 const ocr=s.scene==='ocr'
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
 const plan=ocr||s.scene==='dsh'?null:list.find(x=>x.kind==='sub'&&!x.reason&&!x.uncertain)
 if(ocr){
   $('.stats').innerHTML=ocrStats(u,list,period)
 }else{
   const first=list.find(x=>x.kind==='api')
   const ties=list.filter(x=>x.kind==='api'&&x.cost===first.cost).length
   const last=plan?stat('card','额度内最低月费'.replace('月',period),money(plan.cost),plan.name+' · 估算额度内'):
     s.scene==='dsh'?stat('card','输入缓存命中率',(u.input?100*u.cached/u.input:0).toFixed(2)+'%',fmt(s.localCalls*(s.months||1))+' 次本地工具'):
   stat('card','模型调用次数',fmt(u.calls),'按 API 方式计算')
   $('.stats').innerHTML=stat('token',s.scene==='dsh'&&!s.months?'会话总用量':'预计'+period+'用量',tokens(u.input+u.output+tool.extra)+' <em>Tokens</em>','输入 '+tokens(u.input+tool.extra)+' · 输出 '+tokens(u.output))+
   stat('api',s.scene==='dsh'&&!s.months?'最低会话费用':'最低 API '+period+'费',money(first.cost),first.name+(ties>1?' 等 '+ties+' 款并列':''))+last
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
   const info=ocr?sym(x.currency)+x.prices[0]+' / 千页'+(x.source==='vision'?' · 阶梯价':''):x.kind==='api'?'':x.reason?'预计超出'+x.reason+'额度':x.uncertain?'仅基础费 · 额度待确认':(x.q.modelName||'')+' 预计额度内'
   return `<details class="row ${x.kind}"><summary><div class="name">${logo(x)}<div>${x.name}${info?'<small class="'+(x.reason?'warn':'')+'">'+info+'</small>':''}${stale(db.sources[x.source])?'<small class="warn">价格待核验</small>':''}</div></div><span><b>${kinds[x.kind]}</b></span><div class="track"><div style="width:${x.cost/max*100}%"></div></div><strong>${money(x.cost)}</strong>${icon('right')}</summary><div class="breakdown">${breakdown(x,u,plan)}</div></details>`
 }).join('')
 if(s.scene==='dsh'){
   $('#note').textContent='按会话总 Token 对比公开 API 单价与按 Token 扣减的订阅。超额月包只列基础价。仅对比同等用量，不代表第三方渠道或套餐实扣。含独立工具费 '+money(tool.fee)+'。长上下文、缓存写入与其他附加费未另计。'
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
   if(plan&&x.original>0&&s.scene!=='code'){
     const threshold=Math.max(0,plan.cost-plan.fee-x.extraCost)/(x.cost-x.fee-x.extraCost)*s.asks
     text+='<br>其余参数不变，每天约 '+fmt(+threshold.toFixed(2))+' 次提问时，API 费用与 '+plan.name+' 基础月费相当。仅比较金额，需另查套餐额度和可用模型。'
   }
 }else{
   text=(x.bill.term>1?'按 '+x.bill.term+' 个月预付，每期 '+sym(x.currency)+fmt(x.bill.upfront)+'。':'')+planRule(x)
   if(x.used!==undefined)text+=' 每月预计消耗 '+quotaAmount(x.used)+' '+({go:'美元额度',points:'积分',calls:'次请求'}[x.type]||(x.source==='afp'?'AFP':'Credits'))+'。'
   if(x.reason)text+=' 预计超额，仅列基础费。'
 }
 return `<p>${x.note}</p><p>${rates(x)}</p><p>${text}</p>${toolText(x)}${source(x.source)}`
}
document.addEventListener('input',e=>{
 const k=e.target.dataset.range||e.target.dataset.field
 if(!k||!e.target.validity.valid||!e.target.value)return
 s[k]=Number(e.target.value)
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
$('#scenes').onclick=e=>{
 const el=e.target.closest('button')
 if(el&&s.scene!==el.dataset.scene){
   tab='all'
   if(!s.months)s.months=1
   Object.assign(s,preset(el.dataset.scene))
   sync()
 }
}
$('#tabs').onclick=e=>{if(e.target.dataset.tab){tab=e.target.dataset.tab;render()}}
$('#sort').onchange=render
$('#months').onchange=e=>{s.months=Number(e.target.value);sync()}
$('#currency').onchange=e=>{s.currency=e.target.value;render()}
$('#reset').onclick=()=>{
 s={...defaults};tab='all';expanded=false;$('#sort').value='up'
 history.replaceState(null,'',location.pathname);sync()
}
$('#share').onclick=async()=>{
 const params=new URLSearchParams({scene:s.scene})
 const baseline={...defaults,...preset(s.scene)}
 const inactive=s.scene==='dsh'?[]:['misses','hits','generated']
 for(const [key,value] of Object.entries(s)){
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
 return db.extras.filter(x=>x.source===id).map(({name,prices:p})=>'<p>'+name+' · '+(id==='ogrant'?'$'+p[0]+' / 月':'Plus '+p[0]+'–'+p[1]+'，Business Standard '+p[2]+'–'+p[3]+' 条 / 5 小时（估计）')+'</p>').join('')
}
$('#prices').onclick=$('#sources').onclick=$('#stamp').onclick=()=>show('价格数据',
 '<p>北京时间每天 08:23 计划检查已有型号和套餐。若来源不可访问、结构改变或价格异常，沿用上次核验值。新型号需人工收录。</p>'+
 Object.keys(db.sources).map(id=>'<article>'+source(id)+extraPrices(id)+db.tools.filter(x=>x.source===id).map(x=>'<p>'+x.name+' '+sym(x.currency)+x.prices[0]+' / 千次</p>').join('')+[...estimate(defaults,db.items),...estimate({...defaults,...preset('ocr'),flow:0},db.items)].filter(x=>x.source===id).map(x=>'<p><strong>'+x.name+'</strong><br>'+rates(x)+'</p>').join('')+'</article>').join(''))
$('#help').onclick=()=>show('计算说明',s.scene==='dsh'?`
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
<h3>如何从提问估算用量？</h3>
<p>每月调用次数 = 每天提问数 × 使用天数 × 每次提问的模型调用次数。当前每次提问按 ${s.calls} 次调用，每次输入 ${fmt(s.input)}、输出 ${fmt(s.output)} Token 估算。切换场景会重设调用数、输入、输出和缓存比例。可以在高级参数中修改。</p>
<h3>按量 API</h3>
<p>总费用 = 普通输入量 × 输入价 + 缓存命中量 × 读取价 + 输出量 × 输出价。用量以百万 Token 为单位。当前输入命中率为 ${s.cache}%。未列读取价的模型按全额输入计费。</p>
<p>${timeText}按同一比例分摊输入和输出。按标准文本推理价加上已填的工具费用，不含缓存写入附加费、存储、图片、税费及优惠。不同模型分词、能力和完成任务所需调用数不同。</p>
<h3>套餐与时间</h3>
<p>编程场景支持从对比区选择套餐与 API。小米按 Credits 核算，选择 MiMo Pro 时按 Pro 扣减，其他模型默认用 Flash 估计套餐用量。腾讯云与百炼按调用次数核算。按每天均匀使用估算最忙 5 小时，按最多连续使用 7 天估算周用量，并检查月额度。智谱默认用 Flash，选择 GLM-5.4 时联动切换。OpenCode 跟随已收录的对应模型，否则按 DeepSeek Flash 估算。动态限额需自行确认。自动化场景仅对比 API。只收录部分方案，购买地区、库存与实际扣费以官方为准。</p>
<p>多月默认按月续订。开启优惠预付后，从可整除统计周期的已收录付款方案中选择总价最低的一种。假设用量和续订价格不变。默认汇率 7 为可编辑的估算参数。最低费用仅指当前收录方案中的基础价格，不代表能力等价或保证够用。</p>`)
$('#close').onclick=()=>$('dialog').close()
sync()

function choose(item,model){
 if(s.scene!=='code')Object.assign(s,preset('code'),{months:s.months||1})
 s.comparePlan=item.id
 if(isChatGPT(item)&&!s.compareApi.startsWith('gpt'))s.compareApi='gpt3'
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
