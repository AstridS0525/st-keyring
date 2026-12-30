import assert from 'node:assert/strict';
import {scanLegacy,mergeLegacy} from '../legacy.mjs';
import {fresh,seal,unseal} from '../core.mjs';
const settings={'api-config-manager':{configs:[
 {name:'月卡',group:'Claude',source:'custom',customUrl:'https://example.invalid/v1/',key:'test-secret-alpha',model:'model-a'},
 {name:'备用',source:'custom',url:'https://example.invalid/v1',key:'test-secret-beta',model:'model-b'},
 {name:'重复',url:'https://example.invalid/v1',key:'test-secret-alpha',model:'model-c'},
 {name:'仅引用',url:'https://other.invalid/v1',secretId:'fake',key:'••••',model:'model-x'},
 {name:'Google',source:'makersuite',key:'test-google',model:'gemini'},
 {name:'不安全地址',url:'http://remote.invalid/v1',key:'test-unsafe'},
 {name:'无地址',key:'test-missing'},
]},unrelated:{configs:[{key:'never-read'}]}};
const original=structuredClone(settings);
const scan=scanLegacy(settings);
assert.equal(scan.total,7);assert.equal(scan.items.length,5);assert.equal(scan.skipped.length,2);assert.equal(scan.items[4].insecure,true);assert.equal(scan.items[4].url,'http://remote.invalid/v1');
assert.equal(scan.items[3].key,'');
assert.deepEqual(settings,original);
const merged=mergeLegacy(fresh(),scan.items);
assert.equal(merged.stats.sites,3);assert.equal(merged.stats.keys,3);assert.equal(merged.stats.duplicates,1);
assert.deepEqual(merged.data.sites[0].models.map(m=>m.id),['model-a','model-b','model-c']);
assert.equal(merged.data.sites[0].keys[1].name,'备用');
assert.equal(merged.data.sites[0].model,'model-a');
assert.equal(merged.data.sites[1].keys.length,0);
assert.equal(mergeLegacy(merged.data,scan.items).stats.keys,0);
assert.equal(mergeLegacy(fresh(),[scan.items[1]]).data.sites[0].keys[0].value,'test-secret-beta');
assert.equal(scanLegacy({}).found,false);
assert.equal(scanLegacy({'api-config-manager':{configs:[]}}).total,0);
const e=await seal(merged.data,'mock-pass-123');assert(!JSON.stringify(e).includes('test-secret'));assert.deepEqual(await unseal(e,'mock-pass-123'),merged.data);
console.log('PASS legacy scan / read-only / deduplication / model preservation / selection / encrypted migration');
