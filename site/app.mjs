import {defaults,limits,scenes,preset,readParams,usage,estimate} from './calc.mjs'
const $=q=>document.querySelector(q)
const paths={
 ocr:'M4 7V4h4m8 0h4v3M4 17v3h4m8 0h4v-3M8 8h8M3 12h18M8 16h6',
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
let s=readParams(location.search), tab='all'
const kinds={all:'全部方案',api:'API 按量',coding:'Coding Plan',sub:'个人订阅',ocr:'按页计费'}
const sym=c=>c==='USD'?'$':'¥'
const fmt=n=>n.toLocaleString('zh-CN',{maximumFractionDigits:5})
const money=(n,c=s.currency)=>n>0&&n<0.01?'＜'+sym(c)+'0.01':sym(c)+n.toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})
const tokens=n=>n>=1e6?fmt(+(n/1e6).toFixed(2))+'M':n>=1000?fmt(+(n/1000).toFixed(1))+'K':fmt(n)
const logo=x=>`<img width="25" height="25" src="icons/${x.icon}.svg" alt="">`
const timeText='北京时间周一至周五 9–12 点、14–18 点为 DeepSeek 高峰，法定节假日除外。其他时间按空闲价。'
const steps={asks:['每天提问','次'],days:['每月使用','天'],hours:['每天使用','小时'],peak:['高峰时段占比','%']}
const fields={calls:'每次提问的模型调用次数',input:'每次调用输入 Token',output:'每次调用输出 Token',cache:'输入缓存命中率 (%)',rate:'美元兑人民币参考汇率'}
function number(k,label){
 const [min,max]=limits[k]
 return `<input type="number" id="${k}" min="${min}" max="${max}" step="${k==='rate'?0.01:1}" aria-label="${label}" data-field="${k}">`
}
$('#sliders').innerHTML=Object.entries(steps).map(([k,[label,unit]])=>`<div class="slider"><label for="${k}">${label}<span>${number(k,label)} ${unit}</span></label><input aria-label="${label}滑块" type="range" min="${limits[k][0]}" max="${limits[k][1]}" data-range="${k}"></div>`).join('')+'<p class="tip">'+timeText+'</p>'
$('.fields').innerHTML=Object.entries(fields).map(([k,label])=>`<label>${label}${number(k,label)}</label>`).join('')+'<p class="tip">预设仅作示例。按账单填写平均值，输出应包含计费的思考 Token。汇率可手动调整。</p>'
const pdfFields={totalPages:'本批总页数',files:'本批 PDF 份数',pages:'每份平均页数',ratio:'需识别页数占比 (%)',prior:'Google 本月已用页数'}
$('.ocr-fields').innerHTML=Object.entries(pdfFields).map(([k,label])=>`<label><span id="title-${k}">${label}</span>${number(k,label)}</label>`).join('')
const daysSlider=$('#days').closest('.slider')
function syncScene(){
 const ocr=s.scene==='ocr'
 $('#once').hidden=!ocr
 $('#ocrPanel').hidden=!ocr
 $('#sliders').hidden=ocr
 for(const el of document.querySelectorAll('#basis button')) el.setAttribute('aria-pressed',Number(el.dataset.mode)===s.byTotal)
 $('#title-totalPages').textContent=s.months?'每天总页数':'本批总页数'
 $('#title-totalPages').parentNode.hidden=!s.byTotal
 $('#title-files').parentNode.hidden=$('#title-pages').parentNode.hidden=!!s.byTotal
 $('#title-files').textContent=s.months?'每天 PDF 份数':'本批 PDF 份数'
 $('#title-prior').textContent=s.months?'Google 每月其他用量（页）':'Google 本月已用页数'
 const anchor=ocr&&s.months?$('#title-pages').parentNode:$('#asks').closest('.slider')
 if(anchor.nextElementSibling!==daysSlider) anchor.after(daysSlider)
 for(const label of document.querySelectorAll('.fields label')) label.hidden=ocr&&!label.contains($('#rate'))
 $('.fields .tip').hidden=ocr
}
$('#scenes').innerHTML=Object.entries(scenes).map(([k,o])=>`<button data-scene="${k}">${icon(k)}${o.label}</button>`).join('')
$('#tabs').innerHTML=Object.entries(kinds).map(([k,title])=>`<button data-tab="${k}">${title}</button>`).join('')
$('#share').innerHTML=icon('link')
$('#github').innerHTML=icon('github')
$('#usageTitle').insertAdjacentHTML('afterbegin',icon('sliders'))
$('#reset').insertAdjacentHTML('afterbegin',icon('reset'))
const stale=src=>src.status==='review'||Date.now()-Date.parse(src.verified+'T00:00:00+08:00')>3*864e5
const pending=Object.values(db.sources).filter(stale).length
$('#stamp').textContent=db.checked+' 已检查'+(pending?' · '+pending+' 项待核验':'')
$('#stamp').classList.toggle('warn',!!pending)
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
 const u=usage(s), list=estimate(s,db.items)
 const ocr=s.scene==='ocr'
 const period={0:'本批',1:'月',3:'季度',12:'年'}[s.months]
 const plan=ocr?null:list.find(x=>x.kind!=='api'&&!x.reason)
 if(ocr){
   $('.stats').innerHTML=ocrStats(u,list,period)
 }else{
   const first=list.find(x=>x.kind==='api')
   const ties=list.filter(x=>x.kind==='api'&&x.cost===first.cost).length
   const last=plan?stat('card','最低订阅月费'.replace('月',period),money(plan.cost),plan.name+(plan.kind==='sub'?' · 额度待确认':'')):
     stat('card','模型调用次数',fmt(u.calls),'按 API 方式计算')
   $('.stats').innerHTML=stat('token','预计'+period+'用量',tokens(u.input+u.output)+' <em>Tokens</em>','输入 '+tokens(u.input)+' · 输出 '+tokens(u.output))+
   stat('api','最低 API '+period+'费',money(first.cost),first.name+(ties>1?' 等 '+ties+' 款并列':''))+last
 }
 $('#costhead').textContent=s.months?'预估'+period+'费':'本批费用'
 $('#tabs').hidden=ocr
 $('.filters').classList.toggle('pdf',ocr)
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
   const info=ocr?sym(x.currency)+x.prices[0]+' / 千页'+(x.source==='vision'?' · 阶梯价':''):x.reason?'预计超出'+x.reason+'额度':x.kind==='sub'?'额度待确认':x.kind==='coding'?'预计额度内':''
   return `<details class="row ${x.kind}"><summary><div class="name">${logo(x)}<div>${x.name}${info?'<small class="'+(x.reason?'warn':'')+'">'+info+'</small>':''}${stale(db.sources[x.source])?'<small class="warn">价格待核验</small>':''}</div></div><span><b>${kinds[x.kind]}</b></span><div class="track"><div style="width:${x.cost/max*100}%"></div></div><strong>${money(x.cost)}</strong>${icon('right')}</summary><div class="breakdown">${breakdown(x,u,plan)}</div></details>`
 }).join('')
 $('#note').textContent=ocr?'按实际送识别的页数估算，点击方案查看分档单价。未含存储、传输和后续模型处理费。1 USD ≈ '+s.rate+' CNY。':'点击方案查看单价与明细。按月续订，超额套餐置底，仅列基础费用。1 USD ≈ '+s.rate+' CNY（可在高级参数修改）。'
}
function source(id){
 const src=db.sources[id]
 return `<a href="${src.url}" target="_blank" rel="noopener noreferrer">${src.title} ↗</a> · ${src.verified} ${stale(src)?'上次核验，待复查':src.status==='manual'?'人工核验':'自动核验'}`
}
function rates(x){
 const price=p=>p.map(v=>v===null?'未计折扣':sym(x.currency)+v).join(' / ')
 if(x.kind==='ocr')return x.source==='vision'?
   '每月前 1,000 页免费。第 1,001 至 500 万页每千页 $'+x.prices[0]+'，超出部分每千页 $'+x.prices[1]+'。':
   '每千页 '+sym(x.currency)+x.prices[0]+'，按页折算。'
 if(x.kind==='api')return '每百万 Token（输入 / 输出 / 缓存读取）<br>'+(x.offpeak?'高峰 '+price(x.prices)+'<br>空闲 '+price(x.offpeak):price(x.prices))
 return sym(x.currency)+x.prices[0]+' / 月'+(x.kind==='coding'?' · 每 5 小时 / 周 / 月约 '+x.prices.slice(1).map(fmt).join(' / ')+' 次调用':' · 动态额度')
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
   if(plan){
     const threshold=plan.cost/x.cost*s.asks
     text+='<br>其余参数不变，每天约 '+fmt(+threshold.toFixed(2))+' 次提问时，API 费用与 '+plan.name+' 基础月费相当。仅比较金额，需另查套餐额度和可用模型。'
   }
 }else if(x.kind==='coding'){
   text='预计每 5 小时 / 最忙一周 / 每月调用 '+u.windows.map(fmt).join(' / ')+' 次。'+(x.reason?'套餐预计不足，超出部分未计价。':'按每天均匀调用估算，集中使用可能超额。')
 }else text='仅比较基础月费，无法从 Token 数推算订阅额度。超额用量和附赠权益未折算。'
 return `<p>${x.note}</p><p>${rates(x)}</p><p>${text}</p>${source(x.source)}`
}
$('aside').oninput=e=>{
 const k=e.target.dataset.range||e.target.dataset.field
 if(!k||!e.target.validity.valid||!e.target.value)return
 s[k]=Number(e.target.value)
 sync()
}
$('aside').addEventListener('focusout',e=>{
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
 s={...defaults};tab='all';$('#sort').value='up'
 history.replaceState(null,'',location.pathname);sync()
}
$('#share').onclick=async()=>{
 const url=location.origin+location.pathname+'?'+new URLSearchParams(s)
 try{await navigator.clipboard.writeText(url);$('#toast').textContent='已复制当前用量和参数链接';setTimeout(()=>$('#toast').textContent='',2500)}
 catch{prompt('复制参数链接',url)}
}
function show(title,content){
 $('#dialogTitle').textContent=title
 $('#body').innerHTML=content
 $('dialog').showModal()
 $('dialog').scrollTop=0
}
$('#prices').onclick=$('#sources').onclick=$('#stamp').onclick=()=>show('价格数据',
 '<p>北京时间每天 08:23 计划检查已有型号和套餐。若来源不可访问、结构改变或价格异常，沿用上次核验值。新型号需人工收录。</p>'+
 Object.keys(db.sources).map(id=>'<article>'+source(id)+[...estimate(defaults,db.items),...estimate({...defaults,...preset('ocr')},db.items)].filter(x=>x.source===id).map(x=>'<p><strong>'+x.name+'</strong><br>'+rates(x)+'</p>').join('')+'</article>').join(''))
$('#help').onclick=()=>show('计算说明',s.scene==='ocr'?`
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
<p>${timeText}按同一比例分摊输入和输出。仅计算标准文本推理，不含缓存写入附加费、存储、工具、图片、税费及优惠。不同模型分词、能力和完成任务所需调用数不同。</p>
<h3>套餐与时间</h3>
<p>编程场景包含 Coding Plan。按每天均匀使用估算最忙 5 小时，按最多连续使用 7 天估算周用量，并检查月额度。个人订阅的动态限额需自行确认。自动化场景仅对比 API。只收录部分付费方案，购买地区、库存与实际扣费以官方为准。</p>
<p>季度和年度按相同月用量与月费分别乘 3 和 12，不含年付折扣。默认汇率 7 为可编辑的估算参数。最低费用仅指当前收录方案中的基础价格，不代表能力等价或保证够用。</p>`)
$('#close').onclick=()=>$('dialog').close()
sync()
