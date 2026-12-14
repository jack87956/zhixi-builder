"use strict";
/**
 * 知习 · 通用题库生成器 — 主应用（生成台 + 可视化校对台 + 多课程库 + 完整刷题室 + 导出）
 */
const main = document.querySelector("main");
const STORE_KEY = "zhixi.builder.v1";
const AI_CFG_KEY = "zhixi.builder.ai.v1";
const ALL_TYPES = ["单选题", "多选题", "判断题", "填空题"];
const modeTitles = { order: "顺序练习", random: "随机练习", wrong: "错题重练", saved: "收藏练习", exam: "模拟测试" };
const statusLabels = { correct: "正确", incorrect: "错误", unanswered: "未答", pending: "待核对", done: "已作答", draft: "未提交" };

const icons = {
  book: '<path d="M3 5q4-2 9 1 5-3 9-1v14q-4-2-9 1-5-3-9-1zM12 6v14"/>',
  layers: '<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1"/>',
  shuffle: '<path d="M3 6h3c4 0 8 12 12 12h3m-3-3 3 3-3 3M3 18h3c1.5 0 3-2 4-4m4-5c2-3 3-3 7-3m-3-3 3 3-3 3"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
  error: '<path d="M5 4h14v16H5zM8 4v16m3-11 5 5m0-5-5 5"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  chart: '<path d="M4 19h16M6 15v-4m5 4V6m5 9V9"/>',
  pen: '<path d="m4 16 12-12 4 4L8 20l-5 1zM14 6l4 4"/>',
  upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 20h16"/>',
  spark: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  download: '<path d="M12 4v12m-5-5 5 5 5-5M4 20h16"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
};
const ico = n => '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24">' + icons[n] + "</svg>";
const esc = v => String(v ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const fmt = v => esc(v).replace(/~([^~]+)~/g, '<span class="ov">$1</span>');
const pad = n => String(n).padStart(2, "0");

// ==================== 内置示例题库（一键体验用） ====================
function buildDemoCourse() {
  return {
    id: "demo-course",
    title: "示例 · 计算机与管理通识复习",
    subtitle: "演示题库 · 支持单选/多选/判断/填空全题型",
    createdAt: Date.now(),
    sets: [
      { id: 1, tag: "01", name: "第一篇 · 计算机基础", sub: "硬件架构、总线与存储层次" },
      { id: 2, tag: "02", name: "第二篇 · 管理学基础", sub: "管理职能、决策与激励理论" },
    ],
    exam: { single: 4, singlePts: 2, multi: 2, multiPts: 2, tf: 3, tfPts: 1, fill: 2, fillPts: 1, minutes: 30 },
    questions: [
      { id: "1-1", set: 1, section: "第一篇 · 计算机基础", no: "1", page: 1, type: "单选题", points: 2, stem: "8086 CPU 当前被执行的指令存放在（ ）。", options: { A: "DS:BX", B: "SS:SP", C: "CS:PC", D: "CS:IP" }, key: "D", explanation: "代码段段基址由 CS 提供，段内偏移由指令指针 IP 提供。", errata: "", status: "核验正确", review: "" },
      { id: "1-2", set: 1, section: "第一篇 · 计算机基础", no: "2", page: 1, type: "单选题", points: 2, stem: "在微机中，CPU 访问各类存储器的频率由高到低的次序为（ ）。", options: { A: "高速缓存、内存、磁盘、磁带", B: "内存、磁盘、磁带、高速缓存", C: "磁盘、内存、磁带、高速缓存", D: "磁盘、高速缓存、内存、磁带" }, key: "A", explanation: "存储金字塔按访问速度与频率由高到低：寄存器 > Cache > 主存 > 外存。", errata: "", status: "核验正确", review: "" },
      { id: "1-3", set: 1, section: "第一篇 · 计算机基础", no: "3", page: 1, type: "多选题", points: 2, stem: "下列各类存储器中，掉电后存储内容不丢失的是（ ）。", options: { A: "掩膜 ROM", B: "EPROM", C: "DRAM", D: "SRAM" }, key: "AB", explanation: "ROM 类为非易失存储器，掉电不丢失；RAM 类（DRAM/SRAM）断电丢失。", errata: "", status: "核验正确", review: "" },
      { id: "1-4", set: 1, section: "第一篇 · 计算机基础", no: "4", page: 1, type: "判断题", points: 1, stem: "SRAM 不需要动态刷新，常用于构成高速缓冲存储器（Cache）。", options: { A: "正确（√）", B: "错误（×）" }, key: "正确（√）", explanation: "SRAM 靠触发器存储，速度快且无需刷新；DRAM 需定期刷新。", errata: "", status: "核验正确", review: "" },
      { id: "1-5", set: 1, section: "第一篇 · 计算机基础", no: "5", page: 1, type: "填空题", points: 1, stem: "8086 CPU 有（ ）条地址线，直接寻址空间最大为（ ）字节。", key: "20；1M", accepted: [["20", "20条"], ["1M", "1MB", "1024KB"]], explanation: "20 条地址线可直接寻址 2^20 = 1MB 内存空间。", errata: "", status: "核验正确", review: "" },
      { id: "1-6", set: 1, section: "第一篇 · 计算机基础", no: "6", page: 1, type: "多选题", points: 2, stem: "接口电路数据通路的两个最基本功能是（ ）和（ ）。", options: { A: "输出锁存", B: "输入锁存", C: "输出缓冲", D: "输入缓冲" }, key: "AD", explanation: "口诀：输出锁存，输入缓冲。", errata: "", status: "核验正确", review: "" },
      { id: "2-1", set: 2, section: "第二篇 · 管理学基础", no: "1", page: 2, type: "单选题", points: 2, stem: "西蒙认为决策者基于认知、时间与信息限制，只能做出（ ）和（ ）的决策。", options: { A: "完全理性；满意", B: "有限理性；满意", C: "完全理性；最优", D: "有限理性；最优" }, key: "B", explanation: "西蒙提出有限理性假设，以“满意原则”替代“最优原则”。", errata: "", status: "核验正确", review: "" },
      { id: "2-2", set: 2, section: "第二篇 · 管理学基础", no: "2", page: 2, type: "单选题", points: 2, stem: "内外部环境综合分析常用的 SWOT 分析不包括下列（ ）项。", options: { A: "优势", B: "劣势", C: "机会", D: "趋势", E: "威胁" }, key: "D", explanation: "SWOT 代表优势、劣势、机会、威胁，不含“趋势”。", errata: "", status: "核验正确", review: "" },
      { id: "2-3", set: 2, section: "第二篇 · 管理学基础", no: "3", page: 2, type: "判断题", points: 1, stem: "滚动计划法遵循“近概略、远具体”的原则编制和修订计划。", options: { A: "正确（√）", B: "错误（×）" }, key: "错误（×）", explanation: "原卷更正：应为“近具体、远概略（近细远粗）”。", errata: "", status: "核验正确", review: "" },
      { id: "2-4", set: 2, section: "第二篇 · 管理学基础", no: "4", page: 2, type: "判断题", points: 1, stem: "根据布莱克和莫顿的管理方格理论，坐标（9，9）对应团队型管理。", options: { A: "正确（√）", B: "错误（×）" }, key: "正确（√）", explanation: "（9,9）同时高度关心生产和关心人，是最理想的团队型管理。", errata: "", status: "核验正确", review: "" },
      { id: "2-5", set: 2, section: "第二篇 · 管理学基础", no: "5", page: 2, type: "填空题", points: 1, stem: "马工程教材概括的管理五大职能依次为决策、组织、（ ）、（ ）和创新。", key: "领导；控制", accepted: [["领导"], ["控制"]], explanation: "管理循环从决策开始，经组织、领导到控制结束，创新贯穿全过程。", errata: "", status: "核验正确", review: "" },
    ],
  };
}

// ==================== 全局状态与存储 ====================
function emptyProgress() {
  return { records: {}, stars: {}, practice: null, exam: null, reports: [] };
}
function loadStore() {
  try {
    const v = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (v && Array.isArray(v.courses)) return { activeId: v.activeId || "", courses: v.courses, progress: v.progress || {} };
  } catch { /* ignore */ }
  return { activeId: "", courses: [], progress: {} };
}
function saveStore() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); }
  catch { notify("浏览器本地存储空间不足，建议导出 JSON / 独立网页备份。"); }
}
function loadAiCfg() {
  try {
    const v = JSON.parse(localStorage.getItem(AI_CFG_KEY) || "null");
    if (v) return v;
  } catch { /* ignore */ }
  return { preset: "deepseek", provider: "openai", baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat", apiKey: "" };
}
function saveAiCfg(cfg) {
  try { localStorage.setItem(AI_CFG_KEY, JSON.stringify(cfg)); } catch { /* ignore */ }
}

let store = loadStore();
let aiCfg = loadAiCfg();
let route = "", params = new URLSearchParams(), filterSet = "", filterType = "", noteTimer;

// 生成台临时状态
let studio = {
  inputMode: "file", // "file" | "paste"
  files: [],
  pasteText: "",
  engine: "rules", // "rules" | "ai"
  allowTypes: { "单选题": true, "多选题": true, "判断题": true, "填空题": true },
  splitByChapter: true,
  dedupe: true,
  aiFixContext: true,
  aiFillExp: true,
  aiVerify: true,
  parsing: false,
  statusText: "",
  warnings: [],
  abortCtrl: null,
};

// 预览校对台草稿
let draft = null;
let previewFilterType = "", previewFilterSet = "", previewOnlyReview = false;
let editingIdx = -1;

function activeCourse() {
  if (!store.courses.length) return null;
  return store.courses.find(c => c.id === store.activeId) || store.courses[0];
}
function activeProg() {
  const c = activeCourse();
  if (!c) return emptyProgress();
  if (!store.progress[c.id]) store.progress[c.id] = emptyProgress();
  return store.progress[c.id];
}
function courseTypes(c) {
  if (!c) return [];
  return ALL_TYPES.filter(t => c.questions.some(q => q.type === t));
}
function suggestExamConfig(questions) {
  const cnt = t => questions.filter(q => q.type === t).length;
  const sN = cnt("单选题"), mN = cnt("多选题"), tfN = cnt("判断题"), fN = cnt("填空题");
  return {
    single: Math.min(sN, sN >= 40 ? 30 : Math.min(sN, 20)),
    singlePts: 2,
    multi: Math.min(mN, 10),
    multiPts: 2,
    tf: Math.min(tfN, tfN >= 20 ? 20 : tfN),
    tfPts: 1,
    fill: Math.min(fN, 10),
    fillPts: 1,
    minutes: 45,
  };
}

function notify(msg) {
  const n = document.querySelector("#notice");
  n.textContent = msg;
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => { n.textContent = ""; }, 4200);
}
function ask(title, msg, label, action) {
  const d = document.querySelector("#confirm");
  document.querySelector("#dialog-title").textContent = title;
  document.querySelector("#dialog-msg").textContent = msg;
  document.querySelector("#confirm-ok").textContent = label;
  d.returnValue = "";
  d.onclose = () => { if (d.returnValue === "yes") action(); };
  d.showModal();
}
function go(path) {
  if (location.hash === "#" + path) render();
  else location.hash = path;
}
function routeChange() {
  const defaultRoute = store.courses.length ? "studio" : "studio";
  const [next, search = ""] = (location.hash.slice(1) || defaultRoute).split("?");
  route = next;
  params = new URLSearchParams(search);
  filterSet = params.get("set") || "";
  filterType = params.get("type") || "";
  render();
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
}

