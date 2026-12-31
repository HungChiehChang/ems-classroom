;(()=>{
const defaultText='台灣急診醫學會EMS委員會',localKey='ems.appearance.v1'
const defaults={kind:'ems',footer:defaultText}
const original=()=>({...defaults})
function preferences(){
 try{return {...defaults,...JSON.parse(localStorage.getItem(localKey)||'{}')}}catch{return original()}
}
let background='',bar=document.createElement('div')
bar.className='signature'
const deck=document.querySelector('article')
;(deck||document.body).append(bar)
function apply(theme){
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
 bar.textContent=foot;bar.classList.toggle("long",foot.length>30);bar.classList.toggle('official',foot===defaultText)
 bar.hidden=!foot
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
 box.innerHTML='<label>背景樣式<select class="pattern"><option value=ems>EMS 醫療圖案</option><option value=plain>純白</option><option value=mist>淡藍漸層</option><option value=grid>淺色方格</option><option value=photo>自訂圖片</option></select></label><input class=picker type=file accept="image/jpeg,image/png,image/webp" hidden><button type=button class=choose>上傳背景圖片</button><p class=help>JPG、PNG、WebP，建議 16:9。圖片會自動縮小並淡化，請勿使用含個資的圖片。</p><label>頁尾文字<input class=byline maxlength=60 placeholder="留白可隱藏署名"></label><div class=choices><button type=button class=resetLook>還原預設</button><button type=button class=copyLook>套用本機外觀</button></div><p role=status class=lookStatus></p>'
 const find=x=>box.querySelector('.'+x),sel=find('pattern'),picker=find('picker'),by=find('byline'),status=find('lookStatus')
 find('copyLook').hidden=local
 function sync(){sel.value=t.kind;by.value=t.footer}
 function commit(){status.textContent='';let v={kind:t.kind,footer:t.footer};if(t.kind==='photo')v.image=t.image;change(v)}
 function reset(v){t={...v};sync();commit()}
 find('resetLook').onclick=()=>reset(original());find('copyLook').onclick=()=>reset(preferences())
 sel.onchange=()=>{if(sel.value==='photo'&&!t.image){sel.value=t.kind;picker.click();return}t.kind=sel.value;commit()}
 find('choose').onclick=()=>picker.click()
 picker.onchange=async()=>{
 if(!picker.files.length)return
 status.textContent='正在準備圖片…'
 try{const image=await resize(picker.files[0]);t.image=image;t.kind='photo';sel.value='photo';commit()}catch(e){status.textContent=e.message}finally{picker.value=''}
 }
 by.oninput=()=>{t.footer=by.value;commit()}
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
function picture(s){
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
window.EMSLook={resize,picture,apply,preferences,controls,original}
apply(preferences())
})()
