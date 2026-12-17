# AI 费用指南针

[打开计算器](https://mengmengjiang1999.github.io/ai-cost-compass/) · [最近的每日检查](https://github.com/mengmengjiang1999/ai-cost-compass/actions/workflows/pages.yml)

一个中文静态网页，按使用场景、每天提问、活跃天数、使用小时数和高峰比例估算个人 AI 开支。用量在浏览器内计算。复制链接会将参数写进网址，请勿把敏感数据写入分享链接。

## 使用

选择编程、对话、写作或自动化后，展开「高级参数」，用自己的账单调整每问调用次数、每次输入与输出、缓存命中率和汇率。点开任意一行可查看单价、费用拆分、额度或价格分界点。默认 1 美元折合 7 元，仅为示例。

- 标准文本 API 按未缓存输入、缓存读取、输出三项相加。DeepSeek 会加权分时单价。已填写的工具费另计，未计入额外缓存写入费、存储、税费和试用优惠。没有缓存价的项目按原价估算。
- Coding Plan 限编程场景。每天均匀分布调用，最忙一周假设最多连续使用 7 天。超额套餐在排行榜中只展示基础费用。个人订阅限额动态变化，不能等价换算成 API Token。
- 季度和年度直接累计月费，无年付折扣。分界点只比较金额，不保证模型等价、同一任务耗用相同或套餐足够。
- 官方链接和每个来源的核验日期见网页「价格数据」及 [prices.json](site/prices.json)。只收录部分付费方案。

## Coding Plan 与 API 的费用对比

在「编程开发」中分别选择编程套餐和按量 API。费用按同一周期显示，两边都包含独立工具费。估算持平点时，固定每月工具次数和额外回传量，只改变每天的提问数。跨模型只能比较金额，模型能力、调用次数和分词可能不同。

- [腾讯云](https://cloud.tencent.com/document/product/1823/130092) 与 [阿里云百炼](https://help.aliyun.com/zh/model-studio/coding-plan) 分别核算 5 小时、周、月请求数，以最先触及的上限计算能覆盖的提问数。暂不估算超额后的追加费用。
- [小米个人月包](https://mimo.mi.com/docs/zh-CN/tokenplan/Token%20Plan/subscription) 按普通输入、缓存读取和输出计算 Credits，额外回传按普通输入计。默认用 Flash，选择 MiMo V2.6 Pro API 时同时切换到 Pro。北京时间 0–8 点的用量按[夜间规则](https://mimo.mi.com/docs/zh-CN/quick-start/faq/token-plan/Usage%26Quota)乘 0.8。与同款模型对比时，若套餐不足，假设额度用尽后手动切回按量 API，按相同用量结构估算剩余费用。
- 在 DSH 会话页可用小米月包模拟符合规则的编程会话。单次会话按占用一个月包估算，周期模式按每月重复同等用量计算。仅凭汇总 Token 无法判断分时请求上限，因此不展示按请求数限制的套餐。
- 批量 OCR、脚本和后端服务不列入个人编程套餐推荐。所有套餐按国内常规月费计算，不考虑首次购买或已有余额。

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

每个来源独立更新。HTTP 错误、字段不匹配、价格变为零或超出上次 0.5 至 2 倍范围时保留该来源旧值并显示待核验。超过三天未刷新也会提示。价格记录保存在 Git 历史中。新增和下架型号、地区政策、时段规则、优惠及权益文字需要人工复核。

价格数组的单位与顺序如下。

- OCR 使用 kind 字段标识，按千页报价，Google 依次为常规档与超过 500 万页档。
- API 为每百万 Token 的输入、输出、缓存读取价。分时价另设 offpeak。
- 按次数计的编程套餐为月费、5 小时、周、月请求上限。kind 为 credit 的小米月包依次为月费和每月 Credits。自动检查时若 Token 折算规则变化，将保留上次快照并提示复核。
- 个人订阅仅为月费。添加来源时需同步更新解析器和测试。

## 本地预览

需要 Node.js 22、curl 和任意静态 HTTP 服务，无需安装 npm 包。

```sh
node --test scripts/test.mjs
python3 -m http.server 8753 --bind 127.0.0.1 --directory site
```

打开 http://127.0.0.1:8753/ 。如需执行每日核验，另需安装 Google Chrome 并运行 `npm ci --ignore-scripts`。只有腾讯云动态表格依赖 Playwright Core，浏览器不可用时保留旧值。品牌图标来自 [Lobe Icons](https://github.com/lobehub/lobe-icons)，见 [MIT 许可](site/icons/LICENSE.txt)。各商标归相应权利人所有。