// ==================== 判分与格式化工具 ====================
function btn(action, label, cl = "", extra = "") {
  return '<button type="button" data-act="' + action + '" class="' + cl + '" ' + extra + ">" + label + "</button>";
}
function opt(value, label, current) {
  return '<option value="' + esc(value) + '"' + (String(value) === String(current) ? " selected" : "") + ">" + esc(label) + "</option>";
}
function shell(title, body, backHref = "#home", backLabel = "‹ 返回刷题室") {
  return '<section class="screen"><a class="trail" href="' + backHref + '">' + backLabel + '</a><div class="panel"><h1>' + title + "</h1>" + body + "</div></section>";
}
function normalized(v) {
  return String(v ?? "").normalize("NFKC").trim()
    .replace(/[～~—–\-]+/g, "~")
    .replace(/[，、]/g, ",")
    .replace(/\s*([:,~])\s*/g, "$1")
    .replace(/\s+/g, " ")
    .toLowerCase();
}
function compact(v) { return normalized(v).replace(/\s+/g, ""); }
function matchBlank(q, i, rawVal) {
  const u = normalized(rawVal), uc = compact(rawVal);
  if (!u) return false;
  const alts = q.accepted?.[i] || [];
  if (alts.some(v => normalized(v) === u || compact(v) === uc)) return true;
  const kwGroups = q.keywords?.[i];
  if (Array.isArray(kwGroups) && kwGroups.length) {
    return kwGroups.every(grp => grp.some(kw => u.includes(normalized(kw)) || uc.includes(compact(kw))));
  }
  return false;
}
function grade(q, ans = []) {
  if (q.review) return null;
  if (!ans?.length) return false;
  if (q.type === "填空题") return (q.accepted || []).every((_, i) => matchBlank(q, i, ans[i]));
  if (q.type === "判断题") return q.options?.[ans[0]] === q.key;
  return [...ans].sort().join("") === q.key;
}
function full(q, ans) {
  return q.type === "填空题" ? (q.accepted || []).every((_, i) => ans?.[i]?.trim()) : Boolean(ans?.length);
}
function correctLabels(q) {
  return q.type === "判断题" ? Object.keys(q.options || {}).filter(k => q.options[k] === q.key) : String(q.key || "").split("");
}
function readable(q, ans) {
  if (!ans?.some(v => String(v).trim())) return "未作答";
  return q.type === "填空题" ? ans.map(v => v || "（空）").join(" / ") : ans.map(k => k + "．" + (q.options?.[k] || "")).join("　");
}
function correctText(q) {
  return q.type === "填空题" ? (q.key || "（未设置答案）") : (correctLabels(q).length ? readable(q, correctLabels(q)) : "（未设置答案）");
}
function resultStatus(q, ans) {
  if (!full(q, ans)) return "unanswered";
  if (q.review) return "pending";
  return grade(q, ans) ? "correct" : "incorrect";
}
function record(q, ans) {
  if (!full(q, ans)) return;
  const p = activeProg();
  const ok = grade(q, ans), old = p.records[q.id] || { tries: 0, hits: 0, misses: 0 };
  old.tries++;
  if (ok === true) old.hits++;
  if (ok === false) old.misses++;
  old.last = ans || [];
  if (ok === false) old.wrong = true;
  p.records[q.id] = old;
}
function shuffled(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function renderCode(q) { return q.code ? '<pre class="q-code"><code>' + esc(q.code) + "</code></pre>" : ""; }
function renderExp(q) {
  const parts = [];
  if (q.errata) parts.push('<p style="color:#952b30"><strong>勘误说明：</strong>' + fmt(q.errata) + "</p>");
  if (q.explanation) parts.push("<p><strong>考点解析：</strong>" + fmt(q.explanation) + "</p>");
  if (q.review) parts.push('<p style="color:#875515"><strong>校对提示：</strong>' + esc(q.review) + "</p>");
  return parts.length ? '<div class="exp-block">' + parts.join("") + "</div>" : "";
}
function renderOptionsBlock(q, userAns, showUserPicked = false) {
  if (q.type === "填空题") {
    return '<div class="q-blanks">' + (q.accepted || [[""]]).map((alts, i) => {
      const u = userAns?.[i];
      const ok = showUserPicked && u?.trim() ? matchBlank(q, i, u) : null;
      const cls = ok === true ? "text-good" : ok === false ? "text-bad" : "";
      return '<div><span>第 ' + (i + 1) + " 空：</span>" + (showUserPicked ? '<span class="' + cls + '">你的作答：<b>' + esc(u || "（未作答）") + "</b></span>　" : "") + '<span class="correct-text">参考答案：<b>' + fmt(alts[0] || "（未填）") + "</b></span></div>";
    }).join("") + "</div>";
  }
  const correct = correctLabels(q);
  return '<div class="q-options">' + Object.entries(q.options || {}).map(([k, v]) => {
    const isCorrect = correct.includes(k), isPicked = showUserPicked && userAns?.includes(k);
    let cls = "q-opt", mark = "";
    if (isCorrect && isPicked) { cls += " good"; mark = '<span class="optmark">✓ 正确 · 你的选择</span>'; }
    else if (isCorrect) { cls += " good"; mark = '<span class="optmark">✓ 参考答案</span>'; }
    else if (isPicked) { cls += " bad"; mark = '<span class="optmark">× 你的选择</span>'; }
    return '<div class="' + cls + '"><span class="letter">' + k + '</span><span style="flex:1">' + fmt(v) + "</span>" + mark + "</div>";
  }).join("") + "</div>";
}

// ==================== 视图 1：生成台 (#studio) ====================
function studioView() {
  const isAi = studio.engine === "ai";
  const presetsHtml = Object.entries(ZhixiParser.AI_PRESETS).map(([k, v]) => opt(k, v.label, aiCfg.preset)).join("");
  const fileChips = studio.files.map((f, i) =>
    '<div class="file-chip"><span class="fname">' + esc(f.name) + '</span><span class="fmeta">' + (f.size / 1024).toFixed(1) + ' KB</span>' +
    btn("rm-file", "移除", "btn-sm", 'data-idx="' + i + '"') + "</div>"
  ).join("");

  const uploadPane = studio.inputMode === "file"
    ? `<div id="dropzone" class="dropzone" tabindex="0" role="button" aria-label="点击或拖拽上传文件">
        <div class="tileicon" style="margin:0 auto 6px">${ico("upload")}</div>
        <h3>点击选择文件，或将复习资料拖拽到这里</h3>
        <p>支持 <b>.pdf</b>、<b>.docx</b>、<b>.txt</b>、<b>.md</b>、<b>.json</b>（支持一次拖入多份试卷）<br>旧版 <code>.doc</code> 建议先在 Word/WPS 另存为 <code>.docx</code> 或 <code>.pdf</code></p>
        <input id="file-input" type="file" multiple accept=".pdf,.docx,.doc,.txt,.md,.json" hidden>
      </div>
      ${fileChips ? '<div class="file-list">' + fileChips + "</div>" : ""}`
    : `<textarea id="paste-input" class="paste-area" placeholder="直接粘贴题目文本（支持单独答案行，也支持答案已填在括号/横线上），例如：&#10;一、选择题&#10;1. 8086 当前被执行的指令存放在（ D ）。&#10;A. DS:BX  B. SS:SP  C. CS:PC  D. CS:IP&#10;&#10;二、填空题&#10;1. 8086 有（20）条地址线，可直接寻址 ___1MB___ 内存空间。&#10;&#10;三、判断题&#10;1. SRAM 不需要动态刷新。（√）">${esc(studio.pasteText)}</textarea>`;

  const aiConfigHtml = isAi ? `
    <div class="ai-panel">
      <label>模型服务商预设（API Key 仅保存在本机浏览器，不上传第三方）
        <select id="ai-preset">${presetsHtml}</select>
      </label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <label>API Base URL<input id="ai-base" type="url" value="${esc(aiCfg.baseUrl)}" placeholder="https://api.deepseek.com/v1"></label>
        <label>模型名称<input id="ai-model" type="text" value="${esc(aiCfg.model)}" placeholder="deepseek-chat"></label>
      </div>
      <label>API Key<input id="ai-key" type="password" value="${esc(aiCfg.apiKey)}" placeholder="填入你的 API Key（sk-... 或 AIza...）" autocomplete="off"></label>
      <div class="check-row" style="margin:2px 0 0">
        <label><input type="checkbox" data-opt="aiFixContext" ${studio.aiFixContext ? "checked" : ""}> 自动补全「承上」题干前提</label>
        <label><input type="checkbox" data-opt="aiFillExp" ${studio.aiFillExp ? "checked" : ""}> 无解析题自动补写考点解析</label>
        <label><input type="checkbox" data-opt="aiVerify" ${studio.aiVerify ? "checked" : ""}> 核验原卷答案并标勘误</label>
      </div>
    </div>` : "";

  const canParse = !studio.parsing && (studio.inputMode === "file" ? studio.files.length > 0 : studio.pasteText.trim().length > 10);

  return `<section class="hero">
    <div class="eyebrow">${ico("spark")}零后端 · 纯本地双引擎</div>
    <h1>导入 PDF / Word，一键生成专属刷题网站</h1>
    <p class="meta">支持免费本地规则解析与可选 AI 深度解析，先可视化校对，再站内即刻开刷或导出单文件 HTML 分享给同学。</p>
    <div class="buttons">
      ${btn("load-demo", ico("book") + "一键加载示例题库体验", "primary")}
      ${draft ? '<a class="btn" href="#preview">' + ico("pen") + "回到当前校对草稿（" + draft.questions.length + " 题）</a>" : ""}
      ${store.courses.length ? '<a class="btn" href="#library">' + ico("layers") + "我的题库（" + store.courses.length + " 门）</a>" : ""}
    </div>
  </section>

  <div class="studio-grid">
    <div class="card-box">
      <h2 style="margin-bottom:12px">1. 导入复习资料</h2>
      <div class="input-tabs" role="tablist">
        <button type="button" data-act="input-mode" data-v="file" class="${studio.inputMode === "file" ? "on" : ""}">上传 PDF / Word / JSON</button>
        <button type="button" data-act="input-mode" data-v="paste" class="${studio.inputMode === "paste" ? "on" : ""}">直接粘贴题目文本</button>
      </div>
      ${uploadPane}
      ${studio.warnings.map(w => '<div class="warn-box">' + esc(w) + "</div>").join("")}
    </div>

    <div class="card-box">
      <h2 style="margin-bottom:6px">2. 选择解析引擎与过滤规则</h2>
      <p class="muted" style="margin:0 0 10px;font-size:13px">常规文字版 PDF/Word 推荐直接用免费规则秒出；扫描图或杂乱排版可切 AI 深度解析。</p>
      <div class="engine-cards">
        <button type="button" data-act="engine" data-v="rules" class="engine-card ${!isAi ? "on" : ""}">
          <strong>免费本地规则解析</strong>
          <small>免 Key、秒级出题，支持单选/多选/判断/填空、括号/下划线内嵌答案、文末答案表与丢失对错符号识别</small>
        </button>
        <button type="button" data-act="engine" data-v="ai" class="engine-card ${isAi ? "on" : ""}">
          <strong>AI 深度解析（BYOK）</strong>
          <small>填自己的 DeepSeek / 通义 / Gemini Key，支持扫描 PDF 识图、补解析与勘误</small>
        </button>
      </div>
      ${aiConfigHtml}
      <div style="margin-top:10px">
        <strong style="font-size:13px;color:#354b68">导入题型（自动跳过简答/论述大题）</strong>
        <div class="check-row">
          ${ALL_TYPES.map(t => `<label><input type="checkbox" data-type-allow="${t}" ${studio.allowTypes[t] ? "checked" : ""}> ${t}</label>`).join("")}
        </div>
        <div class="check-row">
          <label><input type="checkbox" data-opt="splitByChapter" ${studio.splitByChapter ? "checked" : ""}> 按章节/套卷标题自动分组</label>
          <label><input type="checkbox" data-opt="dedupe" ${studio.dedupe ? "checked" : ""}> 重复题自动去重</label>
        </div>
      </div>
      <div class="buttons" style="margin-top:16px">
        ${btn("run-parse", ico("spark") + (studio.parsing ? "正在解析中…" : "开始解析并进入预览校对"), "primary", canParse ? "" : "disabled")}
        ${studio.parsing ? btn("cancel-parse", "取消解析", "danger") : ""}
      </div>
      ${studio.statusText ? '<div class="parse-status"><span>' + esc(studio.statusText) + "</span></div>" : ""}
    </div>
  </div>`;
}

// ==================== 视图 2：可视化预览与校对台 (#preview) ====================
function previewView() {
  if (!draft) {
    return shell("预览与校对台", '<div class="empty"><h3>当前还没有待校对的题库草稿</h3><p>请先在生成台导入 PDF / Word 文档，或加载内置示例题库。</p><a class="btn primary" href="#studio">前往生成台</a></div>', "#studio", "‹ 返回生成台");
  }
  const qs = draft.questions;
  const cnt = t => qs.filter(q => q.type === t).length;
  const revN = qs.filter(q => q.review || !q.key).length;
  const e = draft.exam;
  const actualSingle = Math.min(e.single || 0, cnt("单选题"));
  const actualMulti = Math.min(e.multi || 0, cnt("多选题"));
  const actualTf = Math.min(e.tf || 0, cnt("判断题"));
  const actualFill = Math.min(e.fill || 0, cnt("填空题"));
  const examTotal = actualSingle + actualMulti + actualTf + actualFill;
  const examMax = actualSingle * (e.singlePts || 2) + actualMulti * (e.multiPts || 2) + actualTf * (e.tfPts || 1) + actualFill * (e.fillPts || 1);

  const filtered = qs.map((q, idx) => ({ q, idx })).filter(({ q }) =>
    (!previewFilterSet || q.set === +previewFilterSet) &&
    (!previewFilterType || q.type === previewFilterType) &&
    (!previewOnlyReview || q.review || !q.key)
  );

  const statsSummary = draft.parseStats
    ? `原始提取 ${draft.parseStats.rawTotal} 题，去重 ${draft.parseStats.removedDupes} 题，跳过主观/非目标题 ${draft.parseStats.skippedSubjective} 题，当前共 <b>${qs.length}</b> 题。`
    : `当前共 <b>${qs.length}</b> 题，分为 ${draft.sets.length} 个章节/分组。`;

  const cards = filtered.map(({ q, idx }) => {
    const warn = q.review || !q.key;
    return `<div class="q-card ${warn ? "needs-review" : ""}">
      <div class="q-head">
        <span class="q-meta"><span class="stamp">${q.type}</span> #${idx + 1} · ${esc(q.section || ("分组 " + q.set))} ${warn ? '<span class="status-badge badge-note">待补答案/核对</span>' : ""}</span>
        <div class="q-actions">
          ${btn("edit-draft-q", ico("pen") + "编辑", "btn-sm", 'data-idx="' + idx + '"')}
          ${btn("del-draft-q", ico("trash") + "删除", "btn-sm danger", 'data-idx="' + idx + '"')}
        </div>
      </div>
      <h3 class="q-stem">${fmt(q.stem)}</h3>
      ${renderCode(q)}
      ${renderOptionsBlock(q, [], false)}
      <div class="q-ans-box">
        <p><strong>参考答案：</strong><span class="correct-text">${fmt(correctText(q))}</span></p>
        ${renderExp(q)}
      </div>
    </div>`;
  }).join("");

  return `<section class="screen">
    <a class="trail" href="#studio">‹ 返回生成台继续导入</a>
    <div class="panel">
      <div class="subhead">
        <div>
          <h1>预览与校对台</h1>
          <p class="muted" style="margin:4px 0 0">${statsSummary}</p>
        </div>
        <div class="buttons">
          ${btn("add-draft-q", ico("plus") + "新增一题", "btn-sm")}
          ${btn("dedupe-draft", "一键去重", "btn-sm")}
        </div>
      </div>

      <div class="meta-form">
        <label>网站课程名称<input id="draft-title" type="text" value="${esc(draft.title)}" placeholder="如：管理学 / 微机原理及应用"></label>
        <label>副标题 / 题库说明<input id="draft-subtitle" type="text" value="${esc(draft.subtitle)}" placeholder="如：期末总复习题库"></label>
      </div>

      <div class="exam-rule-bar">
        <div class="subhead">
          <strong style="font-size:14px">自定义模拟测试规则</strong>
          <span class="muted" style="font-size:13px">当前组卷：<b style="color:#2457d8">${examTotal} 题 · 满分 ${examMax} 分</b></span>
        </div>
        <div class="exam-rule-grid">
          <label>单选（可用 ${cnt("单选题")}）<div class="pair"><input data-exam="single" type="number" min="0" max="${cnt("单选题")}" value="${e.single}" title="题数" placeholder="题数"><input data-exam="singlePts" type="number" min="0.5" step="0.5" value="${e.singlePts}" title="每题分值" placeholder="分"></div></label>
          <label>多选（可用 ${cnt("多选题")}）<div class="pair"><input data-exam="multi" type="number" min="0" max="${cnt("多选题")}" value="${e.multi}" title="题数" placeholder="题数"><input data-exam="multiPts" type="number" min="0.5" step="0.5" value="${e.multiPts}" title="每题分值" placeholder="分"></div></label>
          <label>判断（可用 ${cnt("判断题")}）<div class="pair"><input data-exam="tf" type="number" min="0" max="${cnt("判断题")}" value="${e.tf}" title="题数" placeholder="题数"><input data-exam="tfPts" type="number" min="0.5" step="0.5" value="${e.tfPts}" title="每题分值" placeholder="分"></div></label>
          <label>填空（可用 ${cnt("填空题")}）<div class="pair"><input data-exam="fill" type="number" min="0" max="${cnt("填空题")}" value="${e.fill}" title="题数" placeholder="题数"><input data-exam="fillPts" type="number" min="0.5" step="0.5" value="${e.fillPts}" title="每题分值" placeholder="分"></div></label>
          <label>默认时限（分钟）<input data-exam="minutes" type="number" min="5" max="180" value="${e.minutes || 45}"></label>
        </div>
      </div>

      <div class="export-bar">
        <div>
          <strong style="font-size:15px;color:#142c51">校对满意？立即生成刷题网站</strong>
          <div class="publish-tip">
            • <b>站内开刷</b>：保存到「我的题库」，立刻进入完整刷题室与模拟测试。<br>
            • <b>发给同学 / 10 秒变公网网站</b>：导出单文件 <code>index.html</code> 后，发群里双击离线就能刷，也可直接拖进 <a href="https://vercel.com/drop" target="_blank" rel="noopener">Vercel Drop</a> 或 <a href="https://app.netlify.com/drop" target="_blank" rel="noopener">Netlify Drop</a> 立刻获得公网网址！
          </div>
        </div>
        <div class="buttons">
          ${btn("save-and-study", ico("check") + "保存并进入刷题室", "primary")}
          ${btn("export-html-named", ico("download") + "导出独立刷题网页 (.html)")}
          ${btn("export-html-index", ico("download") + "导出部署用 index.html")}
          ${btn("export-json", "导出 JSON 备份")}
        </div>
      </div>

      <div class="filters" style="margin-top:20px">
        <label>筛选分组<select id="pv-set">${opt("", "全部分组 (" + draft.sets.length + ")", previewFilterSet)}${draft.sets.map(s => opt(s.id, s.name, previewFilterSet)).join("")}</select></label>
        <label>筛选题型<select id="pv-type">${opt("", "全部题型 (" + qs.length + ")", previewFilterType)}${ALL_TYPES.map(t => opt(t, t + " (" + cnt(t) + ")", previewFilterType)).join("")}</select></label>
        <div class="seg" style="margin-left:auto">
          ${btn("pv-review-toggle", revN ? "只看待核对 (" + revN + ")" : "全部已就绪 (0 待核对)", "", 'aria-pressed="' + previewOnlyReview + '"')}
        </div>
      </div>
      <p class="muted">当前显示：${filtered.length} / ${qs.length} 题</p>
      <div class="question-card-list">${cards || '<div class="empty"><p>当前筛选条件下没有题目。</p></div>'}</div>
    </div>
  </section>`;
}

// ==================== 视图 3：我的多课程题库 (#library) ====================
function libraryView() {
  if (!store.courses.length) {
    return shell("我的题库", `<div class="empty">
      <div class="tileicon" style="margin:0 auto 10px">${ico("layers")}</div>
      <h3>还没有保存任何课程题库</h3>
      <p>上传 PDF / Word 复习资料即可自动生成，或先一键体验内置示例题库。</p>
      <div class="buttons" style="justify-content:center;margin-top:14px">
        <a class="btn primary" href="#studio">${ico("upload")} 导入文档生成题库</a>
        ${btn("load-demo", ico("book") + "加载示例题库")}
      </div>
    </div>`, "#studio", "‹ 前往生成台");
  }
  const cur = activeCourse();
  const cards = store.courses.map(c => {
    const p = store.progress[c.id] || emptyProgress();
    const done = Object.keys(p.records).length;
    const wrong = Object.values(p.records).filter(v => v.wrong).length;
    const isCur = cur && cur.id === c.id;
    return `<div class="course-card ${isCur ? "active-course" : ""}">
      <div class="course-top">
        <div>
          <h3>${esc(c.title)} ${isCur ? '<span class="stamp" style="margin-left:6px">当前使用</span>' : ""}</h3>
          <small class="muted">${esc(c.subtitle || "")}</small>
        </div>
        <span class="paper-tag">${c.questions.length} 题</span>
      </div>
      <small class="muted">${c.sets.length} 个分组 · 已练 ${done} 题 · 待练错题 ${wrong} 题</small>
      <div class="course-actions">
        ${btn("use-course", ico("pen") + "进入刷题", "btn-sm primary", 'data-id="' + esc(c.id) + '"')}
        ${btn("edit-course", "编辑/校对", "btn-sm", 'data-id="' + esc(c.id) + '"')}
        ${btn("export-course-html", ico("download") + "导出网页", "btn-sm", 'data-id="' + esc(c.id) + '"')}
        ${btn("del-course", "删除", "btn-sm danger", 'data-id="' + esc(c.id) + '"')}
      </div>
    </div>`;
  }).join("");

  return shell("我的题库（共 " + store.courses.length + " 门）",
    `<div class="subhead" style="margin-bottom:8px">
      <p class="muted" style="margin:0">所有题库和刷题记录均保存在本机浏览器，支持随时切换、编辑或一键导出为独立网页发给同学。</p>
      <a class="btn primary btn-sm" href="#studio">${ico("plus")} 导入新题库</a>
    </div>
    <div class="course-grid">${cards}</div>`, "#studio", "‹ 返回生成台");
}

// ==================== 视图 4–10：完整「知习」刷题室 ====================
function requireCourseView() {
  return shell("刷题室", `<div class="empty">
    <div class="tileicon" style="margin:0 auto 10px">${ico("book")}</div>
    <h3>还没有激活的课程题库</h3>
    <p>先在「生成台」上传 PDF / Word 复习题，或点下方体验示例题库。</p>
    <div class="buttons" style="justify-content:center;margin-top:14px">
      <a class="btn primary" href="#studio">${ico("upload")} 前往生成台</a>
      ${btn("load-demo", "加载示例题库")}
    </div>
  </div>`, "#studio", "‹ 前往生成台");
}

function courseBanner(c) {
  return `<div class="course-banner">
    <span>当前课程：<b>${esc(c.title)}</b>（${c.questions.length} 题）</span>
    <div class="buttons">
      <a class="btn btn-sm" href="#library">切换课程</a>
      ${btn("edit-course", "校对/改规则", "btn-sm", 'data-id="' + esc(c.id) + '"')}
      ${btn("export-course-html", ico("download") + "导出独立网页", "btn-sm", 'data-id="' + esc(c.id) + '"')}
    </div>
  </div>`;
}

function examCfg(c) {
  const e = c.exam || {};
  const avail = t => c.questions.filter(q => q.type === t && !q.review).length;
  const s = Math.min(e.single || 0, avail("单选题"));
  const m = Math.min(e.multi || 0, avail("多选题"));
  const tf = Math.min(e.tf || 0, avail("判断题"));
  const f = Math.min(e.fill || 0, avail("填空题"));
  const pts = { "单选题": e.singlePts || 2, "多选题": e.multiPts || 2, "判断题": e.tfPts || 1, "填空题": e.fillPts || 1 };
  const total = s + m + tf + f;
  const max = s * pts["单选题"] + m * pts["多选题"] + tf * pts["判断题"] + f * pts["填空题"];
  return { s, m, tf, f, pts, total, max, minutes: e.minutes || 45 };
}

function homeView() {
  const c = activeCourse();
  if (!c) return requireCourseView();
  const p = activeProg();
  const t = Object.values(p.records).reduce((a, v) => ({ hits: a.hits + v.hits, misses: a.misses + v.misses }), { hits: 0, misses: 0 });
  const done = Object.keys(p.records).length;
  const wrong = Object.values(p.records).filter(v => v.wrong).length;
  const types = courseTypes(c);
  const ec = examCfg(c);
  const heroAction = '<a class="btn primary" href="' + (p.practice ? "#practice" : "#train") + '">' + ico("pen") + (p.practice ? "继续练习" : "开始练习") + " " + ico("arrow") + "</a>";

  return courseBanner(c) +
    `<section class="hero">
      <div class="eyebrow">${ico("book")}${esc(c.subtitle || "期末复习题库")}</div>
      <h1>${esc(c.title)}</h1>
      <p class="meta">${c.sets.length} 个章节分组　/　${c.questions.length} 道精题　/　${types.length} 种题型</p>
      <div class="buttons">
        ${heroAction}
        ${ec.total ? '<a class="btn" href="#exam">' + ico("clock") + (p.exam ? "继续测试" : "模拟测试") + "</a>" : ""}
        <a class="btn" href="#bank">${ico("layers")} 整卷浏览</a>
      </div>
    </section>
    <section class="stats" aria-label="学习统计">
      <div class="stat"><span class="statlabel">${ico("layers")}题库总量</span><strong>${c.questions.length}</strong><small>题</small></div>
      <div class="stat"><span class="statlabel">${ico("check")}已练题目</span><strong>${done}</strong><small>题</small></div>
      <div class="stat"><span class="statlabel">${ico("chart")}累计正确率</span><strong>${t.hits + t.misses ? Math.round(100 * t.hits / (t.hits + t.misses)) : "—"}</strong><small>${t.hits + t.misses ? "%" : ""}</small></div>
      <div class="stat"><span class="statlabel">${ico("error")}待练错题</span><strong>${wrong}</strong><small>题</small></div>
    </section>
    <div class="sectionhead"><h2>练习方式</h2></div>
    <div class="modes">
      <a class="mode" href="#train"><span class="tileicon">${ico("book")}</span><span class="arrow">${ico("right")}</span><h3>进入练习</h3><small>选择顺序或随机，按章节与题型筛选刷题</small></a>
      <a class="mode" href="#wrong"><span class="tileicon t3">${ico("error")}</span><span class="arrow">${ico("right")}</span><h3>错题重练</h3><small>收录所有错题，按错误次数排序反复巩固</small></a>
    </div>`;
}

function pool(c) {
  const p = activeProg();
  const list = c.questions.filter(q =>
    (!filterSet || q.set === +filterSet) &&
    (!filterType || q.type === filterType) &&
    (route !== "wrong" || p.records[q.id]?.wrong) &&
    (route !== "saved" || p.stars[q.id])
  );
  if (route === "wrong") list.sort((a, b) => (p.records[b.id].misses || 0) - (p.records[a.id].misses || 0));
  return list;
}
function filtersHtml(c) {
  const types = courseTypes(c);
  return '<div class="filters"><label>章节分组<select id="set">' + opt("", "全部分组", filterSet) + c.sets.map(s => opt(s.id, s.name, filterSet)).join("") + '</select></label><label>题型<select id="type">' + opt("", "全部题型", filterType) + types.map(t => opt(t, t, filterType)).join("") + "</select></label></div>";
}
function trainView() {
  const c = activeCourse(); if (!c) return requireCourseView();
  const list = pool(c), random = params.get("mode") === "random";
  const setup = '<div class="practice-setup"><div class="mode-switch">' +
    btn("mode", ico("list") + "顺序练习", "mode-opt" + (random ? "" : " chosen"), 'data-mode="order" aria-pressed="' + !random + '"') +
    btn("mode", ico("shuffle") + "随机练习", "mode-opt" + (random ? " chosen" : ""), 'data-mode="random" aria-pressed="' + random + '"') +
    "</div>" + btn("start", ico("pen") + "开始练习 " + ico("arrow"), "primary") + "</div>";
  return shell("练习设置", '<p class="muted">按分组与题型自由筛选，开始针对性刷题。</p>' + filtersHtml(c) + '<div class="subhead"><span class="muted">当前筛选：共 ' + list.length + " 题</span></div>" + setup);
}
function renderStudyCard(c, q, isWrong) {
  const p = activeProg(), rec = p.records[q.id], last = rec?.last || [], ok = last.length && grade(q, last) === true;
  return `<div class="q-card">
    <div class="q-head">
      <span class="q-meta"><span class="stamp">${q.type}</span> ${esc(q.section || ("分组 " + q.set))} · 题 ${esc(q.no)}</span>
      <div class="q-actions">
        ${isWrong && rec ? '<span class="misses">错过 ' + rec.misses + " 次</span>" : ""}
        ${isWrong && ok ? '<span class="status-badge solved">✓ 最近已答对</span>' : ""}
        ${btn("star", ico("star") + (p.stars[q.id] ? "已收藏" : "收藏"), "favorite", 'data-id="' + q.id + '" aria-pressed="' + Boolean(p.stars[q.id]) + '"')}
        ${btn("open-q", ico("pen") + "练习此题", "btn-sm", 'data-id="' + q.id + '"')}
      </div>
    </div>
    <h3 class="q-stem">${fmt(q.stem)}</h3>
    ${renderCode(q)}
    ${renderOptionsBlock(q, last, isWrong)}
    <div class="q-ans-box">
      ${isWrong && last.length ? "<p><strong>最近作答：</strong>" + fmt(readable(q, last)) + (ok ? ' <span class="text-good">（已做对）</span>' : ' <span class="text-bad">（作答错误）</span>') + "</p>" : ""}
      <p><strong>参考答案：</strong><span class="correct-text">${fmt(correctText(q))}</span></p>
      ${renderExp(q)}
    </div>
  </div>`;
}
function bankView() {
  const c = activeCourse(); if (!c) return requireCourseView();
  const p = activeProg();
  if (!filterSet) {
    const cards = c.sets.map(s => {
      const g = c.questions.filter(q => q.set === s.id), done = g.filter(q => p.records[q.id]).length;
      return `<a class="paper-card" href="#bank?set=${s.id}"><div class="paper-tag">${esc(s.tag)}</div><div class="paper-body"><h3>${esc(s.name)}</h3><small>共 ${g.length} 题 · 已练 ${done} 题</small></div><span class="paper-arrow">${ico("right")}</span></a>`;
    }).join("");
    return shell(esc(c.title) + " · 题库浏览", '<p class="muted">点击任意分组整卷浏览全部题目、答案与解析。</p><div class="paper-grid">' + cards + "</div>");
  }
  const n = +filterSet, list = c.questions.filter(q => q.set === n && (!filterType || q.type === filterType));
  const curSet = c.sets.find(s => s.id === n);
  return shell(esc(curSet?.name || "整卷浏览"),
    '<div class="paper-nav"><a class="trail" href="#bank">‹ 返回全部分组</a><label>切换分组 <select id="set">' + c.sets.map(s => opt(s.id, s.name, n)).join("") + '</select></label></div>' +
    '<div class="bank-bar"><div class="filters" style="margin:0"><label>题型筛选<select id="type">' + opt("", "全部题型", filterType) + courseTypes(c).map(t => opt(t, t, filterType)).join("") + "</select></label></div>" + btn("start", ico("pen") + "练习本组题目", "primary") + "</div>" +
    '<p class="muted" style="margin-top:12px">共 ' + list.length + " 题</p>" +
    '<div class="question-card-list">' + list.map(q => renderStudyCard(c, q, false)).join("") + "</div>");
}
function listBrowseView() {
  const c = activeCourse(); if (!c) return requireCourseView();
  const isWrong = route === "wrong", list = pool(c), random = params.get("mode") === "random";
  const setup = '<div class="practice-setup"><div class="mode-switch">' +
    btn("mode", ico("list") + "顺序练习", "mode-opt" + (random ? "" : " chosen"), 'data-mode="order"') +
    btn("mode", ico("shuffle") + "随机练习", "mode-opt" + (random ? " chosen" : ""), 'data-mode="random"') +
    "</div>" + btn("start", ico("pen") + (isWrong ? "重练错题 " : "开始练习 ") + ico("arrow"), "primary") + "</div>";
  return shell(isWrong ? "我的错题本" : "我的收藏",
    '<p class="muted">' + (isWrong ? "按错误次数排序，重做答对后仍保留巩固。" : "刷题时点击收藏的题目会集中在这里。") + "</p>" +
    filtersHtml(c) + '<p class="muted">共 ' + list.length + " 题</p>" +
    (list.length ? setup + '<div class="question-card-list">' + list.map(q => renderStudyCard(c, q, isWrong)).join("") + "</div>"
      : '<div class="empty"><h3>暂无符合条件的题目</h3><p>调整筛选条件或前往刷题。</p><a class="btn" href="#train">前往练习</a></div>'));
}
function answerBlock(q, ans, locked) {
  if (q.type === "填空题") {
    return (q.accepted || [[""]]).map((_, i) => '<label>第 ' + (i + 1) + ' 空<input class="fill" data-blank="' + i + '" autocomplete="off" value="' + esc(ans[i] || "") + '" ' + (locked ? "readonly" : "") + ' placeholder="输入答案"></label>').join("");
  }
  const correct = correctLabels(q);
  return Object.entries(q.options || {}).map(([k, v]) => {
    const picked = ans.includes(k), show = locked && !q.review;
    const mark = show && correct.includes(k) ? "参考答案" : show && picked ? "你的选择" : "";
    return btn("option", '<span class="letter">' + k + "</span><span>" + fmt(v) + "</span>" + (mark ? '<span class="optmark">' + mark + "</span>" : ""),
      "option " + (picked ? "chosen " : "") + (show && correct.includes(k) ? "good" : show && picked ? "bad" : ""),
      'data-letter="' + k + '" aria-pressed="' + picked + '" ' + (locked ? "disabled" : ""));
  }).join("");
}
function feedbackHtml(q, ans) {
  const st = resultStatus(q, ans);
  const hd = { correct: "回答正确", incorrect: "回答错误", pending: "待核对 · 不计分", unanswered: "未作答" }[st];
  return '<div class="feedback ' + st + '" role="status"><strong>' + hd + "</strong><p>你的答案　" + fmt(readable(q, ans)) + "</p><p>参考答案　" + fmt(correctText(q)) + "</p>" + renderExp(q) + "</div>";
}
function quizView(c, s, exam) {
  const byId = Object.fromEntries(c.questions.map(q => [q.id, q]));
  const p = activeProg(), ec = examCfg(c);
  const q = byId[s.ids[s.idx]];
  if (!q) { if (exam) p.exam = null; else p.practice = null; saveStore(); go("home"); return ""; }
  const ans = s.answers[q.id] || [], locked = !exam && s.locked[q.id];
  const done = s.ids.filter(id => byId[id] && (exam ? full(byId[id], s.answers[id]) : s.locked[id])).length;
  const sheet = s.ids.map((id, i) => {
    const item = byId[id], a = s.answers[id];
    let st = "unanswered";
    if (exam && item && full(item, a)) st = "done";
    if (!exam && s.locked[id] && item) st = resultStatus(item, a);
    else if (!exam && a?.some(v => String(v).trim())) st = "draft";
    return btn("jump", (i + 1) + (st === "correct" ? "✓" : st === "incorrect" ? "×" : ""), (s.idx === i ? "here " : "") + st, 'data-i="' + i + '"');
  }).join("");
  return `<section class="screen">
    <a class="trail" href="#home">‹ 学习总览</a>
    <div class="quizhead"><h2>${modeTitles[s.mode] || "专项练习"}</h2>${exam ? '<span id="timer" class="time"></span>' : '<span class="muted">已提交 ' + done + " / " + s.ids.length + "</span>"}</div>
    <div class="progress"><i style="width:${100 * done / s.ids.length}%"></i></div>
    <article class="quiz">
      <div class="subhead">
        <span><span class="stamp">${q.type}</span> <small>第 ${s.idx + 1} / ${s.ids.length} 题 · ${exam ? ec.pts[q.type] : q.points} 分</small></span>
        ${btn("star", ico("star") + (p.stars[q.id] ? "已收藏" : "收藏"), "favorite", 'aria-pressed="' + Boolean(p.stars[q.id]) + '"')}
      </div>
      <h2>${fmt(q.stem)}</h2>
      ${renderCode(q)}
      ${q.type === "多选题" ? "<small>本题为多选，全部选对得分。</small>" : ""}
      ${answerBlock(q, ans, locked)}
      ${locked ? feedbackHtml(q, ans) : ""}
      <div class="quizfoot">
        <span class="source">${esc(q.section || "")}${q.no ? " · 题 " + esc(q.no) : ""}</span>
        <div class="buttons">
          ${btn("backq", "上一题", "", s.idx === 0 ? "disabled" : "")}
          ${!exam && !locked ? btn("submit", "提交答案", "primary", full(q, ans) ? "" : "disabled") : s.idx + 1 < s.ids.length ? btn("nextq", "下一题 " + ico("arrow"), "primary") : btn(exam ? "turn-in" : "finish-practice", exam ? "交卷评分" : "结束练习", "primary")}
        </div>
      </div>
    </article>
    <details><summary>答题卡 · 已${exam ? "答" : "提交"} ${done} / ${s.ids.length}</summary><div class="sheet">${sheet}</div></details>
    ${exam ? '<div class="buttons" style="margin-top:14px">' + btn("turn-in", "提前交卷") + "</div>" : ""}
  </section>`;
}
function examView() {
  const c = activeCourse(); if (!c) return requireCourseView();
  const p = activeProg();
  if (p.exam) return quizView(c, p.exam, true);
  const ec = examCfg(c);
  const desc = [
    ec.s && `单选 ${ec.s} 题×${ec.pts["单选题"]} 分`,
    ec.m && `多选 ${ec.m} 题×${ec.pts["多选题"]} 分`,
    ec.f && `填空 ${ec.f} 题×${ec.pts["填空题"]} 分`,
    ec.tf && `判断 ${ec.tf} 题×${ec.pts["判断题"]} 分`,
  ].filter(Boolean).join("；");
  const history = p.reports.slice().reverse().map(r =>
    btn("report", '<span><small>' + esc(new Date(r.finished).toLocaleString("zh-CN", { hour12: false })) + "</small> 模拟测试</span><strong>" + r.earned + " / " + r.max + " 分 ›</strong>", "row", 'data-id="' + r.id + '"')
  ).join("");
  return shell("模拟测试",
    '<p class="muted">按自定义规则从《' + esc(c.title) + '》跨组随机抽题。可在「校对/改规则」中随时调整各题型题量与分值。</p>' +
    '<div class="filters"><label>答题时限<select id="minutes">' + [15, 30, 45, 60, 90, 120].map(v => opt(v, v + " 分钟", ec.minutes)).join("") + "</select></label></div>" +
    '<div class="info"><strong>' + ec.total + " 题 · 满分 " + ec.max + " 分</strong><p>" + (desc || "当前暂无可用模拟题，请先到校对台设置题量。") + "。</p></div>" +
    '<div class="buttons">' + btn("start-exam", ico("clock") + "开始考试", "primary", ec.total ? "" : "disabled") + btn("edit-course", "调整组卷规则", "", 'data-id="' + esc(c.id) + '"') + "</div>" +
    (history ? '<div class="sectionhead"><h2>考试记录</h2></div>' + history : ""));
}
function reportView(c, r) {
  const byId = Object.fromEntries(c.questions.map(q => [q.id, q]));
  const missing = r.ids.filter(id => byId[id] && !full(byId[id], r.answers[id])).length;
  const wrongN = r.ids.filter(id => byId[id] && resultStatus(byId[id], r.answers[id] || []) === "incorrect").length;
  const rows = r.ids.map((id, i) => {
    const q = byId[id]; if (!q) return "";
    const ans = r.answers[id] || [], st = resultStatus(q, ans);
    return '<details class="report-row ' + st + '"><summary class="' + st + '">' + (i + 1) + ". <b>" + statusLabels[st] + "</b> · " + fmt(q.stem) + '</summary><div style="padding:10px 6px">' + renderCode(q) + renderOptionsBlock(q, ans, true) + feedbackHtml(q, ans) + "</div></details>";
  }).join("");
  return shell("模拟测试 · 考试成绩",
    '<div class="score">' + r.earned + " <small>/ " + r.max + " 分</small></div>" +
    "<p>答对 " + r.correct + " 题 · 答错 " + (r.ids.length - r.correct - missing) + " 题 · 未答 " + missing + " 题</p>" +
    '<div class="buttons"><a class="btn primary" href="#wrong">进入错题本</a><a class="btn" href="#exam">返回模拟测试</a></div>' +
    '<div class="sectionhead"><h2>逐题回顾</h2><div class="seg">' +
    btn("review-filter", "全部 " + r.ids.length, "", 'data-f="all" aria-pressed="true"') +
    btn("review-filter", "只看错题 " + wrongN, "", 'data-f="wrong" aria-pressed="false"') +
    '</div></div><div class="review">' + rows + '<p class="nowrong muted">本场没有错题。</p></div>');
}

// ==================== 解析流程与编辑弹窗 ====================
async function runParse() {
  const selectedTypes = ALL_TYPES.filter(t => studio.allowTypes[t]);
  if (!selectedTypes.length) { notify("请至少勾选一种题型。"); return; }

  studio.parsing = true;
  studio.warnings = [];
  studio.statusText = "正在准备读取文档…";
  studio.abortCtrl = new AbortController();
  render();

  try {
    let docs = [];
    if (studio.inputMode === "file") {
      for (const file of studio.files) {
        const doc = await ZhixiParser.extractFile(file, msg => { studio.statusText = msg; renderStatusOnly(); });
        if (doc.warning) studio.warnings.push(doc.warning);
        if (doc.isScanned && studio.engine === "rules") {
          studio.warnings.push(`检测到「${file.name}」可能是扫描图片版 PDF（文字极少），免费规则无法直接 OCR 识图，建议切换「AI 深度解析」并选择 Gemini 等支持视觉的模型。`);
        }
        docs.push(doc);
      }
    } else {
      docs = [{ name: "粘贴导入题库", filename: "paste.txt", kind: "text", pageCount: 1, pages: [{ page: 1, text: studio.pasteText }], fullText: studio.pasteText, isScanned: false }];
    }

    const opts = {
      types: selectedTypes,
      splitByChapter: studio.splitByChapter,
      dedupe: studio.dedupe,
      fixContext: studio.aiFixContext,
      fillExplanation: studio.aiFillExp,
      verifyAnswers: studio.aiVerify,
    };

    let result;
    if (studio.engine === "ai") {
      saveAiCfg(aiCfg);
      result = await ZhixiParser.parseByAi(docs, aiCfg, opts, msg => { studio.statusText = msg; renderStatusOnly(); }, studio.abortCtrl.signal);
    } else {
      studio.statusText = "正在运行本地规则引擎提取题目与答案…";
      renderStatusOnly();
      result = ZhixiParser.parseByRules(docs, opts);
    }

    if (!result.questions.length) {
      studio.parsing = false;
      studio.statusText = "";
      studio.warnings.push("未能识别出符合条件的题目。请检查文档是否为纯扫描图、题号格式是否规范，或尝试切换「AI 深度解析」引擎。");
      render();
      return;
    }

    const defaultTitle = docs.length === 1 ? docs[0].name : docs[0].name + " 等 " + docs.length + " 份复习题";
    draft = {
      id: "course-" + Date.now(),
      title: defaultTitle.slice(0, 32),
      subtitle: "期末复习题库",
      sets: result.sets,
      questions: result.questions,
      exam: suggestExamConfig(result.questions),
      parseStats: result.stats,
    };
    previewFilterSet = "";
    previewFilterType = "";
    previewOnlyReview = false;
    studio.parsing = false;
    studio.statusText = "";
    notify(`解析完成！共提取 ${result.questions.length} 道题，请核对后生成。`);
    go("preview");
  } catch (err) {
    studio.parsing = false;
    studio.statusText = "";
    studio.warnings.push("解析中断：" + (err?.message || String(err)));
    render();
  }
}
function renderStatusOnly() {
  const el = main.querySelector(".parse-status span");
  if (el) el.textContent = studio.statusText;
}

function openQuestionEditor(idx) {
  editingIdx = idx;
  const dlg = document.querySelector("#q-editor");
  const isNew = idx < 0;
  const q = isNew
    ? { type: "单选题", section: draft.sets[0]?.name || "默认章节", stem: "", options: { A: "", B: "", C: "", D: "" }, key: "A", explanation: "" }
    : draft.questions[idx];
  document.querySelector("#ed-title").textContent = isNew ? "手动新增题目" : `编辑第 #${idx + 1} 题`;
  document.querySelector("#ed-type").value = q.type;
  document.querySelector("#ed-section").value = q.section || draft.sets[0]?.name || "默认章节";
  document.querySelector("#ed-stem").value = q.stem || "";
  document.querySelector("#ed-key").value = q.key || "";
  document.querySelector("#ed-exp").value = q.explanation || "";
  const optsWrap = document.querySelector("#ed-opts-wrap");
  const optsEl = document.querySelector("#ed-opts");
  const syncTypeUi = (t) => {
    optsWrap.style.display = (t === "单选题" || t === "多选题") ? "grid" : "none";
  };
  optsEl.value = Object.entries(q.options || {}).map(([k, v]) => `${k}. ${v}`).join("\n");
  syncTypeUi(q.type);
  document.querySelector("#ed-type").onchange = e => syncTypeUi(e.target.value);
  dlg.showModal();
}

document.querySelector("#ed-cancel").onclick = () => document.querySelector("#q-editor").close();
document.querySelector("#q-editor-form").addEventListener("submit", e => {
  e.preventDefault();
  if (!draft) return;
  const type = document.querySelector("#ed-type").value;
  const section = document.querySelector("#ed-section").value.trim() || "默认章节";
  const stem = document.querySelector("#ed-stem").value.trim();
  const keyVal = document.querySelector("#ed-key").value.trim();
  const exp = document.querySelector("#ed-exp").value.trim();

  let setObj = draft.sets.find(s => s.name === section);
  if (!setObj) {
    const nid = draft.sets.length + 1;
    setObj = { id: nid, tag: pad(nid), name: section, sub: "" };
    draft.sets.push(setObj);
  }

  const base = editingIdx >= 0 ? { ...draft.questions[editingIdx] } : { id: "new-" + Date.now(), no: String(draft.questions.length + 1), page: 1 };
  base.set = setObj.id;
  base.section = section;
  base.type = type;
  base.points = type === "单选题" || type === "多选题" ? 2 : 1;
  base.stem = stem;
  base.key = keyVal;
  base.explanation = exp;
  base.review = "";

  if (type === "判断题") {
    base.options = { ...ZhixiParser.TF_OPTS };
    base.key = /[错×✗Ff]/.test(keyVal) ? "错误（×）" : "正确（√）";
    delete base.accepted;
  } else if (type === "填空题") {
    delete base.options;
    base.accepted = ZhixiParser.buildAcceptedForFill(keyVal, 1);
  } else {
    const opts = {};
    document.querySelector("#ed-opts").value.split("\n").map(l => l.trim()).filter(Boolean).forEach((line, i) => {
      const m = line.match(/^([A-H])[、.．)）\s]+(.+)$/i);
      const letter = m ? m[1].toUpperCase() : String.fromCharCode(65 + i);
      opts[letter] = m ? m[2].trim() : line;
    });
    base.options = opts;
    base.key = [...new Set((keyVal.toUpperCase().match(/[A-H]/g) || []))].sort().join("");
    delete base.accepted;
  }

  if (editingIdx >= 0) draft.questions[editingIdx] = base;
  else draft.questions.push(base);

  document.querySelector("#q-editor").close();
  notify(editingIdx >= 0 ? "题目修改已保存。" : "已新增 1 道题目。");
  render();
});

