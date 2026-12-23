# 安卓 App

安卓 App（Google Play 用的 Trusted Web Activity 外壳）已经搬到单独的私有仓库 [CKShaw-N/focuslab-android](https://github.com/CKShaw-N/focuslab-android)，打包流程、商店资料和上架步骤都在那里。

这个仓库里和安卓 App 有关的只剩网站这一侧：

- `/.well-known/assetlinks.json`（`src/app/api/android-asset-links/route.ts`）：让 App 打开网站时不显示地址栏。
- 部署环境变量 `FOCUSLAB_ANDROID_CERT_SHA256`：App 签名证书的 SHA-256 指纹，多个用逗号隔开。上架后要把 Play Console“应用签名”页上的指纹也加进去。
- 部署环境变量 `FOCUSLAB_ANDROID_PACKAGE`：可选，默认 `io.github.ckshawn.focuslab`。
