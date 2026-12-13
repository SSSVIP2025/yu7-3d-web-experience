import * as T from 'three'

// A full block of rooms per atlas keeps blinds, ceiling strips and dark
// apartments independent, with a single draw material per architectural family.
export function roomAtlas(texture,style,image){
  if(image&&style!==2)return curtainWall(texture,style,image)
  let seed=983+style*31
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const home=style===2, mall=style===3
  const map=texture(1024,1024,(c,w,h)=>{
    const wall=['#1e3546','#1b2637','#645954','#362f32'][style]
    c.fillStyle=wall;c.fillRect(0,0,w,h)
    for(let y=0;y<1024;y+=64){
      let lit=false,tone
      for(let x=0;x<1024;x+=32){
        if(x%128===0||rand()<.26){
          lit=rand()<(mall?.87:home?.3:.42)
          tone=mall||home||rand()<.35?'#ffda9c':rand()<.55?'#b1dfff':'#e9f3fa'
        }
        const a=home?5:1,b=home?12:6
        const base=home?'#14151c':style===1?'#152539':'#203d50'
        c.fillStyle=base;c.fillRect(x+a,y+b,32-2*a,58-b)
        if(lit){
          const g=c.createLinearGradient(x,y+b,x,y+58)
          g.addColorStop(0,tone);g.addColorStop(.37,home?'#a3754e':mall?'#ae744b':'#68788a');g.addColorStop(1,'#131f28')
          c.fillStyle=g;c.fillRect(x+a,y+b,32-2*a,58-b)
          c.fillStyle='#fff3d6';c.fillRect(x+a+3,y+b+4,22-2*a,2)
          if(rand()<.48){
            const n=3+rand()*22
            c.fillStyle='#48505c';c.fillRect(x+a,y+b,32-2*a,n)
            c.fillStyle='#718092';for(let j=1;j<n;j+=3)c.fillRect(x+a,y+b+j,32-2*a,1)
          }
          c.fillStyle='#16232c'
          for(let j=0;j<3;j++)c.fillRect(x+4+rand()*19,y+36+rand()*9,3+rand()*6,12)
        }
        c.fillStyle='#0c1520';c.fillRect(x,y,2,64);c.fillRect(x,y+56,32,4)
        c.fillStyle='#798187';c.fillRect(x+2,y,1,64)
        if(home){c.fillStyle='#171e26';c.fillRect(x,y+41,32,2);c.fillRect(x+16,y+41,1,15)}
      }
      c.fillStyle='#879095';c.fillRect(0,y+61,w,1)
    }
  })
  map.wrapS=map.wrapT=T.RepeatWrapping
  return new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:mall?.88:.58,
    color:home?0xa4958a:0x7891a8,metalness:home?.15:.51,roughness:home?.49:.24,side:T.DoubleSide,envMapIntensity:.33})
}

