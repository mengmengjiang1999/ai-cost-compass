import {team} from './equivalent.mjs'
import {profile} from './workloads.mjs'
import {grants,isChatGPT} from './chatgpt.mjs'
import {availableTerms,effective,isApi,meters} from './subscriptions.mjs'
import {defaults,estimate,limits,preset} from './calc.mjs'
import {usageControls,tokenPlan,tokenLine} from './token-plan.mjs'

const fmt=n=>n.toLocaleString('zh-CN',{maximumFractionDigits:2})
const labels={1:'月付',3:'季付',6:'半年付',12:'年付'}
const order=['big','zplan','go','miplan','tx','ali','ark','atp','afp','cop','kiro','kim','plus','obiz','pro','cteam','google','grok']
const family=x=>x.source==='opro'?'plus':x.source
const titles={plus:'ChatGPT 个人版',obiz:'ChatGPT Business'}
const unit=x=>({go:'美元额度',points:'积分',credit:'Credits',calls:'次请求',meter:meters[x.source]})[x.type]
const quantity=(n,u)=>n>=1e8?fmt(n/1e8)+' 亿 '+u:fmt(n)+' '+u
const money=(n,c)=>(n>0&&n<.01?'＜':'')+(c==='USD'?'$':'¥')+fmt(n>0&&n<.01 ? .01 : n)
const opt=(v,t)=>`<option value="${v}">${t}</option>`
export function tierRows(db,state,goModel,miModel=state.compareApi,glmModel=state.compareApi){
  const plans=db.items.filter(x=>x.kind!=='ocr'&&!isApi(x))
  const monthly={...state,entry:0,scene:'code',months:state.months||1}
  if(state.entry!==1&&!['code','dsh'].includes(state.scene)){
    for(const key of ['searches','fetches','zsearch','localCalls','customCalls'])monthly[key]=0
  }
  // Keep a common workload while allowing each family its own model.
  const simulate=s=>{
    const compute=(items,compareApi)=>estimate({...s,compareApi},items,db.tools,db.items)
    return [...compute(plans.filter(x=>!['go','credit','points'].includes(x.kind)),s.compareApi),
      ...compute(plans.filter(x=>x.kind==='credit'),miModel),
      ...compute(plans.filter(x=>x.kind==='points'),glmModel),
      ...compute(plans.filter(x=>x.kind==='go'),goModel)]
  }
  const calculated=new Map(simulate(monthly).map(x=>[x.id,x]))
  const session=state.entry===1||state.scene==='dsh'?new Map(simulate({...state,months:monthly.months}).map(x=>[x.id,x])):null
  return plans.map(item=>{
    const row=session?.get(item.id)||calculated.get(item.id)
    const available=state.entry!==2&&(session?session.has(item.id):state.scene==='code')
    const fx=(item.currency==='USD'?state.rate:1)/(state.currency==='USD'?state.rate:1)
    const {term,total,monthly:fee,saved}=row.bill
    return {...row,available,fx,term,basic:total*fx,monthly:fee*fx,saved:saved*fx,
      usagePercent:available&&row.used!==undefined?100*row.used/row.q.total:null,
      fits:available&&!team(item)&&!row.uncertain&&!row.reason}
  })
}

