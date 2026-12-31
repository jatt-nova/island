'use strict';
{
const T=LIB,$=i=>document.getElementById(i),V3=T.Vector3,U=2.6,TOTAL=1791844;   // TOTAL：island.json 的大小，算載入進度用
const touch=matchMedia('(pointer:coarse)').matches,calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t),turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
// 場景檔座標（1 = 2.6 公尺，y 往北）換成網頁座標（公尺，-z 往北，原點在小路口）
const at=(x,y,z=-.15)=>new V3((x+1.45)*U,(z+.15)*U,-(y+3.35)*U);

// ---------- 四個重點 ----------
const STOPS=[
 {k:'河邊採水',stand:[-9.55,-2.35],look:[-7.0,-2.9,.42],sign:[-9.7,-3.0,.62],c:'#234f7d',t:'採樣員在河邊取水，送實驗室分析。先知道河水現在的狀況，再用模式推估開發後會增加多少。'},
 {k:'煙囪擴散',stand:[5.2,-6.7],look:[5.9,-1.0,1.55],sign:[3.6,-3.05,.62],c:'#d9601f',t:'藍線畫的是計畫中的工廠。用擴散模式推估煙囪排出的污染物飄到哪裡、落到地面剩多少。'},
 {k:'路旁量噪音',stand:[-1.4,-1.95],look:[-.68,-.8,.5],sign:[-2.05,-.5,.62],c:'#234f7d',t:'噪音計架在住家旁，記錄車子經過的聲音。現場量到的數字，用來檢查模式算得準不準。'},
 {k:'鐵路噪音',stand:[-1.35,0],look:[-4.0,2.0,1.35],sign:[-.55,1.0,.62],c:'#234f7d',t:'高架的藍線是計畫中的鐵路。還沒通車，就先用模式算出列車經過時，住家會聽到幾分貝。'},
];
const END={k:'',stand:[-1.41,4.5],look:[-1.42,5.5,.40]};

// ---------- 基本設定 ----------
// 走到一半被手機關掉的話，記號會留著，下次開就改用輕量畫面
const memo={get:()=>{try{return sessionStorage.getItem('walking')}catch(e){return null}},set:v=>{try{v?sessionStorage.setItem('walking','1'):sessionStorage.removeItem('walking')}catch(e){}}};
const broke=memo.get()==='1',lite=broke||location.hash==='#light';memo.set(0);
const cv=$('view');let gl;
for(const o of[{antialias:!lite,powerPreference:'high-performance'},{antialias:false}]){try{gl=new T.WebGLRenderer({canvas:cv,...o});break}catch(e){}}
if(!gl){again('這支手機開不了 3D，按這裡重試');throw Error('no webgl')}
const PMIN=.85;let PR=Math.min(devicePixelRatio||1,lite?1.25:touch?1.75:2);gl.setPixelRatio(PR);gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFShadowMap;gl.shadowMap.autoUpdate=false;gl.localClippingEnabled=true;
const S=new T.Scene(),SKY=new T.Color(0xbce2ee);S.background=SKY;S.fog=new T.Fog(SKY,90,1500);
const cam=new T.PerspectiveCamera(60,1,.08,4200);cam.rotation.order='YXZ';
const sun=new T.DirectionalLight(new T.Color(1,.871,.723),3.05);
{const c=at(0,-.3),d=new V3(.0999,-.8488,-.5192);sun.position.copy(c).addScaledVector(d,-80);sun.target.position.copy(c);S.add(sun,sun.target);
 sun.castShadow=true;const s=sun.shadow;s.mapSize.set(lite?1024:2048,lite?1024:2048);Object.assign(s.camera,{left:-37,right:37,top:27,bottom:-27,near:20,far:140});s.bias=-.0004;s.normalBias=.03;s.radius=2.2}
function size(){const w=innerWidth,h=innerHeight;gl.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?74:58;cam.updateProjectionMatrix()}
addEventListener('resize',size);size();

// ---------- 紙的材質：頂點顏色 × 紙紋 ×（太陽＋事先算好的間接光） ----------
const paper={value:null};
function paperMat(o={}){const m=new T.MeshLambertMaterial(o);m.onBeforeCompile=s=>{s.uniforms.paper=paper;
 s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 alb,ind;varying vec3 vAlb,vInd;varying vec2 vP;')
  .replace('#include <begin_vertex>','#include <begin_vertex>\nvAlb=pow(alb.rgb,vec3(2.2));vInd=pow(ind.rgb,vec3(2.2))*1.16;vec3 an=abs(normal);vP=(an.y>.6?position.xz:an.x>an.z?position.zy:position.xy)*.22;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D paper;varying vec3 vAlb,vInd;varying vec2 vP;')
  .replace('#include <map_fragment>','diffuseColor.rgb*=vAlb*texture2D(paper,vP).r*1.155;')
  .replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse+=vInd*diffuseColor.rgb;')};return m}
const MAT=paperMat(),RAIL=new T.Matrix4().set(.9992,0,.04,at(0,2.15).x,0,1,0,.15*U,-.04,0,.9992,at(0,2.15).z,0,0,0,1);

// ---------- 載入 ----------
const M={};let grid,voice=null,voiceData=null;
const raw=b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0));
async function grab(file='island.json',total=TOTAL,show=true){                                          // 10 秒沒收到東西就放棄這次，外面會再試
 const ab=new AbortController();let wd;const feed=()=>{clearTimeout(wd);wd=setTimeout(()=>ab.abort(),10000)};feed();
 try{const r=await fetch(file+'?f76a6723',{signal:ab.signal});if(!r.ok)throw Error(r.status);
  if(!(r.body&&r.body.getReader))return await r.text();
  const rd=r.body.getReader(),dec=new TextDecoder();let n=0,t='';for(;;){const{done,value}=await rd.read();if(done)break;feed();n+=value.length;t+=dec.decode(value,{stream:true});if(!show)continue;const p=Math.min(99,Math.round(n/total*100));$('msg').textContent='載入中 '+p+'%';$('bar').style.width=p+'%'}
  if(n<total)throw Error('short');return t}
 finally{clearTimeout(wd)}}
async function load(){
 let txt='';
 for(let k=1;;k++){try{txt=await grab();break}catch(e){if(k>2)throw e;$('msg').textContent='網路不穩，重新載入中';await new Promise(r=>setTimeout(r,700*k))}}
 const rows=JSON.parse(txt);txt='';$('msg').textContent='正在搭場景';
 const D=await T.decoder();
 for(const o of rows){
  if(o.name==='walk'){const b=new Uint8Array(o.w*o.h*2);D.decodeVertexBuffer(b,b.length/4,4,raw(o.data));grid={...o,d:new Int16Array(b.buffer)}}
  else if(o.name==='thanks')voiceData=raw(o.mp3).buffer;
  else if(o.name==='paper'){const im=new Image();im.src='data:image/jpeg;base64,'+o.jpg;await im.decode();const t=new T.Texture(im);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(4,gl.capabilities.getMaxAnisotropy());t.needsUpdate=true;paper.value=t}
  else M[o.name]=mesh(o,D);
 }
}
function mesh(o,D){
 const n=o.nv,b=new Uint8Array(n*20),ib=new Uint8Array(o.ni*4);D.decodeVertexBuffer(b,n,20,raw(o.v));D.decodeIndexBuffer(ib,o.ni,4,raw(o.i));
 const u=new Uint16Array(b.buffer),p=new Float32Array(n*3),N=new Int8Array(n*4),A=new Uint8Array(n*4),I=new Uint8Array(n*4);
 for(let j=0;j<n;j++){for(let c=0;c<3;c++)p[j*3+c]=o.lo[c]+u[j*10+c]*o.s;for(let c=0;c<4;c++){N[j*4+c]=b[j*20+8+c];A[j*4+c]=b[j*20+12+c];I[j*4+c]=b[j*20+16+c]}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(N,4,true));g.setAttribute('alb',new T.BufferAttribute(A,4,true));g.setAttribute('ind',new T.BufferAttribute(I,4,true));
 g.setIndex(new T.BufferAttribute(Uint16Array.from(new Uint32Array(ib.buffer)),1));return g}

