import {auth,at,onValue} from './cloud.js'
export function watch(show){
 let stop
 if(!auth){show(false);return}
 auth.onAuthStateChanged(user=>{
  stop?.()
  if(!user||user.isAnonymous){show(false);return}
  const uid=user.uid
  stop=onValue(at('libraries/'+uid+'/enabled'),()=>show(auth.currentUser?.uid===uid),()=>show(false))
 },()=>show(false))
}
const gate=document.getElementById('teacherGate')
if(gate){
 let loaded=false
 watch(ok=>{
  if(!ok){document.documentElement.hidden=true;location.replace('index.html');return}
  if(loaded)return
  loaded=true
  gate.remove()
  if(gate.dataset.script){
   const script=document.createElement('script')
   script.src=gate.dataset.script
   if(script.src.endsWith('/books.js'))script.type='module'
   document.body.append(script)
  }
 })
}
