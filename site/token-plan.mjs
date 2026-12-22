import {limits,tokenBill,directUsage,habitUsage,scenes} from './calc.mjs'
import {sourceModels,pricedQuota,isPlan} from './equivalent.mjs'
import {isApi,billing} from './subscriptions.mjs'

export const tokenPlan=x=>!!x.q.rates||!!x.q.measured||x.source==='atp'
export function mix(s){
  if(s.customMix)return {out:s.outPct/100,hit:s.hitPct/100}
  if(s.entry===1||s.entry===2&&s.fromDirect||s.scene==='ocr'||s.scene==='dsh'){
    const direct=s.entry===1||s.entry===2&&s.fromDirect
    if(direct&&!s.split)return {out:s.rawOut/100,hit:s.rawHit/100}
    const {input,cached,output}=direct?directUsage(s):habitUsage(s)
    if(input+output)return {out:output/(input+output),hit:input?cached/input:0}
  }
  return {out:s.output/(s.input+s.output),hit:s.cache/100}
}

// Price the same inferred volume across APIs. No monthly multiplier or tool fees.
export function reverseQuote(s,items,rates=[]){
  const plans=items.filter(x=>isPlan(x)&&sourceModels(x,rates).length)
  const item=plans.find(x=>x.id===s.comparePlan)||plans.find(x=>x.id==='miplan0')
  const models=sourceModels(item,rates)
  const apis=items.filter(isApi)
  const options=models.map(id=>apis.find(x=>x.id===id)).filter(Boolean)
  const model=options.find(x=>x.id===s.compareApi)||options[0]
  const q=pricedQuota(item,{...s,compareApi:model.id},items,rates)
  const bill=billing(item,s.months||1,s.prepay)
  const fx=(item.currency==='USD'?s.rate:1)/(s.currency==='USD'?s.rate:1)
  const row={...item,type:item.kind,q,monthly:bill.monthly*fx,bill}
  const result=tokenEstimate(row,s,items,true)
  const {out,hit}=mix(s)
  const input=result.tokens===null?null:result.tokens*(1-out)
  const list=input===null?[]:apis.map(x=>tokenBill(s,x,input,result.tokens*out,hit*100))
    .sort((a,b)=>a.cost-b.cost)
  const selected=list.find(x=>x.id===model.id)
  return {plans,options,model,row,result,input,hit,out,list,selected}
}

// Use a sustainable weekly budget, bounded by any shorter reset window.
// The monthly subscription fee stays fixed, including at zero utilization.
export function tokenEstimate(row,s,items,nativeWeek=false){
  if(!tokenPlan(row))return null
  const {q,monthly}=row
  const share=s.week&&!s.singleWeek?7/30:1
  const budget=s.week?(nativeWeek&&q.caps[1]?q.caps[1]:Math.min(q.caps[1]??Infinity,q.total*share)):q.total
  const used=budget*s.fill/100
  const fee=monthly*share
  const {out,hit}=mix(s)
  const input=1-out
  const api=items.find(x=>x.id===q.model)
  const apiUnit=api?tokenBill(s,api,input*1e6,out*1e6,hit*100).cost:null
  const weight=q.rates?
    (input*((1-hit)*q.rates[0]+hit*q.rates[1])+out*q.rates[2])*q.scale:
    !q.measured&&s.sampleTokens&&s.sampleCredits?s.sampleCredits/s.sampleTokens:null
  const tokens=weight?used/weight:used?null:0
  const full=weight?fee*weight*1e6/budget:null
  return {budget,used,fee,tokens,full,unit:tokens?fee*1e6/tokens:null,apiUnit,
    apiCost:api&&tokens!==null?apiUnit*tokens/1e6:null,parity:apiUnit&&full!==null?100*full/apiUnit:null}
}

const fmt=(n,d=2)=>n.toLocaleString('zh-CN',{maximumFractionDigits:d})
const pct=n=>Number((n*100).toFixed(2))
export const price=(n,s)=>n===null?'—':(s.currency==='CNY'?'¥':'$')+n.toLocaleString('zh-CN',{maximumFractionDigits:n>=10?2:n>=.01?4:7,minimumFractionDigits:2})
export const volume=n=>n===null?'待填账单':n>=1e8?fmt(n/1e8,4)+' 亿':n>=1e4?fmt(n/1e4,3)+' 万':fmt(n)
const quota=(n,row)=>row.q.measured?fmt(n/row.q.total*100)+'% 月均额度':volume(n)+({points:' 积分',go:' 美元额度'}[row.type]||' Credits')
function basis(row,s){
  if(!s.week)return row.type==='points'?'30 天折算':'月额度'
  return row.q.caps[1]?'周额度':s.singleWeek?'可用月额':'周预算'
}
export function tokenLine(row,s,items,compact=false){
  const r=tokenEstimate(row,s,items,true)
  const cost=n=>price(n,s)
  const unit=`<strong>${cost(r.unit)}</strong>`
  const count=`${volume(r.tokens)}${r.tokens===null?'':' Token'}`
  if(!compact)return `<div class="tokenLine">${s.week?'周':'月'}用 ${s.fill}% · ${count}<br>${unit} / 百万 · 裸 API 共 ${cost(r.apiCost)}</div>`
  return `<div class="tokenLineRow">
    <div><b>${row.name}</b>${row.q.measured?'<small>'+row.q.method+' · '+(row.q.modelName||'')+'</small>':''}<small>月均 ${cost(row.monthly)} · ${basis(row,s)} ${quota(r.budget,row)}</small></div>
    <div><span>${s.week?'周':'月'}用量</span>${count}<small>${quota(r.used,row)}</small></div>
    <div><span>套餐 / 百万</span>${unit}<small>用满 ${cost(r.full)}</small></div>
    <div><span>裸 API 总价</span><strong>${cost(r.apiCost)}</strong><small>${r.apiCost===null?'仅按样本估算':cost(r.apiUnit)+' / 百万'}</small></div>
  </div>`
}

