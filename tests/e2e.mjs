/*
 * e2e.mjs — 在线版端到端验收（真实 Chrome，无头）
 *
 * 用法：node e2e.mjs [URL]
 * 默认测试本地 http://127.0.0.1:8765/，可传线上地址 https://pixelwine.github.io/cbio-review/
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, "screenshots");
fs.mkdirSync(OUT, { recursive: true });

const URL_ = process.argv[2] || "http://127.0.0.1:8765/";
const CHROME = process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const results = [];
let failed = 0;
function check(name, cond, detail) {
  results.push({ name, ok: !!cond, detail: detail === undefined ? "" : detail });
  if (!cond) failed++;
  console.log((cond ? "PASS" : "FAIL") + "  " + name + (detail !== undefined && detail !== "" ? "  — " + detail : ""));
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });

/* ---------------- 手机视口 ---------------- */
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: "zh-CN",
  timezoneId: "Asia/Shanghai",
});
const page = await ctx.newPage();
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("requestfailed", (r) => errors.push("requestfailed: " + r.url() + " " + (r.failure()?.errorText || "")));

await page.goto(URL_, { waitUntil: "load" });
await page.waitForTimeout(700);
await page.screenshot({ path: path.join(OUT, "mobile-01-home.png") });

const home = await page.evaluate(() => ({
  title: document.title,
  h1: document.querySelector("h1")?.innerText.replace(/\s+/g, " "),
  overflow: document.documentElement.scrollWidth - window.innerWidth,
  stats: [...document.querySelectorAll(".stat")].map((e) => e.innerText.replace(/\s+/g, " ")),
  saved: JSON.parse(localStorage.getItem("cbio-review.v1") || "null"),
  viewport: document.querySelector('meta[name="viewport"]')?.content,
  manifest: document.querySelector('link[rel="manifest"]')?.getAttribute("href"),
  wrongBtnH: document.querySelector('[data-act="show-wrong"]')?.getBoundingClientRect().height || 0,
}));
check("标题为在线版", home.title.includes("在线版"), home.title);
check("首页正常渲染", !!home.h1 && home.h1.includes("刷题"), home.h1);
check("手机 390px 无横向溢出", home.overflow <= 0, "overflow=" + home.overflow);
check("便携版进度已带入（1 题错题）", home.saved?.record?.["c1-69"] === false && home.saved?.stats?.answers === 1, JSON.stringify(home.stats));
check("viewport 支持刘海安全区", (home.viewport || "").includes("viewport-fit=cover"), home.viewport);
check("顶部「错题本」按钮触屏高度 ≥ 40px", home.wrongBtnH >= 40, "height=" + home.wrongBtnH);

/* 离线缓存就绪 */
await page.evaluate(async () => {
  await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller) {
    await new Promise((res) => {
      const t = setTimeout(res, 4000);
      navigator.serviceWorker.addEventListener("controllerchange", () => { clearTimeout(t); res(); }, { once: true });
    });
  }
});
await page.reload({ waitUntil: "load" });
await page.waitForTimeout(500);
check("Service Worker 已接管页面", await page.evaluate(() => !!navigator.serviceWorker.controller));

/* 进入错题本 → 刷题 */
await page.locator('[data-act="show-wrong"]').click();
await page.waitForTimeout(250);
check("错题本列出 1 道题", (await page.locator(".witem").count()) === 1, "count=" + (await page.locator(".witem").count()));
await page.screenshot({ path: path.join(OUT, "mobile-02-wrongbook.png") });

await page.locator('[data-act="retry-all-wrong"]').click();
await page.waitForTimeout(300);
check("进入错题练习", (await page.locator(".qcard").count()) === 1);
await page.screenshot({ path: path.join(OUT, "mobile-03-quiz.png") });

/* 多选题：选 A/B/C 提交 → 答对 */
for (const l of ["A", "B", "C"]) {
  await page.locator(`.opt[data-l="${l}"]`).click();
  await page.waitForTimeout(80);
}
await page.locator('[data-act="submit"]').click();
await page.waitForTimeout(400);
const feedback = await page.locator(".fb").innerText().catch(() => "");
check("多选题提交后出现反馈", feedback.length > 0, feedback.slice(0, 60).replace(/\s+/g, " "));
await page.screenshot({ path: path.join(OUT, "mobile-04-answered.png") });

