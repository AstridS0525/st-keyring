import assert from 'node:assert/strict';
import {fresh,makeSite,addKeys,seal,unseal,merge,publicData,removeKey,restore,removeSite,resolve,root,statusFor,request,isRemoteHttp,requireDirectTransport} from '../core.mjs';
import {nativeApply} from '../native.mjs';
const d=fresh(),s=makeSite({name:'测试站点',url:'https://api.example.com/v1/'});d.sites.push(s);
assert.equal(root('https://api.example.com/v1/chat/completions'),'https://api.example.com/v1');
assert.throws(()=>root('https://u:p@api.example.com/v1'));assert.equal(root('http://api.example.com:9800/v1/'),'http://api.example.com:9800/v1');assert.equal(isRemoteHttp('http://api.example.com:9800/v1'),true);assert.equal(isRemoteHttp('http://127.0.0.1:8000/v1'),false);assert.throws(()=>requireDirectTransport('http://api.example.com/v1'));assert.throws(()=>root('api.example.com/v1'),/缺少/);assert.throws(()=>root('https://api.example.com/?key=abc'));
assert.equal(addKeys(s,'test-secret-A\ntest-secret-B\ntest-secret-A'),2);s.models.push({id:'demo',alias:'测试',favorite:true});s.model='demo';assert.equal(resolve(d,s.id,'','').k.value,'test-secret-A');
d.bindings.push({id:'app1',name:'demo',siteId:s.id,keyId:s.keys[1].id,model:'demo',enabled:true});
const encrypted=await seal(d,'fake-password-123');assert(!JSON.stringify(encrypted).includes('test-secret'));assert.deepEqual(await unseal(encrypted,'fake-password-123'),d);await assert.rejects(()=>unseal(encrypted,'wrong'));
const corrupted={...encrypted,cipher:(encrypted.cipher[0]==='A'?'B':'A')+encrypted.cipher.slice(1)};await assert.rejects(()=>unseal(corrupted,'fake-password-123'));
assert.notEqual((await seal(d,'fake-password-123')).cipher,encrypted.cipher);
const clean=publicData(d);assert(!JSON.stringify(clean).includes('test-secret'));assert(!JSON.stringify(clean).includes('bindings'));
const imported=merge(fresh(),d);assert.equal(imported.stats.keys,2);assert.equal(imported.data.bindings[0].enabled,false);assert.equal(resolve(imported.data,imported.data.sites[0].id,imported.data.bindings[0].keyId,'').k.value,'test-secret-B');
assert.equal(merge(d,d).stats.duplicates,2);assert.throws(()=>merge(d,{sites:[{url:'javascript:alert(1)'}]}));
let id=s.keys[0].id;removeKey(d,s,id);assert.equal(s.keys.length,1);assert.equal(d.trash.length,1);restore(d,d.trash[0].id);assert.equal(s.keys.length,2);removeSite(d,s.id);assert.equal(d.sites.length,0);restore(d,d.trash[0].id);assert.equal(d.sites.length,1);
assert.equal(statusFor(401),'鉴权失败');assert.equal(statusFor(429),'限流');assert.equal(statusFor(500),'待确认');
const original=globalThis.fetch;globalThis.fetch=async(url,opts)=>{assert.equal(url,'https://api.example.com/v1/models');assert.equal(opts.redirect,'error');assert.equal(opts.headers.Authorization,'Bearer test-secret-B');return new Response(JSON.stringify({data:[{id:'demo'}]}),{status:200});};assert.equal((await request({s,k:s.keys[0]},'/models')).ok,true);globalThis.fetch=original;
for(const modern of [false,true]){
 const settings={custom_url:'https://old.example/v1',custom_model:'old',chat_completion_source:'openai'};
 const vals={'#main_api':'openai','#chat_completion_source':'openai','#custom_api_url_text':settings.custom_url,'#custom_model_id':'old','#api_button_openai':''};
 const log=[];const jq=sel=>({length:1,val(v){if(v===undefined)return vals[sel];vals[sel]=v;return this;},trigger(ev){log.push(sel+':'+ev);if(sel==='#custom_api_url_text')settings.custom_url=vals[sel];if(sel==='#custom_model_id')settings.custom_model=vals[sel];if(sel==='#chat_completion_source')settings.chat_completion_source=vals[sel];return this;}});
 let ref;const openai={oai_settings:settings};if(modern)Object.assign(openai,{beginCustomConnectionTransition:()=>()=>{},selectCustomProvider:async()=>{},bindCustomCredential:async(_,id)=>{ref=id;},captureCurrentCustomConnection:()=>({credential:{id:ref}}),connectChatCompletion:async()=>log.push('connect')});
 const secrets={SECRET_KEYS:{CUSTOM:'api_key_custom'},writeSecret:async(_,key)=>{assert.equal(settings.custom_url,s.url);assert(key.startsWith('test-secret'));return 'fake-id';}};
 assert.equal(await nativeApply(resolve(d,s.id,'','demo'),{ctx:{saveSettingsDebounced(){}},main:{isGenerating:()=>false},openai,secrets,jq}),'fake-id');
 assert.equal(settings.custom_url,s.url);assert.equal(settings.custom_model,'demo');assert.equal(settings.chat_completion_source,'custom');
 await assert.rejects(()=>nativeApply(resolve(d,s.id,'','demo'),{ctx:{},main:{isGenerating:()=>true},openai,secrets,jq}));
}
console.log('PASS: vault encryption, integrity, merge, public export, trash, URL safety, HTTP contract, native adapter mocks (old/new)');

const remote=makeSite({name:'远程 HTTP',url:'http://api.example.invalid:9800/v1'});addKeys(remote,'fake-http-key');remote.model='fake-model';
const httpConfig={s:remote,k:remote.keys[0],model:remote.model};let fetched=false;
globalThis.fetch=async()=>{fetched=true;throw Error('must not fetch');};
await assert.rejects(()=>request(httpConfig,'/models'),/远程 HTTP/);
assert.equal(fetched,false);globalThis.fetch=original;
await assert.rejects(()=>nativeApply(httpConfig,{}),/明确确认/);
const httpVault=fresh();httpVault.sites.push(remote);assert.deepEqual(await unseal(await seal(httpVault,'http-demo-password'),'http-demo-password'),httpVault);
console.log('PASS: remote HTTP storage/port preservation, direct request and native authorization guards');