// ==================== 主渲染与事件绑定 ====================
function activeSession() {
  const p = activeProg();
  return route === "exam" ? p.exam : route === "practice" ? p.practice : null;
}
function finishExam(auto = false) {
  const c = activeCourse(), p = activeProg(), s = p?.exam;
  if (!c || !s) return;
  const byId = Object.fromEntries(c.questions.map(q => [q.id, q])), ec = examCfg(c);
  let earned = 0, max = 0, correct = 0;
  for (const id of s.ids) {
    const q = byId[id]; if (!q) continue;
    const ans = s.answers[id] || [], ok = grade(q, ans);
    max += ec.pts[q.type];
    if (ok) { earned += ec.pts[q.type]; correct++; }
    record(q, ans);
  }
  const r = { id: s.run, ids: s.ids, answers: s.answers, earned, max, correct, finished: Date.now() };
  p.reports.push(r);
  p.exam = null;
  saveStore();
  if (auto) notify("答题时间已到，试卷已自动提交。");
  go("report?id=" + r.id);
}
function tick() {
  const c = activeCourse(); if (!c) return false;
  const s = activeProg().exam; if (!s) return false;
  const sec = Math.ceil((s.deadline - Date.now()) / 1000);
  if (sec <= 0) { finishExam(true); return true; }
  const el = document.querySelector("#timer");
  if (el) el.textContent = "剩余 " + pad(Math.floor(sec / 60)) + ":" + pad(sec % 60);
  return false;
}
function beginPractice(mode, list, idx = 0, randomize = mode === "random") {
  if (!list.length) return;
  const p = activeProg();
  const run = () => {
    p.practice = { mode, ids: (randomize ? shuffled(list) : list).map(q => q.id), idx, answers: {}, locked: {} };
    saveStore();
    go("practice");
  };
  if (p.practice) ask("开始新练习？", "将替换当前练习位置，已提交记录和错题均已保存。", "开始练习", run);
  else run();
}

