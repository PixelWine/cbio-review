/*
 * build.mjs — 把便携版单文件题库改造成 GitHub Pages 在线版
 *
 * 输入：source/original.html（原样保留的便携版 HTML，456 KB）
 * 输出：index.html + manifest.webmanifest + sw.js + 图标等
 *
 * 改造只做「增强」，不碰题库数据和判题逻辑：
 *   1. <head>：PWA 清单、图标、主题色、在线版标题
 *   2. <body> 末尾：一个轻量的「在线 / 离线」状态条
 *   3. 首次打开：自动写入便携版导出的进度备份（只在本机没有记录时）
 *   4. 注册 Service Worker，断网也能打开；断网时底部显示状态条
 *
 * 用法：node build.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = join(HERE, "source", "original.html");
const OUT = join(HERE, "index.html");

/* 原始便携版是 CRLF；统一成 LF 后再做锚点替换，输出也用 LF */
let html = readFileSync(SRC, "utf8").replace(/\r\n/g, "\n");
const origLen = html.length;

function once(needle, label) {
  const n = html.split(needle).length - 1;
  if (n !== 1) throw new Error(`[build] anchor "${label}" expected once, found ${n}`);
}
function replaceOnce(needle, replacement, label) {
  once(needle, label);
  html = html.replace(needle, () => replacement);
}

/* ---------- 1. head ---------- */
once("</style>\n</head>", "style-close");
const headAdd = [
  '</style>',
  '<meta name="theme-color" content="#4b54e6" />',
  '<meta name="mobile-web-app-capable" content="yes" />',
  '<meta name="apple-mobile-web-app-capable" content="yes" />',
  '<meta name="apple-mobile-web-app-title" content="细胞复习" />',
  '<meta name="apple-mobile-web-app-status-bar-style" content="default" />',
  '<link rel="manifest" href="manifest.webmanifest" />',
  '<link rel="icon" type="image/svg+xml" href="icons/favicon.svg" />',
  '<link rel="icon" type="image/png" sizes="32x32" href="icons/favicon-32.png" />',
  '<link rel="apple-touch-icon" sizes="180x180" href="icons/apple-touch-icon.png" />',
  '<style id="online-style">',
  '/* ---- 在线版附加样式（不改变原页面的视觉体系） ---- */',
  'html { -webkit-text-size-adjust: 100%; }',
  '.onlinebar {',
  '  position: fixed; left: 50%; bottom: 12px; transform: translateX(-50%);',
  '  display: none; align-items: center; gap: 6px; z-index: 80;',
  '  padding: 7px 13px; border-radius: 999px; font-size: 12px; line-height: 1.3;',
  '  background: rgba(16, 24, 40, 0.9); color: #fff; box-shadow: 0 8px 24px -12px rgba(0,0,0,.55);',
  '  pointer-events: none; max-width: 88vw; text-align: center; white-space: nowrap;',
  '}',
  '.onlinebar.show { display: inline-flex; }',
  '.onlinebar .obdot { width: 7px; height: 7px; border-radius: 50%; flex: none; background: #3ecf9a; }',
  '.onlinebar.offline .obdot { background: #f6ad55; }',
  'body.dark .onlinebar { background: rgba(233, 237, 247, 0.94); color: #141c2e; }',
  '/* 触屏设备：去掉点击高亮，扩大「返回首页」等图标的可点区域，避免 iOS 输入框缩放 */',
  'button, .btn, .opt, .chip, .qa, .examitem, .flip, [data-act] { -webkit-tap-highlight-color: rgba(75, 84, 230, 0.12); }',
  'button, .btn, [data-act] { touch-action: manipulation; }',
  '@media (pointer: coarse) {',
  '  .iconbtn { min-width: 44px; min-height: 44px; }',
  '  .btn.sm { min-height: 40px; }',
  '  .chip { min-height: 40px; }',
  '}',
  '@media (max-width: 640px) {',
  '  .topline .btn.ghost.sm { min-height: 40px; padding-left: 12px; padding-right: 12px; }',
  '  .onlinebar { bottom: 10px; }',
  '}',
  '@media (prefers-reduced-motion: reduce) {',
  '  *, *::before, *::after { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; scroll-behavior: auto !important; }',
  '}',
  '</style>',
  '</head>',
].join("\n");
replaceOnce("</style>\n</head>", headAdd, "style-close");

/* 标题加上在线版标记（只影响浏览器标签） */
replaceOnce("<title>细胞生物学导论 · 互动复习</title>", "<title>细胞生物学导论 · 互动复习（在线版）</title>", "title");

/* ---------- 2. body 末尾的状态条 ---------- */
replaceOnce(
  '<div id="toast" class="toast" aria-live="polite"></div>',
  '<div id="toast" class="toast" aria-live="polite"></div>\n<div id="onlinebar" class="onlinebar" role="status" aria-live="polite"><span class="obdot"></span><span id="onlinebar-text"></span></div>',
  "toast-anchor"
);

