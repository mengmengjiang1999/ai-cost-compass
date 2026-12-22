import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {defaults,preset,readParams,estimate,usage,compareCosts} from '../site/calc.mjs'
import {parse,validate} from './check.mjs'
const {items,sources}=JSON.parse(readFileSync(new URL('../site/prices.json',import.meta.url)))
const price=(item,params)=>estimate({...defaults,...params},[item])[0]
const api={prices:[2,8,.04],offpeak:[1,4,.02],currency:'CNY'}
const plan={prices:[40,1200,9000,18000],currency:'CNY'}
test('完整目录、可用价格和来源',()=>{
 for(const x of items){
   assert.ok(sources[x.source].url.startsWith('https://'))
   assert.ok([1,2,3,4].includes(x.prices.length))
   validate([x],[x.prices.concat(x.offpeak||[])])
   const cost=price(x,x.kind==='ocr'?{...preset('ocr'),flow:0,prior:1000}:{}).cost
   assert.ok(['free0','google0'].includes(x.id)?cost===0:cost>0)
 }
})
test('峰谷分摊、缓存和汇率',()=>{
 const base=price(api,{peak:100,cache:0})
 assert.equal(base.cost,(31680000*2+4224000*8)/1e6)
 assert.equal(price(api,{peak:0,cache:0}).cost,base.cost/2)
 assert.equal(price(api,{peak:50,cache:0}).cost,base.cost*.75)
 assert.equal(price(api,{cache:100}).parts[0],0)
 near(price(api,{currency:'USD',rate:7}).cost,price(api).cost/7)
 assert.equal(price({...api,prices:[10,30,null],offpeak:null},{cache:99}).parts[0],316.8)
})
test('时间、额度边界和订阅月费',()=>{
 assert.deepEqual(usage(defaults).windows,[200,1680,5280])
 assert.equal(price(plan,{asks:150,hours:5,days:15,months:12}).reason,'')
 assert.equal(price(plan,{asks:151,hours:5,days:15}).reason,'5 小时、月')
 assert.equal(price(plan,{asks:200,hours:12,days:7}).reason,'周')
 assert.equal(price(plan,{months:12}).cost,480)
 assert.equal(price(plan,preset('write')),undefined)
 assert.ok(estimate({...defaults,...preset('agent')},items).every(x=>x.kind==='api'))
})
test('分享参数限值与回填',()=>{
 assert.deepEqual(readParams('?rate=NaN&scene=constructor&days=-1&months=7'),defaults)
 assert.deepEqual(readParams(new URLSearchParams(defaults)),defaults)
})
test('解析器不跨到相邻模型、不接受空白页面或异常价格',()=>{
 assert.deepEqual(parse('qw','qwen4-max 0&lt;Token≤1M 10 元 30 元 100万Token qwen3.8-max Token≤1M 12元 36元 100万Token'),[[10,30,null]])
 assert.throws(()=>parse('qw','qwen4-max 暂停 20元 qwen3.8-max Token≤1M 12元 36元 100万Token'))
 for(const id in sources)assert.throws(()=>parse(id,'',items))
 for(const v of [NaN,0,1000])assert.throws(()=>validate([plan],[[v,1200,9000,18000]]))
})
test('解析订阅月费、请求上限和 Markdown 报价',()=>{
 assert.deepEqual(parse('tx','Lite 套餐 Pro 套餐 原价 40元/月 200元/月 用量限制 每 5 小时：最多约 1,200 次请求 每周：最多约 9,000 次请求 每订阅月：最多约 18,000 次请求 每5小时：最多约6,000次请求每周：最多约45,000次请求每订阅月：最多约90,000次请求'),[plan.prices,[200,6000,45000,90000]])
 assert.equal(items.filter(x=>x.source==='plus').length,3)
 assert.deepEqual(parse('opro','Pro 100 $100 Pro 200 $200 Pro 500 $500'),[[100],[200],[500]])
 assert.deepEqual(parse('plus','<PricingCard name="Free" price="$0" interval="/month"><PricingCard name="Go" price="$8" interval="/month"><PricingCard name="Plus" price="$20" interval="/month"><PricingCard name="Pro" price="$100" interval="/month">'),[[0],[8],[20]])
 assert.deepEqual(parse('gpt','Standard | Short context input | Short context output | Short context cached input | gpt-6.3-astra | $8 | $40 | $0.4 |',[{name:'GPT-6.3 Astra'}]),[[8,40,.4]])
 assert.deepEqual(parse('gem','## Gemini 4 Carbon example Standard <table>Input price Not available $4.00 Output price (including thinking tokens) Not available $20.00 Context caching price Not available $0.20</table>'),[[4,20,.2]])
})
const pdf={...defaults,...preset('ocr'),flow:0,byTotal:0,files:1,pages:1000,currency:'USD'}
const vision=items.find(x=>x.source==='vision')
const bill=params=>price(vision,{...pdf,...params})
test('识别任务和文本方案互斥，单批不乘天数，分享参数还原',()=>{
 assert.equal(estimate(pdf,items).length,4)
 assert.equal(estimate(defaults,items).length,79)
 assert.deepEqual(readParams(new URLSearchParams(pdf)),pdf)
 assert.equal(readParams('?scene=ocr&months=1').months,1)
 assert.equal(readParams('?scene=agent&months=0').months,1)
 assert.equal(usage({...pdf,pages:3,ratio:50}).pages,2)
 assert.equal(usage({...pdf,ratio:0}).pages,0)
 const row=price(items.find(x=>x.source==='dsocr'),{...pdf,currency:'CNY'})
 assert.equal(row.cost,1.5)
 assert.equal(price(items.find(x=>x.source==='mistral'),pdf).cost,2)
})
test('Google 阶梯价按本次用量增量计算，周期预算每月重置',()=>{
 assert.equal(bill({}).cost,0)
 assert.equal(bill({pages:1001}).cost,.0015)
 assert.equal(bill({prior:900}).cost,1.35)
 assert.equal(bill({prior:4999500}).cost,1.05)
 assert.equal(bill({prior:5000000}).cost,.6)
 assert.equal(bill({months:12,days:2}).cost,18)
 assert.equal(bill({months:12,days:1}).cost,0)
 assert.equal(bill({months:3,days:1,prior:1000,currency:'CNY'}).cost,31.5)
})
test('单独解析 OCR 标准价，拒绝免费档变更',()=>{
 assert.deepEqual(parse('dsocr','文件解析、OCR API 每 1,000 页 1.5元'),[[1.5]])
 assert.deepEqual(parse('mistral','OCR 4.1 $4 /1000 Pages OCR 3 $2 /1000 Pages'),[[2],[4]])
 const t='Document Text Detection 0 count to 1,000 count$0.00 (Free)1,000 count to 5,000,000 count$1.50 5,000,000 count and above$0.60'
 assert.deepEqual(parse('vision',t),[[1.5,.6]])
 assert.throws(()=>parse('vision',t.replace('1,000','2,000')))
})
test('直接输入剩余页数不重复计算 PDF 份数',()=>{
 const batch=readParams('?scene=ocr&byTotal=1&totalPages=1234')
 assert.equal(usage(batch).pages,1234)
 assert.equal(usage({...batch,months:3,days:2}).pages,7404)
})
test('视觉转写和提取分别付费，可同模型、多模型或只提取',()=>{
 const s=readParams('?scene=ocr&totalPages=1000&rate=7')
 assert.equal(estimate(s,items).length,20*21)
 assert.equal(estimate({...s,same:1},items).length,20)
 const [row]=estimate({...s,scanModel:'mi1',readModel:'glm1'},items)
 assert.equal(row.scan.cost,2.7)
 assert.ok(Math.abs(row.read.cost-1.47)<1e-8)
 assert.ok(Math.abs(row.cost-4.17)<1e-8)
 assert.ok(estimate(s,items).every(x=>x.scan.imageInput))
 assert.equal(estimate({...s,ratio:0,scanModel:'mi1',readModel:'glm1'},items)[0].scan.cost,0)
 assert.equal(usage({...s,ratio:25,extractRatio:70}).reads,700)
 assert.equal(readParams('?scene=ocr&byTotal=1&prior=0').flow,0)
})
test('DSH 缓存总量保持精度，工具回传与独立费用不重复计算',()=>{
 const s=readParams('?scene=dsh&misses=1000000&hits=99000000&generated=250000&localCalls=100')
 const model=items.filter(x=>x.id==='mi1')
 const {tools}=JSON.parse(readFileSync(new URL('../site/prices.json',import.meta.url)))
 const cost=values=>estimate({...s,...values},model,tools)[0]
 assert.equal(cost({}).cost,3.48)
 assert.ok(Math.abs(cost({replyTokens:100}).cost-3.49)<1e-8)
 assert.equal(cost({zsearch:100,searches:1000,fetches:1000,customCalls:500}).fee,25)
 assert.equal(cost({searches:1000,months:3}).fee,15)
 assert.equal(cost({}).cached,99000000)
 assert.equal(estimate({...s,benchmarks:0},items).length,33)
 assert.equal(estimate(s,items).filter(x=>x.q?.estimate).length,20)
 const scan=readParams('?scene=ocr&searches=1000')
 assert.equal(estimate(scan,items,tools)[0].fee,5)
})
test('MiMo、GLM 及工具官方价目解析',()=>{
 assert.deepEqual(parse('mif','输入（缓存命中） ¥ 0.02元/百万 tokens 输入（缓存未命中）¥1元/百万 tokens 输出 ¥2元/百万 tokens'),[[1,2,0.02]])
 assert.deepEqual(parse('zai','| GLM-5.3-Flash | $0.15 | $0.03 | Limited-time Free | $0.50 |',items.filter(x=>x.id==='glm1')),[[.15,.5,.03]])
 assert.deepEqual(parse('ztools','| Web Search | $0.01 / use |'),[[10]])
 assert.deepEqual(parse('dstools','Search API（文字） 每 1,000 次成功请求 5元 Fetch API 每 1,000 次成功请求 5元'),[[5],[5]])
})
const compare=changes=>{
 const s={...defaults,...changes}
 const {tools}=JSON.parse(readFileSync(new URL('../site/prices.json',import.meta.url)))
 return compareCosts(s,estimate(s,items,tools))
}
test('小米同模型可以按缓存、输出和夜间用量复算月包，周期与汇率不影响临界点',()=>{
 const legacy=opts=>compare({cache:40,...opts})
 const a=legacy({})
 assert.ok(a.matched)
 assert.equal(a.plan.used,2770944000)
 assert.equal(a.plan.cost,39)
 assert.ok(Math.abs(a.api.cost-27.70944)<1e-7)
 assert.equal(Math.ceil(a.parity),43)
 assert.equal(Math.floor(a.capacity),44)
 const b=legacy({months:12,rate:6,currency:'USD',night:100})
 assert.equal(b.plan.cost,78)
 assert.equal(b.plan.used,a.plan.used*0.8)
 assert.ok(Math.abs(b.parity-a.parity)<1e-7)
 assert.equal(legacy({asks:43}).difference>0,true)
 assert.equal(legacy({asks:44}).plan.reason,'')
 const over=legacy({asks:45})
 assert.ok(over.plan.reason)
 assert.ok(Math.abs(over.api.cost-over.mixedCost-2)<1e-7)
 const pro=legacy({compareApi:'mi2',comparePlan:'miplan1'})
 assert.equal(pro.plan.used,19008000*300+12672000*2.5+4224000*600)
 assert.ok(pro.matched)
})
test('按请求计费的 Coding Plan 独立检查三个窗口和固定工具费',()=>{
 const inputs={comparePlan:'tx11',compareApi:'gpt3'}
 const a=compare(inputs)
 assert.deepEqual(a.quota.map(q=>q.used),[200,1680,5280])
 assert.equal(a.capacity,18000/22/8)
 assert.equal(a.matched,false)
 assert.equal(a.mixedCost,null)
 const b=compare({...inputs,searches:1000,months:3})
 assert.equal(b.plan.cost,135)
 assert.ok(Math.abs(a.parity-b.parity)<1e-7)
 const c=compare({...inputs,localCalls:1000,replyTokens:1000})
 assert.ok(c.parity<a.parity)
 assert.equal(compare({...inputs,asks:160,days:5,hours:4}).plan.reason,'5 小时')
 assert.equal(compare({...inputs,asks:200,days:7,hours:12}).plan.reason,'周')
 assert.equal(compare({...inputs,asks:110}).plan.reason,'月')
 assert.equal(compare({comparePlan:'ali13'}).capacity,90000/22/8)
})
test('会话按月包模拟、空会话与场景切换',()=>{
 const s={scene:'dsh',months:0,misses:0,hits:0,generated:0,comparePlan:'tx11'}
 const a=compare(s)
 assert.equal(a.plan.id,'miplan0')
 assert.equal(a.api.cost,0)
 assert.equal(a.parity,null)
 assert.equal(a.capacity,null)
 assert.equal(compare({...s,misses:1000000,hits:99000000,generated:250000}).plan.used,348000000)
 for(const scene of ['write','agent','chat','ocr'])assert.equal(compare({scene}),null)
 const params=readParams('?comparePlan=tx12&compareApi=glm1&night=50')
 assert.equal(params.compareApi,'glm1')
 assert.equal(params.comparePlan,'tx12')
 assert.equal(params.night,50)
})
test('小米月包自动检查同时验证四档价格、额度与倍率',()=>{
 const t='月度套餐 Lite Standard Pro Max 定价 $6/月，¥39/月 $16/月，¥99/月 $50/月，¥329/月 $100/月，¥659/月 每月额度 41 亿 Credits 110 亿 Credits 380 亿 Credits 820 亿 Credits 年度套餐 输入（命中缓存）Token 输入（未命中缓存）Token 输出 Token mimo-v2.6-pro 2.5 Credits 300 Credits 600 Credits mimo-v2.6-flash 2 Credits 100 Credits 200 Credits'
 assert.deepEqual(parse('miplan',t),[[39,41e8],[99,110e8],[329,380e8],[659,820e8]])
 assert.throws(()=>parse('miplan',t.replace('300 Credits','310 Credits')))
 assert.throws(()=>parse('miplan',t.replace('¥39','')))
})

