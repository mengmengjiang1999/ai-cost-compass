import {allowance,billing,isApi} from './subscriptions.mjs'

export const families={miplan:'小米 MiMo',big:'智谱 GLM',zplan:'Z.ai',go:'OpenCode',cop:'GitHub Copilot',plus:'ChatGPT · Codex',pro:'Claude Code',google:'Gemini · Antigravity',kim:'Kimi Code',atp:'百炼 Token Plan',tx:'腾讯云',ali:'百炼 Coding Plan',ark:'方舟 Coding Plan',afp:'方舟 Agent Plan',kiro:'Kiro',grok:'Grok Build',obiz:'ChatGPT Business',cteam:'Claude Team'}
export const family=x=>x.source==='opro'?'plus':x.source
export const isPlan=x=>x.kind!=='ocr'&&!isApi(x)
export const weekly=x=>['plus','obiz','pro','cteam','google','grok'].includes(family(x))
export const needsSample=x=>!x.kind&&x.prices.length===1||x.kind==='dynamic'||['afp','kiro'].includes(x.source)
export const team=x=>['obiz','cteam'].includes(x.source)
export function sampleMap(text=''){
 const map=new Map()
 for(const part of text.split(',').slice(0,80)){
   const [id,count,percent]=part.split(':')
   if(/^[a-z]+\d+$/.test(id)&&+count>=1&&+count<=1e12&&+percent>=.001&&+percent<=100)
     map.set(id,{count:Math.round(+count),percent:+percent})
 }
 return map
}
export function setSample(text,id,count,percent){
 const map=sampleMap(text)
 if(count&&percent)map.set(id,{count,percent})
 else map.delete(id)
 return [...map].map(([key,x])=>[key,x.count,x.percent].join(':')).join(',')
}
export function calibration(item,s,items){
 const map=sampleMap(s.samples)
 const own=map.get(item.id)
 if(own)return {tokens:own.count*100/own.percent,method:'本档实测'}
 // Only published usage ratios, never a price ratio. Kimi Agent multipliers
 // are not asserted to be Code-specific limits.
 if(['pro','grok'].includes(item.source)){
   const base=items.find(x=>x.source===item.source&&map.has(x.id))
   if(base){
     const sample=map.get(base.id)
     return {tokens:sample.count*100/sample.percent*item.relative/base.relative,method:base.name+' 实测 × 周额倍率'}
   }
 }
 return null
}

export function sourceModels(item,rates=[]){
 const f=family(item)
 if(f==='cop')return rates.filter(x=>x.source==='coprate'&&x.min<=Number(item.id.slice(-1))).map(x=>x.model)
 if(f==='google')return ['google0','google1'].includes(item.id)?['gem12','gem13']:['gem12','gem13','gem11','gem10']
 if(f==='plus'||f==='obiz')return ['free0','chatgo0'].includes(item.id)?['gpt3']:['gpt5','gpt4','gpt3','gpt6']
 if(f==='pro'||f==='cteam')return ['anth8','anth7','anth9']
 if(f==='kim')return item.id==='kim0'?['km1']:['km1','km2']
 return {credit:['mi1','mi2'],points:['glm1','glm3'],go:Object.keys(item.goModels||{}),meter:f==='atp'?['qw2','ds0','ds1','glm3']:[]}[item.kind]||[]
}

export function pricedQuota(item,s,items,rates=[]){
 const q=allowance(item,s)
 const api=items.find(x=>x.id===s.compareApi)
 if(item.source==='cop'){
   const rule=rates.find(x=>x.source==='coprate'&&x.model===s.compareApi)
   if(!rule||rule.min>Number(item.id.slice(-1)))return {...q,blocked:true}
   return {...q,model:api.id,modelName:api.name,rates:rule.prices,scale:100/1e6}
 }
 if(!needsSample(item))return q
 const sample=calibration(item,s,items)
 const period=weekly(item)
 const total=period?100*30/7:100
 const cost=sample?100/sample.tokens:null
 return {...q,total,caps:period?[null,100,null]:[null,null,100],measured:true,
   method:sample?.method,model:api?.id,modelName:api?.name,scale:1,rates:sample?[cost,cost,cost]:null}
}