/* ---------- 3. 首页底部文案：本机 → 本机，并说明在线版 ---------- */
replaceOnce(
  "<br>问答题可在「问答题专项」展开参考答案；第四章没有原题库问答，附有按考点整理的答题提纲。学习记录保存在本机浏览器中，刷新后不会丢失。",
  "<br>问答题可在「问答题专项」展开参考答案；第四章没有原题库问答，附有按考点整理的答题提纲。学习记录保存在当前浏览器中，刷新或关闭页面后不会丢失；换手机 / 换浏览器可用「导出进度 → 导入进度」迁移，首次打开会自动导入这份备份。",
  "footnote"
);

/* ---------- 4. 应用脚本：注册 Service Worker（断网可用） ---------- */
const initTail = "  applyTheme();\n  renderHome();\n})();";
replaceOnce(
  initTail,
  [
    "  applyTheme();",
    "  renderHome();",
    "})();",
    "",
    "/* ---- 在线版：注册离线缓存（不改变题库和进度逻辑） ---- */",
    "(function () {",
    "  if (!(\"serviceWorker\" in navigator) || location.protocol !== \"https:\" && location.hostname !== \"localhost\" && location.hostname !== \"127.0.0.1\") return;",
    "  window.addEventListener(\"load\", function () {",
    "    navigator.serviceWorker.register(\"sw.js\").catch(function () {});",
    "  });",
    "})();",
    "",
    "/* ---- 在线版：断网时在底部显示提示（2.4 秒后自动隐藏） ---- */",
    "(function () {",
    "  var bar = document.getElementById(\"onlinebar\");",
    "  var text = document.getElementById(\"onlinebar-text\");",
    "  if (!bar || !text) return;",
    "  var timer = null;",
    "  function showOffline() {",
    "    if (navigator.onLine) return;",
    "    text.textContent = \"当前离线 · 仍可继续刷题，记录保存在本机\";",
    "    bar.classList.add(\"show\", \"offline\");",
    "    if (timer) clearTimeout(timer);",
    "    timer = setTimeout(function () { bar.classList.remove(\"show\"); }, 2400);",
    "  }",
    "  window.addEventListener(\"offline\", showOffline);",
    "  showOffline();",
    "})();",
  ].join("\n"),
  "init-tail"
);

/* ---------- 5. 首次打开自动写入便携版导出的进度备份 ---------- */
const seedPath = join(HERE, "backup", "便携版进度导出-2026-12-23.json");
const seedRaw = JSON.parse(readFileSync(seedPath, "utf8"));
if (seedRaw.app !== "cbio-review" || !seedRaw.record || typeof seedRaw.record !== "object") {
  throw new Error("[build] backup progress file is not a cbio-review export");
}
const seed = {
  record: seedRaw.record,
  flash: seedRaw.flash && typeof seedRaw.flash === "object" ? seedRaw.flash : {},
  stats: seedRaw.stats || { answers: 0, correct: 0, rounds: 0 },
  theme: seedRaw.theme === "dark" ? "dark" : "light",
};
const seedJson = JSON.stringify(seed).replace(/</g, "\\u003c");
const mainScriptAnchor = "<script>\nvar Core = (function () {";
once(mainScriptAnchor, "main-script");
const seedBlock = [
  '<script id="seed-progress" type="application/json">' + seedJson + "</script>",
  "<script>",
  "/* 在线版：仅当本机浏览器还没有任何学习记录时，写入便携版导出的进度备份 */",
  "(function () {",
  "  try {",
  '    var KEY = "cbio-review.v1";',
  "    if (!window.localStorage || window.localStorage.getItem(KEY) !== null) return;",
  '    var el = document.getElementById("seed-progress");',
  "    var data = JSON.parse(el.textContent);",
  '    if (data && typeof data === "object" && data.record && typeof data.record === "object") {',
  "      window.localStorage.setItem(KEY, JSON.stringify(data));",
  "    }",
  "  } catch (e) { /* 存储不可用时保持原页面行为 */ }",
  "})();",
  "</script>",
  "",
].join("\n");
html = html.replace(mainScriptAnchor, () => seedBlock + mainScriptAnchor);

/* 题目数据校验：必须和原文件一致 */
const m = html.match(/<script id="quiz-data" type="application\/json">([\s\S]*?)<\/script>/);
if (!m) throw new Error("[build] quiz-data missing");
const orig = readFileSync(SRC, "utf8").replace(/\r\n/g, "\n").match(/<script id="quiz-data" type="application\/json">([\s\S]*?)<\/script>/)[1];
if (m[1] !== orig) throw new Error("[build] quiz-data changed unexpectedly");

writeFileSync(OUT, html, "utf8");
console.log(`[build] ${SRC} (${origLen} chars) -> ${OUT} (${html.length} chars)`);
