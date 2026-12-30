import {isRemoteHttp} from './core.mjs';
// Native adapter for stock SillyTavern 1.19.1 and current release.
// Uses official modules; never calls findSecret or changes allowKeysExposure.
export async function nativeApply(config, {ctx, main, openai, secrets, jq, allowInsecure=false}){
 const {s,k,model}=config;
 if(isRemoteHttp(s.url)&&allowInsecure!==true)throw Error('远程 HTTP 应用需要明确确认风险');
 if(!model)throw Error('请先设置默认模型');
 if(main.isGenerating?.() || ctx.isGenerating?.() || main.is_send_press)throw Error('酒馆正在生成，请稍后切换');
 if(!jq||!secrets.writeSecret||!secrets.SECRET_KEYS?.CUSTOM||!openai.oai_settings)throw Error('未找到兼容的原生密钥接口');
 const fields=['#main_api','#chat_completion_source','#custom_api_url_text','#custom_model_id','#api_button_openai'];
 if(fields.some(x=>!jq(x).length))throw Error('当前酒馆缺少原生连接控件，请使用手动复制');
 const settings=openai.oai_settings;
 const keyType=secrets.SECRET_KEYS.CUSTOM;
 const modern=typeof openai.beginCustomConnectionTransition==='function';
 if(modern && (!openai.bindCustomCredential||!openai.selectCustomProvider||!openai.connectChatCompletion))throw Error('新版接口不完整，已停止');
 if(settings.custom_include_headers||settings.custom_include_body)throw Error('原生 Custom 存有附加请求头/请求体，为避免把旧配置发送给新站点，请先在酒馆检查并清空它们');
 const change=(sel,val,event)=>jq(sel).val(val).trigger(event);
 const old={url:settings.custom_url,model:settings.custom_model,source:jq('#chat_completion_source').val(),api:jq('#main_api').val()};
 let release=null, id=null, applied=false;
 try{
   if(modern){
     if(openai.getActiveCustomProviderId?.())throw Error('当前为命名 Custom Provider，请先在酒馆切换至手动 Custom');
     release=openai.beginCustomConnectionTransition();
     if(old.api!=='openai')change('#main_api','openai','change');
     if(old.source!=='custom')change('#chat_completion_source','custom','change');
     await openai.selectCustomProvider(null);
     change('#custom_api_url_text',s.url,'input');change('#custom_model_id',model,'input');
     // An existing key reference is scoped to the exact root by ST.
     id=(k.nativeId && secrets.secret_state?.[keyType]?.some(x=>x.id===k.nativeId))?k.nativeId:await secrets.writeSecret(keyType,k.value,'Keyring · '+s.name+' / '+k.name,{activate:false});
     if(!id)throw Error('酒馆未确认写入密钥');
     await openai.bindCustomCredential(keyType,id);
     const snapshot=openai.captureCurrentCustomConnection?.();
     if(snapshot?.credential?.id!==id)throw Error('酒馆未确认绑定密钥');
     applied=true;release();release=null;openai.commitCustomConnection?.(null,'Keyring');
     await openai.connectChatCompletion();
   }else{
     // Set endpoint and model before a source-change reconnect can run.
     change('#custom_api_url_text',s.url,'input');change('#custom_model_id',model,'input');
     // Reuse a Keyring-created native entry only if the server still knows its ID.
     if(k.nativeId && secrets.secret_state?.[keyType]?.some(x=>x.id===k.nativeId)){
       const r=await fetch('/api/secrets/rotate',{method:'POST',headers:ctx.getRequestHeaders(),body:JSON.stringify({key:keyType,id:k.nativeId})});
       if(!r.ok)throw Error('酒馆未确认切换密钥');
       await secrets.readSecretState();id=k.nativeId;
     }else{id=await secrets.writeSecret(keyType,k.value,'Keyring · '+s.name+' / '+k.name);}
     if(!id)throw Error('酒馆未确认写入密钥');
     applied=true;
     if(old.api!=='openai')change('#main_api','openai','change');
     if(old.source!=='custom'){change('#chat_completion_source','custom','change');change('#custom_model_id',model,'input');}
     else jq('#api_button_openai').trigger('click');
   }
   if(settings.custom_url!==s.url || settings.custom_model!==model || settings.chat_completion_source!=='custom')throw Error('原生设置读取校验未通过，请在 API 连接页检查');
   ctx.saveSettingsDebounced();
   return id;
 }catch(e){
   // Do not restore an old URL after a successful native key write: it could pair the wrong key with that URL.
   if(!id&&!applied){
     change('#custom_api_url_text',old.url,'input');change('#custom_model_id',old.model,'input');
     if(modern){change('#chat_completion_source',old.source,'change');change('#main_api',old.api,'change');}
   }
   throw Error('原生切换未完整确认，请检查酒馆 API 页；'+(id?'密钥已写入原生库，未自动回滚。': '未收到密钥写入确认。')+' '+(e?.message?.startsWith('当前为')?e.message:''));
 }finally{release?.();}
}
