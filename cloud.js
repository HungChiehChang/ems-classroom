import {initializeApp} from './sdk/app.js'
import {getAuth,signInAnonymously,signInWithEmailAndPassword,signOut} from './sdk/auth.js'
import {getDatabase,ref,get,set,update,onValue,push,remove} from './sdk/database.js'
export {signInWithEmailAndPassword,signOut,get,set,update,onValue,push,remove}
export const app=window.firebaseConfig&&initializeApp(window.firebaseConfig),auth=app&&getAuth(app),db=app&&getDatabase(app),at=p=>ref(db,p)
export async function login(anon=false){
 await auth.authStateReady()
 if(!auth.currentUser&&anon)await signInAnonymously(auth)
 return auth.currentUser?.uid
}
export function view(course,page=0,step=0,round=0){
 let {note,answer,why,paths,briefs,typeCache,...slide}=course.slides[page]
 // Private answer feedback uses the same per-message limit as classroom responses.
 if((slide.type==='sort'?slide.sortReveal:slide.choiceReveal)==='self')slide.maxChars=300
 if(slide.type==='chart'&&(slide.sliderMode||Poll.config(slide).other>=0)){
 // A text poll is a private ideas response, with the option and optional note in one submission.
 slide={...slide,type:'ideas',poll:true,delayed:true,limit:slide.pollMode==='manual'?0:5,maxChars:220}
 }
 // Late arrivals see the entry instructions even after the instructor advances.
 const joinGuide=course.slides.find(s=>s.type==='join')?.sub||''
 return {joinGuide,appearance:{...(course.appearance||EMSLook.original()),modified:course.modified||''},chapterLabel:EMSLook.chapter(course.slides,page),timer:course.timer??true,page,step,round,show:false,left:slide.untimed?0:slide.seconds,until:0,slide,total:course.slides.length,courseName:course.name}
}
export async function create(course,groups){
 if(course?.slides)course={...course,slides:course.slides.map(({typeCache,...page})=>page)}
 if(course&&!course.appearance)course={...course,appearance:EMSLook.preferences()}
 if(!course?.slides?.length||JSON.stringify(course).length>700000)throw Error('請選擇有效課程')
 const uid=await login(),id=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000)
 await set(at('rooms/'+id),{owner:uid,course,groups,view:view(course),created:Date.now()})
 try{await (await import('./library.js')).remember(id,course,uid)}catch{}
 localStorage.myRooms=JSON.stringify([id,...JSON.parse(localStorage.myRooms||'[]')].slice(0,20))
 return id
}
