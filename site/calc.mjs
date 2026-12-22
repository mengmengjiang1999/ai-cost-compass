import {sampleMap,targetModel,sourceModels,pricedQuota,needsSample,loadWeights} from './equivalent.mjs'
import {profile} from './workloads.mjs'
import {subscription,isApi} from './subscriptions.mjs'
export const scenes = {
  code: {label:'编程开发', calls:8, input:6000, output:800, cache:profile('code').cache},
  chat: {label:'日常对话', calls:1, input:800, output:400, cache:0},
  write:{label:'写作翻译', calls:1, input:3000, output:1800, cache:0},
  agent:{label:'自动化任务', calls:15, input:8000, output:1200, cache:50},
  research:{label:'资料调研',calls:12,input:8000,output:1200,cache:30},
  review:{label:'文档校对',calls:8,input:6500,output:900,cache:35},
  ocr:{label:'PDF 识别', months:0},
  dsh:{label:'DSH 会话', months:0}
}
export const limits = {
  benchmarks:[0,1],withPlans:[0,1],loadDays:[1,7],loadHours:[1,24],requestSize:[0,1e9],pace:[0,3],entry:[0,2],split:[0,1],fromDirect:[0,1],rawTotal:[0,3e12],rawHit:[0,100],rawOut:[0,100],
  rawInput:[0,1e12],rawCached:[0,1e12],rawOutput:[0,1e12],
  fill:[0,100],week:[0,1],singleWeek:[0,1],customMix:[0,1],outPct:[0,100],hitPct:[0,100],sampleCredits:[0,1e9],sampleTokens:[0,1e12],
  prepay:[0,1], actualTasks:[0,1e8], glmPeak:[0,100], mcp:[0,1e8], promo:[0,1], cop:[0,1e8], kiro:[0,1e8], atp:[0,1e8], afp:[0,1e8],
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
  samples:'',benchmarks:1,altMi:'mi1',altGlm:'glm1',altGo:'ds0',altCop:'anth8',altGpt:'gpt5',altClaude:'anth8',altGemini:'gem12',altKimi:'km1',
  withPlans:0,loadDays:7,loadHours:6,requestSize:0,pace:0,entry:0,split:0,fromDirect:0,rawTotal:1000000,rawHit:profile('code').cache,rawOut:10,
  rawInput:38700,rawCached:861300,rawOutput:100000,
  fill:50,week:0,singleWeek:0,customMix:0,outPct:10,hitPct:profile('code').cache,sampleCredits:0,sampleTokens:0,
  prepay:0, actualTasks:0, glmPeak:40, mcp:0, promo:0, cop:0, kiro:0, atp:0, afp:0,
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
  const pace=Number(params.get('pace'))
  if([1,2,3].includes(pace))Object.assign(state,profile(state.scene,pace))
  for(const [k,[min,max]] of Object.entries(limits)){
    const n = Number(params.get(k))
    if(params.get(k)?.trim() && n>=min && n<=max) state[k] = ['rate','perThousand','outPct','hitPct','sampleCredits','rawHit','rawOut','cache','fill','scanCache','readCache'].includes(k)?Math.round(n*100)/100:Math.round(n)
  }
  // Links saved before token mode was added used only per-page pricing.
  if(scene==='ocr'&&!params.has('flow')&&params.has('prior')) state.flow=0
  for(const key of ['scanModel','readModel','compareApi','comparePlan']){
    const id=params.get(key)
    if(id&&/^[a-z]+[0-9]+$/.test(id))state[key]=id
  }
  const samples=sampleMap(params.get('samples')||'')
  state.samples=[...samples].map(([k,v])=>[k,v.count,v.percent].join(':')).join(',')
  const options={altClaude:['anth7','anth8','anth9'],altGemini:['gem10','gem11','gem12','gem13'],altKimi:['km1','km2'],altMi:['mi1','mi2'],altGlm:['glm1','glm3'],altGo:['ds0','ds1','mi1','mi2','glm1','glm3','gpt3','anth7','qw2'],altCop:['gpt3','gpt4','gpt5','gpt6','anth7','anth8','anth9','gem10','gem11','gem12'],altGpt:['gpt3','gpt4','gpt5','gpt6']}
  for(const [key,ids] of Object.entries(options))if(ids.includes(params.get(key)))state[key]=params.get(key)
  if(params.get('currency')==='USD') state.currency='USD'
  if(['1','3','6','12'].includes(params.get('months'))) state.months=Number(params.get('months'))
  if(state.entry&&params.get('months')==='0')state.months=0
  if(state.pace&&state.scene==='code')state.asks=state.hours
  return state
}
export function directUsage(s){
  if(s.split)return {input:s.rawInput+s.rawCached,cached:s.rawCached,output:s.rawOutput}
  const output=Math.round(s.rawTotal*s.rawOut/100)
  const input=s.rawTotal-output
  return {input,cached:Math.round(input*s.rawHit/100),output}
}

