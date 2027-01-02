import {auth,at,login,get,set,onValue,update,remove,push,view} from './cloud.js'
const params=new URLSearchParams(location.search),id=params.get('room'),mode=params.get('mode'),host=mode==='host',screenMode=mode==='screen',student=!host&&!screenMode
let r,last='',draft=[],state,root,uid,user,board={},offset=0,online=false,stopMine,stopBoard,summary={},mine,myRound,pageKey='',spec,auto=0
const path='rooms/'+id,loc=k=>at(path+(k?'/'+k:'')),url=mode=>new URL('live.html?room='+id+'&mode='+mode,location.href).href,base=url('student')
const $=id=>document.getElementById(id),esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
if(screenMode){
 document.body.className='projector'
 const full=$('full'),root=document.documentElement
 full.hidden=!root.requestFullscreen
 function syncFull(){
 const active=!!document.fullscreenElement
 full.title=active?'退出全螢幕':'進入全螢幕'
 full.setAttribute('aria-label',full.title)
 full.querySelector('path').setAttribute('d',active?'M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6':'M9 3H3v6m18 0V3h-6M3 15v6h6m6 0h6v-6')
 }
 full.onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await root.requestFullscreen()}
 catch{full.title='無法切換全螢幕，請使用瀏覽器的全螢幕功能'}
 }
 document.addEventListener('fullscreenchange',syncFull)
 syncFull()
}
function qr(url){let q=new QR(0,0);q.addData(url);q.make();let m=q.getModuleCount(),p='';for(let i=0;i<m;i++)for(let j=0;j<m;j++)if(q.isDark(i,j))p+='M'+j+' '+i+'h1v1h-1z';return '<svg class=qr viewBox="-4 -4 '+(m+8)+' '+(m+8)+'" shape-rendering="crispEdges"><path d="'+p+'"/></svg>'}
const isWall=s=>!s.poll&&['cloud','ideas','qa'].includes(s.type)
let ownPosts={},liked={},stopPosts,stopLikes
const isPoll=s=>s?.type==='chart'||s?.poll===true
function pollConfig(v){
 const cfg=Poll.config(v.slide)
 cfg.mode=v.pollMode||cfg.mode;cfg.display=v.pollDisplay||cfg.display;cfg.columns=v.pollColumns??cfg.columns
 return cfg
}
function validChoices(values,cfg){
 return Array.isArray(values)&&values.length>0&&(cfg.multi||values.length===1)&&new Set(values).size===values.length&&values.every(i=>Number.isInteger(i)&&cfg.items[i]!=null)
}
function ballot(slots,cfg){
 let last=null
 for(let i=0;i<5;i++){
 const text=slots?.[i]?.text
 if(typeof text!=='string')continue
 const idx=text.indexOf('|'),choices=text.slice(0,idx).split(',').map(Number),reply=text.slice(idx+1).trim()
 if(idx<1||!/^\d+(,\d+)*$/.test(text.slice(0,idx))||!validChoices(choices,cfg)||reply.length>200||choices.includes(cfg.other)&&!reply)continue
 last={choices,reply:choices.includes(cfg.other)?reply:''}
 }
 return last
}
function pollData(d){
 const v=d.view,cfg=pollConfig(v),key='p'+v.page,manual=d.manual?.[key]
 const mobile=cfg.items.map(()=>0),texts=[]
 if(cfg.mode!=='manual')for(const u of Object.keys(d.users||{})){
 const b=v.slide.poll?ballot(d.responses?.[key]?.[u],cfg):null
 const choices=v.slide.poll?b?.choices:d.answers?.[key]?.[u]?.values
 if(validChoices(choices,cfg))for(const i of choices)mobile[i]++
 if(b?.reply)texts.push(b.reply)
 }
 const hand=cfg.items.map((_,i)=>cfg.mode==='phone'?0:manual?.votes?.[i]||0)
 if(cfg.mode!=='phone')texts.push(...(manual?.texts||[]))
 const nums=mobile.map((n,i)=>n+hand[i])
 return {nums,mobile,hand,texts,total:nums.reduce((a,b)=>a+b,0)}
}
function publicPoll(v){
 const cfg=pollConfig(v)
 return v.show?(cfg.display!=='private'||v.published===true):cfg.display==='live'
}
let currentManual=null,editingVote=false
const publish=document.createElement('button')
publish.hidden=true;publish.textContent='公開統計'
publish.onclick=()=>update(loc('view'),{published:true,showTexts:false}).catch(error)
$('reveal').after(publish)
function pollUI(reset){
 const v=state,cfg=pollConfig(v),a=$('activity'),out=$('results'),key='p'+v.page
 const tally=host?pollData(root):summary.poll
 const match=host||tally?.page===v.page&&tally.round===v.round&&tally.mode===cfg.mode&&tally.display===cfg.display
 const closed=v.show,enabled=cfg.mode!=='manual'
 const prior=v.slide.poll?ballot(ownPosts,cfg):null
 const voted=enabled&&!!(v.slide.poll?prior:mine?.length)
 const voting=student&&!closed&&enabled&&(!voted||editingVote)
 const canSee=host?closed:publicPoll(v)&&match&&!voting&&(closed||voted||((screenMode||!enabled)&&tally.nums.some(n=>n>0)))
 publish.hidden=!(host&&closed&&cfg.display==='private'&&!v.published)
 $('layout').classList.toggle('pollResults',canSee)
 const pic=document.querySelector('#layout .slidePicture')
 if(pic)pic.hidden=canSee||student
 const toggle=(el,label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;el.append(b);return b}
 $('sub').textContent=canSee?(cfg.multi?'複選統計 · 百分比按總票數計算':'投票統計'):closed?'投票已結束':!enabled?'請舉手投票。':voting||!student?(cfg.multi?'複選':'單選')+(cfg.mode==='mixed'?' · 請勿重複舉手':''):''
 if(cfg.slider&&!closed&&(!student||voting))$('sub').textContent=v.slide.sub||'拖曳選擇後送出'
 if(screenMode)$('sub').textContent=v.slide.sub||''
 EMSLook.linkText($('sub'))
 $('reveal').textContent=closed?'重新開放':cfg.display==='private'?'統計（僅講師）':'統計／公開'
 function showOptions(panelForOptions){
 if(cfg.slider)return Poll.slider(panelForOptions,cfg)
 const list=Poll.optionList(panelForOptions,student?1:cfg.columns)
 for(const item of cfg.items){
 const option=document.createElement(screenMode?'button':'p')
 if(screenMode)option.disabled=true
 option.textContent=item;list.append(option)
 }
 }
 if(reset){
 currentManual=null
 a.replaceChildren()
 const panel=document.createElement('div');panel.className='pollPanel';a.append(panel)
 if(host){
 const controls=document.createElement('div');controls.className='pollPanel';panel.append(controls)
 Poll.settings(controls,{...v.slide,pollMode:cfg.mode,pollDisplay:cfg.display,pollColumns:cfg.columns},(k,value)=>{
 if(currentManual?.dirty){alert('請先按「更新手動票數」再切換。');controls.querySelectorAll('select')[0].value=cfg.mode;controls.querySelectorAll('select')[1].value=cfg.display;controls.querySelectorAll('select')[2].value=cfg.columns;return}
 const changes=k==='pollColumns'?{pollColumns:value}:{[k]:value,showTexts:false,published:false}
 if(!online&&!confirm('目前離線，僅講師端會先更新。請保持此頁開啟，恢復連線後才會同步。繼續切換？')){resetControls();return}
 if(k==='pollMode'&&value!=='mixed'&&tally.total&&!confirm('只統計所選來源，原票數會保留。切回混合投票可合併計算。確認切換？')){resetControls();return}
 function resetControls(){pollUI(true)}
 if(k==='pollMode'&&v.slide.poll)changes['slide/limit']=value==='manual'?0:5
 const patch={['pollSettings/'+key+'/'+k]:value}
 for(const [path,val] of Object.entries(changes))patch['view/'+path]=val
 update(loc(),patch).catch(error)
 })
 if(!closed&&cfg.mode!=='manual')showOptions(panel)
 function manualEntry(){
 const info=document.createElement('small');info.textContent='請填入各選項的手動總票數。混合模式只補登未用手機投票者。';panel.append(info)
 currentManual=Poll.manual(panel,cfg,root.manual?.[key],async data=>{
 if(!online)info.textContent='離線暫存，請勿關閉或重新整理。恢復連線後自動同步。'
 try{const active=currentManual;await set(loc('manual/'+key),data);active?.markSaved();info.textContent='已更新手動票數。'}catch(e){error(e)}
 })
 }
 if(!closed&&cfg.mode==='manual')manualEntry()
 if(!closed&&cfg.mode==='mixed'){
 const supplement=toggle(panel,'手動補票',()=>{supplement.remove();panel.querySelector('.pollOptions')?.remove();manualEntry()})
 }
 }else if(voting){
 let choices=[...(prior?.choices||mine||[])]
 if(cfg.slider&&!choices.length)choices=[0]
 if(cfg.slider)Poll.slider(panel,cfg,i=>{choices=i<0?[]:[i];sync()},choices[0])
 const buttons=cfg.slider?[]:cfg.items.map((label,i)=>toggle(panel,String.fromCharCode(65+i)+'　'+label,()=>{
 choices=cfg.multi?(choices.includes(i)?choices.filter(k=>k!==i):[...choices,i]):[i];sync()
 }))
 const input=document.createElement('textarea');input.maxLength=200;input.placeholder='請輸入其他內容，請勿填入個資';input.value=prior?.reply||'';panel.append(input)
 const btn=toggle(panel,'送出投票',async()=>{
 if(!online)return alert('尚未連線，請稍後重試。')
 if(!validChoices(choices,cfg))return
 const reply=choices.includes(cfg.other)?input.value.trim():''
 if(choices.includes(cfg.other)&&!reply){input.focus();return alert('請輸入其他內容。')}
 btn.disabled=true;editingVote=false
 try{
 if(v.slide.poll){
 const slot=[0,1,2,3,4].find(i=>!ownPosts[i])
 if(slot===undefined)return
 await set(loc('responses/'+key+'/'+uid+'/'+slot),{round:v.round,text:choices.join(',')+'|'+reply,token:push(loc('responses')).key})
 }else await api({page:v.page,round:v.round,v:choices})
 if(state.page===v.page&&state.round===v.round)pollUI(true)
 }catch(e){error(e);alert('投票未送出，請確認連線與文字回覆權限。')}finally{sync()}
 })
 function sync(){
 buttons.forEach((b,i)=>{b.classList.toggle('on',choices.includes(i));b.setAttribute('aria-pressed',String(choices.includes(i)))})
 input.hidden=!choices.includes(cfg.other)
 input.maxLength=Math.min(200,Math.max(0,220-choices.join(',').length-1))
 btn.disabled=!choices.length
 }
 sync()
 }else if(!closed&&!canSee&&(!student||!enabled)){
 if(screenMode){
 const hint=document.createElement('small')
 hint.textContent=cfg.slider?'請在手機上拖曳選擇':enabled?(cfg.multi?'複選':'單選'):'請舉手投票。'
 panel.append(hint)
 }
 showOptions(panel)
 }
 }
 if(host&&currentManual&&!closed&&!reset)currentManual.sync(root.manual?.[key])
 out.replaceChildren();out.className='pollPanel'
 if(canSee&&tally){
 if(!host)a.replaceChildren()
 const details=host&&cfg.mode==='mixed'?tally.nums.map((_,i)=>'（手機 '+tally.mobile[i]+'＋手動 '+tally.hand[i]+'）'):null
 if(cfg.slider)Poll.distribution(out,cfg,tally.nums)
 else Poll.bars(out,cfg.items,tally.nums,details)
 if(closed&&cfg.other>=0){
 if(host&&tally.texts.length){
 toggle(out,v.showTexts?'收起其他回覆':(!publicPoll(v)?'僅講師查看其他回覆':'展示其他回覆')+'（'+tally.texts.length+'）',()=>update(loc('view'),{showTexts:!v.showTexts}).catch(error))
 }
 if(v.showTexts&&tally.texts?.length)Poll.comments(out,tally.texts)
 }
 }else if(!host&&!voting&&(closed||student&&voted)){
 a.replaceChildren()
 out.textContent=student?'等候其他人投票，統計中...':!publicPoll(v)?'結果僅講師可見':'統計中…'
 }
 if(student&&voted&&!voting&&!closed&&(!v.slide.poll||Object.keys(ownPosts).length<5)){
 toggle(out,'修改投票',()=>{editingVote=true;pollUI(true)})
 }
}

