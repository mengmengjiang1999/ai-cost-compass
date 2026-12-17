export const scenes = {
  code: {label:'编程开发', calls:8, input:6000, output:800, cache:40},
  chat: {label:'日常对话', calls:1, input:800, output:400, cache:0},
  write:{label:'写作翻译', calls:1, input:3000, output:1800, cache:0},
  agent:{label:'自动化任务', calls:15, input:8000, output:1200, cache:50},
  ocr:{label:'PDF 识别', months:0},
  dsh:{label:'DSH 会话', months:0}
}
export const limits = {
  night:[0,100], misses:[0,1e12], hits:[0,1e12], generated:[0,1e12],
  localCalls:[0,1e8], replyTokens:[0,1000000], searches:[0,1e8], fetches:[0,1e8],
  zsearch:[0,1e8], customCalls:[0,1e8], perThousand:[0,10000000],
  flow:[0,1], scanIn:[1,100000], scanOut:[1,100000], readIn:[1,100000], readOut:[1,100000],
  extractRatio:[0,100], same:[0,1], scanCache:[0,100], readCache:[0,100],
  byTotal:[0,1], totalPages:[1,100000000], files:[1,100000], pages:[1,1000000], ratio:[0,100], prior:[0,100000000],
  asks:[1,500], days:[1,31], hours:[1,24], peak:[0,100],
  calls:[1,100], input:[1,100000], output:[1,32000], cache:[0,100], rate:[1,20]
}
export function preset(scene) {
  const {label,...values} = scenes[scene]
  return {scene,...values}
}
export const defaults = {...preset('code'),
  night:0, compareApi:'mi1', comparePlan:'miplan0', misses:1000000, hits:99000000, generated:250000, localCalls:0, replyTokens:0,
  searches:0, fetches:0, zsearch:0, customCalls:0, perThousand:16,
  flow:1, scanIn:1100, scanOut:800, readIn:900, readOut:150, extractRatio:100,
  scanModel:'all', readModel:'all', same:0, scanCache:0, readCache:0,
  byTotal:1, totalPages:1000, files:10, pages:100, ratio:100, prior:0, asks:30, days:22, hours:6, peak:70, rate:7, months:1, currency:'CNY'}

