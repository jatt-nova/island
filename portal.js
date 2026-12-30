window.PORTAL={"x": -2.1, "y": -1.45, "h": 0.0, "a": 0.45, "r": 1.25, "stand": [-1.74, -1.55]};
// 走進傳送門就換到地圖那一頁；按上一頁回來時重新載入，傳送門才能再走一次
window.enterPortal=()=>{const d=document.createElement('div');d.textContent='傳送到台灣全圖';d.style.cssText='position:fixed;inset:0;z-index:99;display:grid;place-items:center;background:#fdf3df;color:#234f7d;font:900 24px/1.5 "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;opacity:0;transition:opacity .4s';document.body.append(d);requestAnimationFrame(()=>requestAnimationFrame(()=>d.style.opacity=1));setTimeout(()=>location.href='map/',480)};
addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
'use strict';
// 小島上的傳送門：人走到門口就通知外面的頁面換場景。自動導覽時不會觸發。
{const T=LIB,U=2.6,at=(x,y,z=-.15)=>new T.Vector3((x+1.45)*U,(z+.15)*U,-(y+3.35)*U),P=window.PORTAL;
const wait=setInterval(()=>{if(!window.READY||!window.ISLE)return;clearInterval(wait);const S=ISLE.S,g=new T.Group(),p=at(P.x,P.y);
 const seg=(r0,r1,d,col)=>{const pos=[],ix=[],n=28;for(let i=0;i<=n;i++){const a=i/n*6.2832,c=Math.cos(a),s=Math.sin(a);for(const[r,z]of[[r0,d],[r1,d],[r1,-d],[r0,-d]])pos.push(c*r,s*r,z)}for(let i=0;i<n;i++)for(let k=0;k<4;k++){const a=i*4+k,b=i*4+(k+1)%4,c=a+4,e=b+4;ix.push(a,b,c,b,e,c)}const q=new T.BufferGeometry();q.setAttribute('position',new T.BufferAttribute(new Float32Array(pos),3));q.setIndex(new T.BufferAttribute(new Uint16Array(ix),1));return new T.Mesh(q,new T.MeshBasicMaterial({color:col,side:T.DoubleSide}))};
 g.add(seg(1.02,1.2,.14,0xf4e2bd),seg(1.2,1.34,.09,0xd9601f),seg(.94,1.02,.17,0x234f7d));
 const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d'),r=x.createRadialGradient(256,256,10,256,256,256);r.addColorStop(0,'#fffbe9');r.addColorStop(.35,'#ffd79a');r.addColorStop(.75,'#f08a45');r.addColorStop(1,'#d9601f');x.fillStyle=r;x.beginPath();x.arc(256,256,256,0,7);x.fill();x.lineCap='round';for(let k=0;k<5;k++){x.strokeStyle=k%2?'rgba(255,250,232,.75)':'rgba(35,79,125,.35)';x.lineWidth=13;x.beginPath();for(let i=0;i<60;i++){const a=k*1.2566+i*.075,q=20+i*3.7;x[i?'lineTo':'moveTo'](256+Math.cos(a)*q,256+Math.sin(a)*q)}x.stroke()}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;const disc=new T.Mesh(new T.CircleGeometry(1.0,48),new T.MeshBasicMaterial({map:t,side:T.DoubleSide,transparent:true,opacity:.95}));g.add(disc);
 const step=new T.Mesh(new T.BoxGeometry(2.3,.16,1.1),new T.MeshBasicMaterial({color:0xe9d8b4}));step.position.y=-1.3;g.add(step);
 g.position.set(p.x,P.h+1.36,p.z);g.rotation.y=P.a;S.add(g);
 let done=false;const f=n=>{if(done)return;requestAnimationFrame(f);disc.rotation.z=-n*.0011;const s=1+Math.sin(n*.003)*.012;disc.scale.set(s,s,1);const q=ISLE.path(),e=q&&q[q.length-1],pass=e&&Math.hypot(e[0]-P.x,e[1]-P.y)*U>=P.r;if(ISLE.state().mode==='walk'&&!pass&&!document.body.classList.contains('tour')&&Math.hypot(ISLE.me.x-p.x,ISLE.me.z-p.z)<P.r){done=true;parent.enterPortal()}};requestAnimationFrame(f)},120)}
