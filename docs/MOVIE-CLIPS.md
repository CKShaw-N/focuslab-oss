# 电影片段听力：片源、许可证和出处

语言学习里的“电影片段听力”只用允许**商用**和**剪辑**的开放电影。FocusLab 是开源项目，也可能商用，所以片源必须同时允许这两件事。

## 允许和拒绝的许可证

| 许可证                                                                       | 结果 | 说明                                           |
| ---------------------------------------------------------------------------- | ---- | ---------------------------------------------- |
| 公有领域（Public domain）、CC0                                               | 允许 | 不要求署名，但我们仍然标出处                   |
| CC BY（任意版本）                                                            | 允许 | 必须写明作者、片名、许可证和来源，并说明已剪辑 |
| CC BY-SA（任意版本）                                                         | 允许 | 同上；剪出来的片段本身也要按 CC BY-SA 分享     |
| 带 NC（非商业）                                                              | 拒绝 | 网站可能商用                                   |
| 带 ND（禁止演绎）                                                            | 拒绝 | 剪片段就是演绎                                 |
| 合理使用、版权所有、不认识的许可证、Commons 还在审核的文件、带额外限制的文件 | 拒绝 | 宁可漏收，不能错收                             |

规则写在 `src/modules/language-learning/movie-clips/licence-policy.ts`，清单和网页都用它检查。

## 第一批片段（17 段，2026-12-20 核实许可证）

| 片名                   | 作者                                                                                            | 许可证                                                    | 来源                                                                                   | 段数 |
| ---------------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------- | ---- |
| Sintel（2010）         | Blender Foundation（Durian Open Movie Project），© copyright Blender Foundation, www.sintel.org | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Sintel_movie_4K.webm)      | 9    |
| Tears of Steel（2012） | Blender Foundation（Mango Open Movie Project），(CC) Blender Foundation, mango.blender.org      | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Tears_of_Steel_1080p.webm) | 8    |

改动说明（CC BY 要求）：每段只截取原片中一句台词的几秒钟，没有改画面和声音。

台词原文和时间点来自 Commons 上这两部片的英文字幕（`action=timedtext`）。逐段清单见 `src/modules/language-learning/movie-clips/clips.json`。

内容提醒：两部片都不是儿童片。Sintel 有打斗和龙死去的情节，Tears of Steel 有枪战和两处脏话。片段只挑了没有脏话、没有打斗的台词，但 Tears of Steel 的画面里可能出现持枪人物。上线前请家长或老师把 17 段都看一遍。

## 片段放在哪里

现在：片段直接从 Wikimedia Commons 的 480p 转码文件按时间点播放（`#t=开始,结束`），仓库里不放视频，内容安全策略只多放行了 `https://upload.wikimedia.org` 的视频。缺点是要联网，而且是 WebM 格式，旧 iPhone/iPad 可能放不了。

建议上线前：在能上网、装了 ffmpeg 的电脑上运行

```bash
npm run clips:cut
```

它会再查一次许可证，下载两部片的小转码文件到 `.cache/movie-clips/`（不进仓库），把每段剪成 360p 的 MP4（H.264 + AAC，每段大约 100–250 KB，17 段合计约 3 MB），放进 `public/media/movie-clips/`，并在清单里记下文件。之后网站先播自己的文件，连不上才用 Commons。3 MB 放在仓库里没问题；以后片段多到几十 MB，再考虑放到对象存储。

## 加新片段

```bash
npm run clips:candidates -- "File:片名.webm"   # 查许可证，列出英文字幕和时间
npm run clips:check                            # 重新核对清单里所有片源的许可证
```

被拒绝的文件只会输出原因。挑台词时选短的、说得清楚的、适合孩子的句子，加进 `clips.json` 前先把那一段看一遍。脚本只访问 Commons 的 API 和 `upload.wikimedia.org`，一次一个请求、每次间隔 1 秒。设置 `MOVIE_CLIPS_CONTACT` 可以把联系方式加进请求头（Wikimedia 建议这样做）。
