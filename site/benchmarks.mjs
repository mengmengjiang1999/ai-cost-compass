// Research snapshot. Values are estimates, separate from checked list prices.
// All returned rates are percentage points of one native period per million
// [uncached input, cached input, output]. A short cap uses the same units.
const codex='https://wokey.ai/codex-usage-limits?lang=zh'
const claude='https://wokey.ai/claude-usage-limits'
const gemini='https://codingplan.fyi/articles/quota_tests/google-ai/'
const kimi='https://wokey.ai/kimi-code-limits?lang=zh'
const go='https://www.reddit.com/r/codex/comments/1ws8kyv/chatgpt_go_codex_i_hit_my_monthly_limit_after/'
const projection='https://www.inventivehq.com/blog/codex-subscription-usage-measured'
const weeklyUsd={
 // Week, five-hour window, observed accounts, source. Skip retired limits.
 plus14:[82,13,407,codex],plus15:[988,null,11,codex],opro0:[1180,null,36,codex],
 opro1:[1640,null,0,projection],
 pro16:[213,29,32,claude],pro17:[785,63,10,claude],pro18:[2045,null,13,claude],
 cteam0:[208,34,9,claude],cteam1:[985,151,57,claude]
}
export function benchmark(item,api){
 const id=item.id
 if(!api)return null
 const make=(rates,short,url,method,detail)=>({rates,short,url,method,detail,estimated:true})
 if(Object.hasOwn(weeklyUsd,id)){
   const [week,window,n,url]=weeklyUsd[id]
   const [input,output,read]=api.prices
   const date=id==='pro17'?'11/30–12/07':'12/14–12/21'
   const source=n?`Wokey 2026 年 ${date}，${n} 个账号`:'Inventive HQ 跨档推算，缺少本档完整周样本'
   return make([input,read??input,output].map(x=>100*x/week),window?100*window/week:null,url,
     n?'社区估算':'跨档推算',`${source}。每周约 $${week}${window?'，5 小时约 $'+window:''} 的 API 等值。用当前模型标准 API 价模拟扣量，受模型组合、促销和账号差异影响。`)
 }
 if(id==='free0'||id==='chatgo0'){
   const rate=100/9.5
   return make([rate,rate,rate],null,go,id==='free0'?'借用 Go · 低可信':'单人样本 · 低可信',
     (id==='free0'?'Free 缺少独立数据，暂借 Go 作同额度情景。':'')+'2026 年 9 月一位 Go 用户报告月内约 950 万总 Token 用尽。固定总量，未区分缓存与输出，桌面端开放情况及周期请按账号核对。')
 }
 if(item.source==='google'){
   // Normalize the published 95%-cached / 0.5%-output workload.
   const n=Number(id.slice(-1))
   const week=[13.66,13.66,656,3280,13120][n]
   const multiplier={gem12:1,gem13:1,gem11:2,gem10:8}[api.id]
   if(!multiplier||!week)return null
   const reference=.995*(.05+.95*.05)+.005*5
   const via=['免费版 14 笔','借用免费版','Pro 短区间，周额按 4 个窗口','Pro × 5','Pro × 20'][n]
   return make([1,.05,5].map(x=>100*x*multiplier/(week*reference)),n>=2?25:null,gemini,
     [0,2].includes(n)?'社区估算':'跨档推算',
     `Coding Plan 2026/12/19，${via}。Helium 基准约 ${week} 百万 Token/周（输入命中 95%，输出占 0.5%）。按普通输入、缓存、输出 1 / 0.05 / 5 加权，当前模型耗量 × ${multiplier}。`)
 }
 if(item.source==='kim'){
   const multiple={kim0:2/14,kim1:.278,kim2:1,kim3:28/14}[id]
   if(!multiple)return null
   const speed=api.id==='km2'?2:1
   const via={kim0:'借用 Agent 档位比 2/14',kim1:'Pro 8 个账号拟合为 Max 的 27.8%',kim2:'Max 基准',kim3:'借用 Agent 档位比 28/14'}[id]
   return make([8.5,0,82].map(x=>x*speed/(12.5*multiple)),8,kimi,
     ['kim0','kim3'].includes(id)?'跨档推算':'社区估算',
     `Wokey 2026 年 12 月，${via}。Max 每百万普通输入 / 读取 / 输出约扣 5 小时额度的 8.5% / 近 0% / 82%，Highspeed 加倍。每月按 12.5 个窗口计，假设共享池只用于编程。`)
 }
 return null
}
