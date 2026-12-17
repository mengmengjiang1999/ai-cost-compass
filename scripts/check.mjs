import {readFileSync,writeFileSync} from 'node:fs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {pathToFileURL} from 'node:url'

const file=new URL('../site/prices.json',import.meta.url)
const catalog=JSON.parse(readFileSync(file,'utf8'))
const today=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,10)
const run=promisify(execFile)
function match(text,re) {
  const hit=text.match(re)
  if(!hit) throw Error('价格字段或表头已变化')
  return hit.slice(1).map(n=>Number(n.replaceAll(',','')))
}
export function parse(id,html,items) {
  const t=html.replace(/<(script|style|svg)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
    .replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;|\u200b/g,' ').replace(/\s+/g,' ')
  const compact=t.replace(/\s/g,'')
  switch(id){
    case 'dstools': return [
      match(compact,/SearchAPI（文字）每1,000次成功请求([\d.]+)元/),
      match(compact,/FetchAPI每1,000次成功请求([\d.]+)元/)
    ]
    case 'ztools': return [[1000*match(compact.replace(/[|\\]/g,''),/WebSearch\$([\d.]+)\/use/)[0]]]
    case 'zai': return items.map(x=>{
      const line=t.replaceAll('\\','').split('| '+x.name+' |')[1]||''
      const [input,cache,output]=match(line,/^ \$([\d.]+) \| \$([\d.]+) \| Limited-time Free \| \$([\d.]+) \|/)
      return [input,output,cache]
    })
    case 'miplan': {
      const table=compact.match(/月度套餐LiteStandardProMax定价(.{1,180}?)每月额度(.{1,120}?)年度套餐/)
      if(!table) throw Error('小米月包表格已变化')
      const fees=[...table[1].matchAll(/[¥￥]([\d.]+)\/月/g)]
      const caps=[...table[2].matchAll(/([\d.]+)亿Credits/g)]
      if(fees.length!==4||caps.length!==4) throw Error('小米月包档位已变化')
      // Fail closed if the order or conversion of the three token types changes.
      match(compact,/输入（命中缓存）Token输入（未命中缓存）Token输出Tokenmimo-v2\.6-pro2\.5Credits300Credits600Creditsmimo-v2\.6-flash2Credits100Credits200Credits/)
      return fees.map((f,i)=>[Number(f[1]),Number(caps[i][1])*1e8])
    }
    case 'mif':
    case 'mip': {
      const [cache,input,output]=match(compact,/输入（缓存命中）[¥￥]([\d.]+)元\/百万tokens输入（缓存未命中）[¥￥]([\d.]+)元\/百万tokens输出[¥￥]([\d.]+)元\/百万tokens/i)
      return [[input,output,cache]]
    }
    case 'dsocr': return [match(compact,/OCRAPI每1,?000页([\d.]+)元/)]
    case 'vision': return [match(compact,/DocumentTextDetection0countto1,000count\$0\.00\(Free\)1,000countto5,000,000count\$([\d.]+?)5,000,000countandabove\$([\d.]+)/i)]
    case 'mistral': return [
      match(compact,/OCR3\$([\d.]+)\/1,?000Pages/i),
      match(compact,/OCR4\.1\$([\d.]+)\/1,?000Pages/i)
    ]
    case 'ds': {
      match(compact,/deepseek-flash.{0,15}deepseek-v4-pro.{0,200}DeepSeek-V4\.1-Flash.{0,30}DeepSeek-V4-Pro/i)
      match(compact,/周一至周五.{0,17}9:00-12:00、14:00-18:00为高峰/)
      const rows=[...compact.matchAll(/空闲时段([\d.]+)元([\d.]+)元高峰时段([\d.]+)元([\d.]+)元/g)]
      if(rows.length!==3 || !/缓存命中.{1,70}缓存未命中.{1,70}百万tokens输出/i.test(compact)) throw Error('分时价格结构变化')
      return [1,2].map(i=>[i+2,i].flatMap(j=>[1,2,0].map(r=>Number(rows[r][j]))))
    }
    case 'qw': return [match(compact,/qwen4-max[^元]{0,110}?Token≤1M([\d.]+)元([\d.]+)元100万Token/).concat(null)]
    case 'ali': return [match(compact,/Pro高级套餐.{0,410}价格[¥￥]([\d.]+)\/月用量限制每5小时([\d,]+)次请求每周([\d,]+)次请求每月([\d,]+)次请求/)]
    case 'tx': {
      const values=match(compact,/Lite套餐Pro套餐原价([\d.]+)元\/月([\d.]+)元\/月用量限制每5小时：最多约([\d,]+)次请求每周：最多约([\d,]+)次请求每订阅月：最多约([\d,]+)次请求每5小时：最多约([\d,]+)次请求每周：最多约([\d,]+)次请求每订阅月：最多约([\d,]+)次请求/)
      return [[0,2,3,4],[1,5,6,7]].map(cols=>cols.map(i=>values[i]))
    }
    case 'plus': return ['Plus','Pro'].map(name=>match(html.replace(/\s+/g,' '),new RegExp('name="'+name+'" [^>]{0,240}?price="\\$([\\d.]+)" interval="/month"')))
    case 'gpt': {
      const standard=t.split('gpt-6.3-astra | $')[0]
      if(!/Standard/i.test(standard)||!/Short context input.*?Short context output.*?Short context cached input/i.test(standard)) throw Error('标准价表头变化')
      return items.map(x=>match(t,new RegExp('\\| '+x.name.toLowerCase().replaceAll(' ','-').replace('.','\\.')+' \\| \\$([\\d.]+) \\| \\$([\\d.]+) \\| \\$([\\d.]+) \\|')))
    }
    case 'pro': return [
      match(t,/Pro [^$]{0,80}\$[\d.]+ .{0,100}?\$([\d.]+) if billed monthly/),
      ...['Max','Ultra'].map(n=>match(t,new RegExp(n+' [^$]{0,65}\\$([\\d.]+) Per month')))
    ]
    case 'anth': return ['Haiku','Sonnet','Opus'].map(name=>{
      const section=t.split(name+' 5.5 ').find(x=>/Prompt caching/.test(x.slice(0,160)))?.slice(0,460)||''
      const [r,i,o]=match(section,/Read \$([\d.]+) \/ MTok.{1,140}?Input (?:Prompts ≤ 100K tokens )?\$([\d.]+) \/ MTok.{0,75}?Output (?:Prompts ≤ 100K tokens )?\$([\d.]+) \/ MTok/)
      return [i,o,r]
    })
    case 'gem': return [match(t,/## Gemini 4 Carbon .{0,1250}?Standard .{0,170}?Input price [^$]{0,50}\$([\d.]+) Output price [^$]{0,90}\$([\d.]+) Context caching price [^$]{0,50}\$([\d.]+)/)]
    default: throw Error('无解析器')
  }
}
export function validate(items,rows) {
  if(items.length!==rows.length) throw Error('缺少价格')
  for(const [i,x] of items.entries()){
    const before=x.prices.concat(x.offpeak||[])
    const next=rows[i]
    if(next.length!==before.length||next.some((v,j)=>before[j]===null?v!==null:
      !Number.isFinite(v)||v<=0||v>before[j]*2||v<before[j]/2|| (before.length===4&&j>0&&!Number.isInteger(v)))) throw Error('价格或额度异常，请人工核验')
  }
}
const downloads=new Map()
async function get(url) {
  if(!downloads.has(url)) downloads.set(url,run('curl',['--fail','--silent','--show-error','--location','--proto','=https','--compressed','--retry','1','--max-time','35',url],{maxBuffer:12e6}).then(r=>r.stdout))
  return downloads.get(url)
}
// Tencent Cloud loads the plan table after the initial document.
export async function readTencent(url) {
  const {chromium}=await import('playwright-core')
  const browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
  try {
    const page=await browser.newPage({locale:'zh-CN',timezoneId:'Asia/Shanghai'})
    for(let attempt=1;attempt<=2;attempt++){
      try{
        const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000})
        if(!response?.ok()) throw Error('腾讯云文档 HTTP '+response?.status())
        await page.waitForFunction(()=>{
          const content=document.body?.innerText||''
          return content.includes('原价') && content.includes('每订阅月')
        },null,{timeout:35000})
        return await page.locator('body').innerText()
      }catch(error){
        if(attempt===2) throw error
        console.log('腾讯云文档未加载完整，稍后重试')
        await new Promise(resolve=>setTimeout(resolve,3000))
      }
    }
  } finally {
    await browser.close()
  }
}
async function check(id,src) {
  const items=[...catalog.items,...catalog.tools].filter(x=>x.source===id)
  try{
    const body=id==='tx'?await readTencent(src.url):await get(src.url+(['gpt','gem','plus','zai','ztools'].includes(id)?'.md':''))
    const rows=parse(id,body,items)
    validate(items,rows)
    items.forEach((item,i)=>{
      const old=item.prices.concat(item.offpeak||[])
      const next=rows[i]
      if(JSON.stringify(old)!==JSON.stringify(next)) {
        console.log(item.name,old,'→',next)
        item.prices=next.slice(0,item.prices.length)
        if(item.offpeak) item.offpeak=next.slice(3)
      }
    })
    src.verified=today()
    src.status='ok'
    console.log(src.title,'核验通过')
    return true
  }catch(error){
    src.status='review'
    console.warn('::warning::'+src.title+' 保留上次核验值。'+error.message.split('\n')[0])
    return false
  }
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const result=await Promise.all(Object.entries(catalog.sources).map(([id,src])=>check(id,src)))
  catalog.checked=today()
  writeFileSync(file,JSON.stringify(catalog,null,2)+'\n')
  console.log('通过',result.filter(Boolean).length,'/',result.length)
}
