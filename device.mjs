// Optional local trust. The nonextractable key and wrapped password remain in
// this browser's IndexedDB, never in SillyTavern settings or exported backups.
// Same-origin code can use this key; this is convenience, not a separate vault.
const DB='keyring-device-v1', TABLE='vaults';
const aad=id=>new TextEncoder().encode('keyring-device-v1:'+id);
export const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
export function newId(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');}
async function access(id,mode,operation){
 if(!validId(id)||!globalThis.indexedDB)throw Error('本机存储不可用');
 const db=await new Promise((resolve,reject)=>{
  const r=indexedDB.open(DB,1);
  r.onupgradeneeded=()=>r.result.createObjectStore(TABLE);
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  r.onblocked=()=>reject(Error('本机存储被占用'));
 });
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction(TABLE,mode),req=operation(tx.objectStore(TABLE));
  tx.oncomplete=()=>resolve(req.result);tx.onabort=tx.onerror=()=>reject(tx.error||req.error);
 });}finally{db.close();}
}
export async function remember(id,password){
 const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(id)},key,new TextEncoder().encode(password));
 await access(id,'readwrite',s=>s.put({key,iv,cipher},id));
}
export async function has(id){return !!(await access(id,'readonly',s=>s.get(id)));}
export async function unlock(id){
 const r=await access(id,'readonly',s=>s.get(id));
 if(!r)throw Error('本机未记住密码，请手动解锁');
 const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:r.iv,additionalData:aad(id)},r.key,r.cipher);
 return new TextDecoder().decode(bytes);
}
export async function forget(id){if(validId(id))await access(id,'readwrite',s=>s.delete(id));}
