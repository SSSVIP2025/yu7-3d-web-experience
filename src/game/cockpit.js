import {driver} from './driver.js'
import {wingMirror,mirrorFeed} from './mirrors.js'
import district from './district.json'
import {horseGeometry} from './garage.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
import {pathPose} from './path.js'

function surface(parent,w,h,x,y,z,tilt=0){
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=Math.round(768*h/w)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}))
  o.position.set(x,y,z);o.rotation.order='YXZ';o.rotation.y=Math.PI/2;o.rotation.x=-tilt
  parent.add(o)
  return {ctx:canvas.getContext('2d'),map}
}

function sportCabin(group,gt,paint){
  const polished=new T.MeshStandardMaterial({color:0xbcc8d1,metalness:.87,roughness:.18})
  const leather=new T.MeshStandardMaterial({color:gt?0x382220:0x393743,roughness:.77})
  const seam=new T.MeshStandardMaterial({color:gt?0xffb388:0xe0c0fe,roughness:.54})
  const black=new T.MeshStandardMaterial({color:0x15171c,roughness:.63})
  const trim=new T.MeshStandardMaterial({color:gt?0x963a1d:0xc0a3b7,metalness:.3})
  function part(g,m,x,y,z,parent=group){
    const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o
  }
  const box=(w,h,d,m,x,y,z,p)=>part(new RoundedBoxGeometry(w,h,d,2,Math.min(w,h,d)*.22),m,x,y,z,p)
  // Leather grain and a fine 2x2 twill, shared across all trim in this cabin.
  function fabric(carbon){
    const c=document.createElement('canvas');c.width=c.height=256
    const ctx=c.getContext('2d'),pixels=ctx.createImageData(256,256)
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const warp=((x>>3)+(y>>3))%4<2
      const l=carbon?62+44*Math.sin((warp?x:y)*Math.PI/8)**2+(warp?46:0)+19*((x+y)%2)
        :174+Math.random()*72-((x%16-8)**2+(y%16-8)**2<5?97:0)
      pixels.data.set([l,l,l,255],(y*256+x)*4)
    }
    ctx.putImageData(pixels,0,0)
    const map=new T.CanvasTexture(c)
    map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4
    map.repeat.set(5,2)
    return map
  }
  const grain=fabric(false)
  for(const m of [leather,trim,black]){
    m.bumpMap=grain;m.bumpScale=.0012
  }
  const weave=fabric(true)
  const carbon=new T.MeshPhysicalMaterial({map:weave,color:0x323740,clearcoat:.77,roughness:.34,metalness:.39,bumpMap:weave,bumpScale:.0005})
  const edgeLight=new T.MeshBasicMaterial({color:gt?0xf5a769:0xcba9ff})
  const topPoint=(u,v)=>{
    const z=(u-.5)*1.78
    const crown=gt?.098*Math.exp(-(((Math.abs(z)-.39)/.256)**4)):.024*Math.exp(-(((z-.39)/.24)**4))
    return [-1.052+.532*v+.049*z*z, .968+crown+.04*Math.sin(v*3)-.028*v,z]
  }
  function panel(mat,fn){
    const g=new T.PlaneGeometry(1,1,92,10),pos=g.attributes.position
    for(let i=0;i<pos.count;i++)pos.setXYZ(i,...fn(pos.getX(i)+.5,.5-pos.getY(i)))
    mat.side=T.DoubleSide;g.computeVertexNormals()
    part(g,mat,0,0,0)
  }
  panel(black,topPoint)
  panel(trim,(u,v)=>{
    const [x,y,z]=topPoint(u,1)
    return [x+.025*Math.sin(v*Math.PI)-.07*v*v,y*(1-v)+.725*v,z]
  })
  panel(gt?carbon:leather,(u,v)=>{
    const [x,y,z]=topPoint(u,1)
    return [x+.024+.017*Math.sin(v*3),y-.025-v*.071,z]
  })
  for(const side of [-1,1]){
    box(1.6,.34,.12,trim,0,.75,side*.83)
    box(.39,.068,.038,carbon,-.23,.86,side*.742)
    box(.18,.017,.021,polished,-.237,.867,side*.719).rotation.z=.17
    cord(edgeLight,.0017,[[-.54,.906,side*.749],[-.26,.909,side*.74],[.2,.947,side*.72]])
  }
  for(const [mat,r,h] of [[polished,.003,.099],[edgeLight,.0018,.105],[seam,.001,.013]]){
    cord(mat,r,Array.from({length:65},(_,k)=>{
      const [x,y,z]=topPoint(k/64,1)
      return [x+(h>.09?.025:.008),y-h,z]
    }))
  }
  function cord(m,r,pts,parent){
    return part(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),36,r,5,false),m,0,0,0,parent)
  }
  const shell=paint
  // Wrap the dashboard stitching and vents across the two instrument brows.
  for(const side of [-1,1]){
    const profile=Array.from({length:33},(_,j)=>{
      const u=j/32
      return [-.546+.03*Math.sin(u*Math.PI),.939+(gt?.057:.013)*Math.sin(Math.PI*u),side*(.02+u*.78)]
    })
    cord(leather,.012,profile)
    cord(seam,.0018,profile.map(([x,y,z])=>[x+.021,y+.019,z]))
    const z=side*(gt?.662:.66)
    box(.066,.074,.18,carbon,-.506,.902,z)
    box(.072,.066,.176,black,-.5,.902,z)
    for(let k=-2;k<3;k++)box(.016,.002,.166,polished,-.46,.902+k*.013,z)
    box(.022,.012,.037,trim,-.454,.904,z)
    cord(polished,.008,[[-.57,.83,side*.734],[-.25,.823,side*.74],[.19,.9,side*.754]])
    cord(seam,.002,[[-.57,.856,side*.733],[-.25,.848,side*.74],[.19,.921,side*.754]])
  }
  if(gt){
    box(.038,.152,.35,carbon,-.5,1.023,.39).rotation.z=.16
    box(.052,.158,.351,leather,-.542,1.016,-.39).rotation.z=.16
    for(const side of [-1,1]){
      for(let k=-2;k<=2;k++)box(.03,.002,.118,polished,-.462,.916+k*.009,side*.125)
    }
    const dial=part(new T.CylinderGeometry(.067,.064,.04,48),polished,-.474,.882,0)
    dial.rotation.z=Math.PI/2
    part(new T.CircleGeometry(.06,48),black,-.452,.882,0).rotation.y=Math.PI/2
    part(new T.TorusGeometry(.051,.002,5,48),polished,-.45,.882,0).rotation.y=Math.PI/2
    const ticks=[0x62c2ff,0xede3d2,0xf64c37].map(color=>new T.MeshBasicMaterial({color}))
    for(let j=0;j<38;j++){
      const a=j*.143-1.07
      box(.003,.008,.002,ticks[j<8?0:j>29?2:1],-.447,.882+.044*Math.sin(a),.044*Math.cos(a)).rotation.x=-a
    }
    const dialText=surface(group,.063,.033,-.443,.882,0)
    const c=dialText.ctx
    c.fillStyle='#101115';c.fillRect(0,0,768,405);c.fillStyle='#fff';c.font='500 265px system-ui';c.fillText('21.5°',34,300)
    dialText.map.needsUpdate=true
  }else{
    box(.041,.133,.336,black,-.504,1.022,.39).rotation.z=.16
    box(.038,.044,.45,polished,-.487,.876,0)
    box(.052,.03,.436,black,-.48,.876,0)
  }
  const hood=part(new T.SphereGeometry(1,36,18),shell,-1.52,.76,0)
  hood.scale.set(.95,.201,.949)
  box(1.89,.11,1.72,black,.55,1.525,0)
  box(.075,.097,1.6,black,-.386,1.474,0)
  box(1.56,.18,1.84,black,-.21,.295,0)
  // Passenger cushion, bolsters and quilted insert are visible during a right glance.
  box(.58,.128,.482,leather,.055,.523,-.419)
  box(.485,.082,.329,trim,.073,.579,-.419)
  for(const side of [-1,1]){
    const z=-.419+side*.193
    box(.558,.153,.096,leather,.063,.592,z).rotation.z=-.11
    cord(seam,.002,[[-.181,.672,z],[-.08,.684,z],[.232,.65,z]])
    box(.128,.643,.128,leather,.339,.818,z).rotation.z=-.19
  }
  box(.139,.75,.354,trim,.365,.888,-.419).rotation.z=-.19
  for(let i=0;i<7;i++){
    box(.005,.007,.294,leather,-.107+.055*i,.62,-.419)
    box(.008,.006,.296,leather,.254+.012*i,.717+.061*i,-.419)
  }
  box(.21,.36,1.84,black,-.652,.671,0)
  box(.53,.19,.32,leather,-.326,.697,0)
  box(.44,.025,.267,carbon,-.326,.798,0).rotation.z=-.13
  for(const side of [-1,1]){
    const z=.147*side
    cord(polished,.008,[[-.55,.833,z],[-.38,.805,z],[-.196,.795,z],[-.09,.76,z]])
    cord(seam,.0015,[[-.55,.82,z+side*.009],[-.38,.799,z+side*.009],[-.196,.782,z+side*.009]])
    box(.174,.016,.098,black,-.368,.818,side*.065).rotation.z=-.13
    if(gt)for(let n=0;n<3;n++)box(.023,.016,.05,polished,-.27+n*.036,.81-n*.005,side*.05)
  }
  for(const side of [-1,1]){
    box(1.6,.079,.144,black,0,.935,side*.821)
    box(1.39,.47,.13,leather,.016,.658,side*.803)
    box(.86,.185,.086,trim,-.09,.791,side*.766)
    box(.73,.042,.101,carbon,-.04,.728,side*.718)
    cord(polished,.006,[[-.443,.795,side*.723],[-.26,.754,side*.701],[.246,.751,side*.71]])
    cord(seam,.0012,[[-.463,.767,side*.721],[-.26,.713,side*.687],[.233,.715,side*.688]])
    box(.29,.025,.048,trim,-.121,.845,side*.726)
    const post=box(.078,1.21,.092,black,-.56,1.218,side*.752)
    post.rotation.z=-1.01
    cord(leather,.016,[[-1.02,.936,side*.723],[-.728,1.132,side*.723],[-.134,1.493,side*.723]])
  }
  box(.067,.119,.313,black,-.575,1.408,0)
  cord(black,.013,[[-.67,1.495,0],[-.615,1.456,0],[-.574,1.408,0]])
  box(.019,.100,.299,polished,-.546,1.408,0)
  const wheel=new T.Group();group.add(wheel);wheel.position.set(-.345,.951,.39)
  wheel.rotation.order='ZYX';wheel.rotation.z=.34
  const rim=new T.TorusGeometry(.173,.021,20,112),rp=rim.attributes.position
  for(let i=0;i<rp.count;i++){
    const x=rp.getX(i),y=rp.getY(i)
    rp.setY(i,y-(gt?.022:.028)*Math.max(0,(-y-.072)/.12)**2)
    rp.setX(i,x*(1+.04*Math.abs(y)))
  }
  rim.computeVertexNormals()
  part(rim,leather,0,0,0,wheel).rotation.y=Math.PI/2
  box(.041,.04,.337,gt?carbon:polished,0,0,0,wheel)
  if(gt){
    for(const side of [-1,1])box(.021,.126,.023,carbon,.005,-.099,side*.034,wheel).rotation.x=-side*.31
    part(new T.CylinderGeometry(.068,.077,.073,48),black,0,0,0,wheel).rotation.z=Math.PI/2
  }else{
    box(.072,.112,.165,leather,.005,0,0,wheel)
    box(.007,.005,.124,polished,.041,-.042,0,wheel)
  }
  part(new T.CylinderGeometry(.026,.026,.008,32),new T.MeshBasicMaterial({color:gt?0xf7c041:0xd1dafa}),.04,0,0,wheel).rotation.z=Math.PI/2
  for(const side of [-1,1]){
    box(.023,.046,.074,carbon,.027,0,.111*side,wheel)
    box(.029,.04,.065,black,.03,0,.111*side,wheel)
    for(let k=-1;k<=1;k++)box(.005,.006,.009,new T.MeshBasicMaterial({color:0xd1deed}),.046,.002,.111*side+k*.016,wheel)
    box(.018,.14,.031,black,-.04,.037,side*.12,wheel)
  }
  if(gt)part(horseGeometry(.037),black,.045,0,0,wheel).rotation.y=Math.PI/2
  else{
    part(new T.CylinderGeometry(.024,.024,.004,32),black,.045,0,0,wheel).rotation.z=Math.PI/2
    for(const side of [-1,1])box(.003,.031,.006,polished,.049,0,side*.007,wheel).rotation.x=.36
  }
  if(gt)part(new T.SphereGeometry(.019),new T.MeshBasicMaterial({color:0xff2822}),.03,-.04,-.11,wheel)
  if(!gt){
    box(.028,.215,.355,polished,-.481,1.015,0).rotation.z=.20
    box(.021,.211,.349,black,-.471,1.015,0).rotation.z=.20
  }
  for(const s of [-1,1]){
    const grip=Array.from({length:14},(_,j)=>[.004,.158*Math.sin((j-6)*.082),s*.157*Math.cos((j-6)*.082)])
    cord(leather,.014,grip,wheel)
    cord(seam,.0017,grip.map(([x,y,z])=>[x+.014,y,z]),wheel)
    if(gt)box(.013,.112,.028,carbon,-.031,.072,s*.112,wheel)
    for(let n=0;n<21;n++){
      const a=(n-10)*.049
      box(.002,.004,.0016,seam,.019,.157*Math.sin(a),s*.157*Math.cos(a),wheel).rotation.x=-a*s
    }
    box(.011,.018,.032,polished,.042,-.009,s*.111,wheel)
    for(let j=0;j<7;j++)box(.003,.013,.0015,black,.048,-.009,s*.111+(j-3)*.004,wheel)
  }
  box(.042,.012,.022,gt?seam:polished,0,.173,0,wheel)
  if(gt)part(new T.TorusGeometry(.067,.0025,5,48),polished,.038,0,0,wheel).rotation.y=Math.PI/2
  // Bake static trim separately from the rotating rim.
  for(const parent of [wheel,group]){
    const buckets=new Map()
    for(const o of [...parent.children]){
      if(!o.isMesh||o.material.map?.isCanvasTexture&&o.material!==carbon)continue
      o.updateMatrix()
      const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry
      if(!buckets.has(o.material))buckets.set(o.material,[])
      buckets.get(o.material).push(g.applyMatrix4(o.matrix))
      parent.remove(o)
    }
    for(const [m,list] of buckets)parent.add(new T.Mesh(mergeGeometries(list),m))
  }
  return wheel
}

