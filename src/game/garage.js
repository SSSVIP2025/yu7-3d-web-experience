import {wingMirror} from './mirrors.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import parts from './coupe-parts.js'

// Blender exports local vertices in tenths of a millimetre. Decode once per
// part and clone before transforming so construction stays synchronous.
const originals=new Map()
function sculpt(name) {
  if(!originals.has(name)){
    const packed=Uint8Array.from(atob(parts[name]),c=>c.charCodeAt(0))
    const count=new Uint16Array(packed.buffer,0,1)[0]
    const positions=new Int16Array(packed.buffer,2,3*count)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setIndex(new T.BufferAttribute(new Uint16Array(packed.buffer,2+6*count),1))
    g.scale(.0001,.0001,.0001)
    g.computeVertexNormals()
    originals.set(name,g)
  }
  return originals.get(name).clone()
}

const { lerp, smoothstep, clamp } = T.MathUtils
const tau = Math.PI * 2
const bell = x => Math.exp(-x*x)
const v3 = p => new T.Vector3(...p)

// Piecewise cubic Hermite interpolation in metres, with zero slopes at extrema.
function section(rows) {
  const slopes = rows.map((row, i) => row.map((v,j) => {
    const a = rows[i-1], b = rows[i+1]
    const l = a && (v-a[j]) / (row[0]-a[0]), r = b && (b[j]-v) / (b[0]-row[0])
    if (!a || !b) return l ?? r
    return l*r > 0 ? 2*l*r/(l+r) : 0
  }))
  return x => {
    let i=0
    while (i<rows.length-2 && x>rows[i+1][0]) i++
    const a=rows[i], b=rows[i+1], dx=b[0]-a[0], t=clamp((x-a[0])/dx,0,1)
    return a.slice(1).map((v,j) => lerp(v,b[j+1],t*t*(3-2*t))
      + dx*t*(1-t)*((1-t)*slopes[i][j+1]-t*slopes[i+1][j+1]))
  }
}

// x is forward-negative. Width, shoulder, bonnet centre and fender crown
// are independently controlled so that highlights rake across the arches.
const ferrari = [
  [-2.4865,.921,.746,.762,.808],[-2.39,.952,.796,.805,.875],[-2.13,.984,.886,.854,.972],
  [-1.6,1.009,.973,.935,1.062],[-1.22,.988,.954,.966,1.033],[-.76,.951,.951,.997,1.007],
  [-.25,.943,.978,1.006,1.013],[.45,.946,.997,1.029,1.037],[1,.992,1.028,1.075,1.09],
  [1.53,1.014,1.059,1.101,1.118],[2,.989,1.073,1.107,1.121],[2.39,.963,1.019,1.115,1.097],
  [2.4865,.926,.968,1.086,1.059]
]
const shangjie = [
  [-2.518,.907,.531,.566,.598],[-2.426,.93,.627,.65,.689],[-2.17,.953,.736,.744,.815],
  [-1.63,.982,.854,.852,.924],[-1.22,.965,.875,.913,.932],[-.83,.949,.891,.935,.94],
  [-.14,.943,.906,.948,.951],[.59,.952,.93,.976,.98],[1.16,.977,.965,1.012,1.02],
  [1.48,.988,.977,1.03,1.047],[1.9,.971,.976,1.029,1.04],[2.34,.947,.957,1.025,1.016],
  [2.518,.898,.898,.989,.978]
]

export function horseGeometry(height){
    const shape=new T.Shape()
    const path=[[-.26,.28],[-.19,.41],[-.27,.5],[-.11,.464],[.019,.391],[.082,.26],
      [.083,.124],[.179,-.041],[.234,-.151],[.33,-.06],[.352,.051],[.405,.092],
      [.39,-.086],[.317,-.17],[.233,-.18],[.167,-.25],[.24,-.431],[.208,-.47],
      [.13,-.42],[.083,-.266],[-.046,-.342],[-.179,-.45],[-.202,-.38],
      [-.082,-.266],[-.042,-.105],[-.113,.053],[-.235,.019],[-.293,-.13],
      [-.341,-.115],[-.295,.106],[-.135,.16],[-.307,.142],[-.444,.046],
      [-.447,.112],[-.295,.226],[-.084,.24],[-.079,.352],[-.148,.357],[-.198,.248]]
    path.forEach(([x,y],i)=>shape[i?'lineTo':'moveTo'](x*height,y*height))
    shape.closePath()
    return new T.ExtrudeGeometry(shape,{depth:.004,bevelEnabled:false})
}