function collect(d,page){
 const key='p'+page,s=d.course.slides[page-offsetOf(d.view)],posts={},sources={}
 let submitted=0
 for(const [u,slots] of Object.entries(d.responses?.[key]||{})){
 let any=false
 for(const [slot,m] of Object.entries(slots||{})){
 if(!m?.text?.trim()||!d.users?.[u]||posts[m.token])continue
 const text=d.merges?.[key]?.[m.token]||m.text.trim()
 posts[m.token]={text,...(s.named?{name:d.users[u].name}:{}),...(s.type==='qa'?{likes:Object.values(d.likes?.[key]||{}).filter(a=>a[m.token]).length}:{})}
 sources[m.token]='responses/'+key+'/'+u+'/'+slot;any=true
 }
 if(any)submitted++
 }
 return {posts,sources,submitted}
}
function wallUI(){
 const s=r.slide,page=r.page,key='p'+page,round=r.round
 const open=!s.delayed||r.show||r.published
 const data=host?collect(root,page):summary.wall
 const posts=host?data.posts:open&&data?.page===page&&data.round===round?data.posts:null
 const a=$('activity'),result=$('results')
 $('reveal').textContent=r.show?'重新開放':'停止作答並揭曉'
 if(host){
 a.replaceChildren()
 const msg=document.createElement('p')
 msg.textContent=(!open?'僅講師預覽':r.show?'已停止作答':'全班即時顯示')+'　·　'+Object.keys(posts).length+' 則'
 a.append(msg)
 if(!open){const btn=document.createElement('button');btn.textContent='提前公開並繼續收件';btn.onclick=()=>update(loc('view'),{published:true}).catch(error);a.append(btn)}
 }else if(student){
 const n=Object.keys(ownPosts).length
 if(!a.querySelector('form')){
 a.innerHTML='<form id=wallForm><label>回覆<textarea required placeholder="請勿輸入病人個資"></textarea></label><button class=hot>送出</button><output></output></form>'
 const f=$('wallForm'),input=f.querySelector('textarea'),out=f.querySelector('output')
 input.maxLength=s.maxChars
 f.onsubmit=async e=>{
 e.preventDefault()
 const text=input.value.trim(),slot=Array.from({length:s.limit},(_,i)=>i).find(i=>!ownPosts[i])
 if(!online){out.textContent='尚未連線，請稍後再試';return}
 if(!text){out.textContent='請輸入內容';return}
 if(slot==null||r.show||f.dataset.busy)return
 f.dataset.busy='1';out.textContent='送出中…'
 try{await set(loc('responses/'+key+'/'+uid+'/'+slot),{round,text,token:push(loc('responses')).key});input.value='';out.textContent='已送出'}
 catch(e){console.error(e);out.textContent='送出失敗，請確認講師已更新資料庫規則且尚未收卷。'}
 finally{delete f.dataset.busy}
 }
 }
 const f=$('wallForm')
 f.querySelector('label').firstChild.nodeValue=(s.named?'顯示暱稱':'匿名顯示')+' · 已送出 '+n+' / '+s.limit+' 則 · 每則最多 '+s.maxChars+' 字'
 f.querySelector('textarea').disabled=f.querySelector('button').disabled=r.show||n>=s.limit
 f.querySelector('button').textContent=r.show?'已停止作答':n>=s.limit?'已達上限':'送出'
 }
 const options={empty:!open&&!host?'等待講師揭曉':'尚未收到回覆'}
 if(student&&s.type==='qa'&&!r.show)optionsForLikes(options,key)
 if(host){
 options.del=row=>{
 if(!confirm('刪除「'+row.text+'」的全部 '+row.ids.length+' 則回覆？'))return
 const patch={}
 for(const token of row.ids){patch[data.sources[token]]=null;patch['merges/'+key+'/'+token]=null}
 update(loc(),patch).catch(error)
 }
 options.merge=row=>{
 const text=prompt('輸入要合併到的關鍵字',row.text)?.trim()
 if(!text||text===row.text)return
 if(text.length>s.maxChars)return alert('超過本頁字數限制')
 update(loc('merges/'+key),Object.fromEntries(row.ids.map(k=>[k,text]))).catch(error)
 }
 }
 EMSLook.wall(result,s,posts,options)
}
function optionsForLikes(options,key){
 options.like=({token})=>{if(online)set(loc('likes/'+key+'/'+uid+'/'+token),liked[token]?null:true).catch(error)}
}

