"use strict";
/**
 * 知习 · 通用题库生成器 — 文档读取与双引擎解析模块
 * 支持：PDF（pdf.js 文本提取 + 扫描版页面转图）、DOCX（mammoth.js）、TXT/MD/JSON、旧版 DOC 提示
 * 引擎一：零成本本地规则解析（支持单选/多选/判断/填空、行内答案、末尾答案表、丢失对错符号识别、去重）
 * 引擎二：可选 BYOK AI 深度解析（支持 OpenAI 兼容接口 & Google Gemini 原生接口，支持分块流式进度）
 */
window.ZhixiParser = (function () {
  const TF_OPTS = { A: "正确（√）", B: "错误（×）" };
  const BLANK_START = "⟦BLANK:";
  const BLANK_END = "⟧";
  const TF_FALSE_HEAD_RE = /^(?:不正确|不对|错误|错|False|No|[×✗✘✖❌❎\u{1F5F6}FfNn])(?=$|[\s，,。；;:：）)（(\-—])/iu;
  const TF_TRUE_HEAD_RE = /^(?:正确|对|True|Yes|[√✓✔✅⭕☑TtYy])(?=$|[\s，,。；;:：）)（(\-—])/iu;

  if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = "./vendor/pdf.worker.min.js";
  }

  function stripBlankMarkers(s) {
    return String(s || "").replace(/⟦BLANK:([^⟧]*)⟧/g, "$1");
  }

  function normalizeKangxi(s) {
    return String(s || "").replace(/[\u2E80-\u2FDF]/g, ch => ch.normalize("NFKC"));
  }

  function decodeHtmlEntities(s) {
    return String(s || "")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
        try { return String.fromCodePoint(parseInt(hex, 16)); } catch { return ""; }
      })
      .replace(/&#(\d+);/g, (_, dec) => {
        try { return String.fromCodePoint(parseInt(dec, 10)); } catch { return ""; }
      });
  }

  function isLikelyBlankUnderline(text) {
    const t = String(text || "").trim();
    if (!t || t.length > 45 || /[\n\r]/.test(t)) return false;
    if (/^[一二三四五六七八九十]+[、.．]/.test(t)) return false;
    if (/^\d{1,3}[、.．)）]\s*\S{6,}/.test(t)) return false;
    if (/^(?:第[一二三四五六七八九十百\d]+[篇章部节套单元讲]|注意|说明|参考答案|标准答案)/.test(t)) return false;
    return true;
  }

  function htmlToStructuredText(html) {
    let s = String(html || "").replace(/\r\n/g, "\n");
    // 合并 Word 被拆碎的连续相邻下划线标签
    s = s.replace(/<\/u><u>/gi, "");
    s = s.replace(/<u>([\s\S]*?)<\/u>/gi, (_, inner) => {
      const plain = decodeHtmlEntities(inner.replace(/<[^>]+>/g, ""))
        .replace(/\u00a0/g, " ")
        .replace(/\u3000/g, " ");
      const trimmed = plain.trim();
      if (!trimmed) return "（ ）";
      if (!isLikelyBlankUnderline(trimmed)) return plain;
      return `${BLANK_START}${trimmed}${BLANK_END}`;
    });
    s = s
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(?:p|div|h[1-6]|li|tr|blockquote)>/gi, "\n")
      .replace(/<\/(?:td|th)>/gi, "\t")
      .replace(/<[^>]+>/g, "");
    s = decodeHtmlEntities(s);
    return s
      .split("\n")
      .map(line => {
        const t = line.replace(/\u00a0/g, " ").trim();
        // 若整行仅由单个下划线构成（例如整行标题），还原为普通文本
        const whole = t.match(/^⟦BLANK:([^⟧]+)⟧$/);
        if (whole) return whole[1].trim();
        return t;
      })
      .join("\n");
  }

  function mulMat(m1, m2) {
    return [
      m1[0] * m2[0] + m1[2] * m2[1],
      m1[1] * m2[0] + m1[3] * m2[1],
      m1[0] * m2[2] + m1[2] * m2[3],
      m1[1] * m2[2] + m1[3] * m2[3],
      m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
      m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
    ];
  }

  function applyMat(m, x, y) {
    return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  }

  async function extractPdfUnderlines(page, pageWidth) {
    const OPS = window.pdfjsLib?.OPS;
    if (!OPS || typeof page.getOperatorList !== "function") return [];
    try {
      const opList = await page.getOperatorList();
      const paintOps = new Set(
        [OPS.stroke, OPS.closeStroke, OPS.fill, OPS.eoFill, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke].filter(v => v != null)
      );
      const maxW = Math.max(120, pageWidth * 0.58);
      const underlines = [];
      const stack = [];
      let ctm = [1, 0, 0, 1, 0, 0];
      let pending = [];

      const pushIfUnderline = (xs, ys) => {
        if (!xs.length) return;
        const minX = Math.min(...xs), maxX = Math.max(...xs);
        const minY = Math.min(...ys), maxY = Math.max(...ys);
        const w = maxX - minX, h = maxY - minY;
        if (h <= 3.5 && w >= 10 && w < maxW) {
          pending.push({ x1: minX, x2: maxX, y: (minY + maxY) / 2, hasText: false });
        }
      };

      const parseSubOps = (subOps, coords) => {
        let ci = 0;
        let subXs = [], subYs = [], hasCurve = false;
        const flushSub = () => {
          if (!hasCurve && subXs.length >= 2) pushIfUnderline(subXs, subYs);
          subXs = []; subYs = []; hasCurve = false;
        };
        for (const op of subOps) {
          if (op === OPS.moveTo) {
            flushSub();
            const [x, y] = applyMat(ctm, coords[ci++], coords[ci++]);
            subXs.push(x); subYs.push(y);
          } else if (op === OPS.lineTo) {
            const [x, y] = applyMat(ctm, coords[ci++], coords[ci++]);
            subXs.push(x); subYs.push(y);
          } else if (op === OPS.rectangle) {
            flushSub();
            const rx = coords[ci++], ry = coords[ci++], rw = coords[ci++], rh = coords[ci++];
            const p1 = applyMat(ctm, rx, ry);
            const p2 = applyMat(ctm, rx + rw, ry);
            const p3 = applyMat(ctm, rx + rw, ry + rh);
            const p4 = applyMat(ctm, rx, ry + rh);
            pushIfUnderline([p1[0], p2[0], p3[0], p4[0]], [p1[1], p2[1], p3[1], p4[1]]);
          } else if (op === OPS.curveTo) {
            ci += 6; hasCurve = true;
          } else if (op === OPS.curveTo2 || op === OPS.curveTo3) {
            ci += 4; hasCurve = true;
          } else if (op === OPS.closePath) {
            flushSub();
          }
        }
        flushSub();
      };

      for (let i = 0; i < opList.fnArray.length; i++) {
        const fn = opList.fnArray[i];
        const args = opList.argsArray[i];
        if (fn === OPS.save) {
          stack.push(ctm.slice());
        } else if (fn === OPS.restore) {
          if (stack.length) ctm = stack.pop();
        } else if (fn === OPS.transform && Array.isArray(args) && args.length >= 6) {
          ctm = mulMat(ctm, args);
        } else if (fn === OPS.constructPath && Array.isArray(args) && Array.isArray(args[0])) {
          parseSubOps(args[0], args[1] || []);
        } else if (fn === OPS.rectangle && Array.isArray(args) && args.length >= 4) {
          parseSubOps([OPS.rectangle], args);
        } else if (fn === OPS.moveTo && Array.isArray(args) && args.length >= 2) {
          parseSubOps([OPS.moveTo], args);
        } else if (fn === OPS.lineTo && Array.isArray(args) && args.length >= 2) {
          parseSubOps([OPS.lineTo], args);
        } else if (paintOps.has(fn)) {
          if (pending.length) {
            underlines.push(...pending);
            pending = [];
          }
        } else if (fn === OPS.endPath || fn === OPS.clip || fn === OPS.eoClip) {
          pending = [];
        }
      }
      return underlines;
    } catch {
      return [];
    }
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
      const viewport = page.getViewport({ scale: 1 });
      const tc = await page.getTextContent();
      const underlines = await extractPdfUnderlines(page, viewport.width || 595);

      // 按 Y 坐标分行、按 X 坐标排序，并结合矢量下划线标注填空答案
      const lineMap = [];
      for (const item of tc.items) {
        const str = item.str;
        if (!str) continue;
        const ty = item.transform[5];
        const y = Math.round(ty / 4) * 4;
        const x = item.transform[4];
        const tw = Math.max(item.width || 0, 1);
        const x2 = x + tw;
        const fh = Math.hypot(item.transform[2], item.transform[3]) || item.height || 10;

        let uSeg = null;
        if (underlines.length && str.trim()) {
          for (const u of underlines) {
            if (u.y < ty - Math.max(5, fh * 0.45) || u.y > ty + Math.max(2, fh * 0.18)) continue;
            const ov = Math.min(x2, u.x2) - Math.max(x, u.x1);
            if (ov >= Math.min(tw * 0.55, tw - 2) || (x >= u.x1 - 2.5 && x2 <= u.x2 + 2.5)) {
              uSeg = u;
              u.hasText = true;
              break;
            }
          }
        }

        let row = lineMap.find(r => Math.abs(r.y - y) <= 5);
        if (!row) {
          row = { y, rawY: ty, parts: [] };
          lineMap.push(row);
        }
        row.parts.push({ x, x2, fh, str, underlined: !!uSeg, uSeg });
      }

      // 将行内空白下划线（无覆盖文字）还原为空括号，适配 Word 导出 PDF 的空白下划线
      for (const u of underlines) {
        if (u.hasText) continue;
        const uw = u.x2 - u.x1;
        if (uw < 14 || uw > (viewport.width || 595) * 0.42) continue;
        const row = lineMap.find(r => u.y >= r.rawY - 6.5 && u.y <= r.rawY + 3);
        if (!row || !row.parts.length) continue;
        const minRowX = Math.min(...row.parts.map(pt => pt.x));
        const maxRowX = Math.max(...row.parts.map(pt => pt.x2));
        if (u.x2 < minRowX - 90 || u.x1 > maxRowX + 90) continue;
        const overlapsText = row.parts.some(pt => pt.str.trim() && Math.min(pt.x2, u.x2) - Math.max(pt.x, u.x1) > 2);
        if (!overlapsText) {
          row.parts.push({ x: u.x1, x2: u.x2, fh: 10, str: "（ ）", underlined: false, uSeg: null });
        }
      }

      lineMap.sort((a, b) => b.y - a.y);
      const lines = lineMap
        .map(r => {
          r.parts.sort((a, b) => a.x - b.x);
          const tokens = [];
          let i = 0;
          let nonEmptyTotal = 0;
          let underlinedNonEmpty = 0;
          for (const pt of r.parts) {
            if (pt.str.trim()) {
              nonEmptyTotal++;
              if (pt.underlined) underlinedNonEmpty++;
            }
          }
          const wholeLineUnderlined = nonEmptyTotal > 0 && underlinedNonEmpty === nonEmptyTotal;

          while (i < r.parts.length) {
            const pt = r.parts[i];
            if (pt.underlined && !wholeLineUnderlined) {
              let bufStr = pt.str;
              const startX = pt.x;
              let prevX2 = pt.x2;
              const fh = pt.fh || 10;
              let lastSeg = pt.uSeg;
              i++;
              while (i < r.parts.length) {
                const nxt = r.parts[i];
                const sameOrAdj = nxt.underlined && (nxt.uSeg === lastSeg || (lastSeg && nxt.uSeg && nxt.uSeg.x1 - lastSeg.x2 <= 6));
                const bridgeSpace = !nxt.str.trim() && i + 1 < r.parts.length && r.parts[i + 1].underlined && (r.parts[i + 1].uSeg === lastSeg || (lastSeg && r.parts[i + 1].uSeg && r.parts[i + 1].uSeg.x1 - lastSeg.x2 <= 6));
                if (sameOrAdj) {
                  const gap = nxt.x - prevX2;
                  bufStr += (gap > 2.2 ? " " : "") + nxt.str;
                  prevX2 = Math.max(prevX2, nxt.x2);
                  lastSeg = nxt.uSeg;
                  i++;
                } else if (bridgeSpace) {
                  bufStr += " ";
                  prevX2 = Math.max(prevX2, nxt.x2);
                  i++;
                } else {
                  break;
                }
              }
              const trimmed = normalizeKangxi(bufStr).replace(/\s+/g, " ").trim();
              tokens.push({
                x: startX,
                x2: prevX2,
                fh,
                text: isLikelyBlankUnderline(trimmed) ? `${BLANK_START}${trimmed}${BLANK_END}` : trimmed,
              });
            } else {
              tokens.push({ x: pt.x, x2: pt.x2, fh: pt.fh || 10, text: normalizeKangxi(pt.str) });
              i++;
            }
          }

          let lineStr = "";
          let prev = null;
          for (const tk of tokens) {
            if (!tk.text) continue;
            if (prev) {
              const gap = tk.x - prev.x2;
              const refFh = Math.max(prev.fh || 10, tk.fh || 10);
              const needWideGap = gap > Math.max(3, refFh * 0.32);
              const asciiJoin = /[A-Za-z0-9]$/.test(prev.text) && /^[A-Za-z0-9]/.test(tk.text) && gap > Math.max(1.4, refFh * 0.16);
              if ((needWideGap || asciiJoin) && !/\s$/.test(lineStr) && !/^\s/.test(tk.text)) {
                lineStr += " ";
              }
            }
            lineStr += tk.text;
            prev = tk;
          }
          return lineStr.replace(/[ \t]+/g, " ").trim();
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
    let text = "";
    if (typeof window.mammoth.convertToHtml === "function") {
      const res = await window.mammoth.convertToHtml({ arrayBuffer: buf }, { styleMap: ["u => u"] });
      text = htmlToStructuredText(res.value || "");
    } else {
      const res = await window.mammoth.extractRawText({ arrayBuffer: buf });
      text = (res.value || "").replace(/\r\n/g, "\n");
    }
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
    const cleanRest = (raw, isFalse) => {
      let rest = String(raw || "").replace(/^[\s，,。；;:：）)\-—]+/, "").trim();
      if (/^[（(]\s*[√✓✔×✗✘✖\u{1F5F6}对错TF]\s*[）)]$/iu.test(rest)) return "";
      const wrapped = rest.match(/^[（(]\s*(.+?)\s*[）)]$/);
      if (wrapped) rest = wrapped[1].trim();
      if (!rest) return "";
      return isFalse && !rest.startsWith("原卷更正") ? "原卷更正：" + rest : rest;
    };
    const fm = t.match(TF_FALSE_HEAD_RE);
    if (fm) return { key: "错误（×）", note: cleanRest(t.slice(fm[0].length), true) };
    const tm = t.match(TF_TRUE_HEAD_RE);
    if (tm) return { key: "正确（√）", note: cleanRest(t.slice(tm[0].length), false) };
    // 适配管理学 PDF：丢失 × 符号，以逗号 + 更正文字开头
    if (/^[,，]\s*\S/.test(t)) return { key: "错误（×）", note: "原卷更正：" + t.replace(/^[,，\s]+/, "").trim() };
    return { key: "", note: t };
  }

  function parseChoiceAnswer(ansText, options) {
    let t = String(ansText || "").trim();
    if (!t) return { key: "", note: "" };
    t = t.replace(/^(?:选|答案|答)\s*[:：]?\s*/, "");
    const leadRe = /^(?:(?:[A-H]{1,8}(?![A-Za-z])|[①-⑧]|[(（][1-8][)）])(?:\s*[、,，;；/]\s*|\s+)?)+/;
    let lm = t.match(leadRe);
    if (!lm && /^[a-h\s、,，;；/]+$/i.test(t)) {
      t = t.toUpperCase();
      lm = t.match(leadRe);
    }
    const headRaw = lm ? lm[0] : "";
    let head = headRaw
      .replace(/[①②③④⑤⑥⑦⑧]/g, ch => normalizeOptionLetter(ch))
      .replace(/[(（]([1-8])[)）]/g, (_, d) => normalizeOptionLetter(d));
    const letters = [...new Set((head.toUpperCase().match(/[A-H]/g) || []))].filter(l => !options || options[l]);
    if (!letters.length) return { key: "", note: t };
    const key = letters.sort().join("");
    const extra = t.slice(headRaw.length).replace(/^[\s,，。.、；;:：]+/, "").trim();
    const note = extra && (!options || !Object.values(options).includes(extra)) ? extra : "";
    return { key, note };
  }

  function buildAcceptedForFill(ansText, blankCount, explicitList) {
    let list;
    if (Array.isArray(explicitList) && explicitList.length) {
      list = explicitList.map(s => String(s || "").trim()).filter(Boolean);
    } else {
      const raw = String(ansText || "").trim();
      if (!raw) return Array.from({ length: Math.max(1, blankCount) }, () => [""]);
      const parts = raw.split(/[；;]/).map(s => s.trim()).filter(Boolean);
      if (parts.length === 1 && blankCount > 1) {
        const alt = raw.split(/[、,，]/).map(s => s.trim()).filter(Boolean);
        list = alt.length === blankCount ? alt : parts;
      } else {
        list = parts.length ? parts : [raw];
      }
    }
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

  function extractInlineChoice(stem, options) {
    // 1. 匹配括号内单选/多选答案（支持 A / AC / A、C / A, B, D / 选D / ①③ / （ ⟦BLANK:A⟧ ））
    const parenRe = /[（(]\s*(?:⟦BLANK:\s*)?(?:(?:选|答案|答)\s*[:：]?\s*)?([A-H①-⑧](?:[\s、,，;；/]*[A-H①-⑧])*)\s*(?:⟧)?\s*[）)]/g;
    const candidates = [];
    let m;
    while ((m = parenRe.exec(stem)) !== null) {
      const ca = parseChoiceAnswer(m[1], options);
      const rawCount = (m[1].match(/[A-H①-⑧]/g) || []).length;
      if (ca.key && ca.key.length === rawCount) {
        candidates.push({ full: m[0], index: m.index, key: ca.key, hasMarker: m[0].includes(BLANK_START) || /[（(][\s\u3000]+/.test(m[0]) });
      }
    }
    if (candidates.length) {
      // 优先选择带下划线/留白标记的，否则取最后一个匹配括号
      const picked = candidates.find(c => c.hasMarker) || candidates[candidates.length - 1];
      const nextStem = stem.slice(0, picked.index) + "（ ）" + stem.slice(picked.index + picked.full.length);
      return { ansRaw: picked.key, stem: nextStem };
    }
    // 2. 匹配无括号但直接写在下划线/横线上的选项字母（如 "___D___" 或 "⟦BLANK:A、C⟧"）
    const blankRe = /(?:⟦BLANK:\s*([A-H①-⑧](?:[\s、,，;；/]+[A-H①-⑧])*|[A-H]{2,8})\s*⟧|_{2,}\s*([A-H①-⑧](?:[\s、,，;；/]+[A-H①-⑧])*|[A-H]{2,8})\s*_{2,})/g;
    const bCands = [];
    while ((m = blankRe.exec(stem)) !== null) {
      const token = m[1] || m[2];
      const ca = parseChoiceAnswer(token, options);
      const rawCount = (token.match(/[A-H①-⑧]/g) || []).length;
      if (ca.key && ca.key.length === rawCount) {
        bCands.push({ full: m[0], index: m.index, key: ca.key });
      }
    }
    if (bCands.length) {
      const picked = bCands[bCands.length - 1];
      const nextStem = stem.slice(0, picked.index) + "（ ）" + stem.slice(picked.index + picked.full.length);
      return { ansRaw: picked.key, stem: nextStem };
    }
    return null;
  }

  function extractInlineTf(stem, rawType) {
    if (rawType === "填空题") return null;
    const tryInner = (rawInner) => {
      const inner = stripBlankMarkers(rawInner).trim();
      if (!inner || inner.length > 48) return null;
      if (TF_FALSE_HEAD_RE.test(inner) || TF_TRUE_HEAD_RE.test(inner)) return inner;
      return null;
    };
    // 1. 句末括号（允许紧跟句号），如 "（√）"、"（正确）"、"（×，应为计划职能）。"
    const endM = stem.match(/([（(]\s*([^（）()\n]+?)\s*[）)])(\s*[。.]?\s*)$/);
    if (endM) {
      const ok = tryInner(endM[2]);
      if (ok) {
        const nextStem = stem.slice(0, endM.index) + "（ ）" + (endM[3] || "").trim();
        return { ansRaw: ok, stem: nextStem.trim() };
      }
    }
    // 2. 句首括号，如 "（√）SRAM 不需要动态刷新。"
    const startM = stem.match(/^(\s*[（(]\s*([^（）()\n]+?)\s*[）)])/);
    if (startM) {
      const ok = tryInner(startM[2]);
      if (ok) {
        const nextStem = "（ ）" + stem.slice(startM[1].length);
        return { ansRaw: ok, stem: nextStem.trim() };
      }
    }
    // 3. 句首或句末下划线/横线上的纯对错符号（如 "___√___" / "⟦BLANK:×⟧"）
    const endBlankM = stem.match(/(?:⟦BLANK:\s*([^⟧]+?)\s*⟧|_{2,}\s*([^_\n]+?)\s*_{2,})(\s*[。.]?\s*)$/);
    if (endBlankM) {
      const ok = tryInner(endBlankM[1] || endBlankM[2]);
      if (ok) {
        const nextStem = stem.slice(0, endBlankM.index) + "（ ）" + (endBlankM[3] || "").trim();
        return { ansRaw: ok, stem: nextStem.trim() };
      }
    }
    return null;
  }

  function isLikelyAnnotationParen(inner, matchIndex, hasSpacePad) {
    const t = String(inner || "").trim();
    if (!t || t.length > 34) return true;
    if (/[。？！?]/.test(t)) return true;
    if ((t.match(/[，,]/g) || []).length >= 2) return true;
    // 题首序号如 "（1）..."、"（一）..."
    if (matchIndex <= 4 && /^(?:\d+|[一二三四五六七八九十]+|[a-z])$/i.test(t)) return true;
    // 分值/题型标签
    if (/^(?:每空\s*)?\d+(?:\.\d+)?\s*分$/.test(t) || /^共\s*\d+\s*[分空题]$/.test(t)) return true;
    if (/^(?:单选|多选|不定项|判断|填空|选做|可选|必答)$/.test(t)) return true;
    // 明确注释前缀
    if (/^(?:注|提示|说明|备注|单位|参考|参见|详见|见图|见表|如图|见教材|来源|出处)\s*[:：]/.test(t)) return true;
    if (!hasSpacePad && /^(?:例如|比如|即|又称|亦称|俗称|简称|全称|原称|英文|英语|以下简称)/.test(t)) return true;
    return false;
  }

  const SUBJECTIVE_START_RE = /^(?:简述|论述|试述|试论|阐述|分析|说明|比较|对比|计算|画[出图]?|绘[制出]?|编写|设计|解释|名词解释|什么是|何谓|为什么|如何|怎样|请写出|请简述|请分析|谈谈|举例说明)/;

  function extractInlineFill(stem, rawType) {
    // 通道 1：显式下划线标记 ⟦BLANK:...⟧ 与横线包裹答案 ___答案___ / _答案_（从左到右单次扫描保序）
    const explicitRe = /[（(]\s*⟦BLANK:([^⟧]+)⟧\s*[）)]|⟦BLANK:([^⟧]+)⟧|(^|[^A-Za-z0-9_])(?:_{2,}\s*([^_\n。？！?]{1,40}?)\s*_{2,}|_\s*([^_\n。？！?]{1,30}?)\s*_)(?=$|[^A-Za-z0-9_])/g;
    const explicitAns = [];
    const replacedExplicit = stem.replace(explicitRe, (full, b1, b2, prefix, u2, u1) => {
      const val = (b1 || b2 || u2 || u1 || "").trim();
      if (!val || /^_+$/.test(val)) return full;
      explicitAns.push(val);
      return (prefix || "") + "（ ）";
    });
    if (explicitAns.length) {
      return { answers: explicitAns, stem: replacedExplicit };
    }

    // 若题干里已经有空括号或空横线（说明是未填答案的空白题），不要误把旁注括号当成答案
    if (/[（(][\s\u3000]*[）)]|_{3,}/.test(stem)) return null;

    // 通道 2：括号内嵌填空答案（以简述/论述/分析等主观问句开头的题绝不当作内嵌填空）
    const isExplicitFill = rawType === "填空题";
    if (SUBJECTIVE_START_RE.test(stem.trim())) return null;

    const parenRe = /([（(])([^（）()\n]+)([）)])/g;
    const matches = [];
    let m;
    while ((m = parenRe.exec(stem)) !== null) {
      const rawInside = m[2];
      const trimmed = rawInside.trim();
      if (!trimmed) continue;
      const hasSpacePad = /^[\s\u3000]+/.test(rawInside) && /[\s\u3000]+$/.test(rawInside);
      if (isLikelyAnnotationParen(trimmed, m.index, hasSpacePad)) continue;
      matches.push({ index: m.index, len: m[0].length, val: trimmed, hasSpacePad });
    }
    if (!matches.length) return null;

    if (!isExplicitFill) {
      const anySpacePad = matches.some(x => x.hasSpacePad);
      const endsWithQ = /[？?]\s*$/.test(stem.trim());
      const declarativeClue = /(?:是|为|有|由|指|称[为作]|分[为成]|包括|包含|等于|采用|位于|属于|表示|决定|组成|构成)\s*[（(]/.test(stem);
      // 无“填空题”标题时：若带留白括号、或 >=2 个空、或典型陈述填空句式且非问句，才认定为内嵌填空
      if (!anySpacePad && !(matches.length >= 2 && !endsWithQ) && !(declarativeClue && !endsWithQ)) {
        return null;
      }
      // 若无标题且含留白括号，优先只取留白括号（避免把同句里的紧贴旁注也扣掉）
      if (anySpacePad && matches.some(x => !x.hasSpacePad)) {
        const paddedOnly = matches.filter(x => x.hasSpacePad);
        matches.length = 0;
        matches.push(...paddedOnly);
      }
    }

    let out = "";
    let cursor = 0;
    const answers = [];
    for (const item of matches) {
      out += stem.slice(cursor, item.index) + "（ ）";
      cursor = item.index + item.len;
      answers.push(item.val);
    }
    out += stem.slice(cursor);
    return { answers, stem: out };
  }

  function parseEndAnswerKey(text) {
    // 识别文末集中答案块（如 "参考答案\n1.A 2.B 3.C"）
    const idx = text.search(/\n(?:参考答案|标准答案|附[：:]?\s*答案|答案汇总)\s*\n/);
    if (idx < 0 || idx < text.length * 0.55) return {};
    const tail = text.slice(idx);
    const map = {};
    const re = /(\d{1,3})\s*[、.．)）:：]\s*([A-H](?:[、,，]?[A-H]){0,5}|正确|错误|[√✓✔✅×✗✘✖❌\u{1F5F6}对错TF])/giu;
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
        if (options) {
          for (const k of Object.keys(options)) options[k] = stripBlankMarkers(options[k]);
        }
        let ansRaw = stripBlankMarkers(q.ansRaw);
        let inlineFillAnswers = null;
        let inferredTf = false;

        // 1. 尝试从题干括号 / 下划线 / 横线中提取已填好的行内答案
        if (!ansRaw) {
          if (options) {
            const ic = extractInlineChoice(stem, options);
            if (ic) {
              ansRaw = ic.ansRaw;
              stem = ic.stem;
            }
          } else {
            const itf = extractInlineTf(stem, q.rawType);
            if (itf) {
              ansRaw = itf.ansRaw;
              stem = itf.stem;
              inferredTf = true;
            } else {
              const ifill = extractInlineFill(stem, q.rawType);
              if (ifill) {
                inlineFillAnswers = ifill.answers;
                ansRaw = ifill.answers.join("；");
                stem = ifill.stem;
              }
            }
          }
        } else if (!options && q.rawType === "填空题" && !/[（(][\s\u3000]*[）)]|_{3,}/.test(stem) && stem.includes(BLANK_START)) {
          // 既有独立答案行、题干下划线里也填着答案时，将下划线位置挖空避免泄题
          stem = stem.replace(/[（(]\s*⟦BLANK:[^⟧]+⟧\s*[）)]|⟦BLANK:[^⟧]+⟧/g, "（ ）");
        }

        // 兜底清除未作为填空处理的下划线标记（例如选择题题干里的强调词 "<u>不正确</u>"）
        stem = stripBlankMarkers(stem);
        if (!ansRaw && endKeyMap[q.no]) ansRaw = endKeyMap[q.no];

        // 推断题型
        let qType = q.rawType;
        if (options) {
          const ca = parseChoiceAnswer(ansRaw, options);
          if (qType === "多选题" || ca.key.length >= 2) qType = "多选题";
          else qType = "单选题";
        } else if (inlineFillAnswers) {
          qType = "填空题";
        } else if (
          qType !== "填空题" &&
          (inferredTf ||
            qType === "判断题" ||
            TF_FALSE_HEAD_RE.test(ansRaw) ||
            TF_TRUE_HEAD_RE.test(ansRaw) ||
            /^[,，]\s*\S/.test(ansRaw) ||
            (q.hasAnsMarker && !ansRaw && !/[（(][\s\u3000]*[）)].*[（(][\s\u3000]*[）)]/.test(stem)))
        ) {
          qType = "判断题";
        } else if (
          (qType === "填空题" && (!SUBJECTIVE_START_RE.test(stem.trim()) || !!ansRaw || /[（(][\s\u3000]*[）)]|_{3,}/.test(stem))) ||
          /[（(][\s\u3000]*[）)]|_{3,}/.test(stem)
        ) {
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
        if (q.expLines.length) expParts.push(stripBlankMarkers(q.expLines.join("\n")));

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
          const blanks = (stem.match(/[（(][\s\u3000]*[）)]|_{3,}/g) || []).length || 1;
          item.key = ansRaw || "";
          item.accepted = buildAcceptedForFill(ansRaw, blanks, inlineFillAnswers);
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
          // 其他一级中文大标题（如 "五、综合训练"）重置上一段的题型上下文，避免串台
          if (/^[一二三四五六七八九十]+[、.．]\s*[^\s。？！?，,；;]{2,18}$/.test(line) && !(curQ && curQ.inExp)) {
            flushQ();
            curType = "";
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
2. 若原文中答案已经直接填在括号内（如“下列说法正确的是（A）”、“（×，应为xxx）”、“8086是（16）位计算机”）或下划线/横线上（原文已用 ⟦BLANK:答案⟧ 或 ___答案___ 标出），必须把答案提取到 key / accepted 中，并把 stem 题干里对应位置挖空为“（ ）”，绝不能把答案残留在题干中！
3. 保证 JSON 合法可被 JSON.parse 解析。`;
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
          stem: q.type === "填空题"
            ? String(q.stem).trim().replace(/[（(]\s*⟦BLANK:[^⟧]+⟧\s*[）)]|⟦BLANK:[^⟧]+⟧/g, "（ ）")
            : stripBlankMarkers(String(q.stem).trim()),
          key: stripBlankMarkers(String(q.key || "").trim()),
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