import {effective,allowance,flashSale} from '../site/subscriptions.mjs'
test('订阅统一分类，动态限额不冒充已覆盖的 API 用量',()=>{
 const all=estimate(defaults,items)
 assert.equal(all.filter(x=>x.kind==='sub').length,58)
 assert.equal(all.filter(x=>x.kind==='api').length,21)
 assert.equal(compare({benchmarks:0,comparePlan:'opro1'}).plan.uncertain,true)
 assert.equal(compare({benchmarks:0,comparePlan:'kim3'}).capacity,null)
 assert.ok(estimate({...defaults,...preset('chat')},items).every(x=>['api','dynamic'].includes(x.type||x.kind)))
})
test('智谱周额按 30 天折算，滚动额度、缓存、活动和工具独立计算',()=>{
 const s={comparePlan:'big0',compareApi:'glm1',calls:1,asks:10,days:10,input:10000,cache:20,output:1000,glmPeak:100,mcp:10}
 const a=compare(s)
 assert.ok(a.matched)
 assert.equal(a.plan.cost,118)
 assert.ok(Math.abs(a.plan.used-(100*(.8*2.3+.2*.56+.8)+12))<1e-8)
 assert.equal(a.plan.q.total,10000*30/7)
 assert.equal(a.quota.length,2)
 assert.equal(compare({...s,glmPeak:0}).plan.used,(a.plan.used-12)/2+12)
 assert.equal(compare({...s,mcp:2000,days:1}).plan.reason,'5 小时')
 assert.equal(compare({...s,compareApi:'glm3',months:12}).plan.q.sale,false)
 assert.equal(flashSale(new Date('2026-12-24T15:59:59Z')),true)
 assert.equal(flashSale(new Date('2026-12-24T16:00:00Z')),false)
 assert.equal(compare({...s,scene:'dsh',months:0}).plan.uncertain,true)
})
test('OpenCode 切换模型会改变额度，5 小时与周额度不相加',()=>{
 const s={comparePlan:'go0',compareApi:'ds0',peak:0,months:1}
 const a=compare(s)
 assert.deepEqual(a.quota.map(x=>x.cap),[20,50,100])
 assert.equal(compare({...s,peak:100}).plan.used,2*a.plan.used)
 assert.equal(compare({...s,compareApi:'mi1'}).plan.q.total,60)
 assert.equal(compare({...s,compareApi:'mi2'}).plan.q.total,15)
 assert.equal(compare({...s,comparePlan:'go1',compareApi:'glm1'}).plan.q.total,180)
 assert.equal(compare({...s,compareApi:'gem10'}).matched,false)
 assert.equal(effective(10,a.plan.q,25),.4)
 assert.equal(effective(10,a.plan.q,100),.1)
 assert.equal(effective(10,a.plan.q,0),null)
})
test('实测 Credits 只影响对应厂商，未用满仍扣全月',()=>{
 const base={comparePlan:'cop0',cop:750,currency:'USD'}
 assert.equal(compare(base).plan.cost,10)
 assert.equal(compare({...base,cop:1500}).plan.cost,10)
 assert.equal(compare({...base,cop:1501}).plan.reason,'月')
 assert.equal(compare({...base,comparePlan:'kiro0'}).plan.uncertain,true)
 assert.equal(compare({comparePlan:'afp0',days:1,hours:2,afp:3000}).plan.reason,'5 小时')
 const q=allowance(items.find(x=>x.id==='tx11'),defaults)
 assert.equal(effective(40,q,50),40/9)
 assert.equal(effective(40,q,100),40/18)
})
test('自动核验区分月付与优惠，额度异常不得静默更新',()=>{
 assert.deepEqual(parse('cop','Copilot Pro $10 USD 1,000 500 1,500 Copilot Pro+ $39 USD 3,900 3,100 7,000 Copilot Max $100 USD 10,000 10,000 20,000'),[[10,1500],[39,7000],[100,20000]])
 assert.throws(()=>parse('cop','Copilot Pro $10 USD 1,000 500 1,600'))
 const body='Lite套餐 Essential套餐 Standard套餐 Pro套餐 定价 39元/月 新用户限时价19.5元/月 79元/月 139元/月 312元/月 每月限额20,000 Credits 45,000 Credits 80,000 Credits 200,000 Credits'
 assert.deepEqual(parse('atp',body),[[39,20000],[79,45000],[139,80000],[312,200000]])
})

