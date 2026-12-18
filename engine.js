// PressureMatch • rules and deterministic board simulation. No DOM or network dependencies.
const Reef = (() => {
  const ids = Array.from({length:64}, (_,i)=>i)
  const regions = ['Sunbeam Lagoon','Glacier Cove','Shell Gardens','Twilight Trench','Prism Caverns','Midnight Atoll']
  const names = ['Ruby','Sapphire','Emerald','Star','Amethyst']
  const tools = ['Hammer','Whirlpool','Vent']
  const color = v => v < 0 || v===20 ? -1 : v%5
  const power = v => Math.floor(v/5)
  const near = (a,b) => Math.abs(a%8-b%8)+Math.abs((a>>3)-(b>>3))===1
  const neighbors = ids.map(i=>ids.filter(j=>near(i,j)))
  const exchange = (a,i,j) => { [a[i],a[j]]=[a[j],a[i]] }
  const rand = (s,n=5) => ((s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0)/4294967296*n)|0
  function shuffle(s,arr) {
    for(let i=arr.length-1;i>0;i--) exchange(arr,i,rand(s,i+1))
    return arr
  }
  const lines = Array.from({length:16}, (_,n)=>Array.from({length:8},(_,k)=>n<8?n*8+k:n-8+8*k))
  function findMatches(board){
    const runs=[]
    for(const line of lines){
      for(let start=0,end; start<8; start=end){
        const c=color(board[line[start]])
        end=start+1
        if(c<0) continue
        while(end<8 && color(board[line[end]])===c) end++
        if(end-start>=3) runs.push(line.slice(start,end))
      }
    }
    return runs
  }
  function legal(board,a,b){
    if(!near(a,b)||!(board[a]>=0 && board[b]>=0)) return false
    if(board[a]===20||board[b]===20||(power(board[a])&&power(board[b]))) return true
    if(color(board[a])===color(board[b]))return false
    exchange(board,a,b)
    const ok=findMatches(board).length>0
    exchange(board,a,b)
    return ok
  }
  function moves(board,one=false){
    let choices=[]
    for(const i of ids) for(const j of neighbors[i]) if(i<j && legal(board,i,j)){
      choices.push([i,j])
      if(one)return choices
    }
    return choices
  }
  function mix(s){
    const free=ids.filter(i=>s.board[i]>=0), gems=free.map(i=>s.board[i])
    for(let attempt=0;attempt<100;attempt++){
      shuffle(s,gems)
      free.forEach((i,k)=>s.board[i]=gems[k])
      if(!findMatches(s.board).length && moves(s.board,true).length)return
    }
    fill(s)
  }
  function fill(s){
    const b=s.board
    do {
      for(const i of ids) if(b[i]!==-1){
        do b[i]=rand(s)
        while ((i%8>=2 && b[i]===b[i-1] && b[i]===b[i-2]) ||
          (i>=16 && b[i]===b[i-8] && b[i]===b[i-16]))
      }
    }while(!moves(b,true).length)
  }
  // Distinct chapter mechanics and ten symmetric patterns, mirrored along the dive.
  const patterns=[
    [18,19,26,27,10,11,17,25], [0,9,18,27,1,8,10,17],
    [8,16,1,2,25,11,18,27], [24,17,10,3,18,27,9,0],
    [9,10,11,17,25,18,26,19], [0,3,24,27,9,18,11,25],
    [2,10,18,26,25,24,11,17], [0,8,16,24,1,2,3,9],
    [11,19,25,26,2,16,9,27], [27,18,9,0,24,17,10,3]
  ]
  function pattern(n){
    return patterns[(n-1)%10].flatMap(i=>[i,i+7-2*(i%8),63-i,56-i+2*(i%8)])
  }
  function create(mode='trip',level=1,seed=Date.now(),day=''){
    const s={mode,level,day,seed:seed>>>0,board:ids.map(()=>0),ice:ids.map(()=>0),score:0,
      pressure:0,moves:0,matches:0,cascades:0,largest:0,reshuffles:0,elapsed:0,
      goals:[],stock:[2,1,1],status:'playing',limit:0,earned:0,used:0}
    if(mode!=='survival'){
      const n=mode==='daily'?31+s.seed%30:level
      const ch=Math.floor((n-1)/10), step=(n-1)%10, final=step===9
      const goal=(id,total)=>s.goals.push({id,total,left:total})
      const shellCount=ch>=2?4+4*((step+ch)%3):0
      const iceCount=ch===1?8+4*(step%5):ch>=3?8+4*(step%3):0
      const spots=pattern(n)
      if(shellCount){
        spots.splice(0,shellCount).forEach(i=>s.board[i]=-1)
        goal('shell',shellCount)
      }
      if(iceCount){
        spots.slice(0,iceCount).forEach((i,k)=>s.ice[i]=ch>=4 && k<8 ? 2:1)
        goal('ice',s.ice.reduce((a,b)=>a+b,0))
      }
      const gem=(n*3+2)%5
      if(n===1){goal(0,12);goal(1,12)}
      else if(!ch){
        goal(gem,12+step)
        if(step%3===1||final)goal('score',1000+step*280)
        else goal((gem+1+(step%3))%5,10+step)
        if(step>=5)goal('special',final?4:2)
      } else {
        if(step%4===1)goal('special',3+ch)
        else if(step%4===2)goal('score',2400+ch*500+step*100)
        else goal(gem,12+step+ch)
        if(ch<3 && step>=4)goal((gem+2)%5,10+step)
      }
      s.limit=ch===0?22+Math.floor(step/3):23+ch+Math.floor((iceCount+shellCount)/6)+(final?2:0)
      s.thresholds=[0,1800+ch*900+step*180,4500+ch*2100+step*350]
      if(mode==='daily')s.stock=[1,1,1]
    }
    fill(s)
    return s
  }
  function gravity(s){
    const b=s.board, drops=[]
    for(let col=0;col<8;col++){
      let dest=56+col
      for(let i=dest;i>=col-8;i-=8){
        if(i<0||b[i]===-1){
          for(;dest>i;dest-=8){
            b[dest]=rand(s)
            drops.push([dest,(dest-i)/8,true])
          }
          dest=i-8
        } else if(b[i]!=null){
          if(dest!==i){ b[dest]=b[i]; b[i]=null; drops.push([dest,(dest-i)/8,false]) }
          dest-=8
        }
      }
    }
    return drops
  }
  const row=i=>lines[i>>3], column=i=>lines[8+i%8]
  const area=(i,r)=>ids.filter(j=>Math.abs((i>>3)-(j>>3))<=r && Math.abs(i%8-j%8)<=r)
  function gain(s){return s.mode==='survival'?(s.score>=10000?18:s.score>=5000?16:s.score>=2000?14:12):9+Math.floor(((s.mode==='daily'?41:s.level)-1)/20)}
  function advance(s,key,amount=1){
    for(const g of s.goals)if(g.id===key)g.left=Math.max(0,g.left-amount)
  }
  function specials(runs,swap,b){
    const spawn=new Map(), cross=new Set()
    for(const r of runs){
      const i=r.find(k=>runs.some(t=>t!==r && t.includes(k)))
      if(i!=null)cross.add(i)
    }
    for(const i of cross)spawn.set(i,15+color(b[i]))
    for(const r of runs){
      if(r.length<4 || (r.length===4 && r.some(i=>cross.has(i))))continue
      const place=r.find(i=>cross.has(i))??swap.find(i=>r.includes(i))??r[Math.floor(r.length/2)]
      spawn.set(place,r.length>=5?20:(r[1]-r[0]===1?5:10)+color(b[place]))
    }
    return spawn
  }
  function combo(b,a,z){
    const p=power(b[a]), q=power(b[z])
    if(p===4||q===4){
      if(p===q)return ids
      const other=p===4?z:a, target=b[other]
      const same=ids.filter(i=>color(b[i])===color(target))
      if(power(target))for(const i of same)b[i]=target
      return [a,z,...same]
    }
    if(p===3&&q===3)return area(z,2)
    if(p===3||q===3)return ids.filter(i=>Math.abs((z>>3)-(i>>3))<=1||Math.abs(z%8-i%8)<=1)
    return [...row(z),...column(z),a]
  }
  // Mutate a complete turn atomically. Frames describe only the visible intermediate states.
  function play(s,a,z,tool=-1,record=true){
    if(s.status!=='playing')return null
    const b=s.board, frames=[]
    const frame=(kind,data={})=>{if(record)frames.push({kind,board:b.slice(),ice:s.ice.slice(),score:s.score,pressure:s.pressure,...data})}
    let direct=null,swap=[]
    if(tool>=0){
      if(!s.stock[tool] || (tool===0 && !ids.includes(a)) || (tool===2&&!s.pressure))return null
      s.stock[tool]--;s.used++
      if(tool===1){mix(s);frame('mix');return frames}
      if(tool===2){s.pressure=Math.max(0,s.pressure-40);frame('vent');return frames}
      direct=[a]
    }else{
      if(!legal(b,a,z))return null
      s.pressure+=gain(s);s.moves++
      exchange(b,a,z);swap=[z,a]
      frame('swap',{a,z})
      if(b[a]===20||b[z]===20||power(b[a])&&power(b[z]))direct=combo(b,a,z)
    }
    let cascade=0,total=0,runs=findMatches(b)
    while(direct||runs.length){
      cascade++
      const best=Math.max(3,...runs.map(r=>r.length))
      const spawn=direct?new Map():specials(runs,swap,b)
      const hit=new Set(direct||runs.flat())
      const bursts=[]
      // Set iteration visits additions, allowing each chained special to fire once.
      for(const i of hit){
        const type=power(b[i])
        if(type<1)continue
        bursts.push([i,type])
        const c=(s.seed+i)%5
        const blast=type===1?row(i):type===2?column(i):type===3?area(i,1):
          direct && swap.includes(i)?[]:ids.filter(j=>color(b[j])===c)
        for(const j of blast)hit.add(j)
      }
      for(const i of [...hit])if(b[i]>=0)for(const j of neighbors[i])if(b[j]===-1)hit.add(j)
      const size=hit.size
      total+=size;s.matches+=runs.length
      if(cascade>1)s.cascades++
      s.largest=Math.max(s.largest,cascade-1)
      const base=best>=5?500+(size-5)*80:best===4?250+(size-4)*70:100+Math.max(0,size-3)*50
      const points=Math.round(base*(1+(cascade-1)*0.5))
      s.score+=points
      s.pressure=Math.max(0,s.pressure-(best>=5?18:best===4?10:5)-(cascade-1)*8)
      frame('clear',{hit:[...hit],points,cascade,bursts})
      for(const i of hit){
        advance(s,b[i]===-1?'shell':color(b[i]))
        if(s.ice[i]){s.ice[i]--;advance(s,'ice')}
        b[i]=null
      }
      for(const [i,v] of spawn)b[i]=v
      advance(s,'special',spawn.size)
      const drops=gravity(s)
      frame('fall',{drops,made:[...spawn.values()]})
      direct=null;swap=[];runs=findMatches(b)
    }
    if(total>=24){s.score+=1000;frame('bonus')}
    for(const g of s.goals)if(g.id==='score')g.left=Math.max(0,g.total-s.score)
    if(s.goals.length && s.goals.every(g=>!g.left)){
      s.status='won'
      s.earned=s.thresholds.filter(x=>s.score>=x).length
    } else {
      if(!moves(b,true).length){
        s.reshuffles++;s.pressure+=25;mix(s);frame('mix',{auto:true})
      }
      if(s.pressure>=100){s.pressure=100;s.status='pressure'}
      else if(s.limit && s.moves>=s.limit)s.status='empty'
    }
    return frames
  }
  return {create,findMatches,moves,legal,play,near,ids,names,tools,regions,color,power,gain}
})()
if(typeof module!=='undefined')module.exports=Reef
