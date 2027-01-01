import * as lib from './library.js'
import {create} from './cloud.js'
import {validate} from './validate.js'
const $=id=>document.getElementById(id),date=t=>new Date(t).toLocaleString('zh-TW',{dateStyle:'short',timeStyle:'short'}),edit=id=>location.href='editor.html?book='+id
let books=[]
const original=async()=>{const c=await(await fetch('course.json')).json();validate(c);return c}
function rename(row,nav,c,save){
 const form=node(row,'form','')
 form.className='renameForm';form.hidden=true
 const field=node(form,'input','')
 field.setAttribute('aria-label','投影片名稱');field.required=true
 const ok=node(form,'button','儲存名稱');ok.className='hot';ok.type='submit'
 const cancel=node(form,'button','取消');cancel.type='button'
 const close=()=>{form.hidden=true;nav.hidden=false}
 cancel.onclick=close
 field.onkeydown=e=>{if(e.key==='Escape')close()}
 field.oninput=()=>field.setCustomValidity('')
 form.onsubmit=async e=>{
 e.preventDefault()
 const name=field.value.trim()
 if(!name){field.setCustomValidity('請填寫投影片名稱');field.reportValidity();return}
 if(name===c.name)return close()
 ok.disabled=cancel.disabled=field.disabled=true
 try{
 await save(name)
 $('search').value=''
 await load()
 $('msg').textContent='已將投影片名稱改為「'+name+'」。'
 }catch(err){$('msg').textContent=err.message;alert(err.message)}
 finally{ok.disabled=cancel.disabled=field.disabled=false}
 }
 button(nav,'更改投影片名稱',()=>{
 nav.hidden=true;form.hidden=false;field.value=c.name;field.setCustomValidity('');field.focus();field.select()
 })
}
function renamed(c,name){return {...c,name,modified:EMSLook.today()}}

