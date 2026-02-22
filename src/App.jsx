import { useState, useRef, useEffect, useCallback, useMemo, memo, forwardRef, useImperativeHandle } from "react";

// ─── Constants ───────────────────────────────────────────────────────────────
const EL = typeof window !== "undefined" && window.electronAPI;
const MAC = EL ? EL.isMac : (navigator.platform || "").includes("Mac");
const MOD = MAC ? "⌘" : "Ctrl";
const ME = MAC ? "metaKey" : "ctrlKey";
const MF = "'SF Mono','Fira Code','JetBrains Mono','Cascadia Code',Menlo,Consolas,Monaco,monospace";

// ─── Themes ──────────────────────────────────────────────────────────────────
const TH = {
  "Tokyo Night": {bg:"#1a1b26",sb:"#16161e",ed:"#1a1b26",tm:"#0f0f14",a1:"#7aa2f7",a2:"#3d59a1",tx:"#a9b1d6",tb:"#c0caf5",td:"#565f89",br:"#232433",sl:"#283457",ta:"#1a1b26",ti:"#16161e",g:"#9ece6a",r:"#f7768e",y:"#e0af68",o:"#ff9e64",p:"#bb9af7",c:"#7dcfff",cm:"#565f89",st:"#9ece6a",kw:"#bb9af7",nm:"#ff9e64",fn:"#7aa2f7",op:"#89ddff",bi:"#7dcfff"},
  "Dracula": {bg:"#282a36",sb:"#21222c",ed:"#282a36",tm:"#1e1f29",a1:"#bd93f9",a2:"#6272a4",tx:"#f8f8f2",tb:"#f8f8f2",td:"#6272a4",br:"#44475a",sl:"#44475a",ta:"#282a36",ti:"#21222c",g:"#50fa7b",r:"#ff5555",y:"#f1fa8c",o:"#ffb86c",p:"#bd93f9",c:"#8be9fd",cm:"#6272a4",st:"#f1fa8c",kw:"#ff79c6",nm:"#bd93f9",fn:"#50fa7b",op:"#ff79c6",bi:"#8be9fd"},
  "Monokai": {bg:"#272822",sb:"#1e1f1c",ed:"#272822",tm:"#1a1b18",a1:"#a6e22e",a2:"#75715e",tx:"#f8f8f2",tb:"#f8f8f2",td:"#75715e",br:"#3e3d32",sl:"#49483e",ta:"#272822",ti:"#1e1f1c",g:"#a6e22e",r:"#f92672",y:"#e6db74",o:"#fd971f",p:"#ae81ff",c:"#66d9ef",cm:"#75715e",st:"#e6db74",kw:"#f92672",nm:"#ae81ff",fn:"#a6e22e",op:"#f92672",bi:"#66d9ef"},
  "GitHub Light": {bg:"#ffffff",sb:"#f6f8fa",ed:"#ffffff",tm:"#f6f8fa",a1:"#0969da",a2:"#54aeff",tx:"#1f2328",tb:"#1f2328",td:"#656d76",br:"#d0d7de",sl:"#ddf4ff",ta:"#ffffff",ti:"#f6f8fa",g:"#1a7f37",r:"#cf222e",y:"#9a6700",o:"#bc4c00",p:"#8250df",c:"#0550ae",cm:"#6e7781",st:"#0a3069",kw:"#cf222e",nm:"#0550ae",fn:"#8250df",op:"#cf222e",bi:"#0550ae"},
  "Solarized Dark": {bg:"#002b36",sb:"#073642",ed:"#002b36",tm:"#001e26",a1:"#268bd2",a2:"#2aa198",tx:"#839496",tb:"#93a1a1",td:"#586e75",br:"#073642",sl:"#073642",ta:"#002b36",ti:"#073642",g:"#859900",r:"#dc322f",y:"#b58900",o:"#cb4b16",p:"#6c71c4",c:"#2aa198",cm:"#586e75",st:"#2aa198",kw:"#859900",nm:"#d33682",fn:"#268bd2",op:"#93a1a1",bi:"#cb4b16"},
};

// ─── Syntax: produces HTML string directly (no React elements) ───────────────
const KW = new Set("False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield".split(" "));
const BI = new Set("print len range int str float list dict set tuple bool input open type isinstance map filter zip enumerate sorted reversed abs max min sum round any all hasattr getattr setattr delattr callable super property staticmethod classmethod Exception ValueError TypeError KeyError IndexError RuntimeError format id hex oct bin chr ord repr eval exec compile globals locals vars dir help".split(" "));