export function makeCabins(fleet,path,scene,renderer){
  const {views,refresh}=mirrorFeed(renderer,scene)
  const glass=views[0].material
  const data=fleet.map(({group,paintMaterial},i)=>{
    const inside=new T.Group();group.add(inside)
    let wheel
    if(!i){
      wheel=new T.Group();group.add(wheel)
      wheel.position.set(-.30,1.012,.39);wheel.rotation.order='ZYX';wheel.rotation.z=.39
      const parts=[]
      group.traverse(o=>{
        if(o.isMesh && /SteeringWheel_Top/.test(o.name) && new T.Box3().setFromObject(o).min.y>.7)parts.push(o)
        if(o.isMesh && /INT_Dash|Int_DoorF|INT_Seat_Front|INT_Console/.test(o.material.name)){
          o.material=o.material.clone()
          o.material.color.setRGB(.76,.16,.20)
        }
      })
      for(const o of parts)wheel.attach(o)
    }else wheel=sportCabin(inside,i===1,paintMaterial)
    const mirror=new T.Mesh(new T.PlaneGeometry(i?.286:.211,i?.09:.059),glass)
    mirror.rotation.y=Math.PI/2
    if(i){
      // Trim the glass to the radiused bezel without clipping the reflected frame.
      const rounded=new T.Shape()
      rounded.moveTo(-.123,-.045)
      rounded.lineTo(.123,-.045);rounded.quadraticCurveTo(.143,-.045,.143,-.025)
      rounded.lineTo(.143,.025);rounded.quadraticCurveTo(.143,.045,.123,.045)
      rounded.lineTo(-.123,.045);rounded.quadraticCurveTo(-.143,.045,-.143,.025)
      rounded.lineTo(-.143,-.025);rounded.quadraticCurveTo(-.143,-.045,-.123,-.045)
      mirror.geometry.dispose();mirror.geometry=new T.ShapeGeometry(rounded)
      const uv=mirror.geometry.attributes.uv
      for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)/.286+.5,uv.getY(k)/.09+.5)
    }
    if(!i){
      mirror.material=glass.clone()
      mirror.material.depthTest=false
      mirror.material.depthWrite=false
      mirror.renderOrder=10
    }
    mirror.position.set(i?-.534:-.286,i?1.408:1.369,i?0:-.018)
    inside.add(mirror)
    if(i){
      const mat={paint:paintMaterial,trim:new T.MeshStandardMaterial({color:0x131820,roughness:.29,side:T.DoubleSide}),
        metal:new T.MeshStandardMaterial({color:0xa1adb7,metalness:.83,roughness:.18,side:T.DoubleSide}),
        indicator:new T.MeshBasicMaterial({color:0xe2f6ff})}
      for(const {side,material} of views.slice(1)){
        wingMirror(i===1,side,(key,g)=>inside.add(new T.Mesh(g,key==='lens'?material:mat[key])))
      }
    }
    let monitor
    if(i===1){
      // A driver-facing race display, with glass and bezel on the same local plane.
      const mount=new T.Group()
      mount.position.set(-.475,1.048,-.009)
      mount.rotation.order='YXZ';mount.rotation.y=-.165;mount.rotation.z=.16
      inside.add(mount)
      for(const [depth,width,height,radius,x,color] of [
        [.056,.361,.204,.015,-.022,0x151922],[.012,.356,.199,.006,.004,0x858993],
        [.009,.351,.194,.004,.009,0x08090c]
      ]){
        const frame=new T.Mesh(new RoundedBoxGeometry(depth,height,width,4,radius),
          new T.MeshStandardMaterial({color,roughness:.32,metalness:.52}))
        frame.position.x=x;mount.add(frame)
      }
      monitor=surface(mount,.336,.18,.014,0,0)
    }else monitor=i?surface(inside,.337,.20,-.45,1.015,0,.20):surface(inside,.275,.171,-.464,1.039,0,.30)
    const strip=i===0?surface(inside,1.30,.067,-.75,1.144,0,.45):surface(inside,.31,.117,-.47,1.022,.39,.16)
    return {inside,wheel,monitor,strip,hands:driver(inside,wheel,i),exterior:i?group.children.filter(o=>o!==inside):[]}
  })
  // The instrument map and city use the same OSM coordinates.
  const chart=document.createElement('canvas')
  chart.width=chart.height=2304
  const ink=chart.getContext('2d')
  ink.translate(1152,1152);ink.scale(2,2)
  ink.fillStyle='#223342';ink.fillRect(-576,-576,1152,1152)
  for(const [id,,,,points] of district.buildings){
    ink.fillStyle=id%2?'#36475a':'#405167'
    ink.beginPath();for(const pt of points)ink.lineTo(...pt)
    ink.fill()
  }
  ink.strokeStyle='#637384';ink.lineWidth=2.6
  for(const road of district.roads){
    ink.beginPath();for(const pt of road)ink.lineTo(...pt)
    ink.stroke()
  }
  let last=-1
  return (s,i,assist,cue)=>{
    const active=s.cameraMode===1 && s.mode!=='title'
    data.forEach((item,j)=>{
      item.inside.visible=active&&i===j
      for(const part of item.exterior)part.visible=!item.inside.visible
      if(item.wheel)item.wheel.rotation.x=i===j?-s.steer*1.62:0
    })
    if(!active)return
    const now=performance.now()
    data[i].hands()
    refresh(s,i,now)
    if(now-last<(i===1?33:60)&&data[i].rendered)return
    data[i].rendered=true
    last=now
    const {monitor,strip}=data[i]
    const speed=Math.round(s.speed*3.6)
    const c=monitor.ctx,w=c.canvas.width,h=c.canvas.height
    c.fillStyle='#101a2b';c.fillRect(0,0,w,h)
    const a=pathPose(path,s.previousProgress)
    c.save();c.beginPath();c.rect(0,0,w,h);c.clip()
    c.translate(i===1?598:w*.48,i===1?h*.59:h*.69);c.rotate(-Math.atan2(a.tz,a.tx)-Math.PI/2)
    c.translate(-s.x*2,-s.z*2)
    c.drawImage(chart,-1152,-1152)
    c.lineJoin='round'
    for(const [color,width] of [['#0a1723',24],['#338ef9',15],['#84eaff',4]]){
      c.strokeStyle=color;c.lineWidth=width;c.beginPath()
      for(const p of path)c.lineTo(p.x*2,p.z*2)
      c.closePath();c.stroke()
    }
    c.restore()
    c.fillStyle='white';c.font='bold 50px system-ui';c.fillText('▲',i===1?574:w*.45,i===1?h*.62:h*.72)
    c.fillStyle='#08111bea';c.fillRect(0,0,w,78)
    c.fillStyle=assist?'#5efad5':'white';c.font='bold 32px system-ui'
    c.fillText((assist?'共驾   ':'导航   ')+cue,24,51)
    c.fillStyle='#fff';c.fillText(speed+' km/h',530,52)
    c.fillStyle='#08111bef';c.fillRect(0,h-61,w,61)
    c.fillStyle='#d3e3f5';c.font='500 26px system-ui'
    c.fillText('成都   /   金融城',24,h-21)
    if(i===2){
      c.fillStyle='#101d2bea';c.beginPath();c.roundRect(17,96,222,197,17);c.fill()
      c.fillStyle='#e9f5ff';c.font='bold 28px system-ui';c.fillText('Z7  ULTRA',36,141)
      c.font='23px system-ui';c.fillText('第 '+s.lap+' 圈   '+s.climate,36,184)
      c.fillText('氮气  '+Math.round(s.nitro)+'%',36,235)
      c.fillStyle='#5cf9d0';c.fillRect(36,257,1.78*s.nitro,6)
      c.fillStyle='#fff';c.font='25px system-ui';c.fillText('21.5°      AUTO      21.5°',436,h-21)
    }else if(i===1){
      const accent=s.boosting?'#62f5ff':'#ffc044'
      // Keep the route visible on the right and place all telemetry inside the main glass.
      c.fillStyle='#080c12';c.fillRect(0,0,435,h)
      c.fillRect(0,0,w,78);c.fillRect(0,h-74,w,74)
      c.textAlign='center'
      const text=(msg,x,y,size,ink='white')=>{
        c.fillStyle=ink;c.font='700 '+size+'px system-ui';c.fillText(msg,x,y)
      }
      text(s.boosting?'NITRO':assist?'PILOT':'SPORT',103,48,34,accent)
      text('P'+s.rank+' / 4',307,48,32)
      text('LAP   '+s.lap+' / 3',594,48,32)
      for(let j=0;j<34;j++){
        const angle=2.66+j*.126
        c.beginPath();c.arc(201,223,134,angle,angle+.093)
        c.strokeStyle=j>s.rpm/235?'#323945':j>=29?'#ff4338':accent
        c.lineWidth=j%4?10:19;c.stroke()
      }
      text(speed,201,234,101)
      text('km/h',201,274,30,accent)
      text(s.gear,201,324,42)
      text(Math.round(s.rpm/10)*10+' RPM',198,h-24,33)
      text('N₂O   '+Math.round(s.nitro)+'%',592,h-31,34,accent)
      c.fillStyle='#303746';c.fillRect(445,h-18,300,9)
      c.fillStyle=accent;c.fillRect(445,h-18,3*s.nitro,9)
      c.textAlign='left'
    }
    monitor.map.needsUpdate=true
    const d=strip.ctx,H=d.canvas.height
    d.fillStyle='#070c14';d.fillRect(0,0,768,H)
    d.fillStyle='#fff';d.font='bold '+Math.round(H*.76)+'px system-ui'
    d.fillText(speed,i?95:51,H*.76)
    d.fillStyle=assist?'#65ffcd':'#bad8ff';d.font='bold '+Math.round(H*.50)+'px system-ui'
    d.fillText(i?'D':('km/h     D       '+cue+'           '+(assist?'PILOT ON':'YU7 GT')),i?565:126,H*.7)
    if(i){
      const gt=i===1,accent=gt?'#ffc441':'#8bfbf0'
      const bg=d.createRadialGradient(384,145,15,384,145,381)
      bg.addColorStop(0,gt?'#392313':'#173247');bg.addColorStop(.62,'#081017');bg.addColorStop(1,'#020509')
      d.fillStyle=bg;d.fillRect(0,0,768,H)
      d.textAlign='center'
      if(gt){
        for(let n=0;n<=40;n++){
          const a=2.52+n*.11
          d.beginPath();d.arc(384,172,146,a,a+.085)
          d.strokeStyle=n>s.rpm/200?'#35434f':n>34?'#ff4436':accent
          d.lineWidth=n%5?7:15;d.stroke()
          if(n%5===0){
            d.fillStyle=n>30?'#ff5757':'#d8dfeb';d.font='bold 23px system-ui'
            d.fillText(n/5,384+Math.cos(a)*117,181+Math.sin(a)*117)
          }
        }
      }else{
        d.fillStyle=accent;d.fillRect(72,237,624*s.nitro/100,5)
      }
      d.font='600 86px system-ui';d.fillStyle='white';d.fillText(speed,384,145)
      d.font='24px system-ui';d.fillStyle=accent;d.fillText('km/h',384,179)
      d.font='600 31px system-ui';d.fillText(gt?'V12':'Z7',114,91)
      d.fillText(gt?s.gear:'D',654,91)
      d.font='22px system-ui';d.fillText(assist?'PILOT':'SPORT',114,144)
      d.fillText((gt?Math.round(s.rpm/100)*100+' rpm':Math.round(s.nitro)+'%'),654,144)
    }
    strip.map.needsUpdate=true
  }
}
