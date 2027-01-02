const $=id=>document.getElementById(id),key=new URLSearchParams(location.search).get("room"),types={plain:'一般投影片（圖文）',team:'分組投影片',cover:'封面',steps:'逐項揭露',join:'學員入口',media:'影音',single:'單選題',multi:'複選題',cards:'翻牌',sort:'排序',branch:'分支情境',task:'限時任務',chart:'投票統計',cloud:'文字雲',ideas:'便利貼牆',qa:'即時問答牆'}
let course,base,n=0,timer,lib,record,saveTimer,saving=false,dirty=false,local=false
const book=window.pack?null:new URLSearchParams(location.search).get('book')
if(window.pack)$('lib').hidden=true
const saved=()=>local?'本機':'雲端'
function schedule(){
 clearTimeout(saveTimer)
 dirty=record.payload!==JSON.stringify(course)||saving
 $('status').textContent=dirty?'等待儲存…':saved()+'已儲存'
 if(dirty)saveTimer=setTimeout(flush,1200)
}
async function flush(){
 if(!dirty||saving)return
 saving=true
 try{
 validate(course);$('status').textContent='儲存中…'
 record=await lib.write(book,course,record.rev,local)
 dirty=record.payload!==JSON.stringify(course)
 if(dirty)saveTimer=setTimeout(flush,100)
 else $('status').textContent=saved()+'已儲存'
 }catch(e){$('status').textContent='未儲存';$('hint').textContent=e.message+' · 請匯出備份'}
 finally{saving=false}
}
window.addEventListener('beforeunload',e=>{if(dirty||saving){e.preventDefault();e.returnValue=''}})
$('cat').oninput=e=>{course.category=e.target.value;update()}
$('defaultTimer').onclick=()=>{course.timer=course.timer===false;paint()}

