import {isChatGPT} from './chatgpt.mjs'
import {allowance,effective} from './subscriptions.mjs'

const fmt=n=>n.toLocaleString('zh-CN',{maximumFractionDigits:2})
export function planGuide({db,state,show,source,logo,choose,openChat}){
  const $=q=>document.querySelector(q)
  const go=db.items.find(x=>x.kind==='go')
  const plans=db.items.filter(x=>x.kind!=='ocr'&&(x.kind||x.prices.length!==3))
  const order=['big','zplan','go','miplan','tx','ali','ark','atp','afp','cop','kiro','kim','plus','opro','obiz','pro','grok']
  plans.sort((a,b)=>order.indexOf(a.source)-order.indexOf(b.source))
  show('订阅套餐 · '+plans.length+' 档',`
    <div class="guideTools">
      <label>假设用掉 <b id="usageLabel"></b><input type="range" min="0" max="100" value="50" id="fill"></label>
      <select aria-label="选择供应商" id="vendor"><option value="">全部厂商</option>${order.filter(id=>!['opro','obiz'].includes(id)).map(id=>'<option value="'+id+'">'+(id==='plus'?'ChatGPT 全部档位':db.sources[id].title)+'</option>').join('')}</select>
      <label>OpenCode 用 <select id="goModel">${Object.entries(go.goModels).map(([id,[name]])=>'<option value="'+id+'">'+name+'</option>').join('')}</select></label>
    </div>
    <p><button id="cgGuide">对比 ChatGPT 全部档位与 API 赠额 →</button></p>
    <p id="guideTip">按原币月付，未用满仍付整月。单价 = 月费 ÷ 已用额度。不同平台的积分不能互换。短时限额可能让你用不满月额。</p>
    <div id="guideList"></div>`)
  const goSelect=$('#goModel')
  goSelect.value=allowance(go,state).model
  const fill=$('#fill')
  const vendor=$('#vendor')
  $('#cgGuide').onclick=()=>{$('dialog').close();openChat()}
  function draw(){
    goSelect.parentElement.hidden=!!vendor.value&&vendor.value!=='go'
    const dynamic=vendor.value==='plus'
    $('#guideTip').hidden=fill.parentElement.hidden=dynamic
    const percent=Number(fill.value)
    fill.style.setProperty('--p',percent+'%')
    $('#usageLabel').textContent=percent+'%'
    $('#guideList').innerHTML=order.filter(id=>!vendor.value||id===vendor.value||(dynamic&&isChatGPT({source:id}))).map(id=>{
      const group=plans.filter(x=>x.source===id)
      const rows=group.map(item=>{
        const q=allowance(item,item.kind==='go'?{...state,compareApi:goSelect.value}:state)
        const fee=item.prices[0]
        const cash=n=>(item.currency==='CNY'?'¥':'$')+fmt(n)
        const price=n=>n?cash(effective(fee,q,n)):'—'
        const legend=q.total?`每${q.label}成本 · 已用 ${item.kind==='go'?'$'+fmt(q.total*percent/100):fmt(q.total*percent/100/q.size)+' '+q.label}`:'未公布固定总量，按实测任务数核算'
        const unit=q.total?[25,percent,100].map((v,i)=>`<div${i===1?' class="scenario"':''}><small>用 ${v}%</small>${price(v)}</div>`).join(''):'<span class="relative">'+item.note+'</span>'
        return `<div class="guideRow"><div><strong>${item.name}</strong>　<b>${cash(fee)} / 月</b><small>${q.terms}</small><small>${legend}</small></div>
          <div class="unitPrices">${unit}</div>
          <button data-choose="${item.id}">与 API 比 ↗</button></div>`
      }).join('')
      let note=group[0].kind==='dynamic'||!group[0].kind&&group[0].prices.length===1?'':group[0].note
      if(id==='go')note+=' 当前按单独使用 '+goSelect.selectedOptions[0].text+' 计算，美元额度按平台标价消耗，不能提现。未订阅时可用 <a href="https://opencode.ai/docs/console/models/" target="_blank" rel="noopener">Console 按量计费 ↗</a>。'
      if(id==='big'||id==='zplan')note+=' 以周额 × 30 ÷ 7 作为长期月均参考，无固定月池。'
      if(id==='miplan')note+=' 夜间 0–8 点按 0.8 倍扣减。'
      return `<section class="guideGroup"><div class="guideTitle">${logo(group[0])}${source(id)}</div>${rows}${note?'<p>'+note+'</p>':''}</section>`
    }).join('')
  }
  fill.oninput=vendor.onchange=goSelect.onchange=draw
  $('#guideList').onclick=e=>{
    const id=e.target.dataset.choose
    if(!id)return
    $('dialog').close()
    choose(plans.find(x=>x.id===id),goSelect.value)
  }
  draw()
}
