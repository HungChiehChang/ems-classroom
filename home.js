import {listLocal,defaultId,draft} from './library.js'
import {at,get,onValue,auth,login,create,signInWithEmailAndPassword,signOut} from './cloud.js'
const $=s=>document.getElementById(s)
const ready=()=>{if(auth)return true;$('notice').textContent='尚未連接 Firebase，請洽管理員。';return false}
function openRoom(id,mode){if(ready()&&/^\d{6}$/.test(id))location.href='live.html?room='+id+'&mode='+mode}
$('enter').onsubmit=e=>{e.preventDefault();openRoom($('code').value,'student')}
$('resume').onclick=()=>openRoom($('existing').value,'host')
$('auth').onsubmit=async e=>{e.preventDefault();if(ready())try{await signInWithEmailAndPassword(auth,$('email').value.trim(),$('password').value);location.reload()}catch{$('info').textContent='登入失敗，請確認講師帳號與 Firebase 設定。'}}
$('logout').onclick=async()=>{await signOut(auth);location.reload()}
const source=$('source'),hint=$('sourceStatus')
let owner='',stopBooks,cloud=[],pending=false,failed=false,chosen=false
source.onchange=()=>{chosen=true;hint.textContent=''}
function options(){
 const previous=source.value
 source.replaceChildren()
 const group=(label,rows,prefix)=>{
 const g=document.createElement('optgroup');g.label=label
 for(const b of rows.sort((a,b)=>b.updated-a.updated)){
 let name=b.name
 if(!name)try{name=JSON.parse(b.payload).name}catch{}
 if(name&&/^[a-f0-9-]+$/.test(b.id))g.append(new Option((b.id===defaultId?'預設課程：':'')+name,prefix+b.id))
 }
 if(g.children.length)source.append(g)
 }
 if(owner){
 group('我的教材 · 雲端',cloud,'cloud:')
 group('我的教材 · 本機',listLocal(),'local:')
 }
 const other=document.createElement('optgroup');other.label='其他來源'
 if(!cloud.some(b=>b.id===defaultId))other.append(new Option('預設課程：EMS 交班溝通','sample'))
 const saved=owner&&draft()
 if(saved)other.append(new Option('本機草稿：'+saved.name,'draft'))
 if(other.children.length)source.append(other)
 hint.textContent=pending?'正在讀取我的教材…':failed?'雲端教材載入失敗，請重新整理。':''
 if(chosen){
 source.value=previous
 if(!source.selectedOptions.length||source.selectedOptions[0].disabled){
 source.selectedIndex=-1
 hint.textContent='所選教材已無法使用，請重新選擇。'
 }
 }
}
function connectBooks(uid){
 stopBooks?.();owner=uid;cloud=[];chosen=false;pending=!!uid;failed=false
 options()
 if(!uid)return
 stopBooks=onValue(at('libraries/'+uid+'/books'),snap=>{
 if(owner!==uid)return
 cloud=Object.values(snap.val()||{}).filter(Boolean).map(({id,name,updated,payload})=>{try{name=JSON.parse(payload).name}catch{}return {id,name,updated}})
 pending=false;options();chosen=true
 },()=>{if(owner===uid){cloud=[];pending=false;failed=true;options()}})
}
window.addEventListener('storage',e=>{if(owner&&(!e.key||e.key==='emsDraft'||e.key.startsWith('ems31.book.')))options()})
window.addEventListener('pageshow',e=>{if(owner&&e.persisted)options()})
$('create').onclick=async e=>{
 const key=source.value,uid=owner,groups=+$('teams').value
 e.target.disabled=true
 try{
 if(!key||source.selectedOptions[0]?.disabled)throw Error('請先選擇教材。')
 let c
 if(key==='sample')c=await(await fetch('course.json')).json()
 else{
 if(!uid||auth.currentUser?.uid!==uid)throw Error('請重新登入講師帳號。')
 if(key==='draft')c=JSON.parse(localStorage.emsDraft||'null')
 else{
 const [kind,id]=key.split(':')
 if(!/^[a-f0-9-]+$/.test(id))throw Error('教材編號錯誤。')
 const b=kind==='cloud'?(await get(at('libraries/'+uid+'/books/'+id))).val():listLocal().find(x=>x.id===id)
 if(!b)throw Error('找不到教材，請重新選擇。')
 c=JSON.parse(b.payload)
 }
 }
 if(!c)throw Error('請先建立草稿。')
 if(uid!==owner||uid&&auth.currentUser?.uid!==uid)throw Error('登入狀態已變更，請重試。')
 validate(c)
 openRoom(await create(c,groups),'host')
 }catch(err){$('info').textContent='開課失敗，'+err.message;e.target.disabled=false}
}
if(ready()){
 const {watch}=await import('./access.js')
 watch(ok=>{
 $('tools').hidden=$('offline').hidden=!ok
 connectBooks(ok?auth.currentUser.uid:'')
 if(!auth.currentUser||auth.currentUser.isAnonymous){$('teacher').hidden=true;$('auth').hidden=false;$('history').replaceChildren()}
 })
 await login()
 if(auth.currentUser&&!auth.currentUser.isAnonymous){
 $('teacher').hidden=false;$('auth').hidden=true;$('user').textContent=auth.currentUser.email
 for(let id of JSON.parse(localStorage.myRooms||'[]')){let b=document.createElement('button');b.textContent='最近開課 '+id;b.onclick=()=>openRoom(id,'host');$('history').append(b)}
 }
}
const resume=new URLSearchParams(location.search).get('resume')
if(resume&&auth?.currentUser&&!auth.currentUser.isAnonymous)openRoom(resume,'host')

