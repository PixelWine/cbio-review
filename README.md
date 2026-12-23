# 细胞生物学导论 · 互动复习（在线版）

手机、平板、电脑打开浏览器就能刷题；已发布到 GitHub Pages：

**https://pixelwine.github.io/cbio-review/**

> 原题库来自《1111药学院细生导试题合集V5》整理版；本仓库只是把它放到公网上，不改题目与答案。

手机扫码入口见 [`扫码打开-手机版.png`](扫码打开-手机版.png)（二维码解码验证为上述网址）。

## 功能

- 12 章 · **1,025 道客观题**（548 选择 / 402 判断 / 75 填空）· **157 个名词解释** · 15 道问答题 + 4 道提纲
- 首页「按优先级复习」：重点冲刺、次重点巩固、重点名词卡、问答题专项
- 刷题、闪卡、错题本、深浅色切换、导出/导入进度（沿用便携版全部功能）
- **手机适配**：响应式布局 + 触屏友好的按钮尺寸 + 刘海屏安全区
- **可离线**：首次打开后由 Service Worker 缓存，断网/飞行模式也能继续刷题，底部会提示「当前离线」
- **可安装**：Android Chrome 菜单「添加到主屏幕」、iOS Safari「分享 → 添加到主屏幕」，像 App 一样全屏打开
- 手机微信内打开如显示异常，点右上角「···」→「在浏览器打开」

## 学习记录保存在哪里？

学习记录保存在**当前浏览器本机**（`localStorage`，键 `cbio-review.v1`），刷新或关闭页面都不会丢。

- 首次打开会自动带入便携版导出的进度备份（`backup/便携版进度导出-2026-12-23.json`，仅当该浏览器还没有任何记录时写入；目前是 1 条错题记录）。
- **换手机 / 换浏览器**：在首页底部「导出进度」下载 JSON，再到新设备「导入进度」合并（与便携版一致，答对的题不会降级，名词取并集，统计取较大值）。
- 纯静态托管，没有账号系统，也不会把你的答题记录上传到任何服务器；数据只存在你自己的浏览器里。

## 本地预览

无需构建工具，直接起一个静态文件服务器即可（Service Worker 需要 http://localhost 或 https）：

```powershell
# 任选其一
python -m http.server 8765 --bind 127.0.0.1 --directory .
# 或
npx serve .
```

然后打开 `http://127.0.0.1:8765/`。

## 目录结构

```
index.html              构建产物：在线版页面（= source/original.html + 在线增强）
manifest.webmanifest    PWA 清单（名称、图标、主题色、独立窗口）
sw.js                   Service Worker 离线缓存（VERSION 变更时清旧缓存）
icons/                  SVG/PNG 图标（Pillow 生成，见 make_icons.py）
source/original.html    原样保留的便携版单文件（sha256 ADB629B0…02C6BC），题库与判题逻辑都在这里
backup/                 便携版导出的进度备份（用于首次打开自动带入）
build.mjs               构建脚本：从 source/original.html 生成 index.html（可重复运行）
make_icons.py           图标生成脚本（Pillow）
tests/e2e.mjs           Playwright 端到端验收脚本（手机视口 + 桌面视口）
使用说明.txt             中文使用说明（手机怎么用、进度在哪、以后怎么改）
扫码打开-手机版.png       手机扫码入口海报（1080×1500）
make_poster.py          生成扫码海报（Pillow + Node 调用 vendor/qrcode.js）
vendor/                 qrcode-generator 2.0.4（MIT，仅生成二维码时使用，不随页面加载）
```

## 修改与重新发布

题库、判题、解析都在 `source/original.html` 里；要改题目请直接改它，然后：

```powershell
node build.mjs           # 重新生成 index.html（会校验题库数据未被改动）
# 若改了页面/图标等需要立即刷新缓存，请把 sw.js 里的 VERSION 递增（如 cbio-v2）
git add -A
git commit -m "update study content"
git push
```

推送到 `main` 分支后，GitHub Pages 会在 1–2 分钟内自动重新发布。

### 可选：以后想换域名 / 绑定自定义域名

仓库 Settings → Pages → Custom domain 填你的域名即可（仓库内无需改代码，所有路径都是相对路径）。

## 发布方式说明

本仓库为公开仓库，通过 **GitHub Pages** 的「从分支部署（main / 根目录）」直接发布静态页面，不需要构建 Action，也不需要服务器长期在线。

## 第三方组件

- 图标中的「生」字用系统字体（微软雅黑等）生成，不含字体文件。
- `vendor/qrcode.js`：qrcode-generator 2.0.4（MIT License，Kazuhiko Arase），仅用于生成入口二维码，页面运行时不加载。
- 页面本身无任何外部脚本、字体或统计；断网后除了浏览器自身发出的请求外不依赖任何在线资源。

## 许可与来源

- 题库内容来自你提供的《1111药学院细生导试题合集V5》及整理资料，版权归原作者/老师所有，请仅用于个人学习。
- 便携版页面代码与本题库为原样沿用；在线增强脚本（构建、清单、离线缓存、测试）随本仓库提供。
