# 安卓 APK

FocusLab 的安卓版是一个"受信任的网页活动"（Trusted Web Activity，简称 TWA）外壳：安装后点开图标，就用手机上的 Chrome 全屏打开线上的 FocusLab 网站，看起来和普通 App 一样，没有地址栏。

## 为什么这样做

- FocusLab 的家长登录、孩子档案和训练记录都放在服务器和 PostgreSQL 里，没法整个塞进手机离线运行。
- TWA 跑在手机的 Chrome 里，网页上能用的功能在 App 里都能用，包括英语课的朗读发音和电影片段的 WebM 视频。普通的 WebView 外壳（比如 Capacitor）在不少手机上放不了朗读。
- 网站更新后 App 自动是最新的，不用每次重新发 APK。
- 安卓工程只有几个配置文件，不含业务代码，维护很轻。

如果手机上没有支持 TWA 的浏览器，App 会退回用浏览器的"自定义标签页"打开，功能一样，只是顶部会有一条地址栏。

## 自动打包

`.github/workflows/android.yml` 做两件事：

- 有人改动 `android/` 的 pull request，或在 Actions 页面手动运行时，会打一个调试版 APK，放在这次运行的 Artifacts 里（保留 7 天），用来确认能打包。
- 推送形如 `v1.2.3` 的版本标签时，会打一个签名的正式版 APK，命名为 `FocusLab-v1.2.3.apk`，放进同名的 GitHub Release（没有就新建一个）。版本号取自标签，`versionCode` = 主版本 × 10000 + 次版本 × 100 + 修订号。

## 发布前要设置的东西（只需一次）

### 1. 生成签名密钥（在你自己的电脑上）

签名密钥决定"这个 APK 是你发的"。以后每个版本都必须用同一把钥匙签名，否则用户没法覆盖升级。**请备份好这个文件和密码，不要放进仓库。**

```bash
keytool -genkeypair -v -keystore focuslab-release.jks -alias focuslab -keyalg RSA -keysize 4096 -validity 10000
```

然后把它转成一行文本，方便放进 GitHub：

```bash
# macOS / Linux
base64 -w0 focuslab-release.jks > focuslab-release.jks.b64     # macOS 用 base64 -i focuslab-release.jks
# Windows PowerShell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("focuslab-release.jks")) | Out-File -Encoding ascii focuslab-release.jks.b64
```

### 2. 在 GitHub 仓库里加 4 个密钥和 1 个变量

在仓库的 Settings → Secrets and variables → Actions 里：

| 类型     | 名称                        | 填什么                                                   |
| -------- | --------------------------- | -------------------------------------------------------- |
| Secret   | `ANDROID_KEYSTORE_BASE64`   | `focuslab-release.jks.b64` 文件里的整行内容              |
| Secret   | `ANDROID_KEYSTORE_PASSWORD` | 生成密钥时设的密钥库密码                                 |
| Secret   | `ANDROID_KEY_ALIAS`         | 密钥别名，上面命令里是 `focuslab`                        |
| Secret   | `ANDROID_KEY_PASSWORD`      | 密钥密码（keytool 没单独问的话，和密钥库密码一样）       |
| Variable | `FOCUSLAB_APP_URL`          | App 要打开的网址，必须是 https，比如你的正式网站首页地址 |

缺任何一项，正式版打包会直接失败并说明缺了哪个。

### 3. 让网站认这个 App（去掉地址栏）

先查出签名证书的 SHA-256 指纹：

```bash
keytool -list -v -keystore focuslab-release.jks -alias focuslab
```

把 `SHA256:` 后面那串（形如 `AB:CD:...`，共 32 组）填进网站部署环境（比如 Vercel 项目的环境变量）的 `FOCUSLAB_ANDROID_CERT_SHA256`，重新部署。网站就会在 `/.well-known/assetlinks.json` 返回这个指纹，App 打开时就不会再显示地址栏。可以填多个指纹，用逗号隔开。

## 发布一个版本

```bash
git tag v0.1.0
git push origin v0.1.0
```

几分钟后 Release 页面就会出现 `FocusLab-v0.1.0.apk`。用户在安卓手机上下载后，按提示允许"安装未知来源应用"即可安装。

## 在本机打包

需要 JDK 17、Android SDK 和 Gradle 8.14：

```bash
cd android
FOCUSLAB_APP_URL=https://你的网址 gradle assembleDebug
```

App 的包名是 `io.github.ckshawn.focuslab`。改包名要同时改 `android/app/build.gradle.kts` 和网站的 `FOCUSLAB_ANDROID_PACKAGE` 环境变量。

---

## English summary

The Android app is a Trusted Web Activity that opens the hosted FocusLab site full screen in Chrome. Pull requests that touch `android/` build a debug APK as a workflow artifact. Pushing a `vX.Y.Z` tag builds a signed release APK and attaches it to the GitHub Release of that tag. Before the first release, add the secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`, the repository variable `FOCUSLAB_APP_URL`, and set `FOCUSLAB_ANDROID_CERT_SHA256` on the web deployment so `/.well-known/assetlinks.json` verifies the app. Never commit the keystore.