// ---------- 搭場景 ----------
const cars=[],trio=[],signs=[],solid=[];let train,smoke,ring;
const yc=x=>-4.35-.004422*x*x+6.94e-6*x**4,dy=x=>-.008844*x+2.776e-5*x**3;       // 馬路中心線
function build(){
 for(const k in M)if(/^(near|land|sea)/.test(k)){const m=new T.Mesh(M[k],MAT);m.matrixAutoUpdate=false;if(k.startsWith('near')){m.castShadow=m.receiveShadow=true;m.updateMatrixWorld();solid.push(m)}S.add(m)}
 const glass=new T.Mesh(M.glass,new T.MeshBasicMaterial({color:0x7cc4ff,transparent:true,opacity:.17,depthWrite:false})),lines=new T.Mesh(M.lines,new T.MeshBasicMaterial({color:0xc4f0ff}));glass.renderOrder=2;S.add(glass,lines);
 // 紙片之間的細縫後面墊一片底，免得透出天空
 const pad=new T.Mesh(new T.CircleGeometry(1,40).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x5c9c84}));pad.position.copy(at(0,-.3,-.46));pad.scale.set(11.4*U,1,6.2*U);S.add(pad);
 // 車子
 const blob=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,8,32,32,32);g.addColorStop(0,'rgba(20,35,50,.62)');g.addColorStop(.6,'rgba(20,35,50,.4)');g.addColorStop(1,'rgba(20,35,50,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false})})();
 const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
 [[4,1,-7],[2,1,3],[1,1,12],[1,-1,5],[3,-1,-6],[2,-1,-15]].forEach(([k,dir,x])=>{const g=M['car'+k];g.computeBoundingBox();const L=g.boundingBox.max.x-g.boundingBox.min.x,W=g.boundingBox.max.z-g.boundingBox.min.z,o=new T.Group(),m=new T.Mesh(g,MAT),b=new T.Mesh(plane,blob);m.receiveShadow=true;b.scale.set(L*1.2,1,W*1.45);b.position.y=.03;b.renderOrder=1;o.add(m,b);S.add(o);cars.push({o,dir,x,v:0,L,W})});
 // 列車（只在橋上看得到）
 train=new T.Mesh(M.train,paperMat({side:T.DoubleSide}));const ax=new V3(1,0,0).transformDirection(RAIL),c0=new V3().setFromMatrixPosition(RAIL);
 train.material.clippingPlanes=[1,-1].map(s=>new T.Plane().setFromNormalAndCoplanarPoint(ax.clone().multiplyScalar(-s),c0.clone().addScaledVector(ax,s*14.2*U)));train.matrixAutoUpdate=false;train.frustumCulled=false;S.add(train);
 // 煙
 smoke=new T.InstancedMesh(new T.IcosahedronGeometry(1,3),new T.MeshLambertMaterial({color:0xffffff,emissive:0xc9d3d8}),22);smoke.frustumCulled=false;S.add(smoke);
 // 點地面走過去的落點圈
 ring=new T.Mesh(new T.RingGeometry(.2,.32,36).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xd9601f,transparent:true,depthWrite:false}));ring.visible=false;ring.renderOrder=3;S.add(ring);
 // 紙雲
 const sh=new T.Shape();sh.moveTo(-10,0);sh.absarc(-7,2.6,3.6,Math.PI*1.15,Math.PI*.45,true);sh.absarc(-1.5,5,4.6,Math.PI*.95,Math.PI*.2,true);sh.absarc(5.2,3.2,3.7,Math.PI*.7,-Math.PI*.1,true);sh.absarc(9,1.2,1.7,Math.PI*.6,-Math.PI*.5,true);sh.closePath();
 const cg=new T.ExtrudeGeometry(sh,{depth:1.2,bevelEnabled:false,curveSegments:14}),cm=new T.MeshBasicMaterial({color:0xfffaf0,fog:false}),cs=new T.MeshBasicMaterial({color:0xd3e2e6,fog:false});
 [[-150,74,-240,3],[120,92,-290,3.6],[250,70,-60,2.6],[-240,82,40,3.1],[60,86,260,3.2],[-90,64,220,2.4],[230,88,150,2.9]].forEach(([x,y,z,s])=>{const c=new T.Mesh(cg,[cm,cs]);c.position.set(x,y,z);c.scale.setScalar(s);c.lookAt(0,y,0);S.add(c)});
 // 斑馬線：路面在這裡略彎，條紋跟著路心放
 for(let i=-3;i<=3;i++){const X=-1.19+i*.27,q=new T.Shape();q.moveTo(-.17,-1.92);q.lineTo(.17,-1.92);q.lineTo(.17,1.92);q.lineTo(-.17,1.92);q.closePath();const G=new T.ExtrudeGeometry(q,{depth:.025,bevelEnabled:false}),n=G.attributes.position.count,A=new Float32Array(n*3),J=new Float32Array(n*3);for(let k=0;k<n;k++){A.set([.984,.965,.918],k*3);J.set([.56,.57,.48],k*3)}G.setAttribute('alb',new T.BufferAttribute(A,3));G.setAttribute('ind',new T.BufferAttribute(J,3));const m=new T.Mesh(G,MAT);m.rotation.x=-Math.PI/2;m.position.copy(at(X,yc(X),-.17));m.position.y+=.004;m.receiveShadow=true;S.add(m)}
 // 牌子
 for(const s of STOPS){const g=new T.Group(),w=2.5,h=.78,r=.14,q=new T.Shape();q.moveTo(-w/2+r,-h/2);q.lineTo(w/2-r,-h/2);q.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);q.lineTo(w/2,h/2-r);q.quadraticCurveTo(w/2,h/2,w/2-r,h/2);q.lineTo(-w/2+r,h/2);q.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);q.lineTo(-w/2,-h/2+r);q.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);
  const c=document.createElement('canvas');c.width=768;c.height=240;const x=c.getContext('2d');x.fillStyle=s.c;x.fillRect(0,0,768,240);x.fillStyle='#fdf3df';x.font='900 132px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(s.k,384,126,690);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  const back=new T.Mesh(new T.ExtrudeGeometry(q,{depth:.06,bevelEnabled:false}),new T.MeshBasicMaterial({color:0xe9d8b4})),face=new T.Mesh(new T.PlaneGeometry(w-.14,h-.14),new T.MeshBasicMaterial({map:t})),post=new T.Mesh(new T.CylinderGeometry(.045,.045,1,8),new T.MeshBasicMaterial({color:0xb99a68}));
  face.position.z=.065;const p=at(...s.sign);g.position.copy(p);post.scale.y=p.y+.05-h/2;post.position.y=-(p.y+.05+h/2)/2-.0;g.add(back,face,post);S.add(g);signs.push(g)}
}

