import * as T from 'three'

// Visual and driving values use game units, not a road-surface simulation.
const modes=[
  ['雨夜',0x23364c,1040,0x19283d,0x070f1d,.86,1.14],
  ['月夜',0x182944,1340,0x2a4462,0x020519,1,1.55],
  ['黄昏暮蓝',0x63628f,1490,0xf48e7e,0x164ebb,.99,2.22],
  ['雪夜',0x77869b,830,0x7589a7,0x223454,.74,1.7],
  ['冰雹',0x354452,750,0x586378,0x0a1622,.79,1.04]
]
export function atmosphere(scene,moon,fill,audio){
  const sky=scene.getObjectByName('Dome'),road=scene.getObjectByName('Asphalt')
  const mirror=scene.getObjectByName('Wet')
  const leaves=new Set()
  scene.traverse(o=>{if(o.material?.name==='Leaves')leaves.add(o.material)})
  const walk=scene.getObjectByName('Pavers')?.material
  const snow={value:0}
  road.material.onBeforeCompile=shader=>{
    shader.uniforms.snow=snow
    shader.vertexShader='varying vec2 asphaltXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n asphaltXZ=position.xz;')
    shader.fragmentShader='varying vec2 asphaltXZ;uniform float snow;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 q=abs(asphaltXZ)-vec2(215.,349.);
      float d=abs(length(max(q,vec2(0.)))+min(0.,max(q.x,q.y))-40.);
      float ruts=abs(abs(mod(d,4.)-2.)-.86);
      float cover=.14+.37*smoothstep(.18,.62,ruts)+.26*smoothstep(10.,14.,d);
      float powder=clamp(cover+diffuseColor.r*.6,0.,.94);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.63,.76,.91),snow*powder);
    `)
  }
  const skyMat=sky.material
  const u=skyMat.uniforms
  u.topSky={value:new T.Color()};u.horizon={value:new T.Color()};u.mode={value:0}
  skyMat.fragmentShader=`
    varying vec3 ray;
    uniform vec3 topSky,horizon;
    uniform float mode;
    void main(){
      vec3 d=normalize(ray);
      float h=max(0.,d.y);
      vec3 sky=mix(horizon,topSky,smoothstep(0.,mode==2.? .41:.6,h));
      if(mode==1.){
        float r=distance(d,normalize(vec3(1.,.334,.11)));
        sky+=vec3(.7,.85,1.)*(1.-smoothstep(.035,.037,r)+.22*exp(-r*11.));
        vec2 star=floor(d.xz*490.);
        sky+=vec3(step(.9992,fract(sin(dot(star,vec2(68.43,21.5)))*43758.3))*.32*h);
      }
      gl_FragColor=vec4(sky,1.);
      #include <colorspace_fragment>
    }`
  const slots=6200
  const g=new T.BufferGeometry()
  const seed=new Float32Array(slots*3)
  for(let j=0;j<seed.length;j++)seed[j]=Math.random()
  g.setAttribute('position',new T.BufferAttribute(seed,3))
  const uniforms={clock:{value:0},kind:{value:0},eye:{value:new T.Vector3()}}
  const particles=new T.Points(g,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock,kind;
      uniform vec3 eye;
      varying float fade;
      void main(){
        float t=clock, snow=step(2.5,kind)*(1.-step(3.5,kind));
        float phase=fract(position.y-t*mix(1.06,.105,snow));
        float y=phase*18.;
        if(kind==4. && phase<.18)y=abs(sin(phase*35.))*phase*3.5;
        vec2 home=position.xz*48.+vec2(t*1.42,.35*sin(position.y*124.+t*2.));
        vec2 xz=mod(home-eye.xz+24.,48.)-24.+eye.xz;
        vec4 v=viewMatrix*vec4(xz.x,y,xz.y,1.);
        fade=smoothstep(1.6,4.,-v.z)*(1.-smoothstep(17.,25.,-v.z));
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp((kind==0.?140.:40.)/max(1.,-v.z),2.,42.);
      }`,
    fragmentShader:`
      uniform float kind;
      varying float fade;
      void main(){
        vec2 p=gl_PointCoord-.5;
        if(kind==0.) p.x=(p.x-.12*p.y)*7.;
        float a=(1.-smoothstep(.09,.49,length(p)))*fade;
        gl_FragColor=vec4(.84,.93,1.,a*(kind==0.?.51:.92));
      }`
  }))
  particles.frustumCulled=false;particles.layers.set(1);scene.add(particles)
  const weather=document.getElementById('weather'),engine=document.getElementById('engine')
  modes.forEach(([label])=>weather.add(new Option(label)))
  const options=document.getElementById('conditions')
  const rows=[weather,engine].map(select=>{
    const row=select.parentElement
    const buttons=Array.from(select.options,(item,i)=>{
      const b=document.createElement('button')
      b.type='button';b.textContent=item.text.replace(' 式','').replace('黄昏暮蓝','暮蓝')
      b.onclick=()=>{select.selectedIndex=i;select.onchange();b.blur()}
      row.append(b)
      return b
    })
    return ()=>buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(select.selectedIndex===i)))
  })
  let audition=0,preview=false
  function apply(){
    if(weather.selectedIndex<0)weather.selectedIndex=0
    if(engine.selectedIndex<0)engine.selectedIndex=0
    rows.forEach(sync=>sync())
    const k=weather.selectedIndex
    const [label,fog,far,low,high,grip,intensity]=modes[k]
    scene.fog.color.setHex(fog);scene.fog.near=far*.097;scene.fog.far=far
    moon.intensity=intensity;fill.color.setHex(k===2?0xff996a:0xffd7a0)
    fill.intensity=k===2?1.56:.6
    u.horizon.value.setHex(low);u.topSky.value.setHex(high);u.mode.value=k
    uniforms.kind.value=k;particles.visible=k===0||k>=3
    g.setDrawRange(0,k===4?3400:slots)
    mirror.visible=k===0||k===4
    snow.value=k===3?1:0
    if(walk)walk.emissive.setHex(k===3?0x8998ac:0)
    for(const mat of leaves){
      mat.color.setHex(k===3?0xa3b9cb:0xffffff)
      mat.emissive.setHex(k===3?0xc9ddff:0x444438)
    }
    road.material.color.setHex([0x525f74,0x737982,0x817886,0xd8e4f4,0x647485][k])
    road.material.roughness=k===3?.93:mirror.visible?.44:.8
    api.grip=grip;api.label=label;api.id=k
    audio.configure(engine.selectedIndex,k)
    document.getElementById('climate').textContent='金融城  /  '+label+'  ·  '+engine.value

  }
  const api={update(dt,camera){
    camera.layers.enable(1)
    sky.position.copy(camera.position)
    uniforms.eye.value.copy(camera.position)
    uniforms.clock.value+=dt
  },place(mode){
    if(mode==='play')preview=false
    if(mode==='title'||mode==='pause')document.getElementById(mode+'-options').append(options)
  }}
  try{
    const [k,j]=JSON.parse(localStorage.getItem('jiaozi-atmosphere')||'[0,0]')
    if(Number.isInteger(k)&&weather.options[k])weather.selectedIndex=k
    if(Number.isInteger(j)&&engine.options[j])engine.selectedIndex=j
  }catch{}
  weather.onchange=engine.onchange=()=>{
    apply()
    preview=true
    clearTimeout(audition)
    audition=setTimeout(()=>{
      try{localStorage.setItem('jiaozi-atmosphere',JSON.stringify([weather.selectedIndex,engine.selectedIndex]))}catch{}
      if(preview)audio.audition()
    },45)
  }
  apply()
  return api
}
