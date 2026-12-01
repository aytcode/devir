import {compare,fingerprint,labels,safePath,snapshot} from "./core.js";
const $=id=>document.getElementById(id);
const sides={},versions={old:0,new:0};
const pending=new Set();
let page=0;
const pageSize=60;
let changes=[],filter="all",selected,pick="old",demo=true,renderId=0;
const enc=new TextEncoder();
const bytes=n=>n<1024?n+" B":n<1048576?(n/1024).toFixed(1)+" KB":(n/1048576).toFixed(1)+" MB";
function el(tag,text,cls){
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  if(cls)node.className=cls;
  return node;
}
function save(name,blob){
  const url=URL.createObjectURL(blob),link=el("a");
  link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function saveJSON(name,data){save(name,new Blob([JSON.stringify(data,null,2)],{type:"application/json"}))}
function modal(title){
  $("modalTitle").textContent=title;$("modalBody").replaceChildren();
  if(!$("modal").open)$("modal").showModal();
  return $("modalBody");
}
function action(parent,text,fn){
  const button=el("button",text,"action");button.onclick=fn;parent.append(button);return button;
}
function recordKey(change){
  return "devir.review."+JSON.stringify([sides.old.name,sides.new.name,change.old?.path,change.old?.hash,change.next?.path,change.next?.hash]);
}
function review(change){
  try{return JSON.parse(localStorage.getItem(recordKey(change)))||{}}catch{return {}}
}
function storeReview(change,values){
  try{localStorage.setItem(recordKey(change),JSON.stringify({...review(change),...values}))}
  catch{$("status").textContent="Tarayıcı inceleme notunu kaydedemedi."}
}
function counts(){
  return Object.fromEntries(Object.keys(labels).map(type=>[type,changes.filter(c=>c.type===type).length]));
}
function render(){
  for(const side of ["old","new"]){
    const source=sides[side];
    $(side+"Name").textContent=source.name;
    $(side+"Meta").textContent=source.files.length+" dosya · "+bytes(source.files.reduce((n,f)=>n+f.size,0));
  }
  $("mode").textContent=demo?"Örnek karşılaştırma":(sides.old.example||sides.new.example?"Bir kaynak örnektir · Diğer klasörü de seçebilirsin.":"Kendi karşılaştırman");
  const c=counts(),f=$("filters");f.replaceChildren();
  for(const [key,name] of Object.entries({all:"Tümü",...labels,unread:"İncelenmedi"})){
    const count=key==="all"?changes.length:key==="unread"?changes.filter(d=>d.type!=="same"&&!review(d).done).length:c[key];
    const b=el("button",name+" "+count);
    b.setAttribute("aria-pressed",key===filter);b.onclick=()=>{filter=key;page=0;render()};f.append(b);
  }
  const query=$("search").value.toLocaleLowerCase("tr");
  const visible=changes.filter(d=>(filter==="all" || d.type===filter || (filter==="unread"&&d.type!=="same"&&!review(d).done))&&
    [d.old?.path,d.next?.path].some(path=>path?.toLocaleLowerCase("tr").includes(query)));
  page=Math.min(page,Math.max(0,Math.ceil(visible.length/pageSize)-1));
  const slice=visible.slice(page*pageSize,(page+1)*pageSize);
  if(!slice.includes(selected))selected=slice[0];
  const list=$("rows");list.replaceChildren();
  for(const d of slice){
    const path=(d.next||d.old).path;
    const row=el("button",undefined,"file"+(selected===d?" active":""));row.setAttribute("aria-pressed",selected===d);
    const name=el("span");name.append(el("strong",(review(d).done?"✓ ":"")+path.split("/").at(-1)),el("small",path.includes("/")?path.slice(0,path.lastIndexOf("/")):"Kök dizin"));
    row.append(name,el("em",labels[d.type],d.type));row.onclick=()=>{selected=d;render();if(matchMedia("(max-width:650px)").matches)$("detail").scrollIntoView({block:"start"})};list.append(row);
  }
  if(!visible.length)list.append(el("p","Eşleşen dosya bulunamadı.","empty"));
  if(visible.length>pageSize){
    const nav=el("div",undefined,"pager");
    const previous=el("button","Önceki"),next=el("button","Sonraki");
    previous.disabled=page===0;next.disabled=(page+1)*pageSize>=visible.length;
    previous.onclick=()=>{page--;render()};next.onclick=()=>{page++;render()};
    nav.append(previous,el("span",(page+1)+" / "+Math.ceil(visible.length/pageSize)),next);list.append(nav);
  }
  detail();
}
async function detail(){
  const token=++renderId, box=$("detail"), d=selected;
  box.replaceChildren();if(!d){box.append(el("p","İncelemek için listeden bir dosya seç.","empty"));return}
  const path=(d.next||d.old).path;
  box.append(el("span",labels[d.type],"tag "+d.type),el("h3",path.split("/").at(-1)));
  for(const [side,label] of [["old","ÖNCEKİ TESLİM"],["next","YENİ TESLİM"]]){
    const file=d[side];box.append(el("span",label,"detailkey"),el("span",file?file.path+" · "+bytes(file.size):"—","path"));
  }
  if(d.next){
    const copies=sides.new.files.filter(f=>f.hash===d.next.hash && f.path!==d.next.path);
    if(copies.length)box.append(el("p","Aynı içerik ayrıca: "+copies.map(f=>f.path).join(", "),"path"));
  }
  const details=el("details");details.append(el("summary","SHA-256 parmak izleri"));
  for(const f of [d.old,d.next].filter(Boolean))details.append(el("code",f.hash,"path"));
  box.append(details);
  const info=review(d),lbl=el("label",undefined,"review"),cb=el("input");cb.type="checkbox";cb.checked=!!info.done;
  cb.onchange=()=>{storeReview(d,{done:cb.checked});render()};
  lbl.append(cb,document.createTextNode("İncelendi"));const note=el("textarea");note.placeholder="Teslim notu ekle…";note.setAttribute("aria-label","Teslim notu");note.value=info.note||"";
  note.oninput=()=>storeReview(d,{note:note.value});box.append(lbl,note);
  if(d.type==="modified" && d.old.file && d.next.file && Math.max(d.old.size,d.next.size)<=65536 && /\.(txt|md|js|css|html|json|csv|yaml|yml|svg|ts)$/i.test(path)){
    const [before,after]=await Promise.all([d.old.file.text(),d.next.file.text()]);
    if(token!==renderId)return;
    const lines=Diff.diffLines(before,after,{timeout:160});
    if(!lines)return;
    const diff=el("details");diff.open=true;diff.append(el("summary","Satır değişiklikleri"));
    const pre=el("pre");for(const part of lines){const prefix=part.added?"+ ":part.removed?"− ":"  ";const line=el("span",part.value.trimEnd().split("\n").map(s=>prefix+s).join("\n")+"\n");line.style.color=part.added?"#255c38":part.removed?"#a03f35":"#566156";pre.append(line)}
    diff.append(pre);box.append(diff);
  }
}
function recompute(){changes=compare(sides.old.files,sides.new.files);filter="all";page=0;$("search").value="";selected=null;render()}
$("search").oninput=()=>{page=0;render()};
function choose(side){
  pick=side;const parent=modal(side==="old"?"Önceki teslim":"Yeni teslim");
  parent.append(el("p","Klasörü cihazından seç veya daha önce kaydettiğin dosya envanterini aç."));
  action(parent,"Klasör aç",()=>{$("modal").close();$("directory").click()});
  action(parent,"Envanter aç (.json)",()=>{$("modal").close();$("manifest").click()});
  action(parent,"Boş klasörle karşılaştır",()=>{
    $("modal").close();replace(side,async()=>({name:"Boş klasör",files:[]}));
  });
  action(parent,"Bu kaynağın envanterini kaydet",()=>{
    const source=sides[side];
    saveJSON("devir-"+side+".json",{kind:"devir.snapshot",version:1,name:source.name,files:source.files.map(({path,size,hash})=>({path,size,hash}))});
  });
}
document.querySelectorAll("[data-pick]").forEach(b=>b.onclick=()=>choose(b.dataset.pick));
async function replace(side,load){
  const token=++versions[side];pending.add(side);$("package").disabled=true;
  try{
    const value=await load(message=>{if(token===versions[side])$("status").textContent=message});
    if(token!==versions[side])return;
    sides[side]=value;demo=false;recompute();$("status").textContent="Karşılaştırma güncellendi.";
  }catch(error){if(token===versions[side])$("status").textContent="Kaynak açılamadı. "+error.message}
  finally{if(token===versions[side])pending.delete(side);$("package").disabled=pending.size>0}
}
$("directory").onchange=e=>{
  const files=[...e.target.files], side=pick;e.target.value="";if(!files.length)return;
  replace(side,async progress=>{
    const records=[];
    for(const [i,file] of files.entries()){
      const parts=file.webkitRelativePath.split("/"),path=parts.slice(1).join("/");
      if(!safePath(path))throw Error("Desteklenmeyen dosya yolu.");
      progress((i+1)+" / "+files.length+" içerik taranıyor…");
      records.push({path,size:file.size,hash:await fingerprint(file),file});
    }
    return {name:files[0].webkitRelativePath.split("/")[0],files:records};
  });
};
$("manifest").onchange=e=>{
  const file=e.target.files[0],side=pick;e.target.value="";if(file)replace(side,async()=>snapshot(JSON.parse(await file.text())));
};
function report(){
  const doc=document.implementation.createHTMLDocument("Devir · Teslim raporu");
  const charset=el("meta");charset.setAttribute("charset","utf-8");doc.head.prepend(charset);
  doc.documentElement.lang="tr";const style=el("style");style.textContent="body{font:16px system-ui;margin:5vw;color:#173e36}table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:8px;border-bottom:1px solid #ccc;overflow-wrap:anywhere}h1{letter-spacing:-.04em}";doc.head.append(style);
  doc.body.append(el("h1","Teslim farkları"),el("p",sides.old.name+" → "+sides.new.name));
  const table=el("table"),head=el("tr");for(const col of ["Durum","Önceki yol","Yeni yol","İnceleme","Teslim notu"])head.append(el("th",col));table.append(head);
  for(const d of changes){const r=review(d),row=el("tr");for(const col of [labels[d.type],d.old?.path||"—",d.next?.path||"—",r.done?"İncelendi":"Bekliyor",r.note||""])row.append(el("td",col));table.append(row)}
  doc.body.append(table);return "<!doctype html>\n"+doc.documentElement.outerHTML;
}
$("package").onclick=()=>{
  const box=modal("Teslim paketi");
  const payload=changes.filter(d=>["added","modified"].includes(d.type)),total=payload.reduce((n,d)=>n+d.next.size,0);
  box.append(el("p",payload.length+" yeni veya değişmiş dosya ("+bytes(total)+"). Taşıma ve kaldırma kayıtları işlem listesine eklenir."));
  action(box,"İnceleme raporunu indir (.html)",()=>save("devir-rapor.html",new Blob([report()],{type:"text/html;charset=utf-8"})));
  const zip=action(box,"Fark paketini indir (.zip)",async()=>{
    zip.disabled=true;status.textContent="Paket hazırlanıyor…";
    try{
      const files=Object.create(null);
      files["rapor.html"]=enc.encode(report());
      files["islemler.json"]=enc.encode(JSON.stringify(changes.filter(d=>d.type!=="same").map(d=>({islem:d.type,once:d.old?.path,sonra:d.next?.path,onceSHA256:d.old?.hash,sonraSHA256:d.next?.hash})),null,2));
      for(const d of payload)files["dosyalar/"+d.next.path]=new Uint8Array(await d.next.file.arrayBuffer());
      const data=fflate.zipSync(files,{level:0});
      save("devir-fark.zip",new Blob([data],{type:"application/zip"}));status.textContent="Paket hazır.";
    }catch{status.textContent="Paket oluşturulamadı. Raporu ayrı indirebilirsin."}finally{zip.disabled=false}
  });
  const status=el("p","","status");status.setAttribute("role","status");box.append(status);
  if(payload.some(d=>!d.next.file)){zip.disabled=true;status.textContent="Dosya içeren ZIP için yeni teslimin kaynak klasörünü aç. Envanterle HTML raporu alabilirsin."}
};
$("help").onclick=()=>{
  const box=modal("Devir nasıl çalışır?");
  for(const text of ["Önceki ve yeni teslim için birer klasör seç. SHA-256 taraması cihazında çalışır. Dosyaların içeriği sunucuya gönderilmez.","Yolu sabit kalan dosyalar önce karşılaştırılır. Kalanlar içinde aynı içerik iki tarafta da tekse taşıma eşleşmesi yapılır. Birden çok aday varsa dosyalar ayrı listelenir.","Envanter, dosya yollarını, boyutları ve parmak izlerini saklar. Eski klasörü yanında taşımadan bir sonraki teslimi karşılaştırabilirsin.","İnceleme notları bu tarayıcıda tutulur. Paylaşmak için HTML raporunu indir. ZIP değişmiş dosyaları ve işlem listesini içerir; uygulama diskte değişiklik yapmaz."])box.append(el("p",text));
};
async function start(){
  const shared={"renkler.json":'{ "vurgu": "#9cab68" }',"README.md":"Kıyı Atölyesi / marka teslimi"};
  const left={...shared,"marka/brief.md":"Başlık: Kıyı Atölyesi\nTeslim: taslak\nRenk: adaçayı","logo/isaret.svg":'<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><circle cx="20" cy="20" r="16"/></svg>',"arsiv/notlar.txt":"İlk eskiz notları"};
  const right={...shared,"marka/brief.md":"Başlık: Kıyı Atölyesi\nTeslim: baskı onayı\nRenk: adaçayı","vektor/isaret.svg":left["logo/isaret.svg"],"baski/olculer.csv":"Malzeme,En,Boy\nKart,85,55","web/tema.css":":root { --vurgu: #9cab68; }"};
  for(const [side,data,name] of [["old",left,"Kıyı · Taslak"],["new",right,"Kıyı · Teslim"]]){
    const files=[];
    for(const [path,text] of Object.entries(data)){const file=new Blob([text]);files.push({path,size:file.size,hash:await fingerprint(file),file})}
    sides[side]={name,files,example:true};
  }
  recompute();
}
await start();