export function readParams(search) {
  const params = new URLSearchParams(search)
  const state = {...defaults}
  const scene = params.get('scene')
  if(Object.hasOwn(scenes,scene)) Object.assign(state,preset(scene))
  for(const [k,[min,max]] of Object.entries(limits)){
    const n = Number(params.get(k))
    if(params.get(k)?.trim() && n>=min && n<=max) state[k] = ['rate','perThousand'].includes(k)?Math.round(n*100)/100:Math.round(n)
  }
  // Links saved before token mode was added used only per-page pricing.
  if(scene==='ocr'&&!params.has('flow')&&params.has('prior')) state.flow=0
  for(const key of ['scanModel','readModel','compareApi','comparePlan']){
    const id=params.get(key)
    if(id&&/^[a-z]+[0-9]+$/.test(id))state[key]=id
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
    const reads=Math.ceil(total*s.extractRatio/100)*cycles
    return {monthly,files:files*cycles,total:total*cycles,pages:monthly*cycles,cycles,reads}
  }
  if(s.scene==='dsh'){
    const n=s.months||1
    return {input:(s.misses+s.hits)*n,output:s.generated*n,cached:s.hits*n}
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

function exchange(item,s){
  return (item.currency==='CNY'?1:s.rate)/(s.currency==='CNY'?1:s.rate)
}
function tokenBill(s,item,input,output,cache,hitCount){
  const rates=item.prices.map((v,i)=>item.offpeak?item.offpeak[i]+(v-item.offpeak[i])*s.peak/100:v)
  const cached=rates[2]===null?0:(hitCount??input*cache/100)
  const parts=[(input-cached)*rates[0],output*rates[1],cached*rates[2]].map(v=>v/1e6)
  const original=parts.reduce((a,b)=>a+b,0)
  return {...item,kind:'api',rates,parts,input,output,cached,original,cost:original*exchange(item,s)}
}

export function modelChoices(items) {
  const read=items.filter(x=>x.prices.length===3&&!x.kind)
  return {scan:read.filter(x=>x.imageInput),read}
}

function pairs(s,items,u){
  const {scan,read}=modelChoices(items)
  const select=(list,id)=>list.some(x=>x.id===id)?list.filter(x=>x.id===id):list
  const scans=select(scan,s.scanModel).map(x=>tokenBill(s,x,u.pages*s.scanIn,u.pages*s.scanOut,s.scanCache))
  const reads=select(read,s.same?'all':s.readModel).map(x=>tokenBill(s,x,u.reads*s.readIn,u.reads*s.readOut,s.readCache))
  return scans.flatMap(a=>reads.filter(b=>!s.same||a.id===b.id).map(b=>({
    scan:a,read:b,cost:a.cost+b.cost
  }))).sort((a,b)=>a.cost-b.cost)
}

export function toolUsage(s,tools){
  const cycles=s.months||1
  const extra=s.replyTokens*s.localCalls*cycles
  const lines=[...tools,{id:'customCalls',name:'自定义服务',currency:'CNY',prices:[s.perThousand]}]
    .filter(x=>s[x.id]>0).map(x=>({...x,count:s[x.id]*cycles,
      fee:s[x.id]*cycles*x.prices[0]*exchange(x,s)/1000}))
  return {lines,extra,fee:lines.reduce((v,x)=>v+x.fee,0)}
}

export function estimate(s,items,tools=[]) {
  const {extra,fee}=toolUsage(s,tools)
  const rows=baseEstimate(s,items,extra)
  return rows.map(x=>{
    const model=x.read||x
    const extraCost=model.rates?extra*model.rates[0]*exchange(model,s)/1e6:0
    return {...x,extraCost,fee,cost:x.cost+extraCost+fee}
  }).sort((a,b)=>Number(!!a.reason)-Number(!!b.reason)||a.cost-b.cost)
}

function baseEstimate(s,items,extra) {
  const u=usage(s)
  if(s.scene==='ocr'&&s.flow)return pairs(s,items,u)
  return items.map(item=>{
    const p=item.prices
    const kind=p.length===3?'api':p.length===4?'coding':'sub'
    const factor=exchange(item,s)
    if(s.scene==='ocr') return item.kind==='ocr'?ocrCost(s,u,item,factor):null
    if(item.kind==='ocr') return null
    if(kind==='api') return tokenBill(s,item,u.input,u.output,s.cache,u.cached)
    if(item.kind==='credit'){
      if(!['code','dsh'].includes(s.scene))return null
      return creditPlan(s,u,item,factor,extra)
    }
    if(s.scene==='dsh')return null
    const cost=p[0]*s.months
    let reason=''
    if(kind==='coding'){
      if(s.scene!=='code') return null
      reason=u.windows.map((v,i)=>v>p[i+1]?['5 小时','周','月'][i]:'').filter(Boolean).join('、')
    } else if(s.scene==='agent') return null
    return {...item,kind,reason,original:cost,cost:cost*factor}
  }).filter(Boolean)
}

// MiMo Credits are per token, while the API rate card is per million tokens.
function creditPlan(s,u,item,factor,extra){
  const months=s.months||1
  const model=s.compareApi==='mi2'?'mi2':'mi1'
  const [input,output,hit]=model==='mi2'?[300,600,2.5]:[100,200,2]
  const cached=u.cached??u.input*s.cache/100
  const discount=1-0.2*s.night/100
  const base=((u.input-cached)*input+cached*hit+u.output*output)*discount/months
  const fixed=extra*input*discount/months
  const used=base+fixed
  const original=item.prices[0]*months
  return {...item,kind:'coding',model,base,fixed,used,original,cost:original*factor,
    reason:used>item.prices[1]?'月度 Credits':''}
}

export function compareCosts(s,rows){
  if(s.scene!=='code'&&s.scene!=='dsh')return null
  const pick=(kind,id)=>rows.find(x=>x.kind===kind&&x.id===id)||rows.find(x=>x.kind===kind)
  const api=pick('api',s.compareApi)
  const plan=pick('coding',s.scene==='dsh'&&!s.comparePlan.startsWith('miplan')?'miplan0':s.comparePlan)
  if(!plan||!api)return null
  const credit=plan.used!==undefined
  const quota=credit?[{label:'每月 Credits',used:plan.used,cap:plan.prices[1]}]:
    usage(s).windows.map((used,i)=>({used,cap:plan.prices[i+1],label:['5 小时','最忙一周','每月'][i]}))
  // The daily prompt count changes. Explicit monthly tool counts stay fixed.
  const pricePerUnit=api.original*exchange(api,s)/(s.scene==='code'?s.asks:1)
  const gap=plan.original*exchange(plan,s)-api.extraCost
  const parity=gap<=0?0:pricePerUnit>0?gap/pricePerUnit:null
  const perDay=s.scene==='code'
  const capacity=credit?
    (plan.base>0?Math.max(0,(plan.prices[1]-plan.fixed)/plan.base)*(perDay?s.asks:1):null):
    Math.min(plan.prices[1]*Math.max(1,s.hours/5),plan.prices[2]/Math.min(s.days,7),plan.prices[3]/s.days)/s.calls
  const matched=credit&&api.id===plan.model
  const difference=api.cost-plan.cost
  // A manual switch after exhaustion, assuming unchanged input/cache/output mix.
  const mixedCost=matched&&plan.reason?plan.cost+(api.cost-api.fee)*(1-plan.prices[1]/plan.used):null
  return {api,plan,quota,credit,matched,difference,parity,capacity,mixedCost}
}
