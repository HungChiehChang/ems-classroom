;(()=>{
const defaultText='work by Toibi_HCC',society='台灣急診醫學會EMS委員會',localKey='ems.appearance.v1'
const defaults={kind:'grid',footer:defaultText,dateMode:'off',manual:'',numbers:true,strip:true,tint:'#363595'}
const original=()=>({...defaults})
function preferences(){
 try{return {...defaults,...JSON.parse(localStorage.getItem(localKey)||'{}')}}catch{return original()}
}
let background='',bar=document.createElement('div')
bar.className='signature'
const deck=document.querySelector('article')
;(deck||document.body).append(bar)
const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
const left=document.createElement('span'),right=document.createElement('span'),center=document.createElement('span')
left.className='footDate';right.className='footPage';center.className='footCredit'
bar.append(left,center,right)
let refresh
function apply(theme,page,total,modified){
 clearTimeout(refresh)

 const t=theme||defaults
 const image=typeof t.image==='string'&&/^data:image\/(?:jpeg|webp|png);base64,[A-Za-z0-9+/]+=*$/.test(t.image)
 const kind=t.kind==='photo'&&image?'photo':['plain','mist','grid'].includes(t.kind)?t.kind:'ems'
 const foot=typeof t.footer==='string'?t.footer.slice(0,60).trim():defaultText
 const body=document.body
 body.dataset.design=kind
 if(background!==t.image||kind!=='photo'){
  background=kind==='photo'?t.image:''
  if(background)body.style.setProperty('--photo','url("'+background+'")')
  else body.style.removeProperty('--photo')
 }
 center.textContent=foot;bar.classList.toggle("long",foot.length>30);bar.classList.toggle('official',foot===society)
 const color=/^#[a-f0-9]{6}$/i.test(t.tint)?t.tint:defaults.tint
 const [r,g,b]=color.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
 bar.style.background=t.strip===false?'transparent':color
 bar.style.color=t.strip===false||.2126*r+.7152*g+.0722*b>.179?'#071631':'white'
 bar.classList.toggle('clearStrip',t.strip===false)
 const date=t.dateMode==='manual'?t.manual:t.dateMode==='modified'?modified||t.modified:t.dateMode==='today'?today():''
 left.textContent=page&&/^\d{4}-\d{2}-\d{2}$/.test(date)?date.replaceAll('-','/'):''
 right.textContent=page&&t.numbers!==false?page+' / '+total:''
 if(page&&t.dateMode==='today'){
 const midnight=new Date();midnight.setHours(24,0,0,0)
 refresh=setTimeout(()=>apply(theme,page,total,modified),midnight-Date.now()+100)
 }
 bar.hidden=!foot&&!left.textContent&&!right.textContent&&t.strip===false
}
async function resize(file,budget=285000){
 if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('請選擇 JPG、PNG 或 WebP 圖片。')
 const img=new Image(),url=URL.createObjectURL(file)
 try{img.src=url;await img.decode()
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
 for(const [limit,quality] of [[1600,.83],[1366,.72],[1152,.62],[960,.5],[720,.42],[560,.42],[420,.4]]){
  const factor=Math.min(1,limit/Math.max(img.naturalWidth,img.naturalHeight))
  canvas.width=Math.max(1,Math.round(factor*img.naturalWidth));canvas.height=Math.max(1,Math.round(factor*img.naturalHeight))
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height)
  const data=canvas.toDataURL('image/jpeg',quality)
  if(data.length<budget)return data
 }
 throw Error('圖片仍過大，請改用較小的圖片。')
 }finally{URL.revokeObjectURL(url)}
}
function controls(box,value,change,local=false){
 let t={...defaults,...value}
 box.innerHTML='<label>背景樣式<select class="pattern"><option value=ems>EMS 醫療圖案</option><option value=plain>純白</option><option value=mist>淡藍漸層</option><option value=grid>藍色網格</option><option value=photo>自訂圖片</option></select></label><input class=picker type=file accept="image/jpeg,image/png,image/webp" hidden><button type=button class=choose>上傳背景圖片</button><p class=help>JPG、PNG、WebP，建議 16:9。圖片會自動縮小並淡化，請勿使用含個資的圖片。</p><label>頁尾署名<select class="credit"><option value=author>work by Toibi_HCC</option><option value=society>台灣急診醫學會EMS委員會</option><option value=custom>自訂文字</option></select></label><label>頁尾文字<input class=byline maxlength=60 placeholder="留白可隱藏署名"></label><div class=choices><button type=button class=resetLook>還原預設</button><button type=button class=copyLook>套用本機外觀</button></div><p role=status class=lookStatus></p>'
 const find=x=>box.querySelector('.'+x),sel=find('pattern'),picker=find('picker'),by=find('byline'),status=find('lookStatus')
 find('copyLook').hidden=local
 box.insertAdjacentHTML('beforeend',`<div class="footOptions">
 <label>左下日期<select class="dateMode"><option value="off">關閉</option><option value="modified">最後修改日期</option><option value="today">現在日期</option><option value="manual">手動選擇</option></select></label>
 <label class="manualRow">指定日期<input class="manual" type="date" max="9999-12-31"></label>
 <label>右下頁碼<select class="numbers"><option value="true">開啟</option><option value="false">關閉</option></select></label>
 <label>底部色塊<select class="strip"><option value="true">開啟</option><option value="false">關閉</option></select></label>
 <label class="tintRow">色塊顏色<input type="color" class="tint"></label></div>`)
 const fields=['dateMode','manual','numbers','strip','tint']
 function visibility(){
 find('manualRow').hidden=t.dateMode!=='manual'
 find('tintRow').hidden=t.strip===false
 }
 for(const k of fields)find(k).oninput=e=>{
 t[k]=['numbers','strip'].includes(k)?e.target.value==='true':e.target.value
 if(k==='dateMode'&&t.dateMode==='manual'&&!t.manual)find('manual').value=t.manual=today()
 visibility();commit()
 }
 const credit=find('credit')
 function match(){credit.value=t.footer.trim()===society?'society':t.footer.trim()===defaultText?'author':'custom'}
 function sync(){sel.value=t.kind;by.value=t.footer;match();for(const k of fields)find(k).value=t[k];visibility()}
 credit.onchange=()=>{
 t.footer=credit.value==='society'?society:credit.value==='author'?defaultText:''
 by.value=t.footer;commit()
 if(credit.value==='custom')by.focus()
 }
 function commit(){status.textContent='';let v={kind:t.kind,footer:t.footer};for(const k of fields)v[k]=t[k];if(t.kind==='photo')v.image=t.image;change(v)}
 function reset(v){t={...v};sync();commit()}
 find('resetLook').onclick=()=>reset(original());find('copyLook').onclick=()=>reset(preferences())
 sel.onchange=()=>{if(sel.value==='photo'&&!t.image){sel.value=t.kind;picker.click();return}t.kind=sel.value;commit()}
 find('choose').onclick=()=>picker.click()
 picker.onchange=async()=>{
 if(!picker.files.length)return
 status.textContent='正在準備圖片…'
 try{const image=await resize(picker.files[0]);t.image=image;t.kind='photo';sel.value='photo';commit()}catch(e){status.textContent=e.message}finally{picker.value=''}
 }
 by.oninput=()=>{t.footer=by.value;match();commit()}
 sync()
}
const home=document.getElementById('appearance')
if(home){
 let current
 home.onclick=()=>{
 current=preferences()
 const modal=document.createElement('dialog');modal.className='looks'
 modal.innerHTML='<h2>網頁外觀</h2><p>套用到這個瀏覽器及未指定外觀的教材。已開的教室不受影響。</p><div class=fields></div><nav><button class=hot>儲存外觀</button><button class=cancel>取消</button></nav>'
 document.body.append(modal)
 controls(modal.querySelector('.fields'),current,v=>{current=v;apply(v)},true)
 modal.querySelector('.cancel').onclick=()=>modal.close()
 modal.querySelector('.hot').onclick=()=>{try{localStorage.setItem(localKey,JSON.stringify(current));modal.close()}catch{modal.querySelector('.lookStatus').textContent='瀏覽器儲存空間不足，請縮小圖片。'}}
 modal.onclose=()=>{apply(preferences());modal.remove()}
 modal.showModal()
 }
}
function htmlText(v){
 return String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}
function titleHTML(s){
 return '<h1 id=question>'+htmlText(s.title)+'</h1><p id=sub>'+htmlText(s.sub)+'</p>'
}
function rows(list){return list.map(v=>'<div class=item>'+htmlText(v)+'</div>').join('')}
function slideFace(target,s,step,picks,save,taskControl){
 const t=s.type,esc=htmlText
 if(t==='cover'){
target.innerHTML='<div class=hero><div><small>'+esc(s.label)+'</small><h1 id=question>'+esc(s.title).replaceAll('\n','<br>')+'</h1><p id=sub>'+esc(s.sub)+'</p><small>'+esc(s.meta)+'</small></div><svg viewBox="0 0 400 400" fill="none" stroke="#6798ba"><circle cx="200" cy="200" r="182" stroke-dasharray="1 7" stroke-width="6"/><circle cx="200" cy="200" r="145" opacity=".5"/><circle cx="200" cy="200" r="110" fill="#163e5e"/><path d="M15 200H385 M200 15V385" opacity=".32"/><path d="M28 200H100L123 173L153 240L190 90L224 292L255 174L277 200H372" stroke="#ff9446" stroke-width="9" stroke-linejoin="round"/><circle cx="372" cy="200" r="9" fill="white"/></svg></div>'
 if(s.hideCoverImage){
 const hero=target.querySelector('.hero')
 hero.querySelector('svg').remove()
 hero.style.gridTemplateColumns='1fr'
 hero.style.textAlign='center'
 }
 return true
 }

 if(!['steps','task','plain','cards'].includes(t))return false
 target.innerHTML=titleHTML(s)
 if(t==='plain'){
 for(const el of target.children)el.style.textAlign=alignment(s)
 target.querySelector('#sub').style.whiteSpace='pre-line'
 target.append(plain(s))
 }else if(t==='cards')target.append(flashcards(s,picks,save))
 else{
 const section=document.createElement('section')
 section.innerHTML=rows(s.items.slice(0,t==='steps'?step:s.items.length))
 if(t==='task'&&taskControl){
 const button=document.createElement('button')
 button.className='action hot';button.textContent='開始／暫停計時';button.onclick=taskControl
 section.append(button)
 }
 target.append(section)
 }
 return true
}
function slidePicture(target,s){
 const img=picture(s)
 if(!img)return
 if(s.type==='cover')target.querySelector('.hero svg').replaceWith(img)
 else{
 const wrap=document.createElement('div'),words=document.createElement('div')
 wrap.className='withPicture';words.append(...target.childNodes);wrap.append(words,img);target.append(wrap)
 }
}
function flashcards(s,picks=[],save=()=>{}){
 const grid=document.createElement('div')
 grid.className='flipGrid '+(document.querySelector('article')?'cards':'liveCards')
 s.items.forEach((text,i)=>{
 const b=document.createElement('button'),index=document.createElement('small')
 const front=document.createElement('span'),back=document.createElement('span'),img=cardImage(s,i)
 index.textContent=String(i+1).padStart(2,'0')+' ↻'
 front.className='front';back.className='back'
 if(img){front.append(img);img.onload=queueFit}
 if(text)front.append(text)
 back.textContent=s.backs[i]
 b.append(index,front,back)
 function show(value){
 b.classList.toggle('selected',value)
 b.setAttribute('aria-pressed',String(value))
 }
 show(picks.includes(i))
 b.onclick=()=>{
 const pos=picks.indexOf(i)
 if(pos<0)picks.push(i);else picks.splice(pos,1)
 show(pos<0);save()
 }
 grid.append(b)
 })
 queueFit()
 return grid
}
let frame
function queueFit(){
 cancelAnimationFrame(frame)
 frame=requestAnimationFrame(()=>{
 const grid=document.querySelector('.flipGrid')
 if(grid&&grid.clientWidth)fitCards(grid)
 })
}
window.addEventListener('resize',queueFit)
document.fonts?.addEventListener('loadingdone',queueFit)
function fitCards(grid){
 const main=grid.closest('main'),article=grid.closest('article')
 const width=grid.clientWidth,n=grid.childElementCount,images=[...grid.querySelectorAll('img')]
 const base=parseFloat(getComputedStyle(main).fontSize)
 const top=grid.getBoundingClientRect().top
 const available=article?main.getBoundingClientRect().bottom-top-main.scrollTop-parseFloat(getComputedStyle(main).paddingBottom)-3:
 innerHeight*.90-top-scrollY-5
 const height=Math.max(base*5,available)
 const maxCols=Math.min(n,6,Math.max(1,Math.floor(width/(base*(images.length?8:9)))))
 const mean=Array.from(grid.children,b=>Math.max(b.children[1].textContent.length,b.children[2].textContent.length)).reduce((a,b)=>a+b,0)/n
 const target=images.length?11:Math.min(45,Math.max(9,mean*.85))
 function apply(cols,font,picture){
 grid.style.gridTemplateColumns='repeat('+cols+',minmax(0,1fr))'
 grid.style.fontSize=font+'px'
 grid.style.setProperty('--card-height',picture+'px')
 }
 // Measure both faces in their shared grid cell before choosing a layout.
 let best
 for(let cols=1;cols<=maxCols;cols++){
 const rows=Math.ceil(n/cols),empty=(rows*cols-n)/n
 for(const scale of [1.08,1,.92,.84,.76,.7]){
 const font=Math.max(base*scale,article&&innerWidth>innerHeight*1.25?base*.7:Math.min(base,16))
 const cell=width/cols-font*1.6
 const ideal=Math.min(height/rows,font*13)
 for(const fraction of images.length?[1,.84,.68,.52,.36,.22]:[0]){
 const picture=images.length?Math.max(font*2.6,ideal*fraction):0
 apply(cols,font,picture)
 const used=grid.getBoundingClientRect().height
 const excess=Math.max(0,used-height)
 const imageSize=images.reduce((sum,img)=>{
 const ratio=img.naturalWidth/img.naturalHeight||1
 return sum+Math.min(cell/Math.sqrt(ratio),picture*Math.sqrt(ratio))
 },0)/(images.length||1)
 const score=scale*5+imageSize/base*.32-empty*2.5-Math.abs(Math.log(Math.max(1,cell/font)/target))*.85-(excess?20+excess/base:0)
 if(!best||score>best.score)best={score,cols,font,picture}
 if(!excess)break
 }
 if(!images.length&&best.score>0&&best.cols===cols)break
 }
 }
 if(best)apply(best.cols,best.font,best.picture)
}
function cardImage(s,i){
 const src=s.frontPictures?.['c'+i]
 if(typeof src!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(src))return
 const img=new Image()
 img.className='cardFront';img.src=src;img.alt='第 '+(i+1)+' 張卡片正面'
 return img
}
function picture(s){
 if(s.type==='cover'&&s.hideCoverImage)return
 if(typeof s.picture!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(s.picture))return
 const img=new Image()
 img.src=s.picture;img.alt=s.caption||'本頁配圖';img.className='slidePicture'
 img.tabIndex=0;img.title='點選放大'
 img.onclick=()=>{
 const d=document.createElement('dialog')
 d.className='zoomPicture'
 const copy=new Image();copy.src=img.src;copy.alt=img.alt
 const close=document.createElement('button');close.textContent='關閉 ×'
 d.append(copy,close);(document.fullscreenElement||document.body).append(d)
 d.onclick=()=>d.close();d.onclose=()=>d.remove();d.showModal()
 }
 img.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();e.stopPropagation();img.click()}}
 return img
}
function chapter(slides,n){
 let count=0,last=''
 for(let i=0;i<=n;i++){
 const name=(slides[i].chapter||'').trim()
 if(name&&name!==last)count++
 last=name
 }
 return last?'第 '+count+' 章　'+last:''
}
function alignment(item){
 return ['left','center','right'].includes(item.textAlign)?item.textAlign:''
}
function pictureScale(block){
 return Number.isFinite(block.pictureScale)?Math.max(25,Math.min(200,block.pictureScale)):100
}
function plain(s){
 const grid=document.createElement('div');grid.className='plainGrid'
 const blocks=s.blocks.filter(b=>b.heading||b.text||b.picture)
 const cols=[1,2,3,4].includes(s.columns)?s.columns:blocks.length===4?2:Math.min(3,blocks.length)
 grid.style.setProperty('--cols',Math.max(1,cols))
 for(const b of blocks){
 const box=document.createElement('div'),img=picture({...b,caption:b.heading||b.text||'投影片圖片'})
 box.style.textAlign=alignment(b)||alignment(s)
 if(img){
 img.style.setProperty('--picture-scale',pictureScale(b)/100)
 box.append(img)
 }
 for(const [k,tag] of [['heading','strong'],['text','div']]){
 if(b[k]){const el=document.createElement(tag);el.textContent=b[k];box.append(el)}
 }
 grid.append(box)
 }
 return grid
}
function fold(row){
 const toggle=document.createElement('button'),tools=document.createElement('div')
 toggle.className='foldToggle';toggle.type='button'
 tools.className='foldTools';tools.id='slideTools'
 tools.append(...row.childNodes);row.append(toggle,tools)
 toggle.setAttribute('aria-controls',tools.id)
 function show(open){
 tools.hidden=!open
 toggle.textContent=open?'◀':'▶'
 toggle.setAttribute('aria-expanded',String(open))
 toggle.title=open?'收起控制列':'展開控制列'
 toggle.setAttribute('aria-label',toggle.title)
 row.classList.toggle('folded',!open)
 }
 const key='ems.controls.'+(row.id||'slides')
 toggle.onclick=()=>{show(tools.hidden);try{sessionStorage.setItem(key,tools.hidden?'closed':'open')}catch{}}
 toggle.onkeydown=e=>{if(e.key===' '||e.key==='Enter')e.stopPropagation()}
 let open=true
 try{open=sessionStorage.getItem(key)!=='closed'}catch{}
 show(open)
}
function teamPanels(target,groups){
 const grid=document.createElement('div');grid.className='teamBriefs'
 for(const team of 'ABCDEF'){
 const data=groups?.[team]
 if(!data||(!data.text&&!data.picture))continue
 const box=document.createElement('div'),label=document.createElement('b')
 label.textContent=team+' 組';box.append(label)
 const image=picture(data)
 if(image)box.append(image)
 if(data.text){const text=document.createElement('p');text.textContent=data.text;linkText(text);box.append(text)}
 grid.append(box)
 }
 target.append(grid)
 return grid.childElementCount
}
function markChoice(el,answer,selected,i){
 const right=answer.includes(i),picked=selected?.includes(i)
 const state=right?(selected&&!picked?'miss':'right'):picked?'wrong':''
 if(!state)return
 el.classList.add('choiceMark',state)
 const badge=document.createElement('span')
 badge.textContent={right:'✓ 正確',miss:'! 漏選',wrong:'✕ 錯選'}[state]
 el.append(badge)
}
function choiceLayout(container,s){
 if(!['single','multi'].includes(s.type))return
 const count=s.items.length,longest=Math.max(...s.items.map(text=>Array.from(text).length))
 const auto=count>=12&&longest<=8?4:count>=9&&longest<=12?3:count>=6?2:1
 const cols=Math.min(count,[1,2,3,4].includes(s.choiceColumns)?s.choiceColumns:auto)
 if(cols<2)return
 container.classList.add('choiceGrid')
 container.style.setProperty('--choice-cols',cols)
}
// Only decorate slide text. Saved content stays plain text.
function linkText(root){
 if(!root)return
 const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
 const nodes=[]
 while(walk.nextNode()){
 const node=walk.currentNode
 if(/https?:\/\/|www\./i.test(node.data)&&!node.parentElement.closest('a,button,input,textarea,select,script,style,svg,[contenteditable]'))nodes.push(node)
 }
 for(const node of nodes){
 const text=node.data,parts=document.createDocumentFragment()
 let end=0
 for(const match of text.matchAll(/(?:https?:\/\/|www\.)[^\s<>"‘’“”「」『』，。！？；：、（）【】《》…]+/gi)){
 if(match.index&&/[\w@]/.test(text[match.index-1]))continue
 let label=match[0].replace(/[.,!?;:'\]]+$/g,'')
 while(label.endsWith(')')&&label.split(')').length>label.split('(').length)label=label.slice(0,-1)
 let url
 try{url=new URL(/^www\./i.test(label)?'https://'+label:label)}catch{continue}
 if(!['https:','http:'].includes(url.protocol)||!url.hostname||url.username||url.password)continue
 const link=document.createElement('a')
 link.className='slideLink';link.href=url.href;link.textContent=label
 link.target='_blank';link.rel='noopener noreferrer'
 parts.append(text.slice(end,match.index),link)
 end=match.index+label.length
 }
 if(end){parts.append(text.slice(end));node.replaceWith(parts)}
 }
}
window.EMSLook={linkText,choiceLayout,teamPanels,markChoice,slideFace,slidePicture,titleHTML,rows,flashcards,cardImage,alignment,pictureScale,fold,chapter,plain,today,resize,picture,apply,preferences,controls,original}
apply(preferences())
})()

;(()=>{
const labels={cloud:'文字雲',ideas:'便利貼牆',qa:'即時問答牆'}
function groups(posts,type){
 const m=new Map()
 for(const [token,v] of Object.entries(posts||{})){
 const key=type==='cloud'?v.text.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase():token
 if(!m.has(key))m.set(key,{...v,token,ids:[],names:[],count:0})
 const a=m.get(key);a.ids.push(token);if(v.name)a.names.push(v.name)
 a.count+=type==='qa'?v.likes||0:1
 }
 return [...m.values()].sort((a,b)=>b.count-a.count||a.token.localeCompare(b.token))
}
function wall(el,s,posts,{like,liked={},del,merge,empty='尚未收到回覆'}={}){
 const cloud=s.type==='cloud',qa=s.type==='qa',list=groups(posts,s.type)
 el.className='wall '+s.type;el.replaceChildren()
 if(!list.length){el.textContent=empty;return}
 for(const row of list){
 const box=document.createElement('div'),word=document.createElement('b')
 box.className='post';word.textContent=row.text;box.append(word)
 if(cloud)word.style.fontSize=(1+Math.min(1.8,Math.log2(row.count)*.65))+'em'
 const info=document.createElement('span')
 info.textContent=[cloud?'× '+row.count:qa&&!like?'▲ '+row.count:'',row.names.join('、')].filter(Boolean).join('　')
 box.append(info)
 function button(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>fn(row);box.append(b)}
 if(qa&&like)button((liked[row.token]?'取消讚 ':'讚 ')+row.count,like)
 if(cloud&&merge)button('合併',merge)
 if(del)button('刪除',del)
 el.append(box)
 }
}
Object.assign(EMSLook,{labels,groups,wall})
})()

;(()=>{
const modes={phone:'手機投票',manual:'手動輸入',mixed:'混合投票'}
const visibility={live:'即時顯示',closed:'收卷後揭曉',private:'僅講師可見'}
const otherIndex=s=>s.items.findIndex(x=>/^其他(?:[：:（(].*)?$/.test(x.trim()))
function numericItems(min,max,step){
 const count=Math.round((max-min)/step)
 if(![min,max,step].every(Number.isSafeInteger)||step<=0||count<1||count>1000||min+step*count!==max)return null
 return Array.from({length:count+1},(_,i)=>String(min+i*step))
}
function slider(panel,cfg,change,prior){
 const box=document.createElement('div'),range=document.createElement('input'),edges=document.createElement('div')
 const numeric=cfg.slider==='number',value=document.createElement(numeric&&change?'input':'strong')
 const list=cfg.items,unit=cfg.unit,first=list[0],last=list.at(-1)
 box.style.cssText='width:96%;margin:1em auto;text-align:center;overflow-wrap:anywhere'
 range.type='range';range.min=0;range.max=list.length-1;range.disabled=!change
 range.style.cssText='width:100%;height:44px;accent-color:#363595;padding:0;touch-action:pan-y'
 range.setAttribute('aria-label','拖曳選擇')
 edges.style.cssText='display:flex;justify-content:space-between;gap:1em'
 for(const label of [first,last]){const el=document.createElement('span');el.textContent=label+unit;edges.append(el)}
 value.style.cssText='font-size:1.35em;color:#243765;font-weight:bold;max-width:75%;text-align:center'
 if(numeric&&change){
 value.type='number';value.min=first;value.max=last;value.step=Number(list[1])-Number(first)
 value.setAttribute('aria-label','直接輸入數值')
 value.oninput=()=>{const i=list.indexOf(String(value.valueAsNumber));if(i>=0)range.value=i;range.setAttribute('aria-valuetext',i<0?'請確認數值':list[i]+unit);change(i)}
 }
 function draw(){
 const i=+range.value
 if(numeric&&change)value.value=list[i];else value.textContent=list[i]
 range.setAttribute('aria-valuetext',list[i]+unit)
 }
 range.value=prior??0;draw()
 range.oninput=()=>{draw();change(+range.value)}
 box.append(value,unit,range,edges)
 if(!change){
 if(numeric)box.replaceChildren(range,edges)
 else{
 const labels=document.createElement('p');labels.textContent=list.join('　／　');box.replaceChildren(labels)
 }
 }
 panel.append(box)
}
function distribution(el,cfg,nums){
 const list=cfg.items
 if(cfg.slider!=='number'){bars(el,list,nums);return}
 const width=Math.ceil(list.length/8),labels=[],sums=[],raw=[]
 list.forEach((v,i)=>{
 if(i%width===0){const end=list[Math.min(i+width-1,list.length-1)];labels.push((v===end?v:v+'–'+end)+cfg.unit);sums.push(0)}
 sums[sums.length-1]+=nums[i]
 for(let k=0;k<nums[i];k++)raw.push(Number(v))
 })
 bars(el,labels,sums)
 if(!raw.length)return
 const fmt=n=>Number(n.toFixed(2)),q=p=>{const x=(raw.length-1)*p,i=Math.floor(x);return raw[i]+(x-i)*(raw[Math.ceil(x)]-raw[i])}
 const summary=document.createElement('p')
 summary.textContent='平均 '+fmt(raw.reduce((a,b)=>a+b,0)/raw.length)+cfg.unit+'　中位數 '+fmt(q(.5))+cfg.unit+'　四分位距 '+fmt(q(.75)-q(.25))+cfg.unit+'　零值 '+raw.filter(x=>x===0).length+' 人'
 el.prepend(summary)
}
function config(s){
 if(s.sliderMode)return {items:s.items,slider:s.sliderMode,unit:s.sliderUnit||'',multi:false,other:-1,mode:'phone',columns:1,display:s.pollDisplay||'closed'}
 const index=otherIndex(s),enabled=s.other??(index>=0)
 const items=[...s.items]
 if(enabled&&index<0)items.push('其他')
 return {items,multi:s.pollMulti===true,other:enabled?(index<0?items.length-1:index):-1,columns:Number(s.pollColumns)===2?2:1,mode:s.pollMode||'phone',display:s.pollDisplay||'closed'}
}
function select(parent,label,options,value,change){
 const el=document.createElement('label'),sel=document.createElement('select')
 el.textContent=label;el.append(sel);parent.append(el)
 for(const [k,text] of Object.entries(options))sel.add(new Option(text,k))
 sel.value=value;sel.onchange=()=>change(sel.value)
 return sel
}
function settings(el,s,change){
 const cfg=config(s)
 if(!cfg.slider)select(el,'投票方式',modes,cfg.mode,v=>change('pollMode',v))
 select(el,'統計結果',visibility,cfg.display,v=>change('pollDisplay',v))
 if(!cfg.slider)select(el,'投影選項排版',{1:'單欄',2:'雙欄'},cfg.columns,v=>change('pollColumns',Number(v)))
}
function optionList(panel,columns){
 const list=document.createElement('div')
 list.className=columns===2?'pollOptions twoColumns':'pollOptions'
 panel.append(list)
 return list
}
function counts(items,values){
 const nums=items.map((_,i)=>Number(values?.[i])||0)
 const total=nums.reduce((a,b)=>a+b,0)
 return {nums,total}
}
function bars(el,items,values,details){
 const {nums,total}=counts(items,values)
 el.replaceChildren()
 const h=document.createElement('strong');h.textContent='合計 '+total+' 票';el.append(h)
 const chart=document.createElement('div');chart.className='pollChart';el.append(chart)
 items.forEach((label,i)=>{
 const name=document.createElement('span'),bar=document.createElement('div'),fill=document.createElement('div'),value=document.createElement('span')
 const pct=100*nums[i]/(total||1)
 name.className='pollLabel';name.textContent=label
 value.className='pollCount';value.textContent=nums[i]+' 票 · '+Math.round(pct)+'%'
 bar.className='bar';fill.style.width=pct+'%';bar.append(fill);chart.append(name,bar,value)
 if(details){const note=document.createElement('small');note.textContent=details[i];chart.append(note)}
 })
}
function comments(el,texts){
 const list=document.createElement('section')
 const title=document.createElement('strong');title.textContent='其他回覆（'+texts.length+'）';list.append(title)
 for(const text of texts){const p=document.createElement('p');p.textContent=text;list.append(p)}
 el.append(list)
}
function manual(el,cfg,data,save){
 const list=optionList(el,cfg.columns)
 const fields=cfg.items.map((item,i)=>{
 const label=document.createElement('label'),field=document.createElement('input')
 label.textContent=item;field.type='number';field.min=0;field.max=99999;field.step=1;field.value=data?.votes?.[i]||0
 label.append(field);list.append(label);return field
 })
 const text=document.createElement('textarea')
 if(cfg.other>=0){
 text.placeholder='其他回覆，每行一則（選填）';text.maxLength=6000;text.rows=2;text.value=(data?.texts||[]).join('\n');el.append(text)
 }
 const btn=document.createElement('button');btn.textContent='更新手動票數';btn.className='hot';el.append(btn)
 const read=()=>{
 if(fields.some(f=>!f.reportValidity()))return
 const votes=fields.map(f=>Number(f.value))
 const texts=text.value.split('\n').map(t=>t.trim()).filter(Boolean)
 if(texts.length>(votes[cfg.other]||0))return alert('其他回覆筆數不可超過其他票數。')
 return {votes,texts}
 }
 btn.onclick=async()=>{
 const data=read();if(!data)return
 btn.disabled=true
 try{await save(data)}finally{btn.disabled=false}
 }
 let dirty=false
 for(const field of [...fields,text])field.addEventListener('input',()=>{dirty=true})
 return {read,btn,get dirty(){return dirty},sync(saved){
 if(dirty)return
 fields.forEach((f,i)=>{f.value=saved?.votes?.[i]||0})
 text.value=(saved?.texts||[]).join('\n')
 },markSaved(){dirty=false}}

}
window.Poll={slider,numericItems,distribution,optionList,config,settings,manual,bars,comments,counts,modes,visibility}
})()
