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
function pageText(html){
  return html.replace(/<(script|style|svg)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
    .replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;|\u200b/g,' ').replace(/\s+/g,' ')
}
function compactText(html){
  return pageText(html).replace(/[\s|\\^]/g,'')
}
export function parse(id,html,items) {
  const t=pageText(html)
  const compact=id==='ark'?compactText(html):t.replace(/\s/g,'')
  switch(id){
    case 'google': {
      const table=compactText(html)
      if(table.includes('GoogleAIUltra5x$')){
        const fees=match(table,/Free\$0\/moGoogleAIPlus\$([\d.]+)\/moGoogleAIPro\$([\d.]+)\/moGoogleAIUltra5x\$([\d.]+)\/moGoogleAIUltra20x\$([\d.]+)\/mo/)
        return [[0],...fees.map(n=>[n])]
      }
      match(table,/Free.{0,100}\$0\/monthwithaGoogleAccount/)
      const plus=match(table,/GoogleAIPlus[^$]{1,120}\$([\d.]+)\/month/)
      const pro=match(table,/GoogleAIPro[^$]{1,120}\$([\d.]+)\/month/)
      const [low,high]=match(table,/GoogleAIUltra.{1,150}?\$([\d.]+)\/month:5xhigherusagelimitsvs\.AIPro\$([\d.]+)\/month:20xhigherusagelimitsvs\.AIPro/)
      return [[0],plus,pro,[low],[high]]
    }
    case 'cteam':return ['Standardseat','Premiumseat'].map(name=>{
      const [annual,monthly]=match(compact.split(name).at(1)||'',/^[^$]{0,110}\$([\d.]+)Perseat\/monthifbilledannually\.\$([\d.]+)ifbilledmonthly/)
      return [monthly,annual]
    })
    case 'kimiapi':return ['kimi-k3.1-pro','kimi-k3.1-pro-highspeed'].map(id=>{
      const line=html.split(String.fromCharCode(96)+id+String.fromCharCode(96)).find(x=>/^[}),\x60]+¥/.test(x))||''
      return match(line,/^[}),\x60]+¥([\d.]+) \/ MTok[\x60,]+¥([\d.]+) \/ MTok[\x60,]+¥([\d.]+) \/ MTok/)
    })
    case 'crate':{
      const table=compactText(html).split('Creditsper1MtokensInputTokensCachedinputtokensOutputTokens')[1]
      if(!table)throw Error('Codex 积分字段变化')
      return items.map(x=>match(table.split(x.name.replaceAll(' ','')).at(1)||'',/^([\d,.]+)credits([\d,.]+)credits([\d,.]+)credits/))
    }
    case 'coprate':{
      match(t,/1 AI credit = \$0\.01 USD/i)
      return items.map(x=>{
        const part=t.split(x.name+' GA ').find(v=>/^\w+ Default /.test(v))||''
        const [input,cache,third,output]=[...part.slice(0,105).split(/ (?=GPT-|Claude |Gemini )/)[0].matchAll(/\$([\d.]+)/g)].map(m=>Number(m[1]))
        if(!input||!cache||!third||(!output&&!x.model.startsWith('gem')))throw Error('Copilot 模型单价表变化')
        const available=[...html.matchAll(/<tr>[\s\S]*?<\/tr>/g)].map(m=>m[0]).filter(r=>r.includes('>'+x.name+'</th>'))
          .map(r=>[...r.matchAll(/aria-label="(Included|Not included)"/g)].map(m=>m[1])).find(a=>a.length===5)
        if(!available||available[0]!== (x.min?'Not included':'Included')||available.slice(1,3).some(n=>n!=='Included'))throw Error('Copilot 支持档位变化')
        return [input,cache,output??third]
      })
    }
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
      const fees=match(compact,/CodingPlan个人版#*计费单价.{0,100}Lite套餐1个月([\d.]+)元\/月.{0,40}Pro套餐1个月([\d.]+)元\/月/)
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
      const section=t.split(name+' 5.5 ').slice(1).map(x=>x.split(/(?:Haiku|Sonnet|Opus|Fable) \d/)[0]).find(x=>/Prompt caching (?:Prompts ≤ 100K tokens )?Read \$[\d.]+ \/ MTok/.test(x.slice(0,190)))?.slice(0,460)||''
      const [r,i,o]=match(section,/Read \$([\d.]+) \/ MTok.{1,140}?Input (?:Prompts ≤ 100K tokens )?\$([\d.]+) \/ MTok.{0,75}?Output (?:Prompts ≤ 100K tokens )?\$([\d.]+) \/ MTok/)
      return [i,o,r]
    })
    case 'gem':return (items||[{name:'Gemini 4 Carbon'}]).map(item=>{
      const key=item.name.split(' ').at(-1)
      const section=t.split(new RegExp('## Gemini (?:4 )?'+key+' '))[1]?.split('## ')[0]||''
      return match(section,/^.{0,1700}?Standard .{0,170}?Input price [^$]{0,50}\$([\d.]+) Output price [^$]{0,90}\$([\d.]+) Context caching price [^$]{0,50}\$([\d.]+)/)
    })
    default: throw Error('无解析器')
  }
}
// Keep multi-month offers separate from the monthly tariff and its quota fields.
export function parseTerms(id,html,items,rows){
  const t=compactText(html)
  const result=items.map((item,i)=>{
    if(!item.terms)return null
    switch(id){
      case 'big':
      case 'zplan': {
        match(t,id==='big'?/连续包季8折连续包年7折/:/Quarterly·20%offYearly·30%off/)
        return {3:+(rows[i][0]*2.4).toFixed(2),12:+(rows[i][0]*8.4).toFixed(2)}
      }
      case 'go': {
        const table=t.split('Plan1month3months6months12months')[1]||''
        const [fee,quarter,half,year]=match(table,new RegExp((i?'GoPlus':'Go')+'\\$([\\d.]+)\\$([\\d.]+)\\(\\$[\\d.]+/mo\\)\\$([\\d.]+)\\(\\$[\\d.]+/mo\\)\\$([\\d.]+)\\('))
        if(fee!==rows[i][0])throw Error('Go 月费不一致')
        return {3:quarter,6:half,12:year}
      }
      case 'ark': {
        const amounts=match(t,/CodingPlan个人版#*计费单价.{0,100}Lite套餐1个月[\d.]+元\/月.{0,12}?3个月([\d.]+)元\/季Pro套餐1个月[\d.]+元\/月.{0,12}?3个月([\d.]+)元\/季/)
        return {3:amounts[i]}
      }
      case 'kim':return {12:match(t,new RegExp(item.name.split(' ')[1]+'¥[\\d,]+/月¥([\\d,]+)/年'))[0]}
      case 'pro':return {12:match(t,/annualsubscriptiondiscount\(\$([\d,.]+)billedupfront\)/i)[0]}
      case 'miplan': {
        const annual=t.split('年度套餐LiteStandardProMax定价')[1]?.slice(0,280)||''
        const fees=[...annual.matchAll(/[¥￥]([\d,.]+)\/年/g)]
        const caps=[...annual.matchAll(/([\d,.]+)亿Credits/g)]
        if(fees.length!==4||caps.length!==4||Number(caps[i][1].replaceAll(',',''))*1e8!==rows[i][1]*12)throw Error('小米年付额度变化')
        return {12:Number(fees[i][1].replaceAll(',',''))}
      }
      default:throw Error('未识别的长周期套餐')
    }
  })
  for(const [i,terms] of result.entries()){
    if(!terms)continue
    for(const [period,old] of Object.entries(items[i].terms)){
      const price=terms[period]
      if(!Number.isFinite(price)||price<old/2||price>old*2||price>rows[i][0]*Number(period)+.01)throw Error('长周期价格异常')
    }
  }
  return result
}

export function validate(items,rows) {
  if(items.length!==rows.length) throw Error('缺少价格')
  for(const [i,x] of items.entries()){
    const before=x.prices.concat(x.offpeak||[])
    const next=rows[i]
    if(next.length!==before.length||next.some((v,j)=>before[j]===null?v!==null:['free0','google0'].includes(x.id)?v!==0:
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
  if(id==='ark'){
    const pages=await Promise.all(['model-pricing','coding-plan-personal-faq'].map(x=>get('https://ark.volcengine.com/region:cn-beijing/docs/'+x+'.md')))
    return pages.join('\n')
  }
  if(id==='tx')return readTencent(src.url)
  const parts=[]
  if(id!=='big'&&id!=='zplan')parts.push(get(src.url+(['gpt','gem','crate','plus','orange','zai','ztools'].includes(id)?'.md':'')))
  if(src.rules)parts.push(get(src.rules))
  if(['big','zplan','go'].includes(id))parts.push(planPage(id,src.url))
  return (await Promise.all(parts)).join('\n')
}
async function check(id,src) {
  const items=[...catalog.items,...catalog.tools,...catalog.extras,...catalog.rates].filter(x=>x.source===id)
  try{
    const body=await documentFor(id,src)
    const rows=parse(id,body,items)
    validate(items,rows)
    if(items.some(x=>x.terms)){
      try{
        const terms=parseTerms(id,body,items,rows)
        terms.forEach((v,i)=>{if(v)items[i].terms=v})
        src.termVerified=today()
        delete src.termReview
      }catch(error){
        src.termReview=true
        console.warn('::warning::'+src.title+' 长周期价格保留上次记录。'+error.message)
      }
    }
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