import {isChatGPT,combinedBill,businessBill,ocrSpend,grants} from '../site/chatgpt.mjs'
const db=JSON.parse(readFileSync(new URL('../site/prices.json',import.meta.url)))
test('ChatGPT 六个个人档和两种团队席位保留动态限额，免费档不作为保证够用的最低价',()=>{
 const plans=estimate({...defaults,benchmarks:0},items).filter(isChatGPT)
 assert.equal(plans.length,8)
 assert.equal(plans.filter(x=>x.source!=='obiz').length,6)
 assert.ok(plans.every(x=>x.uncertain))
 const free=compare({benchmarks:0,comparePlan:'free0'})
 assert.equal(free.plan.cost,0)
 assert.equal(free.capacity,null)
 assert.equal(free.plan.q.terms,'限量开放')
 assert.throws(()=>validate([items.find(x=>x.id==='free0')],[[1]]))
 assert.throws(()=>validate([items.find(x=>x.id==='plus14')],[[0]]))
 assert.equal(grants(db).plus14,undefined)
})
test('API 赠额启用前不扣，未用满不返现，超额只补差价',()=>{
 assert.deepEqual(combinedBill(100,60,100,false),{used:0,extra:60,total:160})
 assert.deepEqual(combinedBill(100,60,100,true),{used:60,extra:0,total:100})
 assert.deepEqual(combinedBill(100,160,100,true),{used:100,extra:60,total:160})
})
test('Business 按工作区限制月度与年度 API 赠额',()=>{
 const example={items:[{id:'biz0',prices:[25,20]},{id:'biz1',prices:[125,100]}],
   extras:[['biz0',20],['biz1',100],['limit',500]].map(([plan,n])=>({source:'ogrant',plan,prices:[n]}))}
 const b=businessBill(example,5,3,false,450,true)
 assert.deepEqual(b,{fee:500,pool:400,extra:50,total:550,used:400})
 assert.equal(businessBill(example,10,4,false,900,true).pool,500)
 assert.deepEqual(businessBill(example,10,4,true,900,true),{fee:7200,pool:6000,used:6000,extra:4800,total:12000})
})
test('只带入 OCR 里选定的 OpenAI 模型消费，排除第三方费用',()=>{
 const s={...defaults,...preset('ocr'),scanModel:'mi1',readModel:'gpt3',searches:1000,localCalls:3,replyTokens:30}
 const r=estimate({...s,currency:'USD'},db.items,db.tools)[0]
 assert.equal(ocrSpend(db,s),r.read.cost+r.extraCost)
 assert.equal(ocrSpend(db,{...s,readModel:'mi2'}),null)
 assert.equal(ocrSpend(db,{...s,scanModel:'all'}),null)
 assert.equal(ocrSpend(db,{...s,flow:0}),null)
 assert.ok(Math.abs(ocrSpend(db,{...s,months:3,days:1})-ocrSpend(db,s))<1e-7)
})
test('Codex 本地估计解析两列范围，拒绝字段缺失或上下颠倒',()=>{
 const models=[{name:'GPT-6 Luna'}]
 const t='Model Plus Standard Business GPT-6 Luna 350-3,000 320-2,800 Local messages and cloud chats'
 assert.deepEqual(parse('orange',t,models),[[350,3000,320,2800]])
 assert.throws(()=>parse('orange',t.replace('320-2,800',''),models))
 assert.throws(()=>parse('orange',t.replace('350','3200'),models))
})

