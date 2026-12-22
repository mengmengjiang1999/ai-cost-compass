import {estimate} from './calc.mjs'

export const isChatGPT=x=>['plus','opro','obiz'].includes(x.source)
export const grants=db=>Object.fromEntries(db.extras.filter(x=>x.source==='ogrant').map(x=>[x.plan,x.prices[0]]))

// The grant pays eligible API invoices only. Never spend it against Codex sessions.
export function combinedBill(fee,spend,grant,active){
  const used=active?Math.min(spend,grant):0
  const extra=Math.max(0,spend-used)
  return {used,extra,total:fee+extra}
}
export function businessBill(db,standard,premium,annual,spend,active){
  const grant=grants(db)
  const period=annual?12:1
  const fees=id=>db.items.find(x=>x.id===id).prices[Number(annual)]
  const fee=(standard*fees('biz0')+premium*fees('biz1'))*period
  const pool=Math.min(grant.limit,standard*grant.biz0+premium*grant.biz1)*period
  return {fee,pool,...combinedBill(fee,spend*period,pool,active)}
}
export function ocrSpend(db,s){
  if(s.entry||s.scene!=='ocr'||!s.flow)return null
  const rows=estimate({...s,currency:'USD'},db.items)
  if(rows.length!==1)return null
  const {scan,read,extraCost}=rows[0]
  if(scan.source!=='gpt'&&read.source!=='gpt')return null
  return ((scan.source==='gpt'?scan.cost:0)+(read.source==='gpt'?read.cost+extraCost:0))/(s.months||1)
}

