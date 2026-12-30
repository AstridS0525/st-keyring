import assert from 'node:assert/strict';
import * as C from '../core.mjs';
// Small DOM contract mock: deliberately resets scroll on replaceChildren, as
// mobile WebViews can do. Geometry models collapsed vs expanded site cards.
class E {
 constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.style={setProperty(){}};this.scrollTop=0;this.className='';this.textContent='';this.value='';this.files=[];this.events={};this.classList={add:k=>this.className+=' '+k,toggle:(k,on)=>{this.className=this.className.split(' ').filter(x=>x!==k).concat(on?[k]:[]).join(' ');}};}
 append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
 prepend(...nodes){for(const n of nodes)n.parent=this;this.children.unshift(...nodes);}
 replaceChildren(...nodes){this.children=[];this.scrollTop=0;this.append(...nodes);}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
 setAttribute(k,v){this[k]=v;}
 addEventListener(k,v){this.events[k]=v;}
 focus(){this.focused=true;}
 showModal(){this.open=true;}
 close(){this.open=false;this.events.close?.();}
 click(){if(this.type==='file'){this.picked=true;return;}if(!this.disabled)this.onclick?.();}
 descendants(){return this.children.flatMap(c=>[c,...c.descendants()]);}
 querySelectorAll(q){return this.descendants().filter(x=>q==='[data-kr-site]'?x.dataset.krSite:q.startsWith('.')?x.className.split(' ').includes(q.slice(1)):q.startsWith('#')?x.id===q.slice(1):x.tagName===q);}
 querySelector(q){return this.querySelectorAll(q)[0]||null;}
 getBoundingClientRect(){if(!this.dataset.krSite)return{top:100};const body=this.parent.parent;let top=100+150-body.scrollTop;for(const x of this.parent.children){if(x===this)break;top+=x.className.includes('kr-expanded')?550:100;}return{top};}
}
const root=new E('body');
globalThis.document={body:root,createElement:t=>new E(t),getElementById:id=>root.querySelector('#'+id),querySelector:q=>root.querySelector(q)};
globalThis.getComputedStyle=()=>({color:'rgb(30,30,30)'});
globalThis.confirm=()=>true;
const data=C.fresh();for(let i=0;i<12;i++)data.sites.push(C.makeSite({name:'Site '+i,url:'https://example'+i+'.invalid/v1'}));
const settings={keyring_v1:await C.seal(data,'test-password-123'),keyring_ui_v1:{mode:'light'}};
globalThis.SillyTavern={getContext:()=>({extensionSettings:settings,saveSettingsDebounced(){}})};
const originalTimer=globalThis.setTimeout;globalThis.setTimeout=(fn,t,...args)=>{const timer=originalTimer(fn,t,...args);if(t>=900000)timer.unref();return timer;};
await import('../index.js');
const wait=async fn=>{for(let i=0;i<300;i++){if(fn())return;await new Promise(r=>originalTimer(r,10));}throw Error('UI condition timed out');};
await wait(()=>globalThis.KeyringHub);
const dlg=root.querySelector('#kr-dialog'),body=dlg.querySelector('.kr-body');
const button=t=>dlg.descendants().find(x=>x.tagName==='button'&&x.textContent===t);
const click=async t=>{assert.ok(button(t),'missing '+t);button(t).click();await new Promise(r=>originalTimer(r,10));};
root.querySelector('#kr-launch').click();await wait(()=>button('解锁'));dlg.descendants().find(x=>x.type==='password').value='test-password-123';await click('解锁');await wait(()=>button('Site 8  +'));
body.scrollTop=750;const findSite=i=>body.querySelectorAll('[data-kr-site]')[i];
const before=findSite(8).getBoundingClientRect().top;await click('Site 8  +');assert.equal(findSite(8).getBoundingClientRect().top,before);assert.ok(body.scrollTop>0);
body.scrollTop=800;await click('编辑');assert.equal(body.scrollTop,0);await click('返回');assert.equal(body.scrollTop,800);
body.scrollTop=1000;const later=findSite(10).getBoundingClientRect().top;await click('Site 10  +');assert.equal(findSite(10).getBoundingClientRect().top,later);
await click('备份');assert.equal(body.scrollTop,0);assert.equal(body.children[0].textContent,'导入 JSON 备份');
const file=dlg.descendants().find(x=>x.type==='file');assert.ok(file.hidden);assert.equal(button('预览导入').disabled,true);
button('选择 JSON 文件').click();assert.equal(file.picked,true);
file.files=[{name:'example.json',size:100,text:async()=>JSON.stringify(C.publicData(C.fresh()))}];file.onchange();assert.equal(button('预览导入').disabled,false);assert.equal(body.querySelector('.kr-file-name').textContent,'已选择：example.json');
await click('预览导入');await wait(()=>button('合并导入'));assert.equal(body.children[0].textContent,'导入预览');
await click('取消');await click('站点');assert.ok(body.scrollTop>0);
console.log('PASS UI mock: site scroll anchoring, edit/back, tab scroll, visible file picker, filename, import preview');