export function coupe(gt,cityMap) {
  const group = new T.Group(), wheels=[], frontWheels=[], pivots=[]
  group.name = gt ? 'Purosangue' : 'Z7_Ultra'
  function assembly(name,parent=group) {
    const part=new T.Group()
    part.name=name
    parent.add(part)
    return part
  }
  const body=assembly('Body'), roof=assembly('Canopy')
  const finish=(color,metalness=.35,roughness=.3)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide})
  const paint = new T.MeshPhysicalMaterial({
    color:gt?0xd81320:0xe22b95, metalness:.54,roughness:.215,clearcoat:1,
    clearcoatRoughness:.084,side:T.DoubleSide,envMapIntensity:1.2,
  })
  paint.name='CarPaint'
  const glass=finish(0x0c1826,.48,.09), trim=finish(0x14161c,.49,.25)
  const glazing=finish(0x142637,.26,.095)
  glazing.transparent=true
  glazing.opacity=.765
  glazing.depthWrite=false
  glazing.envMapIntensity=1.38
  glazing.name='Smoked windows'
  if(cityMap){
    // Approximate the surrounding light field without a second scene render.
    for(const m of [paint,glazing,glass]){
      m.onBeforeCompile=shader=>{
        shader.uniforms.cityMap={value:cityMap}
        shader.fragmentShader='uniform sampler2D cityMap;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 eye=normalize(vViewPosition);
          vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
          float fresnel=pow(1.-abs(dot(eye,normal)),3.);
          float azimuth=atan(ray.x,ray.z)*.78+dot(cameraPosition.xz,vec2(.012,.009));
          vec2 coords=vec2(azimuth,ray.y*.79+.01);
          float mask=smoothstep(-.08,.14,ray.y)*(1.-smoothstep(.50,.91,ray.y));
          outgoingLight+=texture2D(cityMap,coords).rgb*mask*(.115+.55*fresnel);
          #include <opaque_fragment>
        `)
      }
    }
  }
  const leather=finish(gt?0x884329:0xafa094,.04,.59)
  const piping=finish(gt?0x552a20:0x927979,.09,.55)
  const graphite=finish(0x282b30,.68,.24)
  glass.name='Glazing'
  const rubber=finish(0x141416,.01,.75), black=finish(0x050508,.04,.54)
  const alloy=finish(0xc8cacc,.8,.21), steel=finish(0x606771,.7,.31), yellow=finish(0xffaf00,.22)
  const red=finish(0x78010a,.5,.17)
  const brakeMaterial=new T.MeshStandardMaterial({emissive:0xec0008,color:0x9a0102,emissiveIntensity:3,side:T.DoubleSide})
  const white=new T.MeshBasicMaterial({color:0xeaffff,toneMapped:false,side:T.DoubleSide})
  const batches=new Map()
  function add(m,g,parent=body) {
    if(!batches.has(parent)) batches.set(parent,new Map())
    const mats=batches.get(parent)
    if(!mats.has(m)) mats.set(m,[])
    g.deleteAttribute('uv')
    if(!g.index) g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
    mats.get(m).push(g)
  }
  function skin(m,n,k,at,parent,surface) {
    const p=[], ids=[]
    for(let i=0;i<=n;i++) for(let j=0;j<=k;j++){
      const a=p.length/3
      p.push(...at(i/n,j/k,i,j))
      if(i&&j) ids.push(a-k-2,a-1,a,a-k-2,a,a-k-1)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setIndex(ids)
    g.computeVertexNormals()
    if(surface){
      // Match reflected highlights along the independently tessellated body patches.
      const normal=g.attributes.normal, v=new T.Vector3(),target=new T.Vector3()
      for(let i=0;i<=n;i++)for(let j=0;j<=k;j++){
        const idx=i*(k+1)+j, u=i/n, t=j/k
        const z=p[idx*3+2], sign=Math.sign(z)
        v.fromBufferAttribute(normal,idx)
        const blend=(x,y,z,f)=>{
          target.set(x,y,z).normalize()
          if(v.dot(target)<0)target.negate()
          v.lerp(target,f).normalize()
        }
        if(surface==='end'){
          blend(Math.sign(p[idx*3])*.24,0,sign,smoothstep(Math.abs(u-.5)*2,.83,1))
          blend(Math.sign(p[idx*3])*.73,1,sign*.48,smoothstep(t,.84,1))
        }else if(surface==='deck'){
          blend(0,.68,sign,smoothstep(Math.abs(z),.86,.923))
          const nearTip=p[idx*3]<0?1-u:u
          blend(Math.sign(p[idx*3])*.73,1,sign*.48,smoothstep(nearTip,.93,1))
        }else{
          blend(0,.68,sign,smoothstep(t,.85,1))
          if(surface==='nose'||surface==='tail')blend(surface==='nose'?-.24:.24,0,sign,
            smoothstep(surface==='nose'?1-u:u,.78,1))
        }
        normal.setXYZ(idx,v.x,v.y,v.z)
      }
    }
    add(m,g,parent)
  }
  function stroke(m,r,points,parent,segments=points.length*2) {
    const curve=new T.CatmullRomCurve3(points.map(v3))
    add(m,new T.TubeGeometry(curve,segments,r,5,false),parent)
  }
  function oval(m,c,s,parent) {
    add(m,new T.SphereGeometry(1,18,10).scale(...s).translate(...c),parent)
  }
  function box(m,c,s,parent) {add(m,new T.BoxGeometry(...s).translate(...c),parent)}
  // A tapering inset specified by rails. Both rails follow the host surface.
  function band(m,rows,at,n=24,k=4,parent) {
    const profile=section(rows)
    skin(m,n,k,(u,v)=>{
      const x=lerp(rows[0][0],rows.at(-1)[0],u)
      const [a,b]=profile(x)
      return at(x,lerp(a,b,v))
    },parent)
  }

  const L=gt?2.4865:2.518, axle=gt?[-1.48,1.538]:[-1.55,1.45]
  const radius=gt?[.369,.387]:[.353,.358]
  const floor=gt?.197:.139
  const shape=section(gt?ferrari:shangjie)
  const zAt=(x,y)=>{
    const [w,h]=shape(x)
    const t=clamp((y-floor)/(h-floor),0,1)
    const waist=bell(x/.92)
    const haunch=bell((x-1.33)/.68)+.81*bell((x+1.49)/.64)
    const crease=.793-.055*x-.11*bell((x-.73)/.3)
    return w-.079*(1-t)**3 - .045*smoothstep(Math.abs(x),1.96,L)*(1-t)**2 - .027*t**11
      + haunch*.016*bell((t-.81)/.152)
      - waist*((gt?.074:.04)*bell((t-.28-.081*x)/.22)
        + (gt?.026:.015)*bell((t-crease)/.07))
      + .008*bell((t-.902)/.035)
  }
  const longitudinal=(x,z,y)=>{
    const f=smoothstep(Math.abs(x),1.88,L)
    const bend=(x<0?.214:.155)*z*z + (x<0?.215:.164)*z**8
    const shoulder = x>0
      ? .053*bell((y-.714)/.126) - .02*bell((y-.49)/.08)
      : .025*bell((y-(gt?.65:.425))/.075)
    const recess=x<0 && gt ? .038*bell((y-.445)/.117)*bell(z/.607) : 0
    return x-Math.sign(x)*f*(bend + .052*bell((y-floor)/.12) + shoulder+recess)
  }
  function side(x,y,s,d=0) {
    const z=zAt(x,y)
    return [longitudinal(x,z,y),y,s*(z+d)]
  }
  function top(x,z,lift=0) {
    const [,h,c,b]=shape(x)
    const v=Math.abs(z)/zAt(x,h)
    const ridge=bell((v-.816)/.154)
    const y=c+(b-c)*ridge + .019*bell((v-.57)/.058)*smoothstep(-x,.8,1.6)
      -(c-h+(b-c)*ridge)*v**12
    return [longitudinal(x,z,y),y+lift,z]
  }
  function end(s,z,y,d=0){
    return [longitudinal(s*L,z,y)+s*d,y,z]
  }
  // A tiny cast relief used on the grille, tailgate and fender shields.
  function relief(material,center,height,angle) {
    const g=horseGeometry(height)
    add(material,g.rotateY(angle).translate(...center))
  }
  // Open the tub under the glass. Decks and sills meet at the same stations.
  const cowl=gt?-.81:-1, parcel=gt?1.57:1.61
  for(const [a,b] of [[-L,cowl],[parcel,L]])skin(paint,46,72,(u,v)=>{
    const x=lerp(a,b,u)
    return top(x,(v*2-1)*zAt(x,shape(x)[1]))
  },body,'deck')
  for(const s of [-1,1]){
    skin(paint,64,11,(u,v)=>{
      const x=lerp(cowl,parcel,u)
      return top(x,s*lerp(.791,zAt(x,shape(x)[1]),v))
    })
    skin(trim,60,4,(u,v)=>{
      const x=lerp(cowl,parcel,u)
      const [xx,y,z]=top(x,s*.791)
      return [xx,lerp(.304,y+.003,v),z-s*.044*(1-v)]
    })
  }
  for(const s of [-1,1]){
    const x=L*s, h=shape(x)[1], w=zAt(x,h)
    skin(paint,60,24,(u,v)=>{
      const y=lerp(floor,h,v), z=(u*2-1)*zAt(x,y)
      return end(s,z, y+(top(x,(u*2-1)*w)[1]-h)*v**4)
    },body,'end')
    skin(trim,48,5,(u,v)=>{
      const z=(u*2-1)*zAt(x,floor)
      return end(s,z,floor-.022+.05*v, .02+.014*Math.sin(v*Math.PI))
    })
  }
  box(black,[0,.23,0],[4.43,.09,1.26])
  // Wheel wells are cut out of the skin, with a return lip and inner liner.
  for(const s of [-1,1]) {
    const arc=radius.map(r=>r+(gt?.052:.026))
    const segments=[[-L,axle[0]-arc[0]],[axle[0]+arc[0],axle[1]-arc[1]],[axle[1]+arc[1],L]]
    for(const [a,b] of segments) {
      skin(paint,Math.ceil((b-a)*27),26,(u,v)=>{
        const x=lerp(a,b,u)
        return side(x,lerp(floor,shape(x)[1],v),s)
      },body,a===-L?'nose':b===L?'tail':'door')
    }
    for(const [i,cx] of axle.entries()){
      const r=radius[i], R=arc[i]
      skin(paint,48,12,(u,v)=>{
        const x=cx+R*Math.cos(u*Math.PI)
        return side(x,lerp(r+R*Math.sin(u*Math.PI),shape(x)[1],v),s)
      },body,'arch')
      function archPoint(u,v) {
        const a=clamp((u-.1)/.8,0,1)*Math.PI
        const d=R+v
        const y=r+d*Math.sin(a)-(r-floor)*Math.max(0,Math.abs(u-.5)*10-4)
        return [cx+d*Math.cos(a),y]
      }
      skin(gt?trim:paint,60,6,(u,v)=>{
        const [x,y]=archPoint(u,v*(gt?.061:.021))
        return side(x,y,s,.003+.009*Math.sin(v*Math.PI))
      })
      skin(black,60,1,(u,v)=>{
        const [x,y]=archPoint(u,0)
        return side(x,y,s,.004-.38*v)
      })
      add(black,new T.CircleGeometry(R+.005,48,-.49,Math.PI+.98).translate(cx,r,s*.646))
    }
    band(trim,[[-1.05,floor-.018,floor+.06],[-.87,floor-.03,floor+.047],[.35,floor-.029,floor+.061],[.91,floor-.027,floor+(gt?.178:.083)],[1.09,floor-.025,floor+.108]],
      (x,y)=>side(x,y,s,.044),48)
    stroke(steel,.006,[[-1.03,.02],[-.61,.009],[.52,.017],[.99,.054]].map(([x,y])=>side(x,floor+y,s,.05)))
    const seam=points=>{
      const path=new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x,y,0)))
      stroke(black,.0037,path.getPoints(80).map(({x,y})=>side(x,y,s,.005)),body,80)
    }
    seam([[-.82,.94],[-.905,.84],[-.922,.66],[-.9,.44],[-.83,floor+.068],[-.69,floor+.058],[.22,floor+.064],[.86,floor+.117],[.981,.48],[1.061,.706],[1.25,.968]])
    seam([[.277,shape(.277)[1]],[.266,.88],[.253,.71],[.241,.49],[.2,floor+.067]])
    if(s===1){
      const cx=gt?1.96:1.81,cy=gt?.897:.82
      const lid=Array.from({length:25},(_,j)=>{
        const a=j*Math.PI/12, f=t=>gt?t:Math.sign(t)*Math.sqrt(Math.abs(t))
        return side(cx+.105*f(Math.cos(a)),cy+.076*f(Math.sin(a)),s,.006)
      })
      stroke(trim,.003,lid,body,36)
    }
    for(const x of gt?[.108]:[.062,1.019]){
      const y=gt?.87:.817+x*.042
      band(black,[[x-.094,y-.002,y+.002],[x-.077,y-.015,y+.015],[x+.078,y-.014,y+.015],[x+.095,y-.001,y+.002]],(a,b)=>side(a,b,s,.005),18,3)
      band(paint,[[x-.087,y-.001,y+.001],[x-.075,y-.01,y+.011],[x+.074,y-.009,y+.011],[x+.086,y,y+.001]],(a,b)=>side(a,b,s,.009),18,3)
      stroke(steel,.0018,[-.071,0,.071].map(d=>side(x+d,y+.009,s,.011)))
    }
    if(gt){
      band(trim,[[-1.073,.68,.71],[-1.019,.633,.802],[-.967,.556,.885],[-.939,.54,.849]],(x,y)=>side(x,y,s,.007))
      band(black,[[-1.05,.681,.709],[-.977,.613,.847],[-.951,.591,.822]],(x,y)=>side(x,y,s,.011))
      stroke(trim,.004,[[-2.486,.746],[-2.326,.791],[-1.96,.853],[-1.54,.869],[-1.17,.86],[-.963,.871]].map(([x,y])=>side(x,y,s,.005)))
      band(yellow,[[-1.135,.848,.904],[-1.094,.812,.91],[-1.054,.848,.904]],(x,y)=>side(x,y,s,.011),10)
      relief(black,side(-1.096,.867,s,.016),.065,s>0?0:Math.PI)
    } else {
      band(trim,[[-1.112,.72,.77],[-.928,.736,.778]],(x,y)=>side(x,y,s,.009),8)
      oval(glass,side(-1.032,.746,s,.02),[.022,.021,.013])
    }
    // Shut line around the sculpted hood, following the raised fender.
    const hood=gt?[[-2.43,.54],[-2.195,.601],[-1.63,.668],[-1.16,.755],[-.953,.808]]:
      [[-2.399,.002],[-2.378,.4],[-2.279,.502],[-1.8,.61],[-1.338,.727],[-1.161,.795]]
    const hoodEdge=new T.CatmullRomCurve3(hood.map(([x,z])=>new T.Vector3(x,0,z)))
    stroke(trim,.0032,hoodEdge.getPoints(54).map(({x,z})=>top(x,z*s,.003)),body,54)
  }
  // Low-poly inner tub, leather seats, console, dual cowls and steering wheel.
  // These stay on the chassis during the cutaway, unlike the mirror and glass.
  const seatBase=gt?.556:.445
  box(black,[.25,.346,0],[2.92,.119,1.53])
  box(trim,[parcel-.083,.709,0],[.19,.632,1.59])
  box(black,[cowl+.147,.66,0],[.323,.492,1.59])
  oval(trim,[cowl+.177,gt?.947:.874,0],[.236,.095,.793])
  box(trim,[.29,seatBase+.037,0],[1.853,.247,.259])
  oval(piping,[.24,seatBase+.159,0],[.285,.056,.127])
  box(graphite,[-.198,seatBase+.168,0],[.316,.021,.183])
  for(const s of [-1,1]){
    if(gt)oval(trim,[-.665,1.021,s*.39],[.184,.093,.323])
    stroke(leather,.016,[[-.61,.885,s*.736],[-.39,.91,s*.76],[.21,.908,s*.772],[1.29,.97,s*.774]])
    for(const rear of [false,true]){
      const x=rear?1.071:.123, y=seatBase+(rear?.044:0), z=s*.393
      const scale=rear?.862:1
      const fit=(m,name,h=0,dx=0)=>add(m,sculpt(name).scale(.976,scale,.977).translate(x+dx,y+h*scale,z))
      fit(leather,gt?'bucket':'touring')
      if(!gt){
        fit(leather,'pillow',.635,.133)
        for(const side of [-1,1])box(steel,[x+.146,y+.62*scale,z+.081*side],[.012,.103,.012])
      }
      oval(leather,[x-.183,y,z],[.29,.083,.246])
      for(const side of [-1,1]){
        const p=(dx,h,w)=>[x+dx,y+h*scale,z+side*w]
        stroke(piping,.005,[p(-.095,.114,.163),p(-.034,.31,.146),p(.026,.46,.161),p(.05,.527,.149)])
        oval(piping,p(-.169,.025,.21),[.249,.083,.052])
      }
      for(let i=0;i<4;i++){
        const h=.25+i*.045
        const dx=gt?-.054+i*.02:-.044+i*.017
        stroke(piping,.003,[[x+dx,y+h*scale,z-.133],[x+dx-.005,y+(h-.015)*scale,z],[x+dx,y+h*scale,z+.133]])
      }
    }
  }
  const wheelY=seatBase+.422
  add(black,new T.TorusGeometry(.174,.021,9,40).rotateY(Math.PI/2).rotateZ(-.346).translate(-.416,wheelY,.389))
  oval(trim,[-.48,wheelY-.027,.389],[.16,.072,.076])
  for(const s of [-1,1])stroke(graphite,.021,[[-.41,wheelY,.389],[-.42,wheelY-.026,.389+s*.117],[-.424,wheelY-.025,.389+s*.169]])
  if(gt){
    add(trim,new T.BoxGeometry(.04,.205,.361).rotateZ(.16).translate(-.501,1.048,0))
    add(glass,new T.BoxGeometry(.009,.181,.337).rotateZ(.16).translate(-.477,1.048,0))
  }else box(trim,[-.658,.967,0],[.024,.197,.361])

  // Glazing follows an arched roofline. Skew the A and C pillars toward
  // the cabin so the edges of each windscreen sweep around the body.
  const cabin=gt?[
    [-1.09,.965,.858],[-.975,1.049,.841],[-.465,1.377,.782],[-.128,1.515,.753],
    [.352,1.589,.753],[.89,1.562,.741],[1.318,1.464,.736],[1.65,1.298,.755],[2.088,1.08,.812]
  ]:[
    [-1.36,.88,.858],[-1.24,.957,.857],[-.665,1.301,.804],[-.339,1.414,.776],
    [.22,1.465,.754],[.67,1.441,.75],[1.08,1.376,.759],[1.738,1.173,.781],[2.25,.993,.807]
  ]
  const cap=section(cabin), start=cabin[0][0], stop=cabin.at(-1)[0]
  function canopy(x,v,s,lift=0){
    const [h,w]=cap(x)
    const skew=.27*bell((x-start)/.82)-.29*bell((x-stop)/.63)
    const xx=x+skew*v*v
    const base=shape(xx)[1]-.016
    return [xx,lerp(base,h,1-v**14*.83-v**4*.17)+lift*.9,s*(v*w+.144*v**10+lift*v)]
  }
  for(const s of [-1,1]){
    const at=(x,v,lift=0)=>canopy(x,v,s,lift)
    skin(glazing,94,44,(u,v)=>at(lerp(start,stop,u),v),roof)
    const header=gt?-.192:-.416
    skin(glass,44,20,(u,v)=>at(lerp(header,gt?1.313:1.34,u)+.072*v*v,.751*v,.002),roof)
    // A continuous painted rail rolls down to the rear haunch.
    const rails=gt?[
      [start,.818,1],[-.83,.796,.904],[-.36,.771,.856],[.23,.741,.842],
      [1,.714,.845],[1.32,.688,.871],[1.67,.674,.96],[1.76,.673,1],[stop,.663,1]
    ]:[
      [start,.855,1],[-1.15,.815,.934],[-.683,.755,.86],[0,.727,.834],[.809,.71,.84],
      [1.328,.69,.887],[1.659,.657,1],[stop,.638,1]
    ]
    band(paint,rails,(x,v)=>at(x,v,.006),86,15,roof)
    const rail=section(rails)
    const belt=(u,v)=>at(lerp(start,stop,u),.988+.012*v,.007)
    skin(trim,90,4,belt,roof)
    stroke(gt?graphite:steel,.004,Array.from({length:62},(_,i)=>{
      const x=lerp(rails[1][0],rails.at(-2)[0],i/61)
      return at(x,rail(x)[1]+.005,.012)
    }),roof,68)
    skin(trim,6,14,(u,v)=>at(.228+u*.094+.07*(1-v),lerp(.821,.991,v),.007),roof)
    skin(trim,4,12,(u,v)=>at(1.152+u*.031+.115*v,lerp(.863,.991,v),.008),roof)
    skin(graphite,74,2,(u,v)=>at(lerp(rails[1][0],rails.at(-2)[0],u),.986+.003*v,.009),roof)
    skin(trim,54,3,(u,v)=>at(start+.113+.053*u,v*.793,.007),roof)
    skin(trim,46,3,(u,v)=>at(stop-.137+.072*u,v*.701,.008),roof)
    stroke(black,.008,[.02,.19,.38,.566,.759].map(v=>at(start+.167+.044*v,v,.016)),roof)
    skin(trim,46,3,(u,v)=>at(lerp(start+.15,stop-.13,u),rail(lerp(start+.15,stop-.13,u))[0]+.009*v-.006,.008),roof)
    skin(trim,56,2,(u,v)=>{
      const x=lerp(rails[1][0],rails.at(-2)[0],u)
      return at(x,rail(x)[1]+v*.01,.009)
    },roof)
    for(const x of gt?[-.192,1.37]:[-.416,1.34]){
      skin(trim,3,18,(u,v)=>at(x+.041*u+.072*v*v,.748*v,.004),roof)
    }
    const casing={paint,trim,metal:steel,indicator:white,lens:alloy}
    wingMirror(gt,s,(key,g)=>add(casing[key],g,roof))
  }
  box(trim,[gt?-.098:-.31,gt?1.391:1.309,0],[.052,.067,.218],roof)
  stroke(trim,.019,[[gt?-.098:-.31,gt?1.391:1.309,0],[gt?-.159:-.351,gt?1.505:1.414,0]],roof)
  if(gt){
    skin(trim,38,14,(u,v)=>{
      const z=(2*u-1)*.704
      return [1.267+.407*Math.sin(v*Math.PI)-.251*z*z,1.499-.083*z*z+.046*Math.cos(v*Math.PI),z]
    },roof)
    for(const s of [-1,1])stroke(trim,.024,[[1.318,1.45,s*.604],[1.505,1.446,s*.604],[1.567,1.455,s*.604]],roof)
    stroke(brakeMaterial,.009,[[1.657,1.503,-.23],[1.674,1.504,0],[1.657,1.503,.23]],roof)
  } else {
    oval(trim,[-.374,1.408,0],[.17,.055,.132],roof)
    oval(glass,[-.486,1.437,0],[.064,.031,.101],roof)
    oval(trim,[1.199,1.34,0],[.143,.058,.041],roof)
  }

  // Project trim onto the curved bumper skins. Each lamp has separate
  // dark bezels, reflectors and an emissive filament.
  for(const s of [-1,1]){
    const front=(d)=>(z,y)=>end(-1,s*z,y,d)
    const rear=(d)=>(z,y)=>end(1,s*z,y,d)
    const corner=(m,from,a,b,c,d,offset)=>skin(m,6,3,(u,v)=>{
      const p=rear(offset)(from,lerp(a,b,v))
      const q=side(L,lerp(c,d,v),s,offset*.48)
      return p.map((x,i)=>lerp(x,q[i],u))
    })
    band(graphite,[[0,floor-.028,floor+.009],[.47,floor-.024,floor+.012],[.78,floor-.014,floor+.034],[.814,floor,floor+.022]],front(.045),42,4)
    for(const z of [.39,.738]){
      const y=gt?.611:.39
      oval(trim,front(.006)(z,y),[.009,.013,.013])
      oval(paint,front(.011)(z,y),[.006,.009,.009])
    }
    if(gt){
      band(trim,[[0,.673,.702],[.5,.683,.718],[.815,.697,.768],[.907,.715,.777]],front(.008))
      band(black,[[.54,.686,.72],[.826,.694,.767],[.897,.72,.77]],front(.013))
      band(white,[[.516,.701,.713],[.8,.722,.743],[.895,.748,.756]],front(.021))
      stroke(white,.004,[[.809,.735],[.868,.747],[.891,.752]].map(([z,y])=>front(.024)(z,y)))
      for(let k=0;k<8;k++){
        const z=.57+k*.034,y=.707+k*.0036
        band(alloy,[[z,y-.012,y-.003],[z+.009,y-.011,y-.004]],front(.018),2,1)
      }
      band(black,[[.575,-2.446,-2.439],[.739,-2.466,-2.372],[.852,-2.434,-2.308],[.894,-2.412,-2.307]],
        (z,x)=>top(x,z*s,.008))
      band(glass,[[.634,-2.445,-2.438],[.739,-2.454,-2.39],[.878,-2.421,-2.34]],(z,x)=>top(x,z*s,.014))
      band(black,[[-2.4865,.71,.747],[-2.368,.782,.803],[-2.297,.815,.835]],(x,y)=>side(x,y,s,.006))
      band(black,[[0,.251,.564],[.49,.261,.57],[.612,.382,.584],[.695,.539,.58]],front(.007))
      band(trim,[[.56,.25,.383],[.633,.223,.582],[.797,.223,.598],[.882,.259,.55],[.89,.358,.445]],front(.011))
      band(black,[[.621,.263,.366],[.698,.255,.501],[.831,.257,.49],[.851,.286,.457]],front(.016))
      band(paint,[[.523,.256,.265],[.655,.224,.291],[.698,.223,.265],[.841,.229,.258],[.887,.26,.278]],front(.023))
      band(graphite,[[0,.213,.252],[.503,.215,.255],[.607,.21,.225],[.838,.207,.226]],front(.025))
      stroke(steel,.005,[[0,.259],[.467,.265],[.55,.294],[.641,.468],[.702,.499],[.826,.503]].map(([z,y])=>front(.023)(z,y)))
      for(const y of [.308,.352,.397,.442])band(graphite,[[.685,y,y+.007],[.823,y+.007,y+.013]],front(.022),8,1)
      band(steel,[[.629,.516,.562],[.795,.531,.563],[.847,.527,.55]],front(.019))
      for(let j=0;j<5;j++) {
        const z=.655+j*.035
        band(white,[[z,.529,.55],[z+.023,.53,.55]],front(.024),2,1)
      }
      for(let j=1;j<22;j++){
        const z=j*.026
        stroke(trim,.004,[[z-.045,.27+.105*(z/.56)**9],[z,.421],[z+.044,.56]].map(([a,b])=>front(.011)(a,b)),body,3)
      }
      for(let j=0;j<10;j++){
        const h=.283+j*.027
        band(j%2?graphite:steel,[[0,h,h+.006],[.49+.14*j/10,h,h+.006]],front(.011),12,1)
      }
      band(trim,[[0,.887,.944],[.35,.889,.967],[.548,.862,.994],[.753,.852,1.006],[.89,.895,.986]],rear(.009))
      for(const [a,b] of [[.34,.578],[.608,.884]]){
        const middle=(a+b)/2
        band(red,[[a,.917,.959],[middle,.896,.982],[b,.919,.974]],rear(.016),16)
        band(brakeMaterial,[[a,.932,.948],[middle,.95,.969],[b,.955,.974]],rear(.023),16,2)
        band(brakeMaterial,[[a,.917,.929],[middle,.908,.919],[b,.927,.938]],rear(.024),16,2)
        for(let k=0;k<7;k++){
          const z=a+.021+k*(b-a-.042)/7
          band(steel,[[z,.93,.943],[z+.009,.931,.945]],rear(.021),2,1)
        }
      }
      band(trim,[[2.016,.962,.973],[2.191,.923,.991],[L,.899,.967]],(x,y)=>side(x,y,s,.005))
      band(brakeMaterial,[[2.069,.956,.968],[2.235,.94,.954],[L,.945,.961]],(x,y)=>side(x,y,s,.011))
      corner(trim,.879,.895,.977,.899,.967,.012)
      corner(brakeMaterial,.883,.955,.974,.945,.961,.023)
      band(trim,[[0,.221,.445],[.384,.209,.448],[.58,.218,.48],[.77,.219,.478],[.86,.235,.352]],rear(.029),32,10)
      for(const z of [.548,.729]){
        const [x,y,zz]=rear(.05)(z,.338)
        add(alloy,new T.TorusGeometry(.074,.009,8,36).rotateY(Math.PI/2).translate(x+.021,y,zz))
        add(steel,new T.CylinderGeometry(.074,.074,.085,36,1,true).rotateZ(Math.PI/2).translate(x-.023,y,zz))
        add(black,new T.CircleGeometry(.072,36).rotateY(Math.PI/2).translate(x+.015,y,zz))
      }
      stroke(trim,.004,[[.6,.995],[.585,.845],[.541,.697],[.431,.59],[.387,.48]].map(([z,y])=>rear(.006)(z,y)))
    } else {
      // Flush swept-back headlamp covers, twin projectors, lower blade.
      const lens=(d)=>(z,x)=>top(x,s*z,d)
      band(trim,[[.461,-2.427,-2.424],[.571,-2.425,-2.262],[.728,-2.385,-2.128],[.847,-2.292,-2.123],[.865,-2.2,-2.16]],lens(.007),34,12)
      band(glass,[[.501,-2.41,-2.403],[.678,-2.384,-2.175],[.804,-2.337,-2.144],[.853,-2.215,-2.173]],lens(.012),26,10)
      band(white,[[.488,-2.419,-2.411],[.741,-2.361,-2.333],[.821,-2.307,-2.277],[.85,-2.216,-2.211]],lens(.019))
      for(let j=0;j<12;j++){
        const z=.617+j*.016
        const x=-2.278+.94*(z-.617)-1.834*(z-.617)**2
        band(steel,[[z,x-.031,x],[z+.009,x-.027,x+.006]],lens(.018),2,2)
      }
      for(const z of [.672,.769]) {
        const x=z<.7?-2.263:-2.213
        band(steel,[[z-.042,x-.037,x+.006],[z+.042,x-.026,x+.034]],lens(.02),8)
        band(white,[[z-.037,x-.015,x-.003],[z+.034,x-.004,x+.014]],lens(.025),8,2)
      }
      for(let i=0;i<26;i++){
        const z=.529+i*.011,x=-2.405+.13*(z-.529)+.78*(z-.529)**2
        band(white,[[z,x+.035,x+.039],[z+.005,x+.034,x+.039]],lens(.025),1,1)
      }
      band(black,[[0,.15,.357],[.399,.151,.349],[.65,.146,.294],[.761,.151,.176]],front(.007))
      band(paint,[[.433,.157,.346],[.515,.156,.333],[.69,.152,.26],[.738,.152,.179]],front(.012))
      band(black,[[.495,.177,.305],[.557,.175,.288],[.69,.171,.215],[.71,.167,.178]],front(.019))
      for(const y of [.196,.243,.29]) band(trim,[[0,y,y+.013],[.422,y,y+.013]],front(.012),14,1)
      band(black,[[.813,.319,.426],[.826,.296,.501],[.85,.354,.52],[.856,.46,.513]],front(.009))
      band(graphite,[[.813,.344,.417],[.829,.381,.48],[.845,.433,.491]],front(.013))
      band(trim,[[1.936,.911,.916],[2.097,.855,.941],[L,.848,.901]],(x,y)=>side(x,y,s,.004))
      band(brakeMaterial,[[1.983,.911,.916],[2.173,.898,.914],[L,.876,.889]],(x,y)=>side(x,y,s,.011))
      corner(trim,.835,.843,.901,.848,.901,.012)
      corner(brakeMaterial,.819,.876,.894,.876,.889,.021)
      band(trim,[[0,.831,.924],[.675,.829,.923],[.818,.838,.905],[.878,.873,.893]],rear(.011))
      band(brakeMaterial,[[0,.886,.906],[.682,.884,.908],[.826,.875,.895],[.861,.886,.889]],rear(.018))
      band(steel,[[.389,.845,.849],[.658,.841,.856],[.834,.857,.864]],rear(.017),24,2)
      for(let j=0;j<44;j++){
        const z=.005+j*.018
        band(red,[[z,.856,.879],[z+.014,.86,.879]],rear(.018),2,1)
      }
      // Individual reflectors behind the continuous light strip.
      for(let j=0;j<40;j++){
        const z=.016*j+.006
        band(red,[[z,.886,.903],[z+.006,.886,.89]],rear(.021),1,1)
      }
      band(glass,[[.692,.841,.862],[.805,.845,.868],[.873,.876,.881]],rear(.019),16,2)
      band(red,[[.392,.214,.229],[.578,.212,.235],[.619,.219,.225]],rear(.025))
      band(trim,[[0,.146,.381],[.489,.142,.379],[.706,.146,.328],[.819,.161,.182]],rear(.012))
      band(paint,[[.314,.222,.317],[.527,.226,.322],[.65,.19,.276],[.705,.185,.196]],rear(.019))
      const line=[[.67,.94],[.645,.825],[.632,.738],[.615,.65],[.597,.592],[.502,.552],[.25,.552],[0,.552]]
      stroke(trim,.004,line.map(([z,y])=>rear(.006)(z,y)))
    }
    for(const z of [.38,.74]){
      const h=gt?.525:.465
      oval(trim,rear(.007)(z,h),[.007,.014,.014])
      oval(paint,rear(.011)(z,h),[.006,.011,.011])
    }
    if(gt)band(red,[[.53,.414,.426],[.797,.41,.435],[.83,.428,.43]],rear(.034))
    for(const z of [.129,.282]) box(trim,[L-.089,.237,s*z],[.19,.134,.018])
  }
  if(gt){
    box(yellow,end(-1,0,.744,.007),[.014,.053,.045])
    relief(alloy,end(-1,0,.418,.034),.109,-Math.PI/2)
    relief(alloy,end(1,0,.752,.031),.095,Math.PI/2)
  } else {
    oval(alloy,top(-2.455,0,.006),[.048,.024,.021])
    oval(trim,end(1,0,.698,.006),[.018,.023,.013])
    oval(alloy,top(2.307,0,.006),[.032,.011,.023])
    // Flush model lettering shares the curvature of the hatch.
    const canvas=document.createElement('canvas')
    canvas.width=2048
    canvas.height=112
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='#1a1820'
    ctx.font='bold 70px "Microsoft YaHei",sans-serif'
    ctx.fillText('上汽集团',27,79)
    ctx.textAlign='right'
    ctx.font='italic bold 75px "Microsoft YaHei",sans-serif'
    ctx.fillText('尚界 Z7 ULTRA',2019,79)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    const g=new T.PlaneGeometry(1.138,.062,40,1)
    const p=g.attributes.position
    for(let i=0;i<p.count;i++)p.setXYZ(i,...end(1,-p.getX(i),.646+p.getY(i),.007))
    body.add(new T.Mesh(g,new T.MeshBasicMaterial({map,alphaTest:.31})))
  }
  function plate(s,y,label){
    const canvas=document.createElement('canvas')
    canvas.width=512
    canvas.height=144
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='#0d1119'
    ctx.fillRect(0,0,512,144)
    ctx.fillStyle='#fff'
    ctx.font=gt?'italic 700 59px Georgia':'600 74px Arial'
    ctx.textAlign='center'
    ctx.fillText(label,256,97)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    const o=new T.Mesh(new T.PlaneGeometry(.473,.133),new T.MeshBasicMaterial({map}))
    o.position.set(...end(s,0,y,.027))
    o.rotation.y=s*Math.PI/2
    body.add(o)
  }
  plate(1,gt?.536:.303,gt?'Purosangue':'Z7 ULTRA')
  if(!gt) plate(-1,.394,'Z7 ULTRA')
  // Keep calipers fixed to the steering knuckle while rotors, rims and
  // tread rotate. The offset differs between 22/23-inch and 20-inch wheels.
  for(const s of [-1,1])for(const [i,x] of axle.entries()){
    const r=radius[i], rim=gt?(i?.292:.28):.254, width=i?.148:.127
    const pivot=assembly('Knuckle'), wheel=assembly('Wheel',pivot)
    pivot.position.set(x,r,s*(gt?(i?.860:.8685):.972-width))
    pivots.push(pivot)
    wheels.push(wheel)
    if(!i) frontWheels.push(pivot)
    const ring=(m,r,t,z)=>add(m,new T.TorusGeometry(r,t,6,48).translate(0,0,s*z),wheel)
    const radial=(m,points)=>{
      const g=new T.LatheGeometry(points.map(([a,z])=>new T.Vector2(a,z*s)),56)
      add(m,g.rotateX(Math.PI/2),wheel)
    }
    radial(rubber,[[rim-.003,width-.01],[rim+.018,width],[r-.03,width-.004],
      [r-.008,width-.023],[r,width-.04],[r,.048],[r-.007,.044],[r-.007,.04],[r,.036],
      [r,.006],[r-.007,.003],[r-.007,-.003],[r,-.006],[r,-.036],[r-.007,-.04],[r-.007,-.044],
      [r,-.048],[r,-width+.04],[r-.008,-width+.021],[r-.03,-width],[rim,-width]])
    radial(trim,[[rim,width-.006],[rim-.015,width-.006],[rim-.017,-width],[.048,-width]])
    // Angled shoulder cuts and a valve stem rotate with the wheel.
    const cuts=[]
    for(let j=0;j<52;j++){
      const at=(da,dr,z)=>{
        const a=j*Math.PI/26+da
        return [(r+dr)*Math.cos(a),(r+dr)*Math.sin(a),s*z]
      }
      const a=at(0,.001,.049),b=at(.016,.001,.049),c=at(.054,.001,width-.04),d=at(.066,.001,width-.04)
      cuts.push(...a,...b,...c,...c,...b,...d)
    }
    const tread=new T.BufferGeometry()
    tread.setAttribute('position',new T.Float32BufferAttribute(cuts,3))
    tread.computeVertexNormals()
    add(black,tread,wheel)
    add(trim,new T.CylinderGeometry(.004,.006,.025,8).translate(0,rim-.024,s*(width-.015)),wheel)
    ring(alloy,rim-.006,.007,width-.006)
    ring(black,rim+.019,.002,width)
    ring(black,r-.028,.002,width-.004)
    const disc=(m,r,z)=>add(m,new T.CircleGeometry(r,44).translate(0,0,s*z),wheel)
    disc(steel,.205,width-.071)
    ring(trim,.117,.006,width-.068)
    ring(alloy,.19,.002,width-.068)
    oval(gt?yellow:red,[.161,0,s*(width-.053)],[.042,.109,.028],pivot)
    disc(trim,.066,width-.02)
    disc(gt?yellow:steel,.036,width-.016)
    const count=gt?5:7
    // Radial brushed faces over dark castings, with cross-drilled rotors.
    for(let n=0;n<count;n++){
      const angle=tau*n/count
      for(const sign of [-1,1]){
        const spoke=sculpt(gt?'forged':'split')
          .scale(rim/(gt?.28:.254),sign*rim/(gt?.28:.254),s)
          .rotateZ(angle).translate(0,0,s*(width-.005))
        add(graphite,spoke,wheel)
        const face=gt?[[.044,.014],[.091,.009],[.174,.044],[.224,.094],[.249,.114]]:
          [[.051,.007],[.109,.011],[.171,.04],[.215,.054],[.23,.075]]
        const line=face.map(([a,b],i)=>[a*rim/(gt?.28:.254),sign*b*rim/(gt?.28:.254),s*(width+[0,.002,.006,.001,-.004][i])])
        const xyz=line.map(([u,v,z])=>[u*Math.cos(angle)-v*Math.sin(angle),u*Math.sin(angle)+v*Math.cos(angle),z])
        stroke(gt?alloy:steel,gt?.009:.004,xyz,wheel,7)
      }
    }
    for(let n=0;n<5;n++){
      const a=tau*n/5
      add(alloy,new T.CylinderGeometry(.01,.009,.012,6).rotateX(Math.PI/2)
        .translate(.049*Math.cos(a),.049*Math.sin(a),s*(width-.011)),wheel)
    }
    for(let n=0;n<24;n++)for(let j=0;j<3;j++){
      const a=tau*n/24+j*.062, r=.145+j*.019
      add(black,new T.CircleGeometry(.005,6).translate(r*Math.cos(a),r*Math.sin(a),s*(width-.07)),wheel)
    }
    ring(alloy,.036,.003,width-.014)
  }
  // Batch rigid geometry by material, keeping pivots and canopy independent.
  for(const [part,materials] of batches)for(const [material,geometries] of materials){
    const mesh=new T.Mesh(mergeGeometries(geometries),material)
    mesh.castShadow=material===paint||material===rubber||material===glass
    mesh.receiveShadow=true
    part.add(mesh)
  }
  // Fit the body envelope around fixed axle stations. Mirrors stay on Canopy.
  const limits=new T.Box3().setFromObject(body,true)
  const maxWidth=Math.max(limits.max.z,-limits.min.z)
  const scaleWidth=(gt?1.014:.988)/maxWidth
  const scaleHeight=(gt?1.589:1.465)/new T.Box3().setFromObject(roof,true).max.y
  for(const mesh of [...body.children,...roof.children]){
    const g=mesh.geometry,p=g.attributes.position
    if(mesh.position.x>1.98)mesh.position.x=1.98+(mesh.position.x-1.98)*(L-1.98)/(limits.max.x-1.98)
    if(mesh.position.x<-1.94)mesh.position.x=-1.94+(mesh.position.x+1.94)*(L-1.94)/(-limits.min.x-1.94)
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)
      if(x<-1.94)p.setX(i,-1.94+(x+1.94)*(L-1.94)/(-limits.min.x-1.94))
      if(x>1.98)p.setX(i,1.98+(x-1.98)*(L-1.98)/(limits.max.x-1.98))
      p.setZ(i,p.getZ(i)*scaleWidth)
      const y=p.getY(i)
      if(y>1.10)p.setY(i,y-(1-scaleHeight)*y*smoothstep(y,1.10,1.39))
    }
    g.computeBoundingBox();g.computeBoundingSphere()
  }
  let explode=0
  return {
    group,wheels,frontWheels,paintMaterial:paint,brakeMaterial,
    diagnostics:{variant:group.name,source:'procedural',length:L*2,wheelbase:axle[1]-axle[0],wheelCount:wheels.length},
    get explode(){return explode},
    setExplode(value){
      explode=clamp(value,0,1)
      const f=smoothstep(explode,0,1)
      roof.position.y=f*1.086
      for(const [j,pivot] of pivots.entries()){
        const i=j%2
        pivot.position.z=(j<2?-1:1)*((gt?(i?.860:.8685):.972-(i?.148:.127))+f*.927)
      }
    }
  }
}