const units={credit:'Credits',go:'美元额度',points:'积分',meter:'AI Credits'}
export function sameLoad(s,db,quote){
 const {result:r,input,hit,out,row:origin}=quote
 if(r.tokens===null)return []
 const weeklyLoad=s.week?1:7/30
 const monthlyLoad=s.week&&!s.singleWeek?30/7:1
 const weights=[weeklyLoad*Math.min(1,5/s.loadHours)/s.loadDays,weeklyLoad,monthlyLoad]
 const counts=[input*(1-hit),input*hit,r.tokens*out]
 const charge=(rates,scale)=>rates.reduce((a,v,i)=>a+counts[i]*v,0)*scale
 const models={credit:s.altMi,points:s.altGlm,go:s.altGo}
 const rows=db.items.filter(isPlan).map(item=>{
   const own=!!origin.q.model&&item.source===origin.source||['big','zplan'].includes(item.source)&&origin.type==='points'
   const model=own?origin.q.model:item.source==='cop'?s.altCop:models[item.kind]
   const state={...s,compareApi:model||s.compareApi}
   const q=pricedQuota(item,state,db.items,db.rates)
   const f=family(item)
   const fx=(item.currency==='USD'?s.rate:1)/(s.currency==='USD'?s.rate:1)
   const bill=billing(item,s.months||1,s.prepay)
   const monthly=bill.monthly*fx
   const seat=team(item)
   const row={item,f,monthly,seat,bill,q,model:q.modelName,current:item.id===origin.id,windows:[],fits:false,
     unit:q.measured?'%':units[item.kind]||'次请求',basis:q.method||'按扣费规则'}
   if(f==='plus'||f==='obiz'){
     const model=['free0','chatgo0'].includes(item.id)?'gpt3':origin.q.model?.startsWith('gpt')?origin.q.model:s.altGpt
     const rule=db.rates.find(x=>x.source==='crate'&&x.model===model)
     if(rule)row.creditNote=rule.name+' · 折合 '+Number(charge(rule.prices,1e-6).toFixed(3))+' 付费积分'
   }
   if(q.blocked)return {...row,reason:'该档不支持所选模型'}
   if(q.measured&&!q.rates)return {...row,reason:'需校准'+(weekly(item)?'周':'月')+'额度'}
   if(q.rates)row.used=charge(q.rates,q.scale)
   else if(f==='atp'){
     if(!s.sampleCredits||!s.sampleTokens)return {...row,reason:'需百炼 Credits 样本'}
     row.used=r.tokens*s.sampleCredits/s.sampleTokens
     row.unit='Credits'
     row.basis='百炼实测'
   }else if(item.prices.length===4){
     if(!s.requestSize)return {...row,reason:'需每次请求 Token 数'}
     row.used=Math.ceil(r.tokens/s.requestSize)
     row.basis='按请求均量'
   }else return {...row,reason:'额度未知'}
   q.caps.forEach((cap,i)=>{
     if(!cap)return
     let used=row.used*weights[i]
     if(item.prices.length===4)used=Math.ceil(used-1e-9)
     row.windows.push({label:['5 小时','周','月'][i],cap,used,pct:100*used/cap})
   })
   row.peak=row.windows.reduce((a,b)=>a.pct>=b.pct?a:b)
   row.fits=row.peak.pct<=100+1e-8
   return row
 })
 const rank=x=>!x.peak?2:x.fits?0:1
 rows.sort((a,b)=>rank(a)-rank(b)||a.monthly-b.monthly||a.item.id.localeCompare(b.item.id))
 return rows
}
