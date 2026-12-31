// 環境音：全部用程式算出來，沒有音檔。配樂是一個音檔，網址由頁面交代。小島那一頁和地圖那一頁共用。
// 進來先不出聲，按了畫面才開始；右上或左上的喇叭鈕可以關，關過會記住。
// 同一個檔也拿去背景（Worker）跑：在那裡只負責把聲音算出來，畫面不會卡。
(()=>{
const SR=24000,LV=.8,R=Math.random,cl=(x,a,b)=>Math.max(a,Math.min(b,x)),pick=a=>a[R()*a.length|0];
// ---------- 算出聲音的小工具 ----------
const make=(ch,sec,f)=>{const n=Math.round(sec*SR),a=[...Array(ch)].map(()=>new Float32Array(n));f(a,n);return a};
const pink=()=>{let a=0,b=0,c=0;return()=>{const w=R()*2-1;a=.99765*a+w*.099046;b=.963*b+w*.2965164;c=.57*c+w*1.0526913;return(a+b+c+w*.1848)*.115}},lp=f=>{const k=1-Math.exp(-6.2832*f/SR);let y=0;return x=>y+=k*(x-y)},bp=(f,q)=>{const w=6.2832*f/SR,g=Math.sin(w)/2/q,a0=1+g,b0=g/a0,a1=-2*Math.cos(w)/a0,a2=(1-g)/a0;let x1=0,x2=0,y1=0,y2=0;return x=>{const y=b0*(x-x2)-a1*y1-a2*y2;x2=x1;x1=x;y2=y1;y1=y;return y}};
const loop=(x,n)=>{const f=x.length-n,o=x.subarray(0,n);for(let i=0;i<f;i++){const k=i/f;o[i]=x[i]*Math.sqrt(k)+x[n+i]*Math.sqrt(1-k)}return new Float32Array(o)};   // 頭尾接起來聽不出接縫
const bell=(t,c,a,b)=>Math.exp(-(((t-c)/(t<c?a:b))**2));
// 一個浪：遠遠推過來、碎開、沙沙地退回去
const wave=()=>make(2,8.5,(o,n)=>{const c=2.7+R()*.5,k=.8+R()*.4;o.forEach(x=>{const p=pink(),l1=lp(420),l2=lp(1500),h=lp(2600),g=lp(24);for(let i=0;i<n;i++){const t=i/SR,w=p(),z=R()*2-1,s=.72+1.5*g(R()-.5);x[i]=(l1(w)*1.7*bell(t,c-.2,1.35,1.5)+l2(w)*1.05*bell(t,c+.15,.6,1.15*k)+(z-h(z))*.085*s*bell(t,c+.75,.75,2.1*k))*Math.min(1,(8.5-t)/.8)}})});
// 溪水：很多小水泡各自叮一聲，墊一層細細的水聲
const brook=()=>{const n=7*SR,o=[new Float32Array(n),new Float32Array(n)];for(let j=0;j<7*105;j++){const f=430*Math.exp(R()**1.5*1.9),d=.005+.016*R()*Math.sqrt(700/f),a=.23*(.12+R()**3)*Math.sqrt(600/f),s=n*R()|0,L=d*7*SR|0,u=2+R()*9,q=R();let ph=0;for(let i=0;i<L;i++){const t=i/SR;ph+=6.2832*f*(1+u*t)/SR;const v=Math.sin(ph)*a*Math.exp(-t/d)*Math.min(1,i/14);o[0][(s+i)%n]+=v*Math.cos(q*1.57);o[1][(s+i)%n]+=v*Math.sin(q*1.57)}}
 return o.map(x=>{const p=pink(),b=bp(900,.5),e=new Float32Array(n+SR);for(let i=0;i<e.length;i++)e[i]=b(p())*.16;const y=loop(e,n);for(let i=0;i<n;i++)x[i]+=y[i];return x})};
// 鳥：一小段一小段的音高滑動，後面帶一點遠遠的回音
const notes=(sec,L)=>make(1,sec+.5,([x],n)=>{for(const[t0,d,f0,f1,f2,a,h=.12,vb=0]of L){let ph=0;const s=t0*SR|0,m=d*SR|0;for(let i=0;i<m&&s+i<n;i++){const k=i/m,f=(k<.5?f0+(f1-f0)*k*2:f1+(f2-f1)*(k*2-1))*(1+vb*Math.sin(6.2832*42*i/SR));ph+=6.2832*f/SR;x[s+i]+=a*Math.sin(Math.PI*k)**1.4*(Math.sin(ph)+h*Math.sin(2*ph))}}const q=[lp(3400),lp(2500),lp(1900)],T=[.071,.137,.223].map(t=>t*SR|0),y=x.slice();T.forEach((d,j)=>{for(let i=d;i<n;i++)x[i]+=q[j](y[i-d])*[.26,.17,.11][j]})});
const BIRD={bulbul:()=>{const b=1950+R()*300,L=[];let t=0;for(const[k,d]of pick([[[1,.09],[1.42,.1],[1.18,.09],[1.5,.13]],[[1.3,.1],[1,.08],[1.46,.12]],[[1.05,.09],[1.4,.09],[1.05,.09],[1.4,.09],[1.22,.15]]])){L.push([t,d,b*k*.92,b*k*1.08,b*k*.94,.5,.2]);t+=d+.035+R()*.02}return notes(t,L)},
 sparrow:()=>{const L=[],b=3600+R()*700;let t=0;for(let i=0,n=2+R()*4|0;i<n;i++){L.push([t,.055+R()*.02,b*1.35,b*.88,b*1.12,.34,.08]);t+=.17+R()*.16}return notes(t,L)},
 whiteye:()=>{const L=[],b=3900+R()*500;let t=0;for(let i=0,n=1+R()*3|0;i<n;i++){L.push([t,.13+R()*.05,b*1.04,b*.97,b*.9,.26,.04,.018]);t+=.27+R()*.12}return notes(t,L)},
 barbet:()=>{const L=[],b=1080+R()*120;let t=0;for(let i=0,n=6+R()*6|0;i<n;i++){L.push([t,.07,b*.98,b,b*.96,.42*Math.min(1,(i+2)/4),.1]);t+=.155}return notes(t,L)}};
// 腳步：硬地是叩、草地是沙
const foot=hard=>make(1,.3,([x],n)=>{const b=bp(1500+R()*500,.9),b2=bp(2600,.7),l=lp(hard?900:1500),a=.9+R()*.2,t2=.075+R()*.02;for(let i=0;i<n;i++){const t=i/SR,w=R()*2-1;x[i]=a*(hard?b(w)*1.0*Math.exp(-t/.011)+Math.sin(6.2832*(120-t*300)*t)*.42*Math.exp(-t/.032)+(t>t2?b2(w)*.34*Math.exp(-(t-t2)/.03):0):(l(w)*.75*bell(t,.045,.022,.06)+b2(w)*.22*bell(t,.07,.03,.05)*(.4+R())))*Math.min(1,i/30)}});
const clack=()=>make(1,.5,([x],n)=>{for(const[t0,a]of[[0,1],[.115,.8]]){const b=bp(520,1.1),s=t0*SR|0;for(let i=0;s+i<n;i++){const t=i/SR;x[s+i]+=a*(b(R()*2-1)*1.1*Math.exp(-t/.022)+.10*Math.sin(6.2832*438*t)*Math.exp(-t/.05)+.06*Math.sin(6.2832*1130*t)*Math.exp(-t/.03)+.3*Math.sin(6.2832*92*t)*Math.exp(-t/.05))}}});
const engine=()=>make(1,1,([x],n)=>{const A=[.5,1,.62,.5,.3,.34,.16,.2,.1];for(let i=0;i<n;i++){let v=0;const t=i/SR;for(let h=0;h<9;h++)v+=A[h]*Math.sin(6.2832*32*(h+1)*t+h*h);x[i]=v*.2}});
const JOB=[['noise',()=>[loop(make(1,7,([x],n)=>{const p=pink();for(let i=0;i<n;i++)x[i]=p()})[0],6*SR)]],['brook',brook],['engine',engine],['clack',clack],...[0,1,2].map(i=>['waves.'+i,wave]),...[0,1,2,3].flatMap(i=>[['hard.'+i,()=>foot(1)],['soft.'+i,()=>foot(0)]]),...Object.keys(BIRD).flatMap(k=>[0,1,2].map(i=>['bird_'+k+'.'+i,BIRD[k]]))];
if(typeof document==='undefined'){for(const[k,f]of JOB){const a=f();postMessage([k,a],a.map(x=>x.buffer))}return}
const HERE=document.currentScript&&document.currentScript.src;
window.SND=(()=>{
const mem=v=>{try{if(v===undefined)return localStorage.getItem('snd')!=='0';localStorage.setItem('snd',v?'1':'0')}catch(e){return true}};
let ac=null,on=mem(),N=null,B={},host=null,acc=9,nextWave=0,nextBird=0,nextSeed=0,left=0,trk=0,held=false;
const buf=a=>{const b=ac.createBuffer(a.length,a[0].length,SR);a.forEach((x,i)=>b.getChannelData(i).set(x));return b};
// ---------- 接線 ----------
const gn=(v,to)=>{const g=ac.createGain();g.gain.value=v;g.connect(to);return g},pn=to=>{if(!ac.createStereoPanner)return{node:to,set(){}};const p=ac.createStereoPanner();p.connect(to);return{node:p,set:v=>to_(p.pan,v,.08)}},fl=(type,f,q,to)=>{const b=ac.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;b.connect(to);return b},lo=(n,to,rate=1)=>{const s=ac.createBufferSource(),go=()=>{s.buffer=B[n];s.start(0,R()*s.buffer.duration)};s.loop=true;s.playbackRate.value=rate;s.connect(to);B[n]?go():(LATE[n]??=[]).push(go);return s};
const to_=(p,v,t=.12)=>p.setTargetAtTime(v,ac.currentTime,t);
const shot=(b,g,pan,out,rate=1,at=0)=>{if(!b)return;const s=ac.createBufferSource();s.buffer=b;s.playbackRate.value=rate;const p=pn(gn(g,out));if(p.node.pan)p.node.pan.value=cl(pan,-1,1);s.connect(p.node);s.start(at||ac.currentTime)};
// 聲音在背景一樣一樣算，算好一樣接上一樣；還沒算好就按下去也不會卡，晚一點才出現而已
const RAW={},LATE={};let begun=false;
const hook=k=>{const b=buf(RAW[k]),[n]=k.split('.');if(n.startsWith('bird_'))B.bird[n.slice(5)].push(b);else if(Array.isArray(B[n]))B[n].push(b);else{B[n]=b;for(const f of LATE[n]||[])f();delete LATE[n]}},got=(k,a)=>{if(RAW[k])return;RAW[k]=a;if(N)hook(k)};
const slow=()=>{const j=JOB.find(j=>!RAW[j[0]]);if(!j)return;got(j[0],j[1]());setTimeout(slow,30)};
const prep=()=>{if(begun)return;begun=true;let w,n=0;try{w=new Worker(HERE);w.onmessage=e=>{got(...e.data);if(++n===JOB.length)w.terminate()};w.onerror=()=>{w.terminate();slow()}}catch(e){slow()}};
function wire(){B={bird:{},waves:[],hard:[],soft:[]};for(const k in BIRD)B.bird[k]=[];if(ac.startRendering)for(const[k,f]of JOB)RAW[k]??=f();
 const c=ac.createDynamicsCompressor();c.threshold.value=-9;c.ratio.value=8;c.knee.value=6;c.attack.value=.004;c.release.value=.2;c.connect(ac.destination);
 N={out:gn(0,c)};N.duck=gn(LV,N.out);N.amb=gn(1,N.duck);N.air=fl('lowpass',11000,.4,N.amb);          // air：外面的聲音；坐進車裡會悶掉
 N.sea=gn(0,N.air);N.seaBed=gn(.3,N.sea);lo('noise',fl('lowpass',520,.5,N.seaBed),.9);
 N.wind=gn(0,N.air);N.windF=fl('bandpass',420,.8,N.wind);lo('noise',N.windF,.7);
 N.city=gn(0,N.air);lo('noise',fl('lowpass',260,.5,N.city),.6);
 N.brP=pn(N.air);N.brook=gn(0,N.brP.node);N.brF=fl('lowpass',7000,.4,N.brook);lo('brook',N.brF);
 N.cars=[0,1,2].map(i=>{const p=pn(N.air),g=gn(0,p.node),f=fl('lowpass',5000,.4,g),t=fl('bandpass',850,.55,gn(1.5,f));const a=lo('noise',t,.9+i*.13),e=lo('engine',gn(.32,f),1);return{p,g,f,t,a,e}});
 {const p=pn(N.air),g=gn(0,p.node),f=fl('lowpass',4000,.4,g);lo('noise',fl('lowpass',210,.7,gn(1.5,f)),.6);const h=fl('bandpass',1250,.6,gn(.55,f));lo('noise',h,1.1);const o=ac.createOscillator();o.type='triangle';o.frequency.value=240;const m=gn(0,f);o.connect(m);o.start();N.train={p,g,f,o,m}}
 {const g=gn(0,N.duck),f=fl('lowpass',3000,.5,g);N.own={g,e:lo('engine',gn(.9,f),1),r:gn(0,f)};lo('noise',fl('bandpass',800,.45,N.own.r),.8)}
 for(const k in RAW)hook(k);nextWave=ac.currentTime+.3;nextBird=ac.currentTime+1.2}
// ---------- 每隔一小段時間，照人在哪裡調大小聲 ----------
const far=(d,k)=>1/(1+(Math.max(0,d)/k)**1.6);
// s：{sea,wind,city,brook,brookPan,birds:{種類:一分鐘幾次},inside,cars:[{d,p,v}],train:{d,p,v},own:車速,step:走了幾公尺,hard:腳下是不是硬地}
function set(s){const t=ac.currentTime;to_(N.sea.gain,(s.sea||0)*.62,.5);N.seaP=s.seaPan||0;to_(N.wind.gain,(s.wind||0)*(.55+.45*Math.sin(t*.9)*Math.sin(t*.37)),.35);to_(N.windF.frequency,380+420*(s.wind||0)+120*Math.sin(t*.6),.4);to_(N.city.gain,(s.city||0)*.5,.6);
 const b=s.brook||0;to_(N.brook.gain,b*.95,.35);to_(N.brF.frequency,700+7500*b,.35);N.brP.set(cl(s.brookPan||0,-.85,.85));to_(N.air.frequency,s.inside?1700:11000,.15);
 if(s.sea>.02&&t+.5>nextWave&&B.waves.length){shot(pick(B.waves),.55+R()*.35,cl(N.seaP+(R()-.5)*.9,-.9,.9),N.sea,.86+R()*.3,Math.max(t,nextWave));nextWave=Math.max(t,nextWave)+3.6+R()*2.6}
 if(s.sea<=.02)nextWave=t+.4;
 const L=(s.cars||[]).slice().sort((a,b)=>a.d-b.d);N.cars.forEach((c,i)=>{const k=L.find(o=>o.id===c.id)||null,o=k||L.find(o=>!N.cars.some(q=>q.id===o.id));if(!o||o.d>160){to_(c.g.gain,0,.15);if(!o||o.d>200)c.id=null;return}if(c.id!==o.id){c.id=o.id;c.g.gain.cancelScheduledValues(t);c.g.gain.setTargetAtTime(0,t,.03)}
  const v=cl(o.v/10,0,1.6),w=far(o.d,6);to_(c.g.gain,w*(.05+.33*Math.sqrt(v)),.12);to_(c.f.frequency,900+6500*w,.12);to_(c.t.frequency,520+560*v,.15);to_(c.e.playbackRate,.75+.75*v,.2);to_(c.a.playbackRate,.8+.4*v,.2);c.p.set(cl(o.p,-.9,.9)*cl(o.d/5,0,1))});
 {const T=N.train,q=s.train;if(q&&q.d<420){const v=cl(q.v/20,0,1.3),w=far(q.d,q.k||22);to_(T.g.gain,w*(.03+.36*v),.14);to_(T.f.frequency,600+5200*w,.14);to_(T.o.frequency,150+430*v,.2);to_(T.m.gain,.035*Math.min(1,v*2),.2);T.p.set(cl(q.p,-.9,.9)*cl(q.d/14,0,1));
   trk+=q.v*set.dt;if(trk>24){trk%=24;if(w>.03)shot(B.clack,w*.3,q.p*cl(q.d/14,0,1),T.f,.94+R()*.1)}}else to_(T.g.gain,0,.3)}
 {const v=s.own==null?-1:Math.abs(s.own);to_(N.own.g.gain,v<0?0:.17+.22*cl(v/20,0,1),.12);if(v>=0){to_(N.own.e.playbackRate,.72+cl(v/33,0,1)*1.9,.12);to_(N.own.r.gain,cl(v/22,0,1)*.9,.15)}}
 const F=s.birds;if(F&&t>nextBird){const K=Object.keys(F),sum=K.reduce((a,k)=>a+F[k],0);if(sum>0){let r=R()*sum,k=K[0];for(const q of K)if((r-=F[q])<0){k=q;break}const d=R();shot(pick(B.bird[k]),(.12+.42*(1-d)**1.6)*(s.birdGain??1),R()*1.7-.85,N.air,.93+R()*.14);if(R()<.35)shot(pick(B.bird[k]),.12*(s.birdGain??1),R()*1.7-.85,N.air,.95+R()*.1,t+.5+R()*.8);nextBird=t+(60/sum)*(.35+R()*1.3)}else nextBird=t+1}}
// 腳步：每走一步的距離響一次，跟畫面上下晃的節奏一樣
function step(d,hard,g=1){if(!ac||!N||!on)return;const n=Math.floor(d/1.496+.25);if(step.n===undefined||n<step.n||n>step.n+2){step.n=n;return}if(n===step.n)return;step.n=n;if(typeof hard==='function')hard=hard();shot(pick(hard?B.hard:B.soft),(hard?.4:.42)*g*(.85+R()*.3),(n&1?.12:-.12),N.duck,.92+R()*.16)}
function tick(dt,f){acc+=dt;if(!ac||!N||!on||ac.state!=='running'&&!ac.startRendering||acc<.07)return;set.dt=Math.min(acc,.3);acc=0;set(f())}
// ---------- 配樂 ----------
// 比人聲小很多；放完停幾秒再從頭來。換頁會記住放到哪裡。檔案沒下載到就只有環境音
const MU={url:null,g:.82,s:null,b:{},n:0};
async function music(url=MU.url){MU.url=url;if(!ac||!N||!on)return;const id=++MU.n,t=ac.currentTime;clearTimeout(MU.w);if(MU.s){const o=MU.s;MU.s=null;o.g.gain.setTargetAtTime(0,t,.25);o.stop(t+1.4)}
 to_(N.amb.gain,url?.7:1,.6);if(!url)return;let b=MU.b[url];
 try{if(!b){const r=await fetch(url);if(!r.ok)throw 0;const a=await r.arrayBuffer(),O=window.OfflineAudioContext||window.webkitOfflineAudioContext;b=await new Promise((y,n)=>{const q=new O(2,1,SR).decodeAudioData(a,y,n);q&&q.catch&&q.catch(()=>{})});MU.b={[url]:b}}}catch(e){if(id===MU.n){MU.url=null;to_(N.amb.gain,1,.6)}return}
 if(id!==MU.n)return;let at=0;try{const m=JSON.parse(sessionStorage.getItem('mus')||'{}');if(m.u===name(url)&&m.t<b.duration-8)at=m.t;sessionStorage.removeItem('mus')}catch(e){}
 const s=ac.createBufferSource(),t1=ac.currentTime+.05;s.g=gn(0,N.duck);s.buffer=b;s.connect(s.g);s.g.gain.setTargetAtTime(MU.g,t1,at?1:.5);s.start(t1,at);MU.t0=t1-at;MU.s=s;s.onended=()=>{if(MU.s===s){MU.s=null;MU.w=setTimeout(()=>{if(id===MU.n)music(url)},5000)}}}
const name=u=>u.split('/').pop().split('?')[0];
addEventListener('pagehide',()=>{try{if(MU.s)sessionStorage.setItem('mus',JSON.stringify({u:name(MU.url),t:+(ac.currentTime-MU.t0).toFixed(1)}))}catch(e){}});
// ---------- 開、關 ----------
const wake=()=>{if(ac&&on&&!document.hidden&&ac.state!=='running'&&ac.resume)Promise.resolve(ac.resume()).catch(()=>{})};
function open(ctx){if(ac)return wake();try{ac=ctx||new (window.AudioContext||window.webkitAudioContext)();wire();prep();if(MU.url&&!ctx)music();if(on){N.out.gain.setTargetAtTime(1,ac.currentTime+.05,.5);wake()}else if(ac.suspend)ac.suspend()}catch(e){ac=null;N=null;console.warn('聲音開不了',e)}}
function toggle(v=!on){on=v;mem(on);if(on){if(!ac)open();else{clearTimeout(left);wake();N.out.gain.cancelScheduledValues(ac.currentTime);N.out.gain.setTargetAtTime(1,ac.currentTime,.12);if(MU.url&&!MU.s)music()}}else if(ac&&N){N.out.gain.cancelScheduledValues(ac.currentTime);N.out.gain.setTargetAtTime(0,ac.currentTime,.05);left=setTimeout(()=>{if(!on&&ac.suspend)ac.suspend()},400)}draw();return on}
// 有人說話：環境音先小聲
function say(b,delay=0){if(!ac||!N||!on||!b)return;wake();const t=ac.currentTime,s=ac.createBufferSource();s.buffer=b;s.connect(gn(1.25,N.out));s.start(t+delay);N.duck.gain.setTargetAtTime(LV*.4,t+Math.max(0,delay-.25),.12);N.duck.gain.setTargetAtTime(LV,t+delay+b.duration+.1,.5)}
const fade=()=>{if(N){N.out.gain.cancelScheduledValues(ac.currentTime);N.out.gain.setTargetAtTime(0,ac.currentTime,.18)}};
// ---------- 喇叭鈕 ----------
let btn=null;const ICON=v=>`<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 18.5H15.5L26 9.5V38.5L15.5 29.5H8Z" fill="#234f7d" stroke="#234f7d" stroke-width="2.4" stroke-linejoin="round"/>${v?'<path d="M31.5 17.5Q36 24 31.5 30.5M36.6 12.6Q44 24 36.6 35.4" fill="none" stroke="#d9601f" stroke-width="3.6" stroke-linecap="round"/>':'<path d="M32 18.5L43 29.5M43 18.5L32 29.5" stroke="#8b95a0" stroke-width="3.8" stroke-linecap="round"/>'}</svg>`;
function draw(){if(!btn)return;btn.innerHTML=ICON(on);btn.setAttribute('aria-pressed',on);btn.setAttribute('aria-label',on?'關掉聲音':'打開聲音');btn.title=on?'關掉聲音':'打開聲音'}
function button(toast){const c=document.createElement('style');c.textContent=`#snd{position:fixed;z-index:5;right:calc(16px + env(safe-area-inset-right,0px));top:calc(14px + env(safe-area-inset-top,0px));width:46px;height:46px;border:0;padding:0;border-radius:50%;background:rgba(253,243,223,.94);box-shadow:0 3px 0 #cdb68d,0 6px 14px rgba(23,56,91,.18);display:grid;place-items:center;cursor:pointer;touch-action:manipulation}#snd svg{width:29px;height:29px;display:block;pointer-events:none}#snd:active{transform:translateY(2px);box-shadow:0 1px 0 #cdb68d}#snd[hidden]{display:none}
@media(min-width:760px) and (min-height:520px){.pan #snd{right:428px}}@media(min-width:760px) and (max-width:1100px) and (min-height:520px){.pan #snd{top:142px}}
@media(max-width:759px) and (min-height:520px){#snd{right:auto;left:calc(7px + env(safe-area-inset-left,0px));top:calc(88px + env(safe-area-inset-top,0px));width:42px;height:42px}}
@media(max-width:759px) and (min-height:520px){[data-gear=time] #gear .ac{gap:5px}[data-gear=time] #gear .ac button,[data-gear=time] #gear .ac b{padding:0 9px}[data-gear=time] #gear .ac .s{width:36px;padding:0}}
@media(max-width:374px) and (min-height:520px){#snd{width:40px;height:40px;left:6px}}
@media(max-width:349px) and (min-height:520px){#snd{z-index:2;top:calc(136px + env(safe-area-inset-top,0px))}#tw:not([hidden])~#snd{left:auto;right:6px}}
@media(max-height:519px){#snd{right:calc(10px + env(safe-area-inset-right,0px));top:calc(65px + env(safe-area-inset-top,0px));width:38px;height:38px}#snd svg{width:25px;height:25px}}
@media(max-height:519px) and (max-width:639px){[data-gear=time] #gear .sl>button:nth-child(n){width:56px}[data-gear=time] #gear .ac{gap:5px}[data-gear=time] #gear .ac button,[data-gear=time] #gear .ac b{padding:0 9px}[data-gear=time] #gear .ac .s{width:36px;padding:0}}`;document.head.append(c);btn=document.createElement('button');btn.id='snd';btn.type='button';btn.hidden=true;document.body.append(btn);draw();btn.addEventListener('click',e=>{e.stopPropagation();if(e.detail)btn.blur();if(performance.now()-cold<1500&&on)cold=-1e9;else toggle();toast&&toast(on?'聲音打開了。沒聽到的話，看看手機是不是開了靜音':'聲音關掉了')});btn.addEventListener('pointerdown',e=>e.stopPropagation())}
const show=v=>{if(btn)btn.hidden=!v};
let cold=-1e9;for(const k of['pointerdown','keydown'])addEventListener(k,()=>{cold=on&&ac&&ac.state!=='running'?performance.now():-1e9},true);   // 換頁後瀏覽器還沒讓它出聲：第一下點喇叭是要打開，不是關掉
for(const k of['pointerdown','pointerup','touchend','click','keydown'])addEventListener(k,wake,true);
document.addEventListener('visibilitychange',()=>{if(!ac)return;if(document.hidden){if(ac.suspend)ac.suspend().catch(()=>{})}else wake()});
// 聽的人在 cam：回傳距離和左右
const hear=(cam,x,y,z)=>{const p=cam.position,e=cam.matrixWorld.elements,dx=x-p.x,dy=y-p.y,dz=z-p.z,d=Math.hypot(dx,dy,dz)||1;return{d,p:(dx*e[0]+dy*e[1]+dz*e[2])/d}};
return{open,prep,fade,toggle,music,MU,button,show,tick,step,say,hear,far,get on(){return on},get ac(){return ac},get nodes(){return N},get bufs(){return B},gen:{wave,brook,BIRD,foot,clack,engine,SR}}})();
})();