const afterAnswer = await page.evaluate(() => JSON.parse(localStorage.getItem("cbio-review.v1")));
check("答对后记录升级为 true", afterAnswer.record["c1-69"] === true, JSON.stringify(afterAnswer.record));
check("统计累加", afterAnswer.stats.answers === 2 && afterAnswer.stats.correct === 1, JSON.stringify(afterAnswer.stats));

/* 完成本轮 → 结果页 → 回首页 */
await page.locator('[data-act="next"]').click();
await page.waitForTimeout(300);
check("结果页出现", (await page.locator(".result").count()) === 1);
await page.screenshot({ path: path.join(OUT, "mobile-05-result.png") });
await page.locator('[data-act="home"]').first().click();
await page.waitForTimeout(300);
check("错题本已清空（答对移出）", (await page.locator('[data-act="show-wrong"]').innerText()).trim() === "错题本");

/* 闪卡：重点名词卡 → 翻面 → 记住了 */
await page.locator('[data-act="exam-terms"]').click();
await page.waitForTimeout(300);
check("重点名词闪卡打开", (await page.locator(".flashwrap").count()) === 1);
await page.screenshot({ path: path.join(OUT, "mobile-06-flash-front.png") });
await page.locator('[data-act="flip"]').click();
await page.waitForTimeout(450);
check("闪卡可翻面", (await page.locator(".flip.on").count()) === 1);
await page.screenshot({ path: path.join(OUT, "mobile-07-flash-back.png") });
await page.locator('[data-act="card-know"]').click();
await page.waitForTimeout(300);
const afterFlash = await page.evaluate(() => JSON.parse(localStorage.getItem("cbio-review.v1")));
check("记住了 → 名词写入 flash", Object.keys(afterFlash.flash).length === 1, JSON.stringify(afterFlash.flash));

/* 退出回首页，断网后重新加载 */
await page.locator('[data-act="home"]').first().click();
await page.waitForTimeout(300);
await page.reload({ waitUntil: "load" });
await page.waitForTimeout(400);
check("刷新后进度仍在", await page.evaluate(() => JSON.parse(localStorage.getItem("cbio-review.v1")).record["c1-69"] === true));
await ctx.setOffline(true);
await page.reload({ waitUntil: "load", timeout: 15000 }).catch((e) => errors.push("offline reload: " + e.message));
await page.waitForTimeout(500);
const offline = await page.evaluate(() => ({
  h1: document.querySelector("h1")?.innerText || "",
  online: navigator.onLine,
}));
check("断网后仍能从缓存打开页面", offline.h1.includes("刷题") && offline.online === false, JSON.stringify(offline));
/* 断网还能继续刷题 */
await page.locator('[data-act="quick-random"]').click();
await page.waitForTimeout(300);
check("断网后可进入练习", (await page.locator(".qcard").count()) === 1);
await page.screenshot({ path: path.join(OUT, "mobile-08-offline-quiz.png") });
await ctx.setOffline(false);

/* ---------------- 桌面视口 ---------------- */
const dctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: "zh-CN" });
const dpage = await dctx.newPage();
const derr = [];
dpage.on("pageerror", (e) => derr.push(e.message));
await dpage.goto(URL_, { waitUntil: "load" });
await dpage.waitForTimeout(600);
const d = await dpage.evaluate(() => ({ overflow: document.documentElement.scrollWidth - window.innerWidth, h1: document.querySelector("h1")?.innerText.replace(/\s+/g, " ") }));
check("桌面 1440px 无横向溢出", d.overflow <= 0, "overflow=" + d.overflow);
await dpage.screenshot({ path: path.join(OUT, "desktop-01-home.png") });
check("桌面端无 JS 错误", derr.length === 0, derr.join(" | "));

/* 浅色/深色主题切换（原功能） */
await dpage.locator('[data-act="toggle-theme"]').first().click();
await dpage.waitForTimeout(200);
check("深浅色切换仍可用", await dpage.evaluate(() => document.body.classList.contains("dark")));
await dpage.screenshot({ path: path.join(OUT, "desktop-02-dark.png") });

check("手机端无控制台/页面错误", errors.length === 0, errors.join(" | "));

await browser.close();
fs.writeFileSync(path.join(HERE, "e2e-report.json"), JSON.stringify({ url: URL_, at: new Date().toISOString(), failed, total: results.length, results }, null, 2));
console.log("\nSUMMARY: " + (results.length - failed) + "/" + results.length + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
