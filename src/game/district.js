import * as T from 'three'
import district from './district.json'

// OSM way ids and height provenance are retained in the distributable data.
export function buildDistrict(world,skins,trackSDF,box,makeSign){
  const roof=new T.MeshStandardMaterial({color:0x364252})
  const asphalt=new T.MeshStandardMaterial({color:0x1f2b37})
  const edge=[0xffcc8b,0x87ccff,0xff8661].map(color=>new T.MeshBasicMaterial({color,toneMapped:false}))
  const fins=new T.MeshStandardMaterial({color:0x435460,metalness:.6,roughness:.38})
  const amber=new T.MeshStandardMaterial({color:0x614731,emissive:0x98552e,emissiveIntensity:.66})
  const glazing=new T.MeshStandardMaterial({color:0x1e313d,metalness:.48,roughness:.12})
  for(const points of district.roads){
    for(let j=1;j<points.length;j++){
      const [a,b]=points[j-1],[x,z]=points[j],d=Math.hypot(x-a,z-b)
      if(d>750||d<1)continue
      const segment=box(world,new T.BoxGeometry(d+.4,.02,10),asphalt,(x+a)/2,-.014,(b+z)/2)
      segment.rotation.y=-Math.atan2(z-b,x-a)
    }
  }
  for(const [id,h,levels,name,points,use] of district.buildings){
    if(name.includes('双子塔'))continue
    const residential=['apartments','residential','house'].includes(use)
    const style=residential?2:(use==='commercial'||use==='retail')?3:id%2
    const height=h||levels*(residential?3.15:3.8)||(name.includes('悠方')?32:12+id%29)
    const ring=points.map(p=>new T.Vector2(...p))
    if(Math.abs(T.ShapeUtils.area(ring))<32)continue
    const verts=[],cap=[]
    let near=Infinity
    for(let j=0;j<points.length;j++){
      const [x,z]=points[j],[a,b]=points[(j+1)%points.length]
      const d=Math.hypot(x-a,z-b)
      if(!d)continue
      for(let t=0;t<=Math.ceil(d/8);t++)near=Math.min(near,Math.abs(trackSDF(x+(a-x)*t/Math.ceil(d/8),z+(b-z)*t/Math.ceil(d/8))))
    }
    if(near<18)continue
    for(let j=0;j<points.length;j++){
      const [x,z]=points[j],[a,b]=points[(j+1)%points.length]
      const d=Math.hypot(x-a,z-b)
      if(!d)continue
      const u=Math.max(1,Math.round(d/(residential?2.6:1.65)))/(residential?32:21),v=Math.max(1,Math.round(height/(residential?3.15:3.8)))/16
      verts.push(x,0,z,0,0,a,0,b,u,0,a,height,b,u,v,x,0,z,0,0,a,height,b,u,v,x,height,z,0,v)
      if(near<165&&d>4){
        const yaw=-Math.atan2(b-z,a-x)
        const beam=(y,w,mat)=>{box(world,new T.BoxGeometry(d+.2,w,.34),mat,(x+a)/2,y,(b+z)/2).rotation.y=yaw}
        beam(height,.33,residential?roof:edge[id%3])
        if(d>8 && near<118){
          if(residential){
            for(let y=6.3;y<height-1;y+=3.15){
              box(world,new T.BoxGeometry(d+.24,.20,1.74),roof,(x+a)/2,y,(z+b)/2).rotation.y=yaw
              box(world,new T.BoxGeometry(d+.15,.08,1.58),fins,(x+a)/2,y+.96,(z+b)/2).rotation.y=yaw
            }
          }else if(height>25){
            for(let y=12;y<height-4;y+=15.2)beam(y,.36,fins)
            for(const t of [.02,.98])box(world,new T.BoxGeometry(.6,height,.77),fins,x+t*(a-x),height/2,z+t*(b-z)).rotation.y=yaw
          }
        }
        if(height>14)beam(5,.16,edge[(id+1)%3])
        if(near<90&&d>9){
          const bays=Math.ceil(d/5)
          const put=(t,y,w,h,depth,m)=>{
            const node=box(world,new T.BoxGeometry(w,h,depth),m,x+(a-x)*t,y,z+(b-z)*t)
            node.rotation.y=yaw
          }
          if(!residential){
            const panes=new T.BoxGeometry(d-.18,4.48,.58)
            const uv=panes.attributes.uv
            for(let k=0;k<uv.count;k++)uv.setX(k,uv.getX(k)*Math.max(1,Math.round(d/20))+id%4*.25)
            box(world,panes,skins[4],(x+a)/2,2.39,(z+b)/2).rotation.y=yaw
          }
          put(.5,4.85,d,.26,2.5,fins)
          for(let i=0;i<bays;i++){
            if(residential)put((i+.5)/bays,2.36,d/bays-.28,4.6,.45,(id+i)%4?glazing:amber)
            put(i/bays,2.36,.15,4.72,.81,fins)
            if(height>22&&id%2)put(i/bays,(height+6)/2,.18,height-6,.85,fins)
          }
        }
        if(d>17&&near<85&&name&&!residential&&j%3===0&&!name.includes("悠方")){
          const face=new T.Mesh(new T.PlaneGeometry(Math.min(21,d*.8),3.7),new T.MeshBasicMaterial({map:makeSign(name.includes('悠方')?'U · FUN':name.slice(0,10)||'交子金融城','CHENGDU   /   JIAOZI'),side:T.DoubleSide}))
          face.rotation.y=yaw
          if(Math.sin(yaw)*(x+a)+Math.cos(yaw)*(z+b)>0)face.rotation.y+=Math.PI
          face.position.set((x+a)/2+Math.sin(face.rotation.y)*.33,7.1,(z+b)/2+Math.cos(face.rotation.y)*.33)
          world.add(face)
        }
      }
    }
    const pos=[],uv=[]
    for(let j=0;j<verts.length;j+=5){pos.push(verts[j],verts[j+1],verts[j+2]);uv.push(verts[j+3],verts[j+4])}
    for(const tri of T.ShapeUtils.triangulateShape(ring,[]))for(const j of tri)cap.push(ring[j].x,height,ring[j].y)
    const add=(p,m,tex)=>{
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(p,3))
      if(tex)g.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
      g.computeVertexNormals();m.side=T.DoubleSide
      const mesh=new T.Mesh(g,m)
      g.computeBoundingBox();g.boundingBox.getCenter(mesh.position);g.translate(-mesh.position.x,-mesh.position.y,-mesh.position.z)
      world.add(mesh)
    }
    add(pos,skins[style],uv);if(cap.length)add(cap,roof)
  }
}