// ---------- 三位同事（和影片片尾同一組）：開場後在背景載入 ----------
// 頂點帶四組位置：站姿、鞠躬、閉眼、張口；光已經烤在頂點上
const PEOPLE=885173;let env=[];
function skinMat(map,over){const u={bow:{value:0},shut:{value:0},open:{value:0},sunV:{value:new V3(-.0999,.8488,.5192)}},m=new T.MeshBasicMaterial({map,side:T.DoubleSide,...(over?{transparent:true,depthWrite:false}:{alphaTest:.5})});
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 lum;attribute vec3 tint,dBow,dShut,dOpen;uniform float bow,shut,open;centroid varying vec3 vL,vN,vV;centroid varying float vG;centroid varying vec2 vT;')
   .replace('#include <begin_vertex>','vec3 transformed=position+dBow*bow+dShut*shut+dOpen*open;vL=pow(lum.rgb,vec3(2.2))*2.4*pow(tint,vec3(2.2));vG=lum.a;vN=normal;vT=uv;vV=cameraPosition-(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 sunV;centroid varying vec3 vL,vN,vV;centroid varying float vG;centroid varying vec2 vT;')
   .replace('#include <map_fragment>','diffuseColor*=texture2D(map,vT);diffuseColor.rgb*=max(vL,vec3(0.));')
   .replace('#include <opaque_fragment>','{vec3 n=normalize(vN),v=normalize(vV);float li=min(1.,max(vL.r,max(vL.g,vL.b))*3.);outgoingLight+=vG*li*(vec3(1.,.93,.82)*pow(max(dot(n,normalize(sunV+v)),0.),70.)*.9+vec3(.74,.88,.93)*pow(1.-abs(dot(n,v)),3.)*.35);}\n#include <opaque_fragment>')};m.u=u;return m}
async function people(){
 let txt='';for(let k=1;;k++){try{txt=await grab('people.json',PEOPLE,false);break}catch(e){if(k>4)throw e;await new Promise(r=>setTimeout(r,1500*k))}}
 const J=JSON.parse(txt),D=await T.decoder(),add=[];env=J.env;txt='';
 for(const o of J.who){
  const n=o.nv,b=new Uint8Array(n*40),ib=new Uint8Array(o.ni*4);D.decodeVertexBuffer(b,n,40,raw(o.v));D.decodeIndexBuffer(ib,o.ni,4,raw(o.i));
  const d=new DataView(b.buffer),f=k=>new Float32Array(n*k),P=f(3),Q=f(3),A=f(3),M=f(3),uv=f(2),N=new Int8Array(n*4),L=new Uint8Array(n*4),C=new Uint8Array(n*4);
  for(let j=0;j<n;j++){const a=j*40;for(let c=0;c<3;c++){P[j*3+c]=o.lo[c]+d.getUint16(a+c*2,true)*o.s;N[j*4+c]=b[a+8+c];C[j*4+c]=b[a+20+c];Q[j*3+c]=d.getInt16(a+24+c*2,true)/32767*o.m2;A[j*3+c]=d.getInt8(a+32+c)/127*o.m1;M[j*3+c]=d.getInt8(a+36+c)/127*o.m1}
   for(let c=0;c<4;c++)L[j*4+c]=b[a+12+c];uv[j*2]=d.getUint16(a+16,true)/65535;uv[j*2+1]=d.getUint16(a+18,true)/65535}
  const im=new Image();im.src='data:image/webp;base64,'+o.webp;await im.decode();const t=new T.Texture(im);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;t.needsUpdate=true;
  const I=Uint16Array.from(new Uint32Array(ib.buffer)),at=new Map([['position',[P,3]],['normal',[N,4,true]],['uv',[uv,2]],['lum',[L,4,true]],['tint',[C,4,true]],['dBow',[Q,3]],['dShut',[A,3]],['dOpen',[M,3]]].map(([k,v])=>[k,new T.BufferAttribute(...v)])),u=[];
  for(const over of[false,true]){const g=new T.BufferGeometry();for(const[k,v]of at)g.setAttribute(k,v);g.setIndex(new T.BufferAttribute(over?I.slice(o.solid):I.slice(0,o.solid),1));const m=new T.Mesh(g,skinMat(t,over));m.matrixAutoUpdate=false;m.castShadow=!over;m.renderOrder=over?1:0;add.push(m);u.push(m.material.u)}
  trio.push(u)}
 const G=new T.Group();G.add(...add);if(gl.compileAsync)await Promise.race([gl.compileAsync(G,cam,S),new Promise(r=>setTimeout(r,3000))]);S.add(G);gl.shadowMap.needsUpdate=true;window.PEOPLE_READY=true}
const face=(i,k,v)=>{for(const u of trio[i])u[k].value=v};
function act(t){                                                 // 先開口說謝謝指教，1.1 秒後鞠躬：16 格彎下、停 18 格、22 格起身
 const s=t-bow;
 for(let i=0;i<trio.length;i++){const q=s-SAY-1.13-i*.11,k=q<0||q>1.87?0:q<.53?ease(q/.53):q<1.13?1:ease((1.87-q)/.74),b=(t+i*1.31)%(2.7+i*.45);
  face(i,'bow',k);face(i,'shut',Math.max(k*.8,b<.23?Math.sin(Math.PI*b/.23):0));
  if(!i){const e=(s-SAY)*30,j=Math.floor(e);face(0,'open',e<0||j>=env.length?0:mix(env[j],env[j+1]||0,e-j)/9*.6)}}}

// ---------- 走路：查格子高度，碰到牆、水、樹就沿著滑 ----------
const cell=(x,z)=>{const c=Math.floor((x-grid.x0)/grid.c),r=Math.floor((grid.z0-z)/grid.c);return c<0||r<0||c>=grid.w||r>=grid.h?-1:r*grid.w+c};
const high=(x,z)=>{const i=cell(x,z);return i<0||grid.d[i]===-32768?null:grid.d[i]/100};
const mid=i=>[grid.x0+(i%grid.w+.5)*grid.c,grid.z0-(Math.floor(i/grid.w)+.5)*grid.c];
function near(x,z){if(high(x,z)!==null)return[x,z];let b=null,bd=1e9;for(let i=0;i<grid.d.length;i++)if(grid.d[i]!==-32768){const m=mid(i),d=(m[0]-x)**2+(m[1]-z)**2;if(d<bd){bd=d;b=m}}return b}
const road=(x,z)=>{const px=x/U-1.45,py=-z/U-3.35;return Math.abs(px)<11&&Math.abs(py-yc(px))<.97};     // 馬路盡量不走
function clearLine(a,b,cars){const ra=road(...a)&&road(...b);const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.15);for(let i=0;i<=n;i++){const x=mix(a[0],b[0],i/n),z=mix(a[1],b[1],i/n);if(high(x,z)===null||!ra&&i>2&&i<n-2&&road(x,z)||cars&&hitCar(x,z,.25))return false}return true}
function route(a,b,cars){                                            // A* 找路，再拉直
 a=near(...a);b=near(...b);const in0=cars?hitCar(...a,.3):0,s=cell(...a),e=cell(...b),W=grid.w,R=grid.R||(grid.R=Uint8Array.from(grid.d,(_,i)=>road(...mid(i))?1:0)),g=new Float64Array(grid.d.length).fill(1e9),done=new Uint8Array(grid.d.length),from=new Int32Array(grid.d.length).fill(-1),heap=[[0,s]];g[s]=0;const ex=e%W,ey=Math.floor(e/W);
 while(heap.length){const[,i]=heap[0],l=heap.pop();if(heap.length){let k=0;heap[0]=l;for(;;){let c=2*k+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[c][0]>=l[0])break;heap[k]=heap[c];k=c}heap[k]=l}
  if(done[i])continue;done[i]=1;if(i===e)break;const cx=i%W,cy=Math.floor(i/W);
  for(let dy=-1;dy<2;dy++)for(let dx=-1;dx<2;dx++){if(!dx&&!dy)continue;const x=cx+dx,y=cy+dy,j=y*W+x;if(x<0||y<0||x>=W||y>=grid.h||grid.d[j]===-32768)continue;if(cars&&R[j]&&hitCar(...mid(j),.3)>in0)continue;const n=g[i]+Math.hypot(dx,dy)*(R[j]?3:1)*(grid.d[j-1]===-32768||grid.d[j+1]===-32768||grid.d[j-W]===-32768||grid.d[j+W]===-32768?1.8:1);if(n<g[j]-1e-6){g[j]=n;from[j]=i;const f=[n+Math.hypot(x-ex,y-ey),j];let k=heap.push(f)-1;while(k){const u=(k-1)>>1;if(heap[u][0]<=f[0])break;heap[k]=heap[u];k=u}heap[k]=f}}}
 if(from[e]<0&&e!==s)return cars?route(a,b):[a,a];
 const p=[b];for(let i=from[e];i>=0&&i!==s;i=from[i])p.push(mid(i));p.push(a);p.reverse();
 const o=[p[0]];let k=0;while(k<p.length-1){let j=Math.min(p.length-1,k+90);while(j>k+1&&!clearLine(p[k],p[j],cars))j--;o.push(p[j]);k=j}return o}