// Private board records are visible only to the assigned team. Use a negative
// page to separate instructor-only fragments from ordinary board posts.
function normalPosts(b){
 return Object.values(b||{}).filter(m=>m.page>0).reverse().slice(0,60)
}
function teamMode(v){
 if(v.briefMode==='closed'||(v.until&&v.until<=(Date.now()+offset)/1000))return 'closed'
 return v.briefMode==='all'?'all':'team'
}
function syncBriefs(d){
 const v=d.view,slide=d.course.slides[localPage(v)],patch={}
 const open=slide.type==='team'&&teamMode(v)==='team'&&d.groups!==1
 for(const g of 'ABCDEF'){
 const current=d.boards?.[g]||{},info=open&&slide.briefs?.[g]
 const key='brief_'+v.page+'_'+v.round+'_'
 if(info&&current[key+'0']?.page===-1)continue
 for(const [id,post] of Object.entries(current))if(id.startsWith('brief_')&&post.page===-1)patch['boards/'+g+'/'+id]=null
 if(info){
 const chunks=JSON.stringify({text:info.text||'',picture:info.picture||''}).match(/[\s\S]{1,140}/gu)
 chunks.forEach((text,i)=>patch['boards/'+g+'/'+key+i]={page:-1,by:'講師',text})
 }
 }
 if(Object.keys(patch).length)update(loc(),patch).catch(error)
}
function showTeam(){
 const mode=teamMode(state),area=$('activity'),slide=r.slide
 const key='brief_'+r.page+'_'+r.round+'_'
 const marker=[r.page,r.round,mode,student&&!!board[key+'0']].join('/')
 if(area.dataset.brief===marker&&area.childNodes.length)return
 area.dataset.brief=marker
 area.replaceChildren()
 if(student||screenMode)document.querySelectorAll('dialog.zoomPicture[open]').forEach(d=>d.close())
 const info=document.createElement('p');area.append(info)
 if(host){
 info.textContent=mode==='all'?'已全班公開':mode==='closed'?'情報已關閉':root.groups===1?'不分組模式僅顯示共同內容，可選擇全班公開。':'各組僅能查看自己的情報'
 const controls=document.createElement('nav');area.append(controls)
 for(const [value,label] of [['team','分組顯示'],['closed','關閉情報'],['all','全班公開']]){
 const b=document.createElement('button')
 b.textContent=label;b.disabled=value===mode||(value==='team'&&root.groups===1)
 b.onclick=()=>{
 if(!online||state.page!==r.page)return
 if(value==='all'&&!confirm('將各組文字與圖片公開給全班及投影畫面？'))return
 const patch={briefMode:value,publicBriefs:value==='all'?slide.briefs||null:null}
 if(value!=='closed'&&state.until&&state.until<=(Date.now()+offset)/1000){patch.until=0;patch.left=slide.seconds}
 update(loc('view'),patch).catch(error)
 }
 controls.append(b)
 }
 EMSLook.teamPanels(area,slide.briefs)
 }else if(mode==='all'){
 info.textContent='全班公開'
 EMSLook.teamPanels(area,state.publicBriefs)
 }else if(mode==='closed')info.textContent='情報已關閉'
 else if(screenMode)info.remove()
 else if(auto===1)info.textContent='本教室不分組。'
 else{
 let raw=''
 for(let i=0;board[key+i]?.page===-1;i++)raw+=board[key+i].text
 if(!raw){info.textContent='本組目前沒有情報。';return}
 try{EMSLook.teamPanels(area,{[user.team]:JSON.parse(raw)});info.remove()}
 catch{info.textContent='正在載入本組情報…'}
 }
}
function selfReveal(slide){
 return slide.type==='sort'?slide.sortReveal==='self':['single','multi'].includes(slide.type)&&slide.choiceReveal==='self'
}
// Only the instructor writes these private response slots, after a valid submission.
// They are separate from the class view, public summary and graded answers.
function sendFeedback(d){
 const {page,round,show}=d.view,slide=d.course.slides[page-offsetOf(d.view)]
 if(show||!selfReveal(slide)||!slide.answer?.length)return
 const key='sort'+page,patch={}
 const chunks=JSON.stringify({answer:slide.answer,why:slide.why||''}).match(/[\s\S]{1,140}/gu)
 for(const [studentId,reply] of Object.entries(d.answers?.['p'+page]||{})){
 if(!d.users?.[studentId]||reply.round!==round||!valid(slide,reply))continue
 if(d.responses?.[key]?.[studentId]?.[0]?.round===round)continue
 const token=push(loc('responses')).key
 patch['responses/'+key+'/'+studentId]=chunks.map(text=>({text,round,token}))
 }
 if(Object.keys(patch).length)update(loc(),patch).catch(error)
}
function reviewAnswer(area,slide,submitted){
 const panel=document.createElement('div'),button=document.createElement('button'),message=document.createElement('p')
 button.type='button';button.textContent='查看答案'
 message.setAttribute('role','status');message.textContent='已送出，可自行查看答案與解析。'
 panel.className='sortReviewAction';panel.append(message,button);area.append(panel)
 const {page,round}=r
 button.onclick=()=>{
 if(!online){message.textContent='請連線後再試。';return}
 button.disabled=true;message.textContent='正在取得個人答案…'
 let done=false
 const stop=onValue(loc('responses/sort'+page+'/'+uid),snap=>{
 const parts=snap.val()
 if(done||!panel.isConnected||!Array.isArray(parts)||parts[0]?.round!==round)return
 const {answer,why}=JSON.parse(parts.map(part=>part.text).join(''))
 if(!valid(slide,{values:answer}))return
 done=true;stop();clearTimeout(timeout)
 if(slide.type!=='sort'){
 const result=document.createElement('section')
 result.className='sortReview'
 const heading=document.createElement('h2')
 heading.textContent=submitted.length===answer.length&&answer.every(i=>submitted.includes(i))?'答對了':'回答有誤'
 result.append(heading)
 slide.items.forEach((text,i)=>{
 const row=document.createElement('div')
 row.textContent=String.fromCharCode(65+i)+'　'+text
 EMSLook.markChoice(row,answer,submitted,i)
 result.append(row)
 })
 if(why){const p=document.createElement('p');p.textContent='解析　'+why;result.append(p)}
 EMSLook.linkText(result);area.replaceChildren(result);result.scrollIntoView({block:'start'});return
 }
 const correct=answer.every((value,i)=>value===submitted[i])
 const review=document.createElement('section')
 review.className='sortReview'
 review.innerHTML='<h2>'+(correct?'順序正確':'順序有誤')+'</h2>'
 function list(title,values){
 const heading=document.createElement('h3'),ol=document.createElement('ol')
 heading.textContent=title
 for(const i of values){const li=document.createElement('li');li.textContent=slide.items[i];ol.append(li)}
 review.append(heading,ol)
 }
 if(!correct)list('你的排序',submitted)
 list('正確順序',answer)
 if(why){const p=document.createElement('p');p.textContent='解析　'+why;review.append(p)}
 EMSLook.linkText(review);area.replaceChildren(review)
 review.tabIndex=-1;review.focus();review.scrollIntoView({block:'start'})
 },()=>{message.textContent='目前無法取得答案。';button.disabled=false;done=true;clearTimeout(timeout)})
 const timeout=setTimeout(()=>{
 stop()
 if(!done){message.textContent='尚未收到答案，請確認講師操作頁已連線後再試。';button.disabled=false}
 },8000)
 }
}
function sortEditor(area,items,order){
 const help=document.createElement('p'),list=document.createElement('ol'),status=document.createElement('div')
 help.textContent='拖曳左側把手，或按右側 ↑ ↓ 調整順序。'
 list.className='sortList'
 status.className='sortStatus';status.setAttribute('role','status')
 area.replaceChildren(help,list,status)
 let drag,frame
 function move(from,to){
 if(from===to||to<0||to>=order.length)return
 const row=list.children[from]
 order.splice(to,0,order.splice(from,1)[0])
 list.insertBefore(row,list.children[to+(to>from?1:0)]||null)
 number()
 status.textContent='第 '+(from+1)+' 項已移至第 '+(to+1)+' 位'
 const submit=area.querySelector('#submit')
 area.querySelector('.sortReviewAction')?.remove()
 if(submit)submit.textContent=r.mine?'更新答案':'送出答案'
 }
 function number(){
 Array.from(list.children).forEach((row,j)=>{
 row.querySelector('.sortNum').textContent=j+1
 const buttons=row.querySelectorAll('button')
 buttons[0].disabled=j===0;buttons[1].disabled=j===order.length-1
 })
 }
 function stop(commit){
 if(!drag)return
 cancelAnimationFrame(frame)
 const {row,from,to,handle,id}=drag
 drag=null
 if(handle.hasPointerCapture(id))handle.releasePointerCapture(id)
 row.classList.remove('moving')
 for(const el of list.children)el.style.transform=''
 if(commit&&list.isConnected)move(from,to)
 }
 function position(){
 if(!list.isConnected)return stop(false)
 const d=drag,delta=d.y-d.start+scrollY-d.scroll
 const edge=Math.min(72,innerHeight*.12)
 const speed=d.y<edge?-12:d.y>innerHeight-edge?12:0
 d.to=d.from
 d.boxes.forEach((box,i)=>{
 if(i<d.from&&d.boxes[d.from].top+delta<box.top+box.height/2)d.to=Math.min(d.to,i)
 if(i>d.from&&d.boxes[d.from].bottom+delta>box.top+box.height/2)d.to=i
 })
 Array.from(list.children).forEach((el,i)=>{
 const offset=i===d.from?delta:i>=d.to&&i<d.from?d.space:i<=d.to&&i>d.from?-d.space:0
 el.style.transform='translateY('+offset+'px)'
 })
 cancelAnimationFrame(frame)
 if(speed)frame=requestAnimationFrame(()=>{if(drag!==d)return;const old=scrollY;window.scrollBy(0,speed);if(scrollY!==old)position()})
 }
 order.forEach(i=>{
 const row=document.createElement('li')
 row.innerHTML='<span class=sortGrip aria-hidden=true><svg width="16" height="24" viewBox="0 0 16 24" fill="currentColor">'+[5,12,19].map(y=>'<circle cx="5" cy="'+y+'" r="2"/><circle cx="11" cy="'+y+'" r="2"/>').join('')+'</svg><span class=sortNum></span></span><span class=sortText></span><button type=button>↑</button><button type=button>↓</button>'
 row.querySelector('.sortText').textContent=items[i]
 const handle=row.firstElementChild
 handle.onpointerdown=e=>{
 if(drag||!e.isPrimary||e.button!==0)return
 e.preventDefault()
 const from=order.indexOf(i),boxes=Array.from(list.children,el=>el.getBoundingClientRect())
 handle.setPointerCapture(e.pointerId)
 drag={row,handle,id:e.pointerId,from,to:from,boxes,start:e.clientY,y:e.clientY,scroll:scrollY,space:boxes[from].height+parseFloat(getComputedStyle(list).rowGap)}
 row.classList.add('moving')
 }
 handle.onpointermove=e=>{if(drag?.id===e.pointerId){drag.y=e.clientY;position()}}
 handle.onpointerup=e=>{if(drag?.id===e.pointerId)stop(true)}
 handle.onpointercancel=handle.onlostpointercapture=e=>{if(drag?.id===e.pointerId)stop(false)}
 const buttons=row.querySelectorAll('button')
 buttons.forEach((btn,k)=>{
 btn.setAttribute('aria-label',(k?'下移':'上移')+'「'+items[i]+'」')
 btn.onclick=()=>{
 if(drag)return
 const from=order.indexOf(i)
 move(from,from+(k?1:-1))
 const focus=btn.disabled?buttons[1-k]:btn
 focus.focus({preventScroll:true});row.scrollIntoView({block:'nearest'})
 }
 })
 list.append(row)
 })
 number()
}
// Page keys are also used by the room rules for submissions. Each deck gets
// its own range (200 slides maximum); existing rooms start at offset zero.
const offsetOf=v=>v?.deckOffset||0
const localPage=v=>v.page-offsetOf(v)
function deckView(course,page,step,round,base){
 return {...view(course,page-base,step,round),deckOffset:base,page}
}
let switching=false
if(host){
 const dialog=$('deckDialog'),select=$('deckSelect'),mode=$('deckStart'),status=$('deckMessage'),apply=$('deckApply')
 let options=[],opened,lib,request=0
 function describe(){
 const option=options[select.value]
 mode.disabled=!option?.saved
 mode.value=option?.saved?'resume':'first'
 status.textContent=option?.saved?'上次停在第 '+(localPage(option.saved.view)+1)+' 頁。從第一頁開始也會保留作答紀錄。':'將從第一頁開始，使用獨立的作答紀錄。'
 }
 select.onchange=describe
 $('switchDeck').onclick=async()=>{
 if(!root||switching)return
 if(isPoll(state.slide)&&currentManual?.dirty){alert('請先更新手動票數。');return}
 const current=++request
 opened=offsetOf(state)
 options=[];select.replaceChildren();apply.disabled=mode.disabled=true
 status.textContent='載入我的教材…';dialog.showModal()
 function add(label,course,saved,key){
 select.add(new Option(label+'（'+course.slides.length+' 頁）',String(options.length)))
 options.push({course,saved,key})
 }
 const known=new Set()
 const signature=c=>JSON.stringify([c.name,c.slides.map(s=>[s.title,s.type])])
 known.add(signature(spec))
 for(const [key,saved] of Object.entries(root.savedDecks||{})){
 add('接續 · '+saved.course.name+' ／ 第 '+(localPage(saved.view)+1)+' 頁 · 紀錄 '+(offsetOf(saved.view)/1000+1),saved.course,saved,key)
 known.add(signature(saved.course))
 }
 try{
 lib=await import('./library.js')
 await lib.init()
 const books=[...lib.listLocal(),...await lib.listCloud()]
 if(!books.some(b=>b.id===lib.defaultId))books.push({id:lib.defaultId,payload:await (await fetch('course.json')).text()})
 if(current!==request||!dialog.open)return
 const draft=lib.draft()
 if(draft?.slides)books.push({payload:JSON.stringify(draft),draft:true})
 for(const b of books){
 const course=JSON.parse(b.payload)
 if(!course.slides?.length)continue
 add((known.has(signature(course))?'另開新紀錄 · ':b.draft?'本機草稿 · ':'我的教材 · ')+course.name,course)
 }
 }catch(e){console.error(e);if(!options.length){status.textContent='無法讀取教材，請檢查連線。';return}}
 if(options.length){apply.disabled=false;describe()}else status.textContent='沒有可切換的教材。'
 }
 apply.onclick=async()=>{
 if(switching)return
 if(!online||state.closing||opened!==offsetOf(state)){status.textContent='請確認教室已連線，並重新開啟切換教材。';return}
 const option=options[select.value]
 switching=true;apply.disabled=true
 try{
 const saved=option.saved
 const course=saved?saved.course:{...option.course,slides:option.course.slides.map(({typeCache,...s})=>s)}
 if(!saved){
 const {validate}=await import('./validate.js')
 validate(course)
 if(!course.appearance)course.appearance=EMSLook.preferences()
 if(JSON.stringify(course).length>700000)throw Error('教材過大，請先拆分教材。')
 }
 if(!online||state.closing||opened!==offsetOf(state))throw Error('教室狀態已變更，請重新選擇。')
 const old={...state,until:0}
 if(state.until)old.left=Math.max(0,Math.ceil(state.until-(Date.now()+offset)/1000))
 const base=saved?offsetOf(saved.view):(root.nextDeckOffset||1000)
 const next=saved&&mode.value==='resume'?{...saved.view,until:0}:deckView(course,base,0,state.round+1,base)
 if(isPoll(next.slide)){
 Object.assign(next,root.pollSettings?.['p'+next.page])
 if(next.slide.poll)next.slide.limit=pollConfig(next).mode==='manual'?0:5
 }
 const patch={course,view:next,summary:null,['savedDecks/d'+opened]:{course:spec,view:old}}
 if(saved)patch['savedDecks/'+option.key]=null
 else patch.nextDeckOffset=base+1000
 status.textContent='正在切換…'
 await update(loc(),patch)
 dialog.close()
 lib?.remember(id,course,uid).catch(console.error)
 }catch(e){status.textContent='切換失敗，'+e.message}
 finally{switching=false;apply.disabled=false}
 }
}
// Only the room owner can read the private course and navigate from the projector.
let projectionDeck=null
async function loadProjection(v){
 const base=offsetOf(v)
 if(projectionDeck===base)return
 projectionDeck=base
 root=null;spec=null
 $('projectionBar').hidden=true
 if(auth.currentUser?.isAnonymous)return
 try{
 if((await get(loc('owner'))).val()!==uid)return
 const course=(await get(loc('course'))).val()
 if(!state||projectionDeck!==base||course?.slides?.length!==v.total)return
 spec=course
 root={}
 const menu=$('projectionMenu')
 menu.replaceChildren(...course.slides.map((s,i)=>new Option((i+1)+' · '+s.title,i)))
 $('projectionBar').hidden=false
 syncProjection()
 }catch{ /* Other viewers keep a read-only projection. */ }
}
function syncProjection(){
 if(!root||!state)return
 const index=localPage(state)
 $('projectionMenu').value=String(index)
 $('projectionPrev').disabled=index===0
 $('projectionNext').disabled=index===state.total-1
}
if(screenMode){
 EMSLook.fold($('projectionBar'))
 $('projectionPrev').onclick=()=>cmd('jump',localPage(state)-1)
 $('projectionNext').onclick=()=>cmd('jump',localPage(state)+1)
 $('projectionMenu').onchange=e=>{cmd('jump',Number(e.target.value));syncProjection()}
}
let cardPicks=[]
function bindCards(area){
 const grid=area.querySelector('.flipGrid')
 syncCards()
 Array.from(grid.children).forEach((button,i)=>button.addEventListener('click',()=>saveCard(i)))
}
function syncCards(){
 const grid=$('layout').querySelector('.flipGrid')
 if(!grid)return
 cardPicks.length=0
 const key=state.page+'_'+state.round
 Array.from(grid.children).forEach((button,i)=>{
 const back=state.flips?.[key]?.['c'+i]===true
 if(back)cardPicks.push(i)
 button.classList.toggle('selected',back)
 button.setAttribute('aria-pressed',String(back))
 })
}
function saveCard(i){
 if(!online||switching||!state||state.slide.type!=='cards'){syncCards();return}
 if(!host&&!root)return
 const key=state.page+'_'+state.round
 set(loc('view/flips/'+key+'/c'+i),cardPicks.includes(i)?true:null).catch(e=>{syncCards();error(e)})
}
function draw(){
 const ungrouped=host?root.groups===1:auto===1
 let s=r.slide,t=s.type,items=s.items||[],vote=['single','multi','sort','chart','branch'].includes(t),active=student&&r.user
 $('login').hidden=!student||!!active;$('room').hidden=!$('login').hidden
 $('brand').textContent=r.courseName+(active?'　／　'+(ungrouped?r.user[1]:r.user.join(' 組 · ')):host?'　／　講師':'')
 $('status').textContent=host?'已報到 '+r.members+' 人'+(isPoll(s)?'　合計 '+r.submitted+' 票':vote||isWall(s)?'　已答 '+r.submitted+' 人':''):''
 if(student&&!active){
 const guide=$('joinGuide')
 const text=(s.type==='join'?s.sub:r.joinGuide)||''
 guide.hidden=!text.trim()
 if(guide.textContent!==text){
 guide.textContent=text
 EMSLook.linkText(guide)
 }
 return
 }
 $('timer').hidden=r.timer===false||!!s.untimed
 if(host){
 for(const cmd of ['play','reset'])document.querySelector('[data-c='+cmd+']').hidden=!!s.untimed
 $('dest').closest('details').hidden=ungrouped
 }
 $('visibility').textContent=r.timer===false?'顯示全課計時器':'隱藏全課計時器'
 let left=Math.ceil(Math.max(0,r.until?r.until-r.now:r.left));$('timer').textContent=[Math.floor(left/60),left%60].map(v=>String(v).padStart(2,'0')).join(':')
 $('controls').hidden=$('commands').hidden=!host;$('teamPanel').hidden=screenMode||ungrouped;$('compose').hidden=host;$('layout').className=host&&!ungrouped?'grid':''
 $('progress').max=r.total;$('progress').value=localPage(r)+1
 if(!screenMode&&!ungrouped){
 $('teamTitle').textContent=host?'各組情報　／　僅講師可看全部':r.user[0]+' 組情報　／　同組及講師可見'
 let msgs=list=>list.filter(m=>m.page>offsetOf(r)&&m.page<=offsetOf(r)+r.total).map(m=>'<div class=msg><strong>'+esc(m.by)+' · P'+(m.page-offsetOf(r))+'</strong><br>'+esc(m.text)+'</div>').join('')
 let html=host?Object.entries(r.boards).map(([g,b])=>'<p>'+g+' 組　'+r.groups[g]+' 人</p>'+msgs(b)).join(''):msgs(r.board)||'<p>尚無情報</p>'
 if($('board').dataset.old!==html){$('board').innerHTML=html;$('board').dataset.old=html}
 }
 const poll=isPoll(s)
 if(t!=='team'&&$('activity')?.dataset.brief){delete $('activity').dataset.brief;document.querySelectorAll('dialog.zoomPicture[open]').forEach(d=>d.close())}
 if(host&&$('commands').classList.contains('pollDock')!==poll){
 $('commands').classList.toggle('pollDock',poll)
 if(poll)$('layout').after($('commands'));else $('layout').before($('commands'))
 }
 $('layout').classList.toggle('pollLayout',poll)
 if(!poll){publish.hidden=true;$('layout').classList.remove('pollResults')}
 if(poll){$('teamPanel').hidden=true;$('layout').classList.remove('grid')}
 document.querySelector('[data-c=clear]').textContent=poll?'清空票數':'重答'
 let tag=[poll?JSON.stringify([r.pollMode,r.pollDisplay,student?null:r.pollColumns,r.published,ownPosts,student&&!!active]):'',r.id,r.page,r.round,r.step,r.show,t==='join'?s.sub:null,selfReveal(s)?myRound:null,isWall(s)?'wall':JSON.stringify(r.mine)].join('/')
 if(tag===last){if(t==='cards'&&!student)syncCards();else if(t==='team')showTeam();else if(poll)pollUI(false);else if(isWall(s))wallUI();return}
 EMSLook.apply(r.appearance,localPage(r)+1,r.total)
 last=tag;window.speechSynthesis?.cancel()
 if(host){
 $('titles').innerHTML=r.titles.map((v,i)=>'<option value='+i+'>'+(i+1)+' · '+esc(v)+'</option>').join('');$('titles').value=localPage(r)
 $('note').hidden=false;$('note').textContent='講師筆記　'+s.note
 $('reveal').textContent=r.show?'重新開放':'收卷揭曉'
 }
 $('chapter').textContent=r.chapterLabel??s.chapter??''
 if(screenMode){
 const target=$('layout').firstElementChild
 document.querySelector('main').scrollTop=0
 const fixed=EMSLook.slideFace(target,s,r.step,cardPicks)
 if(t==='cards')bindCards(target)
 if(!fixed)target.innerHTML=EMSLook.titleHTML(s)+'<div id=activity></div><div id=results></div>'
 target.insertAdjacentHTML('beforeend','<div id=ranks></div>')
 EMSLook.slidePicture(target,s)
 if(fixed)return
 if(vote&&!poll&&!r.show){
 const section=document.createElement('section')
 section.innerHTML=t==='sort'?EMSLook.rows(items.map((v,i)=>(i+1)+'　'+v)):items.map((v,i)=>'<div class=opt><b>'+String.fromCharCode(65+i)+'</b>'+esc(v)+'</div>').join('')
 EMSLook.choiceLayout(section,s)
 $('activity').append(section)
 return
 }
 }else{
 document.querySelector('#layout .slidePicture')?.remove()
 const pic=EMSLook.picture(s)
 if(pic)$('chapter').before(pic)
 $('question').style.textAlign=$('sub').style.textAlign=t==='plain'?EMSLook.alignment(s):''
 $('question').textContent=s.title;$('sub').textContent=t==='chart'?'請在手機上選出一項並送出。':s.sub||''
 }
 let a=$('activity');a.innerHTML='';$('results').innerHTML='';$('results').className=''
 $('reveal').hidden=t==='plain'||t==='team'
 document.querySelector('[data-c=clear]').hidden=t==='plain'||t==='team'
 if(t==='team')return showTeam()
 if(t==='plain'){a.append(EMSLook.plain(s));return}
 if(poll)return pollUI(true)
 if(isWall(s))return wallUI()
 draft=r.mine?[...r.mine]:t==='sort'?items.map((_,i)=>i):[]
 function choices(){
 if(t==='sort'&&active){
 sortEditor(a,items,draft)
 if(!r.mine)a.firstChild.append(selfReveal(s)?'送出後可自行查看答案。':'答案由講師統一公布。')
 }
 else{
 a.innerHTML='<div class=stack>'+items.map((item,i)=>'<button data-i='+i+' class="'+(draft.includes(i)?'on':'')+'" '+(!active||r.show?'disabled':'')+'>'+(t==='sort'?i+1:String.fromCharCode(65+i))+'　'+esc(item)+'</button>').join('')+'</div>'
 if(active&&['single','multi'].includes(t)){
 const hint=document.createElement('small')
 hint.textContent=(t==='multi'?'複選':'單選')+' · '+(selfReveal(s)?'送出後可自行查看答案':'講師統一公布')
 a.prepend(hint)
 a.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.classList.contains('on'))))
 }
 if(active&&!r.show)a.querySelectorAll('button').forEach(b=>b.onclick=()=>{let i=+b.dataset.i;if(t==='multi')draft=draft.includes(i)?draft.filter(k=>k!==i):[...draft,i];else draft=[i];choices()})
 }
 if(active&&!r.show){
 a.insertAdjacentHTML('beforeend','<button class=hot id=submit>'+(r.mine?'已送出 · 更新答案':'送出答案')+'</button>')
 const submit=$('submit')
 if(['sort','single','multi'].includes(t)&&JSON.stringify(draft)===JSON.stringify(r.mine)){
 if(selfReveal(s)&&valid(s,{values:r.mine})&&myRound===r.round)reviewAnswer(a,s,[...r.mine])
 else if(r.mine&&!selfReveal(s)){
 const waiting=document.createElement('p')
 waiting.textContent='已送出，等候講師統一公布。';waiting.className='sortReviewAction';a.append(waiting)
 }
 }
 if(t==='sort'){
 // A tap immediately after dragging may not generate a compatibility click.
 let touch
 submit.addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0]:null},{passive:true})
 submit.addEventListener('touchcancel',()=>{touch=null})
 submit.addEventListener('touchend',e=>{
 const end=e.changedTouches[0],start=touch
 touch=null
 if(!start||!e.cancelable||start.identifier!==end.identifier||Math.hypot(end.clientX-start.clientX,end.clientY-start.clientY)>10)return
 if(document.elementFromPoint(end.clientX,end.clientY)!==submit)return
 e.preventDefault()
 submit.click()
 },{passive:false})
 }
 submit.onclick=async()=>{
 if(!draft.length||a.querySelector('.moving'))return
 submit.disabled=true;submit.textContent='送出中…'
 const ok=await api({a:'answer',page:r.page,round:r.round,v:[...draft]})
 if(ok&&selfReveal(s)&&submit.isConnected&&!a.querySelector('.sortReviewAction')&&JSON.stringify(draft)===JSON.stringify(r.mine)&&myRound===r.round)reviewAnswer(a,s,[...r.mine])
 submit.disabled=false;submit.textContent=ok?'已送出 · 更新答案':'重試送出'
 }
 }
 }
 if(vote){
 if(!r.show)choices()
 else{
 let results=t==='sort'?'<p>答對 '+r.correct+' / '+r.submitted+' 人</p>':items.map((v,i)=>'<div>'+esc(v)+'　<strong>'+r.counts[i]+' 票</strong><div class=bar><div style="width:'+100*r.counts[i]/(r.submitted||1)+'%"></div></div></div>').join('')
 if(s.answer)results+='<section>參考答案　'+s.answer.map(i=>t==='sort'?esc(items[i]):String.fromCharCode(65+i)).join(t==='sort'?' → ':'、')+'<br>'+esc(s.why)+'</section>'
 if(t==='branch')results+=s.paths.map((path,i)=>'<p>'+String.fromCharCode(65+i)+'　'+path.map(esc).join(' · ')+'</p>').join('')
 $('results').innerHTML=results
 if(screenMode)EMSLook.choiceLayout($('results'),s)
 if(s.answer&&['single','multi'].includes(t)){
 $('results').querySelectorAll(':scope > div').forEach((el,i)=>EMSLook.markChoice(el,s.answer,student?r.mine:null,i))
 if(student&&r.mine){
 const status=document.createElement('strong')
 status.textContent=correct(s,{values:r.mine})?'答對了':'回答有誤'
 $('results').prepend(status)
 }
 }
 }
 }else if(t==='join')a.innerHTML=active?'已報到，請等候講師。':qr(r.base)+'<br>教室代碼 '+id
 else if(t==='media'){
 a.innerHTML='<button id=say>▶ 朗讀交班</button><details><summary>逐字稿</summary>'+esc(s.script)+'</details><label>本機影音<input type=file accept="audio/*,video/*"></label><div id=player></div>'
 $('say').onclick=()=>{let u=new SpeechSynthesisUtterance(s.script);u.lang='zh-TW';speechSynthesis.speak(u)}
 a.querySelector('input').onchange=e=>{let f=e.target.files[0];if(f){let v=document.createElement(f.type.startsWith('video')?'video':'audio');v.controls=true;v.src=URL.createObjectURL(f);$('player').replaceChildren(v)}}
 }else if(t==='cards'){
 a.append(EMSLook.flashcards(s,host?cardPicks:[]))
 if(host)bindCards(a)
 }
 else if(t==='cover')a.innerHTML='<section><strong>'+esc(s.label)+'</strong><p>'+esc(s.meta)+'</p></section>'
 else a.innerHTML=items.slice(0,t==='steps'?r.step:items.length).map(v=>'<section>'+esc(v)+'</section>').join('')
}
function error(e){$('net').textContent='操作失敗，請確認權限、教室代碼或連線。';console.error(e)}
function valid(s,v){
 const a=v?.values
 return Array.isArray(a)&&a.length&&new Set(a).size===a.length&&a.every(i=>Number.isInteger(i)&&s.items?.[i]!=null)&&(s.type==='sort'?a.length===s.items.length:s.type==='multi'||a.length===1)
}
function correct(s,v){return !!s.answer&&valid(s,v)&&JSON.stringify(s.type==='multi'?[...v.values].sort((a,b)=>a-b):v.values)===JSON.stringify(s.answer)}
function calculate(d){
 const groups=Object.fromEntries([...'ABCDEF'].map(k=>[k,0])),points={...groups},users=d.users||{},slides=d.course.slides
 Object.values(users).forEach(u=>groups[u.team]++)
 slides.forEach((s,i)=>{for(let [k,v] of Object.entries(d.answers?.['p'+(offsetOf(d.view)+i)]||{}))if(users[k]&&correct(s,v))points[users[k].team]++})
 let votes=Object.values(d.answers?.['p'+d.view.page]||{}).filter(v=>valid(d.view.slide,v)),s=slides[localPage(d.view)]
 const scores=d.groups===1?[]:Object.keys(groups).filter(g=>groups[g]).map(g=>[g,+(points[g]/groups[g]).toFixed(2)]).sort((a,b)=>b[1]-a[1])
 return {groups,members:Object.keys(users).length,submitted:isWall(s)?collect(d,d.view.page).submitted:votes.length,counts:(s.items||[]).map((_,i)=>votes.filter(v=>v.values.includes(i)).length),correct:votes.filter(v=>correct(s,v)).length,scores}
}
// Only share fields meant for student reading, never the editor's slide objects.
function readingPages(course){
 function pick(obj,keys){
 return Object.fromEntries(keys.filter(k=>['string','number','boolean'].includes(typeof obj[k])).map(k=>[k,obj[k]]))
 }
 return course.slides.map(s=>{
 const page=pick(s,['type','title','chapter','sub','picture','caption'])
 if(s.type==='plain'){
 Object.assign(page,pick(s,['columns','textAlign']))
 page.blocks=s.blocks.map(b=>({heading:'',text:'',...pick(b,['heading','text','picture','pictureScale','textAlign'])}))
 }
 if(s.type==='cover'){
 Object.assign(page,pick(s,['label','meta']))
 if(s.hideCoverImage)delete page.picture
 }
 if(s.type==='media')Object.assign(page,pick(s,['script']))
 if(s.sliderMode==='number')page.items=[s.items[0]+'–'+s.items.at(-1)+(s.sliderUnit||'')];else if(Array.isArray(s.items))page.items=(s.type==='chart'?Poll.config(s).items:s.items).map(String)
 if(s.type==='cards'&&s.frontPictures)page.frontPictures=pick(s.frontPictures,s.items.map((_,i)=>'c'+i))
 return page
 })
}
let reading=null,menuPages=null,lastReading=null
if(host){
 const toggle=$('allowReading')
 toggle.onclick=async()=>{
 if(!online||!root){$('net').textContent='請連線後再切換學生翻頁。';return}
 toggle.disabled=true
 try{await set(loc('summary/readingPages'),root.summary?.readingPages?null:readingPages(spec))}
 catch(e){error(e)}finally{toggle.disabled=false}
 }
}
if(student){
 function go(index){
 if(!Array.isArray(summary.readingPages)||!state||!user)return
 if(index<0||index>=state.total)return
 reading=index===localPage(state)?null:index
 syncReading()
 $('readerNav').scrollIntoView({block:'start'})
 }
 $('readerPrev').onclick=()=>go((reading??localPage(state))-1)
 $('readerNext').onclick=()=>go((reading??localPage(state))+1)
 $('readerMenu').onchange=e=>go(Number(e.target.value))
 $('readerFollow').onclick=()=>go(localPage(state))
}
function renderReading(page){
 const box=$('readerContent')
 box.replaceChildren()
 const text=(tag,value)=>{
 if(!value)return
 const el=document.createElement(tag);el.textContent=value;box.append(el)
 }
 text('small',page.chapter)
 text('small',page.label)
 text('h1',page.title)
 text('p',page.sub)
 text('p',page.meta)
 const img=EMSLook.picture(page)
 if(img)box.append(img)
 if(page.type==='plain'){
 for(const el of box.querySelectorAll('h1,p'))el.style.textAlign=EMSLook.alignment(page)
 box.append(EMSLook.plain(page))
 }
 if(page.type==='media')text('p',page.script)
 if(page.items){
 const list=document.createElement('ol')
 page.items.forEach((item,i)=>{
 const li=document.createElement('li')
 const front=EMSLook.cardImage(page,i)
 if(front)li.append(front)
 li.append(item);list.append(li)
 })
 box.append(list)
 }
 if(['single','multi','sort','branch','chart','qa','cloud','ideas','cards','join'].includes(page.type)){
 text('p','瀏覽模式僅供閱讀。請跟隨講師，在課堂進行到這一頁時參與互動。')
 }
}
function syncReading(){
 const pages=host?root?.summary?.readingPages:summary.readingPages
 const enabled=Array.isArray(pages)&&pages.length===state?.total
 if(host){
 $('allowReading').setAttribute('aria-pressed',String(enabled))
 $('allowReading').textContent='學生自行翻頁　'+(enabled?'開':'關')
 return
 }
 if(!student)return
 const nav=$('readerNav'),menu=$('readerMenu'),box=$('readerContent')
 const allowed=enabled&&!!user
 nav.hidden=!allowed
 if(!allowed){
 reading=null
 if(menuPages){menu.replaceChildren();menuPages=null}
 }else if(!menuPages){
 menu.replaceChildren(...pages.map((p,i)=>new Option((i+1)+' · '+(p.chapter?p.chapter+' ／ ':'')+p.title,i)))
 menuPages=pages
 }
 const browsing=reading!==null,changed=lastReading!==reading
 if(changed){
 document.querySelectorAll('dialog.zoomPicture[open]').forEach(d=>d.close())
 window.speechSynthesis?.cancel()
 if(browsing){renderReading(pages[reading]);EMSLook.linkText($('readerContent'))}
 else box.replaceChildren()
 if(!allowed&&lastReading!==null)window.scrollTo(0,0)
 lastReading=reading
 }
 box.hidden=!browsing
 $('layout').hidden=browsing
 if(!state)return
 $('timer').hidden=browsing||state.timer===false||!!state.slide.untimed
 const current=reading??localPage(state)
 $('progress').value=current+1
 if(!allowed){
 if(changed)EMSLook.apply(state.appearance,current+1,state.total)
 return
 }
 menu.value=String(current)
 $('readerPrev').disabled=current===0
 $('readerNext').disabled=current===pages.length-1
 $('readerFollow').hidden=!browsing
 $('readerState').textContent=(browsing?'自行瀏覽':'跟隨講師')+'　'+(current+1)+' / '+pages.length
 $('readerFollow').textContent='跟隨講師 · 第 '+(localPage(state)+1)+' 頁'
 EMSLook.apply(state.appearance,current+1,state.total)
}
function paint(){
 if(!state)return
 const v=state,z=host?calculate(root):summary
 r={...v,slide:host?spec.slides[localPage(v)]:v.slide,base,now:(Date.now()+offset)/1000,user:user&&[user.team,user.name],mine,board:normalPosts(board),members:z.members||0,submitted:z.submitted||0,correct:v.correct||0,counts:v.counts||[]}
 if(host)Object.assign(r,{titles:spec.slides.map(s=>s.title),groups:z.groups,boards:Object.fromEntries([...'ABCDEF'].map(g=>[g,normalPosts(root.boards?.[g])]))})
 if(host&&isPoll(v.slide))r.submitted=pollData(root).total
 const before=last
 draw()
 if(last!==before){
 if(isWall(r.slide)||isPoll(r.slide)){
 EMSLook.linkText($('question'));EMSLook.linkText($('sub'))
 }else EMSLook.linkText($('layout').firstElementChild)
 }
 syncReading()
 $('ranks').textContent=v.show&&v.scores?.length?'累計平均答對題數　'+v.scores.map(([g,n])=>g+' 組 '+n).join('　·　'):''
}
async function control(cmd,to){
 if(!root||!state||state.closing||!online||switching||$('deckDialog').open)return
 if(screenMode&&!['prev','next','jump','play','reset'].includes(cmd))return
 const v=state,s=spec.slides[localPage(v)],now=(Date.now()+offset)/1000
 let j=v.page,next={...v}
 if(cmd==='next'){if(s.type==='steps'&&v.step<s.items.length)next.step++;else j++}
 if(cmd==='prev'){if(v.step)next.step--;else j--}
 if(cmd==='jump')j=to+offsetOf(v)
 if(!spec.slides[j-offsetOf(v)])return
 if(j!==v.page){
 next={...deckView(spec,j,0,v.round+1,offsetOf(v)),timer:v.timer!==false}
 if(screenMode&&isPoll(next.slide)){
 const settings=(await get(loc('pollSettings/p'+j))).val()
 if(state.page!==v.page||state.round!==v.round)return
 root.pollSettings={['p'+j]:settings}
 }
 if(isPoll(next.slide)&&root.pollSettings?.['p'+j]){
 Object.assign(next,root.pollSettings['p'+j])
 if(next.slide.poll)next.slide.limit=pollConfig(next).mode==='manual'?0:5
 }
 }
 if(cmd==='visibility')next.timer=v.timer===false
 if(s.untimed&&['play','reset'].includes(cmd))return
 if(cmd==='play'){if(s.type==='team'&&v.briefMode==='closed'&&!v.left)next.briefMode='team';if(v.until>now){next.left=v.until-now;next.until=0}else next.until=now+(v.until?s.seconds:v.left)}
 if(cmd==='reset'){next.left=s.seconds;next.until=0}
 if(cmd==='clear'){
 if(!confirm(isPoll(s)?'清空本頁所有手機票、手動票和其他回覆？':'清除本頁所有答案？'))return
 const resetView={...deckView(spec,j,0,v.round+1,offsetOf(v)),timer:v.timer!==false,...root.pollSettings?.['p'+j]}
 if(resetView.slide.poll)resetView.slide.limit=pollConfig(resetView).mode==='manual'?0:5
 await update(loc(),{view:resetView,['manual/p'+j]:null,['answers/p'+j]:null,['responses/p'+j]:null,['responses/sort'+j]:null,['likes/p'+j]:null,['merges/p'+j]:null});return
 }
 if(['plain','team'].includes(s.type)&&cmd==='reveal')return
 if(cmd==='reveal'&&isPoll(s)){
 next.show=!v.show;next.showTexts=false;next.published=false
 if(!v.show&&currentManual?.dirty){
 const entered=currentManual.read()
 if(!entered)return
 await update(loc(),{view:next,['manual/p'+j]:entered});return
 }
 }
 else if(cmd==='reveal'&&isWall(s)){next.show=!v.show;next.published=true}else if(cmd==='reveal'){
 if(v.show)next={...deckView(spec,j,v.step,v.round+1,offsetOf(v)),left:v.left,until:v.until,timer:v.timer!==false}
 else{
 await update(loc('view'),{show:true,closing:true})
 const closed=(await get(loc())).val(),{counts,correct,scores}=calculate(closed),{note,...slide}=s
 next={...v,show:true,slide,counts,correct,scores}
 }
 }
 await set(loc('view'),next)
}
function cmd(c,to){control(c,to).catch(error)}
if(host){
 const menu=document.createElement('button'),notes=document.createElement('button')
 menu.textContent='目錄';notes.textContent='講師筆記'
 menu.onclick=()=>{$('titles').scrollIntoView({block:'center'});$('titles').focus();try{$('titles').showPicker()}catch{}}
 notes.onclick=()=>{$('note').scrollIntoView({block:'center'})}
 menu.className=notes.className='pollTool'
 $('commands').prepend(menu,notes)
 EMSLook.fold($('commands'))
}
document.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>cmd(b.dataset.c))
$('titles').onchange=e=>cmd('jump',+e.target.value)
if(host||screenMode)window.onkeydown=e=>{if($('deckDialog').open||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.key===' '&&e.target.closest('button'))return;let c=({ArrowRight:'next',PageDown:'next',' ':'next',ArrowLeft:'prev',PageUp:'prev',t:'play',r:'reset'})[e.key];if(c){e.preventDefault();if(!e.repeat){if(host||root)cmd(c);else if(window.opener)window.opener.postMessage({id,c},location.origin)}}}
async function api(d){
 if(!online)return false
 try{await set(loc('answers/p'+d.page+'/'+uid),{values:d.v,round:d.round});return true}catch(e){error(e);return false}
}
$('join').onclick=async()=>{
 let name=$('name').value.trim(),team=auto===1?'A':auto?'ABCDEF'[crypto.getRandomValues(new Uint32Array(1))[0]%auto]:$('team').value
 if(!name||!online)return
 try{await set(loc('users/'+uid),{name,team})}catch(e){error(e)}
}
$('send').onclick=async()=>{const text=$('text').value.trim();if(auto!==1&&online&&text&&user)try{await push(loc('boards/'+user.team),{by:user.name,text,page:r.page+1});$('text').value=''}catch(e){error(e)}}
$('deliver').onclick=async()=>{const text=$('message').value.trim(),g=$('dest').value;if(root?.groups===1||!text||!online)return
 try{const changes={};for(let team of g==='全部'?'ABCDEF':g)changes['boards/'+team+'/'+push(loc('boards/'+team)).key]={by:'講師',text,page:r.page+1};await update(loc(),changes);$('message').value=''}catch(e){error(e)}}
