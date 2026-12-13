import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'

export function wetRoad(world,road){
  const mirror=new Reflector(road.geometry.clone().rotateX(Math.PI/2),{textureWidth:512,textureHeight:288,multisample:0,clipBias:.0002})
  mirror.rotation.x=-Math.PI/2;mirror.position.y=.018
  const m=mirror.material
  m.transparent=true;m.depthWrite=false
  m.vertexShader='varying vec2 ground;\n'+m.vertexShader.replace('vUv =','ground = position.xy; vUv =')
  m.fragmentShader='varying vec2 ground;\n'+m.fragmentShader.replace(/vec4 base = texture2DProj[^;]*;[^;]*;/, `
    vec2 p=vUv.xy/vUv.w;
    float grain=fract(sin(dot(floor(ground*vec2(19.,37.)),vec2(12.9898,78.233)))*43758.5453);
    float wet=.5+.25*sin(ground.x*3.4+ground.y*1.1)+.25*cos(ground.y*6.3-ground.x*.8);
    p.y+=(grain-.5)*(.032+.042*wet);
    vec3 lamp=texture2D(tDiffuse,p).rgb*.5;
    lamp+=.25*(texture2D(tDiffuse,p+vec2(.001,.012)).rgb+texture2D(tDiffuse,p-vec2(.001,.012)).rgb);
    gl_FragColor=vec4(lamp, .22+.22*grain+.12*wet);
  `)
  const reflect=mirror.onBeforeRender
  let lastReflection=-Infinity
  mirror.onBeforeRender=function(renderer,scene,camera,...args){
    const now=performance.now()
    if(!renderer.getRenderTarget() && now-lastReflection>=31){
      lastReflection=now
      reflect.call(this,renderer,scene,camera,...args)
    }
  }
  mirror.name='Wet';road.name='Asphalt'
  world.add(mirror)
}