// ---------- 狀態與操作 ----------
const me={x:0,z:0,y:1.55,yaw:0,pitch:0,vx:0,vz:0,step:0},EYE=1.58,start=[at(-1.19,-5.88).x,at(-1.19,-5.88).z];
let mode='sky',fly=0,skyT=0,auto=null,tour=-1,wait=0,shown=null,bow=-9,armed=true;
const key={},joy={id:null,x:0,y:0,dx:0,dy:0},eye={id:null,x:0,y:0};
const st=$('stick'),knob=st.firstChild,home=()=>{st.style.left='92px';st.style.top=(innerHeight-118)+'px';knob.style.transform=''};
addEventListener('resize',()=>{if(joy.id===null)home()});
const tip=(s,ms=4200)=>{const e=$('tip');e.textContent=s;e.classList.remove('off');clearTimeout(tip.t);tip.t=setTimeout(()=>e.classList.add('off'),ms)};
function card(s,end){const c=$('card');if(!s){c.classList.add('off');shown=null;return}c.classList.toggle('end',!!end);c.querySelector('h2').textContent=s.k;c.querySelector('p').textContent=s.t||'';c.querySelector('p').hidden=!s.t;$('close').hidden=!!end;$('cnext').textContent=tour>=0&&tour<STOPS.length-1?`看完了，去下一站（${tour+1}／${STOPS.length}）`:'看完了，往前走';c.classList.remove('off');$('tip').classList.add('off');shown=s}
function mark(){const on=tour>=0;document.body.classList.toggle('tour',on);document.body.classList.toggle('trip',on);GEAR.draw()}
function goto_(s,i,fast){const e=at(...s.stand),l=at(...s.look);card(null);auto={i,s,path:route([me.x,me.z],[e.x,e.z]),k:1,look:l,v:fast?5.2:3.4,sp:0};mark()}
function stop(){auto=null;tour=-1;wait=0;mark()}
const ray=new T.Raycaster();
function tapTo(px,py){                                          // 點哪裡就走到哪裡（點到房子、樹就走到旁邊）
 ray.setFromCamera({x:px/innerWidth*2-1,y:1-py/innerHeight*2},cam);ray.far=70;const h=ray.intersectObjects(solid,false)[0];
 if(!h)return;
 const b=near(h.point.x,h.point.z);if(Math.hypot(b[0]-h.point.x,b[1]-h.point.z)>6||Math.hypot(b[0]-me.x,b[1]-me.z)<.5)return;
 $('tap').classList.add('off');stop();card(null);const path=route([me.x,me.z],b),q=path[path.length-1],o=path[path.length-2]||[me.x,me.z],l=Math.hypot(q[0]-o[0],q[1]-o[1])||1;
 auto={i:-1,s:{k:''},tap:true,path,k:1,look:new V3(q[0]+(q[0]-o[0])/l*9,0,q[1]+(q[1]-o[1])/l*9),v:3.8,sp:0};ring.position.set(q[0],(high(...q)??0)+.05,q[1]);mark()}
const ORDER=[0,1,2,3,4],DOWN=window.DOWN||location.hash==='#down';   // DOWN：從台灣全圖縮小回來
function next(){tour++;if(tour>=ORDER.length){stop();tip('走完了。換「變身器」變大，看得到整個台灣',6000);return}const i=ORDER[tour];goto_(i<4?STOPS[i]:END,i)}
const pull=e=>{let x=(e.clientX-joy.x)/50,y=(e.clientY-joy.y)/50;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}joy.dx=x;joy.dy=y;knob.style.transform=`translate(${x*38}px,${y*38}px)`};
cv.addEventListener('pointerdown',e=>{if(mode!=='walk')return;e.preventDefault();GEAR.unask(1);try{cv.setPointerCapture(e.pointerId)}catch(_){}
 if(e.pointerType!=='mouse'&&joy.id===null&&e.clientX<innerWidth*.5&&e.clientY>innerHeight*.35){joy.id=e.pointerId;joy.t=e.timeStamp;joy.mv=0;const on=Math.hypot(e.clientX-92,e.clientY-innerHeight+118)<62;joy.x=on?92:e.clientX;joy.y=on?innerHeight-118:e.clientY;joy.on=on;joy.dx=joy.dy=0;st.style.left=joy.x+'px';st.style.top=joy.y+'px';if(on){stop();pull(e)}}
 else if(eye.id===null){eye.id=e.pointerId;eye.t=e.timeStamp;eye.mv=0;eye.x=e.clientX;eye.y=e.clientY}});
cv.addEventListener('pointermove',e=>{
 if(e.pointerId===joy.id){if(!joy.on&&!joy.mv){if(Math.hypot(e.clientX-joy.x,e.clientY-joy.y)<8)return;joy.mv=1;if(auto||tour>=0)stop()}pull(e)}
 else if(e.pointerId===eye.id){eye.mv+=Math.abs(e.clientX-eye.x)+Math.abs(e.clientY-eye.y);const k=e.pointerType==='mouse'?.0042:.0062;me.yaw+=(e.clientX-eye.x)*k;me.pitch=clamp(me.pitch+(e.clientY-eye.y)*k*.8,-1.2,1.2);eye.x=e.clientX;eye.y=e.clientY;if(eye.mv>60)$('turn').classList.add('off');if(auto)auto.free=1.2}});
