# 灵感补给站 · v1.5

每天 15 分钟，把全网新鲜事、热点、创意案例攒成一页的工作灵感输入站。

单文件前端 + 服务器函数，纯静态无需构建，部署到 EdgeOne Pages 即可用。

---

## 一、文件清单

```
index.html                  整个前端（6 个分组，含诊断面板）
node-functions/api/*.js     ★ 首选：Node Functions（Node 20）
edge-functions/api/*.js       备选：Edge Functions（边缘运行时）
README.md                   本文件
```

两个函数目录**内容完全相同**，任一套被平台识别就够；不需要都生效，也不用删掉另一套。

## 二、从零部署（新仓库 + 新项目）

**第 1 步 · 建仓库**
GitHub 新建一个空仓库（Public 或 Private 都行），把本目录下这些内容全部上传到**仓库根目录**：

```
仓库根/
├── index.html
├── node-functions/api/*.js
└── edge-functions/api/*.js
```

注意：不要再套一层文件夹（不能是 `仓库/node-functions`），`index.html` 必须直接在根目录。

**第 2 步 · 建 Pages 项目**
腾讯云控制台 → **EdgeOne Pages / Makers** → 新建项目 → 选「导入 Git 仓库」→ 授权并选刚建的仓库。

⚠️ 这里有个关键选择：**要建的是 Pages 项目，不是「边缘安全加速 EO → 静态网站托管」**。后者是 CDN，不执行服务器函数，放什么目录都会 404。

**第 3 步 · 构建配置**
- 框架预设：**无 / 静态**
- 构建命令：**留空**
- 输出目录：**留空**

留空即可，前端是单文件，不需要构建。

**第 4 步 · 部署**
点部署，等状态变「运行中」。

**第 5 步 · 验收（30 秒）**

先测探针：

```
你的域名/api/ping
```

- 看到 `{"ok":true,"msg":"pong"}` → 函数能跑，继续测下面
- 看到 404 页面 → **项目类型不支持函数**，不用再折腾代码，去新建一个 Pages 项目

再测主接口：

```
你的域名/api/hot?source=test
```

- 返回 `{"ok":true,"msg":"✅ 后端函数工作正常"}` → 后端通了，创意案例、B站达人、翻译全部生效
- 返回 404 页面 → 函数目录没被识别，看下面「排障」

## 三、排障：还是 404

1. 地址栏直接开 `/api/hot?source=test`，也是 404 → 目录问题，不是代码问题
2. 仓库根目录确认能看到 `node-functions/api/hot.js`（不是 `my-website/node-functions/...`）
3. 构建命令、输出目录确认是空的
4. 改完必须点「重新部署」，只 push 不部署不生效
5. 还不行：删掉 `edge-functions/` 只留 `node-functions/`，再部署一次
6. 仍不行：说明当前项目类型不支持函数，确认控制台里进的是 **Pages / Makers** 而不是 EO 静态托管

## 四、域名与访问（重要）

默认分配的 `*.edgeone.run` 域名属于**测试预览域名，只有 3 小时有效期**，过期打不开是正常的，不代表站坏了。

要长期稳定访问，必须：
1. 有一个**已完成 ICP 备案**的域名（备案在腾讯云做，个人可办，约 1–2 周）
2. 在 Pages 项目里绑定该自定义域名
3. 按提示配置 DNS 解析

在那之前，每次点「预览」拿新的 3 小时链接也能用。

## 五、有什么内容

| 分组 | 内容 | 依赖 |
|---|---|---|
| 今日精选 | 当天的创意案例 / 订阅流 / 热榜速览 | 后端 |
| 热榜雷达 | 微博、知乎、抖音、B站、百度、头条 | 有前端兜底 |
| 输入流 · 创意案例 | 数英、SocialBeta、TOPYS、广告门、梅花网 | 前四个需后端；梅花网走官方 RSS |
| 输入流 · 行业媒体 | 15 个科技/商业/设计媒体 RSS | 有前端兜底 |
| 输入流 · 达人更新 | B站达人最新视频；公众号搜索直达 | B站需后端 |
| 输入流 · 我的订阅 | 粘贴任意 RSS 地址生成一张卡 | 纯前端 |
| 卡片盒 | 收藏灵感，可打标签、写用途 | 纯前端（本地存储） |

国际创意源（Adweek / Creative Bloq / Fast Company / Design Week）在后端不可用时自动接管创意案例区，标题会翻译成中文。

## 六、数据源（2026-12 实测）

- 热榜：`weibo.com` 官方接口、`60s.viki.moe/v2/*`、`v2.xxapi.cn/api/*`、`api.bilibili.com/x/web-interface/popular`
- 创意：`digitaling.com`、`socialbeta.com`、`topys.cn`、`adquan.com`（服务器抓首页）、`meihua.info/feed`（官方 RSS）
- 媒体 RSS：少数派、爱范儿、IT之家、小众软件、虎嗅、人人都是产品经理、理想生活实验室、机核、优设、The Verge、Dezeen、Designboom、Colossal 等
- 翻译：`/api/translate`（并发）→ 失败降级 MyMemory 前端直连

已失效并移除：`api-hot.imsyy.top`、`api.vvhan.com`、`tenapi.cn`、36氪 feed（反爬）