export function usageControls(root,id,update){
  const field=(key,title)=>`<label>${title}<input type="number" data-mix="${key}" min="0" max="${limits[key][1]}" step="${key==='sampleTokens'?1:0.01}"></label>`
  root.classList.add('tokenControls')
  root.innerHTML=`<div class="tokenSlide">
    <div class="tokenPeriod"><button data-week="0">每月</button><button data-week="1">每周</button></div>
    <label for="${id}">用掉 <b id="${id==='fill'?'usageLabel':'tokenPct'}"></b></label>
    <input id="${id}" type="range" min="0" max="100" step="0.01" aria-label="套餐额度使用比例">
    <div class="tokenQuick">${[25,50,75,100].map(n=>'<button data-fill="'+n+'">'+n+'%</button>').join('')}</div>
  </div>
  <label class="singleWeek"><input type="checkbox">本月只用这一周</label>
  <div class="tokenExplain"></div>
  <details class="tokenMix"><summary></summary>
    <div class="mixFields">${field('outPct','输出占总量 %')}${field('hitPct','输入缓存命中 %')}<button data-follow>跟随使用偏好</button></div>
    <small>输入含缓存读取。仅试算模型 Token，工具费、额外回传与 MCP 另计。短时集中使用仍受窗口限制。</small>
  </details>
  <details class="sample"><summary>百炼 Token Plan · 填账单换算单价</summary>
    <div class="mixFields">${field('sampleCredits','实耗 Credits')}${field('sampleTokens','总 Token')}</div>
    <small>填同一批纯模型调用的消耗和总 Token（含缓存、输出）。按样本比例外推，换模型或用法请重填。
    <a href="https://help.aliyun.com/zh/model-studio/token-plan-usage-quota" target="_blank" rel="noopener">扣费规则 ↗</a></small>
  </details>`
  const $=q=>root.querySelector(q)
  const slider=$('input[type=range]')
  slider.oninput=()=>update({fill:Number(slider.value)})
  $('.singleWeek input').onchange=e=>update({singleWeek:Number(e.target.checked)})
  root.onclick=e=>{
    const {week,fill,follow}=e.target.dataset
    if(week!==undefined)update({week:Number(week)})
    if(fill!==undefined)update({fill:Number(fill)})
    if(follow!==undefined)update({customMix:0})
  }
  root.oninput=e=>{
    const k=e.target.dataset.mix
    if(!k||!e.target.value||!e.target.validity.valid)return
    const patch={[k]:Number(e.target.value)}
    if(k==='hitPct'||k==='outPct'){
      const other=k==='hitPct'?'outPct':'hitPct'
      patch.customMix=1
      patch[other]=Number($('[data-mix="'+other+'"]').defaultValue)
    }
    update(patch)
  }
  root.onfocusout=e=>{if(e.target.dataset.mix)e.target.value=e.target.defaultValue}
  return (s,rows)=>{
    const models=rows.some(x=>x.q.rates||x.q.measured)
    const sample=rows.some(x=>x.source==='atp')
    const convertible=sample||models
    slider.value=s.fill
    slider.style.setProperty('--p',s.fill+'%')
    $('.tokenSlide b').textContent=s.fill+'%'
    $('.tokenPeriod').hidden=!convertible
    for(const el of root.querySelectorAll('[data-week]'))el.setAttribute('aria-pressed',Number(el.dataset.week)===s.week)
    for(const el of root.querySelectorAll('[data-fill]'))el.setAttribute('aria-pressed',Number(el.dataset.fill)===s.fill)
    $('.singleWeek').hidden=!convertible||!s.week
    $('.singleWeek input').checked=!!s.singleWeek
    $('.tokenExplain').textContent=!convertible?'':s.week&&s.singleWeek?
      '按周上限和整月费用计算。只有月额度时，假设本周可用全部月额。预付按月均成本计。':
      (s.week?'有周额度时按周额度计算，只有月额度时按 7/30 估算周预算。周费用按月均的 7/30 分摊。':'拖动已用比例，查看同等用量的裸 API 总价。订阅费固定。')+
      (rows.some(x=>x.type==='points')?'智谱与 Z.ai 按周刷新，月均按 30 天折算。':'')+
      (s.week&&rows.some(x=>x.type==='go')?'OpenCode 单周上限为月额的 50%，每周都用满会提前耗尽月额。':'')
    if(s.entry===2&&id==='tokenFill'&&s.week&&rows[0].q.caps[1]){
      $('.tokenExplain').textContent=(rows[0].q.measured?'按估算周额度计算。':'按套餐周上限计算。')+(rows[0].type==='go'?'每周最多使用月额度的 50%，仍受月总额限制。':rows[0].q.caps[0]?'集中使用还受 5 小时上限限制。':'')
    }
    $('.tokenMix').hidden=!convertible
    $('.sample').hidden=!sample
    const {out,hit}=mix(s)
    const label=s.customMix?'自定义':s.entry===1||s.entry===2&&s.fromDirect?'手填 Token':scenes[s.scene].label
    $('.tokenMix summary').textContent=`${label} · 输出 ${pct(out)}% · 输入缓存命中 ${pct(hit)}% · 调整比例`
    for(const el of root.querySelectorAll('[data-mix]')){
      const k=el.dataset.mix
      el.defaultValue=k==='outPct'?pct(out):k==='hitPct'?pct(hit):s[k]||''
      if(el!==document.activeElement)el.value=el.defaultValue
    }
  }
}
