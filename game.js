'use strict'
const $=s=>document.querySelector(s)
const R=Reef, board=$('#board'), modal=$('dialog')
const audio=ReefAudio
const key='pressureMatch.reef.v1'
const today=()=>{let d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
const fmt=n=>n.toLocaleString('en-US')
const time=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
let data={records:{},best:0,daily:{},games:{},active:'trip',prefs:{night:false,motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,labels:false}}
let stored=true
try{
  const previous=JSON.parse(localStorage.getItem(key))
  if(previous && valid(previous))data=previous
  else data.best=Number(localStorage.getItem('pressureMatchHighScore'))||0
}catch{stored=false}
let s=data.games[data.active]||R.create(),busy=false,selected=null,tool=-1,cursor=0
let page=0,screen='',start=null,timer
function save(){
  data.active=s.mode;data.games[s.mode]=s
  try{localStorage.setItem(key,JSON.stringify(data));stored=true}catch{stored=false}
}
function message(txt,ms=1700){
  clearTimeout(timer)
  $('#message').textContent=txt
  timer=setTimeout(()=>$('#message').textContent='',ms)
}
function name(v){
  return v===-1?'Shell':v===20?'Prism':R.names[R.color(v)]+['',' row jet',' column jet',' bomb'][R.power(v)]
}
const art=(id,cls='')=>'<img draggable="false" alt="" class="'+cls+'" src="assets/'+id+'.png">'
const tiles=['ruby','blue','green','star','purple']
const toolArt=['hammer','whirl','vent','hint']
const toolNames=['Hammer','Shuffle','Vent','Hint']
const toolTips=['Break one tile','Shuffle the board','Release 40% pressure','Reveal a possible swap']
const icon=(d)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>'
$('#map').innerHTML=icon('<path d="M2 5l6-3 8 3 6-3v17l-6 3-8-3-6 3zM8 2v17m8-14v17"/>')+'Map'
$('#pause').innerHTML=icon('<path stroke-width="5.5" d="M7.5 5v14m9-14v14"/>')
$('h1').innerHTML='<img src="assets/title.png" alt="Pressure Match">'
$('#gauge').innerHTML=art('gauge')
$('#bubbles').innerHTML=Array.from({length:23},(_,i)=>'<i style="left:'+((i*59)%100)+'%;--d:'+(6+(i*43)%21)+'px;animation-delay:-'+i*2.1+'s;animation-duration:'+(12+i%8)+'s"></i>').join('')
function gem(v){
  const c=R.color(v), type=R.power(v)
  return '<span class="gem g'+v+'">'+art(v===-1?'shell':v===20?'prism':tiles[c])+
   (c>=0?'<em>'+(c+1)+'</em>':'')+
   (type===1||type===2?'<i class="jet jet'+type+'"></i>':type===3?art('bomb','miniBomb'):'')+'</span>'
}
const cells=R.ids.map(i=>{
  const el=document.createElement('button')
  el.className='cell'
  el.onclick=ev=>{if(ev.detail===0)choose(i)}
  board.append(el)
  return el
})
function draw(state=s){
  const region=s.mode==='daily'?3+Number(s.day.replaceAll('-',''))%3:Math.floor((s.level-1)/10)
  const background=['reef','glacier','garden','trench','cavern','atoll'][region]
  if($('#scene').dataset.zone!==background){
    $('#scene').dataset.zone=background
    $('#scene').style.backgroundImage='url("assets/'+background+'.webp")'
  }
  cells.forEach((el,i)=>{
    const v=state.board[i]
    el.innerHTML=gem(v)
    el.className='cell'+(i===selected?' selected':'')+(state.ice[i]?' ice ice'+state.ice[i]:'')
    el.tabIndex=i===cursor?0:-1
    el.setAttribute('aria-label','Row '+((i>>3)+1)+', column '+(i%8+1)+', '+name(v)+(state.ice[i]?', ice '+state.ice[i]:''))
    el.setAttribute('aria-pressed',i===selected)
  })
  hud(state)
}
function hud(state=s){
  const run=s.mode==='survival', p=Math.min(100,state.pressure)
  $('#level').textContent=run?'Survival':s.mode==='daily'?'Daily dive':'Level '+s.level
  $('#moves').textContent=run?s.moves:s.limit-s.moves
  $('#score').textContent=fmt(state.score)
  $('#percent').textContent=p+'%'
  $('.track i').style.width=p+'%'
  $('.track').setAttribute('aria-valuenow',p)
  $('#pressure').classList.toggle('danger',p>=78)
  $('#goalLabel').textContent=run?'Personal best':'Goals'
  $('#goals').innerHTML=run?'<strong>'+fmt(Math.max(data.best,s.score))+'</strong>':s.goals.map(g=>{
    const pic=Number.isInteger(g.id)?gem(g.id):art(g.id==='special'?'prism':g.id==='score'?'star':g.id)
    const desc=Number.isInteger(g.id)?R.names[g.id]:g.id==='special'?'Create special gems':g.id==='score'?'Points':g.id==='ice'?'Ice layers':'Shells'
    return '<div title="'+desc+' remaining" aria-label="'+desc+' remaining '+g.left+'" class="'+(g.left===0?'done':'')+'">'+pic+'<b>'+(g.left?fmt(g.left):'✓')+'</b></div>'
  }).join('')
  $('#stars').innerHTML=run?'<span id="clock">'+time(s.elapsed)+'</span>':starMeter(state.score)
  document.querySelectorAll('[data-tool]').forEach((btn,i)=>{
    btn.classList.toggle('armed',i===tool)
    btn.disabled=i<3&&!s.stock[i]
    if(i<3)btn.querySelector('b').textContent=s.stock[i]
    btn.setAttribute('aria-label',toolNames[i]+(i<3?', '+s.stock[i]+' left':'')+'. '+toolTips[i])
  })
}
function starMeter(score){
  const goals=s.thresholds
  const progress=score<goals[1]?score/goals[1]*50:50+50*(score-goals[1])/(goals[2]-goals[1])
  return '<div class="starLine" title="Finish for one star. Two at '+fmt(goals[1])+', three at '+fmt(goals[2])+'"><i style="width:'+Math.min(100,progress)+'%"></i></div>'+
   goals.map((t,i)=>art('star',(i===0?s.status==='won':score>=t)?'lit':'dim')).join('')
}
$('aside').innerHTML=toolNames.map((n,i)=>'<button data-tool="'+i+'" title="'+toolTips[i]+'"><span>'+art(toolArt[i])+(i<3?'<b></b>':'')+'</span>'+n+'</button>').join('')
function clearSelection(){selected=null;tool=-1;draw()}
function choose(i){
  if(busy||modal.open||s.status!=='playing')return
  if(tool===0)return turn(i,null,0)
  if(s.board[i]===-1){audio.cue('reject');message('Match beside a shell to break it');return}
  if(selected!=null&&R.near(selected,i))return turn(selected,i)
  audio.cue(selected===i?'drop':'pick',{pan:(i%8-3.5)*.1,note:[0,2,4,7,9][Math.max(0,R.color(s.board[i]))]-4})
  cursor=i;selected=i===selected?null:i;draw()
}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
function animateMove(i,j,d=160){
  const el=cells[i],width=el.offsetWidth
  el.animate([{transform:'translate('+((j%8-i%8)*width)+'px,'+(((j>>3)-(i>>3))*width)+'px)'},{transform:'none'}],{duration:d,easing:'ease-out'})
}
function scatter(el){
  if(!data.prefs.motion)return
  for(let k=0;k<6;k++){
    const dot=document.createElement('i'), angle=k*Math.PI/3
    dot.className='spark';el.append(dot)
    dot.animate([{opacity:1},{transform:'translate('+Math.cos(angle)*45+'px,'+Math.sin(angle)*45+'px) scale(.2)',opacity:0}],{duration:210,easing:'ease-out'})
  }
}
async function turn(a,b,t=-1){
  if(busy||modal.open||s.status!=='playing')return
  busy=true
  const oldPressure=s.pressure, goalsBefore=s.goals.filter(g=>g.left>0).length
  const frames=R.play(s,a,b,t), motion=data.prefs.motion
  tool=-1;selected=null;message('')
  if(!frames){
    audio.cue('reject');draw()
    if(t===2)message('Pressure is already zero')
    else if(t<0&&motion){
      for(const [i,j] of [[a,b],[b,a]])cells[i].animate([{transform:'none'},{transform:'translate('+((j%8-i%8)*85)+'%,'+(((j>>3)-(i>>3))*85)+'%)'},{transform:'none'}],240)
      await wait(245)
    }
    busy=false;return
  }
  if(!motion)audio.stop()
  let delay=0, chainStep=0
  if(t===0)audio.cue('hammer',{pan:(a%8-3.5)*.1})
  for(const frame of frames){
    const {kind}=frame
    draw(frame)
    // Animated turns follow the board. Instant turns get a compact audio timeline.
    const at=motion?0:delay
    if(kind==='swap'){
      audio.cue('swap',{pan:(b%8-3.5)*.1})
      if(!motion)delay=.085
    }else if(kind==='clear'&&at<1.18){
      chainStep=frame.cascade-1
      audio.clear(frame,at,t===0&&frame.cascade===1)
    }else if(kind==='fall'&&at<1.18){
      const power=Math.max(0,...frame.made.map(R.power))
      if(power)audio.cue('create',{at:at+(motion?0:.06),note:[0,0,2,5,7][power],level:.84})
      else if(frame.drops.length)audio.cue('fall',{at:at+(motion ? .065 : .08),note:Math.min(5,chainStep),level:motion?1:.64})
      if(!motion)delay+=.19
    }else if(kind==='bonus')audio.cue('bonus',{at})
    else if(kind==='vent')audio.cue('vent')
    else if(kind==='mix')audio.cue('shuffle',{at})
    if(kind==='swap'&&motion){
      animateMove(a,b);animateMove(b,a);await wait(165)
    } else if(kind==='clear'){
      if(frame.cascade>1)message('Cascade ×'+frame.cascade+'   +'+fmt(frame.points),850)
      else if(frame.bursts.length)message('Blast!   +'+fmt(frame.points),900)
      if(motion){
        if(frame.cascade===1&&!frame.bursts.length){
          const origin=cells[frame.hit[Math.floor(frame.hit.length/2)]]
          const points=document.createElement('b')
          points.className='points'
          points.textContent='+'+fmt(frame.points)
          points.style.left=(origin.offsetLeft+origin.clientWidth/2)+'px'
          points.style.top=(origin.offsetTop+origin.clientHeight/2)+'px'
          board.append(points)
          setTimeout(()=>points.remove(),640)
        }
        for(const i of frame.hit){
          cells[i].firstChild.animate([{transform:'scale(1)'},{transform:'scale(1.18)',offset:.3},{transform:'scale(0)',opacity:0}],{duration:205,fill:'forwards'})
          scatter(cells[i])
        }
        await wait(210)
      }
    }else if(kind==='fall'){
      if(frame.made.length)message(({1:'Row jet',2:'Column jet',3:'Bomb',4:'Prism'})[R.power(frame.made[0])]+' created!',1050)
      if(motion){
        for(const [i,d,newGem] of frame.drops){
          cells[i].firstChild.animate([{transform:'translateY(-'+d*110+'%)',opacity:newGem?0:1},{opacity:1,offset:.65,transform:'translateY(4%)'},{transform:'none'}],{duration:270,easing:'ease-out'})
        }
        await wait(270)
      }
    }else if(kind==='bonus')message('Board break!  +1,000')
    else if(kind==='vent')message('Pressure released')
    else if(kind==='mix'){
      message(frame.auto?'No moves! Shuffled  +25%':'Shuffled')
      if(motion)board.animate([{opacity:.4,transform:'scale(.96)'},{opacity:1,transform:'none'}],280)
    }
  }
  if(s.status!=='playing')audio.cue(s.status==='won'?'win':'loss',{at:delay+.09})
  else if(oldPressure<78&&s.pressure>=78)audio.cue('danger',{at:delay+.035})
  else if(s.goals.filter(g=>g.left>0).length<goalsBefore)audio.cue('goal',{at:delay+.05})
  busy=false;finish()
}
function finish(){
  if(s.mode==='survival')data.best=Math.max(data.best,s.score)
  if(s.status==='won'){
    const book=s.mode==='daily'?data.daily:data.records, id=s.mode==='daily'?s.day:s.level
    const prev=book[id]||{}
    book[id]={score:Math.max(prev.score||0,s.score),stars:Math.max(prev.stars||0,s.earned)}
  }
  draw();save()
  if(s.status!=='playing')result()
}
function fresh(mode=s.mode,n=s.level){
  s=mode==='daily'?R.create(mode,1,Number(today().replaceAll('-','')),today()):R.create(mode,n)
  modal.close();audio.focus(false);audio.stop();audio.cue('start');clearSelection();save()
}
board.onpointerdown=e=>{
  if(e.button!==0||busy||modal.open)return
  let i=cells.indexOf(e.target.closest('.cell'))
  if(i<0)return
  start={i,x:e.clientX,y:e.clientY,id:e.pointerId}
  board.setPointerCapture(e.pointerId)
}
board.onpointercancel=()=>start=null
board.onpointerup=e=>{
  if(!start||e.pointerId!==start.id)return
  const {x,y,i}=start;start=null
  const dx=e.clientX-x,dy=e.clientY-y
  if(Math.max(Math.abs(dx),Math.abs(dy))<board.clientWidth/28||tool===0)return choose(i)
  const j=i+(Math.abs(dx)>Math.abs(dy)?Math.sign(dx):8*Math.sign(dy))
  if(j>=0&&j<64&&R.near(i,j))turn(i,j)
}
$('aside').onclick=e=>{
  const btn=e.target.closest('button')
  if(!btn||busy||modal.open)return
  const t=Number(btn.dataset.tool)
  if(t===3){
    audio.cue('hint');clearSelection()
    const options=R.moves(s.board)
    const pair=options[Math.floor(Math.random()*options.length)]
    for(const i of pair)cells[i].classList.add('suggested')
    message('Swap the two highlighted gems')
  }else if(t===0 && s.stock[0]){
    audio.cue(tool===0?'drop':'pick',{note:-6});tool=tool===0?-1:0;selected=null;draw();message(tool===0?'Tap a tile to smash it':'Hammer put away')
  }else if(s.stock[t])turn(null,null,t)
}
const btn=(action,label,cls='')=>'<button class="'+cls+'" data-action="'+action+'">'+label+'</button>'
const totalStars=()=>Object.values(data.records).reduce((n,r)=>n+r.stars,0)
const unlocked=()=>Math.min(60,Object.keys(data.records).length+1)
function show(id,title,html){
  if(busy)return
  audio.focus(id!=='soundPanel')
  if(id!=='result'){
    audio.stop()
    audio.cue(id==='pauseDialog'?'pause':modal.open?'tick':'open')
  }
  message('');start=null;screen=id
  modal.className=id
  modal.innerHTML=(id==='result'?'':btn('close','×','close'))+'<h2 id="dialogTitle">'+title+'</h2>'+html
  if(!modal.open)modal.showModal()
  modal.scrollTop=0
  if($('.close'))$('.close').setAttribute('aria-label','Close')
  ;(modal.querySelector('.primary')||modal.querySelector('button'))?.focus({preventScroll:true})
}
function close(){
  if(s.status!=='playing')return result()
  audio.stop();audio.focus(false);audio.cue(screen==='pauseDialog'||screen==='soundPanel'?'resume':'close')
  modal.close();screen='';cells[cursor].focus({preventScroll:true})
}
function stats(){
  return '<div class="summary">'+[['Score',fmt(s.score)],['Moves',s.moves],['Time',time(s.elapsed)],['Matches',s.matches],['Best chain',s.largest],['Shuffles',s.reshuffles]].map(([a,b])=>'<div><small>'+a+'</small>'+b+'</div>').join('')+'</div>'
}
function rating(n){
  return '<div class="rating">'+[1,2,3].map(i=>art('star',i<=n?'lit':'dim')).join('')+'</div>'
}
function result(){
  const won=s.status==='won',trip=s.mode==='trip',run=s.mode==='survival',last=trip&&s.level===60
  let title=won?(last?'Dive complete!':trip?'Level complete!':'Daily complete!'):run?'Dive over':s.status==='empty'?'Out of moves':'Pressure limit'
  let subtitle=won?(last?'All 60 levels cleared · '+totalStars()+' / 180 stars':trip?'Level '+s.level+' · Best '+fmt(data.records[s.level].score):s.day+' · Best '+fmt(data.daily[s.day].score)):run?'100% pressure · Best '+fmt(data.best):s.status==='empty'?'Finish your goals before the last move.':'Make longer matches to release pressure.'
  show('result',title,art(won?'treasure':'sad','character')+(won?rating(s.earned):'')+'<p>'+subtitle+'</p>'+stats()+
    '<div class="actions">'+(won&&trip&&!last?btn('next','Next level','primary'):btn('retry',won?'Play again':'Try again','primary'))+
    (won&&trip&&!last?btn('retry','Replay'):'')+btn('map','Map & modes')+'</div>')
}
function map(p=page){
  page=Math.min(5,Math.max(0,p))
  const current=data.games.trip
  const markers=Array.from({length:10},(_,i)=>{
    const n=page*10+i+1,r=data.records[n],lock=n>unlocked(),active=n===current?.level&&current.status==='playing'
    const x=[11,30,50,70,89,89,70,50,30,11][i]
    const y=[73,63,72,63,73,25,16,25,16,25][i]
    return '<button class="node '+(active?'here ':n===unlocked()&&!r?'nextNode ':'')+(r?'passed':'')+'" style="left:'+x+'%;top:'+y+'%" data-action="level-'+n+'" '+(lock?'disabled':'')+' aria-label="Level '+n+(lock?', locked':active?', resume':r?', '+r.stars+' stars':'')+'" title="'+(active?'Resume':r?'Best '+fmt(r.score):'Level '+n)+'">'+n+(lock?icon('<rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3"/>'):r?rating(r.stars):'')+'</button>'
  }).join('')
  const daily=data.daily[today()]
  show('mapDialog','Level map',
    '<div class="chapter">'+(page?btn('previous','‹'):'<span></span>')+'<div><small>Reef '+(page+1)+' of 6</small>'+R.regions[page]+'</div>'+(page<5?btn('forward','›'):'<span></span>')+'</div>'+
    '<div class="atlas" style="--hue:'+page*17+'deg"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M11 73 Q30 56 50 72 Q70 54 89 73 Q98 50 89 25 Q70 8 50 25 Q30 8 11 25" stroke="#fff8c0" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round" vector-effect="non-scaling-stroke" fill="none"/></svg>'+markers+'</div>'+
    '<div class="mapStats">'+art('star')+totalStars()+' / 180 <span>·</span> '+Object.keys(data.records).length+' / 60 cleared</div>'+
    '<div class="modes">'+btn('daily',art('treasure')+'<span>Daily dive<small>'+(daily?'Best '+fmt(daily.score):data.games.daily?.day===today()&&data.games.daily.status==='playing'?'Resume today’s dive':'New board each day')+'</small></span>')+
    btn('survival',art('puff')+'<span>Survival<small>'+(data.games.survival?.status==='playing'?'Resume run':data.best?'Best '+fmt(data.best):'Endless moves')+'</small></span>')+'</div>')
}
function pause(){
  show('pauseDialog','Paused','<p>'+(s.mode==='trip'?R.regions[Math.floor((s.level-1)/10)]+' · Level '+s.level:s.mode==='daily'?'Daily dive · '+s.day:'Survival · Best '+fmt(data.best))+'</p>'+
    stats()+'<div class="actions">'+btn('close','Resume','primary')+btn('restart','Restart')+btn('map','Map & modes')+btn('options','Settings')+btn('help','How to play')+btn('sound','Sound')+'</div>')
}
function applyPrefs(){
  document.body.classList.toggle('night',data.prefs.night)
  document.body.classList.toggle('still',!data.prefs.motion)
  document.body.classList.toggle('numbers',data.prefs.labels)
}
function options(){
  show('options','Settings','<div class="settings">'+[['night','Night mode'],['motion','Animations'],['labels','Number gems']].map(([k,n])=>'<button data-action="set-'+k+'" aria-pressed="'+data.prefs[k]+'">'+n+'<b>'+(data.prefs[k]?'On':'Off')+'</b></button>').join('')+'</div><p>'+(stored?'Progress saves in this browser.':'Storage unavailable. Export before leaving.')+'</p><div class="actions">'+btn('backup','Export save')+btn('restore','Import save')+btn('pause','Back','primary')+'</div>')
}
function help(){
  const rule=(pic,txt)=>'<li>'+pic+'<div>'+txt+'</div></li>'
  show('helpDialog','How to play',
   '<div class="guide"><p>Drag or tap two neighbors to swap. Match at least three in a row or column. Clear the goals before you run out of moves or reach 100% pressure.</p>'+
   '<h3>Pressure</h3><p>Each swap adds '+R.gain(s)+'% right now. Matches of 3, 4 or 5+ relieve 5%, 10% or 18%. Each cascade adds another 8% of relief per chain step. A dead board reshuffles for +25%.</p>'+
   '<h3>Special gems</h3><ul>'+rule(gem(5),'Match four for a jet. Match it again to clear its row or column.')+
   rule(gem(17),'Make a T or L for a bomb. Match it to clear a 3 × 3 area.')+
   rule(gem(20),'Match five in a line for a prism. Swap it with a color to clear all of that color. A prism goal counts any special you create.')+
   '</ul><p>Swap two specials for a bigger blast. Two prisms clear the entire board.</p><h3>Reef obstacles</h3><ul>'+
   rule(art('ice'),'Clear gems on ice to remove one layer. Double ice takes two hits.')+
   rule(art('shell'),'Shells stay put. Match beside one or hit it with a blast.')+
   '</ul><h3>Boosters</h3><ul>'+toolNames.map((n,i)=>rule(art(toolArt[i]),'<b>'+n+'</b> · '+toolTips[i]+'.')).join('')+
   '</ul><p>Boosters refill every attempt and cost no moves. Hints are unlimited.</p><h3>Modes & stars</h3><p>Finish a level for one star. Earn more by scoring points.'+(s.thresholds?' This board awards two at '+fmt(s.thresholds[1])+' and three at '+fmt(s.thresholds[2])+'.':'')+' A gold star goal counts points. Clear 24 gems in one turn for 1,000 extra.</p>'+
   '<p>Use Map for the campaign, a daily board or Survival. In Survival the pressure cost rises with your score. Play until the gauge fills.</p><h3>Keyboard</h3><p>Arrow keys move the cursor. Space or Enter selects. H gives a hint. M toggles sound. Pause and choose Sound for volume, reef ambience and previews. Escape cancels a selection or pauses.</p></div>'+btn('close','Got it','primary'))
}
function requestLevel(n){
  if(n>unlocked())return
  const saved=data.games.trip
  if(saved?.level===n&&saved.status==='playing')return resume('trip')
  if(saved?.status==='playing'&&(saved.moves||saved.used)){
    show('confirm','Play level '+n+'?','<p>This replaces your current attempt on level '+saved.level+'. Completed levels and stars are safe.</p>'+btn('start-'+n,'Play level '+n,'primary')+btn('map','Back'))
  }else fresh('trip',n)
}
function resume(mode){
  const g=data.games[mode]
  if(g?.status==='playing'&&(mode!=='daily'||g.day===today())){
    s=g;modal.close();audio.focus(false);audio.stop();audio.cue('resume');clearSelection();save()
  }else fresh(mode,1)
}
function dispatch(action){
  let [what,id]=action.split('-')
  switch(what){
    case 'sound':return soundPanel()
    case 'mute':return toggleMute()
    case 'reef':audio.set({reef:!audio.prefs.reef});updateSound();return
    case 'hear':audio.preview(id);return
    case 'close':return close()
    case 'level':return requestLevel(+id)
    case 'start':return fresh('trip',+id)
    case 'daily':case 'survival':return resume(what)
    case 'map':return map(Math.floor(((data.games.trip?.level||unlocked())-1)/10))
    case 'previous':return map(page-1)
    case 'forward':return map(page+1)
    case 'next':return fresh('trip',s.level+1)
    case 'retry':return fresh()
    case 'restart':return show('confirm','Restart dive?','<p>Your current attempt will be replaced.</p>'+btn('retry','Restart','primary')+btn('pause','Cancel'))
    case 'pause':return pause()
    case 'options':return options()
    case 'help':return help()
    case 'set':data.prefs[id]=!data.prefs[id];applyPrefs();save();options();modal.querySelector('[data-action="'+action+'"]').focus();return
    case 'backup':{
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
      a.download='PressureMatch-'+today()+'.json';a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),1000);return
    }
    case 'restore':$('#import').click();return
    case 'replace':data=pending;s=data.games[data.active];pending=null;applyPrefs();clearSelection();save();close();return
  }
}
let pending=null
function valid(d){
  const int=(x,max=1e10)=>Number.isInteger(x)&&x>=0&&x<=max
  const modes=['trip','survival','daily']
  if(!d||!modes.includes(d.active)||!d.games[d.active]||!int(d.best))return false
  if(!['night','motion','labels'].every(k=>typeof d.prefs[k]==='boolean'))return false
  for(const [i,book] of [d.records,d.daily].entries()){
    if(!Object.entries(book).every(([k,v])=>(i?/^\d{4}-\d\d-\d\d$/.test(k):int(+k,60)&&+k>0)&&int(v.score)&&int(v.stars,3)))return false
  }
  for(const [mode,g] of Object.entries(d.games)){
    if(!modes.includes(mode)||mode!==g.mode||!int(g.level,60)||!g.level||!['playing','won','empty','pressure'].includes(g.status))return false
    if(mode==='daily'&&!/^\d{4}-\d\d-\d\d$/.test(g.day))return false
    if(!['score','seed','moves','elapsed','limit','pressure','matches','largest','cascades','reshuffles','used','earned'].every(k=>int(g[k])))return false
    if(g.board.length!==64||g.board.filter(v=>v===-1).length>12||!g.board.every(v=>int(v,20)||v===-1)||!R.moves(g.board,true).length||R.findMatches(g.board).length)return false
    if(g.ice.length!==64||!g.ice.every(v=>int(v,2))||g.stock.length!==3||!g.stock.every(v=>int(v,2)))return false
    if(mode!=='survival'&&(!g.thresholds.every(v=>int(v))||g.thresholds.length!==3))return false
    if(g.status==='won' && !(mode==='trip'?d.records[g.level]:d.daily[g.day]))return false
    if(g.goals.length>3||!g.goals.every(t=>(int(t.id,4)||['score','ice','special','shell'].includes(t.id))&&int(t.total)&&int(t.left,t.total)))return false
  }
  return true
}
$('#import').onchange=async e=>{
  const file=e.target.files[0];if(!file)return
  e.target.value=''
  try{
    if(file.size>2e6)throw Error()
    pending=JSON.parse(await file.text())
    if(!valid(pending))throw Error()
    show('confirm','Restore progress?','<p>This replaces all local progress with your imported save.</p>'+btn('replace','Restore','primary')+btn('options','Cancel'))
  }catch{pending=null;show('confirm','Invalid save','<p>Choose a Pressure Match save file. Your progress is unchanged.</p>'+btn('options','Back','primary'))}
}
function updateSound(){
  const {muted,volume,reef}=audio.prefs
  const label=muted?'Unmute sound':'Mute sound'
  $('#mute').innerHTML=icon('<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/>'+(muted?'<path d="M16 9l6 6m0-6l-6 6"/>':'<path d="M16 8q4 4 0 8m3-11q6 7 0 14"/>'))
  $('#mute').setAttribute('aria-label',label)
  $('#mute').title=label+' (M)'
  if(!$('#volume'))return
  $('#volume').value=muted?0:volume
  $('#loudness').value=(muted?0:volume)+'%'
  $('[data-action="mute"]').textContent=muted?'Sound off':'Sound on'
  $('[data-action="mute"]').setAttribute('aria-pressed',!muted)
  $('[data-action="reef"]').textContent='Reef ambience '+(reef?'on':'off')
  $('[data-action="reef"]').setAttribute('aria-pressed',reef)
  for(const b of modal.querySelectorAll('[data-action^="hear-"]'))b.disabled=muted
}
function toggleMute(){
  audio.set({muted:!audio.prefs.muted})
  updateSound()
  if(!audio.prefs.muted)audio.cue('pick')
}
function soundPanel(){
  const samples={pick:'Select',swap:'Swap',reject:'No match',match:'Match',chain:'Cascade',fall:'Refill',ice:'Ice',shell:'Shell',create:'Special',jet:'Jet',bomb:'Bomb',prism:'Prism',hammer:'Hammer',shuffle:'Shuffle',vent:'Vent',hint:'Hint',danger:'Pressure',goal:'Goal',bonus:'Bonus',start:'Start',win:'Win',loss:'Loss'}
  show('soundPanel','Sound',
    '<label for="volume">Volume <output id="loudness"></output></label><input id="volume" type="range" min="0" max="100">'+
    '<div class="audioSwitches">'+btn('mute','Sound')+btn('reef','Reef ambience')+'</div>'+
    '<h3>Preview sounds</h3><div class="samples">'+Object.entries(samples).map(([id,name])=>btn('hear-'+id,name)).join('')+
    '</div>'+btn('close','Resume','primary')+btn('pause','Back'))
  updateSound()
  $('#volume').oninput=e=>{
    const volume=Number(e.target.value)
    audio.set(volume?{volume,muted:false}:{muted:true})
    updateSound()
  }
  $('#volume').onchange=()=>audio.cue('pick')
}
$('#mute').onclick=toggleMute
updateSound()
modal.onclick=e=>{const b=e.target.closest('[data-action]');if(b)dispatch(b.dataset.action)}
modal.oncancel=e=>{e.preventDefault();close()}
$('#map').onclick=()=>dispatch('map')
$('#pause').onclick=pause
$('#help').onclick=help
document.addEventListener('keydown',e=>{
  if(e.key.toLowerCase()==='m'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.repeat){toggleMute();return}
  if(modal.open||busy||e.ctrlKey||e.metaKey||e.altKey)return
  if(e.key==='Escape'){
    if(tool>=0||selected!=null||$('.suggested')){audio.cue('drop');clearSelection()}
    else pause()
  } else if(e.key.toLowerCase()==='h')$('[data-tool="3"]').click()
  else if(e.key.startsWith('Arrow')){
    e.preventDefault()
    const d={ArrowUp:-8,ArrowDown:8,ArrowLeft:-1,ArrowRight:1}[e.key]
    const j=cursor+d
    if(j>=0&&j<64&&R.near(cursor,j)){
      cells[cursor].tabIndex=-1;cursor=j;cells[j].tabIndex=0;cells[j].focus({preventScroll:true})
    }
  }
})
setInterval(()=>{
  if(!document.hidden&&!modal.open&&s.status==='playing'){
    s.elapsed++
    if($('#clock'))$('#clock').textContent=time(s.elapsed)
    if(!busy&&s.elapsed%10===0)save()
  }
},1000)
window.addEventListener('pagehide',()=>{if(!busy)save()})
applyPrefs();draw();save()
if(s.status!=='playing')result()
else if(!stored)message('Storage unavailable · Export from Settings',4500)