function render() {
  const c = activeCourse();
  if (c && activeProg().exam && Date.now() >= activeProg().exam.deadline) { finishExam(true); return; }

  const navMap = { studio: "#studio", preview: "#studio", library: "#library", home: "#home", train: "#home", bank: "#home", exam: "#home", practice: "#home", report: "#home", wrong: "#wrong", saved: "#saved" };
  document.querySelectorAll("nav a").forEach(a => a.classList.toggle("on", a.hash === navMap[route]));

  if (route === "studio") main.innerHTML = studioView();
  else if (route === "preview") main.innerHTML = previewView();
  else if (route === "library") main.innerHTML = libraryView();
  else if (route === "home") main.innerHTML = homeView();
  else if (route === "train") main.innerHTML = trainView();
  else if (route === "bank") main.innerHTML = bankView();
  else if (route === "wrong" || route === "saved") main.innerHTML = listBrowseView();
  else if (route === "exam") main.innerHTML = examView();
  else if (route === "practice" && c && activeProg().practice) main.innerHTML = quizView(c, activeProg().practice, false);
  else if (route === "report" && c && activeProg().reports.some(r => r.id === params.get("id"))) {
    main.innerHTML = reportView(c, activeProg().reports.find(r => r.id === params.get("id")));
  } else {
    go("studio");
    return;
  }

  bindDropzone();
  tick();
}

