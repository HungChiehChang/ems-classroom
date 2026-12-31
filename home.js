import {auth,login,create,signInWithEmailAndPassword,signOut} from './cloud.js'
const $=s=>document.getElementById(s)
const ready=()=>{if(auth)return true;$('notice').textContent='尚未連接 Firebase，請洽管理員。';return false}
function openRoom(id,mode){if(ready()&&/^\d{6}$/.test(id))location.href='live.html?room='+id+'&mode='+mode}
$('enter').onsubmit=e=>{e.preventDefault();openRoom($('code').value,'student')}
$('resume').onclick=()=>openRoom($('existing').value,'host')
$('auth').onsubmit=async e=>{e.preventDefault();if(ready())try{await signInWithEmailAndPassword(auth,$('email').value.trim(),$('password').value);location.reload()}catch{$('info').textContent='登入失敗，請確認講師帳號與 Firebase 設定。'}}
$('logout').onclick=async()=>{await signOut(auth);location.reload()}
$('create').onclick=async e=>{e.target.disabled=true;try{
 const c=!$('tools').hidden&&$('source').selectedIndex?JSON.parse(localStorage.emsDraft||'null'):await(await fetch('course.json')).json()
 if(!c)throw Error('請先建立草稿');if($('source').selectedIndex)validate(c)
 openRoom(await create(c,+$('teams').value),'host')
}catch(err){$('info').textContent='開課失敗，請檢查講師 UID、資料庫規則與教材。'+err.message;e.target.disabled=false}}
if(ready()){
 const {watch}=await import('./access.js')
 watch(ok=>{
 $('tools').hidden=$('offline').hidden=!ok
 $('source').options[1].hidden=$('source').options[1].disabled=!ok
 if(!ok)$('source').selectedIndex=0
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

const types={plain:'一般投影片（圖文）',cover:'封面',steps:'逐項揭露',join:'學員入口',media:'影音',single:'單選題',multi:'複選題',cards:'翻牌',sort:'排序',branch:'分支情境',task:'限時任務',chart:'投票統計',cloud:'文字雲',ideas:'便利貼牆',qa:'即時問答牆'}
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
 if(!['cover','join','media'].includes(s.type)&&(!Array.isArray(a)||!l||a.some(v=>!v.trim())))fail('每列須有內容')
 if(s.type==='cards'&&s.backs.length!==l||s.type==='branch'&&(s.paths.length!==l||s.paths.some(p=>!Array.isArray(p))))fail('每個選項須對應一列內容')
 if(['single','multi','sort'].includes(s.type)){
 let v=s.answer
 if(!Array.isArray(v)||!v.length||new Set(v).size!==v.length||v.some(k=>!Number.isInteger(k)||k<0||k>=l)||s.type==='sort'&&v.length!==l||s.type==='single'&&v.length!==1)fail('請確認答案編號及數量')
 }
 })
}