export function chatGuide({db,state,show,source,choose,stale}){
  const $=q=>document.querySelector(q)
  const plans=db.items.filter(isChatGPT)
  const grant=grants(db)
  const models=db.extras.filter(x=>x.source==='orange')
  const linked=ocrSpend(db,state)
  const refs=['plus','opro','orange','obiz','ogrant']
  const pending=refs.filter(id=>stale(db.sources[id]))
  const amount=v=>v.toLocaleString('zh-CN',{maximumFractionDigits:2})
  const usd=v=>'$'+amount(v)
  const field=(id,label,value,max,step=1)=>`<label>${label}<input id="${id}" type="number" min="0" max="${max}" step="${step}" value="${value}"></label>`
  show('ChatGPT 各档对比',`<div id="chatGuide">
    <div class="chatControls">
      <label>显示货币<select id="cgCurrency"><option value="CNY">人民币 ¥</option><option value="USD">美元 $</option></select></label>
      ${field('cgTasks','每月完成任务数',state.actualTasks||'',1e8)}
      ${field('cgSpend','另用 OpenAI API（美元/月）',0,1e9,.01)}
      <label class="grantChoice"><input id="cgActive" type="checkbox">模拟已领取完整赠额</label>
    </div>
    ${linked!==null?`<button id="useOcr">带入当前 OCR 的 OpenAI 用量 · ${usd(linked)} / ${state.months?'月':'批'}</button>（仅计这两步中的 OpenAI 模型费用）`:''}
    <p class="chatNote" id="cgNote"></p>
    ${pending.length?'<p class="warn">'+pending.map(id=>db.sources[id].title).join('、')+' 待复查，沿用上次核验值。</p>':''}
    <div id="cgInsight" aria-live="polite" hidden></div>
    <section id="cgPersonal"></section>
    <div id="cgModel"><label>Codex 本地消息估计<select id="cgModelSelect">${models.map((x,i)=>`<option value="${i}">${x.name}</option>`).join('')}</select></label>
      <div id="cgRange"></div>
      <small>每 5 小时的参考范围。云端任务、推理强度、上下文和工具会改变消耗。还会受周限额约束，不能直接乘成月额度。</small>
    </div>
    <section id="cgBusiness"></section>
    <details class="cgTeam"><summary>计算团队混合席位与年付总额</summary>
      <div class="chatControls">${field('cgStandard','Standard 席位',1,200)}${field('cgPremium','Premium 席位',0,200)}
      <label class="grantChoice"><input type="checkbox" id="cgAnnual">按年预付</label></div><p id="cgTeamTotal"></p>
      <small>上方 API 支出按整个团队填写。月付额度按工作区合并封顶，年付按完整 12 个月一次发放。假设席位全年不变。</small>
    </details>
    <p>Enterprise、Edu 等按合同报价，未计入数值排名。<a href="https://openai.com/business/pricing/" target="_blank" rel="noopener">企业方案 ↗</a></p>
    <h3>如何读这张表</h3>
    <p>月费差价按同组上一档计算。每项成本只摊订阅费，假定各档都能完成所填任务数。未公布统一次数的档位请查看「设置 → 用量」。Pro 价格倍数不代表周额度倍数。</p>
    <p>合计 = 月费 + 另外使用的 OpenAI API 费用 − 实际抵扣。赠额列为符合条件时的完整周期上限。订阅满 7 天后才可申请，须由所有者绑定一个 API 组织并激活。首期按剩余时间折算，到期不结转。仅填可抵扣的 API 费用，不含通过 API Key 使用 Codex、第三方渠道或其他厂商的费用。赠额不增加 ChatGPT 或 Codex 登录额度。</p>
    <div class="cgRefs">${refs.map(id=>'<div>'+source(id)+'</div>').join('')}<a target="_blank" rel="noopener" href="https://help.openai.com/en/articles/20001625-understanding-chatgpt-and-codex-shared-usage-limits">共享用量规则 ↗</a> · <a href="https://chatgpt.com/pricing/" target="_blank" rel="noopener">功能表 ↗</a></div>
  </div>`)
  $('#cgCurrency').value=state.currency
  const index=models.findIndex(x=>db.items.find(api=>api.id===state.compareApi)?.name===x.name)
  if(index>=0)$('#cgModelSelect').selectedIndex=index
  function draw(){
    const cny=$('#cgCurrency').value==='CNY'
    const cash=v=>{
      const value=v*(cny?state.rate:1)
      return (value>0&&value<.01?'＜':'')+(cny?'¥':'$')+amount(value>0&&value<.01 ? .01 : value)
    }
    const active=$('#cgActive').checked
    const spend=+$('#cgSpend').value
    const tasks=+$('#cgTasks').value
    const valid=['cgSpend','cgTasks'].every(id=>$('#'+id).validity.valid)
    $('#cgNote').textContent=valid?'美国月付标价，未计税。'+(cny?'按 1 美元 ≈ '+state.rate+' 元换算。':'')+(active?'合计已按完整周期模拟抵扣。':'合计暂不扣赠额。'):'请按有效范围输入非负金额和整数任务数。'
    const plus=plans.find(x=>x.id==='plus14').prices[0]
    const pro=plans.find(x=>x.id==='plus15').prices[0]
    const offset=combinedBill(pro,spend,grant.plus15,active)
    const delta=offset.total-(plus+spend)
    const insight=$('#cgInsight')
    insight.hidden=!valid||!active
    const verdict=Math.abs(delta)<1e-8?'两档合计持平':(delta<0?'Pro 100':'Plus')+' 每月少付 '+cash(Math.abs(delta))
    const point=pro>plus&&pro-plus<=grant.plus15?' · API 月消费达到 '+usd(pro-plus)+' 时持平':''
    insight.textContent='Plus 与 Pro 100 · '+verdict+point+'。仅比较相同的额外 API 支出和订阅费。'
    function group(business){
      const list=plans.filter(x=>(x.source==='obiz')===business)
      return `<h3>${business?'Business · 每席月付':'个人 · 每月'}</h3>
        <div class="cgRow cgHead"><span>档位与用量窗口</span><span>基础月费</span><span>API 赠额上限</span><span>每项成本</span><span>月合计</span></div>`+
        list.map((plan,i)=>{
          const fee=plan.prices[0],delta=i?fee-list[i-1].prices[0]:0
          const limit=grant[plan.id]||0
          const {total,used}=combinedBill(fee,spend,limit,active)
          const name=plan.name.replace('ChatGPT ','').replace('Business ','')
          return `<div class="cgRow" data-tier="${plan.id}">
            <div class="cgName"><strong>${name}</strong><span>${plan.window}</span><small>${plan.note}${business?' 年付折合 '+usd(plan.prices[1])+' / 席 / 月。':''}</small></div>
            <div data-caption="月费"><b>${cash(fee)}</b><small>${i?'比上档 '+(delta>0?'+':'')+cash(delta):usd(fee)+' / 月'}</small></div>
            <div data-caption="API 赠额">${limit?usd(limit):'—'}<small>${limit&&active&&valid?'已抵 '+usd(used):''}</small></div>
            <div data-caption="每项成本">${valid&&tasks?cash(fee/tasks):'—'}</div>
            <div data-caption="月合计" class="cgTotal"><b>${valid?cash(total):'—'}</b><button data-compare="${plan.id}">与 API 比 ↗</button></div>
          </div>`
        }).join('')
    }
    $('#cgPersonal').innerHTML=group(false)
    $('#cgBusiness').innerHTML=group(true)
    const [lo,hi,blo,bhi]=models[$('#cgModelSelect').value].prices
    $('#cgRange').textContent=`Plus 约 ${amount(lo)}–${amount(hi)} 条 · Business Standard 约 ${amount(blo)}–${amount(bhi)} 条`
    const standard=+$('#cgStandard').value,premium=+$('#cgPremium').value
    const annual=$('#cgAnnual').checked
    const {fee,pool,total}=businessBill(db,standard,premium,annual,spend,active)
    $('#cgTeamTotal').textContent=!valid||!$('#cgStandard').validity.valid||!$('#cgPremium').validity.valid||standard+premium<1||standard+premium>200?
      '请检查上方输入及席位数，合计支持 1–200 席。':
      `${standard+premium} 席 · ${annual?'全年':'每月'}订阅 ${cash(fee)} · API 赠额上限 ${usd(pool)} · 含 API 合计 ${cash(total)}`
  }
  $('#chatGuide').oninput=draw
  $('#chatGuide').onclick=e=>{
    if(e.target.id==='useOcr'){
      $('#cgSpend').value=linked.toFixed(2)
      draw()
    }
    const id=e.target.dataset.compare
    if(id){
      if($('#cgTasks').validity.valid)state.actualTasks=+$('#cgTasks').value
      $('dialog').close()
      choose(plans.find(x=>x.id===id))
    }
  }
  draw()
}
