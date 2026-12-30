export const VERSION=1;
export const fresh=()=>({version:VERSION,sites:[],bindings:[],trash:[]});
export const uid=()=>crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), n=>n.toString(16).padStart(2,'0')).join('');
export const text=(v,max=300)=>typeof v==='string'?v.trim().slice(0,max):'';
export const mask=v=>v.length>8?'•••• '+v.slice(-4):'••••';
export function root(value){
 const u=new URL(value.trim());
 if(u.username||u.password||u.search||u.hash) throw Error('地址不能包含账号、密码、查询参数或片段');
 if(u.protocol!=='https:'&&!(u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)))throw Error('仅支持 HTTPS 或本机 HTTP 地址');
 let p=u.pathname.replace(/\/+$/,'').replace(/\/(chat\/completions|models)$/,'');
 return u.origin+p;
}
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const b64=b=>{let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);};
const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
export function secure(){if(!globalThis.crypto?.subtle)throw Error('当前页面不是安全上下文，请使用 HTTPS 或本机 localhost 打开酒馆。密钥库不会降级为明文。');}
async function derive(password,salt){secure();let material=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
export async function seal(data,password){secure();if(password.length<8)throw Error('密码最少 8 个字符，建议使用随机长密码。');const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await derive(password,salt);return {format:'keyring-encrypted-v1',salt:b64(salt),iv:b64(iv),cipher:b64(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode('keyring-v1')},key,enc.encode(JSON.stringify(data)))))};}
export async function unseal(box,password){secure();if(!box||box.format!=='keyring-encrypted-v1'||typeof box.cipher!=='string'||box.cipher.length>14000000)throw Error('不是支持的加密备份');try{const salt=un64(box.salt),iv=un64(box.iv);if(salt.length!==16||iv.length!==12)throw Error();const key=await derive(password,salt);return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:enc.encode('keyring-v1')},key,un64(box.cipher))));}catch{throw Error('密码错误或备份损坏');}}
const states=['未测试','可用','停用','已耗尽','鉴权失败','限流','网络异常','待确认'];
export function makeSite(v){return {id:uid(),name:text(v.name)||'未命名站点',url:root(v.url),group:text(v.group,80),note:text(v.note,1000),keys:[],defaultKey:'',models:[],model:'',pin:false};}
export function makeKey(value,name=''){value=text(value,8192);if(!value||/[\r\n\x00-\x1f\x7f]/.test(value))throw Error('密钥为空或包含无效字符');return {id:uid(),value,name:text(name)||'备用 Key',state:'未测试',created:Date.now(),expiry:'',note:'',lastUsed:0};}
export function resolve(data,siteId,keyId,model){const s=data.sites.find(s=>s.id===siteId);if(!s)throw Error('站点不存在');const k=s.keys.find(k=>k.id===(keyId||s.defaultKey));if(!k||['停用','已耗尽','鉴权失败'].includes(k.state)||(k.expiry&&k.expiry<new Date().toISOString().slice(0,10)))throw Error('未选择可用密钥，或密钥已停用/过期');return {s,k,model:text(model||s.model,500)};}
export function addKeys(s,raw){let added=0;for(const line of raw.split(/\r?\n/)){const v=line.trim();if(!v||s.keys.some(k=>k.value===v))continue;const k=makeKey(v,'Key '+(s.keys.length+1));s.keys.push(k);if(!s.defaultKey)s.defaultKey=k.id;added++;}return added;}
export function removeKey(data,s,id){const k=s.keys.find(k=>k.id===id);if(!k)return;data.trash.push({id:uid(),kind:'key',siteId:s.id,item:k,at:Date.now()});s.keys=s.keys.filter(x=>x.id!==id);if(s.defaultKey===id)s.defaultKey=s.keys[0]?.id||''; }
export function removeSite(data,id){const s=data.sites.find(s=>s.id===id);if(!s)return;data.trash.push({id:uid(),kind:'site',item:s,at:Date.now()});data.sites=data.sites.filter(x=>x.id!==id);}
export function restore(data,id){const t=data.trash.find(x=>x.id===id);if(!t)return;if(t.kind==='site'){if(data.sites.some(s=>s.url===t.item.url))throw Error('同地址站点已存在，请先处理冲突');data.sites.push(t.item);}else{const s=data.sites.find(x=>x.id===t.siteId);if(!s)throw Error('请先恢复所属站点');if(s.keys.some(k=>k.value===t.item.value))throw Error('相同密钥已存在');s.keys.push(t.item);if(!s.defaultKey)s.defaultKey=t.item.id;}data.trash=data.trash.filter(x=>x.id!==id);}
export function publicData(data,ids){return {format:'keyring-public-v1',sites:data.sites.filter(s=>!ids||ids.includes(s.id)).map(s=>({name:s.name,url:s.url,group:s.group,model:s.model,models:s.models.map(m=>({id:m.id,alias:m.alias||'',favorite:!!m.favorite}))}))};}
export function merge(data,input){
 const raw=Array.isArray(input)?input:input?.sites;if(!Array.isArray(raw)||raw.length>1000)throw Error('不支持的导入格式或站点数量过多');
 const out=structuredClone(data),stats={sites:0,keys:0,duplicates:0,bindings:0},siteMap=new Map(),keyMap=new Map();
 for(const x of raw){if(!x||typeof x!=='object')throw Error('站点格式错误');const url=root(x.url||x.baseURL||x.baseUrl||x.endpoint||'');let s=out.sites.find(y=>y.url===url);if(!s){s=makeSite({...x,url});out.sites.push(s);stats.sites++;}if(x.id)siteMap.set(x.id,s.id);
 const ks=Array.isArray(x.keys)?x.keys:(x.apiKey?[x.apiKey]:x.key?[x.key]:[]);if(ks.length>3000)throw Error('密钥数量过多');
 for(const item of ks){let v=typeof item==='string'?item:item?.value||item?.key||item?.apiKey;if(!v)continue;const k=makeKey(v,item?.name);let existing=s.keys.find(z=>z.value===k.value);if(existing){stats.duplicates++;}else{if(typeof item==='object'){k.state=states.includes(item.state)?item.state:'未测试';k.note=text(item.note,1000);k.expiry=/^\d{4}-\d{2}-\d{2}$/.test(item.expiry||'')?item.expiry:'';k.created=Number.isFinite(item.created)?item.created:Date.now();k.lastUsed=Number.isFinite(item.lastUsed)?item.lastUsed:0;}s.keys.push(k);existing=k;stats.keys++;}if(item?.id)keyMap.set(x.id+'|'+item.id,existing.id);}
 if(!s.defaultKey)s.defaultKey=keyMap.get(x.id+'|'+x.defaultKey)||s.keys[0]?.id||'';
 if(Array.isArray(x.models))for(const m of x.models.slice(0,3000)){const id=text(typeof m==='string'?m:m?.id,500);if(id&&!s.models.some(y=>y.id===id))s.models.push({id,alias:text(m?.alias,200),favorite:!!m?.favorite,hidden:!!m?.hidden});}
 if(!s.model)s.model=text(x.model,500);if(x.pin)s.pin=true;
 }
 if(Array.isArray(input?.bindings))for(const b of input.bindings.slice(0,1000)){const siteId=siteMap.get(b.siteId),keyId=b.keyId?keyMap.get(b.siteId+'|'+b.keyId):'';if(!siteId||(b.keyId&&!keyId)||!text(b.name)||out.bindings.some(z=>z.name===b.name))continue;out.bindings.push({id:uid(),name:text(b.name),siteId,keyId,model:text(b.model,500),enabled:false});stats.bindings++;}
 return {data:out,stats};
}
export function statusFor(code){return code===401||code===403?'鉴权失败':code===402?'已耗尽':code===429?'限流':code>=200&&code<300?'可用':'待确认';}
export async function request(config,path,{method='GET',body,signal}={}){const url=root(config.s.url)+path;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);const abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)controller.abort();try{const r=await fetch(url,{method,headers:{Authorization:'Bearer '+config.k.value,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});if(!r.ok)return {ok:false,status:r.status};const data=await r.json();return {ok:true,status:r.status,data};}finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}}
