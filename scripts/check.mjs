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
    case 'big':
    case 'zplan': {
      // The price and the allowance come from two different official pages.
      const cn=id==='big'
      const rates=compact.replaceAll('‑','-')
      match(rates,/GLM-5\.44\.61\.116GLM-5\.36\.91\.724GLM-5\.3-Flash.{0,65}?2\.3(?:1\.15)?0\.56(?:0\.28)?8(?:4)?MCP.{0,25}?1\.2.{0,20}?1\.2.{0,20}?1\.2.{0,75}?50%.{0,95}?14:00.18:00/)
      const limits=match(compact,/Lite(?:套餐)?(\d{1,3},\d{3})(\d{1,3},\d{3})Pro(?:套餐)?(\d{1,3},\d{3})(\d{1,3},\d{3})Max(?:套餐)?(\d{1,3},\d{3})(\d{1,3},\d{3})/)
      const monthly=compact.split(cn?'连续包年':'Yearly')[1]||''
      return ['Lite','Pro','Max'].map((name,i)=>{
        const fee=match(monthly,new RegExp(name+'.{0,100}?'+(cn?'[¥￥]([\\d.]+)/月':'\\$([\\d.]+)/month')))
        return [...fee,...limits.slice(i*2,i*2+2)]
      })
    }
    case 'go': {
      match(compact,/5-hourlimitis20%ofyourmonthlyallowance.{0,130}weeklylimitis50%ofyourmonthlyallowance/)
      const table=compact.split('Est.requests/5hrMonthlylimit')[1]||''
      const charges=compact.split('ModelInputOutputCachereadCachewrite')[1]||''
      for(const [id,[name,go,plus,i,o,h]] of Object.entries(items[0].goModels)){
        const title=name.replaceAll(' ','')
        const cap=table.split(title).find((v,n)=>n&&/^(New)?[0-9]/.test(v))||''
        const rates=charges.split(title).find((v,n)=>n&&/^(New)?\$/.test(v))||''
        const peak=id.startsWith('ds')?[i*2,o*2,h*2]:[]
        const peakLine=peak.length?match(charges.split(title+',Peakhours').at(-1)||'',/^,Weekdays01:00.04:00,06:00.10:00UTC\$([\d.]+)\$([\d.]+)\$([\d.]+)/):[]
        const current=[...match(cap,/^(?:New)?[\d,]+Go:[\d,]+;GoPlus:[\d,]+\$\d+\$\d+Go:\$(\d+);GoPlus:\$(\d+)/),
          ...match(rates,/^(?:New)?\$([\d.]+)\$([\d.]+)\$([\d.]+)/),...peakLine]
        if(current.join()!==[go,plus,i,o,h,...peak].join())throw Error(name+' 的套餐扣费已变动')
      }
      return [match(compact,/IndividualsTeamsGo\$([\d.]+)permonth/i),match(compact,/GoPlus\$([\d.]+)permonth/i)]
    }
    case 'cop': return ['Pro','Pro\\+','Max'].map(tier=>{
      const [fee,base,flex,cap]=match(t,new RegExp('Copilot '+tier+' \\$([\\d.]+) USD ([\\d,]+) ([\\d,]+) ([\\d,]+)'))
      if(base!==100*fee||base+flex!==cap)throw Error('Copilot 基础与弹性额度不匹配')
      return [fee,cap]
    })
    case 'atp': {
      const values=match(compact.replace(/新用户限时价[\d.]+元\/月/g,''),/Lite套餐Essential套餐Standard套餐Pro套餐定价([\d.]+)元\/月([\d.]+)元\/月([\d.]+)元\/月([\d.]+)元\/月每月限额([\d,]+)Credits([\d,]+)Credits([\d,]+)Credits([\d,]+)Credits/)
      return values.slice(0,4).map((v,i)=>[v,values[i+4]])
    }
    case 'ark': {
      const fees=match(compact,/CodingPlan个人版计费单价.{0,60}Lite套餐1个月([\d.]+)元\/月.{0,40}Pro套餐1个月([\d.]+)元\/月/)
      const windows=[...compact.matchAll(/每5小时：最多约([\d,]+)次请求。每周：最多约([\d,]+)次请求。每订阅月：最多约([\d,]+)次请求/g)]
      if(windows.length!==2)throw Error('方舟额度表变化')
      return windows.map((w,i)=>[fees[i],...w.slice(1).map(v=>Number(v.replaceAll(',','')))])
    }
    case 'afp': {
      const fees=match(compact,/SmallMediumLargeMax价格([\d.]+)元\/月([\d.]+)元\/月([\d.]+)元\/月([\d.]+)元\/月/)
      match(compact,/月额度（AFP）20,000100,000250,000500,000周额度（AFP）7,00035,00087,500175,0005小时额度（AFP）2,00010,00025,00050,000日额度（AFP）.{0,40}?10,00050,000125,000250,000/)
      return fees.map((v,i)=>[v,[20000,100000,250000,500000][i]])
    }
    case 'kim': return ['Plus','Pro','Max','Ultra'].map(name=>match(compact,new RegExp(name+'¥([\\d,]+)/月')))
    case 'kiro': return ['PRO','PRO\\+','PROMAX','POWER'].map(name=>match(compact,new RegExp('KIRO'+name+'\\$([\\d.]+)peruser/month([\\d,]+)creditsPremiummodelsAdd-oncredits\\(\\$0.04/credit\\)','i')))
    case 'opro': return [100,200,500].map(n=>match(compact,new RegExp('Pro'+n+'\\$([\\d.]+)')))
    case 'grok': {
      match(compact,/Premium4xPlus.{0,75}Super15xPlus.{0,75}Ultra50xPlus/i)
      return ['Plus','Premium','Super','Ultra'].map(name=>match(compact,new RegExp(name+'\\$([\\d.]+)/month')))
    }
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
    case 'plus': return ['Free','Go','Plus'].map(name=>
      match(html.replace(/\s+/g,' '),new RegExp('name="'+name+'" [^>]{0,240}?price="\\$([\\d.]+)" interval="/month"')))
    case 'obiz': return ['Standard','Premium'].map(tier=>match(t,new RegExp(
      tier+' seat Monthly plan: \\$([\\d.]+) per user per month Annual plan: \\$([\\d.]+) per user per month, billed annually')))
    case 'orange': {
      const table=t.split('Model Plus Standard Business ')[1]?.split('Local messages and cloud chats')[0]
      if(!table)throw Error('Codex 消息估计表结构已变化')
      return items.map(x=>{
        const line=table.split(x.name+' ')[1]||''
        const numbers=match(line,/^([\d,]+)[–-]([\d,]+) ([\d,]+)[–-]([\d,]+)/)
        if(numbers[0]>numbers[1]||numbers[2]>numbers[3])throw Error('消息范围次序异常')
        return numbers
      })
    }
    case 'ogrant': {
      match(t,/at least 7 days before claiming/)
      match(t,/does not cover Codex usage through API keys/i)
      const labels=['Pro ($100 tier)','Pro ($200 tier)','Pro ($500 tier)','Business Standard seats','Business Premium seats','Business workspace cap']
      return labels.map(label=>match(t.split(label+' $')[1]||'',/^([\d,.]+) (?:per|total per) /))
    }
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
    if(next.length!==before.length||next.some((v,j)=>before[j]===null?v!==null:x.id==='free0'?v!==0:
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
async function planPage(id,url){
  const {chromium}=await import('playwright-core')
  const browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
  try{
    const page=await browser.newPage({locale:id==='big'?'zh-CN':'en-US'})
    const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:40000})
    if(!response?.ok())throw Error('订阅页 HTTP '+response?.status())
    if(id==='go'){
      await page.getByRole('button',{name:/view all/i}).first().click()
      await page.getByRole('button',{name:'Pricing',exact:true}).first().click()
      await page.getByText('Cache write',{exact:true}).first().waitFor()
    }else{
      await page.getByText(id==='big'?'连续包月':'Monthly',{exact:true}).first().click()
      await page.waitForFunction(()=>/Max[\s\S]{0,150}[¥$]\s*\d+\s*\/\s*(月|month)/.test(document.body.innerText))
    }
    return await page.locator('body').innerText()
  }finally{await browser.close()}
}

async function documentFor(id,src){
  if(id==='tx')return readTencent(src.url)
  const parts=[]
  if(id!=='big'&&id!=='zplan')parts.push(get(src.url+(['gpt','gem','plus','orange','zai','ztools'].includes(id)?'.md':'')))
  if(src.rules)parts.push(get(src.rules))
  if(['big','zplan','go'].includes(id))parts.push(planPage(id,src.url))
  return (await Promise.all(parts)).join('\n')
}
async function check(id,src) {
  const items=[...catalog.items,...catalog.tools,...catalog.extras].filter(x=>x.source===id)
  try{
    const body=await documentFor(id,src)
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
