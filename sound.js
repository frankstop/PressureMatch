/* Pressure Match | Sound design and playback. All samples are synthesized locally.
   The short voices are cached as PCM. Pitch, timing and position vary with the board. */
'use strict'
const ReefAudio = (() => {
  const sr=32000, tau=2*Math.PI
  const hz=m=>440*2**((m-69)/12)
  const clamp=x=>Math.max(0,Math.min(1,x))
  const cache=new Map()
  function render(name){
    if(cache.has(name))return cache.get(name)
    let seed=31337
    for(const ch of name)seed=Math.imul(31,seed)+ch.charCodeAt(0)
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    let data=new Float32Array(0), end=0
    function voice(at,duration,sample){
      const first=Math.round(sr*at),n=Math.floor(sr*duration)
      end=Math.max(end,first+n)
      if(end>data.length){
        const expanded=new Float32Array(end+sr/2)
        expanded.set(data);data=expanded
      }
      for(let i=0;i<n;i++){
        const t=i/sr
        data[first+i]+=sample(t,i/n)*Math.min(1,i/18,(n-1-i)/100)
      }
    }
    // A small air pocket starts below resonance, rises sharply and rings down.
    function bubble(at,f,amp,d=.105,rise=.36){
      const speed=6/d
      voice(at,d,(t,u)=>{
        const phase=tau*f*(t-rise*(1-Math.exp(-t*speed))/speed)
        return amp*(1-Math.exp(-t*1600))*Math.exp(-5.6*u)*
          (Math.sin(phase)+.16*Math.sin(phase*2+.15)*Math.exp(-12*u))
      })
    }
    // Resonant mallet hit with short inharmonic partials and a soft, detuned tail.
    function glass(at,note,amp,d=.48,hard=.55){
      const f=hz(note),b=tau*f
      voice(at,d,(t,u)=>{
        const phase=b*t+.14*Math.sin(tau*3*t)
        const tone=.77*Math.sin(phase)+.23*Math.sin(phase*1.005)+
          .27*Math.sin(phase*2.006)*Math.exp(-4*u)+
          hard*(.46*Math.sin(phase*3.97)+.16*Math.sin(phase*5.42))*Math.exp(-18*u)
        return amp*tone*(1-Math.exp(-t*570))*Math.exp(-5.7*u)
      })
    }
    // Band-limited water turbulence, with a moving pair of low-pass cutoffs.
    function wash(at,d,lo,hi,amp,peak=.16){
      let fast=0,slow=0,smooth=0
      voice(at,d,(t,u)=>{
        const arch=u<peak?u/peak:(1-u)/(1-peak)
        const x=random()*2-1
        const a=1-Math.exp(-tau*(lo+(hi-lo)*arch)/sr)
        fast+=a*(x-fast);slow+=a*.16*(x-slow)
        smooth+=a*(fast-slow-smooth)
        return amp*smooth/Math.sqrt(a)*arch*arch
      })
    }
    function beads(at,n,base,d,amp){
      for(let i=0;i<n;i++){
        const p=(i+.4*random())/n
        bubble(at+p*d,base*(.76+.85*random()+.45*p),amp*(.45+.55*random()),.045+random()*.065)
      }
    }
    function arp(notes,step,amp,d,start=0){
      notes.forEach((note,i)=>glass(start+i*step,note,amp*(1-i*.28/notes.length),d,.45))
    }
    function drum(at,f,d,a){
      voice(at,d,(t,u)=>a*Math.exp(-5.3*u)*(1-Math.exp(-950*t))*
        Math.sin(tau*f*(t+.022*(1-Math.exp(-110*t)))))
    }
    switch(name){
      case 'pick':bubble(0,765,.42,.102);bubble(.019,1150,.115,.06);wash(0,.04,600,2400,.08);break
      case 'drop':bubble(0,433,.33,.092);break
      case 'swap':wash(0,.157,390,2300,.21,.54);bubble(.005,385,.21);bubble(.073,645,.23);break
      case 'reject':drum(0,245,.115,.28);bubble(.014,450,.26,.087,-.22);bubble(.103,285,.44,.132,-.19);wash(.066,.14,250,950,.12);break
      case 'match':bubble(0,493,.28);glass(.006,62,.53,.43);beads(.022,4,840,.105,.19);glass(.057,74,.14,.31);break
      case 'fall':beads(0,5,415,.135,.17);wash(0,.14,210,1150,.075,.4);break
      case 'create':arp([69,74,78],.059,.28,.47);beads(.014,5,1230,.18,.11);break
      case 'jet':wash(0,.43,245,3150,.37,.33);beads(.04,12,560,.25,.15);drum(.055,151,.19,.23);break
      case 'bomb':drum(0,81,.65,.65);drum(.018,158,.33,.28);wash(0,.68,190,1500,.42,.055);beads(.1,14,357,.37,.21);break
      case 'prism':wash(0,.72,520,3300,.15,.27);arp([62,69,74,78,81,86,90],.054,.265,.66);beads(.03,10,1020,.49,.12);break
      case 'ice':
        wash(0,.089,2400,6600,.225,.09)
        for(let i=0;i<7;i++)glass(.008+i*.019,82+random()*18,.12,.09+random()*.11,.9)
        break
      case 'shell':wash(0,.075,700,4200,.28);drum(.006,212,.15,.34);glass(.036,71,.25,.17,.95);bubble(.073,610,.21);break
      case 'hammer':wash(0,.085,200,1200,.21,.8);drum(.055,116,.27,.56);wash(.051,.125,620,3400,.37,.06);glass(.055,54,.34,.19,1);beads(.098,4,740,.09,.22);break
      case 'shuffle':wash(0,.57,280,2140,.27,.48);beads(.015,16,447,.39,.22);beads(.24,12,810,.31,.13);bubble(.45,960,.32);break
      case 'vent':drum(0,210,.09,.35);wash(.018,.84,170,2950,.25,.15);beads(.08,18,515,.52,.19);bubble(.52,330,.24,.21);break
      case 'hint':glass(0,76,.26,.355);bubble(.013,805,.18);glass(.098,81,.29,.48);break
      case 'danger':for(const at of [0,.245]){drum(at,112,.245,.45);glass(at+.012,57,.21,.29,.15)}break
      case 'goal':arp([74,81],.085,.26,.55);bubble(.01,1010,.18);break
      case 'bonus':arp([66,69,74,81],.075,.30,.59);beads(0,8,819,.36,.16);break
      case 'win':wash(0,1.23,200,1800,.16,.25);beads(.02,18,584,.7,.15)
        arp([62,66,69,74,76],.111,.37,.7,.02)
        ;[50,69,74,78].forEach((n,i)=>glass(.64+.024*i,n,.28,.98,.38))
        glass(.89,86,.17,.77);break
      case 'loss':wash(0,1.13,125,870,.2,.35);arp([69,66,64,59],.175,.31,.78)
        glass(.525,47,.25,.86,.24);beads(.68,5,306,.35,.12);break
      case 'open':bubble(0,540,.29);bubble(.043,830,.22);break
      case 'close':bubble(0,706,.26);bubble(.047,431,.245);break
      case 'start':wash(0,.44,300,1800,.14,.38);arp([57,62,69],.076,.265,.48);beads(.03,6,617,.23,.16);break
      case 'pause':glass(0,69,.21,.3);bubble(.056,475,.29);break
      case 'resume':bubble(0,494,.26);glass(.047,74,.25,.32);break
      case 'tick':bubble(0,935,.25,.061);wash(0,.038,750,3600,.084);break
      case 'reef': {
        // A long crossfade joins the surf seamlessly. No repeating melody.
        const duration=14
        for(let i=0;i<7;i++)wash(i*2.12,5.7,95,220+random()*240,.036+random()*.032,.49)
        for(let i=0;i<10;i++)beads(.35+random()*16,2+Math.floor(random()*5),215+random()*420,.68,.024)
        const length=duration*sr
        for(let i=0;i<sr*3;i++){
          const a=i/(3*sr)*Math.PI/2
          data[i]=data[i]*Math.sin(a)+data[i+length]*Math.cos(a)
        }
        end=length;break
      }
      default:throw new Error('Unknown reef cue '+name)
    }
    // Two diffuse reflections give longer notes a little room without smearing taps.
    if(['match','create','prism','win','loss','hint','goal','bonus','start'].includes(name)){
      for(let i=end-1;i>=0;i--){
        if(i>3021)data[i]+=.075*data[i-3021]
        if(i>1741)data[i]+=.11*data[i-1741]
      }
    }
    const pcm=data.slice(0,end)
    cache.set(name,pcm)
    return pcm
  }
  const prefKey='pressureMatch.sound.1'
  let prefs={volume:75,muted:false,reef:false}
  try{
    const v=JSON.parse(localStorage.getItem(prefKey))
    if(v&&Number.isInteger(v.volume)&&v.volume>0&&v.volume<=100)prefs={volume:v.volume,muted:!!v.muted,reef:!!v.reef}
  }catch{}
  let ctx,master,bus,ambience,ambientGain,paused=false
  const samples=new Map(), active=new Map()
  function buffer(name){
    if(!samples.has(name)){
      const raw=render(name),sample=ctx.createBuffer(1,raw.length,sr)
      sample.getChannelData(0).set(raw)
      samples.set(name,sample)
    }
    return samples.get(name)
  }
  function unlock(){
    if(prefs.muted||document.hidden)return
    if(!ctx){
      const Audio=window.AudioContext||window.webkitAudioContext
      if(!Audio)return
      try{ctx=new Audio({latencyHint:'interactive'})}catch{return}
      master=ctx.createGain()
      bus=ctx.createGain()
      const guard=ctx.createDynamicsCompressor()
      guard.threshold.value=-13;guard.knee.value=10;guard.ratio.value=6
      guard.attack.value=.003;guard.release.value=.13
      bus.connect(guard).connect(master).connect(ctx.destination)
      ambientGain=ctx.createGain();ambientGain.gain.value=0;ambientGain.connect(master)
      master.gain.value=prefs.volume/100
      sync()
    }
    if(ctx.state!=='running')ctx.resume().catch(()=>{})
  }
  function stop(){
    for(const [src,level] of active){
      level.gain.setTargetAtTime(0,ctx.currentTime,.003)
      src.stop(ctx.currentTime+.015)
    }
    active.clear()
  }
  function sync(){
    if(!ctx)return
    const now=ctx.currentTime,quiet=prefs.muted||document.hidden
    master.gain.setTargetAtTime(quiet?0:prefs.volume/100,now,.008)
    if(quiet)stop()
    const water=prefs.reef&&!quiet&&!paused
    if(water&&!ambience){
      ambience=ctx.createBufferSource()
      ambience.buffer=buffer('reef');ambience.loop=true
      ambience.connect(ambientGain);ambience.start()
    }
    ambientGain.gain.setTargetAtTime(water ? .67 : 0,ctx.currentTime,.09)
    if(ambience&&!water){
      ambience.stop(ctx.currentTime+.5);ambience=null
    }
  }
  function set(changes){
    Object.assign(prefs,changes)
    try{localStorage.setItem(prefKey,JSON.stringify(prefs))}catch{}
    unlock();sync()
  }
  function cue(name,options={}){
    if(!ctx||prefs.muted||document.hidden||ctx.state==='closed')return
    try{play(name,options)}catch(error){console.warn('Skipped sound',name,error)}
  }
  function play(name,{at=0,note=0,pan=0,level=1}={}){
    const src=ctx.createBufferSource(),gain=ctx.createGain()
    src.buffer=buffer(name)
    const variation=['pick','drop','fall','swap','ice','shell'].includes(name)?(Math.random()-.5)*1.45:0
    src.playbackRate.value=2**(((Number.isFinite(note)?note:0)+variation)/12)
    gain.gain.value=level
    src.connect(gain)
    if(pan&&ctx.createStereoPanner){
      const pos=ctx.createStereoPanner();pos.pan.value=pan
      gain.connect(pos).connect(bus)
    }else gain.connect(bus)
    active.set(src,gain)
    src.onended=()=>active.delete(src)
    src.start(ctx.currentTime+at)
  }
  function focus(pausedNow){
    paused=pausedNow;sync()
  }
  function clear(frame,at=0,hammer=false){
    const {hit,board,ice,bursts,cascade}=frame
    const pan=(hit.reduce((a,i)=>a+i%8,0)/hit.length-3.5)*.095
    const type=bursts.reduce((v,p)=>Math.max(v,p[1]),0)
    if(type)cue(['','jet','jet','bomb','prism'][type],{at,pan,level:.91})
    const layer=type||hammer
    if(!hammer)cue('match',{at,note:[0,2,4,7,9,12,14,16][Math.min(7,cascade-1)],pan,level:layer ? .57 : .94})
    if(hit.some(i=>board[i]===-1))cue('shell',{at:at+.028,pan,level:.83})
    if(hit.some(i=>ice[i]))cue('ice',{at:at+.014,pan,level:.77})
  }
  function preview(name){
    stop()
    if(name==='chain'){
      ;[0,2,4,7,9].forEach((note,i)=>cue('match',{note,at:i*.21,pan:(i-2)*.12}))
    }else cue(name)
  }
  if(typeof document!=='undefined'){
    for(const ev of ['pointerdown','pointerup','keydown','click'])document.addEventListener(ev,unlock,{capture:true,passive:true})
    document.addEventListener('visibilitychange',sync)
    window.addEventListener('pagehide',stop)
  }
  return {prefs,set,cue,clear,preview,focus,stop,render}
})()
if(typeof module!=='undefined')module.exports=ReefAudio
