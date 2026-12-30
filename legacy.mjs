import {root,text,makeKey,merge,isRemoteHttp} from './core.mjs';
// Source contract verified against Lorenzzz-Elio/api-config-manager v1.3.1.
// Only this named extension's config array is read. No network, storage enumeration,
// current secret exposure, or writes to the old manager.
export const LEGACY_MODULE='api-config-manager';
export function scanLegacy(settings){
 const configs=settings?.[LEGACY_MODULE]?.configs;
 if(!Array.isArray(configs))return {found:false,total:0,items:[],skipped:[]};
 if(configs.length>1000)throw Error('旧管理器配置过多（超过 1000 条），请分批整理后重试。');
 const items=[],skipped=[];
 configs.forEach((x,index)=>{
  if(!x||typeof x!=='object'){skipped.push({index,reason:'配置格式不支持'});return;}
  const name=text(x.name)||'旧配置 '+(index+1);
  if(x.source&&x.source!=='custom'){
   skipped.push({index,name,reason:x.source==='makersuite'?'Google AI Studio 原生接口暂不兼容':'非 Custom 接口'});return;
  }
  let url;
  try{url=root(typeof x.customUrl==='string'&&x.customUrl.trim()?x.customUrl:x.url||'');}
  catch(e){skipped.push({index,name,reason:e.message||'地址格式无效'});return;}
  const raw=typeof x.key==='string'?x.key.trim():'';
  // Do not turn placeholder masks into usable keys; never resolve native secret IDs.
  let key='',reason='';
  if(raw && !/[•●…*]{2,}|^\[?redacted\]?$/i.test(raw)){
   try{if(raw.length>8192)throw Error();key=makeKey(raw).value;}catch{reason='密钥格式无效，需手动补充';}
  }else{reason='无明文密钥或仅有隐藏引用，需手动补充';}
  const model=text(x.model,500);
  items.push({index,name,url,group:text(x.group,80),model,key,reason,insecure:isRemoteHttp(url)});
 });
 return {found:true,total:configs.length,items,skipped};
}
export function mergeLegacy(data,items){
 // Individual legacy records become named keys under shared canonical URLs.
 // First-seen model becomes default only if no default exists.
 const sites=items.map(x=>({name:x.name,url:x.url,group:x.group,model:x.model,models:x.model?[{id:x.model}]:[],keys:x.key?[{name:x.name,value:x.key}]:[]}));
 return merge(data,{sites});
}