const clone=v=>JSON.parse(JSON.stringify(v))
function validate(c,preview=false){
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
 if(preview&&Array.isArray(v)&&!v.length)return
 if(!Array.isArray(v)||!v.length||new Set(v).size!==v.length||v.some(k=>!Number.isInteger(k)||k<0||k>=l)||s.type==='sort'&&v.length!==l||s.type==='single'&&v.length!==1)fail('請確認答案編號及數量')
 }
 })
}
let previous
function update(){
 const content=JSON.stringify(course)
 if(previous&&previous!==content)course.modified=EMSLook.today()
 previous=JSON.stringify(course)
 if(book)schedule();else try{localStorage.emsDraft=JSON.stringify(course);$('status').textContent='已存草稿'}catch{$('status').textContent='無法暫存，請匯出'}
 $('duration').textContent=course.slides.length+' 頁　／　'+(course.slides.every(s=>s.untimed)?'不計時':(course.slides.reduce((z,s)=>z+(s.untimed?0:s.seconds),0)/60).toFixed(1)+' 分鐘')
 $('deck').children[n].textContent=(n+1)+' · '+course.slides[n].title
 clearTimeout(timer)
 try{validate({...course,slides:[course.slides[n]]},true);$('hint').textContent=course.slides[n].answer?.length===0?'請在開課前填寫正確答案編號。':'';timer=setTimeout(()=>{if(window.pack){$('preview').srcdoc=htmlFor(window.pageForPreview(),true)}else $('preview').src='slides.html?preview='+Date.now()},250)}
 catch(e){$('hint').textContent=e.message+'，預覽暫停更新。'}
}
window.pageForPreview=()=>({...course,appearance:course.appearance||EMSLook.preferences(),previewChapter:EMSLook.chapter(course.slides,n),previewPage:n+1,previewTotal:course.slides.length,id:'emsPreview'+Date.now(),slides:[course.slides[n]]})
const itemTypes=['steps','single','multi','cards','sort','branch','task','chart']
const graded=['single','multi','sort']
const specifics={
 plain:['blocks','columns','textAlign'],cover:['label','meta','hideCoverImage'],media:['script'],
 team:['briefs'],single:['choiceReveal'],multi:['choiceReveal'],sort:['sortReveal'],cards:['backs','frontPictures'],branch:['paths'],chart:['sliderMode','sliderUnit','pollMode','pollDisplay','pollColumns','pollMulti','other']
}
for(const t of ['cloud','qa','ideas'])specifics[t]=['limit','maxChars','named','delayed']
function changeType(s,type){
 const cache=clone(s.typeCache||{})
 const {type:from,items,answer,why,typeCache,...shared}=s
 const keep={}
 for(const k of specifics[from]||[]){
 if(k in shared){keep[k]=shared[k];delete shared[k]}
 }
 if(['cards','branch'].includes(from)){
 const k=from==='cards'?'backs':'paths'
 if(cache.tail?.[k])keep[k]=[...keep[k],...cache.tail[k]]
 }
 if(graded.includes(from)){keep.answer=answer||[];keep.why=why||''}
 cache[from]=keep
 if(items)cache.items=items
 const old=cache[type]||{}
 delete cache[type]
 const next={...shared,...old,type}
 if(type==='plain'){
 next.blocks??=(cache.items||[]).map(heading=>({heading,text:''}))
 if(!next.blocks.length)next.blocks=[{heading:'',text:''},{heading:'',text:''}]
 next.columns??=0
 }
 if(type==='media')next.script??=cache.items?.join('，')||s.sub||''
 if(type==='cover'){next.label??='';next.meta??=''}
 if(['cloud','ideas','qa'].includes(type)){
 next.limit??=s.limit??(type==='cloud'?3:1)
 next.maxChars??=type==='cloud'?20:150
 next.named??=s.named??false;next.delayed??=s.delayed??false
 }
 if(itemTypes.includes(type)){
 const blocks=cache.plain?.blocks||[]
 const lines=blocks.map(b=>[b.heading,b.text].filter(Boolean).join('｜').replace(/\n/g,' ')).filter(Boolean)
 next.items=cache.items?.slice()||lines
 delete cache.items
 if(!next.items.length)next.items=(s.script||s.sub||'').split(/\r?\n/).filter(x=>x.trim())
 if(!next.items.length)next.items=['選項 1','選項 2']
 const a=next.items
 if(type==='chart')next.pollMulti??=from==='multi'
 if(['cards','branch'].includes(type)){
 const k=type==='cards'?'backs':'paths'
 cache.tail??={}
 cache.tail[k]=(old[k]||[]).slice(a.length)
 }
 if(type==='cards')next.backs=a.map((_,i)=>old.backs?.[i]??'')
 if(type==='branch')next.paths=a.map((_,i)=>old.paths?.[i]??[''])
 if(graded.includes(type)){
 const carry=from!=='sort'&&type!=='sort'&&answer?.length&&(type!=='single'||answer.length===1)
 next.answer=old.answer??(carry?answer.slice():[])
 next.why=old.why??why??''
 }
 }
 next.typeCache=cache
 return next
}
function pollMethod(s){
 return s.sliderMode||(s.pollMulti?'multi':'single')
}
function switchPoll(s,method){
 const next=clone(s)
 const from=s.sliderMode||'choices'
 const to=['single','multi'].includes(method)?'choices':method
 if(from!==to){
 next.typeCache??={}
 const saved=next.typeCache.pollVariants??={}
 if(from==='choices')saved.mode=s.pollMode||'phone'
 if(from==='number'){
 saved.range=[+s.items[0],+s.items.at(-1),s.items[1]-s.items[0]]
 saved.unit=s.sliderUnit||''
 }else saved[from]=s.items.slice()
 delete next.sliderUnit
 if(to==='number'){
 next.items=Poll.numericItems(...(saved.range||[0,100,1]))||Poll.numericItems(0,100,1)
 next.sliderUnit=saved.unit||''
 delete saved.range;delete saved.unit
 }else{
 const other=to==='choices'?'scale':'choices'
 next.items=(saved[to]||saved[other]||(to==='choices'?['選項 1','選項 2']:['很少','偶爾','有時','經常','總是'])).slice()
 delete saved[to]
 }
 if(to==='choices'){
 delete next.sliderMode
 next.pollMode=saved.mode||'phone'
 delete saved.mode
 }else{
 next.sliderMode=to
 next.pollMode='phone'
 }
 }
 next.pollMulti=method==='multi'
 return next
}
function typeControls(s){
 const panel=document.createElement('section');panel.className='typeControls'
 const select=document.createElement('select');select.setAttribute('aria-label','更改本頁類型')
 for(const [key,label] of Object.entries(types))select.add(new Option(label,key))
 select.value=s.type
 const apply=document.createElement('button');apply.textContent='套用至本頁';apply.disabled=true
 const info=document.createElement('small');info.setAttribute('role','status')
 if(graded.includes(s.type)&&!s.answer?.length)info.textContent='請在下方填寫正確答案編號。'
 else if(s.typeCache)info.textContent='已保留原類型的專用內容，切換回去即可查看。'
 select.onchange=()=>{apply.disabled=select.value===s.type;info.textContent=apply.disabled?'':'沿用本頁文字與選項，不新增頁面。'}
 apply.onclick=()=>{
 const next=changeType(s,select.value)
 const pages=course.slides.slice();pages[n]=next
 if(JSON.stringify({...course,slides:pages}).length>700000){info.textContent='教材空間不足，未變更本頁。';return}
 course.slides[n]=next;paint()
 }
 panel.append(select,apply,info);$('form').append(panel)
}

