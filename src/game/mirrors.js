import * as T from 'three'

// Profiles run from the painted leading edge to the rolled lip and convex lens.
export function wingMirror(gt,side,emit){
  const n=56, axis=new T.Vector3(0,1,0)
  const origin=new T.Vector3(-.554,gt?1.067:1.045,side*1.024)
  const local=(x,y,z)=>new T.Vector3(x,y,z*side).applyAxisAngle(axis,side*.40).add(origin)
  const curve=(a,scale,x)=>{
    const soft=v=>Math.sign(v)*Math.abs(v)**(gt?.77:.64)
    const z=soft(Math.cos(a)),y=soft(Math.sin(a))
    return local(x,scale*((gt?.066:.061)*y*(1-.105*z)+.012*z-.006*z*z),scale*.131*z)
  }
  function shell(kind,rings){
    const pos=[],uv=[],ids=[]
    rings.forEach(([x,r],i)=>{
      for(let j=0;j<n;j++){
        const a=j*Math.PI*2/n,p=curve(a,r,x)
        pos.push(...p.toArray())
        uv.push(.5-side*.493*r*Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.7,
          .5+.495*r*Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.7)
        if(i){
          const k=i*n+j,l=i*n+(j+1)%n
          if(side<0)ids.push(k-n,l-n,k,k,l-n,l)
          else ids.push(k-n,k,l-n,k,l,l-n)
        }
      }
    })
    const g=new T.BufferGeometry()
    g.setIndex(ids)
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.computeVertexNormals()
    emit(kind,g)
  }
  shell('paint',[[-.155,.001],[-.149,.33],[-.132,.61],[-.098,.83],[-.056,.973],[-.032,1]])
  shell('trim',[[-.032,1],[-.017,1.02],[.001,1.01],[.007,.984],[.009,.93],[.004,.90],[-.003,.889]])
  shell('metal',[[.008,.966],[.0095,.95]])
  shell('lens',[[-.002,.897],[.001,.72],[.004,.43],[.006,.001]])
  for(const [kind,r,points] of [
    ['trim',.021,[[-.692,.94,.773],[-.68,.951,.885],[-.655,.988,.972],[-.632,1.03,1.02]]],
    ['metal',.003,[[-.67,.953,.815],[-.66,.969,.897],[-.632,1.008,.965]]]
  ])emit(kind,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z*side))),18,r,10))
  const lamp=Array.from({length:13},(_,i)=>curve(-.38+i*.061,1.014,-.034))
  emit('indicator',new T.TubeGeometry(new T.CatmullRomCurve3(lamp),18,.003,6))
}

export function mirrorFeed(renderer,scene){
  const views=[0,1,-1].map(side=>{
    const target=new T.WebGLRenderTarget(side?288:384,side?144:120)
    target.texture.repeat.x=-1
    target.texture.offset.x=1
    const material=new T.MeshBasicMaterial({map:target.texture,side:T.DoubleSide,toneMapped:false})
    const eye=new T.PerspectiveCamera(side?34:31,side?2:3.2,.14,550)
    return {target,material,eye,side}
  })
  let stamp=-Infinity, next=0
  function refresh(s,model,now){
    const count=model?2:1
    if(now-stamp<100/count)return
    stamp=now
    // Alternate the central mirror with the wing in the current field of view.
    const {target,eye,side}=views[next++%count===0?0:s.glance>.15?2:1]
    const x=Math.cos(s.heading),z=-Math.sin(s.heading)
    eye.position.set(s.x+x*2.63-side*z*1.06,side?1.08:1.44,s.z+z*2.63+side*x*1.06)
    eye.lookAt(eye.position.x+x*24-side*z*9,.48,eye.position.z+z*24+side*x*9)
    const previous=renderer.getRenderTarget(), shadows=renderer.shadowMap.needsUpdate
    try{
      renderer.shadowMap.needsUpdate=false
      renderer.setRenderTarget(target)
      renderer.render(scene,eye)
    }finally{
      renderer.setRenderTarget(previous)
      renderer.shadowMap.needsUpdate=shadows
    }
  }
  return {views,refresh}
}