export function avenue(world,path,rand,texture,sign,box,materials){
  const basic=color=>new T.MeshBasicMaterial({color,toneMapped:false})
  const bronze=new T.MeshStandardMaterial({color:0x624944,metalness:.55,roughness:.35})
  const warm=basic(0xffd090),ice=basic(0x90deff),red=basic(0xff4936)
  const night=new T.Mesh(new T.SphereGeometry(1320,32,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 ray;
    void main(){
      vec3 n=normalize(ray);
      float h=max(0.,n.y);
      vec3 sky=mix(vec3(.18,.108,.14),vec3(.024,.071,.18),smoothstep(0.,.34,h));
      sky=mix(sky,vec3(.006,.012,.053),smoothstep(.12,.68,h));
      gl_FragColor=vec4(sky,1.);
      #include <colorspace_fragment>
    }`
  }))
  night.name='Dome';world.add(night)
  // Distant districts beyond the compressed race loop.
  for(let j=0;j<84;j++){
    const a=j*2.39996,r=790+rand()*115,x=Math.cos(a)*r,z=Math.sin(a)*r
    const h=42+rand()*145,w=21+rand()*28
    if(x>0 && Math.abs(z+389)<63)continue
    const top=j%3===0?ice:warm
    const tower=new T.BoxGeometry(w,h,w*.82)
    const uv=tower.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/53,uv.getY(i)*h/61)
    box(world,tower,materials[j%3],x,h/2,z)
    box(world,new T.BoxGeometry(w+.3,.83,w*.82+.3),top,x,h,z)
    if(j%4===1)box(world,new T.CylinderGeometry(.24,.5,24,6),red,x,h+12,z)
  }
  // Commercial frontage along the southern pavement of Jiaozi Avenue.
  const windowMat=materials[4]
  const names=[['摩方','THE MAGIC CUBE'],['朵云书院','DUOYUN BOOKS'],['镜中国','MIRROR'],['交子大道','JIAOZI AVENUE'],['盒子剧场','BOX LIVE']]
  for(let j=0;j<5;j++){
    const g=new T.Group();world.add(g);g.position.set(-179+j*85,0,-356)
    const levels=j===0?5:2
    for(let k=0;k<levels;k++){
      const floor=new T.Group();g.add(floor)
      floor.position.y=k*5.1;floor.rotation.y=(j%2?1:-1)*(k%2?.17:-.025)
      box(floor,new T.BoxGeometry(35,5,13),bronze,0,2.5,0)
      box(floor,new T.BoxGeometry(34,4.4,.2),k?materials[3]:windowMat,0,2.4,-6.55)
      box(floor,new T.BoxGeometry(36,.16,15),k%2?ice:warm,0,4.95,0)
      if(!k){
        box(floor,new T.BoxGeometry(35,.22,2.6),bronze,0,4.42,-7.7)
        box(floor,new T.BoxGeometry(35,.046,.09),warm,0,4.32,-8.95)
        for(const x of [-15,-8,8,15]){
          box(floor,new T.BoxGeometry(.16,4.4,.22),bronze,x,2.2,-8.6)
          box(floor,new T.BoxGeometry(2.8,.05,.24),warm,x,4.28,-7.35)
        }
      }
      for(let x=-17;x<=17;x+=3.4)box(floor,new T.BoxGeometry(.16,4.9,.45),bronze,x,2.45,-6.8)
    }
    const plate=new T.Mesh(new T.PlaneGeometry(14,3.5),new T.MeshBasicMaterial({map:sign(...names[j]),toneMapped:false}))
    plate.rotation.y=Math.PI;plate.position.set(0,6,-8.4);g.add(plate)
  }
  // Luminous street-tree canopies and pedestrian-scale lanterns.
  const halo=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    for(const [k,a] of [[0,1],[.08,.65],[.26,.21],[1,0]])g.addColorStop(k,'rgba(255,190,104,'+a+')')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
  const lightMat=new T.SpriteMaterial({map:halo,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.76})
  // Crossed cutout clusters preserve fine silhouettes at street level.
  const leafMap=texture(512,512,c=>{
    for(let i=0;i<5600;i++){
      const a=rand()*6.283,r=Math.sqrt(rand())*(169+29*Math.sin(7*a)+23*Math.cos(5*a)+rand()*36)
      const x=256+Math.cos(a)*r,y=256+Math.sin(a)*r
      const l=7+rand()*18+(1-y/512)*19
      c.fillStyle='hsl('+(85+rand()*56)+',32%,'+l+'%)'
      c.beginPath();c.ellipse(x,y,3+rand()*8,2+rand()*4,rand()*3,0,6.29);c.fill()
    }
  })
  const leaves=new T.PlaneGeometry(1,1)
  const foliage=new T.MeshStandardMaterial({map:leafMap,alphaTest:.38,side:T.DoubleSide,roughness:1,emissiveMap:leafMap,emissive:0x444438})
  foliage.name='Leaves'
  const sparks=[]
  for(let j=0;j<path.length;j+=4){
    const p=path[j]
    for(const side of [-1,1]){
      const x=p.x-p.tz*17*side,z=p.z+p.tx*17*side
      if(Math.abs(x-255)<17&&z<0)continue
      const h=4.1+rand()*2
      box(world,new T.CylinderGeometry(.105,.21,h,7),bronze,x,h/2,z)
      for(let k=0;k<7;k++){
        const a=k*2.4
        const crown=box(world,leaves,foliage,x+Math.sin(a)*1.15,h+rand()*1.4,z+Math.cos(a)*1.15)
        crown.scale.set(4.45+rand()*2.45,3.28+rand()*1.7,1)
        crown.rotation.set(rand()-.5,a,rand()-.5)
        const branch=box(world,new T.CylinderGeometry(.042,.095,2.5,5),bronze,x+Math.sin(a)*.69,h-.6,z+Math.cos(a)*.69)
        branch.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(Math.sin(a),1,Math.cos(a)).normalize())
      }
      for(let k=0;k<40;k++){
        const a=k*1.75
        sparks.push(x+Math.sin(a)*.185,.5+k*.085,z+Math.cos(a)*.185)
      }
      if(j%6===0){
        const lamp=new T.Sprite(lightMat)
        lamp.scale.set(5,5,1);lamp.position.set(x,3.65,z);world.add(lamp)
        box(world,new T.CylinderGeometry(.24,.24,.65,8),warm,x,3.65,z)
      }
    }
  }
  const dots=new T.BufferGeometry()
  dots.setAttribute('position',new T.Float32BufferAttribute(sparks,3))
  world.add(new T.Points(dots,new T.PointsMaterial({size:.075,color:0xffc267,toneMapped:false})))
}
