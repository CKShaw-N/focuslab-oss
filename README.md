# FocusLab 专注力与记忆训练

[English](#english)

FocusLab 是一个给孩子练专注力、记忆力和语言的网页训练平台，家长可以决定孩子能用哪些模块、每天练多久。它是练习工具，不是医学评估或治疗。

项目代码采用 [MIT 许可证](LICENSE)。

## 训练模块

| 模块       | 练什么                                                 |
| ---------- | ------------------------------------------------------ |
| 舒尔特方格 | 按顺序找数字，练视觉搜索和注意力，有多种模式和节奏分析 |
| 语言学习   | 内置英语入门课、浏览器朗读发音、开放版权电影片段听力   |
| 记忆卡片   | 自制卡组，间隔复习                                     |
| 数字记忆   | 数字编码和记忆                                         |
| 心算训练   | 口算练习，含余数题                                     |
| 记忆宫殿   | 用房间照片和定位点记东西，带新手演示                   |
| 待办清单   | 孩子自己的任务清单                                     |
| 专注笔记本 | 记下练习心得，离开页面时自动保存                       |
| 番茄钟     | 专注计时，结束时有提示音                               |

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

每次发布版本时会自动打包一个安卓 APK，放在 GitHub Release 里。它会全屏打开线上的 FocusLab 网站，需要联网。打包方式和发布前的设置见 [安卓 APK 说明](docs/ANDROID.md)。

## 安全提醒

- `.env`、`docker.env`、数据库口令和连接串不要提交到 Git。
- 顶部的身份切换器和 `/api/mock-session` 只用于开发，不是正式登录。
- 正式部署前，请按 [部署指南](DEPLOYMENT.md) 配置登录、账户和数据库权限。
- 发现安全问题请看 [安全说明](SECURITY.md)，不要直接公开提 issue。

## 素材来源

- 记忆宫殿的房间照片来自 Wikimedia Commons，许可证为 CC0 1.0，详见 [照片来源](public/assets/memory-palace/CREDITS.md)。
- 电影片段听力用的是 Blender Foundation 的开放电影 Sintel 和 Tears of Steel，许可证为 CC BY 3.0，片段从 Wikimedia Commons 播放，仓库里不放视频。作者、来源和改动说明见 [电影片段来源](docs/MOVIE-CLIPS.md)。
- 第三方依赖和素材保留各自的许可证。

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

The project's own code is under the [MIT License](LICENSE).

### Modules

- **Schulte table:** find numbers in order, with several modes and pace analysis.
- **Language learning:** beginner English lessons, browser pronunciation and listening practice with clips from open films.
- **Flashcards:** your own decks with spaced review.
- **Number memory:** number encoding and recall.
- **Mental arithmetic:** quick sums, including remainders.
- **Memory palace:** remember items using room photos and anchor points, with a guided demo.
- **To-do list:** the child's own task list.
- **Focus notebook:** notes that save automatically when you leave the page.
- **Pomodoro timer:** focus timer with a chime at the end.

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

Each version release builds an Android APK and attaches it to the GitHub Release. It opens the hosted FocusLab site full screen and needs a network connection. See [docs/ANDROID.md](docs/ANDROID.md).

### Credits

Memory palace room photos are CC0 1.0 from Wikimedia Commons ([credits](public/assets/memory-palace/CREDITS.md)). Listening clips come from the Blender Foundation open films Sintel and Tears of Steel under CC BY 3.0, played from Wikimedia Commons ([sources and changes](docs/MOVIE-CLIPS.md)). Third-party dependencies and assets keep their own licences.

### Long-term maintenance

I use FocusLab myself and plan to keep working on it for the long term: fixing bugs, keeping dependencies up to date and adding new practice content. Issues and ideas are welcome.

### Support

If FocusLab helps you, you can support its maintenance with the WeChat appreciation code above. Support is entirely optional and never unlocks features.