export function retailFront(world,box,texture,shop){
  const metal=new T.MeshStandardMaterial({color:0x524948,roughness:.33,metalness:.53})
  const edge=new T.MeshBasicMaterial({color:0xffcd8b,toneMapped:false})
  const glass=new T.MeshStandardMaterial({color:0x344c60,metalness:.6,roughness:.16})
  const block=(x,y,z,w,h,d,m)=>box(world,new T.BoxGeometry(w,h,d),m,x,y,z)
  const panels=(name,sub,x,y,z,w,h)=>{
    const map=texture(1024,512,(c,a,b)=>{
      const g=c.createLinearGradient(0,0,a,b)
      g.addColorStop(0,'#142240');g.addColorStop(1,'#763457')
      c.fillStyle=g;c.fillRect(0,0,a,b)
      for(let j=0;j<75;j++){
        c.strokeStyle='rgba(244,159,96,.45)';c.lineWidth=3
        c.beginPath();c.moveTo(0,280+j*4);c.bezierCurveTo(400,440-j*5,750,-240+j*8,a,70+j*3);c.stroke()
      }
      c.textAlign='center';c.fillStyle='#fff9e6';c.font='bold 132px system-ui';c.fillText(name,512,260)
      c.font='44px system-ui';c.fillText(sub,512,357)
    })
    block(x,y,z,w,h,.28,new T.MeshBasicMaterial({map,toneMapped:false}))
  }
  // The long street elevation follows the south edge of the Ufun footprint.
  for(let j=0;j<8;j++){
    const x=-87+j*28
    const z=-452+j*.21
    for(let k=0;k<5;k++){
      const y=3.1+k*6
      block(x,y,z,28,6,11,metal)
      block(x,y,z+5.57,27.6,5.32,.17,shop)
      block(x,y+2.8,z+5.98,28,.5,1.54,metal)
      block(x,y+2.52,z+6.76,28,.09,.12,edge)
      for(let u=-13.9;u<14;u+=3.5)block(x+u,y,z+5.75,.14,5.65,.6,metal)
    }
    for(let k=0;k<9;k++){
      const fin=block(x-12+k*3,20,z+7,.26,20,1.4,metal)
      fin.rotation.z=Math.sin(j*1.3)*.19
    }
  }
  for(const [x,z] of [[-73,-448],[68,-447]]){
    for(let j=0;j<22;j++){
      const a=(j-10.5)*.116
      const X=x+19*Math.sin(a),Z=z+19*Math.cos(a)
      const panel=block(X,13,Z,2.26,26,.36,glass);panel.rotation.y=a
      block(X,13,Z+.24,.11,26,.14,edge)
      for(let k=0;k<5;k++)block(X,5+k*5,Z,2.47,.42,1.1,metal).rotation.y=a
    }
    block(x,5,z+19,29,.5,7,metal)
    block(x,4.69,z+22.5,29,.14,.12,edge)
    for(const side of [-1,1])block(x+side*11,2.4,z+20,.57,4.8,.57,metal)
  }
  panels('悠方  U⁺','CHENGDU   /   U • FUN',-73,17,-428,25,14)
  panels('成都  交子','JIAOZI   AVENUE',12,19,-443,42,20)
  panels('悠 方','U • FUN   CHENGDU',68,17,-427,25,14)
}

// Shuffle entire floors, keeping perspective lines and window divisions aligned.
function curtainWall(texture,style,image){
  const retail=style===4
  const map=texture(1536,retail?384:1536,(c,w,h)=>{
    const W=image.width,H=image.height
    if(retail){c.drawImage(image,0,H*.755,W,H*.245,0,0,w,h);return}
    for(let j=0;j<16;j++){
      const row=(j*7+style*5+Math.floor(j/3)*2)%6
      const dx=Math.round((j*13+style*5)%21*w/21)
      for(const x of [dx,dx-w])c.drawImage(image,0,row*H*.124,W,H*.124,x,j*96,w,96)
      c.fillStyle=['#061321','#151d2c','#23262d','#361909'][style]
      for(let k=0;k<21;k++){
        c.globalAlpha=style===3?.12:((j*29+Math.floor(k/3)*11+style*3)%13)/15
        c.fillRect(k*w/21,j*96,w/21+.3,96)
      }
      c.globalAlpha=1
    }
  })
  map.wrapS=map.wrapT=T.RepeatWrapping
  const m=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,
    emissiveIntensity:retail?.88:style===3?.79:.66,roughness:.19,metalness:.46,
    side:T.DoubleSide,envMapIntensity:.34,color:0x738396})
  m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      vec3 eye=normalize(vViewPosition);
      vec3 n=normalize(vNormal);
      float angle=1.-abs(dot(eye,n));
      vec3 ray=inverseTransformDirection(reflect(-eye,n),viewMatrix);
      vec2 offset=vec2(dot(eye,cross(n,mat3(viewMatrix)*vec3(0,1,0))),ray.y);
      vec3 behind=texture2D(emissiveMap,vEmissiveMapUv+offset*${retail?'vec2(.016,.039)':'vec2(.004,.002)'}).rgb;
      vec3 glint=texture2D(map,vec2(atan(ray.x,ray.z)*.48,ray.y*.42+.51)).rgb;
      totalEmissiveRadiance*=behind*(1.-.57*angle)+glint*(.055+.39*angle*angle);
    `)
  }
  m.customProgramCacheKey=()=>retail?'shop-glass':'office-glass'
  return m
}
