import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {defaults,preset,readParams,estimate,usage} from '../site/calc.mjs'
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
   assert.ok(price(x,x.kind==='ocr'?{...preset('ocr'),flow:0,prior:1000}:{}).cost>0)
 }
})
test('峰谷分摊、缓存和汇率',()=>{
 const base=price(api,{peak:100,cache:0})
 assert.equal(base.cost,(31680000*2+4224000*8)/1e6)
 assert.equal(price(api,{peak:0,cache:0}).cost,base.cost/2)
 assert.equal(price(api,{peak:50,cache:0}).cost,base.cost*.75)
 assert.equal(price(api,{cache:100}).parts[0],0)
 assert.equal(price(api,{currency:'USD',rate:7}).cost,price(api).cost/7)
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
 assert.deepEqual(parse('plus','<PricingCard name="Plus" price="$20" interval="/month"><PricingCard name="Pro" price="$100" interval="/month">'),[[20],[100]])
 assert.deepEqual(parse('gpt','Standard | Short context input | Short context output | Short context cached input | gpt-6.3-astra | $8 | $40 | $0.4 |',[{name:'GPT-6.3 Astra'}]),[[8,40,.4]])
 assert.deepEqual(parse('gem','## Gemini 4 Carbon example Standard <table>Input price Not available $4.00 Output price (including thinking tokens) Not available $20.00 Context caching price Not available $0.20</table>'),[[4,20,.2]])
})
const pdf={...defaults,...preset('ocr'),flow:0,byTotal:0,files:1,pages:1000,currency:'USD'}
const vision=items.find(x=>x.source==='vision')
const bill=params=>price(vision,{...pdf,...params})
test('识别任务和文本方案互斥，单批不乘天数，分享参数还原',()=>{
 assert.equal(estimate(pdf,items).length,4)
 assert.equal(estimate(defaults,items).length,24)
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
 assert.equal(estimate(s,items).length,15*16)
 assert.equal(estimate({...s,same:1},items).length,15)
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
 assert.equal(estimate(s,items).length,16)
 const scan=readParams('?scene=ocr&searches=1000')
 assert.equal(estimate(scan,items,tools)[0].fee,5)
})
test('MiMo、GLM 及工具官方价目解析',()=>{
 assert.deepEqual(parse('mif','输入（缓存命中） ¥ 0.02元/百万 tokens 输入（缓存未命中）¥1元/百万 tokens 输出 ¥2元/百万 tokens'),[[1,2,0.02]])
 assert.deepEqual(parse('zai','| GLM-5.3-Flash | $0.15 | $0.03 | Limited-time Free | $0.50 |',items.filter(x=>x.id==='glm1')),[[.15,.5,.03]])
 assert.deepEqual(parse('ztools','| Web Search | $0.01 / use |'),[[10]])
 assert.deepEqual(parse('dstools','Search API（文字） 每 1,000 次成功请求 5元 Fetch API 每 1,000 次成功请求 5元'),[[5],[5]])
})