function bindDropzone() {
  const dz = main.querySelector("#dropzone"), fi = main.querySelector("#file-input");
  if (!dz || !fi) return;
  const addFiles = list => {
    for (const f of list) {
      if (!studio.files.some(x => x.name === f.name && x.size === f.size)) studio.files.push(f);
    }
    studio.warnings = [];
    render();
  };
  dz.onclick = () => fi.click();
  dz.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fi.click(); } };
  fi.onchange = e => addFiles(e.target.files);
  dz.ondragover = e => { e.preventDefault(); dz.classList.add("drag"); };
  dz.ondragleave = () => dz.classList.remove("drag");
  dz.ondrop = e => { e.preventDefault(); dz.classList.remove("drag"); addFiles(e.dataTransfer.files); };
}

main.addEventListener("change", e => {
  const t = e.target;
  if (t.id === "set" || t.id === "type") {
    const p = new URLSearchParams(params);
    if (t.value) p.set(t.id, t.value); else p.delete(t.id);
    go(route + (p.size ? "?" + p : ""));
  } else if (t.id === "pv-set") { previewFilterSet = t.value; render(); }
  else if (t.id === "pv-type") { previewFilterType = t.value; render(); }
  else if (t.id === "ai-preset") {
    const p = ZhixiParser.AI_PRESETS[t.value];
    if (p) { aiCfg.preset = t.value; aiCfg.provider = p.provider; aiCfg.baseUrl = p.baseUrl; aiCfg.model = p.model; saveAiCfg(aiCfg); render(); }
  } else if (t.dataset.typeAllow) {
    studio.allowTypes[t.dataset.typeAllow] = t.checked;
  } else if (t.dataset.opt) {
    studio[t.dataset.opt] = t.checked;
  }
});

