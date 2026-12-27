import {createHash} from 'node:crypto';
export const key=(prefix,...parts)=>prefix+createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0,34);
export function store(req){
  async function call(path,method='GET',body,session=false){
    const response=await fetch(process.env.APPWRITE_FUNCTION_API_ENDPOINT+path,{
      method,headers:{'Content-Type':'application/json','X-Appwrite-Project':process.env.APPWRITE_FUNCTION_PROJECT_ID,
        ...(session?{'X-Appwrite-JWT':req.headers['x-appwrite-user-jwt']}:{'X-Appwrite-Key':req.headers['x-appwrite-key']})},
      body:body?JSON.stringify(body):undefined,redirect:'error',signal:AbortSignal.timeout(8500)});
    if(response.status===404&&method==='GET')return null;
    if(response.status===409&&method==='POST')return false;
    if(!response.ok)throw Error('Storage unavailable');
    return response.status===204?true:response.json();
  }
  const path=(id,table='delivery')=>'/tablesdb/mail/tables/'+table+'/rows'+(id?'/'+id:'');
  const get=async(id,t)=>{const row=await call(path(id,t));return row?JSON.parse(row.payload):null};
  const once=async(id,value,t)=>!!await call(path(null,t),'POST',{rowId:id,data:{payload:JSON.stringify(value)},permissions:[]});
  const patch=(id,value,t)=>call(path(id,t),'PATCH',{data:{payload:JSON.stringify(value)}});
  const many=async ids=>{
    const result={};
    for(let pos=0;pos<ids.length;pos+=50){
      const params=new URLSearchParams();
      for(const q of [{method:'equal',attribute:'$id',values:ids.slice(pos,pos+50)},{method:'limit',values:[50]}])params.append("queries[]",JSON.stringify(q));
      const r=await call(path(null)+'?'+params);
      for(const row of r.rows)result[row.$id]=JSON.parse(row.payload);
    }
    return result;
  };
  return {get,once,patch,many,drop:id=>call(path(id),'DELETE'),me:()=>call('/account','GET',undefined,true),
    count:async t=>(await call(path(null,t)+'?queries[]='+encodeURIComponent(JSON.stringify({method:'limit',values:[1]})))).total};
}
