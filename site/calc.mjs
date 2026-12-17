export const scenes = {
  code: {label:'编程开发', calls:8, input:6000, output:800, cache:40},
  chat: {label:'日常对话', calls:1, input:800, output:400, cache:0},
  write:{label:'写作翻译', calls:1, input:3000, output:1800, cache:0},
  agent:{label:'自动化任务', calls:15, input:8000, output:1200, cache:50},
  ocr:{label:'PDF 转文本 · OCR', months:0}
}
export const limits = {
  byTotal:[0,1], totalPages:[1,100000000], files:[1,100000], pages:[1,1000000], ratio:[0,100], prior:[0,100000000],
  asks:[1,500], days:[1,31], hours:[1,24], peak:[0,100],
  calls:[1,100], input:[1,100000], output:[1,32000], cache:[0,100], rate:[1,20]
}
export function preset(scene) {
  const {label,...values} = scenes[scene]
  return {scene,...values}
}
export const defaults = {...preset('code'), byTotal:0, totalPages:1000, files:10, pages:100, ratio:100, prior:0, asks:30, days:22, hours:6, peak:70, rate:7, months:1, currency:'CNY'}

export function readParams(search) {
  const params = new URLSearchParams(search)
  const state = {...defaults}
  const scene = params.get('scene')
  if(Object.hasOwn(scenes,scene)) Object.assign(state,preset(scene))
  for(const [k,[min,max]] of Object.entries(limits)){
    const n = Number(params.get(k))
    if(params.has(k) && n>=min && n<=max) state[k] = k==='rate'?Math.round(n*100)/100:Math.round(n)
  }
  if(params.get('currency')==='USD') state.currency='USD'
  if(['1','3','12'].includes(params.get('months'))) state.months=Number(params.get('months'))
  return state
}
export function usage(s) {
  if(s.scene==='ocr'){
    const days=s.months?s.days:1
    const files=s.byTotal?0:s.files*days
    const total=s.byTotal?s.totalPages*days:files*s.pages
    const monthly=Math.ceil(total*s.ratio/100)
    const cycles=s.months||1
    return {monthly,files:files*cycles,total:total*cycles,pages:monthly*cycles,cycles}
  }
  const daily=s.asks*s.calls
  const monthly=daily*s.days
  const calls=monthly*s.months
  const windows=[Math.ceil(daily*Math.min(1,5/s.hours)),daily*Math.min(7,s.days),monthly]
  return {windows,calls, input:calls*s.input, output:calls*s.output}
}
// Allocate only the incremental pages of this workload, with fresh tiers each month.
function ocrCost(s,u,item,factor) {
  const prior=item.source==='vision'?s.prior:0
  const free=item.source==='vision'?Math.min(u.monthly,Math.max(0,1000-prior)):0
  const high=item.source==='vision'?Math.min(u.monthly,Math.max(0,prior+u.monthly-5000000)):0
  const normal=u.monthly-high-free
  const original=(normal*item.prices[0]+high*(item.prices[1]??0))*u.cycles/1000
  return {...item,original,cost:original*factor,normal,free,high}
}

export function estimate(s,items) {
  const u=usage(s)
  return items.map(item=>{
    const p=item.prices
    const kind=p.length===3?'api':p.length===4?'coding':'sub'
    const factor=(item.currency==='CNY'?1:s.rate)/(s.currency==='CNY'?1:s.rate)
    if(s.scene==='ocr') return item.kind==='ocr'?ocrCost(s,u,item,factor):null
    if(item.kind==='ocr') return null
    let cost=p[0]*s.months, parts, reason='', rates
    if(kind==='api'){
      rates=p.map((v,i)=>item.offpeak?item.offpeak[i]+(v-item.offpeak[i])*s.peak/100:v)
      const cached=rates[2]===null?0:u.input*s.cache/100
      parts=[(u.input-cached)*rates[0],u.output*rates[1],cached*rates[2]].map(v=>v/1e6)
      cost=parts.reduce((a,b)=>a+b,0)
    } else if(kind==='coding'){
      if(s.scene!=='code') return null
      reason=u.windows.map((v,i)=>v>p[i+1]?['5 小时','周','月'][i]:'').filter(Boolean).join('、')
    } else if(s.scene==='agent') return null
    return {...item,kind,reason,rates,parts,original:cost,cost:cost*factor}
  }).filter(Boolean).sort((a,b)=>Number(!!a.reason)-Number(!!b.reason)||a.cost-b.cost)
}