const up=e=>{const a=e.pointerId===joy.id&&!joy.on?joy:e.pointerId===eye.id?eye:null,tap=e.type==='pointerup'&&a&&a.mv<10&&!(a===joy&&joy.mv)&&e.timeStamp-a.t<350;if(e.pointerId===joy.id){joy.id=null;joy.dx=joy.dy=0;home()}if(e.pointerId===eye.id)eye.id=null;if(tap)(GEAR.on==='laser'&&tour<0?point:tapTo)(e.clientX,e.clientY)};
for(const n of['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(n,up);
for(const n of['touchstart','touchmove','gesturestart','contextmenu'])document.addEventListener(n,e=>{if(e.target===cv)e.preventDefault()},{passive:false});
const KEY={KeyW:'f',ArrowUp:'f',KeyS:'b',ArrowDown:'b',KeyA:'l',KeyD:'r',ArrowLeft:'tl',ArrowRight:'tr',ShiftLeft:'run',ShiftRight:'run'};
addEventListener('keydown',e=>{const k=KEY[e.code];if(!k||mode!=='walk'||e.target.closest&&e.target.closest('input,textarea'))return;e.preventDefault();key[k]=1;clearTimeout(key.t);key.t=setTimeout(()=>$('keys').classList.add('off'),2500);if(k!=='run'&&(auto||tour>=0))stop()});
addEventListener('keyup',e=>{const k=KEY[e.code];if(k)key[k]=0});
addEventListener('blur',()=>{for(const k in key)if(k!=='t')key[k]=0});
$('close').onclick=()=>{card(null);mark()};$('cnext').onclick=()=>{if(tour>=0){wait=0;next()}};

function hitCar(x,z,pad=auto?.15:.37,only){let m=0;for(const c of cars){if(!c.o.visible||only&&c!==only)continue;const a=c.o.rotation.y,dx=x-c.o.position.x,dz=z-c.o.position.z,lx=dx*Math.cos(a)-dz*Math.sin(a),lz=dx*Math.sin(a)+dz*Math.cos(a);const u=Math.abs(lx)-c.L/2,v=Math.abs(lz)-c.W/2;m=Math.max(m,pad-(u>0&&v>0?Math.hypot(u,v):Math.max(u,v)))}return m}   // 離車身不到 pad 公尺時，差多少；0 是夠遠
function move(dx,dz){
 const now=hitCar(me.x,me.z)+1e-4,ok=(x,z)=>high(x,z)!==null&&Math.abs(high(x,z)-(high(me.x,me.z)??high(x,z)))<.6&&hitCar(x,z)<=now;
 if(auto){if(hitCar(me.x+dx,me.z+dz)<=now){me.x+=dx;me.z+=dz;return}       // 自動走：路線已經避開障礙，只讓車子；讓太久就貼著車邊繞過去
  if(auto.jam<.6&&!auto.tight)return}
 if(ok(me.x+dx,me.z+dz)){me.x+=dx;me.z+=dz;return}
 const l=Math.hypot(dx,dz);                                       // 往兩側偏一點找得到路就滑過去
 for(const a of auto?[.4,-.4,.8,-.8,1.2,-1.2,1.57,-1.57]:[.4,-.4,.8,-.8,1.2,-1.2]){const c=Math.cos(a),s=Math.sin(a),k=auto?1:c,x=(dx*c-dz*s)*k,z=(dx*s+dz*c)*k;if(l&&ok(me.x+x,me.z+z)){me.x+=x;me.z+=z;return}}}

const look=(a,dt)=>clamp(a,-1.55*dt,1.55*dt);
// 自動走要過馬路或走橋時：先把那一段訂下來，外面的車停在兩頭等，人等裡面的車開走才下去
const PX=x=>x/U-1.45;
function ahead(){const p=auto.path;let s=0,a=[me.x,me.z],run=null;if(road(...a))run={s:0,x0:PX(a[0]),x1:PX(a[0])};
 for(let k=auto.k;k<p.length;k++){const b=p[k],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(l/.3));for(let i=1;i<=n;i++){const x=mix(a[0],b[0],i/n),z=mix(a[1],b[1],i/n),on=road(x,z);if(on&&!run)run={s:s+l*i/n,x0:PX(x),x1:PX(x)};if(run&&!on)return run;if(on){run.x0=Math.min(run.x0,PX(x));run.x1=Math.max(run.x1,PX(x))}else if(s+l*i/n>6)return null}s+=l;a=b}return run}
const side=()=>touch&&auto.s.k&&low()?.27:0;
const inside=r=>cars.some(c=>c.o.visible&&c.x+(c.L/2+.4)/U>r.x0&&c.x-(c.L/2+.4)/U<r.x1);
function walk(dt,t){
 let f=(key.f?1:0)-(key.b?1:0)-joy.dy,s=(key.r?1:0)-(key.l?1:0)+joy.dx,l=Math.hypot(f,s);if(l>1){f/=l;s/=l}
 me.yaw+=((key.tl?1:0)-(key.tr?1:0))*1.9*dt;
 let vx=0,vz=0;
 if(auto){
  const p=auto.path;let q=p[auto.k];auto.free=Math.max(0,(auto.free||0)-dt);const run=auto.run=ahead(),hold=run&&run.s>.15&&run.s<1.5&&(auto.held=(auto.held||0)+dt)<9&&inside(run);if(!run)auto.held=0;
  if(q){let dx=q[0]-me.x,dz=q[1]-me.z,d=Math.hypot(dx,dz);const last=auto.k===p.length-1;
   if(d<(last?.12:auto.tight?.15:.3))auto.k++;
   else{const lk=last&&d<3?turn(Math.atan2(-(auto.look.x-me.x),-(auto.look.z-me.z))-side()):Math.atan2(-dx,-dz),er=turn(lk-me.yaw);auto.sp=mix(auto.sp,(hold?0:auto.v)*(last?clamp(d/2.2,.25,1):1)*(auto.free?1:clamp(1.5-Math.abs(er)*.6,.25,1)),1-Math.exp(-dt*(hold?9:3)));vx=dx/d*auto.sp;vz=dz/d*auto.sp;if(!auto.free){me.yaw+=look(er*(1-Math.exp(-dt*2.6)),dt);me.pitch+=(0-me.pitch)*(1-Math.exp(-dt*2))}}
   // 1.2 秒內沒離開原地 0.6 公尺，就當作被車擋住：重找路；再擋超過 5 秒，就請那台車先離開
   if(hold||Math.hypot(me.x-(auto.px??1e9),me.z-(auto.pz??0))>.6){auto.px=me.x;auto.pz=me.z;auto.jam=0;auto.try=1}
   else if((auto.jam+=dt)>1.2*auto.try){auto.path=route([me.x,me.z],p[p.length-1],true);auto.k=1;auto.tight=true;if(++auto.try>4)for(const c of cars)if(c.o.visible&&hitCar(me.x,me.z,.8,c))c.go=true}}
  else if(auto.tap){auto=null;mark()}
  else{const dx=auto.look.x-me.x,dz=auto.look.z-me.z,dyw=turn(Math.atan2(-dx,-dz)-side()-me.yaw),pt=Math.atan2(auto.look.y-me.y,Math.hypot(dx,dz));
   if(!auto.free){me.yaw+=look(dyw*(1-Math.exp(-dt*3)),dt);me.pitch+=(pt-me.pitch)*(1-Math.exp(-dt*3))}
   if(!wait){wait=t;if(auto.s.k)card(auto.s);mark()}
   const hold=4.5;   // 有說明卡的站就停著，看完按下一站或關掉卡片才走
   if(tour>=0){if(auto.s.k?shown!==auto.s:t-wait>hold){wait=0;next()}}else if(t-wait>1.2){auto=null;wait=0;mark()}}
 }else{const v=key.run?6:3.6,c=Math.cos(me.yaw),n=Math.sin(me.yaw);vx=(-n*f+c*s)*v;vz=(-c*f-n*s)*v}
 const e=1-Math.exp(-dt*10);me.vx=mix(me.vx,vx,e);me.vz=mix(me.vz,vz,e);const sp=Math.hypot(me.vx,me.vz);
 if(sp>.02)move(me.vx*dt,me.vz*dt);
 if(!auto&&high(me.x,me.z)===null){const n=near(me.x,me.z),d=Math.hypot(n[0]-me.x,n[1]-me.z),k=Math.min(1,2.5*dt/d);me.x+=(n[0]-me.x)*k;me.z+=(n[1]-me.z)*k}   // 停在不能站的地方就退回來
 me.step+=sp*dt;SND.step(me.step,()=>road(me.x,me.z));if(!auto&&me.step>14&&!walk.done){walk.done=true;$('tap').classList.add('off')}const g=(high(me.x,me.z)??me.g??0)+EYE;me.g=g-EYE;me.y+=(g-me.y)*(1-Math.exp(-dt*9));
 cam.position.set(me.x,me.y+(calm?0:Math.sin(me.step*4.2)*.018*Math.min(1,sp/2)),me.z);cam.rotation.set(me.pitch,me.yaw,0);
 // 自己走到牌子旁也會跳出說明；走開就收起來
 if(!auto){const nr=STOPS.find(s=>{const p=at(...s.stand);return Math.hypot(p.x-me.x,p.z-me.z)<2.1});
  if(nr&&nr!==shown&&walk.last!==nr){card(nr);mark()}
  if(!nr&&shown&&shown!==THANKS){card(null);mark()}walk.last=nr}
 // 三位同事鞠躬
 const c=at(-1.42,5.5),d=Math.hypot(c.x-me.x,c.z-me.z),face=(-(c.x-me.x)*Math.sin(me.yaw)-(c.z-me.z)*Math.cos(me.yaw))/d;
 if(armed&&window.PEOPLE_READY&&d<3.9&&face>.7){armed=false;bow=t;card(THANKS,true);say()}
 if(!armed&&d>6.5)armed=true;
 if(shown===THANKS&&t-bow>5){card(null);mark()}
}
const THANKS={k:'謝謝指教'},SAY=.4;
// 聲音：環境音都在 sound.js 裡算出來，這裡只告訴它人在哪、附近有什麼；最後那句「謝謝指教」是錄好的
const sound=()=>{SND.open();if(!voice)try{SND.ac.decodeAudioData(voiceData.slice(0),b=>voice=b,()=>{})}catch(e){}},say=()=>SND.say(voice,SAY);
function heard(){const p=cam.position,hi=clamp((p.y-3)/70,0,1),rv=SND.hear(cam,-17,-.4,clamp(p.z,-26,12)),big=mode==='big',up=big?Math.sin(Math.PI*clamp(size_,0,1)):0;
 return{sea:.34+.5*hi,seaPan:SND.hear(cam,-70,-5,25).p*.7,wind:.1+.5*hi+.5*up,brook:SND.far(rv.d,6)*.95,brookPan:rv.p,birds:{bulbul:8,sparrow:7,whiteye:6,barbet:3},birdGain:1-hi*.9,
  cars:cars.filter(c=>c.o.visible).map(c=>({id:c,v:c.v*2.2,...SND.hear(cam,c.o.position.x,c.o.position.y+.5,c.o.position.z)})),
  train:train.visible?(({d,p})=>({d:Math.max(4,d-14),p,v:20,k:26}))(SND.hear(cam,train.matrix.elements[12],train.matrix.elements[13],train.matrix.elements[14])):null}}

// ---------- 變大、縮小：人原地長高，一邊往海裡退，低頭看著小島；長到最大就換到台灣全圖 ----------
const TALL=300,GROW=calm?.6:4.4,MID=at(.3,-.6);let size_=0,dir=0,body=null,gone=false,g0=null,jolt=0,step_=-1;
// 分三段「蹦、蹦、蹦」長大，每一段先衝過頭再縮回來一點
const POP=[[0,.27,0,.3],[.27,.54,.3,.62],[.54,1,.62,1]],pop=k=>{const i=k<.27?0:k<.54?1:2,[a,b,p,q]=POP[i],f=clamp((k-a)/(b-a),0,1)-1,c=i<2?1.5:.35;return[i,p+(q-p)*(1+(c+1)*f**3+c*f*f)]};
const tall=(h,on)=>{const e=$('tall');e.classList.toggle('off',!on);if(on){const v=h*1.7/EYE;e.children[0].textContent=v<9.95?v.toFixed(1):Math.round(v);e.children[1].textContent='公尺'}};
function makeBody(){const g=new T.Group(),c=document.createElement('canvas');c.width=128;c.height=256;const x=c.getContext('2d');x.fillStyle='#17385b';x.beginPath();x.arc(64,28,20,0,7);x.fill();x.beginPath();x.moveTo(38,58);x.quadraticCurveTo(64,46,90,58);x.lineTo(104,138);x.lineTo(92,142);x.lineTo(84,96);x.lineTo(86,256);x.lineTo(68,256);x.lineTo(64,160);x.lineTo(60,256);x.lineTo(42,256);x.lineTo(44,96);x.lineTo(36,142);x.lineTo(24,138);x.closePath();x.fill();
 const s=new T.Mesh(new T.PlaneGeometry(.52,1.06).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthTest:false,depthWrite:false,fog:false}));s.position.set(.1,0,-.53);s.rotation.y=-.19;s.renderOrder=8;g.add(s);g.sh=s;
 const sole=(a,b)=>{const q=new T.Shape();q.moveTo(-a*.8,0);q.quadraticCurveTo(-a,b*.6,-a*.9,b*.82);q.quadraticCurveTo(0,b*1.18,a*.9,b*.82);q.quadraticCurveTo(a,b*.6,a*.8,0);q.closePath();return q},shoe=X=>{const k=new T.Group();[[.056,.30,.022,0xfdf3df,0],[.05,.285,.05,0xd9601f,.022],[.036,.13,.03,0x234f7d,.07]].forEach(([a,b,d,col,y])=>{const m=new T.Mesh(new T.ExtrudeGeometry(sole(a,b),{depth:d,bevelEnabled:false,curveSegments:8}).rotateX(-Math.PI/2),[new T.MeshBasicMaterial({color:col,fog:false,transparent:true}),new T.MeshBasicMaterial({color:new T.Color(col).multiplyScalar(.72),fog:false,transparent:true})]);m.position.y=y;m.renderOrder=9+y;k.add(m)});k.position.set(X,0,.02);k.rotation.y=X<0?.1:-.1;g.add(k)};shoe(-.085);shoe(.085);g.visible=false;S.add(g);
 const w=new T.Mesh(new T.RingGeometry(.8,1,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xfffaf0,transparent:true,depthTest:false,depthWrite:false,fog:false}));w.renderOrder=7;w.position.y=.02;g.add(w);g.wave=w;
 // 長高時穿過的紙雲
 const q=new T.Shape();q.moveTo(-10,0);q.absarc(-7,2.6,3.6,Math.PI*1.15,Math.PI*.45,true);q.absarc(-1.5,5,4.6,Math.PI*.95,Math.PI*.2,true);q.absarc(5.2,3.2,3.7,Math.PI*.7,-Math.PI*.1,true);q.absarc(9,1.2,1.7,Math.PI*.6,-Math.PI*.5,true);q.closePath();const cg=new T.ExtrudeGeometry(q,{depth:1.4,bevelEnabled:false,curveSegments:12}),cm=[new T.MeshBasicMaterial({color:0xfffaf0,fog:false}),new T.MeshBasicMaterial({color:0xd3e2e6,fog:false})];g.sky=new T.Group();
 for(const[X,h,s,d]of[[-26,62,1.3,34],[30,80,1.6,40],[-44,112,2.1,52],[46,132,2.2,60],[-16,150,1.5,46],[70,176,3,80],[-72,190,3.1,84]]){const c=new T.Mesh(cg,cm);c.position.set(MID.x+X,h*.86,MID.z+h*.72-d);c.scale.setScalar(s);c.rotation.x=-.75;g.sky.add(c)}g.sky.visible=false;S.add(g.sky);return g}