const types={plain:'一般投影片（圖文）',team:'分組投影片',cover:'封面',steps:'逐項揭露',join:'學員入口',media:'影音',single:'單選題',multi:'複選題',cards:'翻牌',sort:'排序',branch:'分支情境',task:'限時任務',chart:'投票統計',cloud:'文字雲',ideas:'便利貼牆',qa:'即時問答牆'}
function validate(c){
 if(!c?.name||!Array.isArray(c.slides)||!c.slides.length||c.slides.length>200)throw Error('請確認課程名稱及頁數（1 到 200）')
 c.slides.forEach((s,i)=>{
 let a=s.items,l=a?.length,fail=msg=>{throw Error('第 '+(i+1)+' 頁 · '+msg)}
 if(!Object.hasOwn(types,s.type)||!s.title?.trim()||!Number.isInteger(s.seconds)||s.seconds<=0||s.seconds>86400)fail('請確認標題、類型及秒數')
 if(s.type==='plain'){
 if(!Array.isArray(s.blocks)||!s.blocks.length||s.blocks.some(b=>!b||typeof b!=='object'))fail('請至少保留一項圖文')
 return
 }
 if(['cloud','ideas','qa'].includes(s.type)){
 if(!Number.isInteger(s.limit)||s.limit<1||s.limit>5||!Number.isInteger(s.maxChars)||s.maxChars<1||s.maxChars>300)fail('請確認作答數與字數限制')
 return
 }
 if(s.type==='cards'){
 if(!Array.isArray(a)||!l||a.some((v,j)=>!v.trim()&&!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(s.frontPictures?.['c'+j]||'')))fail('每張卡片正面須有文字或圖片')
 }else if(!['cover','join','media','team'].includes(s.type)&&(!Array.isArray(a)||!l||a.some(v=>!v.trim())))fail('每列須有內容')
 if(s.type==='cards'&&s.backs.length!==l||s.type==='branch'&&(s.paths.length!==l||s.paths.some(p=>!Array.isArray(p))))fail('每個選項須對應一列內容')
 if(['single','multi','sort'].includes(s.type)){
 let v=s.answer
 if(!Array.isArray(v)||!v.length||new Set(v).size!==v.length||v.some(k=>!Number.isInteger(k)||k<0||k>=l)||s.type==='sort'&&v.length!==l||s.type==='single'&&v.length!==1)fail('請確認答案編號及數量')
 }
 })
}