main.addEventListener("input", e => {
  const t = e.target;
  if (t.id === "paste-input") {
    studio.pasteText = t.value;
    const runBtn = main.querySelector('[data-act="run-parse"]');
    if (runBtn) runBtn.disabled = studio.parsing || studio.pasteText.trim().length <= 10;
  } else if (t.id === "ai-base") { aiCfg.baseUrl = t.value.trim(); saveAiCfg(aiCfg); }
  else if (t.id === "ai-model") { aiCfg.model = t.value.trim(); saveAiCfg(aiCfg); }
  else if (t.id === "ai-key") { aiCfg.apiKey = t.value.trim(); saveAiCfg(aiCfg); }
  else if (t.id === "draft-title" && draft) { draft.title = t.value; }
  else if (t.id === "draft-subtitle" && draft) { draft.subtitle = t.value; }
  else if (t.dataset.exam && draft) {
    draft.exam[t.dataset.exam] = Number(t.value) || 0;
    render();
  } else if (t.matches(".fill") && !tick()) {
    const c = activeCourse(), s = activeSession(); if (!c || !s) return;
    const id = s.ids[s.idx]; if (s.locked[id]) return;
    (s.answers[id] ??= [])[+t.dataset.blank] = t.value;
    saveStore();
    const byId = Object.fromEntries(c.questions.map(q => [q.id, q]));
    const sub = main.querySelector('[data-act="submit"]');
    if (sub) sub.disabled = !full(byId[id], s.answers[id]);
  }
});

