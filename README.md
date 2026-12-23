# FocusLab 专注力与记忆训练

[English](#english)

FocusLab 是一个给孩子练专注力、记忆力和语言的网页训练平台，家长可以决定孩子能用哪些模块、每天练多久。它是练习工具，不是医学评估或治疗。

项目代码采用 [MIT 许可证](LICENSE)。版权、收益、合法使用和各地法律的说明见 [版权与使用声明](NOTICE.md)。

## 训练模块

| 模块       | 练什么                                                 |
| ---------- | ------------------------------------------------------ |
| 舒尔特方格 | 按顺序找数字，练视觉搜索和注意力，有多种模式和节奏分析 |
| 语言学习   | 内置英语入门课、浏览器朗读发音、开放版权电影片段听力   |
| 记忆卡片   | 自制卡组，间隔复习                                     |
| 数字记忆   | 数字编码和记忆                                         |
| 心算训练   | 口算练习，含余数题                                     |
| 记忆宫殿   | 用房间照片或街道地图路线记东西，带新手演示（不读定位） |
| 待办清单   | 孩子自己的任务清单                                     |
| 专注笔记本 | 记下练习心得，离开页面时自动保存                       |
| 番茄钟     | 专注计时，种小树、长出自己的小森林和小星系             |

首页有今天的练习计划（到期的复习卡也会排进来）、“我的进步”、本周打卡和连续天数，练习可以一个接一个做，训练说明可以读出来。断网也能打开训练，手机上也好用。

训练分成左脑组和右脑组，同一组练久了会建议换组，练习中还有鼓励、休息提醒和学习小知识，家长可以调整或关掉。

家长端可以管理孩子的档案、授权模块、设置每个模块的时长和时间段，并看练习摘要。管理端可以启用、排序和设置模块。

AI 学习工作台是可选功能，可以接本机 Ollama 或自己配置的云端模型。仓库里没有任何 API 密钥，默认不会发起付费调用。

## 本地运行

需要 Node.js 24、npm 和 PostgreSQL 17（也可以用 Supabase PostgreSQL）。

```bash
cp .env.example .env      # Windows PowerShell 用 Copy-Item .env.example .env
npm ci
npm run db:migrate:deploy
npm run db:seed
npm run dev
```

然后打开 http://localhost:3000 。请用一个专门的本地数据库，不要用正式数据库或真实孩子的数据做测试。

常用检查命令：`npm run test`、`npm run typecheck`、`npm run lint`、`npm run build`、`npm run test:e2e`。

更多说明见 [架构](ARCHITECTURE.md)、[模块开发](MODULE_DEVELOPMENT.md)、[家长指南](PARENT_GUIDE.md)、[管理员指南](ADMIN_GUIDE.md)、[测试](TESTING.md)、[部署](DEPLOYMENT.md)、[备份与恢复](BACKUP_AND_RESTORE.md)。

## 安卓版

安卓 App 在单独的仓库里维护，这个仓库只保留网站一侧的配置（让 App 全屏打开网站的 `assetlinks.json`），见 [安卓说明](docs/ANDROID.md)。

## 安全提醒

- `.env`、`docker.env`、数据库口令和连接串不要提交到 Git。
- 顶部的身份切换器和 `/api/mock-session` 只用于开发，不是正式登录。
- 正式部署前，请按 [部署指南](DEPLOYMENT.md) 配置登录、账户和数据库权限。
- 发现安全问题请看 [安全说明](SECURITY.md)，不要直接公开提 issue。

## 素材来源

- 记忆宫殿的房间照片来自 Wikimedia Commons，许可证为 CC0 1.0，详见 [照片来源](public/assets/memory-palace/CREDITS.md)。
- 电影片段听力用的是 Blender Foundation 的开放电影 Sintel 和 Tears of Steel，许可证为 CC BY 3.0，片段从 Wikimedia Commons 播放，仓库里不放视频。作者、来源和改动说明见 [电影片段来源](docs/MOVIE-CLIPS.md)。
- 记忆宫殿的街道地图默认用 OpenFreeMap 和 OpenStreetMap，请保留 © OpenStreetMap contributors 署名。
- 第三方依赖和素材保留各自的许可证。

## 版权、收益与合法使用

- 版权所有 © 2026 CKShaw-N 及 FocusLab 贡献者，按 [MIT 许可证](LICENSE) 开源。转载或分发时请保留版权声明、许可证和源码文件开头的版权注释。
- FocusLab 免费使用，不收费、不放广告、不出售用户数据。下面的微信赞赏完全自愿，不解锁任何功能。
- 请只把 FocusLab 用于合法用途，不要用来侵犯他人权利、未经监护人同意收集儿童信息，或冒充医疗服务。
- 部署给别人用时，请遵守你所在国家和地区关于个人信息和儿童保护的法律法规。

完整说明见 [版权与使用声明](NOTICE.md)。这些说明不改变 MIT 许可证的条款，也不是法律意见。

## 参与贡献

欢迎提 issue 和 pull request，开始较大的改动前请先说明想法。详见 [贡献指南](CONTRIBUTING.md)。

## 长期维护

FocusLab 是我自己在用、也会一直做下去的项目。我会长期维护它：修 bug、跟进依赖更新，并继续加新的训练内容。遇到问题或有想法，欢迎在 issue 里告诉我。

## 支持这个项目

如果 FocusLab 对你和孩子有帮助，可以用微信赞赏支持我继续维护。赞赏完全自愿，不影响任何功能的使用。

<img src="docs/assets/wechat-donate-qr.png" alt="微信赞赏码" width="220">

---

## English

FocusLab is a web app for children to practise focus, memory and language, with parent controls for which modules a child can use and for how long. It is a practice tool, not a clinical assessment or treatment.

The project's own code is under the [MIT License](LICENSE). See [NOTICE.md](NOTICE.md) for copyright, income, lawful use and local law notes.

### Modules

- **Schulte table:** find numbers in order, with several modes and pace analysis.
- **Language learning:** beginner English lessons, browser pronunciation and listening practice with clips from open films.
- **Flashcards:** your own decks with spaced review.
- **Number memory:** number encoding and recall.
- **Mental arithmetic:** quick sums, including remainders.
- **Memory palace:** remember items using room photos or street-map routes, with a guided demo (no location access).
- **To-do list:** the child's own task list.
- **Focus notebook:** notes that save automatically when you leave the page.
- **Pomodoro timer:** focus timer that grows a little tree, a forest and a small galaxy.

The home page shows today's plan (including flashcards due for review), progress, this week's practice days and streaks. Practices can run one after another, instructions can be read aloud, training opens offline, and the layout works on phones.

Modules are grouped into a left-brain and a right-brain set. After a while in one set the app suggests switching, and it adds encouragement, break reminders and short facts during practice, which parents can adjust or turn off.

Parents manage learner profiles, module access, time limits per module and practice summaries. Admins enable, order and configure modules. The AI learning workspace is optional and works with a local Ollama or a cloud model you configure yourself. The repository contains no API keys.

### Run locally

You need Node.js 24, npm and PostgreSQL 17 (or Supabase PostgreSQL).

```bash
cp .env.example .env
npm ci
npm run db:migrate:deploy
npm run db:seed
npm run dev
```

Open http://localhost:3000. Use a dedicated local database and never real children's data for testing. See [CONTRIBUTING.md](CONTRIBUTING.md), [TESTING.md](TESTING.md), [DEPLOYMENT.md](DEPLOYMENT.md) and [SECURITY.md](SECURITY.md).

### Android

The Android app is maintained in a separate repository. This repo keeps only the site side (the `assetlinks.json` that lets the app open the site full screen). See [docs/ANDROID.md](docs/ANDROID.md).

### Credits

Memory palace room photos are CC0 1.0 from Wikimedia Commons ([credits](public/assets/memory-palace/CREDITS.md)). Listening clips come from the Blender Foundation open films Sintel and Tears of Steel under CC BY 3.0, played from Wikimedia Commons ([sources and changes](docs/MOVIE-CLIPS.md)). Street maps use OpenFreeMap and OpenStreetMap by default; keep the "© OpenStreetMap contributors" credit. Third-party dependencies and assets keep their own licences.

### Copyright, income and lawful use

- Copyright © 2026 CKShaw-N and FocusLab contributors, open source under the [MIT License](LICENSE). Keep the copyright notice, the license and the header comments in source files when you redistribute it.
- FocusLab is free, with no paid features, no ads and no sale of user data. The WeChat appreciation code in the Chinese section above is entirely voluntary and unlocks nothing.
- Please use FocusLab only lawfully: not to infringe others' rights, collect children's data without a guardian's consent, or pose as a medical service.
- If you deploy it for others, follow the privacy and child-protection laws where you and your users are.

Full text in [NOTICE.md](NOTICE.md). These notes do not change the MIT License terms and are not legal advice.

### Long-term maintenance

I use FocusLab myself and plan to keep working on it for the long term: fixing bugs, keeping dependencies up to date and adding new practice content. Issues and ideas are welcome.

### Support

If FocusLab helps you, you can support its maintenance with the WeChat appreciation code above. Support is entirely optional and never unlocks features.