function grow(){if(mode!=='walk')return;stop();card(null);body=body||makeBody();mode='big';dir=1;size_=0;gone=false;step_=-1;$('rush').classList.add('on');g0={x:me.x,z:me.z,y:me.y-EYE,yaw:me.yaw,pitch:me.pitch};hush(true);if(window.beforeBig)beforeBig()}
function hush(on){GEAR.show(!on);st.classList.toggle('hide',on||!touch);for(const k of['keys','turn','tap'])$(k).classList.add('off');$('tip').classList.add('off')}
function sizing(dt){size_=clamp(size_+dir*dt/GROW,0,1);const k=size_,[i,pk]=pop(k),z=dir>0?pk:k*k*(3-2*k),h=EYE*(TALL/EYE)**z,e=ease(clamp((h-5)/85,0,1)),u=ease(clamp(z*1.7,0,1)),X=mix(g0.x,MID.x,e),Z=mix(g0.z,MID.z+h*.72,e),G=mix(g0.y,-.8,ease(clamp((h-2)/30,0,1)));
 if(dir>0&&i!==step_){step_=i;jolt=1}jolt=Math.max(0,jolt-dt*1.7);const sh=calm?0:Math.sin(jolt*46)*jolt*jolt*.022*h,wv=body.wave;
 cam.position.set(X,G+h+sh,Z);cam.rotation.set(mix(g0.pitch,-.98,u),turn(g0.yaw)*(1-u),0);cam.fov=(innerWidth<innerHeight?74:58)+(calm?0:dir>0?jolt*9:13*Math.sin(Math.PI*k));cam.updateProjectionMatrix();
 tall(h,true);body.sky.visible=true;wv.visible=jolt>.01;wv.scale.setScalar(.25+(1-jolt)*1.5);wv.material.opacity=jolt*.8;
 const f=h/EYE;body.visible=k>.02;body.position.set(X,G+.04*f,Z);body.scale.setScalar(f);body.sh.material.opacity=.34*clamp(k*7,0,1);
 if(dir>0&&size_>.82&&!gone){gone=true;goBig()}
 if(dir<0&&size_<=0){body.visible=body.sky.visible=false;tall(0,false);$('rush').classList.remove('on');size();mode='walk';me.x=g0.x;me.z=g0.z;me.y=EYE;me.yaw=me.pitch=0;enter();mark()}}