main.addEventListener("click", e => {
  const b = e.target.closest("[data-act]");
  if (!b || tick()) return;
  const act = b.dataset.act;
  const c = activeCourse();
  const s = activeSession();
  const byId = c ? Object.fromEntries(c.questions.map(q => [q.id, q])) : {};
  const q = s && byId[s.ids[s.idx]];

  switch (act) {
    case "input-mode": studio.inputMode = b.dataset.v; render(); break;
    case "engine": studio.engine = b.dataset.v; render(); break;
    case "rm-file": studio.files.splice(+b.dataset.idx, 1); render(); break;
    case "run-parse": runParse(); break;
    case "cancel-parse": studio.abortCtrl?.abort(); break;
    case "load-demo": {
      const demo = buildDemoCourse();
      draft = { ...demo, parseStats: null };
      previewFilterSet = ""; previewFilterType = ""; previewOnlyReview = false;
      notify("已加载内置示例题库（11 题，含 4 种题型），可体验校对、刷题和导出网页！");
      go("preview");
      break;
    }
    case "pv-review-toggle": previewOnlyReview = !previewOnlyReview; render(); break;
    case "add-draft-q": openQuestionEditor(-1); break;
    case "edit-draft-q": openQuestionEditor(+b.dataset.idx); break;
    case "del-draft-q":
      draft.questions.splice(+b.dataset.idx, 1);
      notify("已删除该题。");
      render();
      break;
    case "dedupe-draft": {
      const res = ZhixiParser.dedupeQuestionList(draft.questions, draft.sets);
      draft.questions = res.questions;
      draft.sets = res.sets;
      notify(res.stats.removedDupes ? `已去重移除 ${res.stats.removedDupes} 道重复题。` : "未发现重复题。");
      render();
      break;
    }
    case "save-and-study": {
      if (!draft?.questions.length) return;
      const saved = {
        id: draft.id || "course-" + Date.now(),
        title: (draft.title || "未命名题库").trim(),
        subtitle: (draft.subtitle || "期末复习题库").trim(),
        createdAt: draft.createdAt || Date.now(),
        sets: draft.sets,
        exam: draft.exam,
        questions: draft.questions,
      };
      const existingIdx = store.courses.findIndex(x => x.id === saved.id);
      if (existingIdx >= 0) store.courses[existingIdx] = saved;
      else store.courses.unshift(saved);
      store.activeId = saved.id;
      saveStore();
      notify(`已保存《${saved.title}》，开始刷题！`);
      go("home");
      break;
    }
    case "export-html-named": {
      if (!draft?.questions.length) return;
      const r = ZhixiExporter.exportHtml(draft, false);
      notify(`已导出独立刷题网页：${r.filename}（${(r.bytes / 1024).toFixed(1)} KB）`);
      break;
    }
    case "export-html-index": {
      if (!draft?.questions.length) return;
      const r = ZhixiExporter.exportHtml(draft, true);
      notify(`已导出 index.html（${(r.bytes / 1024).toFixed(1)} KB），可直接拖进 Vercel Drop / GitHub Pages 上线！`);
      break;
    }
    case "export-json": {
      if (!draft?.questions.length) return;
      const r = ZhixiExporter.exportJson(draft);
      notify(`已导出题库备份：${r.filename}`);
      break;
    }
    case "use-course": store.activeId = b.dataset.id; saveStore(); go("home"); break;
    case "edit-course": {
      const target = store.courses.find(x => x.id === b.dataset.id);
      if (target) {
        draft = JSON.parse(JSON.stringify(target));
        previewFilterSet = ""; previewFilterType = ""; previewOnlyReview = false;
        go("preview");
      }
      break;
    }
    case "export-course-html": {
      const target = store.courses.find(x => x.id === b.dataset.id);
      if (target) {
        const r = ZhixiExporter.exportHtml(target, false);
        notify(`已导出独立刷题网页：${r.filename}（${(r.bytes / 1024).toFixed(1)} KB）`);
      }
      break;
    }
    case "del-course": {
      const target = store.courses.find(x => x.id === b.dataset.id);
      if (!target) return;
      ask("删除课程题库？", `确定删除《${target.title}》及其本地刷题记录？`, "确认删除", () => {
        store.courses = store.courses.filter(x => x.id !== target.id);
        delete store.progress[target.id];
        if (store.activeId === target.id) store.activeId = store.courses[0]?.id || "";
        saveStore();
        notify("已删除课程题库。");
        render();
      });
      break;
    }
    case "mode":
      if (b.dataset.mode === "random") params.set("mode", "random"); else params.delete("mode");
      history.replaceState(null, "", "#" + route + (params.size ? "?" + params : ""));
      render();
      break;
    case "start": {
      if (!c) return;
      const random = params.get("mode") === "random";
      const list = route === "bank" ? (filterSet ? c.questions.filter(x => x.set === +filterSet && (!filterType || x.type === filterType)) : c.questions) : pool(c);
      beginPractice((route === "bank" || route === "train") ? (random ? "random" : "order") : route, list, 0, random);
      break;
    }
    case "open-q": {
      if (!c) return;
      const tq = byId[b.dataset.id];
      if (tq) {
        const list = pool(c), idx = list.findIndex(x => x.id === tq.id);
        beginPractice("order", idx >= 0 ? list : [tq], Math.max(0, idx), false);
      }
      break;
    }
    case "start-exam": {
      if (!c) return;
      const ec = examCfg(c);
      const qs = [
        ...shuffled(c.questions.filter(x => x.type === "单选题" && !x.review)).slice(0, ec.s),
        ...shuffled(c.questions.filter(x => x.type === "多选题" && !x.review)).slice(0, ec.m),
        ...shuffled(c.questions.filter(x => x.type === "填空题" && !x.review)).slice(0, ec.f),
        ...shuffled(c.questions.filter(x => x.type === "判断题" && !x.review)).slice(0, ec.tf),
      ];
      if (!qs.length) return;
      const min = Number(document.querySelector("#minutes").value) || ec.minutes;
      activeProg().exam = { mode: "exam", ids: qs.map(x => x.id), idx: 0, answers: {}, locked: {}, deadline: Date.now() + min * 60000, run: String(Date.now()) };
      saveStore();
      render();
      break;
    }
    case "report": go("report?id=" + b.dataset.id); break;
    case "review-filter":
      main.querySelector(".review").classList.toggle("only-wrong", b.dataset.f === "wrong");
      main.querySelectorAll('[data-act="review-filter"]').forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      break;
    case "star": {
      const tid = b.dataset.id || q?.id;
      if (tid) {
        const p = activeProg();
        if (p.stars[tid]) delete p.stars[tid]; else p.stars[tid] = true;
        saveStore();
        render();
      }
      break;
    }
    case "option": {
      if (!s || !q || s.locked[q.id]) return;
      const letter = b.dataset.letter, cur = s.answers[q.id] || [];
      s.answers[q.id] = q.type === "多选题" ? (cur.includes(letter) ? cur.filter(k => k !== letter) : [...cur, letter].sort()) : [letter];
      saveStore();
      render();
      break;
    }
    case "submit": {
      if (!s || !q) return;
      const ans = s.answers[q.id];
      if (!s.locked[q.id] && full(q, ans)) { s.locked[q.id] = true; record(q, ans); saveStore(); render(); }
      break;
    }
    case "nextq": case "backq": case "jump":
      if (!s) return;
      s.idx = act === "jump" ? Number(b.dataset.i) : s.idx + (act === "nextq" ? 1 : -1);
      saveStore();
      render();
      window.scrollTo(0, 0);
      break;
    case "finish-practice": {
      if (!s) return;
      const done = Object.keys(s.locked).length;
      const end = () => { activeProg().practice = null; saveStore(); go("home"); notify("已结束练习，答题记录已保存。"); };
      if (done < s.ids.length) ask("结束本轮练习？", `本轮已提交 ${done} / ${s.ids.length} 题，提交过的记录均已保存。`, "结束练习", end);
      else end();
      break;
    }
    case "turn-in": {
      if (!s) return;
      const left = s.ids.filter(id => byId[id] && !full(byId[id], s.answers[id])).length;
      ask("确认交卷？", left ? `还有 ${left} 题未完整作答，交卷后按当前答案评分。` : "已完成全部题目，立即交卷评分？", "交卷评分", () => finishExam(false));
      break;
    }
  }
});

document.querySelector("#reset-course").onclick = () => {
  const c = activeCourse();
  if (!c) { notify("当前没有课程记录可清除。"); return; }
  ask("清空当前课程记录？", `将清除《${c.title}》的刷题进度、错题、收藏和考试成绩（题库本身保留）。`, "确认清除", () => {
    store.progress[c.id] = emptyProgress();
    saveStore();
    notify("当前课程刷题记录已清除。");
    render();
  });
};

window.addEventListener("hashchange", routeChange);
setInterval(tick, 500);
routeChange();
