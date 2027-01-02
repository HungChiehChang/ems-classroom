const $=s=>document.querySelector(s),esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),pad=n=>String(n).padStart(2,'0'),fmt=n=>pad(Math.floor(n/60))+':'+pad(n%60)
;(async()=>{
const preview=window.parent!==window&&location.search.includes("preview"),c=preview?parent.pageForPreview():window.embedded||await(await fetch('course.json')).json(),slides=c.slides,student=new URLSearchParams(location.search).has('student'),key=c.id+(student?'S':'T'),main=$('main'),dlg=$('dialog')
EMSLook.apply(c.appearance||EMSLook.preferences())
let manualPage=null,data={},n=0,s,x,popup,end=0,left=0,drag,url=c.studentUrl||(/^https?:/.test(location.protocol)?new URL('?student=1',location.href).href:''),media={}
try{data=JSON.parse(localStorage.getItem(key))||{};n=slides[data.page]?data.page:0}catch{}
const save=()=>{if(preview||window.samplePreview)return;data.page=n;try{localStorage.setItem(key,JSON.stringify(data))}catch{}}
if(!preview&&!student&&!window.embedded){let b=document.createElement('button');b.textContent='編輯';b.onclick=()=>location.href='editor.html';$('footer').prepend(b)}
const clearVotes=document.createElement('button')
clearVotes.textContent='清空票數';clearVotes.hidden=true
clearVotes.onclick=()=>{if(s.type==='chart'&&confirm('清空本頁票數和其他回覆？')){x.votes=[];x.texts=[];x.show=x.expanded=false;save();render()}}
$('#notes').after(clearVotes)
EMSLook.fold($('footer'))
$('#brand').textContent=document.title=c.name
$('#notes').hidden=student
function tick(){
if(s?.untimed){
 if(popup&&!popup.closed)popup.document.querySelector('b').textContent=''
 return
}
if(end){left=Math.max(0,Math.ceil((end-Date.now())/1000));if(!left)end=0}
$('#timer').textContent=(left?end?'Ⅱ ':'▶ ':'時間到 ')+fmt(left)
$('#timer').className=left?'':'end'
if(popup&&!popup.closed)popup.document.querySelector('b').textContent=fmt(left)
}
function play(){if(s.untimed)return;tick();end=end?0:Date.now()+(left||s.seconds)*1000;tick()}
function reset(){end=0;left=s.untimed?0:s.seconds;tick()}
$('#timer').onclick=play;$('#reset').onclick=reset;setInterval(tick,200)
function sync(){
if(!popup||popup.closed)return
popup.document.body.innerHTML='<b style="color:#ff9750"></b>　'+(n+1)+' / '+slides.length+'<h2>'+esc(s.title)+'</h2>'+esc(s.note)+'<p>'+esc(s.script||s.why||'')+'</p><hr>下一頁　'+esc(slides[n+1]?.title||'課程結束')
tick()
}
$('#notes').onclick=()=>{popup=window.open('','','width=670,height=660');if(!popup)return alert('請允許彈出式視窗');popup.document.title='講師筆記';popup.document.body.style='background:#09203b;color:white;font:24px/1.6 sans-serif;padding:25px';popup.onkeydown=keys;sync()}
function go(i){
if(!slides[i])return
 if(i!==n)manualPage=null
window.speechSynthesis?.cancel();n=i;s=slides[i];x=data[n]??={step:0,picks:[],order:(s.items||[]).map((_,i)=>i),votes:[]}
reset();render();main.scrollTop=0;sync()
}
let timerVisible=c.timer??true
function setVisibility(){
 const on=timerVisible&&!s.untimed
 $('#timer').hidden=$('#reset').hidden=!on
 $('#visibleTimer').hidden=!!s.untimed||student||preview||!!window.samplePreview;$('#visibleTimer').textContent=on?'隱藏全課計時器':'顯示全課計時器'
}
$('#visibleTimer').onclick=()=>{timerVisible=$('#timer').hidden;setVisibility();save()}
function render(){
 renderContent()
 EMSLook.linkText(main)
 if(s.type==='chart'&&x.show)return
 EMSLook.slidePicture(main,s)
}
function renderContent(){
setVisibility()
save()
let t=s.type,items=s.items||[],opts=(list,cls='')=>list.map((v,i)=>'<button class="opt '+cls+(x.picks.includes(i)?' selected':'')+'" data-i="'+i+'" aria-pressed="'+x.picks.includes(i)+'"><b>'+String.fromCharCode(65+i)+'</b>'+esc(v)+'</button>').join(''),body='',action=(txt,id='act')=>'<button class="action hot" id="'+id+'">'+txt+'</button>',rows=EMSLook.rows
$('#chapter').textContent=(preview||window.samplePreview)?c.previewChapter:EMSLook.chapter(slides,n)
$('#count').hidden=true;clearVotes.hidden=student||t!=='chart'
const sample=preview||window.samplePreview
EMSLook.apply(c.appearance||EMSLook.preferences(),sample?c.previewPage:n+1,sample?c.previewTotal:slides.length,c.modified)
$('#line').style.width=(n+1)/slides.length*100+'%'
$('#prev').disabled=!n
$('#next').textContent=(t==='steps'&&x.step<items.length)?'揭露 ↓':n===slides.length-1?'回目錄':'下一頁 →'
if(EMSLook.slideFace(main,s,x.step,x.picks,save,s.untimed?null:play))return
let title=EMSLook.titleHTML(s)
 if(t==='team'){
 main.innerHTML=title
 if(!student){
 const pick=document.createElement('select')
 pick.setAttribute('aria-label','預覽分組情報')
 pick.add(new Option('共同畫面',''))
 for(const g of 'ABCDEF')if(s.briefs?.[g])pick.add(new Option(g+' 組',g))
 pick.add(new Option('全部組別','all'))
 const target=document.createElement('div')
 pick.onchange=()=>{target.replaceChildren();if(pick.value)EMSLook.teamPanels(target,pick.value==='all'?s.briefs:{[pick.value]:s.briefs[pick.value]})}
 main.append(pick,target)
 }
 return
 }
 if(t==='chart'){
 const cfg=Poll.config(s)
 main.innerHTML=title
 const panel=document.createElement('div');panel.className='pollPanel';main.append(panel)
 if(cfg.slider){
 if(!x.picks.length)x.picks=[0]
 const submit=document.createElement('button');submit.textContent='送出投票'
 Poll.slider(panel,cfg,i=>{x.picks=i<0?[]:[i];submit.disabled=i<0},x.picks[0])
 submit.onclick=()=>{x.votes=cfg.items.map((_,i)=>(x.votes?.[i]||0)+(i===x.picks[0]?1:0));x.picks=[];x.show=true;save();render()}
 if(x.show){panel.replaceChildren();Poll.distribution(panel,cfg,x.votes)}else panel.append(submit)
 return
 }
 const entering=cfg.mode==='manual'||manualPage===s
 if(student||cfg.mode==='phone'||(!entering&&!x.show)){
 const hint=document.createElement('small');hint.textContent=cfg.multi?'複選':'單選';panel.append(hint)
 if(!student)clearVotes.hidden=true
 const list=Poll.optionList(panel,student?1:cfg.columns)
 cfg.items.forEach((label,i)=>{
 const b=document.createElement('button');b.textContent=label;b.classList.toggle('selected',x.picks.includes(i))
 b.onclick=()=>{x.picks=cfg.multi?(x.picks.includes(i)?x.picks.filter(k=>k!==i):[...x.picks,i]):[i];render()};list.append(b)
 })
 if(cfg.other>=0&&x.picks.includes(cfg.other)){
 const text=document.createElement('textarea');text.maxLength=200;text.placeholder='請輸入其他內容';text.value=x.comment||'';text.oninput=()=>{x.comment=text.value;save()};panel.append(text)
 }
 if(!student&&cfg.mode==='mixed'){
 const supplement=document.createElement('button');supplement.textContent='手動補票'
 supplement.onclick=()=>{manualPage=s;render()};panel.append(supplement)
 }
 return
 }
 const hint=document.createElement('small')
 hint.textContent=(cfg.display==='private'?'單機共用畫面無法保密，請勿投影講師畫面。':'')+'單機手動統計 · 即時教室設定為'+Poll.modes[cfg.mode]+'／'+Poll.visibility[cfg.display]
 panel.append(hint)
 const manual=!x.show&&Poll.manual(panel,cfg,x,data=>{Object.assign(x,data);x.expanded=false;save();render()})
 function button(text,fn){const b=document.createElement('button');b.textContent=text;b.onclick=()=>{fn();save();render()};panel.append(b)}
 if(manual){
 if(cfg.mode==='mixed')button('返回選項',()=>{manualPage=null})
 manual.btn.textContent='完成統計'
 manual.btn.onclick=()=>{const data=manual.read();if(!data)return;Object.assign(x,data);x.show=true;x.expanded=false;save();render()}
 }else button('重新輸入',()=>{x.show=false;x.expanded=false})
 if(x.show){
 const area=document.createElement('div');area.className='statBars';panel.append(area)
 Poll.bars(area,cfg.items,x.votes)
 if(x.show&&x.texts?.length){
 button(x.expanded?'收起其他回覆':'展示其他回覆',()=>x.expanded=!x.expanded)
 if(x.expanded)Poll.comments(panel,x.texts)
 }
 }

 return
 }
if(['cloud','ideas','qa'].includes(t)){
 main.innerHTML=title+'<form id=wallForm><input required placeholder="單機試填，僅本機可見"><button class=hot>送出</button></form><div id=localWall></div>'
 const f=$('#wallForm'),input=f.querySelector('input')
 input.maxLength=s.maxChars
 x.posts??={}
 function refresh(){
 EMSLook.wall($('#localWall'),s,x.posts,{like:v=>{x.posts[v.token].likes=x.posts[v.token].likes?0:1;save();refresh()},del:v=>{v.ids.forEach(k=>delete x.posts[k]);save();refresh()}})
 }
 f.onsubmit=e=>{e.preventDefault();const text=input.value.trim();if(!text)return;x.posts[Date.now()]={text,likes:0};input.value='';save();refresh()}
 refresh();return
}
if(t==='join'){
if(student){main.innerHTML='<h1>已進入自主練習</h1><p>跟著講師翻頁。答案只存在這台裝置，請勿輸入個資。</p>';return}
main.innerHTML='<div class=hero><div>'+title+'<input id=url placeholder="貼上已部署的學員網址（含 ?student=1）"><button id=gen>產生 QR Code</button></div><center id=code></center></div>'
$('#url').value=url
function qr(){try{url=new URL($('#url').value).href;if(!/^https?:/.test(url))throw Error();const q=new QR(0,0);q.addData(url);q.make();let m=q.getModuleCount(),path='';for(let i=0;i<m;i++)for(let j=0;j<m;j++)if(q.isDark(i,j))path+='M'+j+' '+i+'h1v1h-1z';$('#code').innerHTML='<svg class=qr viewBox="-4 -4 '+(m+8)+' '+(m+8)+'" shape-rendering="crispEdges"><path d="'+path+'"/></svg>'}catch{$('#code').textContent='請提供可由手機開啟的網址'}}
$('#gen').onclick=qr;if(url)qr();return}
if(t==='branch')body=x.path==null?opts(items):rows(s.paths[x.path])+action('返回決策點')
if(t==='single'||t==='multi')body='<div class=choiceList>'+opts(items)+'</div>'
if(t==='sort')body=x.order.map((i,j)=>'<div class=item draggable=true data-j="'+j+'">'+(j+1)+'　<span>'+esc(items[i])+'</span><button data-m="-1">↑</button><button data-m="1">↓</button></div>').join('')
if(['single','multi','sort'].includes(t)&&s.answer?.length){
let correct=JSON.stringify(t==='sort'?x.order:[...x.picks].sort((a,b)=>a-b))===JSON.stringify(s.answer)
body+=x.show?'<div class=feedback>'+(correct?'答對了':'再核對一下')+'　'+(t==='sort'?'':'答案 '+s.answer.map(i=>String.fromCharCode(65+i)).join('、')+'　')+esc(s.why)+'</div>'+action('重新作答'):action('揭曉答案與解析')
}
if(t==='media')body='<div class=row>'+action('▶ 朗讀交班')+action('停止','stop')+'<label>選取音訊或影片<input hidden type=file accept="audio/*,video/*"></label></div><div id=player></div><details><summary>顯示逐字稿</summary>'+esc(s.script)+'</details>'
main.innerHTML=title+'<section>'+body+'</section>'
if(!student&&['single','multi'].includes(t))EMSLook.choiceLayout(main.querySelector('.choiceList'),s)
if(x.show&&['single','multi'].includes(t))main.querySelectorAll('[data-i]').forEach((el,i)=>EMSLook.markChoice(el,s.answer,x.picks,i))
main.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{let i=+b.dataset.i;x.show=false;if(t==='branch')x.path=i;else if(t==='multi')x.picks=x.picks.includes(i)?x.picks.filter(k=>k!==i):[...x.picks,i];else x.picks=[i];render()})
function move(i,j){if(j<0||j>=items.length)return;x.order.splice(j,0,x.order.splice(i,1)[0]);x.show=false;render()}
main.querySelectorAll('[data-j]').forEach((b,j)=>{b.ondragstart=e=>{drag=j;e.dataTransfer.setData('text/plain',j)};b.ondragover=e=>e.preventDefault();b.ondrop=e=>{e.preventDefault();move(drag,j)};b.querySelectorAll('button').forEach(v=>v.onclick=()=>move(j,j+Number(v.dataset.m)))})
if($('#act'))$('#act').onclick=()=>{if(t==='task')return play();if(t==='branch')delete x.path;else if(x.show){x.show=false;x.picks=[];x.order=items.map((_,i)=>i)}else x.show=true;render()}
if(t==='media'){
function load(){let v=media[n]||s.media;if(!v)return;$('#player').innerHTML=v.kind==='video'?'<video controls playsinline></video>':'<audio controls></audio>';$('#player').firstChild.src=v.src}
$('main input').onchange=e=>{let f=e.target.files[0];if(f){media[n]={src:URL.createObjectURL(f),kind:f.type.split('/')[0]};load()}};load()
$('#act').onclick=()=>{if(!window.speechSynthesis)return $('details').open=true;let u=new SpeechSynthesisUtterance(s.script);u.lang='zh-TW';u.onerror=()=>{if(s.type==='media'&&$('details'))$('details').open=true};speechSynthesis.cancel();speechSynthesis.speak(u)}
$('#stop').onclick=()=>window.speechSynthesis?.cancel()
}

}
function advance(){if(s.type==='steps'&&x.step<s.items.length){x.step++;render()}else if(n<slides.length-1)go(n+1);else menu()}
function back(){if(s.type==='steps'&&x.step){x.step--;render()}else go(n-1)}
function menu(){dlg.innerHTML='<button id=close>關閉 ×</button><button id=fresh>重開新梯次</button><p>方向鍵／空白鍵翻頁　T 計時　R 重設　F 全螢幕　M 目錄</p>'+slides.map((v,i)=>'<button class="entry '+(n===i?'hot':'')+'">'+pad(i+1)+'　'+(v.untimed?'不計時':fmt(v.seconds))+'　'+esc(v.title)+'</button>').join('');if(!timerVisible){const b=document.createElement('button');b.textContent='顯示計時器';b.onclick=()=>{timerVisible=true;setVisibility();save();dlg.close()};$('#close').after(b)}
 dlg.showModal();$('#close').onclick=()=>dlg.close();$('#fresh').onclick=()=>{if(confirm('清除此裝置本課程的作答與進度？')){data={};dlg.close();go(0)}};dlg.querySelectorAll('.entry').forEach((b,i)=>b.onclick=()=>{dlg.close();go(i)})}
$('#menu').onclick=menu;$('#next').onclick=advance;$('#prev').onclick=back
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()
function keys(e){if(dlg.open||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.ctrlKey||e.metaKey||e.altKey)return;let fn=({ArrowRight:advance,ArrowDown:advance,PageDown:advance,' ':advance,ArrowLeft:back,ArrowUp:back,PageUp:back,t:play,r:reset,m:menu,f:()=>$('#full').click(),Home:()=>go(0),End:()=>go(slides.length-1)})[e.key];if(fn){e.preventDefault();if(!e.repeat)fn()}}
window.onkeydown=keys;go(n)
})().catch(e=>{$('main').textContent='載入失敗，請使用網站伺服器或單檔離線版。'+e})