import {billing,availableTerms} from '../site/subscriptions.mjs'
import {tierRows} from '../site/catalog.mjs'
import {parseTerms} from './check.mjs'
test('完整账期才采用预付，逐月比较不受影响',()=>{
 const plan={prices:[10],terms:{3:28.5,6:55.5,12:108}}
 assert.equal(billing(plan,12,false).total,120)
 assert.deepEqual(billing(plan,6,true),{term:6,upfront:55.5,total:55.5,monthly:9.25,saved:4.5})
 assert.equal(billing({...plan,terms:{3:28.5}},6,true).total,57)
 assert.equal(billing({...plan,terms:{12:108}},6,true).total,60)
 assert.equal(billing({prices:[25,20],source:'obiz'},12,true).total,240)
 assert.equal(billing({prices:[0]},12,true).total,0)
 assert.equal(readParams('?months=6&prepay=1').months,6)
 assert.equal(readParams('?months=6&prepay=1').prepay,1)
})
test('同一用量比较每个档位，价格换算、工具费、超额与 API 对比一致',()=>{
 const state={...defaults,cache:40,asks:45,searches:1000,months:12,prepay:1}
 const rows=tierRows(db,state,'mi1')
 const find=id=>rows.find(x=>x.id===id)
 assert.equal(rows.length,58)
 assert.equal(find('miplan0').fits,false)
 assert.equal(find('miplan1').fits,true)
 assert.equal(find('free0').fits,false)
 assert.equal(find('cop1').fits,false)
 assert.ok(find('miplan0').usagePercent>100)
 assert.equal(find('go0').fee,60)
 assert.equal(find('go0').cost,compare({...state,comparePlan:'go0'}).plan.cost)
 assert.equal(find('go0').basic,availableTerms(find('go0'))[12]*state.rate)
 assert.equal(find('go0').monthly,find('go0').basic/12)
 const alt=tierRows(db,{...state,currency:'USD'},'glm3')
 assert.equal(alt.find(x=>x.id==='go0').model,'glm3')
 assert.equal(alt.find(x=>x.id==='big0').model,'glm1')
 assert.ok(tierRows(db,{...state,scene:'ocr'},'mi1').every(x=>!x.fits&&!x.fee))
 assert.ok(tierRows(db,{...state,scene:'dsh'},'mi1').filter(x=>x.type==='calls').every(x=>!x.available))
})
test('核验月费与预付价分开，拒绝异常折扣和错档',()=>{
 const sections=[{terms:{3:283.2,12:991.2}}]
 assert.deepEqual(parseTerms('big','连续包季 8折 连续包年 7折',sections,[[118]]),[{3:283.2,12:991.2}])
 assert.throws(()=>parseTerms('big','连续包季 9折 连续包年 7折',sections,[[118]]))
 const go=[{terms:{3:28.5,6:55.5,12:108}}]
 const html='Plan 1 month 3 months 6 months 12 months Go $10 $28.50 ($9.50/mo) $55.50 ($9.25/mo) $108 ($9/mo)'
 assert.deepEqual(parseTerms('go',html,go,[[10]]),[go[0].terms])
 assert.throws(()=>parseTerms('go',html,go,[[20]]))
 assert.throws(()=>parseTerms('go',html.replace('$108','$1008'),go,[[10]]))
})

