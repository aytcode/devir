export const labels = {modified:"Değişti", moved:"Taşındı", added:"Eklendi", removed:"Kaldırıldı", same:"Aynı"};
export function safePath(path) {
  return typeof path==="string" && path.length>0 && !/[\\:\x00-\x1f]/.test(path) &&
    path.split("/").every(part=>part && part!=="." && part!=="..");
}
export function snapshot(data) {
  if(data?.version!==1 || data.kind!=="devir.snapshot" || typeof data.name!=="string" || !Array.isArray(data.files))
    throw Error("Bu dosya bir Devir envanteri değil.");
  const paths=new Set();
  const files=data.files.map(({path,size,hash})=>{
    if(!safePath(path) || paths.has(path) || !Number.isSafeInteger(size) || size<0 || !/^[a-f0-9]{64}$/.test(hash))
      throw Error("Envanterde geçersiz veya tekrarlanan kayıt var.");
    paths.add(path);
    return {path,size,hash};
  });
  return {name:data.name,files};
}
export function compare(before,after) {
  const previous=new Map(before.map(f=>[f.path,f])), remaining=new Map(after.map(f=>[f.path,f]));
  const changes=[];
  for(const [path,old] of previous) {
    const next=remaining.get(path);
    if(!next) continue;
    changes.push({type:old.hash===next.hash?"same":"modified",old,next});
    previous.delete(path);remaining.delete(path);
  }
  const groups=files=>{
    const result=new Map();
    for(const file of files){
      const key=file.hash+":"+file.size;
      if(!result.has(key)) result.set(key,[]);
      result.get(key).push(file);
    }
    return result;
  };
  const added=groups(remaining.values());
  for(const [key,lost] of groups(previous.values())){
    const found=added.get(key);
    if(lost.length!==1 || found?.length!==1) continue;
    changes.push({type:"moved",old:lost[0],next:found[0]});
    previous.delete(lost[0].path);remaining.delete(found[0].path);
  }
  previous.forEach(old=>changes.push({type:"removed",old}));
  remaining.forEach(next=>changes.push({type:"added",next}));
  const order=Object.keys(labels);
  return changes.sort((a,b)=>order.indexOf(a.type)-order.indexOf(b.type) ||
    (a.next||a.old).path.localeCompare((b.next||b.old).path,"tr"));
}
export async function fingerprint(file) {
  const hasher=await hashwasm.createSHA256();
  const reader=file.stream().getReader();
  try{
    while(true){const {done,value}=await reader.read();if(done)break;hasher.update(value)}
    return hasher.digest();
  }finally{reader.releaseLock()}
}
