import {at,auth,get,login,set,onValue} from './cloud.js'
import {runTransaction} from './sdk/database.js'
const prefix='ems31.',copy=x=>JSON.parse(JSON.stringify(x))
export const defaultId='defa017-0000-4000-8000-000000000001'
export function draft(){
 try{return JSON.parse(localStorage.emsDraft||'null')}catch{return null}
}
export let uid='',online=false
export async function init(){
 if(!auth)return
 uid=await login()
 if(!uid||auth.currentUser.isAnonymous){uid='';return}
 try{await get(at('libraries/'+uid+'/enabled'));online=true}catch{}
}
const path=()=> 'libraries/'+uid+'/books'
const key=id=>prefix+'book.'+id
export function listLocal(){return Object.keys(localStorage).filter(k=>k.startsWith(key(''))).map(k=>JSON.parse(localStorage[k]))}
export async function listCloud(){return online?Object.values((await get(at(path()))).val()||{}):[]}
export async function read(id){
 if(!/^[a-f0-9-]+$/.test(id))throw Error('教材編號錯誤')
 const v=localStorage[key(id)]?JSON.parse(localStorage[key(id)]):online?(await get(at(path()+'/'+id))).val():null
 if(!v)throw Error('找不到教材，請確認講師登入或連線。')
 return v
}
async function transaction(ref,fn){
 let stop
 try{
 await new Promise((resolve,reject)=>{stop=onValue(ref,()=>resolve(),reject)})
 return await runTransaction(ref,fn,{applyLocally:false})
 }finally{stop?.()}
}
export async function write(id,course,rev=0,local=false){
 const payload=JSON.stringify(course)
 if(payload.length>700000)throw Error('教材過大，請拆分後儲存')
 const updated=Date.now()
 function next(old){
 if((old?.rev||0)!==rev)return
 const history=old?[{payload:old.payload,updated:old.updated},...(old.history||[])].slice(0,8):[]
 return {id,payload,updated,rev:rev+1,history}
 }
 let v
 if(local){
 v=next(JSON.parse(localStorage[key(id)]||'null'))
 if(v)localStorage[key(id)]=JSON.stringify(v)
 }else{
 if(!online)throw Error('雲端未連線')
 const node=at(path()+'/'+id)
 const prev=(await get(node)).val()
 if((prev?.rev||0)===rev){
 const result=await transaction(node,old=>next(old))
 if(result.committed)v=result.snapshot.val()
 }
 }
 if(!v)throw Error('另一視窗已更新教材，請匯出 JSON 後重新載入')
 return v
}
export async function erase(id,rev,local){
 if(!/^[a-f0-9-]+$/.test(id)||!Number.isInteger(rev)||rev<1)throw Error('教材編號或版本錯誤')
 const stale='教材已變更或已刪除，請重新整理後再確認。'
 if(local){
 const current=JSON.parse(localStorage.getItem(key(id))||'null')
 if(current?.rev!==rev)throw Error(stale)
 localStorage.removeItem(key(id));return
 }
 if(!online||!uid||auth.currentUser?.uid!==uid)throw Error('請重新登入講師帳號')
 const ref=at(path()+'/'+id)
 const snapshot=await get(ref)
 if(snapshot.val()?.rev!==rev)throw Error(stale)
 const result=await transaction(ref,old=>old?.rev===rev?null:undefined)
 if(!result.committed)throw Error(stale)
}
export async function add(c,local=!online){return write(crypto.randomUUID(),copy(c),0,local)}
export function isLocal(id){return !!localStorage[key(id)]}
export async function remember(id,c,owner){
 const v={id,name:c.name,date:Date.now()}
 localStorage[prefix+'run.'+owner+'.'+id]=JSON.stringify(v)
 try{await set(at('libraries/'+owner+'/runs/'+id),v)}catch{}
}
export async function runs(){
 if(!uid)return []
 let values={}
 for(const k of Object.keys(localStorage))if(k.startsWith(prefix+'run.'+uid+'.')){const v=JSON.parse(localStorage[k]);values[v.id]=v}
 if(online)Object.assign(values,(await get(at('libraries/'+uid+'/runs'))).val()||{})
 return Object.values(values).sort((a,b)=>b.date-a.date)
}