const ESC = {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"};
const esc = s => s.replace(/[&<>"]/g, c => ESC[c]);

function highlightToHTML(code, T) {
  const C = [T.tb,T.kw,T.fn,T.bi,T.nm,T.y,T.cm,T.st,T.r,T.op];
  let html = ""; const lines = code.split("\n");
  for (let li = 0; li < lines.length; li++) {
    if (li > 0) html += "\n";
    const l = lines[li]; let i = 0;
    while (i < l.length) {
      if (l[i]==="#"){html+=`<span style="color:${C[6]};font-style:italic">${esc(l.slice(i))}</span>`;i=l.length;continue;}
      if ((l[i]==='"'||l[i]==="'")&&l.slice(i,i+3)===l[i].repeat(3)){const q=l[i].repeat(3);let e=l.indexOf(q,i+3);const end=e===-1?l.length:e+3;html+=`<span style="color:${C[7]}">${esc(l.slice(i,end))}</span>`;i=end;continue;}
      if (l[i]==='"'||l[i]==="'"){const q=l[i];let j=i+1;while(j<l.length&&l[j]!==q){if(l[j]==="\\")j++;j++;}html+=`<span style="color:${C[7]}">${esc(l.slice(i,j+1))}</span>`;i=j+1;continue;}
      if (l[i]==="@"){let j=i+1;while(j<l.length&&/[\w.]/.test(l[j]))j++;html+=`<span style="color:${C[5]}">${esc(l.slice(i,j))}</span>`;i=j;continue;}
      if (/\d/.test(l[i])||(l[i]==="."&&i+1<l.length&&/\d/.test(l[i+1]))){let j=i;while(j<l.length&&/[\d._eExXoObBa-fA-F+-]/.test(l[j]))j++;html+=`<span style="color:${C[4]}">${esc(l.slice(i,j))}</span>`;i=j;continue;}
      if (/[a-zA-Z_]/.test(l[i])){let j=i;while(j<l.length&&/\w/.test(l[j]))j++;const w=l.slice(i,j);const c=KW.has(w)?C[1]:BI.has(w)?C[3]:(j<l.length&&l[j]==="(")?C[2]:(w==="self"||w==="cls")?C[8]:null;
        html+=c?`<span style="color:${c}">${esc(w)}</span>`:esc(w);i=j;continue;}
      if("+-*/%=<>!&|^~".includes(l[i])){let j=i;while(j<l.length&&"+-*/%=<>!&|^~".includes(l[j]))j++;html+=`<span style="color:${C[9]}">${esc(l.slice(i,j))}</span>`;i=j;continue;}
      html+=esc(l[i]);i++;
    }
  }
  return html;
}

// ═════════════════════════════════════════════════════════════════════════════
//  EDITOR CORE — Zero React re-renders while typing
//  Uses uncontrolled textarea + direct DOM mutation for highlights/line numbers
// ═════════════════════════════════════════════════════════════════════════════
const EditorCore = forwardRef(function EditorCore({ initialContent, lang, theme, onDirty, onRun, onKey, fontSize = 13 }, ref) {
  const taRef = useRef(null);
  const hlRef = useRef(null);
  const lnRef = useRef(null);
  const curRef = useRef(null); // status bar cursor display
  const rafHL = useRef(0);
  const rafScroll = useRef(0);
  const contentRef = useRef(initialContent);

  // Expose API to parent — NO re-renders
  useImperativeHandle(ref, () => ({
    getContent: () => contentRef.current,
    setContent: (text, cursorPos) => {
      contentRef.current = text;
      if (taRef.current) {
        taRef.current.value = text;
        if (cursorPos != null) {
          taRef.current.selectionStart = taRef.current.selectionEnd = cursorPos;
        }
      }
      scheduleHL();
    },
    insertAt: (pos, text) => {
      const v = contentRef.current;
      const nv = v.slice(0, pos) + text + v.slice(pos);
      contentRef.current = nv;
      if (taRef.current) {
        taRef.current.value = nv;
        taRef.current.selectionStart = taRef.current.selectionEnd = pos + text.length;
      }
      onDirty?.();
      scheduleHL();
    },
    focus: () => taRef.current?.focus(),
    getCursorPos: () => taRef.current?.selectionStart ?? 0,
  }), [onDirty, theme]);

  // Set initial content once on mount
  useEffect(() => {
    if (taRef.current) taRef.current.value = initialContent;
    contentRef.current = initialContent;
    doHL();
  }, [initialContent]);

  // ── Direct DOM: Syntax Highlighting (debounced via RAF) ────────────────
  const doHL = useCallback(() => {
    const code = contentRef.current;
    if (hlRef.current && lang === "python") {
      hlRef.current.innerHTML = highlightToHTML(code, theme);
    } else if (hlRef.current) {
      hlRef.current.textContent = code;
    }
    // Line numbers — direct DOM
    if (lnRef.current) {
      const count = code.split("\n").length;
      const curLine = getCurLine();
      let h = "";
      for (let i = 1; i <= count; i++) {
        h += i === curLine
          ? `<div style="color:${theme.tb};font-weight:600">${i}</div>`
          : `<div>${i}</div>`;
      }
      lnRef.current.innerHTML = h;
    }
    // Cursor display
    if (curRef.current && taRef.current) {
      const p = taRef.current.selectionStart;
      const before = contentRef.current.substring(0, p);
      const ln = (before.match(/\n/g) || []).length + 1;
      const col = p - before.lastIndexOf("\n");
      curRef.current.textContent = `Ln ${ln}, Col ${col}`;
    }
  }, [lang, theme]);

  const scheduleHL = useCallback(() => {
    cancelAnimationFrame(rafHL.current);
    rafHL.current = requestAnimationFrame(doHL);
  }, [doHL]);

  const getCurLine = () => {
    if (!taRef.current) return 1;
    const p = taRef.current.selectionStart;
    const before = contentRef.current.substring(0, p);
    return (before.match(/\n/g) || []).length + 1;
  };

  // ── Scroll sync (RAF-throttled) ────────────────────────────────────────
  const syncScroll = useCallback(() => {
    cancelAnimationFrame(rafScroll.current);
    rafScroll.current = requestAnimationFrame(() => {
      const ta = taRef.current; if (!ta) return;
      if (hlRef.current) { hlRef.current.scrollTop = ta.scrollTop; hlRef.current.scrollLeft = ta.scrollLeft; }
      if (lnRef.current) lnRef.current.scrollTop = ta.scrollTop;
    });
  }, []);

  // ── Input handler — NO setState, just ref + direct DOM ─────────────────
  const onInput = useCallback(() => {
    contentRef.current = taRef.current.value;
    onDirty?.();
    scheduleHL();
  }, [onDirty, scheduleHL]);

  // ── Key handler ────────────────────────────────────────────────────────
  const handleKey = useCallback((e) => {
    const ta = taRef.current; if (!ta) return;
    const mod = e[ME]; const v = ta.value; const s = ta.selectionStart; const en = ta.selectionEnd;

    // Pass through to parent for shortcuts
    if (mod && e.key === "Enter") { e.preventDefault(); onRun?.(); return; }
    if (mod && "pisbfgnw,/".includes(e.key)) { onKey?.(e); return; }
    if (mod && e.shiftKey && (e.key === "Z" || e.key === "z")) { onKey?.(e); return; }
    if (e.key === "Escape") { onKey?.(e); return; }

    // Tab
    if (e.key === "Tab") {
      e.preventDefault();
      if (e.shiftKey) {
        const ls = v.lastIndexOf("\n", s - 1) + 1;
        if (v.slice(ls, ls + 4) === "    ") {
          const nv = v.slice(0, ls) + v.slice(ls + 4);
          ta.value = nv; contentRef.current = nv;
          ta.selectionStart = Math.max(ls, s - 4);
          ta.selectionEnd = Math.max(ls, en - 4);
        }
      } else {
        const nv = v.slice(0, s) + "    " + v.slice(en);
        ta.value = nv; contentRef.current = nv;
        ta.selectionStart = ta.selectionEnd = s + 4;
      }
      onDirty?.(); scheduleHL(); return;
    }
    // Enter with auto-indent
    if (e.key === "Enter") {
      e.preventDefault();
      const ls = v.lastIndexOf("\n", s - 1) + 1;
      const ind = v.slice(ls, s).match(/^\s*/)[0];
      const ext = v.slice(ls, s).trimEnd().endsWith(":") ? "    " : "";
      const nv = v.slice(0, s) + "\n" + ind + ext + v.slice(en);
      ta.value = nv; contentRef.current = nv;
      ta.selectionStart = ta.selectionEnd = s + 1 + ind.length + ext.length;
      onDirty?.(); scheduleHL(); return;
    }
    // Auto-pairs
    const pairs = { "(": ")", "[": "]", "{": "}" };
    if (pairs[e.key]) {
      e.preventDefault();
      if (s !== en) {
        const nv = v.slice(0, s) + e.key + v.slice(s, en) + pairs[e.key] + v.slice(en);
        ta.value = nv; contentRef.current = nv;
        ta.selectionStart = s + 1; ta.selectionEnd = en + 1;
      } else {
        const nv = v.slice(0, s) + e.key + pairs[e.key] + v.slice(en);
        ta.value = nv; contentRef.current = nv;
        ta.selectionStart = ta.selectionEnd = s + 1;
      }
      onDirty?.(); scheduleHL(); return;
    }
    // Auto-close quotes on selection
    if ((e.key === '"' || e.key === "'") && s !== en) {
      e.preventDefault();
      const nv = v.slice(0, s) + e.key + v.slice(s, en) + e.key + v.slice(en);
      ta.value = nv; contentRef.current = nv;
      ta.selectionStart = s + 1; ta.selectionEnd = en + 1;
      onDirty?.(); scheduleHL(); return;
    }
  }, [onDirty, onRun, onKey, scheduleHL]);

  // Re-highlight when theme changes
  useEffect(() => { doHL(); }, [theme, doHL]);

  const lh = fontSize * 1.615; // line height

  return (
    <div style={{display:"flex",flex:1,overflow:"hidden",minHeight:0,position:"relative"}}>
      {/* Line Numbers — updated via direct DOM innerHTML */}
      <div ref={lnRef} style={{width:48,background:theme.ed,borderRight:`1px solid ${theme.br}`,overflowY:"hidden",flexShrink:0,padding:"10px 0",fontFamily:MF,fontSize,lineHeight:`${lh}px`,color:theme.td,textAlign:"right",paddingRight:10,userSelect:"none"}}/>
      {/* Editor container */}
      <div style={{flex:1,position:"relative",minWidth:0,minHeight:0}}>
        {/* Syntax highlight layer — updated via direct DOM innerHTML */}
        <pre ref={hlRef} aria-hidden="true" style={{position:"absolute",top:0,left:0,right:0,bottom:0,margin:0,padding:10,fontFamily:MF,fontSize,lineHeight:`${lh}px`,overflow:"hidden",pointerEvents:"none",whiteSpace:"pre",wordWrap:"normal",background:theme.ed,zIndex:0,color:theme.tb}}/>
        {/* Textarea — UNCONTROLLED, no value prop, browser handles input natively */}
        <textarea ref={taRef} className="eta" defaultValue={initialContent}
          onInput={onInput} onKeyDown={handleKey} onScroll={syncScroll}
          onClick={() => scheduleHL()} onKeyUp={() => scheduleHL()}
          spellCheck={false} autoCapitalize="off" autoComplete="off" autoCorrect="off"
          style={{position:"absolute",top:0,left:0,right:0,bottom:0,width:"100%",height:"100%",padding:10,fontFamily:MF,fontSize,lineHeight:`${lh}px`,border:"none",outline:"none",resize:"none",whiteSpace:"pre",wordWrap:"normal",overflow:"auto",zIndex:1,boxSizing:"border-box"}}/>
      </div>
      {/* Hidden cursor info ref — read by status bar */}
      <span ref={curRef} style={{display:"none"}}/>
    </div>
  );
});

// ─── Folder Tree ─────────────────────────────────────────────────────────────
const FolderTree = memo(function FolderTree({ node, depth = 0, onOpen }) {
  const [open, setOpen] = useState(depth < 1);
  if (!node) return null;
  if (!node.isDir) return <div className="ft-item" style={{paddingLeft:12+depth*16}} onClick={()=>onOpen(node)}>
    <span className="ft-icon">{node.name.endsWith(".py")?"🐍":"📄"}</span>{node.name}
  </div>;
  return <div>
    <div className="ft-dir" style={{paddingLeft:8+depth*16}} onClick={()=>setOpen(v=>!v)}>
      <span className={`ft-chev${open?" open":""}`}>›</span><span className="ft-icon">📁</span>{node.name}
    </div>
    {open && node.children?.map(c => <FolderTree key={c.path} node={c} depth={depth+1} onOpen={onOpen}/>)}
  </div>;
});

// ─── Data ────────────────────────────────────────────────────────────────────
const SNIPS = [
  {cat:"Basics",items:[{n:"Main Guard",c:'if __name__ == "__main__":\n    main()\n'},{n:"Function",c:'def func(param):\n    """Docstring."""\n    pass\n'},{n:"Class",c:'class MyClass:\n    def __init__(self):\n        pass\n\n    def method(self):\n        pass\n'},{n:"Try/Except",c:'try:\n    pass\nexcept Exception as e:\n    print(f"Error: {e}")\n'},{n:"List Comprehension",c:'result = [x for x in iterable if condition]\n'},{n:"With Statement",c:'with open("file.txt", "r") as f:\n    content = f.read()\n'}]},
  {cat:"Data",items:[{n:"Read CSV",c:'import pandas as pd\ndf = pd.read_csv("data.csv")\nprint(df.head())\n'},{n:"Plot",c:'import matplotlib.pyplot as plt\nimport numpy as np\nx = np.linspace(0, 10, 100)\nplt.plot(x, np.sin(x))\nplt.show()\n'}]},
  {cat:"Web",items:[{n:"HTTP Request",c:'import requests\nresp = requests.get("https://api.example.com")\nprint(resp.json())\n'},{n:"FastAPI",c:'from fastapi import FastAPI\napp = FastAPI()\n\n@app.get("/")\ndef root():\n    return {"message": "Hello"}\n'}]},
  {cat:"Patterns",items:[{n:"Dataclass",c:'from dataclasses import dataclass\n\n@dataclass\nclass Config:\n    name: str\n    debug: bool = False\n'},{n:"Async",c:'import asyncio\n\nasync def main():\n    await asyncio.sleep(1)\n    print("Done")\n\nasyncio.run(main())\n'},{n:"Decorator",c:'import functools, time\ndef timer(func):\n    @functools.wraps(func)\n    def wrapper(*a,**kw):\n        t0=time.perf_counter()\n        r=func(*a,**kw)\n        print(f"{func.__name__}: {time.perf_counter()-t0:.4f}s")\n        return r\n    return wrapper\n'}]},
];

const CMDS = [{id:"run",l:"Run Python",k:`${MOD}+Enter`,i:"▶"},{id:"newFile",l:"New File",k:`${MOD}+N`,i:"+"},{id:"openFolder",l:"Open Folder",k:`${MOD}+Shift+O`,i:"📂"},{id:"save",l:"Save",k:`${MOD}+S`,i:"💾"},{id:"find",l:"Find",k:`${MOD}+F`,i:"🔍"},{id:"zen",l:"Zen Mode",k:`${MOD}+Shift+Z`,i:"🧘"},{id:"ai",l:"AI Assistant",k:`${MOD}+I`,i:"🤖"},{id:"aiGen",l:"AI Generate",k:`${MOD}+G`,i:"✨"},{id:"vars",l:"Variables",k:"",i:"📋"},{id:"pkg",l:"Packages",k:"",i:"📦"},{id:"snip",l:"Snippets",k:"",i:"✂️"},{id:"jupyter",l:"Export Jupyter",k:"",i:"📓"},{id:"hist",l:"History",k:"",i:"🕐"},{id:"settings",l:"Settings",k:`${MOD}+,`,i:"⚙️"},{id:"sidebar",l:"Toggle Sidebar",k:`${MOD}+B`,i:"◧"},{id:"clearTerm",l:"Clear Terminal",k:`${MOD}+K`,i:"🗑"}];

const DEFAULT = `# Venkata — The Free AI-Powered Python Editor
# ${MOD}+Enter to run | ${MOD}+P palette | ${MOD}+I AI assistant
from dataclasses import dataclass
from typing import List
from collections import Counter

@dataclass
class Student:
    name: str
    grades: List[float]

    @property
    def gpa(self):
        return sum(self.grades) / len(self.grades) if self.grades else 0.0

    @property
    def letter(self):
        g = self.gpa
        return "A" if g>=90 else "B" if g>=80 else "C" if g>=70 else "D" if g>=60 else "F"

students = [
    Student("Alice",   [95, 88, 92, 97]),
    Student("Bob",     [78, 85, 72, 80]),
    Student("Charlie", [92, 95, 88, 91]),
    Student("Diana",   [65, 70, 68, 72]),
    Student("Eve",     [88, 92, 95, 90]),
]

print("=" * 48)
print("  STUDENT PERFORMANCE REPORT")
print("=" * 48)
for s in students:
    bar = "#" * int(s.gpa/5) + "." * (20 - int(s.gpa/5))
    print(f"  {s.name:<10} GPA: {s.gpa:5.1f} [{bar}] {s.letter}")

gpas = [s.gpa for s in students]
print(f"\\n  Average: {sum(gpas)/len(gpas):.1f}")
print(f"  Top: {max(students, key=lambda s: s.gpa).name} ({max(gpas):.1f})")
print(f"  Grades: {dict(Counter(s.letter for s in students))}")
`;

// ═════════════════════════════════════════════════════════════════════════════
//  MAIN APP
// ═════════════════════════════════════════════════════════════════════════════
export default function App() {
  const [files, setFiles] = useState([{id:"m",name:"main.py",lang:"python",path:null,mod:false,content:DEFAULT}]);
  const [activeId, setActiveId] = useState("m");
  const [output, setOutput] = useState([{t:"s",v:`Venkata — Python 3.11\n${MOD}+Enter to run | ${MOD}+P palette\n`}]);
  const [running, setRunning] = useState(false);
  const [sidebar, setSidebar] = useState(true);
  const [termH, setTermH] = useState(180);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchVal, setSearchVal] = useState("");
  const [themeName, setThemeName] = useState("Tokyo Night");
  const [folderTree, setFolderTree] = useState(null);
  const [projectPath, setProjectPath] = useState(null);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdFilter, setCmdFilter] = useState("");
  const [zenMode, setZenMode] = useState(false);
  const [rp, setRP] = useState(null); // right panel
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [aiMsgs, setAiMsgs] = useState([{role:"assistant",content:`Hi! I'm Venkata's AI coding assistant. Set your Anthropic API key in Settings (${MOD}+,) to enable me.\n\nI can explain, debug, generate & review your Python code.\n${MOD}+G for inline code generation.`}]);
  const [aiInput, setAiInput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiGenOpen, setAiGenOpen] = useState(false);
  const [aiGenInput, setAiGenInput] = useState("");
  const [aiGenLoading, setAiGenLoading] = useState(false);
  const [lastError, setLastError] = useState(null);
  const [variables, setVariables] = useState([]);
  const [execHist, setExecHist] = useState([]);
  const [pkgInput, setPkgInput] = useState("");
  const [pkgList, setPkgList] = useState(["math","json","collections","dataclasses","typing","time","random","re","os","sys"]);
  const [pkgLoading, setPkgLoading] = useState(false);
  const [snippetCat, setSnippetCat] = useState(0);
  const [curInfo, setCurInfo] = useState("Ln 1, Col 1");

  const editorRef = useRef(null);
  const termRef = useRef(null);
  const pyRef = useRef(null);
  const pyLoading = useRef(false);
  const fileCtr = useRef(1);
  const curInfoTimer = useRef(0);

  const T = TH[themeName] || TH["Tokyo Night"];
  const af = files.find(f => f.id === activeId) || files[0];

  // Periodically read cursor from EditorCore (low-frequency, doesn't re-render editor)
  const updateCurInfo = useCallback(() => {
    clearTimeout(curInfoTimer.current);
    curInfoTimer.current = setTimeout(() => {
      const el = document.querySelector(".eta");
      if (el) {
        const p = el.selectionStart;
        const v = el.value;
        const before = v.substring(0, p);
        const ln = (before.match(/\n/g) || []).length + 1;
        const col = p - before.lastIndexOf("\n");
        setCurInfo(`Ln ${ln}, Col ${col}`);
      }
    }, 100);
  }, []);

  // Load settings
  useEffect(() => {
    if (EL) EL.loadSettings().then(s => { if (s.theme && TH[s.theme]) setThemeName(s.theme); if (s.apiKey) setApiKey(s.apiKey); });
  }, []);

  // Scroll terminal
  useEffect(() => { if (termRef.current) termRef.current.scrollTop = termRef.current.scrollHeight; }, [output]);

  // ═══ PYODIDE ═══════════════════════════════════════════════════════════
  const loadPy = useCallback(async () => {
    if (pyRef.current) return pyRef.current;
    if (pyLoading.current) return null;
    pyLoading.current = true;
    setOutput(p => [...p, {t:"s",v:"⏳ Loading Python..."}]);
    try {
      if (!window.loadPyodide) {
        const s = document.createElement("script");
        s.src = "https://cdn.jsdelivr.net/pyodide/v0.24.1/full/pyodide.js";
        document.head.appendChild(s);
        await new Promise((r, j) => { s.onload = r; s.onerror = j; });
      }
      const py = await window.loadPyodide({ indexURL: "https://cdn.jsdelivr.net/pyodide/v0.24.1/full/" });
      pyRef.current = py; pyLoading.current = false;
      setOutput(p => [...p, {t:"g",v:"✅ Python ready!\n"}]);
      return py;
    } catch (e) { pyLoading.current = false; setOutput(p => [...p, {t:"e",v:`❌ ${e.message}`}]); return null; }
  }, []);

  // ═══ RUN ═══════════════════════════════════════════════════════════════
  const runPy = useCallback(async () => {
    if (running) return;
    // Read content directly from editor ref — no stale state
    const code = editorRef.current?.getContent() ?? af.content;
    if (af.lang !== "python") return;
    setRunning(true); setLastError(null);
    const t0 = performance.now();
    setOutput(p => [...p, {t:"c",v:`▶ Running ${af.name}...`}]);
    const py = pyRef.current || await loadPy();
    if (!py) { setRunning(false); return; }
    let err = false;
    try {
      py.runPython("import sys\nfrom io import StringIO\nsys.stdout=StringIO()\nsys.stderr=StringIO()");
      py.runPython(code);
      const out = py.runPython("sys.stdout.getvalue()");
      const se = py.runPython("sys.stderr.getvalue()");
      if (out) setOutput(p => [...p, {t:"o",v:out}]);
      if (se) { setOutput(p => [...p, {t:"e",v:se}]); err = true; setLastError(se); }
      try {
        const vj = py.runPython(`import json as _j\n_v={}\nfor _n,_val in dict(globals()).items():\n  if _n.startswith('_') or _n in ('sys','StringIO','json','_j'):continue\n  try:\n    _t=type(_val).__name__\n    if _t in ('function','module','type','classmethod','staticmethod','property'):continue\n    _v[_n]={"type":_t if _t in ('int','float','bool','str','NoneType') else f"{_t}[{len(_val)}]" if hasattr(_val,'__len__') else _t,"value":repr(_val)[:200]}\n  except:pass\n_j.dumps(_v)`);
        setVariables(Object.entries(JSON.parse(vj)).map(([k,v])=>({name:k,...v})));
      } catch(e){}
    } catch (e) {
      const msg = e.message?.includes("PythonError") ? e.message.split("PythonError: ").pop() : (e.message || String(e));
      setOutput(p => [...p, {t:"e",v:msg}]); err = true; setLastError(msg);
    }
    const dur = ((performance.now()-t0)/1000).toFixed(2);
    setOutput(p => [...p, {t:"s",v:`⏱ ${dur}s\n`}]);
    setExecHist(p => [{file:af.name,time:new Date().toLocaleTimeString(),dur:dur+"s",ok:!err,lines:code.split("\n").length},...p].slice(0,50));
    setRunning(false);
  }, [af, running, loadPy]);

  // ═══ AI ════════════════════════════════════════════════════════════════
  const callAI = useCallback(async (msgs, sys) => {
    if (EL) return EL.aiChat({apiKey, messages:msgs, system:sys});
    const r = await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"Content-Type":"application/json","x-api-key":apiKey,"anthropic-version":"2023-06-01"},body:JSON.stringify({model:"claude-sonnet-4-20250514",max_tokens:1024,system:sys,messages:msgs})});
    const d = await r.json();
    return d.content?{success:true,text:d.content.map(b=>b.text||"").join("")}:{success:false,error:d.error?.message||"error"};
  }, [apiKey]);

  const sendAI = useCallback(async (overrideMsg) => {
    const msg = overrideMsg||aiInput.trim();
    if (!msg||aiLoading) return;
    if (!overrideMsg) setAiInput("");
    if (!apiKey) {setAiMsgs(p=>[...p,{role:"user",content:msg},{role:"assistant",content:`⚠️ Set API key in Settings (${MOD}+,)`}]);return;}
    setAiMsgs(p=>[...p,{role:"user",content:msg}]);
    setAiLoading(true);
    const code = editorRef.current?.getContent() ?? "";
    const sys = `You are Venkata AI. Be concise. File "${af.name}":\n\`\`\`python\n${code.slice(0,3000)}\n\`\`\`${lastError?"\nError:\n"+lastError.slice(0,400):""}`;
    try {
      const hist = aiMsgs.filter(m=>m.role!=="system").slice(-6).map(m=>({role:m.role,content:m.content}));
      const r = await callAI([...hist,{role:"user",content:msg}],sys);
      setAiMsgs(p=>[...p,{role:"assistant",content:r.success?r.text:`⚠️ ${r.error}`}]);
    } catch(e){setAiMsgs(p=>[...p,{role:"assistant",content:`⚠️ ${e.message}`}]);}
    setAiLoading(false);
  }, [aiInput,aiLoading,apiKey,af,aiMsgs,lastError,callAI]);

  const aiGenerate = useCallback(async () => {
    if (!aiGenInput.trim()||aiGenLoading||!apiKey) return;
    setAiGenLoading(true);
    const pos = editorRef.current?.getCursorPos() ?? 0;
    const code = editorRef.current?.getContent() ?? "";
    const ctx = code.slice(Math.max(0,pos-500),pos);
    try {
      const r = await callAI([{role:"user",content:`Context:\n${ctx}\n\nGenerate: ${aiGenInput.trim()}`}],"Output ONLY Python code. No markdown, no backticks.");
      if (r.success) {
        const gen = r.text.replace(/^```python\n?/,"").replace(/\n?```$/,"").replace(/^```\n?/,"");
        editorRef.current?.insertAt(pos, "\n"+gen+"\n");
        setOutput(p=>[...p,{t:"g",v:`✨ Generated ${gen.split("\n").length} lines`}]);
      } else setOutput(p=>[...p,{t:"e",v:`⚠️ ${r.error}`}]);
    } catch(e){setOutput(p=>[...p,{t:"e",v:`⚠️ ${e.message}`}]);}
    setAiGenLoading(false);setAiGenOpen(false);setAiGenInput("");
  }, [aiGenInput,aiGenLoading,apiKey,callAI]);

  // ═══ PACKAGES ══════════════════════════════════════════════════════════
  const installPkg = useCallback(async () => {
    if (!pkgInput.trim()||pkgLoading) return;
    const pkg = pkgInput.trim().toLowerCase();setPkgInput("");setPkgLoading(true);
    setOutput(p=>[...p,{t:"c",v:`📦 Installing ${pkg}...`}]);
    const py = pyRef.current || await loadPy();
    if (!py){setPkgLoading(false);return;}
    try{await py.loadPackage("micropip");await py.pyimport("micropip").install(pkg);setPkgList(p=>[...new Set([...p,pkg])]);setOutput(p=>[...p,{t:"g",v:`✅ ${pkg} installed!`}]);}catch(e){setOutput(p=>[...p,{t:"e",v:`❌ ${e.message}`}]);}
    setPkgLoading(false);
  }, [pkgInput,pkgLoading,loadPy]);

  // ═══ JUPYTER ═══════════════════════════════════════════════════════════
  const exportJupyter = useCallback(() => {
    const code = editorRef.current?.getContent() ?? af.content;
    const cells=[];let buf=[];
    code.split("\n").forEach(l=>{if(l.startsWith("# ")&&buf.some(x=>x.trim())){cells.push({cell_type:"code",execution_count:null,metadata:{},outputs:[],source:buf.join("\n")});buf=[];cells.push({cell_type:"markdown",metadata:{},source:["## "+l.slice(2)]});}else buf.push(l);});
    if(buf.some(l=>l.trim()))cells.push({cell_type:"code",execution_count:null,metadata:{},outputs:[],source:buf.join("\n")});
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify({nbformat:4,nbformat_minor:5,metadata:{kernelspec:{display_name:"Python 3",language:"python",name:"python3"}},cells},null,2)],{type:"application/json"}));
    a.download=af.name.replace(".py",".ipynb");a.click();
    setOutput(p=>[...p,{t:"g",v:`📓 Exported ${af.name.replace(".py",".ipynb")}`}]);
  }, [af]);

  // ═══ FILE OPS ══════════════════════════════════════════════════════════
  const markDirty = useCallback(() => {
    setFiles(p => {
      const f = p.find(x => x.id === activeId);
      if (f && f.mod) return p; // already dirty — return same array, no re-render
      return p.map(x => x.id === activeId ? { ...x, mod: true } : x);
    });
    updateCurInfo();
  }, [activeId, updateCurInfo]);

  const newFile = useCallback(() => {
    fileCtr.current++;const id=`f${fileCtr.current}`;
    setFiles(p=>[...p,{id,name:`untitled_${fileCtr.current}.py`,lang:"python",content:"# New file\n\n",path:null,mod:false}]);
    setActiveId(id);
  }, []);

  const closeFile = useCallback(id => {
    if (files.length<=1) return;
    // Save content before closing
    if (id===activeId && editorRef.current) {
      setFiles(p=>p.map(f=>f.id===id?{...f,content:editorRef.current.getContent()}:f));
    }
    const idx=files.findIndex(f=>f.id===id);
    const nf=files.filter(f=>f.id!==id);
    if (id===activeId) setActiveId(nf[Math.min(idx,nf.length-1)].id);
    setFiles(nf);
  }, [files,activeId]);

  const switchTab = useCallback(id => {
    if (id===activeId) return;
    // Save current content to state before switching
    if (editorRef.current) {
      const content = editorRef.current.getContent();
      setFiles(p=>p.map(f=>f.id===activeId?{...f,content}:f));
    }
    setActiveId(id);
  }, [activeId]);

  const saveFile = useCallback(async (saveAs=false) => {
    if (!EL) return;
    const f=files.find(f=>f.id===activeId);if(!f) return;
    const content = editorRef.current?.getContent() ?? f.content;
    if (f.path && !saveAs) {
      const r=await EL.writeFile({filePath:f.path,content});
      if(r.success) setFiles(p=>p.map(x=>x.id===activeId?{...x,content,mod:false}:x));
    } else {
      const r=await EL.saveFile({content,defaultName:f.name});
      if(r.success) setFiles(p=>p.map(x=>x.id===activeId?{...x,name:r.filePath.split(/[/\\]/).pop(),path:r.filePath,content,mod:false}:x));
    }
  }, [files,activeId]);

  // ═══ FOLDER ════════════════════════════════════════════════════════════
  const openFolder = useCallback(async fp => {
    if(!fp&&EL){const r=await EL.openFolder();if(!r.success)return;fp=r.folderPath;}
    if(!fp) return;
    setProjectPath(fp);
    if(EL) setFolderTree(await EL.readDirectory(fp));
  }, []);

  const openTreeFile = useCallback(async node => {
    if(node.isDir) return;
    const ex=files.find(f=>f.path===node.path);
    if(ex){switchTab(ex.id);return;}
    if(EL){
      const r=await EL.readFile(node.path);
      if(r.success){fileCtr.current++;const id=`f${fileCtr.current}`;setFiles(p=>[...p,{id,name:r.name,lang:node.name.endsWith(".py")?"python":"text",content:r.content,path:node.path,mod:false}]);setActiveId(id);}
    }
  }, [files, switchTab]);

  const insertSnippet = useCallback(code => {
    const pos = editorRef.current?.getCursorPos() ?? 0;
    editorRef.current?.insertAt(pos, code);
    setRP(null);
    setTimeout(()=>editorRef.current?.focus(),50);
  }, []);

  // ═══ COMMAND PALETTE ═══════════════════════════════════════════════════
  const execCmd = useCallback(id => {
    setCmdOpen(false);
    ({run:runPy,newFile,save:()=>saveFile(false),find:()=>setSearchOpen(v=>!v),zen:()=>setZenMode(v=>!v),
      ai:()=>setRP(p=>p==="ai"?null:"ai"),aiGen:()=>setAiGenOpen(true),
      vars:()=>setRP(p=>p==="vars"?null:"vars"),pkg:()=>setRP(p=>p==="pkg"?null:"pkg"),
      snip:()=>setRP(p=>p==="snip"?null:"snip"),jupyter:exportJupyter,
      hist:()=>setRP(p=>p==="hist"?null:"hist"),settings:()=>setSettingsOpen(v=>!v),
      sidebar:()=>setSidebar(v=>!v),clearTerm:()=>setOutput([{t:"s",v:"Cleared.\n"}]),
      openFolder:()=>openFolder()})[id]?.();
  }, [runPy,newFile,saveFile,exportJupyter,openFolder]);

  // Editor key passthrough (shortcuts that originate from textarea)
  const onEditorKey = useCallback(e => {
    const mod = e[ME];
    if (mod && e.key==="p"){e.preventDefault();setCmdOpen(v=>!v);setCmdFilter("");}
    if (mod && e.key==="i"){e.preventDefault();setRP(p=>p==="ai"?null:"ai");}
    if (mod && e.key==="g"){e.preventDefault();setAiGenOpen(true);}
    if (mod && e.key==="s"){e.preventDefault();saveFile(e.shiftKey);}
    if (mod && e.key==="f"){e.preventDefault();setSearchOpen(v=>!v);}
    if (mod && e.key===","){e.preventDefault();setSettingsOpen(v=>!v);}
    if (mod && e.key==="n"){e.preventDefault();newFile();}
    if (mod && e.key==="w"){e.preventDefault();closeFile(activeId);}
    if (mod && e.key==="b"){e.preventDefault();setSidebar(v=>!v);}
    if (mod && e.shiftKey && (e.key==="Z"||e.key==="z")){e.preventDefault();setZenMode(v=>!v);}
    if (mod && e.key==="/"){e.preventDefault();/* toggle comment via editor ref */
      const el=document.querySelector(".eta");if(!el)return;const s=el.selectionStart,en=el.selectionEnd,v=el.value;
      const ls=v.lastIndexOf("\n",s-1)+1,le=v.indexOf("\n",en),ae=le===-1?v.length:le;
      const sl=v.slice(ls,ae).split("\n");const allC=sl.every(l=>l.trimStart().startsWith("#"));
      const nl=allC?sl.map(l=>l.replace(/^(\s*)# ?/,"$1")):sl.map(l=>"# "+l);
      const nv=v.slice(0,ls)+nl.join("\n")+v.slice(ae);
      editorRef.current?.setContent(nv,s);markDirty();}
    if (e.key==="Escape"){if(aiGenOpen){setAiGenOpen(false);return;}if(cmdOpen){setCmdOpen(false);return;}if(searchOpen){setSearchOpen(false);editorRef.current?.focus();return;}if(zenMode){setZenMode(false);return;}if(settingsOpen){setSettingsOpen(false);return;}}
  }, [activeId,saveFile,newFile,closeFile,markDirty,cmdOpen,searchOpen,zenMode,settingsOpen,aiGenOpen]);

  // Electron IPC
  useEffect(() => {
    if (!EL) return;
    EL.onNewFile(()=>newFile());
    EL.onOpenFile(d=>{fileCtr.current++;const id=`f${fileCtr.current}`;setFiles(p=>[...p,{id,name:d.name,lang:d.name.endsWith(".py")?"python":"text",content:d.content,path:d.filePath,mod:false}]);setActiveId(id);});
    EL.onOpenFolder(p=>openFolder(p));
    EL.onSave(()=>saveFile(false));EL.onSaveAs(()=>saveFile(true));
    EL.onRun(()=>runPy());EL.onFind(()=>setSearchOpen(v=>!v));
    EL.onToggleSidebar(()=>setSidebar(v=>!v));
    EL.onClearTerminal(()=>setOutput([{t:"s",v:"Cleared.\n"}]));
    EL.onSettings(()=>setSettingsOpen(v=>!v));
  }, [newFile,saveFile,runPy,openFolder]);

  // Global keys
  useEffect(() => {
    const h=e=>{if((e.metaKey||e.ctrlKey)&&e.key==="p"){e.preventDefault();setCmdOpen(v=>!v);setCmdFilter("");}};
    window.addEventListener("keydown",h);return()=>window.removeEventListener("keydown",h);
  }, []);

  const onResize = useCallback(e => {
    e.preventDefault();const y0=e.clientY,h0=termH;
    const mv=e=>setTermH(Math.max(60,Math.min(500,h0+y0-e.clientY)));
    const up=()=>{document.removeEventListener("mousemove",mv);document.removeEventListener("mouseup",up);};
    document.addEventListener("mousemove",mv);document.addEventListener("mouseup",up);
  }, [termH]);

  const matchCount = useMemo(() => {
    if(!searchOpen||!searchVal) return 0;
    const code=editorRef.current?.getContent()||af.content;
    try{return(code.match(new RegExp(searchVal.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"gi"))||[]).length;}catch{return 0;}
  }, [searchVal,searchOpen,af.content]);

  const filteredCmds = useMemo(() => CMDS.filter(c=>c.l.toLowerCase().includes(cmdFilter.toLowerCase())), [cmdFilter]);
  const lineCount = af.content.split("\n").length;
  const OC = useMemo(() => ({e:T.r,g:T.g,s:T.td,c:T.a1,o:T.tb}), [T]);

  const css = useMemo(() => `
*{box-sizing:border-box;margin:0;padding:0}
html,body,#root{height:100%;overflow:hidden;background:${T.bg}}
::-webkit-scrollbar{width:5px;height:5px}::-webkit-scrollbar-track{background:transparent}::-webkit-scrollbar-thumb{background:${T.br};border-radius:3px}
@keyframes blink{0%,50%{opacity:1}51%,100%{opacity:0}}.blink{animation:blink 1s infinite}
.eta{color:transparent!important;-webkit-text-fill-color:transparent!important;caret-color:${T.a1}!important;background:transparent!important}
.eta::selection{background:${T.sl}}.eta::-moz-selection{background:${T.sl}}
.ft-item{padding:3px 8px;cursor:pointer;font-size:12px;color:${T.tx};display:flex;align-items:center;gap:5px;border-radius:3px}
.ft-item:hover{background:${T.sl}}.ft-dir{padding:3px 8px;cursor:pointer;font-size:12px;color:${T.tb};display:flex;align-items:center;gap:4px;font-weight:500;border-radius:3px}
.ft-dir:hover{background:${T.sl}}.ft-icon{font-size:10px}
.ft-chev{display:inline-block;transition:transform .15s;font-size:12px;width:12px;text-align:center;color:${T.td}}.ft-chev.open{transform:rotate(90deg)}
.bb{background:none;border:none;color:${T.td};cursor:pointer;padding:4px 6px;border-radius:4px;display:flex;-webkit-app-region:no-drag}
.bb:hover{background:${T.sl};color:${T.tb}}.bb.on{background:${T.sl};color:${T.a1}}
.tab{display:flex;align-items:center;gap:5px;padding:6px 12px;cursor:pointer;font-size:12px;border-right:1px solid ${T.br};white-space:nowrap;user-select:none;color:${T.td};background:${T.ti};border-bottom:2px solid transparent}
.tab.active{color:${T.tb};background:${T.ta};border-bottom-color:${T.a1}}
.tab .cls{opacity:0;margin-left:4px;cursor:pointer;display:flex;padding:2px;border-radius:3px;font-size:10px}.tab:hover .cls{opacity:.5}.tab .cls:hover{opacity:1}
.msg{margin-bottom:8px;padding:8px 10px;border-radius:8px;font-size:12px;line-height:18px;white-space:pre-wrap;word-break:break-word;color:${T.tb}}
.msg.u{background:${T.sl}}.msg.a{background:${T.bg};border-left:3px solid ${T.p}}
.cmd-row{padding:8px 14px;display:flex;align-items:center;justify-content:space-between;cursor:pointer;border-left:3px solid transparent}
.cmd-row:hover,.cmd-row.first{background:${T.sl};border-left-color:${T.a1}}
.mbg{position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:100}
.mdl{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:${T.sb};border:1px solid ${T.br};border-radius:12px;box-shadow:0 20px 60px rgba(0,0,0,.6);z-index:101;display:flex;flex-direction:column;overflow:hidden}
.inp{background:${T.bg};border:1px solid ${T.br};border-radius:6px;color:${T.tb};padding:6px 10px;font-size:12px;outline:none}.inp:focus{border-color:${T.a1}}
.btn{border:none;border-radius:6px;padding:6px 12px;cursor:pointer;font-size:11px;font-weight:600}
.btn-p{background:linear-gradient(135deg,${T.a1},${T.p});color:#fff}
kbd{background:${T.bg};padding:1px 6px;border-radius:3px;font-size:10px;color:${T.td};border:1px solid ${T.br}}
.sc{padding:8px 10px;margin-bottom:4px;background:${T.bg};border-radius:6px;border:1px solid ${T.br};cursor:pointer}.sc:hover{border-color:${T.g}}
`, [T]);

  // ═══ ZEN MODE ══════════════════════════════════════════════════════════
  if (zenMode) return (
    <div style={{width:"100%",height:"100vh",display:"flex",justifyContent:"center",background:T.tm}}>
      <style>{css}</style>
      <div style={{width:"100%",maxWidth:800,display:"flex",flexDirection:"column",height:"100%"}}>
        <div style={{padding:"20px 0 10px",textAlign:"center",color:T.td,fontSize:11}}>
          ZEN — {af.name} — <span style={{cursor:"pointer",color:T.a1}} onClick={()=>setZenMode(false)}>Exit ({MOD}+Shift+Z)</span>
        </div>
        <EditorCore ref={editorRef} key={activeId} initialContent={af.content} lang={af.lang} theme={T} onDirty={markDirty} onRun={runPy} onKey={onEditorKey} fontSize={15}/>
      </div>
    </div>
  );

  // ═══ MAIN RENDER ═══════════════════════════════════════════════════════
  return (
    <div style={{width:"100%",height:"100vh",display:"flex",flexDirection:"column",background:T.bg,color:T.tx,overflow:"hidden",fontSize:13}}>
      <style>{css}</style>

      {/* TITLEBAR */}
      <div style={{height:38,background:T.sb,borderBottom:`1px solid ${T.br}`,display:"flex",alignItems:"center",justifyContent:"space-between",padding:"0 12px",flexShrink:0,userSelect:"none",WebkitAppRegion:"drag"}}>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <button className="bb" onClick={()=>setSidebar(v=>!v)} style={{marginLeft:EL&&MAC?68:8}}>☰</button>
          {projectPath&&<span style={{fontSize:11,color:T.td}}>{projectPath.split(/[/\\]/).pop()}</span>}
        </div>
        <button className="bb" onClick={()=>{setCmdOpen(true);setCmdFilter("");}} style={{background:T.br,padding:"3px 12px",borderRadius:5,fontSize:11,gap:6}}>🔍 Palette <kbd>{MOD}P</kbd></button>
        <div style={{display:"flex",alignItems:"center",gap:2,WebkitAppRegion:"no-drag"}}>
          {[["ai","🤖"],["vars","📋"],["pkg","📦"],["snip","✂️"],["hist","🕐"]].map(([id,icon])=>
            <button key={id} className={`bb${rp===id?" on":""}`} onClick={()=>setRP(p=>p===id?null:id)}>{icon}</button>
          )}
          <button className={`bb${settingsOpen?" on":""}`} onClick={()=>setSettingsOpen(v=>!v)}>⚙️</button>
          <button className="bb" onClick={()=>setZenMode(true)}>🧘</button>
        </div>
      </div>

      <div style={{flex:1,display:"flex",overflow:"hidden",minHeight:0}}>

        {/* SIDEBAR */}
        {sidebar&&<div style={{width:220,background:T.sb,borderRight:`1px solid ${T.br}`,display:"flex",flexDirection:"column",flexShrink:0}}>
          <div style={{padding:"10px 12px 6px",fontSize:10,fontWeight:600,textTransform:"uppercase",letterSpacing:"1px",color:T.td,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <span>{folderTree?"Project":"Explorer"}</span>
            <div style={{display:"flex",gap:2}}>{EL&&<button className="bb" onClick={()=>openFolder()}>📂</button>}<button className="bb" onClick={newFile}>+</button></div>
          </div>
          <div style={{flex:1,overflow:"auto",padding:"0 4px"}}>
            {folderTree?<FolderTree node={folderTree} onOpen={openTreeFile}/>:
            files.map(f=><div key={f.id} className="ft-item" onClick={()=>switchTab(f.id)} style={{color:f.id===activeId?T.tb:T.tx,background:f.id===activeId?T.sl:"transparent",fontWeight:f.id===activeId?600:400}}>
              <span className="ft-icon">{f.lang==="python"?"🐍":"📄"}</span>{f.name}{f.mod&&<span style={{color:T.y,fontSize:8,marginLeft:4}}>●</span>}
            </div>)}
          </div>
          <div style={{padding:"8px 12px",borderTop:`1px solid ${T.br}`,fontSize:10,color:T.td}}><b style={{color:T.p}}>Venkata</b> • {files.length} files</div>
        </div>}

        {/* CENTER */}
        <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden",minWidth:0}}>
          {/* Tabs */}
          <div style={{display:"flex",background:T.sb,borderBottom:`1px solid ${T.br}`,overflow:"auto",flexShrink:0}}>
            {files.map(f=><div key={f.id} className={`tab${f.id===activeId?" active":""}`} onClick={()=>switchTab(f.id)}>
              <span style={{fontSize:10}}>{f.lang==="python"?"🐍":"📄"}</span>{f.name}
              {f.mod&&<span style={{color:T.y,fontSize:8}}>●</span>}
              {files.length>1&&<span className="cls" onClick={e=>{e.stopPropagation();closeFile(f.id);}}>✕</span>}
            </div>)}
          </div>

          {/* Search */}
          {searchOpen&&<div style={{background:T.sb,borderBottom:`1px solid ${T.br}`,padding:"5px 12px",display:"flex",alignItems:"center",gap:8}}>
            🔍<input className="inp" value={searchVal} onChange={e=>setSearchVal(e.target.value)} onKeyDown={e=>{if(e.key==="Escape"){setSearchOpen(false);editorRef.current?.focus();}}} placeholder="Search..." autoFocus style={{flex:1,maxWidth:280,fontFamily:MF}}/>
            {searchVal&&<span style={{fontSize:11,color:T.td}}>{matchCount}</span>}
            <button className="bb" onClick={()=>{setSearchOpen(false);setSearchVal("");}}>✕</button>
          </div>}

          {/* AI Gen */}
          {aiGenOpen&&<div style={{background:T.sb,borderBottom:`1px solid ${T.br}`,padding:"6px 12px",display:"flex",alignItems:"center",gap:8}}>
            <span style={{color:T.p}}>✨</span>
            <input className="inp" value={aiGenInput} onChange={e=>setAiGenInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")aiGenerate();if(e.key==="Escape")setAiGenOpen(false);}}
              placeholder={apiKey?"Describe code...":"Set API key first"} autoFocus style={{flex:1}}/>
            <button className={`btn ${apiKey?"btn-p":"btn-dim"}`} onClick={aiGenerate} disabled={aiGenLoading||!apiKey}>{aiGenLoading?"...":"Generate"}</button>
            <button className="bb" onClick={()=>setAiGenOpen(false)}>✕</button>
          </div>}

          {/* ★ EDITOR — uses EditorCore, zero re-renders while typing */}
          <EditorCore ref={editorRef} key={activeId} initialContent={af.content} lang={af.lang} theme={T} onDirty={markDirty} onRun={runPy} onKey={onEditorKey}/>

          {/* Resize */}
          <div onMouseDown={onResize} style={{height:3,background:T.br,cursor:"ns-resize",flexShrink:0}}/>

          {/* TERMINAL */}
          <div style={{height:termH,display:"flex",flexDirection:"column",background:T.tm,flexShrink:0}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"5px 10px",borderBottom:`1px solid ${T.br}`,flexShrink:0}}>
              <span style={{fontSize:10,fontWeight:600,color:T.td,textTransform:"uppercase",letterSpacing:".5px"}}>▸ Terminal</span>
              <div style={{display:"flex",alignItems:"center",gap:4}}>
                {lastError&&apiKey&&<button className="btn" style={{background:T.p,color:"#fff",padding:"2px 8px",fontSize:10}} onClick={()=>{setRP("ai");sendAI(`Fix:\n\`\`\`\n${lastError.slice(0,400)}\n\`\`\``)}}>🔧 Fix</button>}
                <button className="btn" onClick={runPy} disabled={running||af.lang!=="python"} style={{background:running?T.r:T.g,color:"#111",padding:"3px 10px"}}>
                  {running?"■ Stop":"▶ Run"} <span style={{opacity:.5,fontSize:10}}>{MOD}↵</span>
                </button>
                <button className="bb" onClick={()=>setOutput([{t:"s",v:"Cleared.\n"}])}>🗑</button>
              </div>
            </div>
            <div ref={termRef} style={{flex:1,overflow:"auto",padding:"6px 12px",fontFamily:MF,fontSize:12,lineHeight:"19px",whiteSpace:"pre-wrap",wordBreak:"break-word"}}>
              {output.map((e,i)=><div key={i} style={{color:OC[e.t]||T.tb}}>{e.v}</div>)}
              {running&&<div style={{color:T.y}}><span className="blink">●</span> Executing...</div>}
            </div>
          </div>
        </div>

        {/* RIGHT PANEL */}
        {rp&&<div style={{width:300,background:T.sb,borderLeft:`1px solid ${T.br}`,display:"flex",flexDirection:"column",flexShrink:0,overflow:"hidden"}}>
          <div style={{padding:"8px 12px",borderBottom:`1px solid ${T.br}`,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <b style={{fontSize:12,color:T.tb}}>{{ai:"🤖 AI",vars:"📋 Variables",pkg:"📦 Packages",snip:"✂️ Snippets",hist:"🕐 History"}[rp]}</b>
            <button className="bb" onClick={()=>setRP(null)}>✕</button>
          </div>

          {rp==="ai"&&<>
            <div style={{flex:1,overflow:"auto",padding:8}}>
              {aiMsgs.map((m,i)=><div key={i} className={`msg ${m.role==="user"?"u":"a"}`}>
                <div style={{fontSize:10,color:T.td,marginBottom:3,fontWeight:600}}>{m.role==="user"?"You":"AI"}</div>{m.content}
              </div>)}
              {aiLoading&&<div style={{padding:8,color:T.p,fontSize:12}}><span className="blink">●</span> Thinking...</div>}
            </div>
            <div style={{padding:8,borderTop:`1px solid ${T.br}`,display:"flex",gap:6}}>
              <input className="inp" value={aiInput} onChange={e=>setAiInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendAI();}}} placeholder={apiKey?"Ask...":"Set API key"} style={{flex:1}}/>
              <button className={`btn ${apiKey?"btn-p":"btn-dim"}`} onClick={()=>sendAI()} disabled={aiLoading||!apiKey}>Ask</button>
            </div>
          </>}

          {rp==="vars"&&<div style={{flex:1,overflow:"auto",padding:8}}>
            {variables.length===0?<div style={{padding:20,textAlign:"center",color:T.td,fontSize:12}}>Run code to see variables.</div>:
            variables.map((v,i)=><div key={i} style={{marginBottom:4,padding:"6px 8px",background:T.bg,borderRadius:6,border:`1px solid ${T.br}`}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:2}}>
                <span style={{color:T.a1,fontFamily:MF,fontSize:12,fontWeight:600}}>{v.name}</span>
                <span style={{color:T.td,fontSize:10,background:T.sl,padding:"1px 6px",borderRadius:3}}>{v.type}</span>
              </div>
              <div style={{color:T.tb,fontFamily:MF,fontSize:11,whiteSpace:"pre-wrap",wordBreak:"break-all",maxHeight:60,overflow:"auto"}}>{v.value}</div>
            </div>)}
          </div>}

          {rp==="pkg"&&<>
            <div style={{padding:8,borderBottom:`1px solid ${T.br}`,display:"flex",gap:6}}>
              <input className="inp" value={pkgInput} onChange={e=>setPkgInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")installPkg();}} placeholder="Package" style={{flex:1}}/>
              <button className="btn" onClick={installPkg} disabled={pkgLoading} style={{background:T.o,color:"#111"}}>{pkgLoading?"...":"Install"}</button>
            </div>
            <div style={{flex:1,overflow:"auto",padding:6}}>{pkgList.sort().map((p,i)=><div key={i} style={{padding:"3px 8px",fontSize:11,color:T.tx}}><span style={{color:T.g,fontSize:8,marginRight:6}}>●</span>{p}</div>)}</div>
          </>}

          {rp==="snip"&&<>
            <div style={{display:"flex",borderBottom:`1px solid ${T.br}`,overflow:"auto"}}>
              {SNIPS.map((cat,i)=><button key={i} className="bb" onClick={()=>setSnippetCat(i)} style={{fontSize:11,padding:"6px 10px",borderBottom:i===snippetCat?`2px solid ${T.g}`:"none",color:i===snippetCat?T.tb:T.td,borderRadius:0}}>{cat.cat}</button>)}
            </div>
            <div style={{flex:1,overflow:"auto",padding:6}}>
              {SNIPS[snippetCat].items.map((s,i)=><div key={i} className="sc" onClick={()=>insertSnippet(s.c)}>
                <div style={{fontSize:12,fontWeight:600,color:T.tb,marginBottom:4}}>{s.n}</div>
                <pre style={{fontSize:10,color:T.td,fontFamily:MF,whiteSpace:"pre-wrap",maxHeight:48,overflow:"hidden"}}>{s.c.slice(0,80)}</pre>
              </div>)}
            </div>
          </>}

          {rp==="hist"&&<div style={{flex:1,overflow:"auto",padding:8}}>
            {execHist.length===0?<div style={{padding:20,textAlign:"center",color:T.td,fontSize:12}}>No runs yet.</div>:
            execHist.map((h,i)=><div key={i} style={{padding:"6px 8px",marginBottom:4,background:T.bg,borderRadius:6,border:`1px solid ${T.br}`,borderLeft:`3px solid ${h.ok?T.g:T.r}`}}>
              <div style={{display:"flex",justifyContent:"space-between",fontSize:11}}><span style={{color:T.tb,fontWeight:600}}>{h.file}</span><span style={{color:T.td}}>{h.time}</span></div>
              <div style={{fontSize:10,color:T.td,marginTop:2}}>{h.dur} • {h.lines} lines • {h.ok?"✅":"❌"}</div>
            </div>)}
          </div>}
        </div>}
      </div>

      {/* STATUS */}
      <div style={{height:22,background:T.a2,display:"flex",alignItems:"center",justifyContent:"space-between",padding:"0 10px",fontSize:11,color:"#c0caf5",flexShrink:0,userSelect:"none"}}>
        <div style={{display:"flex",gap:12}}><b>Venkata</b><span>{af.lang==="python"?"🐍 Python":"📄"}</span><span>{curInfo}</span><span>{lineCount} lines</span></div>
        <div style={{display:"flex",gap:12}}><span>{themeName}</span><span>{apiKey?"🤖 AI ✓":"AI: no key"}</span><span>{pyRef.current?"Pyodide ✓":"Idle"}</span></div>
      </div>

      {/* SETTINGS */}
      {settingsOpen&&<><div className="mbg" onClick={()=>setSettingsOpen(false)}/><div className="mdl" style={{width:460,maxHeight:"80vh"}}>
        <div style={{padding:"14px 18px",borderBottom:`1px solid ${T.br}`,display:"flex",justifyContent:"space-between"}}><b style={{fontSize:14,color:T.tb}}>⚙️ Settings</b><button className="bb" onClick={()=>setSettingsOpen(false)}>✕</button></div>
        <div style={{padding:18,overflow:"auto"}}>
          <div style={{marginBottom:16}}><div style={{fontSize:12,color:T.td,fontWeight:600,marginBottom:6}}>Theme</div>
            <div style={{display:"flex",flexWrap:"wrap",gap:6}}>{Object.keys(TH).map(n=><button key={n} className="btn" onClick={()=>{setThemeName(n);if(EL)EL.saveSettings({theme:n,apiKey});}} style={{background:TH[n].bg,color:TH[n].tb,border:`2px solid ${n===themeName?T.a1:T.br}`}}>{n}</button>)}</div>
          </div>
          <div style={{marginBottom:16}}><div style={{fontSize:12,color:T.td,fontWeight:600,marginBottom:6}}>Anthropic API Key</div>
            <input className="inp" value={apiKey} onChange={e=>setApiKey(e.target.value)} onBlur={()=>{if(EL)EL.saveSettings({theme:themeName,apiKey});}} placeholder="sk-ant-api03-..." type="password" style={{width:"100%",fontFamily:MF,boxSizing:"border-box"}}/>
            <div style={{fontSize:10,color:T.td,marginTop:4}}>console.anthropic.com • Stored encrypted locally</div>
          </div>
          <div><div style={{fontSize:12,color:T.td,fontWeight:600,marginBottom:6}}>Shortcuts</div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"4px 16px",fontSize:11}}>{CMDS.filter(c=>c.k).map(c=><div key={c.id} style={{display:"flex",justifyContent:"space-between",padding:"3px 0"}}><span>{c.l}</span><kbd>{c.k}</kbd></div>)}</div>
          </div>
        </div>
      </div></>}

      {/* COMMAND PALETTE */}
      {cmdOpen&&<><div className="mbg" onClick={()=>setCmdOpen(false)}/><div className="mdl" style={{width:500,maxHeight:"60vh",top:"20%",transform:"translateX(-50%)"}}>
        <div style={{padding:"10px 14px",borderBottom:`1px solid ${T.br}`,display:"flex",alignItems:"center",gap:8}}>
          🔍<input className="inp" value={cmdFilter} onChange={e=>setCmdFilter(e.target.value)} onKeyDown={e=>{if(e.key==="Escape")setCmdOpen(false);if(e.key==="Enter"&&filteredCmds[0])execCmd(filteredCmds[0].id);}} placeholder="Type a command..." autoFocus style={{flex:1,background:"transparent",border:"none",fontSize:14}}/>
        </div>
        <div style={{overflow:"auto",maxHeight:400}}>{filteredCmds.map((c,i)=><div key={c.id} className={`cmd-row${i===0?" first":""}`} onClick={()=>execCmd(c.id)}>
          <div style={{display:"flex",alignItems:"center",gap:10}}><span style={{fontSize:14}}>{c.i}</span><span style={{fontSize:13,color:T.tb}}>{c.l}</span></div>
          {c.k&&<kbd>{c.k}</kbd>}
        </div>)}</div>
      </div></>}
    </div>
  );
}