function node(p,tag,text){let e=document.createElement(tag);e.textContent=text;p.append(e);return e}
function run(fn){return async e=>{try{if(e)e.currentTarget.disabled=true;await fn()}catch(err){$('msg').textContent=err.message;alert(err.message)}finally{if(e?.target)e.target.disabled=false}}}
function button(p,t,fn){let b=node(p,'button',t);b.onclick=run(fn);return b}
async function add(c){validate(c);edit((await lib.add(c)).id)}
async function load(){
 books=[...await lib.listCloud(),...lib.listLocal()].sort((a,b)=>b.updated-a.updated)
 if(!books.some(b=>b.id===lib.defaultId)){
 const c=await original()
 books.unshift({id:lib.defaultId,rev:0,payload:JSON.stringify(c)})
 }else books.sort((a,b)=>Number(b.id===lib.defaultId)-Number(a.id===lib.defaultId))
 const saved=lib.draft()
 if(saved&&Array.isArray(saved.slides))books.push({draft:true,payload:JSON.stringify(saved)})
 let cats=[...new Set(books.map(b=>JSON.parse(b.payload).category||'未分類'))]
 $('category').replaceChildren(new Option('所有分類',''),...cats.map(x=>new Option(x,x)))
 show()
}
function show(){
 const list=$('books');list.replaceChildren()
 for(const b of books){
 let c=JSON.parse(b.payload),cat=c.category||'未分類',local=lib.isLocal(b.id)
 const standard=b.id===lib.defaultId,base=standard&&!b.rev
 const title=(standard?'預設課程：':b.draft?'本機草稿：':'')+c.name
 if(($('category').value&&cat!==$('category').value)||!(title+' '+cat).toLowerCase().includes($('search').value.trim().toLowerCase()))continue
 let row=node(list,'div','');row.className='book'
 node(row,'small',base?'內建範本　／　編輯或改名後儲存至個人雲端':b.draft?'本機　／　編輯器草稿':(local?'本機':'雲端')+'　／　'+cat+'　·　v'+b.rev)
 if(b.rev){
 const bytes=new Blob([JSON.stringify(b)]).size
 node(row,'small','　·　含 '+(b.history?.length||0)+' 份歷史版本約 '+(bytes>=1048576?(bytes/1048576).toFixed(2)+' MB':Math.ceil(bytes/1024)+' KB'))
 }
 node(row,'h2',title);node(row,'p',c.slides.length+' 頁　'+ (c.slides.every(s=>s.untimed)?'不計時':+(c.slides.reduce((z,s)=>z+(s.untimed?0:s.seconds),0)/60).toFixed(1)+' 分鐘')+(b.updated?'　·　'+date(b.updated):''))
 let nav=node(row,'nav','')
 button(nav,'開課',async()=>{if(!lib.uid)throw Error('請先回首頁登入講師帳號');let doc=b.draft?lib.draft():base?await original():JSON.parse((await lib.read(b.id)).payload);validate(doc);location.href='live.html?mode=host&room='+await create(doc,+$('groups').value)}).className='hot'
 if(b.draft){
 button(nav,'編輯',()=>location.href='editor.html')
 rename(row,nav,c,name=>{
 if(JSON.stringify(lib.draft())!==b.payload)throw Error('草稿已更新，請重新整理。')
 localStorage.emsDraft=JSON.stringify(renamed(c,name))
 })
 button(nav,'另存為教材',()=>add(lib.draft()))
 continue
 }
 button(nav,'編輯',async()=>{if(base)await lib.write(b.id,c,0,false);edit(b.id)})
 rename(row,nav,c,name=>lib.write(b.id,renamed(c,name),b.rev,local))
 button(nav,'複製',async()=>{await lib.add({...c,name:c.name+'（副本）'});await load()})
 if(base)continue
 if(local&&lib.online)button(nav,'存到雲端',async()=>{await lib.add(c,false);await load();$('msg').textContent='已另存雲端副本，原本機版仍保留。'})
 button(nav,'刪除教材',async()=>{
 const place=local?'本機':'雲端'
 if(!confirm(standard?'刪除個人預設課程及所有歷史版本？清單將恢復內建範本，已開的教室會保留。':'永久刪除'+place+'教材「'+c.name+'」及所有歷史版本？此操作無法復原。已開的教室會保留。'))return
 await lib.erase(b.id,b.rev,local)
 row.remove();await load()
 $('msg').textContent='已刪除'+place+'教材「'+c.name+'」。'
 }).className='eraseBook'
 if(b.history?.length){
 let d=node(row,'details','');node(d,'summary','版本紀錄與還原')
 for(let v of b.history){let past=JSON.parse(v.payload);button(d,date(v.updated)+' · '+past.name+' · 還原',async()=>{if(confirm('還原此版本並保留目前版本？')){await lib.write(b.id,past,b.rev,local);await load()}})}
 }
 }
 if(!list.children.length)node(list,'p','沒有符合的教材，可新增空白教材或複製範本。')
}
for(let i=2;i<=6;i++)$('groups').add(new Option('自動分 '+i+' 組',i))
$('search').oninput=$('category').onchange=show
await lib.init()
$('state').textContent=lib.online?'雲端已連線 · 教材依講師帳號分開儲存。':lib.uid?'雲端教材庫尚未連線。請確認 Firebase 新規則已發布。目前新增的教材僅存在本機。':'本機模式 · 登入講師帳號後可使用雲端教材。'
$('blank').onclick=run(()=>add({id:crypto.randomUUID(),name:'未命名教材',slides:[{type:'cover',chapter:'開場',seconds:60,title:'新課程',sub:'',note:'',label:'EMS',meta:''}]}))

$('upload').onclick=()=>$('file').click()
$('file').onchange=run(async()=>{await add(JSON.parse(await $('file').files[0].text()))})
await run(async()=>{await load();for(const v of await lib.runs()){const row=node($('runs'),'div','');row.className='book';node(row,'b',v.name+'　·　'+date(v.date)+'　');let a=node(row,'a','開啟 '+v.id);a.href='live.html?mode=host&room='+v.id}})()
