// Stateless expiry gate. No database, file, account, or token access.
// The payload is already encrypted in the browser. Never accept a gallery key.
const {randomBytes,createCipheriv,createDecipheriv}=require('node:crypto')
module.exports=async({req,res})=>{
 const reply=(data,status=200)=>res.json(data,status,{'cache-control':'no-store'})
 try{
  const key=Buffer.from(process.env.GATE_KEY,'hex')
  if(key.length!==32)return reply({error:'configuration'},503)
  const {op,until,data}=req.bodyJson
  if(!Number.isSafeInteger(until)||typeof data!=='string'||data.length>6500||! /^[a-zA-Z0-9+/=]+$/.test(data))return reply({error:'invalid'},400)
  const aad=Buffer.from('sf-gate-1:'+until)
  const bytes=Buffer.from(data,'base64')
  if(op==='seal'){
   if(!req.headers['x-appwrite-user-id'])return reply({error:'login'},401)
   if(until<=Date.now())return reply({error:'expired'},410)
   const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv)
   c.setAAD(aad)
   return reply({data:Buffer.concat([iv,c.update(bytes),c.final(),c.getAuthTag()]).toString('base64')})
  }
  if(op!=='open'||bytes.length<29)return reply({error:'invalid'},400)
  const c=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12))
  c.setAAD(aad);c.setAuthTag(bytes.subarray(-16))
  const clear=Buffer.concat([c.update(bytes.subarray(12,-16)),c.final()])
  if(Date.now()>=until)return reply({error:'expired'},410)
  return reply({data:clear.toString('base64')})
 }catch{return reply({error:'invalid'},400)}
}