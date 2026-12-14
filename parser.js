"use strict";
/**
 * 知习 · 通用题库生成器 — 文档读取与双引擎解析模块
 * 支持：PDF（pdf.js 文本提取 + 扫描版页面转图）、DOCX（mammoth.js）、TXT/MD/JSON、旧版 DOC 提示
 * 引擎一：零成本本地规则解析（支持单选/多选/判断/填空、行内答案、末尾答案表、丢失对错符号识别、去重）
 * 引擎二：可选 BYOK AI 深度解析（支持 OpenAI 兼容接口 & Google Gemini 原生接口，支持分块流式进度）
 */
window.ZhixiParser = (function () {
  const TF_OPTS = { A: "正确（√）", B: "错误（×）" };

  if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = "./vendor/pdf.worker.min.js";
  }

  function normStem(text) {
    return String(text || "")
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[（）()\[\]~`'""“”‘’、，,。.;；:：？?！!\s]/g, "");
  }

  function cleanSpaces(s) {
    return String(s || "").replace(/\r\n/g, "\n").replace(/\u00a0/g, " ").replace(/[ \t]+/g, " ").trim();
  }

  function stripExt(filename) {
    return String(filename || "未命名题库").replace(/\.[^.]+$/, "").trim() || "未命名题库";
  }

  // ==================== 1. 文档文本/图像提取 ====================
  async function extractPdf(file, onProgress) {
    if (!window.pdfjsLib) throw new Error("PDF 解析库未加载，请刷新页面重试。");
    const buf = await file.arrayBuffer();
    const pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
    const pages = [];
    let totalChars = 0;

    for (let p = 1; p <= pdf.numPages; p++) {
      onProgress?.(`正在读取 ${file.name}（第 ${p} / ${pdf.numPages} 页）…`);
      const page = await pdf.getPage(p);
      const tc = await page.getTextContent();
      // 按 Y 坐标分行、按 X 坐标排序，尽量保留原卷排版换行
      const lineMap = [];
      for (const item of tc.items) {
        const str = item.str;
        if (!str) continue;
        const y = Math.round(item.transform[5] / 4) * 4;
        const x = item.transform[4];
        let row = lineMap.find(r => Math.abs(r.y - y) <= 5);
        if (!row) {
          row = { y, parts: [] };
          lineMap.push(row);
        }
        row.parts.push({ x, str });
      }
      lineMap.sort((a, b) => b.y - a.y);
      const lines = lineMap
        .map(r => {
          r.parts.sort((a, b) => a.x - b.x);
          return r.parts.map(pt => pt.str).join(" ").replace(/\s+/g, " ").trim();
        })
        .filter(Boolean);
      const text = lines.join("\n");
      totalChars += text.replace(/\s/g, "").length;
      pages.push({ page: p, text });
    }

    const avgChars = pdf.numPages ? totalChars / pdf.numPages : 0;
    return {
      name: stripExt(file.name),
      filename: file.name,
      kind: "pdf",
      pageCount: pdf.numPages,
      pages,
      fullText: pages.map(x => x.text).join("\n"),
      isScanned: avgChars < 25,
      file,
    };
  }

  async function renderPdfPagesAsImages(file, maxPages = 30, onProgress) {
    const buf = await file.arrayBuffer();
    const pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
    const count = Math.min(pdf.numPages, maxPages);
    const images = [];
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    for (let p = 1; p <= count; p++) {
      onProgress?.(`正在将扫描版 ${file.name} 渲染为图像（第 ${p} / ${count} 页）…`);
      const page = await pdf.getPage(p);
      const viewport = page.getViewport({ scale: 1.5 });
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvasContext: ctx, viewport }).promise;
      const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
      images.push({ page: p, base64: dataUrl.split(",")[1], mime: "image/jpeg" });
    }
    return { images, totalPages: pdf.numPages };
  }

  async function extractDocx(file, onProgress) {
    if (!window.mammoth) throw new Error("Word 解析库未加载，请刷新页面重试。");
    onProgress?.(`正在读取 Word 文档 ${file.name}…`);
    const buf = await file.arrayBuffer();
    const res = await window.mammoth.extractRawText({ arrayBuffer: buf });
    const text = (res.value || "").replace(/\r\n/g, "\n");
    return {
      name: stripExt(file.name),
      filename: file.name,
      kind: "docx",
      pageCount: 1,
      pages: [{ page: 1, text }],
      fullText: text,
      isScanned: false,
      file,
    };
  }

  async function extractLegacyDoc(file, onProgress) {
    onProgress?.(`正在尝试读取旧版 .doc 文件 ${file.name}…`);
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    // 尝试检测是否为 RTF / 纯文本伪装的 .doc
    const head = new TextDecoder("ascii", { fatal: false }).decode(bytes.slice(0, 16));
    let text = "";
    let warning = "检测到旧版二进制 .doc（Word 97–2003）格式，纯前端解析可能不完整。强烈建议在 Word / WPS 中「另存为 .docx 或 .pdf」后重新上传，效果最佳。";
    if (head.startsWith("{\\rtf")) {
      const raw = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
      text = raw.replace(/\\[a-z]+\d* ?|[{}]/gi, " ").replace(/\s+/g, "\n");
    } else if (head.startsWith("<html") || head.startsWith("<?xml") || head.startsWith("<!DOC")) {
      const raw = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
      const div = document.createElement("div");
      div.innerHTML = raw;
      text = div.textContent || "";
      warning = "";
    } else {
      // 尝试提取 UTF-16LE 中英文可读文本段（尽力兜底）
      const decoded = new TextDecoder("utf-16le", { fatal: false }).decode(bytes);
      const chunks = decoded.match(/[\u4e00-\u9fa5A-Za-z0-9（()）【】\[\]、，。：；？！√×\-+*/=.,:;?! ]{8,}/g) || [];
      text = chunks.join("\n");
    }
    return {
      name: stripExt(file.name),
      filename: file.name,
      kind: "doc",
      pageCount: 1,
      pages: [{ page: 1, text }],
      fullText: text,
      isScanned: text.trim().length < 30,
      warning,
      file,
    };
  }

  async function extractFile(file, onProgress) {
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".pdf")) return extractPdf(file, onProgress);
    if (lower.endsWith(".docx")) return extractDocx(file, onProgress);
    if (lower.endsWith(".doc")) return extractLegacyDoc(file, onProgress);
    if (lower.endsWith(".json")) {
      const raw = await file.text();
      return { name: stripExt(file.name), filename: file.name, kind: "json", pageCount: 1, pages: [{ page: 1, text: raw }], fullText: raw, isScanned: false, file };
    }
    const text = (await file.text()).replace(/\r\n/g, "\n");
    return { name: stripExt(file.name), filename: file.name, kind: "text", pageCount: 1, pages: [{ page: 1, text }], fullText: text, isScanned: false, file };
  }

  // ==================== 2. 本地免费规则解析引擎 ====================
  const SECTION_RE = /^(?:第[一二三四五六七八九十百\d]+[篇章部节套单元讲]|绪论|总论|模拟试卷[（(]?[一二三四五六七八九十\d]+[）)]?|课程试卷库.*|过程性考核.*|综合[套训].*|期末.*套卷|第[一二三四五六七八九十\d]+部分[:：].*)/;
  const TYPE_HEADING_RE = /^(?:[一二三四五六七八九十]+[、.．]\s*|(?:第[一二三四五六七八九十]+大题\s*))?(单项选择|多项选择|不定项选择|选择题|单选题|多选题|判断题|是非题|填空题|基本概念与术语|简答题|问答题|论述题|计算题|分析题|综合题|基本分析设计题|读程序|名词解释|案例分析)/;
  const Q_START_RE = /^(?:【[^】]{1,12}】\s*)?(\d{1,3})\s*([、.．)）])\s*(.+)$/;
  const ANS_LINE_RE = /^(?:(?:核验正确|原答案勘误|原题补全|严谨性说明)\s*)?(?:正确|参考|标准|我的)?(?:答\s*案|确答案)\s*[:：]+\s*(.*)$/;
  const EXP_LINE_RE = /^(?:【(解题思路|做题过程|做题方法|勘误说明|解析|答案解析|考点解析)】|(?:解析|答案解析|考点解析|说明)[:：])\s*(.*)$/;
  const NOISE_LINE_RE = /^(?:第\s*\d+\s*页\s*\/\s*共\s*\d+\s*页|\d{1,3}|以下描述正确的填.*|马工程.*总复习|《.+》.*第\s*\d+\s*页.*)$/;

  function detectTypeHeading(line) {
    const m = line.match(TYPE_HEADING_RE);
    if (!m) return null;
    const kw = m[1];
    if (/多项|多选|不定项/.test(kw)) return "多选题";
    if (/单项|单选|选择/.test(kw)) return "选择题";
    if (/判断|是非/.test(kw)) return "判断题";
    if (/填空|基本概念/.test(kw)) return "填空题";
    return "主观题";
  }

  function normalizeOptionLetter(raw) {
    const map = { "1": "A", "2": "B", "3": "C", "4": "D", "5": "E", "6": "F", "7": "G", "8": "H",
      "①": "A", "②": "B", "③": "C", "④": "D", "⑤": "E", "⑥": "F", "⑦": "G", "⑧": "H" };
    const up = String(raw).toUpperCase();
    return map[up] || up;
  }

  function parseOptionsFromLines(lines) {
    const joined = lines.join("\n");
    const opts = {};
    // 支持 A. / A、 / A． / A) / (1) / ① 等常见选项格式
    const tokenRe = /(?:^|[\s\n])(?:([A-H])[、.．)）]|[(（]([1-8])[)）]|([①②③④⑤⑥⑦⑧]))\s*/g;
    const matches = [];
    let m;
    while ((m = tokenRe.exec(joined)) !== null) {
      const letter = normalizeOptionLetter(m[1] || m[2] || m[3]);
      matches.push({ letter, index: m.index, end: tokenRe.lastIndex });
    }
    if (matches.length < 2) return { stemExtra: lines.join("\n"), options: null };
    // 校验首个标记必须是 A（防止误把题干里的 (1) 当选项）
    if (matches[0].letter !== "A") return { stemExtra: lines.join("\n"), options: null };
    const stemExtra = joined.slice(0, matches[0].index).trim();
    for (let i = 0; i < matches.length; i++) {
      const cur = matches[i];
      const nextIdx = i + 1 < matches.length ? matches[i + 1].index : joined.length;
      const val = joined.slice(cur.end, nextIdx).replace(/\s+/g, " ").trim();
      if (val && !opts[cur.letter]) opts[cur.letter] = val;
    }
    if (Object.keys(opts).length < 2) return { stemExtra: lines.join("\n"), options: null };
    return { stemExtra, options: opts };
  }

  function parseTfAnswer(ansText) {
    const t = String(ansText || "").trim();
    if (!t) return { key: "正确（√）", note: "" }; // 适配导出丢失 √/× 符号且无更正的 PDF
    if (/^[√✓对正确TtYy]/.test(t)) return { key: "正确（√）", note: t.replace(/^[√✓对正确TtYy（）()\s，,。]+/, "").trim() };
    if (/^[×✗✘错错误FfNn]/.test(t)) return { key: "错误（×）", note: t.replace(/^[×✗✘错错误FfNn（）()\s，,。]+/, "").trim() };
    // 适配管理学 PDF：丢失 × 符号，以逗号 + 更正文字开头
    if (/^[,，]\s*\S/.test(t)) return { key: "错误（×）", note: "原卷更正：" + t.replace(/^[,，\s]+/, "").trim() };
    return { key: "", note: t };
  }

  function parseChoiceAnswer(ansText, options) {
    const t = String(ansText || "").trim();
    if (!t) return { key: "", note: "" };
    // 先把 ①-④ / (1)-(4) 转为 A-D
    let head = t.split(/[。，,（(]/)[0].trim();
    head = head.replace(/[①②③④⑤⑥⑦⑧]/g, ch => normalizeOptionLetter(ch));
    head = head.replace(/[(（]([1-8])[)）]/g, (_, d) => normalizeOptionLetter(d));
    const letters = [...new Set((head.toUpperCase().match(/[A-H]/g) || []))].filter(l => !options || options[l]);
    if (!letters.length) return { key: "", note: t };
    const key = letters.sort().join("");
    const extra = t.replace(/^[A-H①-⑧(（)）1-8、，,；;\s]+/, "").replace(/^[,，。.、\s]+/, "").trim();
    const note = extra && (!options || !Object.values(options).includes(extra)) ? extra : "";
    return { key, note };
  }

  function buildAcceptedForFill(ansText, blankCount) {
    const raw = String(ansText || "").trim();
    if (!raw) return Array.from({ length: Math.max(1, blankCount) }, () => [""]);
    const parts = raw.split(/[；;]/).map(s => s.trim()).filter(Boolean);
    const list = parts.length ? parts : [raw];
    return list.map(part => {
      const variants = [part];
      // 若带括号别名如 "1M（即 1MB）" 或 "BIU（总线接口部件）"，拆出主答案与括号内别名
      const m = part.match(/^([^（(]+)[（(](?:即\s*)?([^）)]+)[）)]$/);
      if (m) {
        const a = m[1].trim(), b = m[2].trim();
        if (a && !variants.includes(a)) variants.unshift(a);
        if (b && !variants.includes(b)) variants.push(b);
      }
      return variants;
    });
  }

  function parseEndAnswerKey(text) {
    // 识别文末集中答案块（如 "参考答案\n1.A 2.B 3.C"）
    const idx = text.search(/\n(?:参考答案|标准答案|附[：:]?\s*答案|答案汇总)\s*\n/);
    if (idx < 0 || idx < text.length * 0.55) return {};
    const tail = text.slice(idx);
    const map = {};
    const re = /(\d{1,3})\s*[、.．)）:：]\s*([A-H]{1,6}|[√×✓✗对错TF])/gi;
    let m;
    while ((m = re.exec(tail)) !== null) {
      map[m[1]] = m[2].toUpperCase();
    }
    return Object.keys(map).length >= 3 ? map : {};
  }

  function parseByRules(docs, opts = {}) {
    const allowTypes = new Set(opts.types || ["单选题", "多选题", "判断题", "填空题"]);
    const splitByChapter = opts.splitByChapter !== false;
    const dedupe = opts.dedupe !== false;

    const sets = [];
    const setNameToId = new Map();
    const getSetId = (name) => {
      const clean = cleanSpaces(name).slice(0, 36) || "默认题库";
      if (!setNameToId.has(clean)) {
        const id = sets.length + 1;
        setNameToId.set(clean, id);
        sets.push({ id, tag: String(id).padStart(2, "0"), name: clean, sub: "" });
      }
      return setNameToId.get(clean);
    };

    const rawQuestions = [];
    let skippedSubjective = 0;

    for (const doc of docs) {
      // 如果上传的是知习 JSON 文件，直接导入
      if (doc.kind === "json") {
        try {
          const parsed = JSON.parse(doc.fullText);
          const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.questions) ? parsed.questions : []);
          for (const q of arr) {
            if (!q || !q.stem) continue;
            const sid = getSetId(q.section || (parsed.sets?.find(s => s.id === q.set)?.name) || doc.name);
            rawQuestions.push({
              ...q,
              set: sid,
              section: q.section || sets[sid - 1].name,
              page: q.page || 1,
              no: String(q.no || rawQuestions.length + 1),
            });
          }
          continue;
        } catch { /* fall back to text */ }
      }

      const endKeyMap = parseEndAnswerKey(doc.fullText);
      let curSection = doc.name;
      let curType = "";
      let curQ = null;

      const flushQ = () => {
        if (!curQ) return;
        const q = curQ;
        curQ = null;
        if (q.rawType === "主观题") {
          skippedSubjective++;
          return;
        }

        const parsedOpt = parseOptionsFromLines(q.bodyLines);
        let stem = [q.firstLine, parsedOpt.stemExtra].filter(Boolean).join("\n").trim();
        let options = parsedOpt.options;
        let ansRaw = q.ansRaw;

        // 尝试从题干括号中提取行内答案，如 "下列说法正确的是（ A ）" 或 "（√）"
        if (!ansRaw) {
          const inlineChoice = stem.match(/[（(]\s*([A-H]{1,5})\s*[）)]/);
          if (inlineChoice && options) {
            ansRaw = inlineChoice[1];
            stem = stem.replace(inlineChoice[0], "（ ）");
          } else {
            const inlineTf = stem.match(/[（(]\s*([√×✓✗对错TF])\s*[）)]\s*$/i);
            if (inlineTf && !options) {
              ansRaw = inlineTf[1];
              stem = stem.replace(inlineTf[0], "（ ）");
            }
          }
        }
        if (!ansRaw && endKeyMap[q.no]) ansRaw = endKeyMap[q.no];

        // 推断题型
        let qType = q.rawType;
        if (options) {
          const ca = parseChoiceAnswer(ansRaw, options);
          if (qType === "多选题" || ca.key.length >= 2) qType = "多选题";
          else qType = "单选题";
        } else if (qType === "判断题" || /^[√×✓✗对错]|^[,，]\s*\S/.test(ansRaw) || (q.hasAnsMarker && !ansRaw && !/[（(]\s*[）)].*[（(]\s*[）)]/.test(stem))) {
          qType = "判断题";
        } else if (qType === "填空题" || /[（(]\s*[）)]|_{3,}/.test(stem)) {
          qType = "填空题";
        } else {
          skippedSubjective++;
          return;
        }

        if (!allowTypes.has(qType)) {
          skippedSubjective++;
          return;
        }

        const setId = getSetId(splitByChapter ? q.section : doc.name);
        const expParts = [];
        if (q.expLines.length) expParts.push(q.expLines.join("\n"));

        const item = {
          set: setId,
          section: q.section,
          no: q.no,
          page: q.page,
          type: qType,
          points: qType === "单选题" || qType === "多选题" ? 2 : 1,
          stem,
          key: "",
          explanation: "",
          errata: q.errata || "",
          status: q.status || "核验正确",
          review: "",
        };

        if (qType === "判断题") {
          item.options = { ...TF_OPTS };
          const tfRes = parseTfAnswer(ansRaw);
          item.key = tfRes.key || "正确（√）";
          if (!tfRes.key && !q.hasAnsMarker) item.review = "未识别到标准答案，请在预览台手动确认对/错。";
          if (tfRes.note) expParts.unshift(tfRes.note);
        } else if (qType === "单选题" || qType === "多选题") {
          item.options = options;
          const ca = parseChoiceAnswer(ansRaw, options);
          item.key = ca.key;
          if (!ca.key) item.review = "未识别到参考答案，请在预览台补全正确选项。";
          if (ca.note) expParts.unshift(ca.note);
        } else if (qType === "填空题") {
          const blanks = (stem.match(/[（(]\s*[）)]|_{3,}/g) || []).length || 1;
          item.key = ansRaw || "";
          item.accepted = buildAcceptedForFill(ansRaw, blanks);
          if (!ansRaw) item.review = "未识别到填空答案，请在预览台补全。";
        }

        item.explanation = expParts.join("\n").trim();
        rawQuestions.push(item);
      };

      for (const pg of doc.pages) {
        const lines = pg.text.split("\n").map(l => l.trim()).filter(Boolean);
        for (const line of lines) {
          if (NOISE_LINE_RE.test(line)) continue;
          // 遇到文末集中答案块则停止正文题干解析
          if (/^(?:参考答案|标准答案|答案汇总)$/.test(line) && Object.keys(endKeyMap).length >= 3) {
            flushQ();
            break;
          }

          // 章节标题识别
          if (splitByChapter && SECTION_RE.test(line) && line.length <= 42 && !/[？?]$/.test(line)) {
            flushQ();
            curSection = line.replace(/^管理学\s+/, "").trim();
            curType = "";
            continue;
          }

          // 题型大标题识别
          const detectedType = detectTypeHeading(line);
          if (detectedType && line.length <= 28) {
            flushQ();
            curType = detectedType;
            continue;
          }

          // 答案行识别
          const ansM = line.match(ANS_LINE_RE);
          if (ansM && curQ) {
            curQ.hasAnsMarker = true;
            curQ.ansRaw = ansM[1].trim();
            if (/原答案勘误/.test(line)) curQ.status = "原答案勘误";
            else if (/原题补全/.test(line)) curQ.status = "原题补全";
            else if (/严谨性说明/.test(line)) curQ.status = "严谨性说明";
            curQ.inExp = false;
            continue;
          }

          // 解析行识别
          const expM = line.match(EXP_LINE_RE);
          if (expM && curQ) {
            const tag = expM[1];
            const content = expM[2].trim();
            if (tag === "勘误说明") curQ.errata = (curQ.errata ? curQ.errata + " " : "") + content;
            else curQ.expLines.push((tag ? `【${tag}】` : "") + content);
            curQ.inExp = true;
            continue;
          }

          // 新题开始识别（避免把解析里的 "1." 或选项 "(1)" 误判成新题）
          const qM = line.match(Q_START_RE);
          if (qM && !(curQ && curQ.inExp && qM[2] === ")" && Number(qM[1]) <= 6)) {
            const num = qM[1];
            const text = qM[3].trim();
            // 防止 "1.xxx" 紧跟在未有答案的纯选项行中误触发
            if (text.length >= 2) {
              flushQ();
              curQ = {
                section: curSection,
                rawType: curType,
                no: num,
                page: pg.page,
                firstLine: text,
                bodyLines: [],
                ansRaw: "",
                hasAnsMarker: false,
                expLines: [],
                errata: "",
                status: "核验正确",
                inExp: false,
              };
              continue;
            }
          }

          if (curQ) {
            if (curQ.inExp) curQ.expLines.push(line);
            else if (curQ.hasAnsMarker && !curQ.ansRaw) curQ.ansRaw = line;
            else if (curQ.hasAnsMarker) curQ.expLines.push(line);
            else curQ.bodyLines.push(line);
          }
        }
      }
      flushQ();
    }

    return finalizeQuestions(rawQuestions, sets, { dedupe, skippedSubjective });
  }

  // ==================== 3. 可选 BYOK AI 深度解析引擎 ====================
  const AI_PRESETS = {
    deepseek: { label: "DeepSeek（性价比高，国内直连）", provider: "openai", baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat" },
    dashscope: { label: "阿里云百炼 / 通义千问（国内直连）", provider: "openai", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", model: "qwen-plus" },
    siliconflow: { label: "硅基流动 SiliconFlow（国内直连）", provider: "openai", baseUrl: "https://api.siliconflow.cn/v1", model: "Qwen/Qwen2.5-72B-Instruct" },
    gemini: { label: "Google Gemini（支持扫描 PDF 视觉识别）", provider: "gemini", baseUrl: "https://generativelanguage.googleapis.com/v1beta", model: "gemini-2.5-flash" },
    openai: { label: "OpenAI 官方", provider: "openai", baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
    custom: { label: "自定义 OpenAI 兼容接口", provider: "openai", baseUrl: "", model: "" },
  };

  function buildAiPrompt(opts) {
    const typesStr = (opts.types || ["单选题", "多选题", "判断题", "填空题"]).join("、");
    return `你是一个严谨的中文课程题库提取与核验专家。请从用户提供的教材/复习试卷内容中，提取所有属于【${typesStr}】的题目，自动跳过简答题、论述题、画图题、计算大题。
严格按以下要求输出纯 JSON（不要输出任何 Markdown 之外的废话，返回一个 JSON 对象 {"questions": [...]}）：

每道题对象格式：
{
  "section": "所属章节或套卷名（尽量保留原文标题）",
  "no": "原题号（字符串）",
  "type": "单选题" | "多选题" | "判断题" | "填空题",
  "stem": "完整题干（${opts.fixContext ? "若原题写有'承上/承上题'，请自动将前题前提补全到本题干中，使单题独立可读" : "保留原题干"}；修正明显印刷错别字）",
  "options": {"A": "...", "B": "..."} // 单选/多选必填（把 (1)-(4) 或 ①-④ 统一转为 A-D）；判断题固定为 {"A":"正确（√）","B":"错误（×）"}；填空题省略此字段
  "key": "单选填单个大写字母如 'A'；多选填排序字母如 'AC'；判断填 '正确（√）' 或 '错误（×）'；填空用全角分号 '；' 分隔各空答案",
  "accepted": [["第1空答案","同义写法"], ["第2空答案"]], // 仅填空题必填，每空一个同义答案数组
  "explanation": "${opts.fillExplanation ? "保留原卷解析/更正；若原卷无解析，请补写 1~2 句简明核心考点解析" : "仅保留原卷自带解析或更正，无则留空"}",
  "errata": "${opts.verifyAnswers ? "若原卷答案本身存在明显错误或缺失已由你修正/补全，简述勘误原因；否则留空字符串" : ""}",
  "status": "核验正确" | "原答案勘误" | "原题补全"
}

特别注意：
1. 若原文判断题因导出丢失 √/× 符号（如 '正确答案：' 后空白表示正确，'正确答案：，更正说明' 表示错误），请结合语义与专业知识准确还原为 '正确（√）' 或 '错误（×）'。
2. 保证 JSON 合法可被 JSON.parse 解析。`;
  }

  function extractJsonBlock(text) {
    const s = String(text || "").trim();
    const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fence ? fence[1].trim() : s;
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(candidate.slice(start, end + 1));
    const arrStart = candidate.indexOf("[");
    const arrEnd = candidate.lastIndexOf("]");
    if (arrStart >= 0 && arrEnd > arrStart) return { questions: JSON.parse(candidate.slice(arrStart, arrEnd + 1)) };
    throw new Error("AI 返回内容不是有效 JSON");
  }

  async function callAiChunk({ config, systemPrompt, userText, images, signal }) {
    if (config.provider === "gemini") {
      const url = `${(config.baseUrl || "https://generativelanguage.googleapis.com/v1beta").replace(/\/$/, "")}/models/${encodeURIComponent(config.model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;
      const parts = [{ text: userText }];
      if (images?.length) {
        for (const img of images) parts.push({ inline_data: { mime_type: img.mime, data: img.base64 } });
      }
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts }],
          generationConfig: { temperature: 0.1, responseMimeType: "application/json" },
        }),
      });
      if (!res.ok) {
        const err = await res.text().catch(() => res.statusText);
        throw new Error(`Gemini API 请求失败 (${res.status}): ${err.slice(0, 180)}`);
      }
      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
      return extractJsonBlock(text);
    }

    // OpenAI 兼容接口
    const url = `${config.baseUrl.replace(/\/$/, "")}/chat/completions`;
    let userContent = userText;
    if (images?.length) {
      userContent = [
        { type: "text", text: userText },
        ...images.map(img => ({ type: "image_url", image_url: { url: `data:${img.mime};base64,${img.base64}` } })),
      ];
    }
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      signal,
      body: JSON.stringify({
        model: config.model,
        temperature: 0.1,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userContent },
        ],
      }),
    });
    if (!res.ok) {
      const err = await res.text().catch(() => res.statusText);
      throw new Error(`AI 接口请求失败 (${res.status}): ${err.slice(0, 180)}`);
    }
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content || "";
    return extractJsonBlock(text);
  }

  function chunkText(text, maxChars = 3600) {
    const lines = text.split("\n");
    const chunks = [];
    let cur = "";
    for (const line of lines) {
      if (cur.length + line.length + 1 > maxChars && cur.length > 600) {
        chunks.push(cur);
        cur = line;
      } else {
        cur += (cur ? "\n" : "") + line;
      }
    }
    if (cur.trim()) chunks.push(cur);
    return chunks;
  }

  async function parseByAi(docs, config, opts = {}, onProgress, signal) {
    if (!config.apiKey?.trim()) throw new Error("请先填写 API Key。");
    if (!config.model?.trim()) throw new Error("请填写模型名称。");
    if (config.provider !== "gemini" && !config.baseUrl?.trim()) throw new Error("请填写 API Base URL。");

    const systemPrompt = buildAiPrompt(opts);
    const allowTypes = new Set(opts.types || ["单选题", "多选题", "判断题", "填空题"]);
    const splitByChapter = opts.splitByChapter !== false;
    const dedupe = opts.dedupe !== false;

    const sets = [];
    const setNameToId = new Map();
    const getSetId = (name) => {
      const clean = cleanSpaces(name).slice(0, 36) || "默认题库";
      if (!setNameToId.has(clean)) {
        const id = sets.length + 1;
        setNameToId.set(clean, id);
        sets.push({ id, tag: String(id).padStart(2, "0"), name: clean, sub: "" });
      }
      return setNameToId.get(clean);
    };

    const rawQuestions = [];
    const jobs = [];

    for (const doc of docs) {
      if (doc.isScanned && doc.kind === "pdf") {
        const rendered = await renderPdfPagesAsImages(doc.file, 24, onProgress);
        for (let i = 0; i < rendered.images.length; i += 2) {
          jobs.push({
            docName: doc.name,
            label: `${doc.name}（图像第 ${i + 1}-${Math.min(i + 2, rendered.images.length)} 页）`,
            text: `文档名：${doc.name}。请识别以下试卷页面截图中的全部目标题型题目。`,
            images: rendered.images.slice(i, i + 2),
            page: i + 1,
          });
        }
      } else {
        const chunks = chunkText(doc.fullText, 3600);
        chunks.forEach((ck, idx) => {
          jobs.push({
            docName: doc.name,
            label: `${doc.name}（第 ${idx + 1}/${chunks.length} 段）`,
            text: `文档名：${doc.name}\n\n${ck}`,
            images: null,
            page: idx + 1,
          });
        });
      }
    }

    for (let i = 0; i < jobs.length; i++) {
      if (signal?.aborted) throw new Error("已取消解析。");
      const job = jobs[i];
      onProgress?.(`AI 正在深度解析 ${job.label}（进度 ${i + 1}/${jobs.length} · 已提取 ${rawQuestions.length} 题）…`);
      const res = await callAiChunk({ config, systemPrompt, userText: job.text, images: job.images, signal });
      const list = Array.isArray(res?.questions) ? res.questions : [];
      for (const q of list) {
        if (!q || !q.stem || !allowTypes.has(q.type)) continue;
        const sec = splitByChapter && q.section ? String(q.section).trim() : job.docName;
        const setId = getSetId(sec);
        const item = {
          set: setId,
          section: sec,
          no: String(q.no || rawQuestions.length + 1),
          page: job.page,
          type: q.type,
          points: q.type === "单选题" || q.type === "多选题" ? 2 : 1,
          stem: String(q.stem).trim(),
          key: String(q.key || "").trim(),
          explanation: String(q.explanation || "").trim(),
          errata: String(q.errata || "").trim(),
          status: q.status || "核验正确",
          review: "",
        };
        if (q.type === "判断题") {
          item.options = { ...TF_OPTS };
          if (!["正确（√）", "错误（×）"].includes(item.key)) {
            item.key = /[对√✓Tt]/.test(item.key) ? "正确（√）" : "错误（×）";
          }
        } else if (q.type === "单选题" || q.type === "多选题") {
          item.options = q.options && typeof q.options === "object" ? q.options : { A: "", B: "" };
          item.key = [...new Set((item.key.toUpperCase().match(/[A-H]/g) || []))].sort().join("");
          if (!item.key) item.review = "AI 未提取到明确答案，请手动补充。";
        } else if (q.type === "填空题") {
          item.accepted = Array.isArray(q.accepted) && q.accepted.length
            ? q.accepted.map(a => (Array.isArray(a) ? a.map(String) : [String(a)]))
            : buildAcceptedForFill(item.key, 1);
          if (!item.key) item.review = "AI 未提取到填空答案，请手动补充。";
        }
        rawQuestions.push(item);
      }
    }

    return finalizeQuestions(rawQuestions, sets, { dedupe, skippedSubjective: 0 });
  }

  // ==================== 4. 去重、编号与统计 ====================
  function finalizeQuestions(rawQuestions, sets, { dedupe = true, skippedSubjective = 0 } = {}) {
    const seen = new Set();
    const kept = [];
    let removedDupes = 0;

    for (const q of rawQuestions) {
      const fp = q.type + "::" + normStem(q.stem);
      if (dedupe && seen.has(fp)) {
        removedDupes++;
        continue;
      }
      seen.add(fp);
      kept.push(q);
    }

    // 清理空分组并重排连续 ID
    const usedSetIds = [...new Set(kept.map(q => q.set))];
    const finalSets = [];
    const oldToNew = new Map();
    usedSetIds.forEach((oldId, idx) => {
      const orig = sets.find(s => s.id === oldId) || { name: `章节 ${idx + 1}`, sub: "" };
      const newId = idx + 1;
      oldToNew.set(oldId, newId);
      finalSets.push({ id: newId, tag: String(newId).padStart(2, "0"), name: orig.name, sub: orig.sub || "" });
    });

    const perSetCounter = {};
    const questions = kept.map(q => {
      const newSet = oldToNew.get(q.set) || 1;
      perSetCounter[newSet] = (perSetCounter[newSet] || 0) + 1;
      return {
        ...q,
        id: `${newSet}-${perSetCounter[newSet]}`,
        set: newSet,
      };
    });

    return {
      sets: finalSets,
      questions,
      stats: {
        rawTotal: rawQuestions.length,
        finalTotal: questions.length,
        removedDupes,
        skippedSubjective,
        needsReview: questions.filter(q => q.review).length,
      },
    };
  }

  function dedupeQuestionList(questions, sets) {
    return finalizeQuestions(questions, sets, { dedupe: true });
  }

  return {
    TF_OPTS,
    AI_PRESETS,
    extractFile,
    parseByRules,
    parseByAi,
    dedupeQuestionList,
    buildAcceptedForFill,
    normStem,
  };
})();