function cardEditor(s){
 const panel=document.createElement('div')
 panel.innerHTML='<b>翻牌設定</b><p>上傳正面圖片後，文字可留白。點選卡片即可翻面。</p><details><summary>批次編輯文字</summary><small>圖片依卡片編號配對。調整順序請使用下方的上移、下移。</small><label>正面，每行對應一張卡<textarea rows=4></textarea></label><label>背面，每行對應一張卡<textarea rows=4></textarea></label></details><div class=cardRows></div>'
 $('form').append(panel)
 const rows=panel.querySelector('.cardRows'),batch=panel.querySelectorAll('textarea')
 const keys=['items','backs']
 function sync(){keys.forEach((k,i)=>batch[i].value=s[k].join('\n'))}
 keys.forEach((k,i)=>batch[i].oninput=()=>{s[k]=batch[i].value.split('\n');draw();update()})
 function button(parent,label,click){
 const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=click;parent.append(b);return b
 }
 function rebuild(){sync();draw();update()}
 function draw(){
 rows.replaceChildren()
 const count=Math.max(s.items.length,s.backs.length)
 for(let i=0;i<count;i++){
 const box=document.createElement('div'),id='c'+i
 box.className='pageArt'
 box.innerHTML='<b>卡片 '+(i+1)+'</b><label>正面文字<input></label><label>背面文字<input></label><nav></nav><input type=file hidden accept="image/jpeg,image/png,image/webp"><small role=status></small>'
 rows.append(box)
 const nav=box.querySelector('nav'),file=box.querySelector('[type=file]'),msg=box.querySelector('small')
 keys.forEach((k,j)=>{
 const el=box.querySelectorAll('label input')[j]
 el.value=s[k][i]??''
 el.oninput=()=>{while(s[k].length<=i)s[k].push('');s[k][i]=el.value;sync();update()}
 })
 const img=EMSLook.cardImage(s,i)
 if(img)nav.before(img)
 const upload=button(nav,img?'更換正面圖片':'上傳正面圖片',()=>file.click())
 file.onchange=async()=>{
 if(!file.files.length)return
 upload.disabled=true;msg.textContent='處理中…'
 try{
 const src=await EMSLook.resize(file.files[0],100000)
 if(!box.isConnected)return
 const size=JSON.stringify({...course,appearance:course.appearance||EMSLook.preferences()}).length-(s.frontPictures?.[id]?.length||0)+src.length
 if(size>698500)throw Error('教材空間不足，請移除其他圖片或拆分教材。')
 s.frontPictures??={};s.frontPictures[id]=src
 while(s.items.length<=i)s.items.push('')
 rebuild()
 }catch(e){msg.textContent=e.message}finally{upload.disabled=false;file.value=''}
 }
 if(img)button(nav,'移除圖片',()=>{delete s.frontPictures[id];rebuild()})
 function move(j){
 for(const k of keys)[s[k][i],s[k][j]]=[s[k][j],s[k][i]]
 const pics=s.frontPictures,other='c'+j
 if(pics){
 const a=pics[id],b=pics[other]
 delete pics[id];delete pics[other]
 if(a)pics[other]=a
 if(b)pics[id]=b
 }
 rebuild()
 }
 button(nav,'上移',()=>move(i-1)).disabled=!i||s.items.length!==s.backs.length
 button(nav,'下移',()=>move(i+1)).disabled=i===count-1||s.items.length!==s.backs.length
 button(nav,'刪除卡片',()=>{
 if(!confirm('刪除第 '+(i+1)+' 張卡片及其圖片？'))return
 for(const k of keys)s[k].splice(i,1)
 if(s.frontPictures){
 const pics={}
 for(const [key,src] of Object.entries(s.frontPictures)){
 const index=Number(key.slice(1))
 if(index!==i)pics['c'+(index>i?index-1:index)]=src
 }
 s.frontPictures=pics
 }
 rebuild()
 }).disabled=count===1
 }
 }
 button(panel,'＋ 新增卡片',()=>{s.items.push('');s.backs.push('');rebuild();rows.lastChild.querySelector('input').focus()})
 sync();draw()
}
function paint(){
 EMSLook.controls($('design'),course.appearance||EMSLook.preferences(),v=>{course.appearance=v;update()})
 $('cat').value=course.category||'';$('defaultTimer').textContent='全份計時器顯示　'+(course.timer===false?'關':'開')
 $('name').value=course.name;$('deck').replaceChildren()
 course.slides.forEach((v,i)=>{let b=document.createElement('button');b.textContent=(i+1)+' · '+v.title;b.className=n===i?'on':'';b.onclick=()=>{n=i;paint()};$('deck').append(b)})
 $('deck').children[n].scrollIntoView({block:'nearest'})
 let s=course.slides[n];$('page').textContent='編輯第 '+(n+1)+' 頁　／　'+types[s.type];$('form').replaceChildren();typeControls(s)
 function field(k,title,rows=0,parent=$('form')){
 let l=document.createElement('label'),el=document.createElement(rows?'textarea':'input')
 l.textContent=title;if(rows)el.rows=rows

 el.value=k==='paths'?s.paths.map(p=>p.join('｜')).join('\n'):k==='answer'?s.answer.map(i=>i+1).join(','):Array.isArray(s[k])?s[k].join('\n'):s[k]??''
 el.oninput=()=>{let v=el.value
 s[k]=k==='paths'?v.split('\n').map(p=>p.split('｜')):k==='answer'?v.split(/[,，、 ]+/).map(i=>+i-1):['items','backs'].includes(k)?v.split('\n'):v
 if(k==='answer'&&s.type==='multi')s[k].sort((a,b)=>a-b)
 if(k==='answer')$('form').querySelector('.typeControls small').textContent=''
 update()}
 l.append(el);parent.append(l);return l
 }
 field('chapter','章節名稱（可留白）')
 const all=document.createElement('button')
 all.type='button';all.textContent='章節名稱套用整份教材'
 all.onclick=()=>{
 const name=(s.chapter||'').trim()
 if(confirm(name?'將全部 '+course.slides.length+' 頁的章節名稱改為「'+name+'」？原有章節名稱將被取代。':'清除全部 '+course.slides.length+' 頁的章節名稱與章節序號？')){
 course.slides.forEach(page=>page.chapter=name);paint()
 }}
 $('form').append(all)
 field('title','主標題',2);const subField=field('sub',s.type==='plain'?'內文（選填）':'引導文字',2)
 const timing=document.createElement('div')
 timing.className='timing'
 timing.innerHTML='<label>計時秒數<input type=number min=1 max=86400 required></label><div class=row><label><input type=checkbox style="width:auto"> 不計時</label><button type=button>計時設定套用整份</button></div><small role=status></small>'
 const seconds=timing.querySelector('[type=number]'),off=timing.querySelector('[type=checkbox]'),apply=timing.querySelector('button'),message=timing.querySelector('small')
 seconds.value=s.seconds;seconds.disabled=off.checked=!!s.untimed
 seconds.oninput=()=>{message.textContent='';s.seconds=Number(seconds.value);update()}
 off.onchange=()=>{
 message.textContent=''
 seconds.disabled=s.untimed=off.checked
 if(off.checked&&(!Number.isInteger(s.seconds)||s.seconds<1||s.seconds>86400))seconds.value=s.seconds=60
 update()
 }
 apply.onclick=()=>{
 if(!off.checked&&!seconds.reportValidity())return
 const setting=off.checked?'不計時':'每頁 '+s.seconds+' 秒'
 if(!confirm('將全部 '+course.slides.length+' 頁設為「'+setting+'」？'))return
 for(const page of course.slides){
 page.untimed=off.checked
 if(!off.checked)page.seconds=s.seconds
 }
 update();message.textContent='已套用整份教材（'+setting+'）'
 }
 $('form').append(timing)
 if(s.type==='plain'){
 const panel=document.createElement('section')
 panel.innerHTML='<b>圖文排版</b><label>每列欄數<select><option value="0">自動</option><option value="1">單欄</option><option value="2">雙欄</option><option value="3">三欄</option><option value="4">四欄</option></select></label>'
 const layout=panel.querySelector('select')
 layout.value=s.columns||0;layout.onchange=()=>{s.columns=+layout.value;update()}
 function button(box,text,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;box.append(b);return b}
 function alignment(parent,target,title,fallback){
 const label=document.createElement('label'),select=document.createElement('select')
 label.textContent=title
 for(const [value,name] of [['',fallback],['left','靠左'],['center','置中'],['right','靠右']])select.add(new Option(name,value))
 select.value=EMSLook.alignment(target)
 select.onchange=()=>{if(select.value)target.textAlign=select.value;else delete target.textAlign;update()}
 label.append(select);parent.append(label)
 }
 alignment(panel,s,'整頁文字對齊','原始排版')
 s.blocks.forEach((block,i)=>{
 const box=document.createElement('div');box.className='pageArt'
 box.innerHTML='<b>圖文 '+(i+1)+'</b><label>小標題<input></label><label>說明<textarea rows="3"></textarea></label><nav></nav><input type=file hidden accept="image/jpeg,image/png,image/webp"><small role=status></small>'
 const nav=box.querySelector('nav'),file=box.querySelector('[type=file]'),msg=box.querySelector('small')
 for(const [key,el] of [['heading',box.querySelector('input')],['text',box.querySelector('textarea')]]){
 el.value=block[key]||'';el.oninput=()=>{block[key]=el.value;update()}
 }
 alignment(box,block,'圖文 '+(i+1)+' 文字對齊','跟隨整頁')
 if(block.picture){
 const thumb=EMSLook.picture(block)
 if(thumb){thumb.style.maxHeight='100px';nav.before(thumb)}
 const label=document.createElement('label'),slider=document.createElement('input'),value=document.createElement('span')
 slider.type='range';slider.min=25;slider.max=200;slider.step=5
 slider.value=EMSLook.pictureScale(block)
 label.append('圖片大小 ',value,slider);box.append(label)
 value.textContent=slider.value+'%'
 slider.oninput=()=>{block.pictureScale=Number(slider.value);value.textContent=slider.value+'%';update()}
 button(box,'恢復原始大小',()=>{slider.value=100;slider.oninput()})
 }
 const upload=button(nav,block.picture?'換圖':'上傳圖片',()=>file.click())
 file.onchange=async()=>{
 if(!file.files.length)return
 upload.disabled=true;msg.textContent='處理中…'
 try{
 const src=await EMSLook.resize(file.files[0],100000)
 if(!box.isConnected)return
 const size=JSON.stringify({...course,appearance:course.appearance||EMSLook.preferences()}).length-(block.picture?.length||0)+src.length
 if(size>698500)throw Error('教材空間不足，請移除其他圖片或拆分教材。')
 block.picture=src;paint()
 }catch(e){msg.textContent=e.message}finally{upload.disabled=false;file.value=''}
 }
 if(block.picture)button(nav,'移除圖片',()=>{delete block.picture;paint()})
 function move(j){[s.blocks[j],s.blocks[i]]=[block,s.blocks[j]];paint()}
 button(nav,'上移',()=>move(i-1)).disabled=i===0
 button(nav,'下移',()=>move(i+1)).disabled=i===s.blocks.length-1
 button(nav,'刪除此項',()=>{if(confirm('刪除圖文 '+(i+1)+'？')){s.blocks.splice(i,1);paint()}}).disabled=s.blocks.length===1
 panel.append(box)
 })
 button(panel,'＋ 新增圖文項目',()=>{s.blocks.push({heading:'',text:''});paint()})
 $('form').append(panel);field('note','講師筆記',3);update();return
 }
 const mediaBox=document.createElement('div')
 mediaBox.className='pageArt'
 mediaBox.innerHTML='<b>本頁圖片</b><input hidden type=file accept="image/jpeg,image/png,image/webp"><nav><button type=button class=uploadArt></button><button type=button class=removeArt>移除圖片</button></nav><small role=status>JPG、PNG、WebP，請先移除個資。</small>'
 const picker=mediaBox.querySelector('input'),add=mediaBox.querySelector('.uploadArt'),remove=mediaBox.querySelector('.removeArt'),msg=mediaBox.querySelector('small')
 add.textContent=s.picture?'更換圖片':'上傳圖片';remove.hidden=!s.picture
 add.onclick=()=>picker.click()
 remove.onclick=()=>{delete s.picture;delete s.caption;paint()}
 picker.onchange=async()=>{
 if(!picker.files.length)return
 add.disabled=true;msg.textContent='正在壓縮圖片…'
 try{
 const room=700000-JSON.stringify({...course,appearance:course.appearance||EMSLook.preferences()}).length+(s.picture?.length||0)-1500
 if(room<12000)throw Error('教材空間不足，請移除部分圖片或拆分教材。')
 const src=await EMSLook.resize(picker.files[0],Math.min(room,100000))
 if(mediaBox.isConnected){s.picture=src;paint()}
 }catch(e){msg.textContent=e.message}finally{picker.value='';add.disabled=false}
 }
 if(s.type==='cover'){
 const label=document.createElement('label'),hide=document.createElement('input')
 hide.type='checkbox';hide.checked=!!s.hideCoverImage
 hide.onchange=()=>{if(hide.checked)s.hideCoverImage=true;else delete s.hideCoverImage;update()}
 label.append(hide,'不顯示圖片')
 mediaBox.querySelector('b').after(label)
 }
 $('form').append(mediaBox)
 if(s.picture)field('caption','圖片替代文字')
 if(s.type==='join'){
 const help=document.createElement('small')
 help.textContent='引導文字會顯示在學生的「加入課堂」頁面。未停在學員入口時，使用本份教材第一張學員入口的引導文字。'
 subField.after(help)
 }
 if(s.type==='cover'){field('label','英文標記');field('meta','課程資訊')}
 if(['cloud','ideas','qa'].includes(s.type)){
 const box=document.createElement('section')
 box.innerHTML='<strong>'+types[s.type]+'設定</strong><label>每人可送出幾則<select id=limit>'+[1,2,3,4,5].map(i=>'<option>'+i+'</option>').join('')+'</select></label><label>每則字數上限（1–300）<input id=maxChars type=number min=1 max=300></label><label>署名<select id=named><option value=0>匿名顯示</option><option value=1>顯示報到暱稱</option></select></label><label>公開時機<select id=delayed><option value=0>即時呈現</option><option value=1>講師揭曉後呈現</option></select></label><p>匿名僅隱藏畫面及匯出檔中的暱稱。請保持講師頁面開啟，以同步全班回覆。<a href="setup.html#walls" target="_blank" rel="noopener">首次使用請更新資料庫規則</a></p>'
 $('form').append(box)
 for(const k of ['limit','maxChars','named','delayed']){
 const el=$(k),flag=['named','delayed'].includes(k)
 el.value=flag?+!!s[k]:s[k];el.oninput=()=>{s[k]=flag?!!+el.value:+el.value;update()}
 }
 }
 if(s.type==='chart'){
 const panel=document.createElement('section');panel.className='pollPanel'
 const kind=document.createElement('label'),selectKind=document.createElement('select')
 for(const [key,label] of Object.entries({single:'單選',multi:'複選',number:'數值拉桿',scale:'分級拉桿'}))selectKind.add(new Option(label,key))
 selectKind.value=pollMethod(s)
 selectKind.onchange=()=>{
 const next=switchPoll(s,selectKind.value)
 const slides=course.slides.slice();slides[n]=next
 if(JSON.stringify({...course,slides}).length>700000){
 selectKind.value=pollMethod(s);alert('教材空間不足，未切換作答方式。');return
 }
 course.slides[n]=next;paint()
 }
 kind.append('作答方式',selectKind);panel.append(kind)
 $('form').append(panel)
 if(s.sliderMode){
 if(s.sliderMode==='number'){
 const fields=['最小值','最大值','間距'].map((name,i)=>{
 const row=document.createElement('label'),input=document.createElement('input')
 input.type='number';input.value=[s.items[0],s.items.at(-1),s.items[1]-s.items[0]][i]
 row.append(name,input);panel.append(row)
 input.oninput=()=>{
 const list=Poll.numericItems(...fields.map(el=>el.valueAsNumber))
 warning.textContent=list?'':'請輸入整數，間距需整除範圍，最多 1000 格。尚未套用。'
 if(list){s.items=list;update()}
 }
 return input
 })
 const warning=document.createElement('small');panel.append(warning)
 field('sliderUnit','單位',0,panel)
 }
 Poll.settings(panel,s,(k,v)=>{s[k]=v;update()})
 }else{
 Poll.settings(panel,s,(k,v)=>{s[k]=v;update()})
 const label=document.createElement('label'),check=document.createElement('input')
 check.type='checkbox';check.checked=Poll.config(s).other>=0
 check.onchange=()=>{s.other=check.checked;update()}
 label.append(check,'「其他」開放文字輸入');panel.append(label)
 const help=document.createElement('small')
 help.textContent='勾選後自動補上「其他」。已有同名選項時沿用。開放文字時每人可送出 5 次，只計最後一票。手機同步需連線並啟用文字牆規則。單機授課如需輸入票數，請選手動輸入或點選手動補票。'
 panel.append(help)
 }
 }
 if(s.type==='team'){
 s.briefs??={}
 const panel=document.createElement('section')
 panel.innerHTML='<b>各組情報</b><p>上方標題、引導文字及本頁圖片全班共用。下方情報僅傳給所屬組別。倒數結束時自動關閉，選「不計時」可由講師手動關閉。</p>'
 for(const team of 'ABCDEF'){
 const box=document.createElement('details'),data=s.briefs[team]||{}
 box.className='pageArt'
 box.innerHTML='<summary>'+team+' 組</summary><label>'+team+' 組文字<textarea rows=3></textarea></label><input hidden type=file accept="image/jpeg,image/png,image/webp"><nav><button type=button>上傳圖片</button><button type=button>移除圖片</button></nav><small role=status></small>'
 const field=box.querySelector('textarea'),file=box.querySelector('input'),msg=box.querySelector('small'),[add,remove]=box.querySelectorAll('button')
 field.value=data.text||''
 function refresh(){
 box.querySelector('summary').textContent=team+' 組'+(data.text?'　文字':'')+(data.picture?'　圖片':'')
 box.querySelector('img')?.remove()
 const image=EMSLook.picture(data)
 if(image)file.before(image)
 remove.hidden=!image;add.textContent=image?'更換圖片':'上傳圖片'
 }
 function commit(){
 if(data.text||data.picture)s.briefs[team]=data
 else delete s.briefs[team]
 refresh();update()
 }
 field.oninput=()=>{data.text=field.value;commit()}
 remove.onclick=()=>{delete data.picture;commit()}
 add.onclick=()=>file.click()
 file.onchange=async()=>{
 if(!file.files.length)return
 add.disabled=true;msg.textContent='處理中…'
 try{
 const src=await EMSLook.resize(file.files[0],90000)
 if(!box.isConnected)return
 if(JSON.stringify({...course,appearance:course.appearance||EMSLook.preferences()}).length-(data.picture?.length||0)+src.length>698500)throw Error('教材空間不足，請縮小圖片。')
 data.picture=src;commit();msg.textContent=''
 }catch(e){msg.textContent=e.message}finally{file.value='';add.disabled=false}
 }
 refresh();panel.append(box)
 }
 $('form').append(panel)
 }
 if(s.type==='cards')cardEditor(s)
 else if(s.items&&s.sliderMode!=='number')field('items',s.sliderMode?'分級標籤，每行一級':'內容或選項，每行一項',4)
 if(graded.includes(s.type)){
 if(s.type!=='sort'){
 const row=document.createElement('label'),columns=document.createElement('select')
 row.append('投影選項欄數',columns)
 for(const [i,name] of ['自動','單欄','兩欄','三欄','四欄'].entries())columns.add(new Option(name,i))
 columns.value=s.choiceColumns||0
 columns.onchange=()=>{s.choiceColumns=Number(columns.value);update()}
 const help=document.createElement('small')
 help.textContent='自動排版會依選項數和文字長度調整。學生手機維持單欄。'
 $('form').append(row,help)
 }
 const key=s.type==='sort'?'sortReveal':'choiceReveal'
 const panel=document.createElement('section')
 panel.innerHTML='<label>'+types[s.type].replace('排序題','排序')+'答案公布方式<select><option value="class">講師統一公布</option><option value="self">學生送出後自行揭露</option></select></label><small></small>'
 const select=panel.querySelector('select')
 select.value=s[key]==='self'?'self':'class'
 function explain(){
 panel.querySelector('small').textContent=select.value==='self'?'學生送出後可按「查看答案」，只在本人手機顯示正誤與解析。全班統計由講師公布。':'學生送出後可修改排序，講師收卷時全班同步看到答案與統計。'
 }
 select.onchange=()=>{s[key]=select.value;explain();update()}
 explain();$('form').append(panel)
 }
 if(s.answer){field('answer','答案編號，從 1 開始，以逗號分隔');field('why','解析',3)}

 if(s.paths)field('paths','每行一條分支，以全形「｜」分段',4)
 if(s.type==='media')field('script','朗讀逐字稿',5)
 field('note','講師筆記',3);update()
}
$('name').oninput=e=>{course.name=e.target.value;update()}
function swap(j){let a=course.slides;if(!a[j])return;[a[j],a[n]]=[a[n],a[j]];n=j;paint()}
$('up').onclick=()=>swap(n-1);$('down').onclick=()=>swap(n+1)
function insert(s){course.slides.splice(++n,0,clone(s));paint()}
$('copy').onclick=()=>insert(course.slides[n])
$('add').onclick=()=>{
 const type=$('type').value
 if(type==='number'||type==='scale')return insert({type:'chart',sliderMode:type,sliderUnit:'',title:'新調查',sub:'拖曳選擇後送出',note:'',chapter:course.slides[n].chapter||'',seconds:60,untimed:true,pollMode:'phone',pollDisplay:'closed',items:type==='number'?Poll.numericItems(0,100,1):['很少','偶爾','有時','經常','總是']})
 if(type==='team')return insert({type,chapter:course.slides[n].chapter||'',seconds:60,title:'分組任務',sub:'請查看所屬組別的情報。',briefs:{},note:''})
 if(type==='plain')return insert({type,chapter:course.slides[n].chapter||'',seconds:60,title:'新投影片',sub:'',note:'',columns:0,blocks:[{heading:'',text:''},{heading:'',text:''}]})
 if(['cloud','ideas','qa'].includes(type))return insert({type,chapter:course.slides[n].chapter||'',seconds:120,title:{cloud:'想到院前救護，你會想到哪些關鍵字？',ideas:'哪一次交班讓你印象深刻？',qa:'你還想問什麼？'}[type],sub:type==='cloud'?'每次送出一個關鍵字。':'請勿輸入可辨識病人的資訊。',note:'',limit:type==='cloud'?3:1,maxChars:type==='cloud'?20:150,named:false,delayed:false})
 insert({...base.slides.find(s=>s.type===$('type').value),chapter:course.slides[n].chapter||'',title:'新投影片',note:''})}
