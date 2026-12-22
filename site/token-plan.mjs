import {limits,tokenBill} from './calc.mjs'

export const tokenPlan=x=>!!x.q.rates||x.source==='atp'
export function mix(s){
  if(s.customMix)return {out:s.outPct/100,hit:s.hitPct/100}
  if(s.scene==='dsh'){
    const input=s.misses+s.hits
    if(input+s.generated)return {out:s.generated/(input+s.generated),hit:input?s.hits/input:0}
  }
  return {out:s.output/(s.input+s.output),hit:s.cache/100}
}

// Use a sustainable weekly budget, bounded by any shorter reset window.
// The monthly subscription fee stays fixed, including at zero utilization.
export function tokenEstimate(row,s,items){
  if(!tokenPlan(row))return null
  const {q,monthly}=row
  const share=s.week&&!s.singleWeek?7/30:1
  const budget=s.week?Math.min(q.caps[1]??Infinity,q.total*share):q.total
  const used=budget*s.fill/100
  const fee=monthly*share
  const {out,hit}=mix(s)
  const input=1-out
  const api=items.find(x=>x.id===q.model)
  const apiUnit=api?tokenBill(s,api,input*1e6,out*1e6,hit*100).cost:null
  const weight=q.rates?
    (input*((1-hit)*q.rates[0]+hit*q.rates[1])+out*q.rates[2])*q.scale:
    s.sampleTokens&&s.sampleCredits?s.sampleCredits/s.sampleTokens:null
  const tokens=weight?used/weight:used?null:0
  const full=weight?fee*weight*1e6/budget:null
  return {budget,used,fee,tokens,full,unit:tokens?fee*1e6/tokens:null,apiUnit,
    apiCost:api?apiUnit*tokens/1e6:null,parity:apiUnit?100*full/apiUnit:null}
}

const fmt=(n,d=2)=>n.toLocaleString('zh-CN',{maximumFractionDigits:d})
const pct=n=>Number((n*100).toFixed(2))
const price=(n,s)=>n===null?'—':(s.currency==='CNY'?'¥':'$')+n.toLocaleString('zh-CN',{maximumFractionDigits:n>=10?2:n>=.01?4:7,minimumFractionDigits:2})
export const volume=n=>n===null?'待填账单':n>=1e8?fmt(n/1e8,4)+' 亿':n>=1e4?fmt(n/1e4,3)+' 万':fmt(n)
const quota=(n,row)=>volume(n)+({points:' 积分',go:' 美元额度'}[row.type]||' Credits')
function basis(row,s){
  if(!s.week)return row.type==='points'?'30 天折算':'月额度'
  if(s.singleWeek)return row.q.caps[1]?'周上限':'可用月额'
  return row.type==='points'?'周额度':'周预算'
}
export function tokenSummary(row,s,items){
  const r=tokenEstimate(row,s,items)
  const cost=n=>price(n,s)
  const comparison=r.apiUnit===null?'':`<div>API / 百万<strong>${cost(r.apiUnit)}</strong></div>`
  const note=r.parity===null?'':r.parity>100+1e-8?'用满时 API 仍更便宜。':`用到约 ${fmt(r.parity)}% 时两者持平。`
  const model=row.q.modelName||'百炼账单样本'
  return `<div class="tokenBasis">${model} · ${basis(row,s)} ${quota(r.used,row)} / ${quota(r.budget,row)}</div>
    <div class="tokenStats">
    <div>${s.week?'每周':'每月'} Token<strong>${volume(r.tokens)}</strong></div>
    <div>套餐 / 百万<strong>${cost(r.unit)}</strong></div>
    <div>用满 / 百万<strong>${cost(r.full)}</strong></div>${comparison}</div>
    <p>${s.week&&!s.singleWeek?'每周分摊':'月均订阅费'} ${cost(r.fee)}${r.apiCost!==null?'，同模型同量 API '+cost(r.apiCost):''}。${note}${!s.fill?'零用量无单价，订阅费照收。':''}</p>`
}

export function tokenLine(row,s,items,compact=false){
  const r=tokenEstimate(row,s,items)
  const cost=n=>price(n,s)
  const unit=`<strong>${cost(r.unit)}</strong>`
  const count=`${volume(r.tokens)}${r.tokens===null?'':' Token'}`
  if(!compact)return `<div class="tokenLine">${s.week?'周':'月'}用 ${s.fill}% · ${count}<br>${unit} / 百万 · API ${cost(r.apiUnit)}</div>`
  return `<div class="tokenLineRow">
    <div><b>${row.name}</b><small>月均 ${cost(row.monthly)} · ${basis(row,s)} ${quota(r.budget,row)}</small></div>
    <div><span>${s.week?'周':'月'}用量</span>${count}<small>${quota(r.used,row)}</small></div>
    <div><span>套餐 / 百万</span>${unit}<small>用满 ${cost(r.full)}</small></div>
    <div><span>API / 百万</span>${cost(r.apiUnit)}<small>${r.apiCost===null?'仅按样本估算':'同量 '+cost(r.apiCost)}</small></div>
  </div>`
}

export function usageControls(root,id,update){
  const field=(key,title)=>`<label>${title}<input type="number" data-mix="${key}" min="0" max="${limits[key][1]}" step="${key==='sampleTokens'?1:0.01}"></label>`
  root.classList.add('tokenControls')
  root.innerHTML=`<div class="tokenSlide">
    <div class="tokenPeriod"><button data-week="0">每月</button><button data-week="1">每周</button></div>
    <label for="${id}">用掉 <b id="${id==='fill'?'usageLabel':'tokenPct'}"></b></label>
    <input id="${id}" type="range" min="0" max="100" step="1" aria-label="套餐额度使用比例">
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
    const models=rows.some(x=>x.q.rates)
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
      (s.week?'按每周持续使用估算，周预算和费用均为月均的 7/30，月费照收。':'使用比例只影响单价，月费照收。')+
      (rows.some(x=>x.type==='points')?'智谱与 Z.ai 按周刷新，月均按 30 天折算。':'')+
      (s.week&&rows.some(x=>x.type==='go')?'OpenCode 按月均匀使用，单周上限为月额的 50%。':'')
    $('.tokenMix').hidden=!models
    $('.sample').hidden=!sample
    const {out,hit}=mix(s)
    $('.tokenMix summary').textContent=`${s.customMix?'自定义':s.scene==='dsh'&&s.misses+s.hits+s.generated?'DSH':'使用偏好'} · 输出 ${pct(out)}% · 输入缓存命中 ${pct(hit)}% · 调整比例`
    for(const el of root.querySelectorAll('[data-mix]')){
      const k=el.dataset.mix
      el.defaultValue=k==='outPct'?pct(out):k==='hitPct'?pct(hit):s[k]||''
      if(el!==document.activeElement)el.value=el.defaultValue
    }
  }
}
