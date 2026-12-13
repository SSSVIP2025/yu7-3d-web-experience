import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// All lengths in metres. The grip follows wheel rotation, while the forearm
// stretches from a fixed elbow in the seat to the moving glove cuff.
export function driver(parent,wheel,index){
  const material=color=>new T.MeshStandardMaterial({color,roughness:.71,side:T.DoubleSide})
  const black=material(0x101419), fabric=material(0x292f38)
  const edge=material([0x58d5f0,0xec3025,0xa699ff][index]),ivory=material(0xf3ead8)
  const groups=new Map(), arms=[]
  const wrist=new T.Vector3(),axis=new T.Vector3(0,1,0),along=new T.Vector3()
  for(const side of [-1,1]){
    const z0=side*(index?.173:.175)
    const hand=new T.Group()
    hand.position.set(0,.012,z0)
    const add=(m,g)=>{
      if(!groups.has(m))groups.set(m,[])
      groups.get(m).push(g)
    }
    const ell=(m,x,y,z,a,b,c)=>add(m,new T.SphereGeometry(1,16,12).scale(a,b,c).translate(x,y,z*side))
    const tube=(m,r,points)=>add(m,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z*side))),16,r,9))
    // Palm, padded knuckles, four curled fingers and an opposing thumb.
    ell(black,.026,-.005,.007,.037,.058,.035)
    ell(fabric,.038,-.009,.012,.027,.048,.034)
    for(let j=0;j<4;j++){
      const y=.034-j*.021,reach=[.034,.038,.035,.029][j]
      tube(black,.011,[[.036,y,.018],[.011,y,.034],[-.015,y,.027],[-reach,y,.004],[-reach+.009,y,-.018]])
      ell(fabric,.012,y,.034,.019,.009,.009)
      tube(j===0?edge:ivory,.0013,[[.019,y+.004,.042],[.006,y+.004,.042],[-.011,y+.003,.036]])
    }
    tube(black,.016,[[.039,-.022,.002],[.044,.006,-.014],[.036,.028,-.037],[.017,.048,-.039],[-.001,.057,-.022]])
    tube(edge,.004,[[.052,-.016,-.006],[.054,.006,-.016],[.042,.033,-.042],[.02,.05,-.048]])
    for(const y of [-.021,-.011,.021]){
      tube(edge,.003,[[.042,y,.043],[.056,y+.006,.032],[.064,y+.012,.012]])
    }
    tube(ivory,.002,[[.055,.028,.03],[.065,.012,.021],[.065,.021,-.001]])
    const cuff=new T.Vector3(.067,-.048,side*.019)
    ell(black,.055,-.038,.017,.042,.038,.036)
    for(const [m,h,y] of [[fabric,.056,0],[edge,.009,.017],[ivory,.003,.009]]){
      add(m,new T.CylinderGeometry(.038,.042,h,24).scale(1,1,.92).translate(0,y,0)
        .rotateZ(.65).translate(...cuff.toArray()))
    }
    for(const [m,list] of groups)hand.add(new T.Mesh(mergeGeometries(list),m))
    groups.clear()
    // YU7 has a separate steering node, outside the seat visibility hierarchy.
    parent.add(hand)
    const suit=new T.CylinderGeometry(.039,.076,1,64,40)
    const pos=suit.attributes.position
    const shades=[]
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
      const az=Math.atan2(z,x),t=.5-y
      const fold=1+.037*Math.cos(57*t+Math.sin(az*3))+.019*Math.cos(101*t-az)
      pos.setXYZ(i,x*fold,y,z*fold)
      const line=Math.abs(Math.sin(az+.34*side))
      const m=t<.045||Math.abs(t-.095)<.011?edge:line<.046?ivory:line<.14?edge:line<.52?fabric:black
      shades.push(...m.color.toArray().map(v=>v*(m===ivory?.42:m===edge?.7:1)))
    }
    suit.setAttribute('color',new T.Float32BufferAttribute(shades,3));suit.computeVertexNormals()
    const sleeve=new T.Mesh(suit,new T.MeshStandardMaterial({vertexColors:true,roughness:.68}))
    parent.add(sleeve)
    const elbow=new T.Vector3(.066,.688,.39+side*.276)
    arms.push({hand,cuff,sleeve,elbow,grip:hand.position.clone()})
  }
  return ()=>{
    for(const {hand,cuff,sleeve,elbow,grip} of arms){
      hand.quaternion.copy(wheel.quaternion)
      hand.position.copy(grip).applyQuaternion(hand.quaternion).add(wheel.position)
      wrist.copy(cuff).applyQuaternion(hand.quaternion).add(hand.position)
      along.subVectors(wrist,elbow)
      sleeve.position.lerpVectors(elbow,wrist,.5)
      sleeve.scale.y=along.length()+.014
      sleeve.quaternion.setFromUnitVectors(axis,along.normalize())
    }
  }
}
