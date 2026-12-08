import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { onRequest } from '../functions/api/smoke-cleanup.js';

const secret='cleanup-test-secret';
function envWithUser({verified=0}={}){
  const sqlite=new DatabaseSync(':memory:');
  sqlite.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,verified INTEGER NOT NULL);
    CREATE TABLE sessions(id TEXT PRIMARY KEY,user_id TEXT NOT NULL);
    CREATE TABLE auth_codes(id TEXT PRIMARY KEY,user_id TEXT NOT NULL);
    CREATE TABLE auth_locks(email_hash TEXT PRIMARY KEY);
  `);
  sqlite.prepare('INSERT INTO users VALUES(?,?,?)').run('u1','smoke+123456@example.test',verified);
  sqlite.prepare('INSERT INTO sessions VALUES(?,?)').run('s1','u1');
  sqlite.prepare('INSERT INTO auth_codes VALUES(?,?)').run('c1','u1');
  const DB={
    prepare(sql){return{bind(...p){return{first(){return sqlite.prepare(sql).get(...p)||null},run(){return sqlite.prepare(sql).run(...p)}}}}},
    batch(items){sqlite.exec('BEGIN');try{const result=items.map(x=>x.run());sqlite.exec('COMMIT');return result}catch(e){sqlite.exec('ROLLBACK');throw e}}
  };
  return {DB,SMOKE_CLEANUP_SECRET:secret,sqlite};
}
async function request(env,{authorization,email='smoke+123456@example.test'}={}){
  const req=new Request('https://homa.example/api/smoke-cleanup',{method:'POST',headers:{'content-type':'application/json',...(authorization?{authorization}:{})},body:JSON.stringify({email})});
  const response=await onRequest({request:req,env});
  return {status:response.status,body:await response.json()};
}
test('smoke cleanup requires the control secret',async t=>{
  const env=envWithUser();t.after(()=>env.sqlite.close());
  const r=await request(env);
  assert.equal(r.status,401);
  assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM users').get().n,1);
});
test('smoke cleanup deletes only unverified smoke accounts and related records',async t=>{
  const env=envWithUser();t.after(()=>env.sqlite.close());
  const r=await request(env,{authorization:'Bearer '+secret});
  assert.equal(r.status,200);assert.equal(r.body.deleted,true);
  for(const table of ['users','sessions','auth_codes'])assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM '+table).get().n,0);
});
test('smoke cleanup refuses verified users and non-smoke addresses',async t=>{
  const env=envWithUser({verified:1});t.after(()=>env.sqlite.close());
  const verified=await request(env,{authorization:'Bearer '+secret});
  assert.equal(verified.status,409);
  const invalid=await request(env,{authorization:'Bearer '+secret,email:'real@example.com'});
  assert.equal(invalid.status,400);
  assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM users').get().n,1);
});