// One batch or one month. Cache reads are a subset of input.
export function habitUsage(s){
  const u=usage({...s,entry:0,months:s.months?1:0})
  if(s.scene==='ocr'){
    return {input:u.pages*s.scanIn+u.reads*s.readIn,output:u.pages*s.scanOut+u.reads*s.readOut,
      cached:(u.pages*s.scanIn*s.scanCache+u.reads*s.readIn*s.readCache)/100}
  }
  return {input:u.input,output:u.output,cached:u.cached??u.input*s.cache/100}
}
export function directFields({input,cached,output}){
  const total=input+output
  const percent=(part,whole)=>whole?Math.round(part/whole*10000)/100:0
  return {rawTotal:Math.round(total),rawHit:percent(cached,input),rawOut:percent(output,total),
    rawInput:Math.round(input)-Math.round(cached),rawCached:Math.round(cached),rawOutput:Math.round(output)}
}
export function usage(s) {
  if(s.entry===1){
    const {input,cached,output}=directUsage(s)
    const n=s.months||1
    return {input:input*n,cached:cached*n,output:output*n}
  }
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
  const calls=monthly*(s.months||1)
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
export function tokenBill(s,item,input,output,cache,hitCount){
  const rates=item.prices.map((v,i)=>item.offpeak?item.offpeak[i]+(v-item.offpeak[i])*s.peak/100:v)
  const cached=rates[2]===null?0:(hitCount??input*cache/100)
  const parts=[(input-cached)*rates[0],output*rates[1],cached*rates[2]].map(v=>v/1e6)
  const original=parts.reduce((a,b)=>a+b,0)
  return {...item,kind:'api',rates,parts,input,output,cached,original,cost:original*exchange(item,s)}
}

export function modelChoices(items) {
  const read=items.filter(isApi)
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

export function estimate(s,items,tools=[],catalog=items) {
  const {extra,fee}=toolUsage(s,tools)
  const rows=baseEstimate(s,items,extra,catalog)
  return rows.map(x=>{
    const model=x.read||x
    const extraCost=model.rates?extra*model.rates[0]*exchange(model,s)/1e6:0
    return {...x,extraCost,fee,cost:x.cost+extraCost+fee}
  }).sort((a,b)=>Number(!!a.reason)-Number(!!b.reason)||a.cost-b.cost)
}

function baseEstimate(s,items,extra,catalog) {
  // Aggregate measurements have no request or short-window history.
  if(s.entry===1)s={...s,scene:'dsh'}
  const u=usage(s)
  if(s.scene==='ocr'&&s.flow)return pairs(s,items,u)
  const current=catalog.find(x=>x.id===s.comparePlan)
  const origin=current&&needsSample(current)?{...current,q:{model:sourceModels(current).includes(s.compareApi)?s.compareApi:targetModel(current,s)}}:null
  return items.map(item=>{
    const factor=exchange(item,s)
    if(s.scene==='ocr') return item.kind==='ocr'?ocrCost(s,u,item,factor):null
    if(item.kind==='ocr') return null
    if(isApi(item)) return tokenBill(s,item,u.input,u.output,s.cache,u.cached)
    if(['code','dsh'].includes(s.scene)&&needsSample(item)&&!['kiro','afp'].includes(item.source)){
      const model=targetModel(item,s,origin)
      const q=pricedQuota(item,{...s,compareApi:model},catalog)
      if(q.rates)return subscription(s,u,item,factor,extra,q,loadWeights(s))
    }
    return subscription(s,u,item,factor,extra)
  }).filter(Boolean)
}

export function compareCosts(s,rows){
  if(s.entry!==1&&s.scene!=='code'&&s.scene!=='dsh')return null
  const pick=(kind,id)=>rows.find(x=>x.kind===kind&&x.id===id)||rows.find(x=>x.kind===kind)
  const api=pick('api',s.compareApi)
  const plan=rows.find(x=>x.kind==='sub'&&x.id===s.comparePlan)||pick('sub','miplan0')
  if(!plan||!api)return null
  const {capacity,quota}=plan
  // The daily prompt count changes. Explicit monthly tool counts stay fixed.
  const pricePerUnit=api.original*exchange(api,s)/(s.scene==='code'&&s.entry!==1?s.asks:1)
  const gap=plan.original*exchange(plan,s)-api.extraCost
  const parity=gap<=0?0:pricePerUnit>0?gap/pricePerUnit:null
  const matched=api.id===plan.model
  const difference=api.cost-plan.cost
  // Only a monthly MiMo pool has a straightforward same-model spillover estimate.
  const mixedCost=matched&&plan.type==='credit'&&plan.reason?
    plan.cost+(api.cost-api.fee)*(1-plan.prices[1]/plan.used):null
  return {api,plan,quota,matched,difference,parity,capacity,mixedCost}
}