import {mix,tokenEstimate,tokenPlan} from '../site/token-plan.mjs'
const tokenCase=(id,options={})=>{
 const s={...defaults,customMix:1,hitPct:0,outPct:0,...options}
 const row=tierRows(db,s,s.compareApi).find(x=>x.id===id)
 return tokenEstimate(row,s,db.items)
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(b)),[a,b].join(' ≈ '))
test('用量减半，Token 减半、订阅单价翻倍、同量 API 减半，零用量无单价',()=>{
 const row={monthly:39,source:'miplan',q:{total:4.1e9,caps:[null,null,4.1e9],model:'mi1',rates:[100,2,200],scale:1}}
 const run=fill=>tokenEstimate(row,{...defaults,fill,customMix:1,outPct:0,hitPct:0},[{id:'mi1',prices:[1,2,.02],currency:'CNY'}])
 const full=run(100),half=run(50),zero=run(0)
 assert.equal(full.tokens,41e6)
 assert.equal(half.tokens,20.5e6)
 near(half.unit,2*full.unit)
 near(half.full,39/41)
 near(half.parity,3900/41)
 assert.equal(half.apiCost,20.5)
 assert.equal(zero.apiCost,0)
 assert.equal(zero.fee,39)
 assert.equal(zero.unit,null)
 assert.equal(zero.apiUnit,1)
})
test('每周持续用量与只跑一周，分别按周分摊与整月付费',()=>{
 for(const id of ['miplan0','go0','big0','zplan1']){
   const month=tokenCase(id)
   const week=tokenCase(id,{week:1})
   const once=tokenCase(id,{week:1,singleWeek:1})
   near(week.tokens,month.tokens*7/30)
   near(week.unit,month.unit)
   near(once.fee,month.fee)
   near(once.budget,id==='go0'?month.budget/2:id==='miplan0'?month.budget:week.budget)
   near(once.unit,month.unit*month.budget/once.budget)
 }
})
test('按模型、时段和缓存比例反推，DSH 不重复计算缓存或工具费',()=>{
 const base=tokenCase('miplan0')
 near(tokenCase('miplan0',{outPct:100}).unit,base.unit*2)
 near(tokenCase('miplan0',{hitPct:100}).unit,base.unit*.02)
 near(tokenCase('miplan0',{night:100}).unit,base.unit*.8)
 near(tokenCase('miplan0',{compareApi:'mi2'}).unit,base.unit*3)
 const s={...defaults,scene:'dsh',hits:60,misses:20,generated:20,searches:200,localCalls:50,replyTokens:10}
 assert.deepEqual(mix(s),{out:.2,hit:.75})
 near(tokenCase('miplan0',s).unit,base.unit*.612)
 const empty=mix({...s,hits:0,misses:0,generated:0})
 assert.ok(Number.isFinite(empty.out))
 const rows=tierRows(db,{...s,months:12,prepay:1,currency:'USD'},'ds1','mi2','glm3')
 assert.deepEqual([...new Set(rows.filter(tokenPlan).map(x=>x.model).filter(Boolean))].sort(),['anth8','ds1','gem12','glm3','gpt3','gpt5','km1','mi2'])
 const go=rows.find(x=>x.id==='go0')
 near(tokenEstimate(go,s,items).fee,go.bill.monthly)
})
test('账单样本按相同用法外推，未提供时不虚构 Token 或同模型 API',()=>{
 const unknown=tokenCase('atp0')
 assert.equal(unknown.tokens,null)
 assert.equal(unknown.unit,null)
 const known=tokenCase('atp0',{sampleCredits:3.18,sampleTokens:49716})
 near(known.tokens,unknown.used*49716/3.18)
 assert.equal(known.apiUnit,null)
 assert.equal(tokenCase('plus14',{benchmarks:0}),null)
 assert.equal(tokenCase('tx11'),null)
})
test('分享参数保留周月模式、小数比例和样本，越界输入回退',()=>{
 const s=readParams('?week=1&singleWeek=1&fill=73&hitPct=99.6&outPct=0.25&customMix=1&sampleCredits=3.18&sampleTokens=49716')
 assert.deepEqual([s.fill,s.week,s.singleWeek,s.sampleCredits,s.sampleTokens],[73,1,1,3.18,49716])
 near(mix(s).out,.0025)
 near(mix(s).hit,.996)
 assert.equal(readParams('?fill=-1&week=5').fill,defaults.fill)
 assert.equal(readParams('?fill=0').fill,0)
})

