import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import service from '../functions/studio-service/main.js';
process.env.APPWRITE_FUNCTION_API_ENDPOINT='https://local.test';
const data=new Map(),id="a".repeat(36),proof="2".repeat(64);
const link={recipient:"client@example.test",reviewHash:createHash("sha256").update(proof).digest("hex"),count:3,data:"encrypted"};
globalThis.fetch=async(url,opt)=>{
 const path=new URL(url).pathname,who=opt.headers['X-Appwrite-JWT'];
 if(path==="/account")return Response.json({$id:who,status:true,email:who+"@example.test",emailVerification:who!=="unverified"});
 if(path.includes("/gallery_links/"))return Response.json({$permissions:['update("user:owner")'],payload:JSON.stringify(link)});
 assert.ok(path.includes("/studio_service/"));
 const body=JSON.parse(opt.body||"{}"),key=body.rowId||path.split("/").at(-1);
 if(opt.method==="DELETE"){data.delete(key);return new Response(null,{status:204})}
 if(body.data){if(body.rowId)assert.deepEqual(body.permissions,[]);data.set(key,body.data)}
 return data.has(key)?Response.json(data.get(key)):Response.json({},{status:404});
};
const run=(who,action,values={})=>service({req:{headers:{"x-appwrite-user-id":who,"x-appwrite-user-jwt":who},bodyJson:{action,id,...values}},res:{json:(data,status)=>({...data,status})}});
const request={proof,note:"Edit crop",picks:[1],decision:"Request revisions",photo:1};
for(const who of ["other","unverified","owner"])assert.equal((await run(who,"saveReview",request)).status,403);
for(const invalid of [{picks:[3]},{proof:""},{note:""},{photo:-1},{decision:"Approve selection",picks:[]}]){
 assert.equal((await run("client","saveReview",{...request,...invalid})).status,403);
}
assert.equal((await run("client","galleryDirectory")).status,200);
assert.equal((await run("client","saveReview",request)).status,200);
assert.equal((await run("client","saveReview",{...request,decision:"Approve selection"})).status,200);
assert.equal((await run("client","studioReview")).status,403);
assert.equal((await run("client","clearReview")).status,403);
assert.equal((await run("client","galleryDownload",{proof,count:4})).status,403);assert.equal((await run("client","galleryDownload",{proof,count:2})).status,200);
const result=await run("owner","studioReview");
assert.equal(result.log.downloads[0].count,2);
assert.deepEqual(result.thread.approved,[1]);assert.equal(result.log.times.length,1);
assert.equal((await run("owner","studioReview",{id:"b".repeat(36)})).thread,null);
link.until=1;assert.equal((await run("client","saveReview",request)).status,410);
await run("owner","clearReview");assert.equal(data.size,0);
console.log("Gallery access, selection validation, history, expiry and cleanup passed.");