$('remove').onclick=()=>{if(course.slides.length>1&&confirm('刪除此頁？')){course.slides.splice(n,1);n=Math.max(0,n-1);paint()}}
$('restore').onclick=()=>{if(confirm('以原始課程覆蓋草稿？')){course=clone(base);n=0;paint()}}
$('importBtn').onclick=()=>$('file').click()
$('file').onchange=async e=>{try{let c=JSON.parse(await e.target.files[0].text());validate(c);if(confirm('使用匯入課程取代草稿？')){course=c;previous=null;n=0;paint()}}catch(e){alert(e.message)}e.target.value=''}
$('download').onclick=()=>{try{validate(course);let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(course,null,2)],{type:'application/json'}));a.download='course.json';a.click()}catch(e){alert(e.message)}}
$('publish').hidden=!key
$('publish').onclick=async()=>{try{validate(course);if(!confirm('將教材發布為新教室？原教室紀錄將保留。'))return
 const {create}=await import('./cloud.js');location.href='live.html?mode=host&room='+await create(course,0)
 }catch(e){alert(e.message)}}
;(async()=>{
 base=window.sample||await(await fetch('course.json')).json()
 if(key)$('back').href='live.html?mode=host&room='+key
 if(book){
 try{
 lib=await import('./library.js');await lib.init();record=await lib.read(book);local=lib.isLocal(book)
 course=JSON.parse(record.payload);$('back').href='library.html';$('storage').textContent=saved()+'教材自動儲存。'
 $('publish').hidden=!lib.uid
 }catch(e){$('status').textContent=e.message;$('form').textContent='請回教材庫重新開啟。';return}
 }else course=JSON.parse(localStorage.emsDraft||'null')
 if(!course&&key){const {get,at,login}=await import('./cloud.js');await login();course=(await get(at('rooms/'+key+'/course'))).val()}
 course??=clone(base);for(let k in types)$('type').add(new Option(types[k],k));$('type').add(new Option('數值拉桿','number'));$('type').add(new Option('分級拉桿','scale'));paint()
})()

function htmlFor(c,preview=false){
 return window.pack.replace('/*DATA*/',()=>JSON.stringify(c).replaceAll('<','\\u003c')).replace('/*MODE*/',preview?'true':'false')
}
if(window.pack){
 $('back').hidden=true
 let b=document.createElement('button');b.textContent='匯出離線簡報';b.className='hot'
 b.onclick=()=>{try{validate(course);let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([htmlFor({...course,appearance:course.appearance||EMSLook.preferences(),id:course.id+'-'+Date.now()})],{type:'text/html'}));a.download='EMS-Class.html';a.click()}catch(e){alert(e.message)}}
 $('download').after(b)
}