import {directFields,directUsage,habitUsage} from '../site/calc.mjs'
import {reverseQuote} from '../site/token-plan.mjs'
test('手填总量以输入为命中率分母，使用习惯仅作标注',()=>{
 const s={...defaults,entry:1,rawTotal:1e6,rawHit:50,rawOut:20}
 const u={input:800000,cached:400000,output:200000}
 for(const scene of ['code','chat','write','agent','ocr','dsh']){
   const state={...s,scene}
   assert.deepEqual(usage(state),u)
   const rows=estimate(state,db.items)
   const api=rows.find(x=>x.id==='mi1')
   assert.equal(api.cached,400000)
   assert.ok(!rows.some(x=>x.type==='calls'))
   assert.equal(compareCosts(state,rows).api.id,api.id)
   assert.ok(tierRows(db,state,'ds0').every(x=>Number.isFinite(x.cost)))
 }
 const fields=directFields(u)
 assert.equal(fields.rawInput,400000)
 assert.deepEqual(directUsage({...fields,split:1}),u)
 assert.deepEqual(usage({...s,months:3}),{input:2400000,cached:1200000,output:600000})
 assert.deepEqual(directUsage({...s,rawTotal:0}),{input:0,cached:0,output:0})
})
test('按习惯带入单月明细，包括两步 PDF 和会话实测比例',()=>{
 const code=habitUsage({...defaults,months:12})
 assert.equal(code.input,defaults.asks*defaults.calls*defaults.days*defaults.input)
 near(code.cached,code.input*defaults.cache/100)
 const pdf={...defaults,...preset('ocr'),totalPages:100,ratio:50,scanCache:10,readCache:40}
 const u=habitUsage(pdf)
 assert.equal(u.input,50*pdf.scanIn+100*pdf.readIn)
 assert.equal(u.cached,5*pdf.scanIn+40*pdf.readIn)
 near(mix(pdf).hit,u.cached/u.input)
 const session={...defaults,...preset('dsh'),hits:996,misses:4,generated:200}
 assert.deepEqual(habitUsage(session),{input:1000,cached:996,output:200})
})
test('套餐换算按相同 Token 比较所有 API，忽略独立工具费与周期倍数',()=>{
 const s={...defaults,entry:2,customMix:1,outPct:20,hitPct:50,fill:50,months:12,searches:500,localCalls:100,replyTokens:999}
 const x=reverseQuote(s,items)
 const half=x.row.q.total/2
 near(x.result.tokens,half/(.4*100+.4*2+.2*200))
 for(const api of x.list){
   near(api.input+api.output,x.result.tokens)
   if(api.rates[2]!==null)near(api.cached,api.input*.5)
   assert.ok(Number.isFinite(api.cost))
 }
 near(x.selected.cost,x.result.apiCost)
 const full=reverseQuote({...s,months:1,fill:100,searches:0,localCalls:0},items)
 near(full.selected.cost,2*x.selected.cost)
 const zero=reverseQuote({...s,fill:0},items)
 assert.ok(zero.list.every(x=>x.cost===0))
 assert.ok(zero.result.fee>0)
})
test('按实际周额度换算，月池无周额时分摊，百炼等到账单再估价',()=>{
 const s={...defaults,entry:2,week:1,fill:50}
 for(const id of ['big0','zplan0','go0','miplan0']){
   const {row,result}=reverseQuote({...s,comparePlan:id},items)
   near(result.budget,row.q.caps[1]??row.q.total*7/30)
   near(result.used,result.budget/2)
 }
 const atp={...s,comparePlan:'atp0',compareApi:'qw2'}
 assert.equal(reverseQuote(atp,items).list.length,0)
 const sample=reverseQuote({...atp,sampleTokens:1e6,sampleCredits:250},items)
 near(sample.result.tokens,sample.result.used*4000)
 assert.equal(sample.selected.id,'qw2')
 assert.ok(sample.selected.cost>0)
})
test('保留使用习惯、手填用量和按比例反算的分享参数',()=>{
 const s=readParams('?scene=write&entry=2&fromDirect=1&rawHit=99.6&rawOut=5.5&week=1&fill=32.57&months=0')
 assert.equal(s.scene,'write')
 assert.equal(s.months,0)
 assert.equal(s.fill,32.57)
 near(mix(s).hit,.996)
 near(mix(s).out,.055)
 const raw=readParams('?scene=ocr&entry=1&split=1&rawInput=30&rawCached=50&rawOutput=20')
 assert.deepEqual(usage(raw),{input:80,cached:50,output:20})
 assert.equal(readParams('?entry=99').entry,0)
})

