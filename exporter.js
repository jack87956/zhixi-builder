"use strict";
/**
 * 知习 · 通用题库生成器 — 单文件独立刷题网站导出器
 * 一键导出 100% 自包含的 HTML 文件：双击离线即用，也可直接拖入 Vercel Drop / Netlify Drop / GitHub Pages 上线！
 */
window.ZhixiExporter = (function () {
  const MARK_SVG_DATA = "data:image/svg+xml;utf8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect width="36" height="36" rx="9" fill="#2457d8"/><path d="M18 9 27 13.5 18 18 9 13.5Z M9 13.5v9L18 27v-9 M27 13.5v9L18 27" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/></svg>'
  );

  function safeJsonForHtml(obj) {
    return JSON.stringify(obj).replace(/<\//g, "<\\/");
  }

  function buildStandaloneHtml(course) {
    const payload = {
      title: course.title || "我的复习题库",
      subtitle: course.subtitle || "期末复习题库",
      storageKey: "zhixi.export." + (course.id || Date.now()),
      sets: course.sets || [],
      exam: course.exam || { single: 20, singlePts: 2, multi: 0, multiPts: 2, tf: 20, tfPts: 1, fill: 0, fillPts: 1, minutes: 45 },
      questions: course.questions || [],
    };

    const standaloneCss = `*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:#f7f9fc;color:#172b46;font:15px/1.65 "Inter","Microsoft YaHei","PingFang SC",Arial,sans-serif;letter-spacing:.01em}button,input,select{font:inherit;color:inherit}button,a,select{touch-action:manipulation}a{color:inherit;text-decoration:none}button,.btn,select{cursor:pointer}button,.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:42px;padding:8px 16px;border:1px solid #d7e0ea;border-radius:9px;background:white;font-weight:600}button:hover,.btn:hover{border-color:#819fd6;background:#f1f5ff}button:disabled{opacity:.48;cursor:default}.primary,.primary:hover{background:#2457d8;color:white;border-color:#2457d8}.primary:hover{background:#1a46b6}:focus-visible{outline:3px solid #4679e8;outline-offset:3px}header{background:white;border-bottom:1px solid #dfe5ee}.headwrap,main,footer{width:min(1100px,calc(100% - 48px));margin:auto}.headwrap{display:flex;align-items:center;min-height:70px;gap:14px}.brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:22px}.brand-sub{border-left:1px solid #d8e1ed;padding-left:14px;font-size:13px;color:#60718a}.headwrap nav{display:flex;align-self:stretch;gap:24px;margin-left:auto}.headwrap nav a{display:grid;place-items:center;position:relative;font-weight:600;color:#58677e;font-size:14px}.headwrap nav a.on{color:#2055ce}.headwrap nav a.on:after{content:"";position:absolute;bottom:0;left:0;right:0;height:3px;border-radius:4px;background:#285cde}.device{display:flex;align-items:center;gap:7px;margin-left:18px;padding-left:18px;border-left:1px solid #dce3ec;color:#526477;font-size:12px}.device i{width:7px;height:7px;border-radius:100%;background:#278774}main{padding:28px 0 42px;min-height:72vh}.hero{position:relative;overflow:hidden;border:1px solid #cbdaf0;border-radius:17px;background:linear-gradient(115deg,#f2f6ff,#ebf2ff 55%,#dceaff);padding:32px 36px}.hero h1{font-size:clamp(26px,4vw,42px);letter-spacing:-.04em;line-height:1.25;margin:10px 0 8px;color:#142c51}.eyebrow{font-weight:700;font-size:13px;color:#315791;display:flex;align-items:center;gap:8px}.meta,.muted,small{color:#5b6d83}.buttons{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.ico{display:inline-block;vertical-align:middle;width:19px;height:19px;flex-shrink:0;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}.stats{margin-top:16px;display:grid;grid-template-columns:repeat(4,1fr);padding:18px 0;background:white;border:1px solid #dce4ee;border-radius:14px}.stat{padding:0 24px;border-right:1px solid #e3e9f0}.stat:last-child{border:0}.statlabel{display:flex;gap:7px;align-items:center;color:#5b6d83;font-size:13px}.stat strong{font-size:28px;line-height:1.35;font-variant-numeric:tabular-nums}.sectionhead{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:26px 0 12px}.modes,.paper-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.mode,.paper-card{padding:18px;border:1px solid #dbe3ee;border-radius:13px;background:white;display:block;position:relative}.mode:hover,.paper-card:hover{border-color:#90afeb;background:#f7faff}.paper-card{display:flex;align-items:center;gap:14px}.paper-tag{font:700 17px/1.4 Consolas,monospace;color:#2457d8;background:#edf3ff;border:1px solid #cbdaf0;padding:6px 10px;border-radius:8px;flex-shrink:0}.paper-body{flex:1;min-width:0}.paper-body h3{margin:0 0 4px;font-size:16px}.tileicon{width:38px;height:38px;display:inline-grid;place-items:center;border-radius:11px;background:#ebf1ff;color:#315fd3;margin-bottom:12px}.t3{background:#fff3e5;color:#a4691c}.mode .arrow{position:absolute;top:20px;right:16px;color:#71829b}.trail{display:inline-block;color:#5b6f8f;margin:0 0 14px;font-size:13px}.panel,.quiz{background:white;border:1px solid #dbe3ed;border-radius:16px;padding:26px}.screen{max-width:860px;margin:auto}.screen h1{font-size:28px;margin:0 0 8px}.filters{display:flex;flex-wrap:wrap;align-items:end;gap:14px;margin:18px 0}.filters label{display:grid;gap:5px;font-size:13px;color:#4f6079}.filters select,.fill{background:white;border:1px solid #cbd6e3;border-radius:8px;min-height:42px;padding:8px 12px}.fill{display:block;width:100%;margin:4px 0 12px;font-size:15px}.practice-setup{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:12px}.mode-switch{display:inline-flex;gap:8px}.mode-opt.chosen{border-color:#2457d8;background:#edf3ff;color:#1d4ed8;box-shadow:inset 0 0 0 1px #2457d8}.quizhead,.subhead,.paper-nav,.bank-bar{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px}.progress{height:5px;background:#e6edf7;border-radius:5px;margin:12px 0 20px;overflow:hidden}.progress i{height:100%;display:block;background:#3268e9}.stamp{display:inline-flex;color:#2b58b8;background:#edf3ff;font-size:12px;border-radius:6px;padding:3px 9px;font-weight:600}.quiz h2{font-size:clamp(19px,2.5vw,24px);line-height:1.55;margin:16px 0;overflow-wrap:anywhere}.option{display:flex;justify-content:flex-start;gap:14px;width:100%;text-align:left;min-height:50px;border-radius:10px;margin:9px 0;font-weight:500}.letter{display:inline-grid;place-items:center;border:1px solid #d6dfec;width:27px;height:27px;border-radius:7px;font:600 14px Arial;flex-shrink:0}.chosen{border-color:#3467d9;background:#edf3ff}.chosen .letter{background:#3467d9;color:white;border-color:transparent}.option.good,.q-opt.good{background:#edf8f1;border-color:#6ca98c;color:#145c39}.option.bad,.q-opt.bad{background:#fcf0ee;border-color:#d9958a;color:#952b30}.option:disabled{opacity:1}.optmark{margin-left:auto;font-size:12px;font-weight:600;white-space:nowrap}.feedback,.info{border-left:3px solid #477bd9;border-radius:6px;background:#f2f6ff;padding:13px 16px;margin:16px 0}.feedback.correct,.sheet .correct,.report-row summary.correct{color:#145c39;background:#e9f6ee;border-color:#83bc98}.feedback.incorrect,.sheet .incorrect,.report-row summary.incorrect{color:#952b30;background:#fceeed;border-color:#dca1a1}.feedback.unanswered{background:#f6f8fb;border-color:#c9d3df}.quizfoot{margin-top:18px;padding-top:16px;border-top:1px solid #e3e9f1;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.source{font-size:12px;color:#62758a}.favorite[aria-pressed=true]{color:#a3610a;background:#fff7e4}.q-card{background:white;border:1px solid #dce4ee;border-radius:14px;padding:18px 20px;margin-top:14px}.q-head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px}.q-stem{font-size:16px;line-height:1.6;margin:0 0 12px}.q-options,.q-blanks{display:grid;gap:8px;margin:10px 0}.q-opt{display:flex;align-items:flex-start;gap:12px;padding:10px 14px;border:1px solid #dce4ee;border-radius:9px;background:#fafbfc;font-size:14px}.q-ans-box{margin-top:12px;padding:12px 16px;background:#f3f7fd;border-left:3px solid #2457d8;border-radius:6px;font-size:13px}.correct-text,.text-good{color:#145c39;font-weight:700}.text-bad{color:#952b30;font-weight:600}.misses{font-size:12px;font-weight:600;color:#952b30;background:#fceeed;border:1px solid #dca1a1;border-radius:999px;padding:2px 9px}.status-badge{font-size:12px;font-weight:600;border-radius:999px;padding:2px 9px}.status-badge.solved{color:#145c39;background:#edf8f1;border:1px solid #7bc49b}.badge-errata{color:#952b30;background:#fdf0ee;border:1px solid #e59991}.exp-block{margin-top:8px;padding-top:8px;border-top:1px dashed #d3dfef}.exp-block p{margin:3px 0;color:#2c4364}.q-code{margin:10px 0;padding:12px 15px;background:#f5f8fd;border:1px solid #dbe4f0;border-radius:9px;font:14px/1.6 Consolas,monospace;overflow-x:auto;white-space:pre}.ov{text-decoration:overline}.sheet{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.sheet button{font-size:13px;padding:4px;min-width:44px}.sheet .done{background:#e9f0ff}.sheet .here{outline:2px solid #467bdc}.score{color:#2359cf;font-size:46px;font-weight:800}.time{font-variant-numeric:tabular-nums;font-weight:700;color:#254f9f}.seg{display:flex;gap:6px}.seg button{min-height:36px;padding:5px 12px;font-size:13px}.seg button[aria-pressed=true]{background:#2457d8;color:white;border-color:#2457d8}.review.only-wrong .report-row:not(.incorrect){display:none}.nowrong{display:none}.review.only-wrong .nowrong{display:block}.review .report-row.incorrect~.nowrong{display:none}.report-row{margin-top:6px}.report-row summary{border-radius:8px;cursor:pointer;font-weight:600;padding:10px}.row{width:100%;border:0;border-bottom:1px solid #e1e8f0;text-align:left;display:flex;justify-content:space-between;align-items:center;padding:12px 4px;border-radius:0}.empty{text-align:center;padding:28px 6px}footer{border-top:1px solid #dce4ef;padding:18px 0 24px;display:flex;justify-content:space-between;align-items:center;color:#6a798e;font-size:12px}footer button{font-size:12px;background:none;border:0;color:#60728b}dialog{max-width:min(420px,92vw);border:1px solid #d4dfec;border-radius:16px;padding:24px}dialog::backdrop{background:#12254466}dialog .buttons{justify-content:flex-end}#notice:not(:empty){position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:9;background:#203954;color:white;padding:10px 18px;border-radius:8px}@media(max-width:640px){.headwrap,main,footer{width:calc(100% - 28px)}.brand-sub,.device{display:none}.stats{grid-template-columns:repeat(2,1fr);padding:0}.stat{padding:12px 14px;border-bottom:1px solid #e3e9f0}.modes,.paper-grid{grid-template-columns:1fr}.panel,.quiz{padding:16px}}`;

    const standaloneJs = `"use strict";
const DATA = JSON.parse(document.getElementById("zhixi-data").textContent);
const main = document.querySelector("main");
const key = DATA.storageKey;
const SETS = DATA.sets;
const setMap = Object.fromEntries(SETS.map(s=>[s.id,s]));
const db = DATA.questions;
const byId = Object.fromEntries(db.map(q=>[q.id,q]));
const types = ["单选题","多选题","判断题","填空题"].filter(t=>db.some(q=>q.type===t));
const modeTitles = {order:"顺序练习",random:"随机练习",wrong:"错题重练",saved:"收藏练习",exam:"模拟测试"};
const icons = {
 book:'<path d="M3 5q4-2 9 1 5-3 9-1v14q-4-2-9 1-5-3-9-1zM12 6v14"/>',
 layers:'<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
 list:'<path d="M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1"/>',
 shuffle:'<path d="M3 6h3c4 0 8 12 12 12h3m-3-3 3 3-3 3M3 18h3c1.5 0 3-2 4-4m4-5c2-3 3-3 7-3m-3-3 3 3-3 3"/>',
 clock:'<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
 error:'<path d="M5 4h14v16H5zM8 4v16m3-11 5 5m0-5-5 5"/>',
 star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>',
 arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',right:'<path d="m9 6 6 6-6 6"/>',
 check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',chart:'<path d="M4 19h16M6 15v-4m5 4V6m5 9V9"/>',
 pen:'<path d="m4 16 12-12 4 4L8 20l-5 1zM14 6l4 4"/>'
};
const ico = n => '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24">'+icons[n]+'</svg>';
const esc = v => String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt = v => esc(v).replace(/~([^~]+)~/g,'<span class="ov">$1</span>');
const pad = n => String(n).padStart(2,"0");
const paper = n => setMap[n]?.name || ("章节 "+pad(n));
const source = q => (q.section||paper(q.set))+(q.page?" · 第 "+q.page+" 页":"")+(q.no?" · 题 "+q.no:"");
const renderCode = q => q.code ? '<pre class="q-code"><code>'+esc(q.code)+'</code></pre>' : '';
const renderExp = q => {
 const p=[];
 if(q.errata) p.push('<p style="color:#952b30"><strong>勘误说明：</strong>'+fmt(q.errata)+'</p>');
 if(q.explanation) p.push('<p><strong>考点解析：</strong>'+fmt(q.explanation)+'</p>');
 return p.length ? '<div class="exp-block">'+p.join("")+'</div>' : '';
};
const initial = () => ({records:{},stars:{},practice:null,exam:null,reports:[]});
let state = initial(), route = "", params = new URLSearchParams(), filterSet = "", filterType = "", noteTimer;
function readStore(){try{const v=JSON.parse(localStorage.getItem(key)||"null");return v?.records?{...initial(),...v}:initial();}catch{return initial();}}
function persist(){try{localStorage.setItem(key,JSON.stringify(state));}catch{}}
function notify(m){const n=document.querySelector("#notice");n.textContent=m;clearTimeout(noteTimer);noteTimer=setTimeout(()=>n.textContent="",3500);}
function ask(t,m,l,fn){const d=document.querySelector("dialog");document.querySelector("#dialog-title").textContent=t;document.querySelector("#dialog-msg").textContent=m;document.querySelector("#confirm-ok").textContent=l;d.returnValue="";d.onclose=()=>{if(d.returnValue==="yes")fn();};d.showModal();}
function go(p){if(location.hash==="#"+p)render();else location.hash=p;}
function routeChange(){const [n,s=""]=(location.hash.slice(1)||"home").split("?");route=n;params=new URLSearchParams(s);filterSet=params.get("set")||"";filterType=params.get("type")||"";render();window.scrollTo(0,0);}
function shell(t,b){return '<section class="screen"><a class="trail" href="#home">‹ 学习总览</a><div class="panel"><h1>'+t+'</h1>'+b+'</div></section>';}
function btn(a,l,c="",e=""){return '<button type="button" data-act="'+a+'" class="'+c+'" '+e+'>'+l+'</button>';}
function opt(v,l,cur){return '<option value="'+esc(v)+'"'+(String(v)===String(cur)?" selected":"")+'>'+esc(l)+'</option>';}
function normalized(v){return String(v??"").normalize("NFKC").trim().replace(/[～~—–\-]+/g,"~").replace(/[，、]/g,",").replace(/\\s+/g," ").toLowerCase();}
function matchBlank(q,i,v){const u=normalized(v),uc=u.replace(/\\s+/g,"");if(!u)return false;return (q.accepted?.[i]||[]).some(a=>normalized(a)===u||normalized(a).replace(/\\s+/g,"")===uc);}
function grade(q,ans=[]){if(!ans?.length)return false;if(q.type==="填空题")return (q.accepted||[]).every((_,i)=>matchBlank(q,i,ans[i]));if(q.type==="判断题")return q.options[ans[0]]===q.key;return [...ans].sort().join("")===q.key;}
function full(q,ans){return q.type==="填空题"?(q.accepted||[]).every((_,i)=>ans?.[i]?.trim()):Boolean(ans?.length);}
function correctLabels(q){return q.type==="判断题"?Object.keys(q.options).filter(k=>q.options[k]===q.key):String(q.key||"").split("");}
function readable(q,ans){if(!ans?.some(v=>String(v).trim()))return "未作答";return q.type==="填空题"?ans.map(v=>v||"（空）").join(" / "):ans.map(k=>k+"．"+(q.options?.[k]||"")).join("　");}
function correctText(q){return q.type==="填空题"?q.key:readable(q,correctLabels(q));}
function record(q,ans){if(!full(q,ans))return;const ok=grade(q,ans),old=state.records[q.id]||{tries:0,hits:0,misses:0};old.tries++;if(ok)old.hits++;else{old.misses++;old.wrong=true;}old.last=ans;state.records[q.id]=old;}
const statusLabels={correct:"正确",incorrect:"错误",unanswered:"未答",done:"已作答",draft:"未提交"};
function resultStatus(q,ans){if(!full(q,ans))return "unanswered";return grade(q,ans)?"correct":"incorrect";}
function examCfg(){
 const e=DATA.exam||{};
 const avail=t=>db.filter(q=>q.type===t).length;
 const s=Math.min(e.single||0,avail("单选题")),m=Math.min(e.multi||0,avail("多选题")),tf=Math.min(e.tf||0,avail("判断题")),f=Math.min(e.fill||0,avail("填空题"));
 const pts={"单选题":e.singlePts||2,"多选题":e.multiPts||2,"判断题":e.tfPts||1,"填空题":e.fillPts||1};
 const total=s+m+tf+f,max=s*pts["单选题"]+m*pts["多选题"]+tf*pts["判断题"]+f*pts["填空题"];
 return {s,m,tf,f,pts,total,max,minutes:e.minutes||45};
}
function shuffled(a){const r=a.slice();for(let i=r.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[r[i],r[j]]=[r[j],r[i]];}return r;}
function examQuestions(){
 const c=examCfg();
 return [
  ...shuffled(db.filter(q=>q.type==="单选题")).slice(0,c.s),
  ...shuffled(db.filter(q=>q.type==="多选题")).slice(0,c.m),
  ...shuffled(db.filter(q=>q.type==="填空题")).slice(0,c.f),
  ...shuffled(db.filter(q=>q.type==="判断题")).slice(0,c.tf),
 ];
}
function home(){
 const t=Object.values(state.records).reduce((a,v)=>({hits:a.hits+v.hits,misses:a.misses+v.misses}),{hits:0,misses:0});
 const done=Object.keys(state.records).length, wrong=Object.values(state.records).filter(v=>v.wrong).length;
 const c=examCfg();
 const heroAct='<a class="btn primary" href="'+(state.practice?'#practice':'#train')+'">'+ico("pen")+(state.practice?'继续练习':'开始练习')+' '+ico("arrow")+'</a>';
 return '<section class="hero"><div class="eyebrow">'+ico("book")+esc(DATA.subtitle)+'</div><h1>'+esc(DATA.title)+'</h1><p class="meta">'+SETS.length+' 个分组　/　'+db.length+' 道精题　/　'+types.length+' 种题型</p><div class="buttons">'+heroAct+(c.total?'<a class="btn" href="#exam">'+ico("clock")+(state.exam?"继续测试":"模拟测试")+'</a>':"")+'</div></section><section class="stats"><div class="stat"><span class="statlabel">'+ico("layers")+'题库总量</span><strong>'+db.length+'</strong><small> 题</small></div><div class="stat"><span class="statlabel">'+ico("check")+'已练题目</span><strong>'+done+'</strong><small> 题</small></div><div class="stat"><span class="statlabel">'+ico("chart")+'累计正确率</span><strong>'+(t.hits+t.misses?Math.round(100*t.hits/(t.hits+t.misses)):"—")+'</strong><small>'+(t.hits+t.misses?" %":"")+'</small></div><div class="stat"><span class="statlabel">'+ico("error")+'待练错题</span><strong>'+wrong+'</strong><small> 题</small></div></section><div class="sectionhead"><h2>练习方式</h2></div><div class="modes"><a class="mode" href="#train"><span class="tileicon">'+ico("book")+'</span><span class="arrow">'+ico("right")+'</span><h3>进入练习</h3><small>选择顺序或随机，按分组和题型筛选</small></a><a class="mode" href="#wrong"><span class="tileicon t3">'+ico("error")+'</span><span class="arrow">'+ico("right")+'</span><h3>错题重练</h3><small>收录所有错题，做对后仍保留强化</small></a></div>';
}
function pool(){const l=db.filter(q=>(!filterSet||q.set===+filterSet)&&(!filterType||q.type===filterType)&&(route!=="wrong"||state.records[q.id]?.wrong)&&(route!=="saved"||state.stars[q.id]));if(route==="wrong")l.sort((a,b)=>(state.records[b.id].misses||0)-(state.records[a.id].misses||0));return l;}
function filters(){return '<div class="filters"><label>分组<select id="set">'+opt("","全部分组",filterSet)+SETS.map(s=>opt(s.id,s.name,filterSet)).join("")+'</select></label><label>题型<select id="type">'+opt("","全部题型",filterType)+types.map(t=>opt(t,t,filterType)).join("")+'</select></label></div>';}
function trainView(){const l=pool(),r=params.get("mode")==="random";return shell("练习设置",'<p class="muted">按分组与题型自由筛选开始刷题。</p>'+filters()+'<div class="subhead"><span class="muted">当前筛选：共 '+l.length+' 题</span></div><div class="practice-setup"><div class="mode-switch">'+btn("mode",ico("list")+"顺序练习","mode-opt"+(r?"":" chosen"),'data-mode="order"')+btn("mode",ico("shuffle")+"随机练习","mode-opt"+(r?" chosen":""),'data-mode="random"')+'</div>'+btn("start",ico("pen")+"开始练习 "+ico("arrow"),"primary")+'</div>');}
function renderOpts(q,u,show){
 if(q.type==="填空题")return '<div class="q-blanks">'+(q.accepted||[]).map((a,i)=>'<div>第 '+(i+1)+' 空：'+(show?'你的作答：<b>'+esc(u?.[i]||"未作答")+'</b>　':'')+'<span class="correct-text">参考答案：'+fmt(a[0]||"")+'</span></div>').join("")+'</div>';
 const c=correctLabels(q);
 return '<div class="q-options">'+Object.entries(q.options||{}).map(([k,v])=>{const ok=c.includes(k),pk=show&&u?.includes(k);return '<div class="q-opt'+(ok?" good":pk?" bad":"")+'"><span class="letter">'+k+'</span><span>'+fmt(v)+'</span>'+(ok?'<span class="optmark">✓ 参考答案</span>':pk?'<span class="optmark">× 你的选择</span>':"")+'</div>';}).join("")+'</div>';
}
function card(q,isWrong){
 const rec=state.records[q.id],last=rec?.last||[],ok=last.length&&grade(q,last);
 return '<div class="q-card"><div class="q-head"><span><span class="stamp">'+q.type+'</span> '+esc(q.section||paper(q.set))+'</span><div style="display:flex;gap:8px;align-items:center">'+(isWrong&&rec?'<span class="misses">错过 '+rec.misses+' 次</span>':"")+(isWrong&&ok?'<span class="status-badge solved">✓ 已答对</span>':"")+btn("star",ico("star")+(state.stars[q.id]?"已收藏":"收藏"),"favorite",'data-id="'+q.id+'" aria-pressed="'+Boolean(state.stars[q.id])+'"')+btn("open-q",ico("pen")+"练习此题","",'data-id="'+q.id+'"')+'</div></div><h3 class="q-stem">'+fmt(q.stem)+'</h3>'+renderCode(q)+renderOpts(q,last,isWrong)+'<div class="q-ans-box"><p><strong>参考答案：</strong><span class="correct-text">'+fmt(correctText(q))+'</span></p>'+renderExp(q)+'</div><div class="source">'+esc(source(q))+'</div></div>';
}
function bankView(){
 if(!filterSet)return shell("题库浏览",'<div class="paper-grid">'+SETS.map(s=>{const g=db.filter(q=>q.set===s.id),d=g.filter(q=>state.records[q.id]).length;return '<a class="paper-card" href="#bank?set='+s.id+'"><div class="paper-tag">'+s.tag+'</div><div class="paper-body"><h3>'+esc(s.name)+'</h3><small>共 '+g.length+' 题 · 已练 '+d+' 题</small></div><span>'+ico("right")+'</span></a>';}).join("")+'</div>');
 const n=+filterSet,l=db.filter(q=>q.set===n&&(!filterType||q.type===filterType));
 return shell(paper(n),'<div class="paper-nav"><a class="trail" href="#bank">‹ 返回全部分组</a><select id="set">'+SETS.map(s=>opt(s.id,s.name,n)).join("")+'</select></div><div class="bank-bar"><select id="type">'+opt("","全部题型",filterType)+types.map(t=>opt(t,t,filterType)).join("")+'</select>'+btn("start",ico("pen")+"练习本组题目","primary")+'</div><p class="muted">共 '+l.length+' 题</p>'+l.map(q=>card(q,false)).join(""));
}
function listView(){const w=route==="wrong",l=pool(),r=params.get("mode")==="random";return shell(w?"我的错题本":"我的收藏",filters()+'<p class="muted">共 '+l.length+' 题</p>'+(l.length?'<div class="practice-setup"><div class="mode-switch">'+btn("mode","顺序","mode-opt"+(r?"":" chosen"),'data-mode="order"')+btn("mode","随机","mode-opt"+(r?" chosen":""),'data-mode="random"')+'</div>'+btn("start",w?"重练错题":"开始练习","primary")+'</div>'+l.map(q=>card(q,w)).join(""):'<div class="empty"><p>暂无符合条件的题目</p><a class="btn" href="#train">前往练习</a></div>'));}
function answerBlock(q,ans,locked){
 if(q.type==="填空题")return (q.accepted||[]).map((_,i)=>'<label>第 '+(i+1)+' 空<input class="fill" data-blank="'+i+'" autocomplete="off" value="'+esc(ans[i]||"")+'" '+(locked?"readonly":"")+' placeholder="输入答案"></label>').join("");
 const c=correctLabels(q);
 return Object.entries(q.options||{}).map(([k,v])=>{const pk=ans.includes(k),sh=locked;return btn("option",'<span class="letter">'+k+'</span><span>'+fmt(v)+'</span>'+(sh&&c.includes(k)?'<span class="optmark">参考答案</span>':sh&&pk?'<span class="optmark">你的选择</span>':""),"option "+(pk?"chosen ":"")+(sh&&c.includes(k)?"good":sh&&pk?"bad":""),'data-letter="'+k+'" '+(locked?"disabled":""));}).join("");
}
function feedback(q,ans){const st=resultStatus(q,ans);return '<div class="feedback '+st+'"><strong>'+{correct:"回答正确",incorrect:"回答错误",unanswered:"未作答"}[st]+'</strong><p>你的答案　'+fmt(readable(q,ans))+'</p><p>参考答案　'+fmt(correctText(q))+'</p>'+renderExp(q)+'</div>';}
function quiz(s,exam){
 const q=byId[s.ids[s.idx]],ans=s.answers[q.id]||[],locked=!exam&&s.locked[q.id],done=s.ids.filter(id=>exam?full(byId[id],s.answers[id]):s.locked[id]).length,c=examCfg();
 const sheet=s.ids.map((id,i)=>{const a=s.answers[id],it=byId[id];let st="unanswered";if(exam&&full(it,a))st="done";if(!exam&&s.locked[id])st=resultStatus(it,a);return btn("jump",(i+1)+(st==="correct"?"✓":st==="incorrect"?"×":""),(s.idx===i?"here ":"")+st,'data-i="'+i+'"');}).join("");
 return '<section class="screen"><a class="trail" href="#home">‹ 学习总览</a><div class="quizhead"><h2>'+(modeTitles[s.mode]||"练习")+'</h2>'+(exam?'<span id="timer" class="time"></span>':'<span class="muted">已提交 '+done+' / '+s.ids.length+'</span>')+'</div><div class="progress"><i style="width:'+100*done/s.ids.length+'%"></i></div><article class="quiz"><div class="subhead"><span><span class="stamp">'+q.type+'</span> <small>第 '+(s.idx+1)+' / '+s.ids.length+' 题 · '+(exam?c.pts[q.type]:q.points)+' 分</small></span>'+btn("star",ico("star")+(state.stars[q.id]?"已收藏":"收藏"),"favorite",'aria-pressed="'+Boolean(state.stars[q.id])+'"')+'</div><h2>'+fmt(q.stem)+'</h2>'+renderCode(q)+answerBlock(q,ans,locked)+(locked?feedback(q,ans):"")+'<div class="quizfoot"><span class="source">'+esc(source(q))+'</span><div class="buttons">'+btn("backq","上一题","",s.idx===0?"disabled":"")+(!exam&&!locked?btn("submit","提交答案","primary",full(q,ans)?"":"disabled"):s.idx+1<s.ids.length?btn("nextq","下一题 "+ico("arrow"),"primary"):btn(exam?"turn-in":"finish-practice",exam?"交卷评分":"结束练习","primary"))+'</div></div></article><details style="margin-top:16px"><summary style="cursor:pointer;font-weight:600">答题卡 · '+done+' / '+s.ids.length+'</summary><div class="sheet">'+sheet+'</div></details>'+(exam?'<div class="buttons" style="margin-top:14px">'+btn("turn-in","提前交卷")+'</div>':"")+'</section>';
}
function examSetup(){
 if(state.exam)return quiz(state.exam,true);
 const c=examCfg(),desc=[c.s&&"单选 "+c.s+" 题×"+c.pts["单选题"]+" 分",c.m&&"多选 "+c.m+" 题×"+c.pts["多选题"]+" 分",c.f&&"填空 "+c.f+" 题×"+c.pts["填空题"]+" 分",c.tf&&"判断 "+c.tf+" 题×"+c.pts["判断题"]+" 分"].filter(Boolean).join("；");
 const hist=state.reports.slice().reverse().map(r=>btn("report",'<span><small>'+esc(new Date(r.finished).toLocaleString("zh-CN",{hour12:false}))+'</small> 模拟测试</span><strong>'+r.earned+' / '+r.max+' 分 ›</strong>',"row",'data-id="'+r.id+'"')).join("");
 return shell("模拟测试",'<div class="filters"><label>答题时限<select id="minutes">'+[15,30,45,60,90,120].map(v=>opt(v,v+" 分钟",c.minutes)).join("")+'</select></label></div><div class="info"><strong>'+c.total+' 题 · 满分 '+c.max+' 分</strong><p>'+desc+'。</p></div>'+btn("start-exam",ico("clock")+"开始考试","primary")+(hist?'<div class="sectionhead"><h2>考试记录</h2></div>'+hist:""));
}
function reportView(r){
 const miss=r.ids.filter(id=>!full(byId[id],r.answers[id])).length,wn=r.ids.filter(id=>resultStatus(byId[id],r.answers[id]||[])==="incorrect").length;
 const rows=r.ids.map((id,i)=>{const q=byId[id],a=r.answers[id]||[],st=resultStatus(q,a);return '<details class="report-row '+st+'"><summary class="'+st+'">'+(i+1)+'. <b>'+statusLabels[st]+'</b> · '+fmt(q.stem)+'</summary><div style="padding:10px 6px">'+renderCode(q)+renderOpts(q,a,true)+feedback(q,a)+'</div></details>';}).join("");
 return shell("考试成绩",'<div class="score">'+r.earned+' <small>/ '+r.max+' 分</small></div><p>答对 '+r.correct+' 题 · 答错 '+(r.ids.length-r.correct-miss)+' 题 · 未答 '+miss+' 题</p><div class="buttons"><a class="btn primary" href="#wrong">进入错题本</a><a class="btn" href="#exam">返回模拟测试</a></div><div class="sectionhead"><h2>逐题回顾</h2><div class="seg">'+btn("review-filter","全部 "+r.ids.length,"",'data-f="all" aria-pressed="true"')+btn("review-filter","只看错题 "+wn,"",'data-f="wrong" aria-pressed="false"')+'</div></div><div class="review">'+rows+'<p class="nowrong muted">本场没有错题。</p></div>');
}
function finishExam(auto){
 const s=state.exam;if(!s)return;const c=examCfg();let earned=0,max=0,correct=0;
 for(const id of s.ids){const q=byId[id],a=s.answers[id]||[],ok=grade(q,a);max+=c.pts[q.type];if(ok){earned+=c.pts[q.type];correct++;}record(q,a);}
 const r={id:String(Date.now()),ids:s.ids,answers:s.answers,earned,max,correct,finished:Date.now()};
 state.reports.push(r);state.exam=null;persist();if(auto)notify("时间到，已自动交卷。");go("report?id="+r.id);
}
function tick(){if(!state.exam)return false;const sec=Math.ceil((state.exam.deadline-Date.now())/1000);if(sec<=0){finishExam(true);return true;}const el=document.querySelector("#timer");if(el)el.textContent="剩余 "+pad(Math.floor(sec/60))+":"+pad(sec%60);return false;}
function begin(mode,list,idx=0,rand=mode==="random"){if(!list.length)return;const run=()=>{state.practice={mode,ids:(rand?shuffled(list):list).map(q=>q.id),idx,answers:{},locked:{}};persist();go("practice");};if(state.practice)ask("开始新练习？","将替换当前练习位置，已提交记录均已保存。","开始练习",run);else run();}
function render(){
 if(state.exam&&Date.now()>=state.exam.deadline){finishExam(true);return;}
 document.querySelectorAll("nav a").forEach(a=>a.classList.toggle("on",a.hash==="#"+route));
 if(route==="home")main.innerHTML=home();else if(route==="train")main.innerHTML=trainView();else if(route==="bank")main.innerHTML=bankView();else if(route==="wrong"||route==="saved")main.innerHTML=listView();else if(route==="exam")main.innerHTML=examSetup();else if(route==="practice"&&state.practice)main.innerHTML=quiz(state.practice,false);else if(route==="report"&&state.reports.some(r=>r.id===params.get("id")))main.innerHTML=reportView(state.reports.find(r=>r.id===params.get("id")));else{go("home");return;}tick();
}
function active(){return route==="exam"?state.exam:route==="practice"?state.practice:null;}
main.addEventListener("change",e=>{if(e.target.id==="set"||e.target.id==="type"){const p=new URLSearchParams(params);if(e.target.value)p.set(e.target.id,e.target.value);else p.delete(e.target.id);go(route+(p.size?"?"+p:""));}});
main.addEventListener("input",e=>{if(!e.target.matches(".fill")||tick())return;const s=active();if(!s)return;const id=s.ids[s.idx];if(s.locked[id])return;(s.answers[id]??=[])[+e.target.dataset.blank]=e.target.value;persist();const sub=main.querySelector('[data-act="submit"]');if(sub)sub.disabled=!full(byId[id],s.answers[id]);});
main.addEventListener("click",e=>{
 const b=e.target.closest("[data-act]");if(!b||tick())return;const a=b.dataset.act,s=active(),q=s&&byId[s.ids[s.idx]];
 if(a==="mode"){if(b.dataset.mode==="random")params.set("mode","random");else params.delete("mode");history.replaceState(null,"","#"+route+(params.size?"?"+params:""));render();}
 else if(a==="start"){const r=params.get("mode")==="random",l=route==="bank"?(filterSet?db.filter(x=>x.set===+filterSet&&(!filterType||x.type===filterType)):db):pool();begin((route==="bank"||route==="train")?(r?"random":"order"):route,l,0,r);}
 else if(a==="open-q"){const t=byId[b.dataset.id];if(t){const l=pool(),i=l.findIndex(x=>x.id===t.id);begin("order",i>=0?l:[t],Math.max(0,i),false);}}
 else if(a==="start-exam"){const qs=examQuestions(),min=Number(document.querySelector("#minutes").value);state.exam={mode:"exam",ids:qs.map(x=>x.id),idx:0,answers:{},locked:{},deadline:Date.now()+min*60000};persist();render();}
 else if(a==="report")go("report?id="+b.dataset.id);
 else if(a==="review-filter"){main.querySelector(".review").classList.toggle("only-wrong",b.dataset.f==="wrong");main.querySelectorAll('[data-act="review-filter"]').forEach(x=>x.setAttribute("aria-pressed",String(x===b)));}
 else if(a==="star"){const id=b.dataset.id||q?.id;if(id){if(state.stars[id])delete state.stars[id];else state.stars[id]=true;persist();render();}}
 else if(a==="option"){if(s.locked[q.id])return;const l=b.dataset.letter,cur=s.answers[q.id]||[];s.answers[q.id]=q.type==="多选题"?(cur.includes(l)?cur.filter(x=>x!==l):[...cur,l].sort()):[l];persist();render();}
 else if(a==="submit"){const ans=s.answers[q.id];if(!s.locked[q.id]&&full(q,ans)){s.locked[q.id]=true;record(q,ans);persist();render();}}
 else if(a==="nextq"||a==="backq"||a==="jump"){s.idx=a==="jump"?Number(b.dataset.i):s.idx+(a==="nextq"?1:-1);persist();render();window.scrollTo(0,0);}
 else if(a==="finish-practice"){state.practice=null;persist();go("home");notify("已结束练习");}
 else if(a==="turn-in"){const left=s.ids.filter(id=>!full(byId[id],s.answers[id])).length;ask("确认交卷？",left?"还有 "+left+" 题未答，确认交卷评分？":"已完成全部题目，立即评分？","交卷评分",()=>finishExam(false));}
});
document.querySelector("#reset").onclick=()=>ask("重置本机记录？","将清除本浏览器内的刷题进度、错题和收藏。","确认清除",()=>{state=initial();persist();go("home");notify("本机记录已清除");});
window.addEventListener("hashchange",routeChange);
setInterval(tick,500);
state=readStore();routeChange();`;

    return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#f7f9fc">
<title>知习 · ${payload.title.replace(/[<>&"]/g, "")}</title>
<link rel="icon" href="${MARK_SVG_DATA}">
<style>${standaloneCss}</style>
</head>
<body>
<header><div class="headwrap"><a href="#home" class="brand"><img src="${MARK_SVG_DATA}" width="35" height="35" alt="">知习</a><span class="brand-sub">课程练习室</span><nav><a href="#home">学习总览</a><a href="#train">练习</a><a href="#bank">题库</a><a href="#wrong">错题本</a><a href="#saved">收藏</a></nav><span class="device"><i></i><span>本机记录</span></span></div></header>
<main id="main"></main>
<footer><span>知习 · ${payload.title.replace(/[<>&"]/g, "")}（由知习通用题库生成器导出）</span><button id="reset">重置本机记录</button></footer>
<div id="notice" role="status"></div>
<dialog id="confirm"><form method="dialog"><h2 id="dialog-title"></h2><p id="dialog-msg"></p><div class="buttons"><button value="cancel" autofocus>取消</button><button class="primary" value="yes" id="confirm-ok">确定</button></div></form></dialog>
<script id="zhixi-data" type="application/json">${safeJsonForHtml(payload)}</script>
<script>${standaloneJs}</script>
</body>
</html>`;
  }

  function downloadBlob(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  function exportHtml(course, useIndexName = false) {
    const html = buildStandaloneHtml(course);
    const safeTitle = (course.title || "题库").replace(/[\\/:*?"<>|]/g, "_");
    const filename = useIndexName ? "index.html" : `知习-${safeTitle}.html`;
    downloadBlob(html, filename, "text/html;charset=utf-8");
    return { filename, bytes: new Blob([html]).size };
  }

  function exportJson(course) {
    const json = JSON.stringify(course, null, 2);
    const safeTitle = (course.title || "题库").replace(/[\\/:*?"<>|]/g, "_");
    const filename = `知习-${safeTitle}.json`;
    downloadBlob(json, filename, "application/json;charset=utf-8");
    return { filename, bytes: new Blob([json]).size };
  }

  return { buildStandaloneHtml, exportHtml, exportJson };
})();
