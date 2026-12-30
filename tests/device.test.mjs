import assert from 'node:assert/strict';
import * as D from '../device.mjs';
import * as C from '../core.mjs';
// Minimal async IndexedDB contract mock; real browser persistence is separate.
const records=new Map();
globalThis.indexedDB={open(){
 const r={};
 queueMicrotask(()=>{r.result={close(){},createObjectStore(){},transaction(){
  const tx={objectStore(){return {
   get(id){return request(()=>structuredClone(records.get(id)));},
   put(v,id){return request(()=>records.set(id,structuredClone(v))&&id);},
   delete(id){return request(()=>records.delete(id));}
  };}};
  function request(fn){const q={};queueMicrotask(()=>{q.result=fn();tx.oncomplete?.();});return q;}
  return tx;
 }};r.onsuccess?.();});return r;
}};
const id=D.newId(),pw='fake-password-12345',other=D.newId();
assert.ok(D.validId(id));assert.notEqual(id,other);
assert.equal(await D.has(id),false);
await D.remember(id,pw);
assert.equal(await D.has(id),true);
assert.equal(records.get(id).key.extractable,false);
assert.ok(!Object.values(records.get(id)).includes(pw));
assert.equal(await D.unlock(id),pw);
const old=await C.seal(C.fresh(),pw);old.deviceVaultId=id;
assert.deepEqual(await C.unseal(old,await D.unlock(id)),C.fresh());
assert.equal(await D.has(other),false);
records.set(other,records.get(id));
await assert.rejects(D.unlock(other));
await D.forget(id);assert.equal(await D.has(id),false);await assert.rejects(D.unlock(id));
await D.remember(other,'different-password');
assert.equal(await D.unlock(other),'different-password');
await D.forget(other);
delete globalThis.indexedDB;
await assert.rejects(D.remember(other,pw));
console.log('PASS device opt-in, nonextractable CryptoKey, vault association, wrong-vault rejection, revoke, unsupported storage (mock IndexedDB)');
