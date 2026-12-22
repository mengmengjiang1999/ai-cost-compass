# AI 费用指南针

[打开计算器](https://mengmengjiang1999.github.io/ai-cost-compass/) · [最近的每日检查](https://github.com/mengmengjiang1999/ai-cost-compass/actions/workflows/pages.yml)

一个中文静态网页，按任务类型、强度、活跃天数、使用小时数和高峰比例估算个人 AI 开支。用量在浏览器内计算。复制链接会将参数写进网址，请勿把敏感数据写入分享链接。

## 使用

首页支持三种用量来源。

1. [按使用习惯估算](https://mengmengjiang1999.github.io/ai-cost-compass/?entry=0)。切换场景会带入示例调用次数、输入输出量和缓存命中率。按自己实际使用情况调整，命中率可直接拖动。PDF 识别支持两步分别计费。
2. [直接填 Token](https://mengmengjiang1999.github.io/ai-cost-compass/?entry=1)。使用习惯作为标注，切换场景保留手填数字。按总量录入时，输出占总量的比例和输入缓存命中率分开计算。按明细录入时分别填写未缓存输入、缓存读取、输出。选择多月按每月重复同一个账单计算，选择本次只算一次。
3. [套餐换算与比价](https://mengmengjiang1999.github.io/ai-cost-compass/?entry=2&week=1&fill=50)。选择一个套餐与模型，拖动周或月额度。根据使用习惯、手填账单或自定义比例反推 Token。下方所有 API 用同一批 Token 重新报价，单独列出普通输入、缓存读取和输出费用。只计裸 API 费用，账单中另扣额度的工具和服务需先剔除。

点开任意一行可查看单价、费用拆分、额度或价格分界点。默认 1 美元折合 7 元，仅为示例。

- 标准文本 API 按未缓存输入、缓存读取、输出三项相加。DeepSeek 会加权分时单价。已填写的工具费另计，未计入额外缓存写入费、存储、税费和试用优惠。没有缓存价的项目按原价估算。
- Coding Plan 限编程场景。每天均匀分布调用，最忙一周假设最多连续使用 7 天。超额套餐在排行榜中只展示基础费用。个人订阅额度随账号和使用方式变化，社区估值只用于预算。
- 默认按月累计。选择季度、半年或全年后，可勾选「优先优惠预付」。分界点只比较金额，不保证模型等价、同一任务耗用相同或套餐足够。
- 官方链接和每个来源的核验日期见网页「价格数据」及 [prices.json](site/prices.json)。只收录部分付费方案。

## 任务强度与缓存

编程按开发小时估计，其他场景分别按对话、文章、任务、课题、文档或 PDF 页数估计。每种场景有轻量、常规、高强度三档。DSH 沿用实测账单。强度和缓存值是可编辑的情景假设，本站不采集个人日志。多轮任务假设会重复使用较长的上下文。缓存命中率的分母为输入 Token，实际会受前缀复用、有效期和模型影响。

[TraceLab 表 11](https://arxiv.org/html/2606.30560#S7)按 Token 加权统计 43 位开发者使用 Claude Code 和 Codex 的 357,161 步调用。[编程预设](site/workloads.mjs)把三种统计口径映射到三个示例，实际任务会混合多种步骤。每小时调用数与输入量为本站假设。

| 场景 | 统计参考 | 默认命中率 | 调用/小时 | 输入 Token/次 |
| --- | --- | ---: | ---: | ---: |
| 同会话交互小改 | 用户发起的步骤 | 84.4% | 12 | 8,000 |
| 常规功能开发 | 所有步骤 | 95.7% | 40 | 48,000 |
| 连续跨文件调试 | 工具返回后的步骤 | 97.5% | 80 | 96,000 |

[Requesty 的另一组样本](https://www.requesty.ai/blog/claude-code-prompt-caching)中 Claude Code 为 85.22%，Cline 为 96%。输入命中率 = 缓存读取 ÷（未缓存输入 + 缓存写入 + 缓存读取）。各项须互斥。独立新会话可从 0% 试算。每次切换强度会带入该档初值。PDF 视觉转写和文本提取分别设置命中率。直接填 Token 时保留手填数字，场景只作标注。

## 同一批 Token 换套餐

[打开同量比价](https://mengmengjiang1999.github.io/ai-cost-compass/?entry=2&comparePlan=miplan0&fill=50)。在套餐换算中向下查看同量对比，或在编程和手填页点「用这批 Token 比较其他套餐」。保留未命中输入、缓存读取和输出三项，按目标模型的扣费规则计算。按月均订阅费推荐预计够用的最低个人档位。按席方案单列，未校准、超额或不支持模型的档位不参加推荐。模型能力、实际分词和短时峰值可能不同。

- 按开发习惯估计时沿用每天时长和每月天数。其余以月度用量的 7/30 估计一周，按所填每周天数与每日小时估计活跃时段。持续每周使用乘 30/7 检查月上限。仅用一周时月用量等于本周用量。分别计算 5 小时、周、月消耗占比，突出最高一项。请求型套餐需填写每次模型请求的平均总 Token。
- 默认启用[社区额度估值](site/benchmarks.mjs)，数据为 2026 年 12 月调研快照。每日任务核对官方价格，社区样本需单独复查。在同量对比中可关闭估值，或点「调整额度」修改某档总量与消耗比例。例如 100 万 Token 让余额从 80% 降至 70%，填 1000000 和 10。手填样本优先，仅按所填周期线性外推。Claude 个人版按已公布的周倍率联动，直接填写本档可单独覆盖。
- [Codex](https://wokey.ai/codex-usage-limits?lang=zh) 的 Plus、Pro 100、Pro 200 周 API 等值约为 $82、$988、$1,180。[Pro 500](https://www.inventivehq.com/blog/codex-subscription-usage-measured) 暂用第三方推算 $1,640。[Go 单人样本](https://www.reddit.com/r/codex/comments/1ws8kyv/chatgpt_go_codex_i_hit_my_monthly_limit_after/)约 950 万总 Token/月，Free 借用同值，二者可信度低。Codex 付费积分单列。
- [Claude Code](https://wokey.ai/claude-usage-limits) 的 Pro、Max、Ultra 周 API 等值约 $213、$785、$2,045。Claude 和 Codex 的美元等值用当前所选模型的普通输入、缓存读取与输出价加权折回 Token。实际额度对各模型和缓存的权重可能不同。
- [Antigravity](https://codingplan.fyi/articles/quota_tests/google-ai/) 按 Helium、95% 输入命中和 0.5% 输出的基准折算。Free 约 1,366 万、Pro 约 6.56 亿 Token/周。AI Plus 借用免费档，Ultra 按 Pro 的 5 倍、20 倍模拟，Carbon 扣量倍率更高。
- [Kimi Code](https://wokey.ai/kimi-code-limits?lang=zh) 以 Max 每百万普通输入、缓存读取、输出分别消耗 5 小时额度的 8.5%、近 0%、82% 为基准，每月约 12.5 个窗口。Pro 取 Max 的 27.8%，Plus、Ultra 借用 Agent 相对倍率。网页端等其他共享消耗会减少可用量。
- [Copilot 价目表](https://docs.github.com/en/copilot/reference/copilot-billing/models-and-pricing)按手选模型短上下文价格及每 0.01 美元 1 AI Credit 估算，另核对[各档可用模型](https://docs.github.com/en/copilot/reference/ai-models/supported-models)。不含自动路由折扣与缓存写入附加费。
- 校准样本在本地计算，分享网址会带上数字。变更模型、输入结构或任务性质时请重新校准。月度或周额度校准不代表能通过更短的使用窗口。

## 按周或按月试算 Token 单价

打开 [Token 单价对比](https://mengmengjiang1999.github.io/ai-cost-compass/?view=tokens)，拖动 0–100% 的用量滑块，查看各档可用的 Token 数、每百万 Token 分摊成本、用满单价和同量直购 API 费。各档按自身额度的同一比例试算。要固定一批 Token 比较多个 API，请选首页「套餐换算与比价」。

- [每周持续使用](https://mengmengjiang1999.github.io/ai-cost-compass/?view=tokens&week=1&fill=50)按实际周额度换算，没有周额度时按月额的 7/30 估算预算。持续使用的周分摊费用按月均的 7/30 计。OpenCode 有周、月双重上限，单周用量不能直接推算为整月可用量。
- [本月只用一周](https://mengmengjiang1999.github.io/ai-cost-compass/?view=tokens&week=1&singleWeek=1)用整月费用分摊，按周上限计算可用额度。只有月额度的套餐假定可在一周内消耗。预付按月均成本计，仍需支付完整预付金额。以上均假设调用足够分散，实际还受短时限额影响。
- 默认从当前输入输出或 DSH 实测值取比例，也可自行调整。总 Token 包括普通输入、缓存读取和输出，三个占比乘各自扣费系数再相加，即为平均每 Token 消耗。用掉的额度除以该消耗得到 Token 总量。单价只计模型费用，不含独立工具费、额外回传或 MCP。零用量时仍收订阅费。
- [百炼扣费规则](https://help.aliyun.com/zh/model-studio/token-plan-usage-quota)按模型和 Token 类型区分 Credits。填写同一批纯模型调用的总 Token 和实耗 Credits 后，按该样本比例估算各档单价。更换用法或模型请重新采样。各档单价表仅显示样本分摊价，首页「套餐换算与比价」可进一步选择模型估算 API 费用。复制对比链接会包含所填的样本数字。

## 同系列升级与跨厂商对比

从[全部套餐](https://mengmengjiang1999.github.io/ai-cost-compass/?view=plans)选择厂商，或点主页「比较同系列档位」。默认比较相邻档位的周期差价和额度倍率。勾选多档后点「只看已选」，改用首个勾选项作为基准。可以跨厂商保留选择并复制对比链接。

- [智谱三档年付](https://mengmengjiang1999.github.io/ai-cost-compass/?view=plans&vendor=big&months=12&prepay=1) 与 [OpenCode、小米、智谱组合](https://mengmengjiang1999.github.io/ai-cost-compass/?view=plans&plans=go0,miplan0,big0) 可作为起点。总价含已填的独立工具费。差价、单位成本与单位费用只算基础订阅费。金额不足一分时显示小于 0.01。
- 每月用量相同时，按 5 小时、周和月的限制分别判断。只有可核算且未超额的行才参与组内最低价比较。DSH 总量无法确定的分时限制、缺少实测值的 Credits 以及动态限额不作为够用承诺。OCR 和后端自动化仅列订阅标价。
- 开启优惠预付后，取能整除使用期的最低等周期价格，假设各期续订价格不变。未核实的长期价格按月累计。年付的小米个人额度按 12 个月均摊，OpenCode 仍每月重置。价格表中的 `terms` 记录各周期一次支付的原币总额，Business 年价由每席年付月均价乘 12 得到。每日检查预付价格和月付价格分别校验，预付异常时沿用上次记录并提示复查。
- [智谱](https://bigmodel.cn/glm-coding)、[Z.ai](https://z.ai/subscribe)、[OpenCode](https://opencode.ai/docs/console/go/) 提供多种周期。[小米](https://mimo.mi.com/docs/zh-CN/tokenplan/Token%20Plan/subscription)、[Kimi](https://www.kimi.com/help/membership/membership-pricing)、[Claude](https://claude.com/pricing) 和 [ChatGPT Business](https://help.openai.com/en/articles/8792536-managing-billing-and-seats-in-chatgpt-business) 的部分或全部套餐有年价。[火山方舟 Coding Plan](https://docs.volcengine.com/docs/ark/model-pricing?lang=zh) 另列季价。

## ChatGPT 各档对比

[打开 ChatGPT 对比表](https://mengmengjiang1999.github.io/ai-cost-compass/?view=chatgpt) 并排查看 Free、Go、Plus、Pro 100 / 200 / 500 和 Business Standard / Premium。基础价格取美国月付标价，人民币金额使用计算器汇率。团队可另算混合席位及年付。Enterprise 和 Edu 需询价。

- [Codex 价格与用量](https://learn.chatgpt.com/docs/pricing) 提供 Plus 和 Business Standard 的每 5 小时本地消息估计，可切换模型。使用窗口和周限额按[共享规则](https://help.openai.com/en/articles/20001625-understanding-chatgpt-and-codex-shared-usage-limits)解释。[Pro 各档](https://help.openai.com/en/articles/9793128-about-chatgpt-pro-tiers)未公开固定周消息数。每任务分摊额以用户填写的实际完成数计算。
- 另有符合条件的 OpenAI API 消费时，可模拟[完整周期赠额](https://help.openai.com/en/articles/20001626-api-credits-benefit-for-eligible-chatgpt-subscriptions)。默认不抵扣。只有符合资格、订阅至少 7 天并已绑定激活的账户才可领取，首期按剩余时间折算。额度用不完不会结转，不增加登录态 Codex 用量，不抵扣 API Key 下的 Codex。该功能只影响此对比表。
- 在两步 PDF 识别中指定唯一模型组合后，如有 OpenAI 模型，可将其按量费用带入表中。单批按一个月内完成估算，跨月按单月用量计算。第三方模型和独立工具费不带入。
- 团队月费按[官方席位规则](https://help.openai.com/en/articles/8792536-managing-billing-and-seats-in-chatgpt-business)估算，每个工作区共享一个 API 赠额上限。年付一次计算全年赠额与全年消费，不按月份分别抵扣。假设团队全年保持相同席位与每月用量。
- 每日单独核验月费、Business 年付折算价、API 赠额及 Codex 估计范围。后两类数据保存在价格表的 `extras` 中，不参与按量模型与 OCR 配对。

## 订阅套餐与 API 的费用对比

[打开订阅套餐表](https://mengmengjiang1999.github.io/ai-cost-compass/?view=plans) 可以筛选厂商、切换 OpenCode 模型，拖动滑块对照不同使用率的有效单价。按月连续订阅时，使用率只影响单位成本，实际基础月费固定。例如用量减半，每单位分摊的月费翻倍。零用量时单价无定义。不同厂商的积分口径不同，不做跨平台积分单价排名。

- [智谱](https://bigmodel.cn/glm-coding) 和 [Z.ai](https://z.ai/subscribe) 分区报价。按[官方积分规则](https://docs.bigmodel.cn/cn/coding-plan/overview)分别计算普通输入、缓存和输出，独立估计高峰占比和 MCP 次数。默认常规费率，限时 Flash 模拟仅限活动期内的单月任务。周上限乘 30/7 只用于展示长期成本，实际检查 5 小时和每周两道限制。右侧 GLM 按量价来自 Z.ai 国际站。
- [OpenCode Go](https://opencode.ai/console/go) 按所选模型的内部费率计算消耗，每个模型的上限假设全月只用该模型。实际混用时，各模型消耗除以各自上限后相加，受[共享窗口](https://opencode.ai/docs/console/go/)约束。右侧 API 比较厂商直购，未模拟 OpenCode 余额续用手续费。
- [GitHub Copilot](https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing)、[Kiro](https://kiro.dev/pricing/)、[百炼 Token Plan](https://help.aliyun.com/zh/model-studio/token-plan-personal-overview)、[方舟 Agent Plan](https://docs.volcengine.com/docs/ark/agent-plan-personal-plan-overview?lang=zh) 可填同等工作量的实测 Credits 或文本 AFP。提供基础费和额度核算，不默认购买追加包。
- [Kimi Code](https://www.kimi.com/help/membership/membership-pricing)、[Claude Code](https://claude.com/pricing)、[Grok Build](https://docs.grok.com/build/agents-window/models-and-pricing)、[ChatGPT 与 Codex](https://learn.chatgpt.com/docs/pricing) 展示使用窗口或相对倍率，支持按实测完成任务数分摊。具有社区或个人样本的动态档位参与估算排名。

在「编程开发」中分别选择订阅套餐和按量 API。费用按同一周期显示，两边都包含独立工具费。估算持平点时，固定每月工具次数和额外回传量，只改变每天的工作量。跨模型只能比较金额，模型能力、调用次数和分词可能不同。

- [腾讯云](https://cloud.tencent.com/document/product/1823/130092) 与 [阿里云百炼](https://help.aliyun.com/zh/model-studio/coding-plan) 分别核算 5 小时、周、月请求数，以最先触及的上限计算能覆盖的工作量。暂不估算超额后的追加费用。
- [小米个人月包](https://mimo.mi.com/docs/zh-CN/tokenplan/Token%20Plan/subscription) 按普通输入、缓存读取和输出计算 Credits，额外回传按普通输入计。默认用 Flash，选择 MiMo V2.6 Pro API 时同时切换到 Pro。北京时间 0–8 点的用量按[夜间规则](https://mimo.mi.com/docs/zh-CN/quick-start/faq/token-plan/Usage%26Quota)乘 0.8。与同款模型对比时，若套餐不足，假设额度用尽后手动切回按量 API，按相同用量结构估算剩余费用。
- 在 DSH 会话页可用小米、智谱或 OpenCode 套餐模拟符合规则的编程会话。单次会话按占用一个月包估算，周期模式按每月重复同等用量计算。仅凭汇总 Token 无法判断分时请求上限，因此不展示按请求数限制的套餐。
- 批量 OCR、脚本和后端服务不列入个人编程套餐推荐。所有套餐按对应区域的常规月费计算，不考虑首次购买或已有余额。

## PDF 识别与内容提取

[估算单批 OCR](https://mengmengjiang1999.github.io/ai-cost-compass/?scene=ocr&byTotal=1) 可以输入剩余页数，或按文件数与平均页数估算。选择月度、季度或年度时，输入每天处理量和每月运行天数。只在程序确实跳过可直接提取文字的页面时降低识别比例。

默认将 PDF 页面当作图像交给视觉模型转写，再把转写文本送给第二个模型提取内容。两步分别设置每页平均输入、输出、缓存比例与处理页数比例。两次调用分别计费，第一步的输出内容进入第二步后计入第二步输入。在相同 Token 假设下比较模型价格，实际图片处理和分词会因模型而异。

「仅按页 OCR」可单独查看专用接口的标准费用。

- DeepSeek OCR、Mistral OCR 3 和 OCR 4.1 按千页单价折算。Google Cloud Vision 按月抵扣免费页数并计算阶梯价。已用页数只影响 Google，单批按同一计费月估算。
- 仅估算标准识别费用，不含额外标注、存储和下游推理。页面无需上传 PDF，不连接正在运行的识别任务。

## DSH 会话与工具费

[会话用量换算](https://mengmengjiang1999.github.io/ai-cost-compass/?scene=dsh) 按 DSH 的 assistant/message 事件累计 usage，将 inputTokens 与 cacheWriteTokens 相加作为未缓存输入，cacheReadTokens 作为缓存读取，outputTokens 作为输出。不要再加 totalTokens。没有缓存折扣数据的模型按普通输入计价。总量换算只反映标准 API 假设，不能用来确认套餐余额、渠道账单或单个超长上下文请求的费用。

工具面板支持独立搜索、抓取及自定义千次单价。按本批或每月计算。普通本地工具不加固定服务费，只有返回结果未计入模型用量时才填写额外输入。两步模式将额外输入按第二步未缓存输入价计算。自定义千次价格需要手动维护。分享链接使用 URL 片段，收到链接的人可以查看其中的用量。

## 每日检查

[工作流](.github/workflows/pages.yml) 计划北京时间每天 08:23 在 main 上运行，实际触发时间可能延后。Actions 页面可手动运行。推送 main 会测试并部署当前快照。每日及手动运行额外执行 `node scripts/check.mjs`，检查现有型号并保留核验记录。工作流只发布 site 目录。

每个来源独立更新。HTTP 错误、字段不匹配、非免费档价格变为零或超出上次 0.5 至 2 倍范围时保留该来源旧值并显示待核验。超过三天未刷新也会提示。价格记录保存在 Git 历史中。新增和下架型号、地区政策、时段规则、优惠及权益文字需要人工复核。

价格数组的单位与顺序如下。

- OCR 使用 kind 字段标识，按千页报价，Google 依次为常规档与超过 500 万页档。
- API 为每百万 Token 的输入、输出、缓存读取价。分时价另设 offpeak。
- 按次数计的编程套餐为月费、5 小时、周、月请求上限。kind 为 credit 的小米月包依次为月费和每月 Credits。自动检查时若 Token 折算规则变化，将保留上次快照并提示复核。
- points 为月费、5 小时积分和周积分，meter 为月费及月额度，go 用 goModels 记录各模型的两档月额、输入、输出与缓存读取价。动态订阅仅为月费。添加来源时需同步更新解析器和测试。

## 本地预览

需要 Node.js 22、curl 和任意静态 HTTP 服务，无需安装 npm 包。

```sh
node --test scripts/test.mjs
python3 -m http.server 8753 --bind 127.0.0.1 --directory site
```

打开 http://127.0.0.1:8753/ 。如需执行每日核验，另需安装 Google Chrome 并运行 `npm ci --ignore-scripts`。腾讯云、智谱、Z.ai 和 OpenCode 的动态表格依赖 Playwright Core，浏览器不可用时保留旧值。品牌图标来自 [Lobe Icons](https://github.com/lobehub/lobe-icons)，见 [MIT 许可](site/icons/LICENSE.txt)。各商标归相应权利人所有。
