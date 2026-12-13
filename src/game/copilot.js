import * as T from 'three'
import {pathPose} from './path.js'

// Compare traffic and rivals in the same wrapped coordinate system.
export function createPilot(scene,world,race,length){
  const canvas=document.getElementById('twin')
  const c=canvas.getContext('2d')
  const cars=[...world.traffic,...race.rivals]
  const targets=cars.map(v=>({v}))
  const path=world.path
  const points=new Float32Array(2*3*61)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(points,3))
  const indices=[]
  for(let j=0;j<120;j+=2)indices.push(j,j+1,j+2,j+1,j+3,j+2)
  geo.setIndex(indices)
  const route=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x16ffe0,transparent:true,opacity:.39,depthWrite:false,side:T.DoubleSide,toneMapped:false}))
  route.frustumCulled=false;route.visible=false;scene.add(route)
  let threat=null,lane=-4,goal=-4,delay=0
  const status={bendIn:Infinity,ttc:Infinity,limit:60,reason:'巡航',offset:0}
  const choices=[-10.6,-2,1.5,10.35]
  function plan(s,dt,grip,turn){
    const base=pathPose(path,s.previousProgress)
    const offset=status.offset=-(s.x-base.x)*base.tz+(s.z-base.z)*base.tx
    status.ttc=Infinity
    threat=null
    status.bendIn=Infinity
    for(let d=8;d<=144;d+=8){
      const p=path[(Math.floor((s.previousProgress+d/length)*path.length))%path.length]
      if(base.tx*p.tx+base.tz*p.tz<.986){status.bendIn=d;break}
    }
    for(const t of targets){
      const v=t.v
      const delta=(v.progress??v.distance/(path.length*4))-s.previousProgress
      t.d=(delta-Math.round(delta))*length
      t.close=s.speed-(v.reverse?-v.speed:v.speed)
      t.ttc=t.close>0&&t.d>0?t.d/t.close:Infinity
      if(Math.abs(v.lane-offset)<3.6&&t.ttc<status.ttc){
        status.ttc=t.ttc
        threat=t
      }
    }
    // Sample candidate trajectories through the next three seconds.
    delay-=dt
    if(delay<=0){
      delay=.10
      let min=Infinity,best=goal
      for(const dest of choices){
        const change=Math.abs(offset-dest)
        let cost=change*.22+(dest===goal?0:2)+Math.abs(dest-1.5)*.09
        if(turn)cost+=change*.85
        // Outside line cuts inward on turn-in. Keep clear of oncoming traffic.
        if(dest< -6)cost+=status.bendIn<115?10:3
        for(const t of targets){
          if(Math.abs(t.d)>190)continue
          for(let k=1;k<=15;k++){
            const seconds=k*.2,along=Math.abs(t.d-t.close*seconds)
            if(along>11)continue
            const u=T.MathUtils.smoothstep(seconds,0,.62+change*.07/grip)
            const gap=Math.abs(t.v.lane-T.MathUtils.lerp(offset,dest,u))
            cost+=Math.max(0,4.2-gap)*Math.max(0,11-along)*(1.3-k*.04)
          }
        }
        if(cost<min){min=cost;best=dest}
      }
      goal=best
    }
    lane=T.MathUtils.damp(lane,goal,3.8,dt)
    const urgent=status.ttc<1.15 && (Math.abs(goal-offset)<3.2 ||
      (!threat.v.reverse && status.ttc<.55 && Math.abs(threat.v.lane-offset)<2.8))
    const conflict=threat
    status.alert=urgent?'制动避让':status.ttc<3?(conflict.v.reverse?'对向来车':'接近前车'):''
    status.gap=conflict?Math.round(conflict.d):null
    const bendSpeed=20*Math.sqrt(grip)
    const approach=Math.sqrt(bendSpeed**2+2*18*grip*Math.max(0,status.bendIn-14))
    status.limit=urgent?Math.max(6,s.speed-6):turn?bendSpeed:Math.min(54*grip,approach)
    status.reason=urgent?'主动减速':Math.abs(goal-offset)>2?(goal>offset?'向右避让':'向左避让'):turn?'弯道控速':approach<s.speed?'入弯减速':'保持车道'
    const lateral=-s.vx*base.tz+s.vz*base.tx
    const projected=offset+lateral*.52
    const correction=projected-T.MathUtils.clamp(projected,-12,12)
    status.target=(turn&&lane< -8 ? lane-1.25 : lane)-correction
    if(Math.abs(correction)>.5)status.reason='修正走线'
    return status.target
  }
  const samples=Array.from({length:80},()=>({}))
  const trace=new Float32Array(61)
  function draw(s,assist,cue){
    const visible=assist && s.mode==='play'
    route.visible=visible;canvas.hidden=!visible
    if(!visible)return
    const base=pathPose(path,s.previousProgress)
    const offset=-(s.x-base.x)*base.tz+(s.z-base.z)*base.tx
    const manual=cue==='手动接管'
    route.visible=!manual
    route.material.color.setHex(status.ttc<1.3?0xff9b55:0x16ffe0)
    const phase=performance.now()*.009
    for(let d=-14;d<=65;d++)pathPose(path,s.previousProgress+d/length,0,false,samples[d+14])
    for(let j=0;j<=60;j++){
      const u=Math.min(1,j/Math.max(15,s.speed*.73))
      const l=offset+((status.target??offset)-offset)*u*u*(3-2*u)
      const p=samples[j+14]
      trace[j]=l
      const half=.68+.09*Math.cos(j*.66-phase)
      const i=j*6
      points[i]=p.x-p.tz*(l+half);points[i+3]=p.x-p.tz*(l-half)
      points[i+1]=points[i+4]=.105
      points[i+2]=p.z+p.tx*(l+half);points[i+5]=p.z+p.tx*(l-half)
    }
    geo.attributes.position.needsUpdate=true
    c.setTransform(2,0,0,2,0,0)
    const bg=c.createLinearGradient(0,0,0,320)
    bg.addColorStop(0,'#041524f5');bg.addColorStop(1,'#082534f5')
    c.fillStyle=bg;c.fillRect(0,0,260,320)
    const txt=(value,x,y,size,color='#e6ffff')=>{c.font='600 '+size+'px system-ui';c.fillStyle=color;c.fillText(value,x,y)}
    const mint=manual||status.ttc<1.3?'#ffbf71':'#59ffda'
    txt('数字孪生   /   PILOT',16,25,13,mint)
    const nearby=targets.filter(t=>t.d>-14&&t.d<65)
    txt(nearby.length+' 目标',201,25,11)
    const project=(l,d)=>{
      const p=samples[Math.round(d)+14]
      const x=-(p.x-base.x)*base.tz+(p.z-base.z)*base.tx+l*(p.tx*base.tx+p.tz*base.tz)
      const k=1/(1+.016*d)
      return [130+(x*.65+l*.35)*6.1*k,213-4.95*d*k]
    }
    c.save();c.beginPath();c.rect(0,39,260,231);c.clip()
    function line(from,to,color,width,dash=[]){
      c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.beginPath()
      for(let d=-14;d<=65;d++)c.lineTo(...project(from(d),d))
      if(to)for(let d=65;d>=-14;d--)c.lineTo(...project(to(d),d))
      if(to){c.fillStyle=color;c.fill()}else c.stroke()
    }
    line(()=>-14,()=>14,'#183744')
    for(let i=-14;i<=14;i+=1)line(()=>i,null,Math.abs(i)===14?'#769eae':i%4===0?'#527686':'#244553',1,i%4===0?[7,6]:[])
    if(!manual)line(d=>trace[Math.max(0,Math.min(60,d))],null,mint,3)
    function car(l,d,color,ego){
      const [x,y]=project(l,d),k=1/(1+.016*d)
      c.save();c.translate(x,y);c.scale(k,k)
      c.fillStyle=color;c.beginPath();c.roundRect(-7,-13,14,26,4);c.fill()
      c.fillStyle='#143445';c.fillRect(-5,-8,10,5);c.fillRect(-5,5,10,4)
      c.restore()
      if(!ego && d>0)txt(Math.round(d)+'m',x+9,y,10,color)
    }
    for(const t of nearby){
      if(t.d<0)continue
      c.strokeStyle=t===threat?'#ff9961':'#8cc8ff88'
      c.setLineDash([3,4]);c.lineWidth=1.4;c.beginPath()
      for(let k=0;k<=10;k++)c.lineTo(...project(t.v.lane,T.MathUtils.clamp(t.d-t.close*k*.12,-14,65)))
      c.stroke()
    }
    nearby.sort((a,b)=>b.d-a.d).forEach(t=>car(t.v.lane,t.d,t===threat&&status.ttc<3?'#ff6c51':t.v.reverse?'#ffb568':'#8ecbff'))
    car(offset,0,mint,true);c.restore()
    txt(status.alert?status.alert+' · '+status.gap+' m':status.bendIn<145?'前方 '+status.bendIn+' m 入弯':'直道 · 视野清晰',14,57,11,mint)
    txt('附着 '+Math.round(s.grip*100)+'%',182,57,11)
    if(!manual)txt('目标 '+Math.round(status.limit*3.6),186,291,11,mint)
    txt(cue,15,291,14,mint)
    txt(manual?'驾驶员控制':status.reason+'  /  '+s.climate,15,310,11,'#9abccb')
    txt(Math.round(s.speed*3.6)+' km/h',184,307,12)
  }
  return {plan,draw,status,reset(){lane=goal=-4;delay=0;status.target=null;status.ttc=status.bendIn=Infinity;status.alert=""}}
}
