// Each allowance stays in its own billing unit. No generic request → token ratio.
export const isApi=x=>!x.kind&&x.prices.length===3
export const meters={cop:'GitHub AI Credits',kiro:'Kiro Credits',atp:'百炼 Credits',afp:'方舟文本 AFP'}
const format=n=>n.toLocaleString('zh-CN',{maximumFractionDigits:2})
export function flashSale(date=new Date()){
  const day=new Date(date.getTime()+8*3600000).toISOString().slice(0,10)
  return day>='2026-11-24'&&day<='2026-12-24'
}
export function allowance(item,s){
  const [fee,a,b,c]=item.prices
  const unit=(size,label,total,terms,more={})=>({size,label,total,terms,...more})
  if(c)return unit(1000,'千次请求',c,'约 '+[a,b,c].map(format).join(' / ')+' 次 · 5 小时 / 周 / 月',{caps:[a,b,c]})
  if(item.kind==='credit'){
    const pro=s.compareApi==='mi2'
    return unit(1e8,'亿 Credits',a,format(a/1e8)+' 亿 Credits / 月',{
      model:pro?'mi2':'mi1',modelName:'MiMo V2.6 '+(pro?'Pro':'Flash'),
      rates:pro?[300,2.5,600]:[100,2,200],scale:(1-.002*s.night),caps:[null,null,a]})
  }
  if(item.kind==='points'){
    const flash=s.compareApi!=='glm3'
    const sale=flash&&flashSale()&&s.months<=1&&s.promo
    const rates=flash?(sale?[1.15,.28,4]:[2.3,.56,8]):[4.6,1.1,16]
    return unit(1000,'千积分',b*30/7,format(a)+' / 5 小时 · '+format(b)+' / 周 · 约 '+format(b*30/7)+' 积分 / 30 天',{
      model:flash?'glm1':'glm3',modelName:flash?'GLM-5.3-Flash':'GLM-5.4',sale,
      rates,scale:(.5+s.glmPeak/200)/10000,caps:[a,b,null]})
  }
  if(item.kind==='go'){
    const model=Object.hasOwn(item.goModels,s.compareApi)?s.compareApi:'ds0'
    const [modelName,go,plus,i,o,h]=item.goModels[model]
    const total=item.id==='go0'?go:plus
    const caps=[total*.2,total*.5,total]
    return unit(1,'$1 额度',total,caps.map(n=>'$'+format(n)).join(' / ')+' · 5 小时 / 周 / 月',{
      model,modelName,caps,rates:[i,h,o],scale:(model.startsWith('ds')?1+s.peak/100:1)/1e6})
  }
  if(item.kind==='meter'){
    const afp=item.source==='afp'
    const details=afp?' · 5 小时 '+format(a/10)+' / 周 '+format(a*.35):
      item.source==='cop'?' · 基础 '+fee*100+' + 浮动 '+format(a-fee*100):''
    return unit(100,'百 '+(afp?'AFP':'Credits'),a,format(a)+' '+meters[item.source]+' / 月'+details,
      {caps:afp?[a/10,a*.35,a]:[null,null,a]})
  }
  const base={kim:'Go 的 Agent',pro:'Pro 的周',grok:'Plus 的周'}[item.source]
  return unit(null,null,null,base?item.relative+' × '+base+'额度':item.window||'每周共享额度')
}

export function effective(fee,quota,percent){
  if(!quota.total||percent<=0)return null
  return fee*quota.size/(quota.total*percent/100)
}
export function availableTerms(item){
  return ['obiz','cteam'].includes(item.source)?{12:item.prices[1]*12}:item.terms||{}
}

// Only compare whole billing periods. Never charge a year for a shorter stay.
export function billing(item,months=1,prepay=false){
  const full=item.prices[0]*months
  let term=1,upfront=item.prices[0]
  if(prepay){
    for(const [period,amount] of Object.entries(availableTerms(item))){
      if(months%period===0&&amount/period<upfront/term){
        term=Number(period)
        upfront=amount
      }
    }
  }
  const total=upfront*(months/term)
  return {term,upfront,total,monthly:total/months,saved:full-total}
}

export function subscription(s,u,item,factor,extra,calibrated,distribution){
  const type=item.kind||(item.prices.length===4?'calls':'dynamic')
  const session=s.scene==='dsh'
  if(s.scene==='agent'||(s.scene!=='code'&&!session&&type!=='dynamic'))return null
  if(session&&!calibrated&&!['credit','points','go'].includes(type))return null
  const months=s.months||1
  const bill=billing(item,months,s.prepay)
  const original=bill.total
  const q=calibrated||allowance(item,s)
  const row={...item,kind:'sub',type,bill,original,cost:original*factor,q,model:q.model,
    reason:'',quota:[],capacity:null,uncertain:false}
  if(type==='dynamic'&&!calibrated||(type==='meter'&&!s[item.source]))return {...row,uncertain:true}
  if(type==='calls'){
    row.used=u.windows[2]
    row.capacity=Math.min(q.caps[0]*Math.max(1,s.hours/5),q.caps[1]/Math.min(s.days,7),q.caps[2]/s.days)/s.calls
  }else if(type==='meter'){
    row.used=s[item.source]
  }else{
    const [input,hit,out]=q.rates
    const cached=u.cached??u.input*s.cache/100
    row.base=((u.input-cached)*input+cached*hit+u.output*out)*q.scale/months
    row.fixed=extra*input*q.scale/months+(type==='points'?s.mcp*1.2:0)
    row.used=row.base+row.fixed
    if(q.estimate&&!row.used&&u.input+u.output)row.uncertain=true
  }
  const labels=['5 小时','周','月']
  const weights=distribution||(session?[null,null,1]:[Math.min(1,5/s.hours)/s.days,Math.min(s.days,7)/s.days,1])
  let ceiling=Infinity
  q.caps.forEach((cap,i)=>{
    if(!cap||weights[i]===null)return
    ceiling=Math.min(ceiling,cap/weights[i])
    const used=type==='calls'?u.windows[i]:row.used*weights[i]
    row.quota.push({cap,used,label:labels[i]})
  })
  if(session&&!calibrated&&type!=='credit'){
    row.uncertain=true
    if(type==='points')row.quota.push({cap:q.total,used:row.used,label:'30 天参考'})
  }else if(row.base>0)row.capacity=Math.max(0,ceiling-row.fixed)/row.base*(session?1:s.asks)
  row.reason=row.quota.filter(x=>x.used>x.cap+1e-8).map(x=>x.label).join('、')
  if(type==='credit'&&row.reason)row.reason='月度 Credits'
  return row
}
