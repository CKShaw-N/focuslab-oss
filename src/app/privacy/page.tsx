// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { Metadata } from "next";
import Link from "next/link";

import { SupportAuthorLink } from "@/features/support";

export const metadata: Metadata = {
  title: "数据与隐私",
  description: "FocusLab 把哪些数据存在哪里，谁能看到。",
};

/** Plain-language data notice for parents. Every line describes what the code does today. */
export default function PrivacyPage() {
  return (
    <main className="privacy-page" id="main-content">
      <article className="privacy-page__article">
        <p className="privacy-page__eyebrow">给家长</p>
        <h1>数据与隐私</h1>
        <p className="privacy-page__lead">
          FocusLab 不需要孩子注册账号，没有广告，也没有接入第三方统计。下面说明每一类数据放在哪里。
        </p>

        <section aria-labelledby="privacy-device">
          <h2 id="privacy-device">存在这台设备上的</h2>
          <ul>
            <li>训练成绩和练习记录：舒尔特方格、心算、记忆卡片、数字记忆、语言学习、记忆宫殿。</li>
            <li>笔记本、待办清单、番茄钟、数字编码图片、连续练习天数和页面样式。</li>
          </ul>
          <p>
            这些都保存在这台设备的浏览器里，不会上传到服务器，也不会在设备之间同步。清理浏览器数据或换设备前，请在“账户与设置”里下载完整备份。为了断网也能打开，浏览器还会保存孩子打开过的儿童页面；家长页面不会被保存。
          </p>
        </section>

        <section aria-labelledby="privacy-server">
          <h2 id="privacy-server">存在服务器上的</h2>
          <ul>
            <li>家长设置：孩子的称呼和年龄、哪些训练可以用、每次和每天的时长限制。</li>
            <li>监护密码：只保存加密后的摘要，看不到原密码。</li>
            <li>家长账户：登录用的邮箱和账户信息由 Supabase 账户服务保存。</li>
            <li>家长登录状态：用浏览器 Cookie 记住，退出或过期后失效。</li>
          </ul>
          <p>
            网站托管在 Vercel，和其他网站一样，托管方会记录访问日志（例如 IP
            地址和访问时间）用于运行和安全。
          </p>
        </section>

        <section aria-labelledby="privacy-third-party">
          <h2 id="privacy-third-party">会连到其他服务的功能</h2>
          <ul>
            <li>
              AI 学习工作台：只有家长自己填写 AI
              服务的地址和密钥后才会使用，对话内容由浏览器直接发给家长选择的服务。密钥不会被保存，离开页面就清空。
            </li>
            <li>电影片段听力：视频从维基共享资源（Wikimedia Commons）播放，对方能看到播放请求。</li>
            <li>
              记忆宫殿的街道地图：地图图片从 OpenFreeMap 和 OpenStreetMap
              加载；搜索地点时，输入的地名会发给 OpenStreetMap 的 Nominatim 服务。FocusLab
              不读取设备定位。
            </li>
          </ul>
        </section>

        <section aria-labelledby="privacy-android">
          <h2 id="privacy-android">安卓 App</h2>
          <p>
            安卓 App 用手机上的 Chrome 打开这个网站，数据的存放方式和上面完全一样。App
            只申请联网权限，不读取定位、通讯录、相机或麦克风，也不包含广告或统计工具。卸载 App
            并清理 Chrome 里这个网站的数据，会删除手机上的全部 FocusLab 记录。
          </p>
        </section>

        <section aria-labelledby="privacy-control">
          <h2 id="privacy-control">家长可以做的</h2>
          <ul>
            <li>在“账户与设置”下载或恢复这台设备上的全部学习记录。</li>
            <li>在各训练里单独备份或清除记录。</li>
            <li>清理浏览器的网站数据，会删除这台设备上的全部 FocusLab 记录。</li>
            <li>要删除服务器上的家长账户和家长设置，请通过下面的方式联系我们删除。</li>
          </ul>
        </section>

        <section aria-labelledby="privacy-contact">
          <h2 id="privacy-contact">联系我们</h2>
          <p>
            对隐私有任何问题，或要删除账户，请发邮件到 FocusLab 在 Google Play
            商店页上列出的开发者邮箱。
          </p>
        </section>

        <p className="privacy-page__back">
          <Link className="button button--secondary button--md" href="/child">
            返回首页
          </Link>
          <SupportAuthorLink className="button button--quiet button--md" />
        </p>
      </article>
    </main>
  );
}