const goBig=()=>{SND.fade();if(window.parent!==window&&parent.growUp)return parent.growUp();const c=$('cloud');c.firstElementChild.textContent='變大中';c.classList.add('on');setTimeout(()=>location.href='map/#up',calm?200:760)};
function land(){body=body||makeBody();mode='big';dir=-1;size_=1;$('rush').classList.add('on');g0={x:start[0],z:start[1],y:0,yaw:0,pitch:0};sizing(0);memo.set(1);sound();SND.show(true);setTimeout(()=>$('cloud').classList.remove('on'),160)}

// ---------- 會動的東西 ----------
const mt=new T.Matrix4(),qi=new T.Quaternion(),va=new V3(),vb=new V3();
// 落地的地方前面有一條斑馬線：人在附近時車子先停，站超過 20 秒就放行
const ZEB={x:-1.19,t:0,on:false};
function live(dt,t){
 {const y=-me.z/U-3.35,z=mode==='fly'||mode==='big'||mode==='walk'&&Math.abs(me.x/U-1.45-ZEB.x)<.9&&y<-3.25&&y>-7;ZEB.t=z?ZEB.t+dt:0;ZEB.on=z&&ZEB.t<20}
 for(const c of cars){let gap=99;for(const o of cars)if(o!==c&&o.dir===c.dir){let d=(o.x-c.x)*c.dir;if(d<0)d+=30;gap=Math.min(gap,d*U-(o.L+c.L)/2)}
  let room=99,top=3.9;                                                  // 人在車道上（算進半個車寬）就停在前面
  if(mode==='walk'){const px=me.x/U-1.45,py=-me.z/U-3.35,off=Math.abs(py-yc(px)+.455*c.dir)*U-c.W/2,d=(px-c.x)*c.dir*U-c.L/2;if(off<.5&&d>-.6&&d<5||off<.1&&d>-c.L){c.held=(c.held||0)+dt;if(off<.1||c.held<2)room=d;else top=1.3}else c.held=0}   // 人只是站在路邊，等一下就慢慢開過去
  if(ZEB.on){const d=(ZEB.x-1.35*c.dir-c.x)*c.dir*U-c.L/2;if(d>.45)room=Math.min(room,d)}
  if(mode==='walk'&&auto&&auto.run){const r=auto.run,d=((c.dir>0?r.x0:r.x1)-c.x)*c.dir*U-c.L/2-.6;if(d>.45)room=Math.min(room,d)}
  gap=Math.min(gap,room);c.v=mix(c.v,top*clamp((gap-1.6)/3,0,1),1-Math.exp(-dt*(room<2.5?14:3.5)));c.x+=c.dir*Math.min(c.v*dt,Math.max(0,room-.5))/U;if(c.x*c.dir>15)c.x-=30*c.dir;
  const x=clamp(c.x,-10.8,10.8),k=clamp((10.8-Math.abs(c.x))/.7,0,1)*(c.f=clamp((c.f??1)+(c.go?-dt:dt)*2.5,0,1));if(c.go&&!c.f){c.go=false;c.x=Math.min(-13,...cars.filter(o=>o!==c&&o.dir===c.dir).map(o=>o.x*o.dir-3.6))*c.dir;window.GONE=(window.GONE||0)+1}c.o.visible=k>.01;if(k>.01){c.o.position.copy(at(x,yc(x)-.455*c.dir,-.17));c.o.rotation.y=Math.atan(dy(x))+(c.dir<0?Math.PI:0);c.o.scale.setScalar(k)}}
 const P=15,u=t%P,x=mix(34,-41,u/5.6);train.visible=u<5.6;if(train.visible){train.matrix.copy(RAIL).multiply(mt.makeTranslation(x*U,0,0));train.matrixWorldNeedsUpdate=true}
 [[4.44,-.12,3.72],[5.33,.03,2.86]].forEach((p,j)=>{for(let i=0;i<11;i++){const a=(t/4.4+i/11)%1,r=(.09+.29*a)*Math.min(1,(1-a)*4)*Math.min(1,a*12)*U;va.copy(at(p[0]+1.9*a,p[1]+.35*a+.06*Math.sin(i*2),p[2]+a**.6));smoke.setMatrixAt(j*11+i,mt.compose(va,qi,vb.setScalar(Math.max(.001,r))))}});smoke.instanceMatrix.needsUpdate=true;
 act(t);
 ring.visible=!!(auto&&auto.tap);if(ring.visible){ring.scale.setScalar(1+.18*Math.sin(t*6));ring.material.opacity=.85}
 for(const g of signs)g.rotation.y=Math.atan2(cam.position.x-g.position.x,cam.position.z-g.position.z);
 signs.forEach((g,i)=>{const w=shown===STOPS[i]?.001:Math.max(.001,ease(clamp((Math.hypot(cam.position.x-g.position.x,cam.position.z-g.position.z)-1.7)/1.3,0,1)));g.scale.setScalar(mix(g.scale.x,w,1-Math.exp(-dt*9)));g.visible=g.scale.x>.02});
}
function warm(){const old=[];S.traverse(o=>{if(o.isMesh){old.push([o,o.visible,o.frustumCulled]);o.visible=true;o.frustumCulled=false}});
 live(0,0);S.traverse(o=>{if(o.isMesh)o.visible=true});gl.shadowMap.needsUpdate=true;cam.position.set(start[0],EYE,start[1]);cam.rotation.set(0,0,0);gl.render(S,cam);for(const[o,v,f]of old){o.visible=v;o.frustumCulled=f}
 overview(0,0);gl.render(S,cam)}
// 開場：從空中看整座島，再降到小路口
const sky=t=>{const a=.18*Math.sin(t*.12),tall=innerWidth<innerHeight,R=tall?150:132;return{p:new V3(6+R*Math.sin(a+.12),tall?96:84,-8+R*Math.cos(a+.12)),l:new V3(4,tall?0:22,tall?-26:-22)}},low=()=>innerWidth>innerHeight&&innerHeight<520;
const m4=new T.Matrix4(),qa=new T.Quaternion(),qb=new T.Quaternion();
function overview(dt,t){const s=sky(t);cam.position.copy(s.p);cam.lookAt(s.l);if(low())cam.rotateOnWorldAxis(cam.up,.3);
 if(mode==='fly'){fly+=dt/3.4;const e=ease(clamp(fly,0,1)),B=new V3(start[0],EYE,start[1]),q=qa.copy(cam.quaternion);qb.setFromAxisAngle(new V3(0,1,0),0);const h=1-(1-e)**1.6;cam.position.lerpVectors(s.p,B,h);cam.position.y=mix(s.p.y,B.y,1-(1-e)**1.25);cam.quaternion.copy(q.slerp(qb,ease(clamp(e*1.1-.1,0,1))));if(fly>=1){mode='walk';me.x=start[0];me.z=start[1];me.y=EYE;me.yaw=me.pitch=0;enter()}}}
function enter(){$('start').hidden=true;GEAR.show(true);SND.show(true);if(touch){home();st.classList.remove('hide')}for(const k of touch?['turn','tap']:['keys','turn','tap'])$(k).classList.remove('off');if(!touch)$('turn').children[1].textContent='← 按住滑鼠轉頭 →';if(broke)tip('剛才中斷過，這次改用輕量畫面',5000);cv.focus({preventScroll:true})}