import {profile,tasks,changeLevel} from '../site/workloads.mjs'
import {sameLoad,setSample,sourceModels,isPlan} from '../site/equivalent.mjs'
test('按任务强度递增，支持小数缓存、分步 OCR 和按小时开发',()=>{
 for(const key of Object.keys(tasks)){
   const amounts=[1,2,3].map(level=>{
     const state=readParams('?scene='+key+'&pace='+level)
     const {input,output,cached}=habitUsage(state)
     assert.ok(cached>=0&&cached<=input)
     return input+output
   })
   assert.ok(amounts[0]<amounts[1]&&amounts[1]<amounts[2],key)
 }
 const state=readParams('?scene=code&pace=3&hours=4&cache=87.65')
 assert.equal(state.cache,87.65)
 assert.equal(usage(state).calls,4*state.days*profile('code',3).calls)
 assert.equal(changeLevel(state,1).asks,4)
 assert.equal(readParams('?scene=ocr&pace=2').readCache,15)
 assert.equal(readParams('?scene=code&asks=13&calls=4').asks,13)
})
const cross=params=>{
 const s={...defaults,entry:2,...params}
 const q=reverseQuote(s,items,db.rates)
 const rows=sameLoad(s,db,q)
 return {q,rows,find:id=>rows.find(x=>x.item.id===id)}
}
test('同一批 Token 反代各档，保留缓存结构与原套餐已用比例',()=>{
 for(const comparePlan of ['go0','big1','miplan2','zplan0','cop1']){
   const {q,rows,find}=cross({comparePlan,fill:60,customMix:1,outPct:12,hitPct:93})
   assert.equal(rows.length,58)
   near(find(comparePlan).used,q.result.used)
   const mi=find('miplan0')
   near(mi.used,q.result.tokens*(.88*(.07*100+.93*2)+.12*200))
   near(mi.used,find('miplan3').used)
   for(const x of rows.filter(x=>x.fits))assert.ok(x.windows.every(w=>w.used<=w.cap+1e-6))
 }
 const {rows,find}=cross({comparePlan:'miplan3',fill:95})
 assert.ok(!find('miplan0').fits)
 assert.ok(!find('tx11').fits)
 assert.ok(rows.filter(x=>x.fits).every((x,i,a)=>!i||a[i-1].monthly<=x.monthly))
})
test('周用量同时检查月上限与短时峰值，仅用一周不按持续四周扣减',()=>{
 const s={comparePlan:'go0',week:1,fill:100}
 const steady=cross(s).find('go0')
 near(steady.windows[1].pct,100)
 assert.equal(steady.peak.label,'月')
 assert.equal(steady.fits,false)
 const once=cross({...s,singleWeek:1}).find('go0')
 assert.equal(once.fits,true)
 near(once.windows[2].pct,50)
 const burst=cross({...s,singleWeek:1,loadHours:2,loadDays:1}).find('go0')
 assert.equal(burst.peak.label,'5 小时')
 assert.equal(burst.fits,false)
})
test('动态档位未校准不推荐，Kimi 按月、Claude 按周倍率、Codex 付费积分分开',()=>{
 const plain=cross({comparePlan:'plus14',benchmarks:0})
 assert.equal(plain.q.result.tokens,null)
 assert.equal(plain.rows.length,0)
 const samples=setSample('pro16:1000000:30,plus14:1000000:10','kim0',1000000,2)
 const s=readParams(new URLSearchParams({samples,benchmarks:0,entry:2,week:1,fill:50,comparePlan:'plus14'}))
 const {q,find}=cross(s)
 near(q.result.tokens,5e6)
 near(find('plus14').peak.pct,50)
 near(find('pro16').peak.pct,150)
 near(find('pro17').peak.pct,30)
 near(find('pro18').peak.pct,15)
 near(find('kim0').peak.pct,10*30/7)
 assert.equal(find('kim1').fits,false)
 assert.equal(find('google2').peak,undefined)
 assert.equal(find('opro1').fits,false)
 assert.ok(find('opro1').creditNote.includes('付费积分'))
 assert.equal(cross({comparePlan:'kim0',samples}).q.result.tokens,25e6)
 assert.equal(cross({comparePlan:'google2',samples:'google2:500000:5',week:1}).q.result.tokens,5e6)
})
test('Copilot 档位模型限制、请求均量与零用量',()=>{
 const {find,q}=cross({altCop:'gem10',requestSize:5000})
 assert.ok(find('cop0').q.blocked)
 assert.ok(!find('cop1').q.blocked)
 assert.equal(find('tx11').used,Math.ceil(q.result.tokens/5000))
 assert.equal(cross({fill:0}).find('miplan0').used,0)
 for(const p of items.filter(isPlan)){
   for(const id of sourceModels(p,db.rates)){
     const {q,find}=cross({comparePlan:p.id,compareApi:id,samples:p.id+':1000000:15',sampleCredits:100,sampleTokens:1e6})
     assert.equal(q.model.id,id)
     assert.ok(q.selected.cost>0&&Number.isFinite(q.selected.cost),p.id)
     near(find(p.id).used,q.result.used)
   }
 }
})
test('新增套餐和 API 价格表校验，拒绝不完整的档位',()=>{
 const html='Free $0/month with a Google Account Google AI Plus plan $4.99/month Google AI Pro plan $19.99/month Google AI Ultra Starting at $99.99/month $99.99/month: 5x higher usage limits vs. AI Pro $199.99/month: 20x higher usage limits vs. AI Pro'
 assert.deepEqual(parse('google',html),[[0],[4.99],[19.99],[99.99],[199.99]])
 assert.throws(()=>parse('google',html.replace('20x','30x')))
 assert.deepEqual(parse('cteam','Standard seat $20 Per seat / month if billed annually. $25 if billed monthly. Premium seat $100 Per seat / month if billed annually. $125 if billed monthly.'),[[25,20],[125,100]])
 assert.deepEqual(parse('crate','Credits per 1M tokens Input Tokens Cached input tokens Output Tokens GPT-6 Luna 2.5 credits 0.25 credits 12.5 credits',[{name:'GPT-6 Luna'}]),[[2.5,.25,12.5]])
})

test('Google 美区横表和 Claude 历史模型表按明确的型号与列名定位',()=>{
 const g='Free $0/mo Google AI Plus $4.99/mo Google AI Pro $19.99/mo Google AI Ultra 5x $99.99/mo Google AI Ultra 20x $199.99/mo'
 assert.deepEqual(parse('google',g),[[0],[4.99],[19.99],[99.99],[199.99]])
 assert.throws(()=>parse('google',g.replace('20x','30x')))
 const row=(name,n)=>name+' 5.5 Prompt caching Read $0.20 / MTok Write $5 / MTok Input $'+n+' / MTok Output $20 / MTok '
 const data='Opus 5.5 pricing note. Prompt caching pricing reflects 5-minute TTL. '+row('Haiku',1)+row('Opus',4)+row('Sonnet',2)
 assert.deepEqual(parse('anth',data),[[1,20,.2],[2,20,.2],[4,20,.2]])
})