export function planGuide({db,state,show,source,logo,choose,openChat,initial}){
  const $=q=>document.querySelector(q)
  const go=db.items.find(x=>x.kind==='go')
  const credit=grants(db)
  const s={...state,months:state.months||1}
  const options=new URLSearchParams(location.search)
  const catalog=db.items.filter(x=>x.kind!=='ocr'&&!isApi(x))
  const selected=new Set((options.get('plans')||'').split(',').filter(id=>catalog.some(x=>x.id===id)))
  let only=selected.size>0&&!initial
  const title=id=>titles[id]||db.sources[id].title
  show('订阅套餐对比 · '+catalog.length+' 档',`
    <div class="tierBar">
      <select aria-label="选择供应商" id="vendor">${opt('','全部厂商')+opt('tokens','Token 单价对比')+order.filter(id=>id!=='obiz').map(id=>opt(id,id==='plus'?'ChatGPT 全部档位':title(id))).join('')}</select>
      <select aria-label="对比周期" id="termMonths">${[1,3,6,12].map(n=>opt(n,n+' 个月')).join('')}</select>
      <select aria-label="对比币种" id="termCurrency">${opt('CNY','人民币 ¥')+opt('USD','美元 $')}</select>
      <label><input id="usePrepay" type="checkbox">优先优惠预付</label>
      <button id="comparePicked"></button><button id="clearPicked">清空</button>
    </div>
    <div class="guideTools">
      <label>小米 <select id="miModel">${['mi1','mi2'].map(id=>opt(id,go.goModels[id][0])).join('')}</select></label>
      <label>智谱 / Z.ai <select id="glmModel">${['glm1','glm3'].map(id=>opt(id,go.goModels[id][0])).join('')}</select></label>
      <label>OpenCode <select id="goModel">${Object.entries(go.goModels).map(([id,[name]])=>opt(id,name)).join('')}</select></label>
      <button id="tierShare">复制对比链接</button>
      <button id="tokenMode">只看 Token 单价 →</button>
      <button id="cgGuide">ChatGPT 赠额与团队测算 →</button>
    </div>
    <div id="guideUsage"></div>
    <details id="tierInputs"><summary id="loadSummary"></summary>
      <div id="tierFields" class="ocr-fields"></div>
      <p>实测数据按每月填写，填 0 表示未知。每个平台的积分独立核算。其他参数沿用主页，关闭弹窗后可再调整。</p>
    </details>
    <p id="guideTip"></p>
    <div id="guideList"></div>
    <p class="tierFoot">按单人或单席估算。对比表只计订阅费与已填的独立工具费，不含税、追加包和赠额抵扣。优惠预付取能覆盖整个周期的最低已核验价格，假设续订同价。未列出预付价时按月累计。单价和单位分摊只算基础费。不同厂商积分不能互换。只公布相对倍率时按各自基准估算，不代表固定请求次数。</p>`)
  const vendor=$('#vendor'),goSelect=$('#goModel'),term=$('#termMonths')
  const mi=$('#miModel'),glm=$('#glmModel')
  const controls=usageControls($('#guideUsage'),'fill',patch=>{Object.assign(s,patch);draw()})
  const choice=initial||options.get('vendor')
  if(choice==='tokens')vendor.value='tokens'
  if(order.includes(choice))vendor.value=choice==='obiz'?'plus':choice
  goSelect.value=Object.hasOwn(go.goModels,s.compareApi)?s.compareApi:'ds0'
  if(Object.hasOwn(go.goModels,options.get('goModel')))goSelect.value=options.get('goModel')
  for(const select of [mi,glm]){
    const model=options.get(select.id)||s.compareApi
    if([...select.options].some(o=>o.value===model))select.value=model
  }
  if(!initial&&options.has('fill')&&Number.isFinite(Number(options.get('fill'))))s.fill=Math.round(100*Math.max(0,Math.min(100,Number(options.get('fill')))))/100
  term.value=s.months
  $('#termCurrency').value=s.currency
  $('#usePrepay').checked=!!s.prepay
  const fields={actualTasks:'每月任务数',...meters}
  if(!s.entry&&s.scene==='code')Object.assign(fields,{...(s.pace?{}:{asks:'每日任务量'}),days:'每月使用天数',hours:'每天使用小时数',glmPeak:'智谱高峰 %',mcp:'智谱 MCP 次数',night:'小米夜间 %'})
  $('#tierFields').innerHTML=Object.entries(fields).map(([id,name])=>{
    const [min,max]=limits[id]
    return `<label>${name}<input type="number" min="${min}" max="${max}" data-param="${id}" value="${s[id]}"></label>`
  }).join('')
  const cash=v=>money(v,s.currency)
  const signed=v=>Math.abs(v)<1e-6?'同价':(v<0?'−':'+')+cash(Math.abs(v))
  function draw(){
    s.months=Number(term.value)
    s.prepay=Number($('#usePrepay').checked)
    s.currency=$('#termCurrency').value
    const percent=s.fill
    const compact=!only&&vendor.value==='tokens'
    const rows=tierRows(db,s,goSelect.value,mi.value,glm.value)
    const ids=new Map(rows.map(x=>[x.id,x]))
    const visible=compact?rows.filter(tokenPlan):only?[...selected].map(id=>ids.get(id)):rows.filter(x=>!vendor.value||family(x)===vendor.value||(vendor.value==='plus'&&isChatGPT(x)))
    mi.parentElement.hidden=!visible.some(x=>x.type==='credit')
    glm.parentElement.hidden=!visible.some(x=>x.type==='points')
    goSelect.parentElement.hidden=!visible.some(x=>x.type==='go')
    controls(s,visible)
    $('#guideUsage').hidden=!visible.some(x=>x.q.total||x.relative)
    $('#dialogTitle').textContent=compact?'Token 单价对比 · '+visible.length+' 档':'订阅套餐对比 · '+catalog.length+' 档'
    $('#tokenMode').textContent=compact?'全部套餐 →':'只看 Token 单价 →'
    $('#cgGuide').hidden=$('#comparePicked').hidden=compact
    $('#guideList').classList.toggle('compact',compact)
    $('#usePrepay').disabled=s.months===1
    $('#comparePicked').disabled=!selected.size
    $('#comparePicked').textContent=only?'返回全部':'只看已选 ('+selected.size+')'
    $('#clearPicked').hidden=compact||!selected.size
    $('#loadSummary').textContent=(s.entry===1?'沿用手填 Token，窗口限制需核对':s.entry===2?'各档分别按所选比例试算':s.scene==='code'?`每天 ${s.asks} ${s.pace?'开发小时':'项任务'} · 每月 ${s.days} 天 · 每单位 ${s.calls} 次调用`:s.scene==='dsh'?'沿用 DSH 会话总量，窗口限制需核对':'仅比较订阅价格与标称额度')+' · 调整用量与实测值'
    $('#guideTip').textContent=(only?'以第一个勾选的套餐为基准，差价按整个周期计算。':'勾选不同厂商或档位可放在一起比较。差价默认与同系列上一档比较。')+' 1 美元 ≈ '+s.rate+' 元。'
    if(compact)$('#guideTip').textContent='单价按每百万 Token 计算，仅含模型用量。API 按同模型直购价，未列缓存价按普通输入算。1 美元 ≈ '+s.rate+' 元。'
    const groups=compact?order.filter(id=>visible.some(x=>family(x)===id)):only?['picked']:order.filter(id=>visible.some(x=>family(x)===id))
    $('#guideList').innerHTML=groups.map(id=>{
      const group=only?visible:visible.filter(x=>family(x)===id)
      const sources=[...new Set(group.map(x=>x.source))]
      const eligible=group.filter(x=>x.fits)
      const lowest=Math.min(...eligible.map(x=>x.cost))
      const heading=only?'已选 '+group.length+' 档':title(id)
      if(compact){
        const {q}=group[0]
        const model=q.measured?'动态额度 · 详见各档':q.modelName||'按上方百炼账单样本换算'
        const timing=id==='miplan'?'夜间 '+s.night+'%':q.sale?'Flash 限时半价':q.model?.startsWith('glm')&&id!=='go'?'高峰 '+s.glmPeak+'%':q.model?.startsWith('ds')?'高峰 '+s.peak+'%':''
        return `<section class="guideGroup"><div class="guideTitle">${logo(group[0])}<strong>${heading}</strong><span>${model} ${timing}</span></div>
          ${group.map(x=>tokenLine(x,s,db.items,true)).join('')}
          <div class="tierSources">${source(id)} ${q.model?source(db.items.find(x=>x.id===q.model).source):''}</div></section>`
      }
      const header=`<div class="guideTitle">${only?'':logo(group[0])}<strong>${heading}</strong><span>${eligible.length?'当前用量下预计够用 '+eligible.length+' 档':'未确认有可覆盖全部用量的档位'}</span></div>`
      const cards=group.map((x,i)=>{
        const base=i?group[only?0:i-1]:null
        const {q}=x
        const mult=base&&family(x)===family(base)?(!q.measured&&q.total&&base.q.total?q.total/base.q.total:x.relative&&base.relative?x.relative/base.relative:null):null
        const diff=base?signed(x.basic-base.basic):only?'比较基准':'起始档'
        const quotaDiff=mult?' · 额度 '+fmt(mult)+' 倍':''
        const native=n=>money(n,x.currency)
        const retail=availableTerms(x)
        const schedules=Object.entries(retail).map(([n,v])=>labels[n]+' '+native(v)+'（'+native(v/n)+'/月）')
        const priceText=['月付 '+native(x.prices[0]),...schedules].join(' · ')
        const method=labels[x.term]+(s.months>x.term?' × '+s.months/x.term:'')
        const usage=x.usagePercent===null?'':(x.type==='points'?'30 天折算':'预计用掉')+' '+fmt(x.usagePercent)+'%'
        const status=team(x)?'按席计费':!x.available?'仅列标价':x.reason?'超出'+x.reason+'额度':x.uncertain?'额度待确认':'预计够用'
        const active=x.fits&&x.cost===lowest&&group.length>1
        const per=n=>n>0?cash(effective(x.monthly,q,n)):'—'
        let units=q.measured?'<small>'+q.method+' · 可在同量对比中调整</small>':q.total?`<div class="unitPrices">${[25,percent,100].map((n,j)=>`<div${j===1?' class="scenario"':''}><small>用 ${n}%</small>${per(n)}</div>`).join('')}</div><small>每${q.label}成本${x.usagePercent>0&&x.fits?' · 当前 '+per(x.usagePercent):''}</small>`:`<small>${x.note}</small>${credit[x.id]?'<small>可申请 API 赠额上限 $'+credit[x.id]+' / 月</small>':''}`
        if(x.relative&&!q.measured){
          const baseName={kim:'Go 的 Agent',pro:'Pro 的每周',grok:'Plus 的每周'}[x.source]
          const relativeCost=p=>p?cash(x.monthly/(x.relative*p/100)):'—'
          units='<div class="unitPrices">'+[25,percent,100].map((n,j)=>'<div'+(j===1?' class="scenario"':'')+'><small>用 '+n+'%</small>'+relativeCost(n)+'</div>').join('')+'</div><small>每 1 倍基准额度的月费 · 以 '+baseName+'额度为基准</small>'
        }
        const terms=x.type==='credit'&&x.term===12?quantity(q.total*12,'Credits')+' / 年':q.terms
        const amount=q.measured||x.used===undefined||!x.available?'':quantity(x.used,unit(x))+' / 月'
        const taskFee=s.actualTasks?'按 '+s.actualTasks+' 项/月分摊 '+cash(x.monthly/s.actualTasks)+' / 项':
          x.fits&&!s.entry&&s.scene==='code'?(s.pace?'每开发小时 ':'每项任务 ' )+cash(x.monthly/(s.asks*s.days)):''
        const capacity=x.available&&!s.entry&&s.scene==='code'&&x.capacity!==null?' · 约 '+fmt(Math.floor(x.capacity+1e-9))+(s.pace?' 小时/天':' 项/天'):''
        return `<div class="guideRow tierRow" data-id="${x.id}">
          <div class="tierName"><label><input type="checkbox" data-pick="${x.id}" ${selected.has(x.id)?'checked':''}>${only?logo(x):''}${x.name}</label>
            <small>${terms}</small>
            <small>${q.modelName||''} ${q.measured?q.method:amount}${capacity}</small>
            <span class="tierStatus ${x.reason?'warn':x.fits?'fits':''}">${active?'额度内最低 · ':''}${status}${usage?' · '+usage:''}</span>
          </div>
          <div class="tierPrice"><strong>${cash(x.cost)}</strong> <small>${method} · ${cash(x.monthly)}/月</small>
            <small>${diff}${quotaDiff}</small>
            ${x.saved>0?'<small class="fits">比月付省 '+cash(x.saved)+'</small>':''}
            ${x.fee?'<small>总额含工具 '+cash(x.fee)+'</small>':''}
          </div>
          <div class="tierCosts">${units}${tokenPlan(x)?tokenLine(x,s,db.items):''}${taskFee?'<small>'+taskFee+'</small>':''}</div>
          <button data-choose="${x.id}">与 API 比 ↗</button>
          <div class="tierTerms">${priceText}${['obiz','cteam'].includes(x.source)?' / 席':''}${x.type==='credit'&&x.term===12?' · 按全年总额均摊':''}${x.relative||(only&&q.total)?' · '+x.note:''}</div>
        </div>`
      }).join('')
      let note=only||group[0].type==='dynamic'?'':group[0].note
      if(id==='go')note+=' 单独使用 '+goSelect.selectedOptions[0].text+' 估算，额度不可提现。长周期仍按月刷新。'
      if(id==='big'||id==='zplan')note+=' 以周额 × 30 ÷ 7 估计长期月均用量。'
      if(id==='miplan')note+=' 夜间 0–8 点按 0.8 倍扣减。'
      return `<section class="guideGroup">${header}${cards}${note?'<p>'+note+'</p>':''}<div class="tierSources">${sources.map(source).join('<br>')}</div></section>`
    }).join('')
  }
  $('#tierFields').oninput=e=>{
    const k=e.target.dataset.param
    if(k&&e.target.value&&e.target.validity.valid){s[k]=Number(e.target.value);if(k==='hours'&&s.pace)s.asks=s.hours;draw()}
  }
  $('#tierFields').onfocusout=e=>{if(e.target.dataset.param)e.target.value=s[e.target.dataset.param]}
  $('#tierShare').onclick=async()=>{
    const url=new URL(location.pathname,location.origin)
    url.searchParams.set('view','plans')
    if(selected.size&&vendor.value!=='tokens')url.searchParams.set('plans',[...selected].join(','))
    else if(vendor.value)url.searchParams.set('vendor',vendor.value)
    url.searchParams.set('goModel',goSelect.value)
    url.searchParams.set('miModel',mi.value)
    url.searchParams.set('glmModel',glm.value)
    url.searchParams.set('fill',s.fill)
    const base={...defaults,...preset(s.scene),...profile(s.scene,s.pace),pace:0}
    const params=new URLSearchParams({scene:s.scene})
    for(const [k,value] of Object.entries(s)){
      if(k.startsWith('raw')&&!(s.entry===1||s.entry===2&&s.fromDirect))continue
      if(s.scene!=='dsh'&&['misses','hits','generated'].includes(k))continue
      if(k!=='scene'&&value!==base[k])params.set(k,value)
    }
    url.hash=params.toString()
    try{
      await navigator.clipboard.writeText(url.href)
      $('#tierShare').textContent='已复制对比链接'
      setTimeout(()=>{const b=$('#tierShare');if(b)b.textContent='复制对比链接'},2000)
    }catch{prompt('复制对比链接',url.href)}
  }
  $('#cgGuide').onclick=()=>{$('dialog').close();openChat()}
  mi.onchange=glm.onchange=goSelect.onchange=term.onchange=$('#termCurrency').onchange=$('#usePrepay').onchange=draw
  $('#tokenMode').onclick=()=>{only=false;vendor.value=vendor.value==='tokens'?'':'tokens';draw()}
  vendor.onchange=()=>{only=false;draw()}
  $('#comparePicked').onclick=()=>{only=!only;vendor.value='';draw();$('dialog').scrollTop=0}
  $('#clearPicked').onclick=()=>{selected.clear();only=false;draw()}
  $('#guideList').onchange=e=>{
    const id=e.target.dataset.pick
    if(!id)return
    if(e.target.checked)selected.add(id)
    else selected.delete(id)
    if(!selected.size)only=false
    if(only||!selected.size)draw()
    else{
      $('#comparePicked').disabled=false
      $('#comparePicked').textContent='只看已选 ('+selected.size+')'
      $('#clearPicked').hidden=false
    }
  }
  $('#guideList').onclick=e=>{
    const id=e.target.dataset.choose
    if(!id)return
    $('dialog').close()
    Object.assign(state,s)
    const row=catalog.find(x=>x.id===id)
    if(row.kind==='credit')state.compareApi=mi.value
    if(row.kind==='points')state.compareApi=glm.value
    choose(row,goSelect.value)
  }
  draw()
}