// ---------- 主迴圈：太慢就自動降解析度 ----------
let last=0,acc=0,cnt=0,slow=0,trial=null,hold=0,pause=20,redo=false;const FP=$('fps');const showFps=()=>FP.hidden=location.hash!=='#fps';addEventListener('hashchange',showFps);showFps();
let clock=0,lost=false;
const setPR=v=>{PR=v;redo=true};                                 // 下一格畫之前才換，不然會閃一下
function pace(ms){
 if(trial){if(ms>trial.ms*.88){setPR(trial.pr);hold=clock+pause;pause*=2}trial=null;slow=0}      // 降了也沒比較快（例如省電模式固定 30 格），就還原
 else if(ms<=25)slow=0;
 else if(++slow>1&&PR>PMIN&&clock>hold){trial={pr:PR,ms};setPR(Math.max(PMIN,PR*.7))}}
function frame(now){requestAnimationFrame(frame);const real=(now-last)/1000;last=now;if(lost)return;const dt=clamp(real,0,.05);clock+=dt;
 if(redo){redo=false;gl.setPixelRatio(PR);size()}
 live(dt,clock);mode==='walk'?walk(dt,clock):mode==='big'?sizing(dt):overview(dt,clock);gl.render(S,cam);if(mode!=='sky')SND.tick(dt,heard);
 if(real<.5){acc+=real;cnt++}if(cnt===45){const ms=acc/45*1000;pace(ms);if(!FP.hidden)FP.textContent=`${Math.round(1000/ms)} 格/秒  解析度 ${PR.toFixed(2)}${lite?'  輕量':''}\n${gl.info.render.calls} 次繪圖  ${(gl.info.render.triangles/1000).toFixed(0)} 千面`;acc=cnt=0}}
// 手機把 3D 畫面收走時：等它還回來接著走；還不回來就用輕量畫面重開
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;tip('畫面中斷，正在接回來',9000);setTimeout(()=>{if(!lost)return;if(lite)tip('畫面接不回來，請關掉這一頁再開一次',6e5);else{memo.set(1);location.reload()}},4000)});
cv.addEventListener('webglcontextrestored',()=>{lost=false;PR=Math.min(PR,1.25);redo=true;trial=null;gl.shadowMap.needsUpdate=true;tip('接回來了，可以繼續走',2500)});
addEventListener('error',e=>{if(e.message)tip('程式出錯：'+e.message,3e4)});
addEventListener('pagehide',()=>{if(!lost)memo.set(0)});document.addEventListener('visibilitychange',()=>{if(mode!=='sky'&&!lost)memo.set(document.hidden?0:1)});
addEventListener('visibilitychange',()=>{acc=cnt=0});

// ---------- 裝備：這一頁每一樣能做什麼 ----------
const startTour=()=>{tour=-1;wait=0;GEAR.unask();next()},APP=(()=>{try{return parent!==window&&parent.APP||null}catch(e){return null}})();
SND.button(s=>tip(s,3400));
GEAR.init({wait:1,toast:s=>tip(s,3600),hush:()=>$('tip').classList.add('off'),change:k=>{if(k!=='tour'&&tour>=0){stop();card(null)}},
 acts:k=>k==='tour'?(tour>=0?[{t:'‹',c:'s',n:'上一個',f:()=>{wait=0;tour=Math.max(-1,tour-2);next()}},{t:Math.min(tour+1,STOPS.length)+'／'+STOPS.length},{t:'›',c:'s',n:'下一個',f:()=>{wait=0;next()}},{t:'停止',c:'w',f:()=>{stop();card(null)}}]:[{t:'開始導覽',c:'o',f:startTour}])
  :k==='body'?[{t:'變大',c:'o',f:grow}]:k==='cam'?[{t:'拍照',c:'o',f:GEAR.shoot}]
  :[],
 info:k=>k==='tour'?(tour>=0&&tour<STOPS.length?{a:STOPS[tour].k}:null):k==='body'?{b:'現在 1.7 公尺'}:k==='laser'?{b:'點哪裡都可以回報'}:['scope','glass','time','water'].includes(k)?{b:'變大以後，到案場裡用'}:null,
 photo:(r,W,H)=>GEAR.snap(gl,S,cam,r,W,H),
 label:()=>{const n=STOPS.map(s=>[s,Math.hypot(at(...s.stand).x-me.x,at(...s.stand).z-me.z)]).sort((a,b)=>a[1]-b[1])[0];return{a:'小島',b:n[1]<9?n[0].k:'',c:'紙雕示意場景，不代表實際案場',card:null,credit:[]}}});
// 雷射筆：指到哪裡，就問要不要回報那裡
function point(px,py){ray.setFromCamera({x:px/innerWidth*2-1,y:1-py/innerHeight*2},cam);ray.far=400;const h=ray.intersectObjects(solid,false)[0],P=h&&h.point,n=P&&STOPS.map(s=>[s.k,Math.hypot(at(...s.look).x-P.x,at(...s.look).z-P.z)]).sort((a,b)=>a[1]-b[1])[0],nm=!h?'天空':n[1]<7?n[0]:'小島上這個地方';
 GEAR.beam(px,py);GEAR.beam.keep=1;GEAR.ask(px,py,nm,'小島',[{t:'回報這裡有錯',f:()=>GEAR.report({w:'isle',n:'小島 '+nm,x:P?+P.x.toFixed(1):null,z:P?+P.z.toFixed(1):null})}])}
$('go').onclick=()=>{if(mode!=='sky')return;sound();memo.set(1);mode='fly';$('start').classList.add('off');$('go').disabled=true};
(async()=>{
 try{await load();if(document.fonts&&document.fonts.load)await Promise.race([document.fonts.load('900 132px "Noto Sans TC"',STOPS.map(s=>s.k).join('')),new Promise(r=>setTimeout(r,2500))]).catch(()=>{});
  build();if(gl.compileAsync)await Promise.race([gl.compileAsync(S,cam),new Promise(r=>setTimeout(r,3000))]);
  warm();const b=$('go');b.disabled=false;$('bar').hidden=true;$('msg').textContent='走進去';if(DOWN){$('start').hidden=true;land()}requestAnimationFrame(n=>{last=n;frame(n)});window.READY=true;SND.prep();people().catch(e=>console.warn('人物沒載到',e))}
 catch(e){console.error(e);again('載不進來，按這裡再試一次')}
})();
window.ISLE={trainAt:()=>train.visible?train.matrix.elements[12]/U:99,path:()=>auto&&auto.path.map(p=>[+(p[0]/U-1.45).toFixed(2),+(-p[1]/U-3.35).toFixed(2)]),step:dt=>{clock+=dt;live(dt,clock);walk(dt,clock)},ok:()=>high(me.x,me.z),tourGo:startTour,point,me,cars,gl,S,cam,lite,face,trio,grow,size:()=>size_,setBow:v=>bow=v,info:()=>gl.info,pr:()=>PR,pace,tapTo,isLost:()=>lost,goto:(i)=>goto_(i<4?STOPS[i]:END,i),state:()=>({mode,auto:!!auto,tour,shown:shown&&shown.k,x:+me.x.toFixed(2),z:+me.z.toFixed(2),yaw:+me.yaw.toFixed(2)}),aim:(a,l)=>{const p=at(...a),q=at(...l);me.x=p.x;me.z=p.z;me.y=(high(p.x,p.z)??0)+EYE;me.yaw=Math.atan2(-(q.x-p.x),-(q.z-p.z));me.pitch=Math.atan2(q.y-me.y,Math.hypot(q.x-p.x,q.z-p.z));return high(p.x,p.z)},put:(x,y,yaw,pitch=0)=>{const p=at(x,y);me.x=p.x;me.z=p.z;me.yaw=yaw;me.pitch=pitch}};
}
