import {safePath} from "./core.js";
import {el,save} from "./ui.js";

const $=id=>document.getElementById(id);
const encoder=new TextEncoder();
const textTypes=/\.(?:html?|mdx?|txt|js[x]?|ts[x]?|vue|svelte|css|json|ya?ml|csv)$/i;
const rules=[
  [/\blorem ipsum\b|\[şirket adı\]|\[proje adı\]|your company name/i,"Örnek metin"],
  [/\b(?:TODO|FIXME)\b|buraya (?:metin|açıklama) (?:ekle|yaz)/i,"Tamamlanmamış içerik"],
  [/<title>\s*(?:vite(?:\s*\+[^<]*)?|react app|create next app|untitled|document)\s*<\/title>/i,"Şablon sayfa başlığı"],
  [/href\s*=\s*["'](?:#|https?:\/\/example\.com\/?|)["']/i,"Örnek veya boş bağlantı"],
  [/oyunun kurallarını değiştir|geleceği bugün keşfet|unlock your potential|revolutionize your workflow/i,"Genel tanıtım cümlesi"]
];
function exclusion(path){
  if(/(?:^|\/)(?:node_modules|\.git|\.next|\.cache|__pycache__|\.venv)(?:\/|$)/i.test(path))return "Yerel çalışma klasörü";
  if(/(?:^|\/)(?:\.env(?:\.(?!example$|sample$|template$).*)?|.*\.(?:pem|pfx|key))$/i.test(path))return "Özel yapılandırma dosyası";
  if(/(?:^|\/)(?:\.DS_Store|Thumbs\.db|~\$[^/]*|[^/]*\.(?:bak|tmp|log))$/i.test(path))return "Geçici veya yedek dosya";
  return "";
}
function findings(row){
  const result=[];
  if(/(?:^|[\/_. -])(?:taslak|draft|final[ _-]*final)(?=[\/_. -]|$)/i.test(row.target))result.push("Dosya yolunda taslak veya yinelenen sürüm adı var.");
  if(row.file.size===0 && !row.content)result.push("Dosya boş.");
  if(row.content!==null){
    const lines=row.content.split(/\r?\n/);
    for(const [regex,reason] of rules){
      const i=lines.findIndex(line=>regex.test(line));
      if(i!==-1)result.push(reason+" · Satır "+(i+1));
    }
  }
  return result;
}
function checkPackageLinks(){
  const paths=new Set(records.filter(r=>r.include).map(r=>r.target));
  for(const row of records){
    row.links=[];
    if(!row.include || row.content===null || !/\.html?$/i.test(row.target))continue;
    const seen=new Set();
    for(const match of row.content.matchAll(/<(?:a|img|link|script|source)\b[^>]*?\s(?:src|href)\s*=\s*(["'])([^"']+)\1/gi)){
      const href=match[2].split(/[?#]/,1)[0];
      if(!href || /^(?:[a-z]+:|\/\/)|[{}<>]/i.test(href))continue;
      let local;
      try{local=decodeURIComponent(new URL(href,new URL(row.target.split("/").map(encodeURIComponent).join("/"),"https://project.invalid/")).pathname.slice(1))}
      catch{continue}
      if(!/\.[a-z0-9]{1,10}$/i.test(local) || paths.has(local) || seen.has(local))continue;
      seen.add(local);row.links.push("Pakette bağlantı hedefi bulunamadı · "+href);
    }
  }
}
function valid(path){
  return safePath(path) && !/[<>|?*"]/.test(path) && path.split("/").every(s=>!/[ .]$/.test(s)&&! /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s));
}
let project="",records=[],current,filter="all",page=0,importId=0,loading=false,example=true;
function type(row){return !row.include?"excluded":(row.issues.length || row.links?.length)?"attention":"ready"}
const states={all:"Tümü",attention:"İncele",ready:"Hazır",excluded:"Paket dışı"};
async function readContent(row){
  if(row.read || row.file.size>256*1024 || !textTypes.test(row.path))return;
  row.read=true;
  try{
    const data=new Uint8Array(await row.file.arrayBuffer());
    const value=new TextDecoder("utf-8",{fatal:true}).decode(data);
    if(!value.includes("\u0000")){row.content=row.original=value;row.bom=data[0]===239&&data[1]===187&&data[2]===191}
  }catch{/* Binary and non-UTF-8 files are kept byte-for-byte. */}
}
function makeRecord(path,file){
  const reason=exclusion(path);
  return {path,target:path,file,reason,include:!reason,original:null,content:null,issues:[],read:false};
}
function updateList({keepEditor=false}={}){
  const query=$("prepSearch").value.toLocaleLowerCase("tr");
  const counts={all:records.length,ready:0,attention:0,excluded:0};
  records.forEach(r=>counts[type(r)]++);
  $("packageMeta").textContent=(records.length-counts.excluded)+" dosya pakette · "+counts.attention+" inceleme · "+counts.excluded+" paket dışı";
  $("prepareZip").disabled=loading || counts.all===counts.excluded;
  $("projectName").textContent=project;
  $("origin").textContent=example?"ÖRNEK PROJE":"PROJE KLASÖRÜ";
  const filters=$("prepFilters");filters.replaceChildren();
  for(const [key,name] of Object.entries(states)){
    const button=el("button",name+" "+counts[key]);button.setAttribute("aria-pressed",key===filter);
    button.onclick=()=>{filter=key;page=0;updateList()};filters.append(button);
  }
  const matches=records.filter(r=>(filter==="all" || filter===type(r)) && (r.path+" "+r.target).toLocaleLowerCase("tr").includes(query));
  page=Math.min(page,Math.max(0,Math.ceil(matches.length/50)-1));
  const shown=matches.slice(page*50,page*50+50);
  if(!keepEditor && !shown.includes(current))current=shown[0];
  const list=$("prepRows");list.replaceChildren();
  for(const row of shown){
    const button=el("button",undefined,"file"+(current===row?" active":"")),name=el("span");
    button.setAttribute("aria-pressed",current===row);
    name.append(el("strong",row.target.split("/").at(-1)),el("small",row.target.includes("/")?row.target.slice(0,row.target.lastIndexOf("/")):"Kök dizin"));
    button.append(name,el("em",states[type(row)],type(row)));
    button.onclick=()=>{current=row;updateList();if(matchMedia("(max-width:650px)").matches)$("prepDetail").scrollIntoView({block:"start"})};list.append(button);
  }
  if(!shown.length)list.append(el("p","Bu seçimde dosya bulunamadı.","empty"));
  if(matches.length>50){
    const nav=el("div",undefined,"pager"),back=el("button","Önceki"),next=el("button","Sonraki");
    back.disabled=!page;next.disabled=(page+1)*50>=matches.length;
    back.onclick=()=>{page--;updateList()};next.onclick=()=>{page++;updateList()};
    nav.append(back,el("span",(page+1)+" / "+Math.ceil(matches.length/50)),next);list.append(nav);
  }
  if(!keepEditor)detail();
}
function detail(){
  const row=current,box=$("prepDetail");box.replaceChildren();
  if(!row){box.append(el("p","Dosyayı düzenlemek için listeden seç.","hint"));return}
  const heading=el("h3",row.path.split("/").at(-1)),include=el("input"),check=el("label",undefined,"review");
  include.type="checkbox";include.checked=row.include;check.append(include,document.createTextNode("Teslim paketine dahil et"));
  box.append(heading,el("div",row.path,"path"),check);
  if(row.reason)box.append(el("p",row.reason+" · varsayılan seçim paket dışı.","hint"));
  include.onchange=async()=>{
    row.include=include.checked;
    if(row.include)await readContent(row);
    row.issues=findings(row);checkPackageLinks();updateList();
  };
  const pathInput=el("input"),pathLabel=el("label","Paketteki yol","field");
  pathInput.value=row.target;pathLabel.append(pathInput);box.append(pathLabel);
  const messages=el("div");box.append(messages);
  function showIssues(){messages.replaceChildren(...[...row.issues,...(row.links||[])].map(t=>el("p",t,"finding")))}
  showIssues();
  pathInput.oninput=()=>{row.target=pathInput.value;row.issues=findings(row);checkPackageLinks();showIssues();updateList({keepEditor:true})};
  if(row.content!==null){
    const area=el("textarea",undefined,"source");area.value=row.content;area.spellcheck=false;
    const label=el("label","Paket kopyasındaki içerik","field");label.append(area);box.append(label);
    if(/<title>\s*(?:vite(?:\s*\+[^<]*)?|react app|create next app|untitled|document)\s*<\/title>/i.test(row.content)){
      const fix=el("button","Şablon başlığını proje adıyla değiştir");
      fix.onclick=()=>{
        const title=project.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
        area.value=area.value.replace(/<title>\s*(?:vite(?:\s*\+[^<]*)?|react app|create next app|untitled|document)\s*<\/title>/i,()=>"<title>"+title+"</title>");
        area.dispatchEvent(new Event("input"));detail();
      };
      box.append(fix);
    }
    area.oninput=()=>{row.content=area.value;row.issues=findings(row);checkPackageLinks();showIssues();updateList({keepEditor:true})};
  }else if(row.include)box.append(el("p","Dosya pakete özgün baytlarıyla eklenir.","hint"));
  const reset=el("button","Bu dosyanın düzenlemelerini sıfırla");
  reset.onclick=()=>{row.target=row.path;row.content=row.original;row.include=!row.reason;row.issues=findings(row);checkPackageLinks();updateList()};
  box.append(reset);
}
async function openProject(name,entries,isExample){
  const token=++importId;loading=true;$("prepareZip").disabled=true;
  const rows=[];
  try{
    for(const [i,{path,file}] of entries.entries()){
      if(token!==importId)return;
      const row=makeRecord(path,file);
      if(row.include)await readContent(row);
      row.issues=findings(row);rows.push(row);
      if(i%100===0){$("prepStatus").textContent=(i+1)+" / "+entries.length+" dosya inceleniyor…";await new Promise(resolve=>setTimeout(resolve,0))}
    }
    if(token!==importId)return;
    rows.sort((a,b)=>Number(!a.include)-Number(!b.include) || Number(!a.issues.length)-Number(!b.issues.length) || a.path.localeCompare(b.path,"tr"));
    records=rows;checkPackageLinks();current=rows[0];project=name;example=isExample;filter="all";page=0;
    $("prepSearch").value="";$("shipName").value=name;$("shipNote").value="";
    $("prepStatus").textContent="";
  }catch{$("prepStatus").textContent="Klasör okunamadı. Kaynağı tekrar seç."}
  finally{if(token===importId){loading=false;updateList()}}
}
function route(){
  const compare=location.hash==="#farklar";
  $("prep").hidden=compare;$("compareView").hidden=!compare;
  for(const [id,active] of [["prepLink",!compare],["diffLink",compare]]){
    if(active)$(id).setAttribute("aria-current","page");else $(id).removeAttribute("aria-current");
  }
}
window.addEventListener("hashchange",route);route();
$("prepSearch").oninput=()=>{page=0;updateList()};
$("openProject").onclick=()=>$("projectInput").click();
$("projectInput").onchange=e=>{
  const files=[...e.target.files];e.target.value="";
  if(files.length)openProject(files[0].webkitRelativePath.split("/")[0],files.map(file=>({file,path:file.webkitRelativePath.split("/").slice(1).join("/")})),false);
};
function pathError(rows){
  const paths=new Set(),dirs=new Set();
  for(const row of rows){
    if(!valid(row.target))return "Geçersiz paket yolu: "+row.target;
    const path=row.target.normalize("NFC").toLowerCase();
    if(paths.has(path)||dirs.has(path))return "Paket yolu çakışıyor: "+row.target;
    paths.add(path);
    let parent="";
    for(const part of path.split("/").slice(0,-1)){
      parent=parent?parent+"/"+part:part;
      if(paths.has(parent))return "Dosya ve klasör yolu çakışıyor: "+row.target;
      dirs.add(parent);
    }
  }
  return "";
}
$("prepareZip").onclick=()=>{
  const included=records.filter(r=>r.include),errors=pathError(included);
  const issues=included.filter(r=>type(r)==="attention").length;
  $("shipSummary").textContent=included.length+" dosya seçildi. "+(issues?issues+" dosyada inceleme işareti var.":"Seçilen dosyalarda tanımlı inceleme kurallarına takılan içerik yok.");
  $("shipStatus").textContent=errors;$("shipDownload").disabled=!!errors;$("shipDialog").showModal();
};
$("shipDownload").onclick=async()=>{
  const included=records.filter(r=>r.include),title=$("shipName").value.trim(),note=$("shipNote").value.trim();
  if(!title){$("shipStatus").textContent="Teslim adını gir.";$("shipName").focus();return}
  const error=pathError(included);if(error){$("shipStatus").textContent=error;return}
  $("shipDownload").disabled=true;
  try{
    const zip=Object.create(null);
    for(const [i,row] of included.entries()){
      $("shipStatus").textContent=(i+1)+" / "+included.length+" dosya paketleniyor…";
      zip["proje/"+row.target]=row.content!==row.original?encoder.encode((row.bom?"\uFEFF":"")+row.content):new Uint8Array(await row.file.arrayBuffer());
    }
    zip["TESLIM.md"]=encoder.encode("# "+title+"\n\n"+(note?note+"\n\n":"")+"## Paket içeriği\n\n"+included.map(r=>"- proje/"+r.target).join("\n")+"\n");
    save((title.replace(/[<>:"/\\|?*\x00-\x1f]/g,"-")||"proje")+"-teslim.zip",new Blob([fflate.zipSync(zip,{level:0})],{type:"application/zip"}));
    $("shipStatus").textContent="Teslim paketi hazır.";
  }catch{$("shipStatus").textContent="ZIP hazırlanamadı. Büyük dosyaları ayrı paketlemeyi dene."}
  finally{$("shipDownload").disabled=false}
};
const samples={
  "site/index.html":'<!doctype html>\n<html lang="tr">\n<head><title>Vite + React</title></head>\n<body>\n<h1>Kıyı Atölyesi</h1>\n<p>Lorem ipsum dolor sit amet.</p>\n<a href="#">Kataloğu aç</a>\n</body>\n</html>',
  "kimlik/renkler.css":":root {\n  --cam: #19453a;\n  --kum: #f6f5ee;\n}\n",
  "baski/olculer.csv":"Malzeme,En,Boy\nKart,85,55\n",
  "tanitim/taslak.md":"# Kıyı Atölyesi\n\nTODO: Kısa tanıtım metnini ekle.\n",
  "README.md":"# Kıyı Atölyesi\n\nWeb sayfasını görmek için site/index.html dosyasını aç.\n",
  "arsiv/olculer.csv.bak":"Malzeme,En,Boy\nKart,80,50\n"
};
await openProject("Kıyı Atölyesi",Object.entries(samples).map(([path,text])=>({path,file:new Blob([text])})),true);
