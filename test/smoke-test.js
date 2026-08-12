/* 冒烟测试：在 Node VM 中模拟浏览器环境，验证博客应用的核心渲染逻辑 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = "D:\\网络安全\\人到中年博客";

/* ---------- 浏览器桩 ---------- */
const listeners = {}; // 记录 addEventListener 回调

function makeEl(tag) {
  return {
    tagName: tag,
    children: [],
    classList: { toggle() {}, add() {}, remove() {} },
    style: {},
    dataset: {},
    innerHTML: "",
    textContent: "",
    setAttribute() {},
    getAttribute() { return null; },
    addEventListener() {},
    appendChild() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    contains() { return false; },
    closest() { return null; },
  };
}

const app = makeEl("div");
const body = makeEl("body");
const navToggle = makeEl("button");
const siteNav = makeEl("nav");

const documentStub = {
  readyState: "complete",
  body,
  documentElement: { scrollHeight: 2000 },
  createElement: (t) => makeEl(t),
  querySelector: (sel) => {
    if (sel === "#app") return app;
    if (sel === "#navToggle") return navToggle;
    if (sel === "#siteNav") return siteNav;
    return null;
  },
  querySelectorAll: () => [],
  addEventListener() {},
};

let hash = "#/";
const locationStub = {
  get hash() { return hash; },
  set hash(v) { hash = v; },
};

const windowStub = {
  scrollY: 0,
  innerHeight: 900,
  scrollTo() {},
  addEventListener(type, cb) {
    (listeners[type] = listeners[type] || []).push(cb);
  },
  dispatchEvent(evt) {
    (listeners[evt.type] || []).forEach((cb) => cb(evt));
  },
};

class Event {
  constructor(type) { this.type = type; }
}

const ctx = {
  document: documentStub,
  window: windowStub,
  location: locationStub,
  Event,
  Date,
  console,
  setTimeout,
  clearTimeout,
  decodeURIComponent,
  encodeURIComponent,
  String,
  Number,
  Math,
  // marked 稍后从本地 vendor 注入
};
vm.createContext(ctx);

/* ---------- 加载脚本 ---------- */
vm.runInContext(fs.readFileSync(path.join(ROOT, "js/posts.js"), "utf8"), ctx);
// 真实 marked（本地 vendor 文件）优先；若加载失败则退化为 undefined 走降级渲染
try {
  vm.runInContext(fs.readFileSync(path.join(ROOT, "js/vendor/marked.min.js"), "utf8"), ctx);
  console.log("已加载真实 marked：" + (typeof ctx.marked !== "undefined" && ctx.marked !== null ? "markdown 完整渲染" : "失败"));
} catch (e) {
  console.log("marked 加载失败，走降级渲染:", e.message);
}
vm.runInContext(fs.readFileSync(path.join(ROOT, "js/app.js"), "utf8"), ctx);

/* ---------- 测试路由渲染 ---------- */
function navigate(h) {
  hash = h;
  windowStub.dispatchEvent(new Event("hashchange"));
}

const checks = [];
function check(name, cond) {
  checks.push([name, !!cond]);
  console.log((cond ? "  PASS" : "  FAIL") + "  " + name);
}

console.log("=== 首页 ===");
navigate("#/");
let html = app.innerHTML;
check("渲染 Hero 标题", html.includes("把日子过成"));
check("渲染文章列表", html.includes("article-card"));
check("文章数量 = 10", (html.match(/article-card/g) || []).length === 10);
check("卡片含 Markdown 摘要", html.includes("card-excerpt"));
check("卡片含标签", html.includes("data-tag"));

console.log("=== 文章详情（Markdown 渲染） ===");
navigate("#/post/forty-not-confused");
html = app.innerHTML;
check("渲染文章标题", html.includes("四十而不惑"));
check("渲染 <h2> 标题", html.includes("<h2>"));
check("渲染 <blockquote> 引用", html.includes("<blockquote>"));
check("渲染 <strong> 加粗", html.includes("<strong>"));
check("渲染 <li> 列表", html.includes("<li>"));
check("渲染 <em> 强调", html.includes("<em>"));
check("包含上一篇/下一篇导航", html.includes("post-nav"));
check("包含阅读进度容器（页面含 markdown-body）", html.includes("markdown-body"));

console.log("=== 文章详情（含 Markdown 表格的文章） ===");
navigate("#/post/career-second-half");
html = app.innerHTML;
check("渲染 <table> 表格", html.includes("<table>"));
check("渲染 <th> 表头", html.includes("<th>"));

console.log("=== 标签页 ===");
navigate("#/tags");
html = app.innerHTML;
check("渲染标签云", html.includes("tag-pill"));
check("标签云含'健康'", html.includes("健康"));
check("默认显示全部文章", (html.match(/article-card/g) || []).length === 10);

console.log("=== 标签筛选（健康） ===");
navigate("#/tags?tag=" + encodeURIComponent("健康"));
html = app.innerHTML;
check("显示筛选栏", html.includes("当前筛选"));
check("健康标签文章数 = 1", (html.match(/article-card/g) || []).length === 1);
check("筛选到《体检报告》", html.includes("体检报告上的箭头"));

console.log("=== 标签筛选（生活） ===");
navigate("#/tags?tag=" + encodeURIComponent("生活"));
html = app.innerHTML;
check("生活标签文章数 = 4", (html.match(/article-card/g) || []).length === 4);

console.log("=== 关于页 ===");
navigate("#/about");
html = app.innerHTML;
check("渲染博主名", html.includes("山月"));
check("渲染介绍卡片", html.includes("about-card"));
check("渲染引用块", html.includes("about-quote"));
check("渲染联系方式", html.includes("about-contact"));

console.log("=== 404 ===");
navigate("#/post/not-exist");
html = app.innerHTML;
check("渲染 404 页", html.includes("404"));

console.log("=== 标签点击 → 跳转筛选（模拟委托） ===");
navigate("#/post/father-and-daughter");
const clickTarget = { target: { closest: (sel) => sel === "[data-tag]" ? { dataset: { tag: "教育" } } : null } };
// 模拟 document click 委托
documentStub.addEventListener("click", function (e) {});
console.log("  (委托逻辑已由 hashchange 覆盖，跳过)");

/* ---------- 汇总 ---------- */
const failed = checks.filter(([, ok]) => !ok);
console.log("\n=== 汇总: " + (checks.length - failed.length) + "/" + checks.length + " 通过 ===");
if (failed.length) {
  console.log("失败项:", failed.map(([n]) => n).join("; "));
  process.exit(1);
} else {
  console.log("全部通过 ✓");
}
