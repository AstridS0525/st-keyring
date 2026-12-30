(async()=>{
 // ST loads extensions as module scripts; import.meta.url is authoritative.
 const C=await import(new URL('./core.mjs',import.meta.url));
 const {nativeApply}=await import(new URL('./native.mjs',import.meta.url));
 const {scanLegacy,mergeLegacy}=await import(new URL('./legacy.mjs',import.meta.url));
 const D=await import(new URL('./device.mjs',import.meta.url));
 const MODULE='keyring_v1',UI_MODULE='keyring_ui_v1';
 if(document.getElementById('kr-launch'))return;
 const ctx=()=>globalThis.SillyTavern?.getContext?.();
 const getStore=()=>ctx()?.extensionSettings;
 if(!getStore())return;
 let data=null,password='',busy=false,tab='sites',expanded='',query='',group='',message='',selection='',grants=new Set(),idle=null,epoch=0;
 const d=document,el=(tag,cls,txt)=>{const x=d.createElement(tag);if(cls)x.className=cls;if(txt!==undefined)x.textContent=txt;return x;};
 const stack=(...children)=>{const x=el('div','kr-stack');x.append(...children);return x;};
 const row=(...children)=>{const x=el('div','kr-row');x.append(...children);return x;};
 const small=t=>el('div','kr-muted',t);
 const title=t=>el('h3','',t);
 const prefs=()=>getStore()[UI_MODULE]||{};
 const fontSize=v=>Math.max(12,Math.min(22,Number(v)||16));
 const theme=()=>{const v=prefs(),mode=['auto','light','dark'].includes(v.mode)?v.mode:'auto';let light=mode==='light';if(mode==='auto'){const probe=el('span');probe.style.color='var(--SmartThemeBodyColor, #e5e3de)';dialog.append(probe);const c=getComputedStyle(probe).color.match(/[\d.]+/g)?.map(Number)||[229,227,222];probe.remove();light=(c[0]*.2126+c[1]*.7152+c[2]*.0722)<140;}dialog.dataset.krTheme=mode;dialog.dataset.krScheme=mode==='dark'?'dark':light?'light':'dark';dialog.dataset.krDensity=v.density==='compact'?'compact':'comfortable';dialog.style.setProperty('--kr-font-size',fontSize(v.fontSize)+'px');};
 const b=(label,fn,cls='')=>{const x=el('button','kr-btn '+cls,label);x.type='button';x.onclick=()=>{if(!busy)Promise.resolve().then(fn).catch(e=>tell(e.message||'操作失败',true));};return x;};
 const input=(placeholder,value='',type='text')=>{const x=el('input','kr-input');x.type=type;x.placeholder=placeholder;x.value=value;x.autocomplete='off';x.spellcheck=false;return x;};
 const area=(placeholder,value='')=>{const x=el('textarea','kr-input');x.placeholder=placeholder;x.value=value;x.autocomplete='off';x.spellcheck=false;return x;};
 const field=(label,x)=>{const l=el('label','kr-field');l.append(el('span','',label),x);return l;};
 const select=(items,value)=>{const s=el('select','kr-input');for(const [v,t] of items){const o=el('option','',t);o.value=v;s.append(o);}s.value=value;return s;};
 const dialog=el('dialog','kr-dialog');dialog.id='kr-dialog';dialog.setAttribute('aria-label','Keyring 钥匙环');
 const header=el('header','kr-header'),body=el('div','kr-body'),nav=el('nav','kr-nav'),status=el('div','kr-status');status.setAttribute('role','status');
 dialog.append(header,nav,status,body);d.body.append(dialog);
 const launcher=b('⚿  Keyring · 钥匙环',()=>open(),'kr-primary');launcher.id='kr-launch';
 (d.querySelector('#extensions_settings2')||d.querySelector('#extensions_settings')||d.body).append(launcher);
 const apiPanel=d.querySelector('#rm_api_block');if(apiPanel){const quick=b('⚿  钥匙环 · 快速切换',()=>{tab='sites';open();});quick.id='kr-quick';apiPanel.prepend(quick);}
 const tell=(msg,error=false)=>{message=msg;status.textContent=msg;status.classList.toggle('kr-error',error);};
 const scrollPositions=new Map();let currentView=null;
 function saveScroll(){if(currentView&&currentView!=='sub'&&currentView!=='locked')scrollPositions.set(currentView,body.scrollTop);}
 function subview(...children){saveScroll();currentView='sub';body.replaceChildren(...children);body.scrollTop=0;}
 const open=()=>{if(!dialog.open)dialog.showModal();touch();render();};
 function touch(){if(!data)return;clearTimeout(idle);idle=setTimeout(lock,15*60*1000);}
 function lock(){if(busy){touch();return;}data=null;password='';grants.clear();epoch++;clearTimeout(idle);currentView=null;scrollPositions.clear();render();tell('密钥库已锁定');}
 dialog.addEventListener('pointerdown',touch);dialog.addEventListener('keydown',touch);
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});dialog.addEventListener('close',()=>{saveScroll();currentView=null;body.replaceChildren();});
 function store(){return getStore()[MODULE];}
 async function persist(next,pw=password,rotate=false){const old=store()?.deviceVaultId;const cipher=await C.seal(next,pw);cipher.deviceVaultId=!rotate&&D.validId(old)?old:D.newId();if(!getStore())throw Error('酒馆设置接口不可用');getStore()[MODULE]=cipher;ctx().saveSettingsDebounced();data=next;grants.clear();touch();if(rotate&&D.validId(old))await D.forget(old).catch(()=>{});}
 async function run(fn){if(busy)return;busy=true;dialog.setAttribute('aria-busy','true');try{await fn();}catch(e){tell(e.message||'操作失败',true);}finally{busy=false;dialog.removeAttribute('aria-busy');touch();}}
 async function mutate(fn,msg='已保存（等待酒馆同步）'){await run(async()=>{const next=structuredClone(data);fn(next);await persist(next);render();tell(msg);});}
 function form(head,fields,save,back=render){subview(title(head),...fields,row(b('返回',back),b('保存',()=>run(save),'kr-primary')));}
 function download(obj,name){const a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));a.download=name;d.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);}
 function render(anchorId=null){
  saveScroll();const previous=currentView;const before=anchorId&&Array.from(body.querySelectorAll('[data-kr-site]')).find(x=>x.dataset.krSite===anchorId);const offset=before?before.getBoundingClientRect().top-body.getBoundingClientRect().top:null;
  currentView=data?tab:'locked';
  theme();
  header.replaceChildren(stack(el('div','kr-brand','⚿  KEYRING'),el('div','kr-sub','钥匙环 · v1.2.1')),row(b('外观',appearanceView),data?b('锁定',lock):el('span'),b('关闭',()=>dialog.close())));
  nav.replaceChildren();body.replaceChildren();status.textContent=message;
  if(!data){nav.hidden=true;unlockView();body.scrollTop=0;return;}nav.hidden=false;
  for(const [id,label] of [['sites','站点'],['apps','应用'],['backup','备份'],['trash','回收站']])nav.append(b(label,()=>{tab=id;render();},tab===id?'kr-active':''));
  if(tab==='sites')sitesView();if(tab==='apps')appsView();if(tab==='backup')backupView();if(tab==='trash')trashView();
  body.scrollTop=scrollPositions.get(tab)||0;
  if(previous==='sites'&&tab==='sites'&&offset!==null){const after=Array.from(body.querySelectorAll('[data-kr-site]')).find(x=>x.dataset.krSite===anchorId);if(after){after.querySelector('.kr-cardhead')?.focus({preventScroll:true});body.scrollTop+=after.getBoundingClientRect().top-body.getBoundingClientRect().top-offset;}}
 }
 async function rememberCurrent(){
  if(!D.validId(store()?.deviceVaultId))await persist(data,password);
  await D.remember(store().deviceVaultId,password);
 }
 function unlockView(){
  const existed=!!store(),p=input('至少 8 个字符','','password'),p2=input('再次输入','','password');
  const trust=el('input');trust.type='checkbox';
  const label=el('label','kr-trust');label.append(trust,el('span','','记住本机（下次一键解锁）'));
  body.append(title(existed?'解锁你的钥匙环':'创建你的钥匙环'),small('密钥库加密保存在酒馆服务端。请妥善保存主密码；未记住本机且忘记密码时无法恢复。'),field('主密码',p));
  if(!existed)body.append(field('确认密码',p2));
  body.append(label,small('仅在私人设备启用：能访问此浏览器的人或同源脚本也可能解锁。不会跨设备同步。'));
  const go=()=>run(async()=>{C.secure();const v=p.value;if(!existed&&v!==p2.value)throw Error('两次密码不一致');if(existed){const decrypted=await C.unseal(store(),v);validateFull(decrypted);data=decrypted;password=v;}else{await persist(C.fresh(),v);password=v;}p.value='';p2.value='';let msg='已解锁';if(trust.checked){try{await rememberCurrent();msg='已解锁 · 已记住本机';}catch{msg='已解锁，但此浏览器无法记住本机。请保留主密码。';}}touch();render();tell(msg);});
  body.append(b(existed?'解锁':'创建',go,'kr-primary'));
  const id=store()?.deviceVaultId;
  if(existed&&D.validId(id)){
   const quick=b('本机快速解锁',()=>run(async()=>{const envelope=store();if(envelope?.deviceVaultId!==id)throw Error('密钥库已更改，请手动解锁');let v;try{v=await D.unlock(id);const decrypted=await C.unseal(envelope,v);validateFull(decrypted);if(store()!==envelope)throw Error('密钥库已更改');data=decrypted;password=v;}catch{throw Error('本机快速解锁失败，请使用主密码');}p.value='';p2.value='';touch();render();tell('已快速解锁');}),'kr-primary');
   const revoke=b('取消本机记住',()=>run(async()=>{await D.forget(id);render();tell('已取消本机记住');}));
   const controls=row(quick,revoke);controls.hidden=true;body.append(controls);D.has(id).then(ok=>{if(controls.isConnected)controls.hidden=!ok;}).catch(()=>{});
  }
  if(existed)body.append(b('下载现有加密库',()=>download(store(),'Keyring-locked-backup.json')));p.addEventListener('keydown',e=>{if(e.key==='Enter')go();});
  if(!globalThis.crypto?.subtle)body.append(small('此页面不支持 WebCrypto：请改用 HTTPS 或本机 localhost，手机通过普通局域网 HTTP 无法解锁。'));
 }
 function deviceView(){
  const id=store()?.deviceVaultId,info=small('正在检查本机授权…');
  subview(title('解锁设置'),info,small('本机记住仅用于当前浏览器及酒馆地址。锁定后仍可一键解锁；不适合共享设备，不能防御同源恶意插件。忘记密码但能快速解锁时，可前往备份页更换主密码。'),row(b('记住本机',()=>{if(!confirm('仅建议在私人设备启用，任何能访问本浏览器的人都可能解锁。继续？'))return;return run(async()=>{await rememberCurrent();deviceView();tell('已记住本机');});},'kr-primary'),b('取消本机记住',()=>run(async()=>{await D.forget(id);deviceView();tell('已取消本机记住');}))),b('返回',render));
  if(!D.validId(id)){info.textContent='本机尚未授权';return;}
  D.has(id).then(ok=>info.textContent=ok?'本机已授权快速解锁':'本机尚未授权').catch(()=>info.textContent='此环境无法读取本机授权');
 }
 function sitesView(){
  const search=input('搜索名称、地址、分组、模型',query),groups=[...new Set(data.sites.map(s=>s.group).filter(Boolean))];
  const filter=select([['','全部分组'],...groups.map(g=>[g,g])],group);
  const list=el('div','kr-site-list');const refresh=()=>{list.replaceChildren();const q=query.toLowerCase();const sites=data.sites.filter(s=>(!group||s.group===group)&&[s.name,s.url,s.group,s.model,...s.models.map(m=>m.id+' '+m.alias)].join(' ').toLowerCase().includes(q)).sort((a,b)=>Number(b.pin)-Number(a.pin));for(const s of sites)list.append(siteCard(s));if(!sites.length)list.append(el('div','kr-empty','没有匹配站点。添加一个站点开始。'));};
  search.oninput=()=>{query=search.value;refresh();};filter.onchange=()=>{group=filter.value;refresh();};
  const controls=row(el('div','kr-count',data.sites.length+' 个站点 · '+data.sites.reduce((n,s)=>n+s.keys.length,0)+' 把钥匙'),b('+ 站点',()=>siteForm(),'kr-primary'));controls.classList.add('kr-controls');
  const previous=getStore()['api-config-manager']?.configs;
  const migrate=el('section','kr-import-strip');migrate.append(stack(el('strong','','从旧 API 管理器导入'),small(Array.isArray(previous)?'检测到 '+previous.length+' 条旧配置':'扫描已保存的 API Config Manager 配置')),b('扫描导入',legacyView,'kr-primary'));
  body.append(controls,migrate,row(search,filter),list);refresh();
 }
 function appearanceView(){
  const p=prefs(),mode=select([['auto','跟随酒馆主题'],['light','浅色'],['dark','深色']],p.mode||'auto'),density=select([['comfortable','舒适'],['compact','紧凑']],p.density||'comfortable');
  const size=input('',String(fontSize(p.fontSize)),'range');size.min='12';size.max='22';size.step='1';size.className='kr-range';
  const sample=el('div','kr-font-sample','字号预览 · Keyring 钥匙环'),value=el('strong','',size.value+' px');
  const preview=()=>{value.textContent=size.value+' px';dialog.style.setProperty('--kr-font-size',size.value+'px');};size.oninput=preview;
  subview(title('外观设置'),small('继承酒馆字体和主题色；独立字号只影响钥匙环面板。'),field('配色',mode),field('列表密度',density),field('字号',row(size,value)),sample,b('恢复默认字号',()=>{size.value='16';preview();}),row(b('返回',render),b('保存外观',()=>{getStore()[UI_MODULE]={...prefs(),mode:mode.value,density:density.value,fontSize:fontSize(size.value)};ctx().saveSettingsDebounced();render();tell('外观已更新');},'kr-primary')));
  if(data)body.append(b('解锁设置 · 记住本机',deviceView));
 }
 function legacyView(){
  if(!data)throw Error('请先解锁钥匙环');
  const scan=scanLegacy(getStore());
  subview(title('迁移旧 API 配置'),small('API Config Manager · Lorenzzz-Elio。只读旧扩展设置，不请求任何 API、不删除或更改旧配置。'));
  if(!scan.found||!scan.total){body.append(el('div','kr-empty',scan.found?'旧管理器没有保存配置。':'此酒馆未检测到旧管理器的保存数据。'),b('返回',render));return;}
  const chosen=new Set(scan.items.map(x=>x.index)),list=el('div','kr-stack'),summary=el('div','kr-migration-summary'),buttons=[];
  const update=()=>{const selected=scan.items.filter(x=>chosen.has(x.index));const plan=mergeLegacy(data,selected);summary.textContent='选中 '+selected.length+' / '+scan.total+' 条 · 新增 '+plan.stats.sites+' 个站点 · '+plan.stats.keys+' 把 Key · '+plan.stats.duplicates+' 把重复跳过'+(selected.some(x=>C.isRemoteHttp(x.url))?' · '+selected.filter(x=>C.isRemoteHttp(x.url)).length+' 条远程 HTTP（仅存储）':'');applyImport.disabled=!selected.length;};
  for(const item of scan.items){
   const cb=el('input');cb.type='checkbox';cb.checked=true;cb.setAttribute('aria-label','导入 '+item.name);cb.onchange=()=>{if(cb.checked)chosen.add(item.index);else chosen.delete(item.index);update();};buttons.push([cb,item.index]);
   const label=el('div','kr-legacy-item'),info=stack(el('strong','',item.name)),address=small(item.url),notice=el('div','kr-http-warn','远程 HTTP · 可以保存，连接未经加密');
   const originalUrl=item.url;
   info.append(address,small([item.group,item.model,item.key?'含密钥（不显示）':item.reason].filter(Boolean).join(' · ')));
   if(item.insecure){const upgrade=b('改为 HTTPS',()=>{if(item.url===originalUrl){if(!confirm('仅在服务商明确支持 HTTPS 时更改。不会发送请求，也不会自动测试。是否改为同主机、同路径的 HTTPS？'))return;item.url=C.root(originalUrl.replace(/^http:/,'https:'));upgrade.textContent='保留原 HTTP';}else{item.url=originalUrl;upgrade.textContent='改为 HTTPS';}address.textContent=item.url;notice.textContent=C.isRemoteHttp(item.url)?'远程 HTTP · 可以保存，连接未经加密':'HTTPS 地址已替换 · 尚未验证服务商是否支持';update();});info.append(notice,upgrade);}
   label.append(cb,info);list.append(label);
  }
  const applyImport=b('导入所选',()=>run(async()=>{const selected=scan.items.filter(x=>chosen.has(x.index));if(!selected.length)return;const plan=mergeLegacy(data,selected);await persist(plan.data);tab='sites';expanded='';query='';group='';render();tell('迁移完成：新增 '+plan.stats.sites+' 个站点、'+plan.stats.keys+' 把 Key，跳过 '+plan.stats.duplicates+' 把重复密钥。');}),'kr-primary');
  body.append(summary,row(b('全选',()=>{for(const [cb,i] of buttons){cb.checked=true;chosen.add(i);}update();}),b('取消全选',()=>{for(const [cb] of buttons)cb.checked=false;chosen.clear();update();})),list);
  if(scan.skipped.length){const skipped=el('details','kr-skipped');skipped.append(el('summary','',scan.skipped.length+' 条不支持的配置（点击查看原因）'));for(const x of scan.skipped)skipped.append(small((x.name||'配置 '+(x.index+1))+' · '+x.reason));body.append(skipped);}
  if(!scan.items.length)body.append(el('div','kr-empty','没有可导入的 Custom 站点。'));
  const actions=row(b('返回',render),applyImport);actions.classList.add('kr-migration-actions');body.append(small('相同地址合并；原配置名作为 Key 名。已有默认模型和分组保留。只有隐藏引用的配置仅导入地址和模型。'),actions);update();
 }
 function siteCard(s){
  const card=el('section','kr-card'),head=b((s.pin?'★  ':'')+s.name+'  '+(expanded===s.id?'−':'+'),()=>{expanded=expanded===s.id?'':s.id;render(s.id);},'kr-cardhead');
  card.dataset.krSite=s.id;card.classList.toggle('kr-expanded',expanded===s.id);head.setAttribute('aria-expanded',String(expanded===s.id));card.append(head,small(s.url),small([s.group,s.keys.length+' 把钥匙',s.model||'未选择模型'].filter(Boolean).join(' · ')));
  if(C.isRemoteHttp(s.url))card.append(el('div','kr-http-warn','远程 HTTP · 仅存储；原生连接需确认风险'));
  if(expanded!==s.id)return card;
  card.append(row(b('编辑',()=>siteForm(s)),b(s.pin?'取消置顶':'置顶',()=>mutate(n=>n.sites.find(x=>x.id===s.id).pin=!s.pin)),b('删除站点',()=>{if(confirm('移入回收站？原生酒馆已保存的密钥不会被删除。'))return mutate(n=>C.removeSite(n,s.id));},'kr-danger')));
  card.append(title('密钥'),b('+ 批量添加 Key',()=>keyForm(s),'kr-primary'));
  for(const k of s.keys){
    const line=el('div','kr-key');const details=stack(el('strong','',k.name),small(C.mask(k.value)+' · '+k.state+(k.expiry?' · '+k.expiry:'')));
    line.classList.add('kr-keyline');line.append(row(b(k.id===s.defaultKey?'●':'○',()=>mutate(n=>n.sites.find(x=>x.id===s.id).defaultKey=k.id,'已设为默认密钥'),'kr-dot'),details),row(b('复制',()=>copyKey(k)),b('编辑',()=>keyForm(s,k)),b('测试',()=>test(s,k)),b('试发',()=>generationTest(s,k)),b('删除',()=>{if(confirm('移入回收站？酒馆原生密钥不会被删除。'))return mutate(n=>C.removeKey(n,n.sites.find(x=>x.id===s.id),k.id));},'kr-danger')));card.append(line);
  }
  const pick=select([['','站点默认模型'],...s.models.filter(m=>!m.hidden||m.id===s.model).sort((a,b)=>Number(b.favorite)-Number(a.favorite)).map(m=>[m.id,(m.favorite?'★ ':'')+(m.alias||m.id)])],s.model);
  if(s.model&&!s.models.some(m=>m.id===s.model)){const o=el('option','',s.model);o.value=s.model;pick.append(o);pick.value=s.model;}
  pick.onchange=()=>mutate(n=>n.sites.find(x=>x.id===s.id).model=pick.value);
  card.append(title('模型'),pick,row(b('管理模型',()=>modelsView(s)),b('获取模型',()=>{const k=s.keys.find(x=>x.id===s.defaultKey);if(!k)throw Error('请先添加密钥');return test(s,k,true); })),b('应用到酒馆主对话',()=>apply(s),'kr-primary'),row(b('复制地址',()=>copyText(s.url)),b('复制模型',()=>copyText(s.model)),b('导出此站点（无密钥）',()=>{if(confirm('确认分享站点名称、地址、分组和模型？'))download(C.publicData(data,[s.id]),'Keyring-site.json');})));
  return card;
 }
 function siteForm(s){
  const name=input('例如 Claude 中转站',s?.name),url=input('https://api.example.com/v1',s?.url),grp=input('例如 月卡',s?.group),note=area('购买渠道或备注',s?.note);
  form(s?'编辑站点':'添加站点',[field('名称',name),field('API 根地址（含 /v1 如需要）',url),small('远程 HTTP 可存储；优先使用服务商提供的 HTTPS。'),field('分组',grp),field('备注',note)],async()=>{const v=C.makeSite({name:name.value,url:url.value,group:grp.value,note:note.value});const n=structuredClone(data);if(n.sites.some(x=>x.url===v.url&&x.id!==s?.id))throw Error('该地址已存在，请在原站点添加密钥');if(s&&v.url!==s.url&&s.keys.length)throw Error('已有密钥的站点不能修改地址。为避免把密钥发送到错误站点，请新建站点。');if(s)Object.assign(n.sites.find(x=>x.id===s.id),{name:v.name,url:v.url,group:v.group,note:v.note});else n.sites.push(v);expanded=s?.id||v.id;await persist(n);render();tell('站点已保存');});
 }
 function keyForm(s,k){
  const name=input('密钥名称',k?.name),value=k?null:area('一行一把 Key，自动去重'),note=area('备注',k?.note),expiry=input('',k?.expiry,'date'),st=select(['未测试','可用','停用','已耗尽','鉴权失败','限流','网络异常','待确认'].map(v=>[v,v]),k?.state||'未测试');
  const fields=k?[field('名称',name),small('密钥值不可原地更换；请添加新 Key 后删除旧 Key。'),field('状态',st),field('到期日（可选）',expiry),field('备注',note)]:[field('粘贴密钥',value),small('一行一把，重复的自动跳过。')];
  form(k?'编辑密钥':'添加密钥',fields,async()=>{const n=structuredClone(data),dest=n.sites.find(x=>x.id===s.id);if(k){Object.assign(dest.keys.find(x=>x.id===k.id),{name:C.text(name.value)||k.name,note:C.text(note.value,1000),expiry:expiry.value,state:st.value});}else{if(!C.addKeys(dest,value.value))throw Error('没有新增密钥');value.value='';}await persist(n);render();tell('密钥已保存');});
 }
 async function copyText(v){if(!v)throw Error('尚未配置');try{await navigator.clipboard.writeText(v);tell('已复制');}catch{const x=input('',v);x.readOnly=true;subview(title('手动复制'),x,b('返回',render));x.select();}}
 async function copyKey(k){if(!confirm('复制密钥到系统剪贴板？请勿发送给不可信应用。'))return;try{await navigator.clipboard.writeText(k.value);tell('已复制密钥');}catch{const v=input('',k.value,'password');v.readOnly=true;const show=b('显示并选中',()=>{v.type='text';v.select();});subview(title('手动复制'),v,show,b('返回',render));}}
 function modelsView(s){
  const list=el('div','kr-stack'),q=input('搜索模型'),manual=input('原始模型 ID'),alias=input('自定义别名（可选）');
  const paint=()=>{list.replaceChildren();for(const m of s.models.filter(x=>(x.alias+' '+x.id).toLowerCase().includes(q.value.toLowerCase()))){const line=el('div','kr-key');line.append(el('strong','',m.alias||m.id),small(m.id),row(b(m.favorite?'★':'☆',()=>modelChange(s,m,x=>x.favorite=!x.favorite)),b(m.hidden?'取消隐藏':'隐藏',()=>modelChange(s,m,x=>x.hidden=!x.hidden)),b('别名',()=>{const v=prompt('模型别名',m.alias||'');if(v!==null)return modelChange(s,m,x=>x.alias=C.text(v,200));}),b('设为默认',()=>mutate(n=>n.sites.find(x=>x.id===s.id).model=m.id)),b('移除',()=>mutate(n=>{const x=n.sites.find(x=>x.id===s.id);x.models=x.models.filter(y=>y.id!==m.id);if(x.model===m.id)x.model='';}),'kr-danger')));list.append(line);}if(!list.children.length)list.append(small('暂无匹配模型'));};q.oninput=paint;
  subview(title('模型 · '+s.name),b('返回站点',render),field('手动添加模型',manual),field('别名',alias),b('添加',()=>mutate(n=>{const id=C.text(manual.value,500);if(!id)throw Error('请输入模型 ID');const x=n.sites.find(x=>x.id===s.id);if(!x.models.some(m=>m.id===id))x.models.push({id,alias:C.text(alias.value),favorite:false,hidden:false});if(!x.model)x.model=id;})),q,list);paint();
 }
 function modelChange(s,m,fn){return mutate(n=>fn(n.sites.find(x=>x.id===s.id).models.find(x=>x.id===m.id)));}
 async function test(s,k,models=false){C.requireDirectTransport(s.url);if(['停用','已耗尽'].includes(k.state)&&!confirm('此密钥已停用或标记耗尽，仍要测试？'))return;await run(async()=>{tell('正在请求 '+s.url+' 的模型列表…');let res,start=performance.now();try{res=await C.request({s,k},'/models');}catch{await persist(updateState('网络异常'));render();tell('请求失败：可能为网络、CORS、重定向或超时，不代表 Key 耗尽。',true);return;}function updateState(state){const n=structuredClone(data);n.sites.find(x=>x.id===s.id).keys.find(x=>x.id===k.id).state=state;return n;}const valid=res.ok&&Array.isArray(res.data?.data),n=updateState(valid?'可用':res.ok?'待确认':C.statusFor(res.status)),dest=n.sites.find(x=>x.id===s.id);let count=0;if(valid){for(const m of res.data.data.slice(0,3000)){const id=C.text(m?.id,500);if(!id)continue;count++;if(!dest.models.some(x=>x.id===id))dest.models.push({id,alias:'',favorite:false,hidden:false});}if(!dest.model)dest.model=dest.models[0]?.id||'';}await persist(n);render();tell(valid?'模型接口成功 · '+count+' 个模型 · '+Math.round(performance.now()-start)+' ms（不代表生成权限）':'模型请求未确认：HTTP '+res.status,!valid);});}
 async function generationTest(s,k){
  C.requireDirectTransport(s.url);const c=C.resolve(data,s.id,k.id,s.model);if(!c.model)throw Error('请先选择模型');
  if(!confirm('向 '+s.url+' 发送一条短测试消息？模型 '+c.model+'，可能产生费用。'))return;
  await run(async()=>{tell('正在发送一条测试消息…');let r;try{r=await C.request(c,'/chat/completions',{method:'POST',body:{model:c.model,messages:[{role:'user',content:'Reply OK.'}],max_tokens:8,stream:false}});}catch{tell('请求失败：网络、CORS、超时或重定向；未自动重试。',true);return;}
  const ok=r.ok&&Array.isArray(r.data?.choices)&&r.data.choices.length>0;const n=structuredClone(data),dest=n.sites.find(x=>x.id===s.id).keys.find(x=>x.id===k.id);dest.state=ok?'可用':r.ok?'待确认':C.statusFor(r.status);if(ok)dest.lastUsed=Date.now();await persist(n);render();tell(ok?'测试生成成功（未显示回复内容）':'测试生成未确认：HTTP '+r.status,!ok);
  });
 }
 async function apply(s){
  const c=C.resolve(data,s.id,'',s.model);if(!c.model)throw Error('请先选择模型');const insecure=C.isRemoteHttp(s.url);if(insecure&&!confirm('远程 HTTP 风险：API Key 与聊天内容可能被网络中间方看到或篡改。推荐使用服务商提供的 HTTPS。钥匙环不会直接请求 HTTP，仅在你明确同意后应用原生连接。仍然继续？'))return;if(!confirm('切换酒馆主对话至 '+s.name+'\n'+s.url+'\n'+c.model+'\n密钥将写入酒馆原生 secrets 库。继续？'))return;
  await run(async()=>{tell('正在应用原生连接…');const [main,openai,secrets]=await Promise.all([import('/script.js'),import('/scripts/openai.js'),import('/scripts/secrets.js')]);const id=await nativeApply(c,{ctx:ctx(),main,openai,secrets,jq:globalThis.jQuery,allowInsecure:insecure});const n=structuredClone(data);const k=n.sites.find(x=>x.id===s.id).keys.find(x=>x.id===c.k.id);k.lastUsed=Date.now();k.nativeId=id;await persist(n);render();tell('配置已应用，连接结果以酒馆原生 API 面板为准。');});
 }
 function appsView(){
  body.append(title('应用绑定'),small('每个兼容脚本可以独立绑定站点、默认或固定密钥。不会自动修改其他插件。'),b('+ 新建绑定',()=>bindingForm(),'kr-primary'));
  for(const a of data.bindings){const s=data.sites.find(s=>s.id===a.siteId);const k=s?.keys.find(k=>k.id===(a.keyId||s.defaultKey));const x=el('section','kr-card');x.append(el('strong','',a.name),small((s?.name||'站点已移除')+' · '+(a.keyId?k?.name||'密钥已移除':'跟随默认')+' · '+(a.model||'跟随模型')),row(b(a.enabled?'停用':'启用',()=>mutate(n=>{const z=n.bindings.find(x=>x.id===a.id);z.enabled=!z.enabled;grants.clear();})),b('编辑',()=>bindingForm(a)),b('撤销本次授权',()=>{grants.clear();tell('本次授权已撤销');}),b('删除',()=>{if(confirm('删除此应用绑定？'))return mutate(n=>{n.bindings=n.bindings.filter(x=>x.id!==a.id);grants.clear();});},'kr-danger')));body.append(x);}
  body.append(small('开发接口：window.KeyringHub.v1.request(name, messages)；仅在解锁且绑定已启用时工作，首次调用要求授权。支持非流式 OpenAI 兼容请求。'));
 }
 function bindingForm(a){
  const name=input('例如 pocket-phone',a?.name),site=select([['','选择站点'],...data.sites.map(s=>[s.id,s.name])],a?.siteId||''),key=select([], ''),model=input('留空跟随站点默认模型',a?.model),refresh=()=>{key.replaceChildren();for(const [v,t] of [['','跟随站点默认密钥'],...(data.sites.find(s=>s.id===site.value)?.keys||[]).map(k=>[k.id,k.name])]){const o=el('option','',t);o.value=v;key.append(o);}key.value=a?.keyId||'';};site.onchange=refresh;refresh();
  form('应用绑定',[field('应用唯一名称',name),field('站点',site),field('密钥选择',key),field('模型覆盖',model)],async()=>{const n=structuredClone(data),v={id:a?.id||C.uid(),name:C.text(name.value),siteId:site.value,keyId:key.value,model:C.text(model.value,500),enabled:false};if(!v.name||!v.siteId)throw Error('请填写应用名并选择站点');if(n.bindings.some(x=>x.name===v.name&&x.id!==v.id))throw Error('应用名称已存在');if(a){n.bindings[n.bindings.findIndex(x=>x.id===a.id)]=v;grants.clear();}else n.bindings.push(v);await persist(n);render();tell('绑定已保存，需手动启用');});
 }
 function validateFull(x){if(!x||x.version!==1||!Array.isArray(x.sites)||!Array.isArray(x.bindings)||!Array.isArray(x.trash))throw Error('备份版本不支持');if(x.sites.length>1000||x.trash.length>5000||x.bindings.length>1000)throw Error('备份过大');const ids=new Set();const checkKey=k=>{if(!k||typeof k.id!=='string'||typeof k.name!=='string'||typeof k.state!=='string')throw Error('密钥格式错误');C.makeKey(k.value,k.name);};const checkSite=s=>{if(!s||typeof s.id!=='string'||typeof s.name!=='string'||!Array.isArray(s.keys)||!Array.isArray(s.models)||s.keys.length>3000||s.models.length>3000||C.root(s.url)!==s.url)throw Error('站点格式错误');s.keys.forEach(checkKey);for(const m of s.models)if(typeof m.id!=='string'||typeof m.alias!=='string')throw Error('模型格式错误');};for(const s of x.sites){checkSite(s);if(ids.has(s.id))throw Error('重复站点 ID');ids.add(s.id);}for(const t of x.trash){if(t.kind==='site')checkSite(t.item);else if(t.kind==='key')checkKey(t.item);else throw Error('回收站格式错误');}for(const a of x.bindings)if(typeof a.name!=='string'||typeof a.id!=='string'||typeof a.siteId!=='string')throw Error('绑定格式错误');}
 function backupView(){
  const choose=el('input');choose.type='file';choose.accept='.json,application/json';choose.hidden=true;const pw=input('备份导入密码','','password');
  const fileName=el('div','kr-file-name','尚未选择文件');fileName.setAttribute('role','status');
  const picker=b('选择 JSON 文件',()=>{} ,'kr-primary');picker.onclick=()=>{if(!busy)choose.click();};
  const fileBox=el('div','kr-file-box');fileBox.append(choose,picker,fileName);
  const preview=b('预览导入',()=>run(previewFile));preview.disabled=true;
  choose.onchange=()=>{const f=choose.files?.[0];fileName.textContent=f?'已选择：'+f.name:'尚未选择文件';preview.disabled=!f;picker.textContent=f?'重新选择 JSON 文件':'选择 JSON 文件';};
  const exportPw=input('至少 8 字符（可与主密码不同）','','password');const scope=select([['','全部站点（完整备份）'],...data.sites.map(s=>[s.id,s.name])],'');
  body.append(title('导入 JSON 备份'),small('从手机或电脑选择之前导出的钥匙环 JSON 文件；加密备份需要导出时设置的密码。'),fileBox,field('加密文件密码（明文格式留空）',pw),preview,title('迁移旧 API 配置'),b('扫描旧 API 管理器',legacyView,'kr-primary'),small('从同一酒馆内 API Config Manager 的保存数据迁移。'),title('加密完整备份'),small('包含站点、密钥、模型、绑定与回收站。请妥善保管密码。'),field('备份密码',exportPw),field('导出范围',scope),b('导出加密 JSON',()=>run(async()=>{const selected=scope.value?{...C.fresh(),sites:data.sites.filter(s=>s.id===scope.value),bindings:data.bindings.filter(a=>a.siteId===scope.value),trash:data.trash.filter(t=>t.siteId===scope.value||t.item?.id===scope.value)}:data;const o=await C.seal(selected,exportPw.value);download(o,'Keyring-backup-'+new Date().toISOString().slice(0,10)+'.json');exportPw.value='';tell('已发起加密备份下载');}),'kr-primary'),title('无密钥分享'),small('仅站点地址、名称、分组和模型信息；不含备注、密钥、绑定及回收站。'),b('导出站点配置',()=>{if(confirm('名称、地址、模型、分组会明文导出，请确认没有在这些字段填写敏感信息。'))download(C.publicData(data),'Keyring-public.json');}),title('解锁设置'),b('记住本机 / 取消授权',deviceView),title('修改主密码'),b('更换密码',()=>{const p=input('新密码','','password'),p2=input('确认','','password');form('更换主密码',[field('新密码',p),field('再次输入',p2)],async()=>{if(p.value!==p2.value)throw Error('密码不一致');await persist(data,p.value,true);password=p.value;render();tell('密码已更新；旧本机授权已失效，请重新授权。旧备份仍使用旧密码');});}));
  async function previewFile(){const f=choose.files[0];if(!f)throw Error('请选择文件');if(f.size>12*1024*1024)throw Error('文件过大');let raw;try{raw=JSON.parse(await f.text());}catch{throw Error('JSON 解析失败');}const encrypted=raw?.format==='keyring-encrypted-v1';if(encrypted){raw=await C.unseal(raw,pw.value);validateFull(raw);}pw.value='';const merged=C.merge(data,raw),st=merged.stats;
  subview(title('导入预览'),small('新增 '+st.sites+' 个站点 · '+st.keys+' 把密钥 · 跳过 '+st.duplicates+' 把重复密钥 · '+st.bindings+' 个绑定。合并保留当前同地址站点设置；不合并回收站。'),row(b('取消',render),b('合并导入',()=>run(async()=>{await persist(merged.data);grants.clear();render();tell('导入完成');}),'kr-primary')));
  if(encrypted)body.append(small('完整恢复会替换当前库，包括回收站；已导入的原生密钥 ID 将清除，应用绑定停用。建议先备份当前库。'),b('完整恢复（替换）',()=>{if(!confirm('确定替换当前整个密钥库？此操作不可撤销。'))return;return run(async()=>{const n=structuredClone(raw);for(const s of [...n.sites,...n.trash.filter(t=>t.kind==='site').map(t=>t.item)])for(const k of s.keys)delete k.nativeId;for(const t of n.trash.filter(t=>t.kind==='key'))delete t.item.nativeId;for(const a of n.bindings)a.enabled=false;await persist(n,password,true);grants.clear();render();tell('完整恢复成功；旧本机授权已失效');});},'kr-danger'));

  }
 }
 function trashView(){body.append(title('回收站'),small('软删除的密钥仍保留在加密库。彻底删除仅影响 Keyring，不会撤销服务商或酒馆原生密钥。'));for(const t of data.trash){const x=el('section','kr-card');x.append(el('strong','',t.item.name),small((t.kind==='key'?'密钥':'站点')+' · '+new Date(t.at).toLocaleString()),row(b('恢复',()=>mutate(n=>C.restore(n,t.id))),b('彻底删除',()=>{if(confirm('永久删除此条目？'))return mutate(n=>n.trash=n.trash.filter(x=>x.id!==t.id));},'kr-danger')));body.append(x);}if(!data.trash.length)body.append(el('div','kr-empty','回收站为空'));else body.append(b('清空回收站',()=>{if(confirm('永久清空全部条目？'))return mutate(n=>n.trash=[]);},'kr-danger'));}
 // No raw credential API: apps receive only sanitized metadata and model responses.
 const api=Object.freeze({
  version:'1.2.1',list:()=>data?data.bindings.map(a=>({name:a.name,enabled:a.enabled,site:data.sites.find(s=>s.id===a.siteId)?.name||null})):[],
  async request(name,messages,{maxTokens=512,signal}={}){
   if(!data||busy)throw Error('Keyring locked or busy');const a=data.bindings.find(x=>x.name===name&&x.enabled);if(!a)throw Error('Keyring binding not enabled');
   const config=C.resolve(data,a.siteId,a.keyId,a.model);C.requireDirectTransport(config.s.url);if(!config.model)throw Error('No model');
   if(!Array.isArray(messages)||!messages.length||JSON.stringify(messages).length>1000000)throw Error('Invalid messages');
   const scope=a.id+'|'+config.s.url+'|'+config.k.id+'|'+config.model;
   if(!grants.has(scope)){if(!confirm('Keyring 应用 '+a.name+' 请求授权\n'+config.s.name+' / '+config.model+'\n本次解锁期间允许发送非流式请求，可能计费。允许？'))throw Error('Permission denied');grants.add(scope);}
   const session=epoch;touch();const response=await C.request(config,'/chat/completions',{method:'POST',body:{model:config.model,messages,max_tokens:Math.max(1,Math.min(4096,Math.trunc(Number(maxTokens)||512))),stream:false},signal});
   if(session!==epoch)throw Error('Keyring locked');if(!response.ok)throw Error('API HTTP '+response.status);return response.data;
  }
 });
 globalThis.KeyringHub=Object.freeze({v1:api});
})().catch(()=>{console.warn('Keyring initialization failed; check extension compatibility.');});