test('开发预设按输入 Token 统计，场景、手填、反算可分别调整',()=>{
 for(const [level,pct] of [84.4,95.7,97.5].entries()){
   const s=readParams('?scene=code&pace='+(level+1))
   const {input,cached}=habitUsage(s)
   near(cached/input,pct/100)
   near(mix({...s,entry:2}).hit,pct/100)
   near(mix({...s,entry:2,customMix:1,hitPct:99.6}).hit,.996)
 }
 near(mix(readParams('?entry=1&scene=code&pace=3&rawHit=85.22')).hit,.8522)
 assert.deepEqual(directUsage({...defaults,split:1}),directUsage(defaults))
})
test('18 档个人动态额度可反算，按相同负载回代，团队席位单列',()=>{
 const ids=['free0','chatgo0','plus14','plus15','opro0','opro1','pro16','pro17','pro18',
   'google0','google1','google2','google3','google4','kim0','kim1','kim2','kim3']
 for(const comparePlan of ids){
   const {q,find}=cross({comparePlan,fill:37,...profile('code')})
   assert.ok(q.result.tokens>0&&Number.isFinite(q.result.tokens))
   const row=find(comparePlan)
   assert.ok(row.q.estimate.url.startsWith('https://'))
   assert.ok(!row.seat&&row.fits)
   near(row.windows.at(-1).pct,37)
 }
 assert.equal(cross({}).find('cteam0').seat,true)
})
test('按 API 等值加权估算，缓存改变可用量，5 小时限制可让周额度够用的套餐落选',()=>{
 for(const [comparePlan,budget] of [['plus14',82],['plus15',988],['pro16',213],['pro17',785]]){
   const s={comparePlan,week:1,fill:50,currency:'USD',customMix:1,outPct:1}
   const cold=cross({...s,hitPct:0}).q
   const warm=cross({...s,hitPct:98}).q
   near(warm.selected.cost,budget/2)
   near(cold.selected.cost,budget/2)
   assert.ok(warm.result.tokens>cold.result.tokens)
 }
 const burst=cross({comparePlan:'plus14',week:1,fill:50,loadDays:1,loadHours:1}).find('plus14')
 assert.ok(!burst.fits)
 assert.equal(burst.peak.label,'5 小时')
 near(burst.peak.pct,4100/13)
})
test('Gemini 与 Kimi 套用各自的模型扣量，纯缓存零费率不做无限外推',()=>{
 const g={comparePlan:'google2',week:1,fill:100,customMix:1,hitPct:95,outPct:.5}
 near(cross(g).q.result.tokens,656e6)
 near(cross({...g,compareApi:'gem10'}).q.result.tokens,656e6/8)
 near(cross({...g,comparePlan:'google0'}).q.result.tokens,13.66e6)
 const k={comparePlan:'kim2',fill:100,customMix:1,hitPct:0,outPct:0}
 near(cross(k).q.result.tokens,1e6*1250/8.5)
 near(cross({...k,compareApi:'km2'}).q.result.tokens,1e6*1250/17)
 near(cross({...k,outPct:100}).q.result.tokens,1e6*1250/82)
 assert.equal(cross({...k,hitPct:100}).q.result.tokens,null)
 assert.ok(!cross({...k,comparePlan:'plus14',hitPct:100}).find('kim2').fits)
})
test('手填覆盖、恢复基准与关闭社区估值影响推荐，分享保留模型选择',()=>{
 const s=readParams('?entry=2&comparePlan=chatgo0&fill=50&altGemini=gem10&altKimi=km2&altClaude=anth9')
 const sample=setSample('','free0',500000,100)
 const first=state=>cross(state).rows.find(x=>x.fits&&!x.seat)
 assert.equal(first(s).item.id,'free0')
 assert.equal(first({...s,samples:sample}).item.id,'google0')
 assert.equal(first({...s,samples:setSample(sample,'free0',0,0)}).item.id,'free0')
 const {find}=cross(s)
 assert.equal(find('google2').q.model,'gem10')
 assert.equal(find('kim1').q.model,'km2')
 assert.equal(find('kim0').q.model,'km1')
 assert.equal(find('pro16').q.model,'anth9')
 const personal=cross({...s,comparePlan:'free0',samples:sample,benchmarks:0})
 near(personal.q.result.tokens,250000)
 assert.equal(personal.find('google0').fits,false)
})
test('主表和套餐表为同品牌预估沿用已选模型，受限档回退到可用型号',()=>{
 const s=readParams('?entry=0&pace=2&comparePlan=plus14&compareApi=gpt6')
 for(const rows of [estimate(s,items),tierRows(db,s,'ds0')]){
   assert.equal(rows.find(x=>x.id==='opro0').model,'gpt6')
   assert.equal(rows.find(x=>x.id==='free0').model,'gpt3')
 }
})
test('习惯与手填页、套餐表和同量排行按一致的窗口与单位检查动态额度',()=>{
 for(const s of [readParams('?scene=code&pace=2&days=17&hours=4'),readParams('?entry=1&rawTotal=456000000&rawHit=97.5&months=3')]){
   const {input,cached,output}=s.entry?directUsage(s):habitUsage(s)
   const quote={row:{q:{}},input,hit:cached/input,out:output/(input+output),result:{tokens:input+output}}
   const alternatives=sameLoad(s,db,quote)
   const all=estimate(s,items)
   const tiers=tierRows(db,s,'ds0')
   for(const row of alternatives.filter(x=>x.q.estimate&&!x.seat)){
     const primary=all.find(x=>x.id===row.item.id)
     const catalog=tiers.find(x=>x.id===row.item.id)
     assert.equal(!primary.reason,row.fits,row.item.id)
     assert.equal(catalog.fits,row.fits,row.item.id)
     near(primary.used,row.used)
     near(catalog.used,row.used)
   }
 }
})