$('pair').onclick=()=>{let v=$('private');v.hidden=!v.hidden;v.innerHTML=v.hidden?'':'<section>講師手機請先在首頁登入同一帳號，再開啟遙控器。<br>'+qr(url('host'))+'</section>'}
$('end').onclick=async()=>{if(online&&confirm('永久刪除此教室所有作答與情報？請先匯出。')){await remove(loc());localStorage.removeItem('ems31.run.'+uid+'.'+id);localStorage.myRooms=JSON.stringify(JSON.parse(localStorage.myRooms||'[]').filter(k=>k!==id));try{await remove(at('libraries/'+uid+'/runs/'+id))}catch{}location.href='./'}}
$('csv').onclick=()=>{
 const rows=[['教室','組別','暱稱','頁碼','題目','答案順序或回覆','答對','出現次數','讚數']]
 for(let [k,u] of Object.entries(root.users||{}))spec.slides.forEach((s,i)=>{
 if(!['single','multi','branch','chart','sort'].includes(s.type))return
 if(s.type==='chart'&&(s.sliderMode||Poll.config(s).other>=0)){
 const b=ballot(root.responses?.['p'+(offsetOf(state)+i)]?.[k],Poll.config(s))
 if(b)rows.push([id,root.groups===1?'':u.team,'匿名',i+1,s.title,b.choices.map(i=>s.sliderMode?s.items[i]:i+1).join('、')+(b.reply?' · '+b.reply:'')])
 return
 }
 const v=root.answers?.['p'+(offsetOf(state)+i)]?.[k];rows.push([id,root.groups===1?'':u.team,u.name,i+1,s.title,valid(s,v)?v.values.map(x=>x+1).join('、'):'未作答',s.answer?(correct(s,v)?1:0):''])
 })
 spec.slides.forEach((s,i)=>{
 if(s.type==='chart'){
 const data=root.manual?.['p'+(offsetOf(state)+i)]
 if(data){Poll.config(s).items.forEach((item,j)=>rows.push([id,'','手動',i+1,s.title,item,'',data.votes?.[j]||0]))
 for(const text of data.texts||[])rows.push([id,'','手動',i+1,s.title,text])}
 }
 if(!isWall(s))return
 for(const row of EMSLook.groups(collect(root,offsetOf(state)+i).posts,s.type))rows.push([id,'',s.named?row.names.join('、'):'匿名',i+1,s.title,row.text,'',row.ids.length,s.type==='qa'?row.count:''])
 })
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(row=>row.map(x=>'"'+String(x).replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv'}));a.download='EMS-'+id+'.csv';a.click()
}
function gone(){if(screenMode){$('projectionBar').hidden=true;projectionDeck=null;root=spec=null}state=null;summary={};syncReading();$('room').hidden=$('login').hidden=true;$('status').textContent='教室不存在或已關閉'}
function listen(k,fn){return onValue(loc(k),snap=>fn(snap.val()),error)}
async function start(){
 if(!auth||!/^\d{6}$/.test(id)){location.replace('./');return}
 uid=await login(!host)
 if(host&&(!uid||auth.currentUser.isAnonymous)){location.replace('./?resume='+id);return}
 $('code').textContent='教室 '+id;$('project').href=url('screen')
 onValue(at('.info/connected'),s=>{online=!!s.val();$('net').textContent=online?'● 已連線':'重新連線中…'})
 onValue(at('.info/serverTimeOffset'),s=>offset=s.val()||0)
 if(host){
 listen('',d=>{
 if(!d)return gone()
 if(state&&offsetOf(state)!==offsetOf(d.view)){currentManual=null;$('message').value='';window.scrollTo(0,0)}
 root=d;spec=d.course;state=d.view
 if(state.joinGuide==null){
 const guide=spec.slides.find(s=>s.type==='join')?.sub
 if(guide)update(loc('view'),{joinGuide:guide}).catch(error)
 }
 let {members,submitted}=calculate(d)
 const z={members,submitted}
 if(isPoll(state.slide)){
 const p=pollData(d),cfg=pollConfig(state)
 z.submitted=0
 if(publicPoll(state)){
 z.submitted=p.total
 z.poll={page:state.page,round:state.round,nums:p.nums,mode:cfg.mode,display:cfg.display}
 if(state.show&&state.showTexts&&p.texts.length)z.poll.texts=p.texts
 }
 }
 if(isWall(state.slide)&&(!state.slide.delayed||state.show||state.published)){
 const {posts}=collect(d,state.page)
 z.wall={page:state.page,round:state.round,...(Object.keys(posts).length?{posts}:{})}
 }
 const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:a>b?1:0)):v)
 // Update only live statistics. The instructor switch owns the reading copy.
 const stats={}
 for(const k of ['members','submitted','poll','wall']){
 if(canonical(z[k])!==canonical(d.summary?.[k]))stats[k]=z[k]??null
 }
 if(Object.keys(stats).length)update(loc('summary'),stats).catch(error)
 if(!state.closing)syncBriefs(d)
 if(!state.closing)sendFeedback(d)
 if(!state.closing)paint()
 else if(!r){$('room').hidden=false;$('commands').hidden=false;$('controls').hidden=false;$('net').textContent='前次收卷未完成，按重新開放後再收卷。';$('reveal').textContent='重新開放'}
 })
 }else{
 if(student){
 auto=(await get(loc('groups'))).val()
 // Existing room rules require an A–F value even for individual participation.
 if(auto===1){
 $('team').parentElement.hidden=true
 }else if(auto)$('team').parentElement.textContent='自動分組 · '+auto+' 組'
 listen('users/'+uid,u=>{user=u;stopBoard?.();if(u&&auto!==1)stopBoard=listen('boards/'+u.team,b=>{board=b||{};paint()});paint()})
 }
 listen('summary',z=>{summary=z||{};paint()})
 listen('view',v=>{
 if(!v)return gone()
 if(v.closing){$('net').textContent='收卷中…';return}
 $('net').textContent=online?'● 已連線':'重新連線中…'
 if(state?.page!==v.page||state?.round!==v.round||state?.show!==v.show)editingVote=false
 if(state&&offsetOf(state)!==offsetOf(v)){
 reading=null;menuPages=null;summary={};$('readerMenu').replaceChildren()
 document.querySelectorAll('dialog.zoomPicture[open]').forEach(d=>d.close())
 $('text').value='';window.scrollTo(0,0)
 }
 state=v
 if(screenMode){loadProjection(v);syncProjection()}
 if(student&&pageKey!==v.page){mine=null;myRound=null;pageKey=v.page;ownPosts={};liked={};stopPosts?.();stopLikes?.()
 if(isWall(v.slide)||v.slide.poll){
 stopPosts=listen('responses/p'+v.page+'/'+uid,m=>{ownPosts=m||{};paint()})
 if(v.slide.type==='qa')stopLikes=listen('likes/p'+v.page+'/'+uid,m=>{liked=m||{};paint()})
 }
 stopMine?.();stopMine=listen('answers/p'+v.page+'/'+uid,m=>{mine=m?.values;myRound=m?.round;paint()})}
 paint()
 })
 }
 setInterval(()=>{
 if(state?.slide.type==='team'&&state.until&&teamMode(state)==='closed'&&state.briefMode!=='closed'){
 if(host&&online)update(loc('view'),{briefMode:'closed',until:0,left:0,publicBriefs:null}).catch(error)
 if(!student||user)showTeam()
 }
 if(state&&!state.slide.untimed&&state.until){let n=Math.ceil(Math.max(0,state.until-(Date.now()+offset)/1000));$('timer').textContent=[Math.floor(n/60),n%60].map(v=>String(v).padStart(2,'0')).join(':')}},250)
}
start().catch(error)

if(host)window.addEventListener('message',e=>{if(e.origin===location.origin&&e.data?.id===id&&['next','prev','reset','play'].includes(e.data.c))cmd(e.data.c)})
