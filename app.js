(()=>{'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const app=$('#app'),T=window.TEXTS;
const TEST=/[?&]test(=|&|$)/.test(location.search);
const KEY=TEST?'milana-advent-test-v1':'milana-advent-v1';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
/* ---------- время: всегда UTC+7 (Абакан), независимо от часового пояса телефона ---------- */
const openAt=d=>Date.UTC(2026,11,d)-7*36e5, NY=Date.UTC(2027,0,1)-7*36e5;
let skew=0; const now=()=>Date.now()+skew;
/* ---------- данные календаря ---------- */
// fc: центр таблички на фасаде (% ширины/высоты), a: якорь коробки в интерьере [центр x, низ y, ширина] (доли сцены)
const DAYS={
22:{g:'FixZone шоколад без сахара',t:'Шоколадное сердце',fc:[54,58],ar:1000/1094,a:[.5,.71,.36],frame:1},
23:{g:'TiSun чай с мёдом',t:'Чайничек',fc:[55,67],ar:1000/1094,a:[.64,.82,.35]},
24:{g:'Perex чайная пара',t:'Чашечка',fc:[66,60],ar:1000/921,a:[.5,.72,.35]},
25:{g:'ToLiLe шёлковые резинки',t:'Розовый бантик',fc:[53,55],ar:1000/921,a:[.5,.65,.33]},
26:{g:'The Act кремы для рук и тела',t:'Флакончик',fc:[49,58],ar:1000/921,a:[.5,.68,.33]},
27:{g:'Ofcourse бомбочки и соль для ванны',t:'Лавандовый шар',fc:[49,58],ar:1000/921,a:[.5,.68,.33]},
28:{g:'LIE шёлковая пижама',t:'Бабочка',fc:[51,57],ar:1000/921,a:[.36,.70,.37],frame:1},
29:{g:'Новогодний букет',t:'Стеклянный цветок',fc:[49,57],ar:1000/921,a:[.5,.70,.35]},
30:{g:'Любовное письмо — время вместе',t:'Конверт',fc:[49,57],ar:1000/921,a:[.5,.66,.30]},
31:{g:'Яндекс Станция Мини 3 Про',t:'Золотая звезда'}};
// точки входа в координатах карты 1199×1312: [x,y,rx,ry]
const HS={22:[189,331,130,110],23:[417,251,150,125],24:[789,246,135,100],25:[1034,343,125,110],26:[166,571,125,110],27:[1034,640,130,110],28:[189,903,130,115],29:[491,960,150,100],30:[960,960,130,105],31:[606,520,150,210]};
const CELLS=[[26,47],[50,47],[74,47],[25,56.5],[50,56.5],[76,56.5],[24,66.5],[50,66.5],[78,66.5]]; // шкатулка, % изображения
let META={};
/* ---------- состояние ---------- */
let S;const def=()=>({v:1,introSeen:false,openedGifts:{},ornaments:[],treePositions:{},starPlaced:false,finaleSeen:false});
function load(){try{S=Object.assign(def(),JSON.parse(localStorage.getItem(KEY)||'{}'));if(S.v!==1)S=def()}catch(e){S=def()}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
load();
/* ---------- раскладка сцен (cover/contain), em = 1% ширины сцены ---------- */
const LAY=[];
function lay(el,mode,ay=.5){let r=LAY.find(l=>l[0]===el);if(r){r[1]=mode;r[2]=ay}else LAY.push([el,mode,ay]);fit(el,mode,ay)}
function fit(el,mode,ay){const W=app.clientWidth,H=app.clientHeight,ar=el._ar;if(!ar||!W)return;let w=mode==='cover'?Math.max(W,H*ar):Math.min(W,H*ar);const h=w/ar;
 el.style.width=w+'px';el.style.height=h+'px';el.style.left=(W-w)/2+'px';el.style.top=(H-h)*ay+'px';el.style.fontSize=w/100+'px'}
function relayout(){LAY.forEach(l=>fit(...l));mapFit();sizeCanvas()}
const scene=(el,ar,mode,ay)=>{el._ar=ar;lay(el,mode,ay)};
/* ---------- экраны ---------- */
let cur='',overlayOn=null,prevScr='';
function show(id){$$('.screen.on').forEach(s=>s.classList.remove('on'));overlayOn=null;$('#'+id).classList.add('on');cur=id;document.body.dataset.scr=id;
 $('#cbtn').classList.toggle('on',['map','fac','shop','tree'].includes(id));tick()}
function overlay(id,on){const e=$('#'+id);if(on){prevScr=document.body.dataset.scr;e.classList.add('on');document.body.dataset.scr=id;overlayOn=id;$('#cbtn').classList.toggle('on',id==='letter')}else{e.classList.remove('on');document.body.dataset.scr=prevScr;overlayOn=null;$('#cbtn').classList.toggle('on',['map','fac','shop','tree'].includes(cur))}}
const pre=[];function preload(...u){u.forEach(s=>{const i=new Image();i.src=s;pre.push(i)})}
const A=p=>'assets/'+p;
/* ---------- время / таймеры ---------- */
const p2=n=>String(n).padStart(2,'0');
function tparts(ms){const s=Math.floor(Math.max(0,ms)/1000);return[Math.floor(s/86400),Math.floor(s%86400/3600),Math.floor(s%3600/60),s%60]}
function timerHTML(ms,label){const[d,h,m,s]=tparts(ms);return`<div class="chain"></div><div class="wood"><small>${label}</small><div class="tm"><div><b>${p2(d)}</b><i>дн</i></div><div><b>${p2(h)}</b><i>ч</i></div><div><b>${p2(m)}</b><i>мин</i></div><div><b>${p2(s)}</b><i>сек</i></div></div></div>`}
const isOpen=d=>now()>=openAt(d);
/* ---------- вступление ---------- */
const mini=document.createElement('canvas');mini.width=72;mini.height=128;const mx=mini.getContext('2d',{willReadFrequently:true});
let introTimers=[];
function alphaCount(cv){mx.clearRect(0,0,72,128);mx.drawImage(cv,0,0,72,128);const d=mx.getImageData(0,0,72,128).data;let c=0;for(let i=3;i<d.length;i+=4)if(d[i]>60)c++;return c}
async function startIntro(){
 const iw=$('#iw');iw._ar=941/1672;lay(iw,'cover',.5);
 const win=$('#iwin');win.src=A('intro/window.webp');$('#ball').src=A('intro/snowball.webp');
 preload(A('city/pano.webp'),A('city/map.webp'));
 try{await Promise.race([win.decode(),wait(6000)])}catch(e){}
 $('#loader').classList.add('off');show('intro');
 const cv=$('#snowc'),ctx=cv.getContext('2d');cv.width=720;cv.height=1280;
 const sn=new Image();sn.src=A('intro/snow.webp');let total=1,ended=false,ready=false;
 sn.onload=()=>{ctx.drawImage(sn,0,0,720,1280);const G={x1:.09,x2:.95,y2:.66};ctx.clearRect(0,G.y2*1280,720,1280);ctx.clearRect(0,0,G.x1*720,1280);ctx.clearRect(G.x2*720,0,720,1280);{const r=cv.getBoundingClientRect(),k=720/r.width;ctx.clearRect(0,0,Math.max(0,-r.left)*k,1280);ctx.clearRect(Math.max(0,app.clientWidth-r.left)*k,0,720,1280)}total=Math.max(1,alphaCount(cv));ready=true};
 const skip=$('#skip');introTimers.push(setTimeout(()=>skip.classList.add('on'),5000));skip.onclick=()=>{S.introSeen=true;save();endIntro();goMap(false)};
 await wait(2000);
 // снежок летит в стекло
 const ball=$('#ball');await new Promise(r=>{try{const a=ball.animate([{transform:'translate(-50%,-50%) scale(.08)',opacity:1},{transform:'translate(-50%,-50%) scale(1.2)',opacity:1,offset:.85},{transform:'translate(-50%,-50%) scale(1.5)',opacity:0}],{duration:950,easing:'cubic-bezier(.5,0,.9,.6)',fill:'forwards'});a.onfinish=r}catch(e){r()}});
 for(let i=0;i<40&&!ready;i++)await wait(100);
 try{cv.animate([{transform:'scale(1.12)',opacity:0},{transform:'scale(1)',opacity:1}],{duration:380,fill:'forwards'})}catch(e){}cv.style.opacity=1;cv.classList.add('live');
 await wait(900);$('#rub').classList.add('on');
 // стирание
 let down=false,lx=0,ly=0,cnt=0;const xy=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)/r.width*720,(e.clientY-r.top)/r.height*1280]};
 const check=()=>{if(ended)return;if(1-alphaCount(cv)/total>=.86)clean()};
 cv.onpointerdown=e=>{down=true;[lx,ly]=xy(e);try{cv.setPointerCapture(e.pointerId)}catch(_){}wipe(lx,ly,lx,ly);$('#rub').classList.remove('on')};
 cv.onpointermove=e=>{if(!down)return;const[x,y]=xy(e);wipe(lx,ly,x,y);lx=x;ly=y;if(++cnt%12===0)check()};
 cv.onpointerup=cv.onpointercancel=()=>{down=false;check()};
 function wipe(a,b,c,d){ctx.globalCompositeOperation='destination-out';ctx.lineCap=ctx.lineJoin='round';ctx.lineWidth=84;ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke();ctx.globalCompositeOperation='source-over'}
 introTimers.push(setTimeout(()=>{if(!ended&&1-alphaCount(cv)/total>.75)clean()},45000));
 async function clean(){if(ended)return;ended=true;cv.classList.remove('live');$('#rub').classList.remove('on');
  try{cv.animate([{transform:'translateY(0)',opacity:1},{transform:'translateY(16%)',opacity:0}],{duration:1400,easing:'ease-in',fill:'forwards'})}catch(e){cv.style.opacity=0}
  await wait(1300);await sparkText();await introText();}
}
function endIntro(){introTimers.forEach(clearTimeout);introTimers=[]}
function sparkText(){return new Promise(res=>{
 const cv=$('#parts'),W=app.clientWidth,H=app.clientHeight,dpr=Math.min(2,devicePixelRatio||1);cv.width=W*dpr;cv.height=H*dpr;cv.style.display='block';const x=cv.getContext('2d');
 const off=document.createElement('canvas');off.width=W;off.height=H;const o=off.getContext('2d');o.fillStyle='#fff';o.textAlign='center';o.textBaseline='middle';
 const ff=getComputedStyle(document.body).fontFamily,words=T.intro.title.split(' '),l2=words.pop(),l1=words.join(' ');
 let fs=Math.min(W*.13,66);const f=k=>`italic 700 ${fs*k}px ${ff}`;o.font=f(1);while(o.measureText(l1).width>W*.86&&fs>16){fs-=2;o.font=f(1)}
 const y1=H*.14;o.fillText(l1,W/2,y1);o.font=f(1.35);o.fillText(l2,W/2,y1+fs*1.3);
 const d=o.getImageData(0,0,W,H).data,step=Math.max(3,Math.round(W/105)),tg=[];for(let yy=0;yy<H*.4;yy+=step)for(let xx=0;xx<W;xx+=step)if(d[(yy*W+xx)*4+3]>128)tg.push([xx,yy]);
 tg.sort(()=>Math.random()-.5);tg.length=Math.min(tg.length,1700);
 const sp=document.createElement('canvas');sp.width=sp.height=32;const sx=sp.getContext('2d'),gr=sx.createRadialGradient(16,16,0,16,16,16);gr.addColorStop(0,'rgba(255,248,210,1)');gr.addColorStop(.3,'rgba(255,205,100,.7)');gr.addColorStop(1,'rgba(255,180,60,0)');sx.fillStyle=gr;sx.fillRect(0,0,32,32);
 const P=tg.map(([tx,ty])=>({sx:W*(.3+Math.random()*.4),sy:H*(.5+Math.random()*.12),tx,ty,dl:Math.random()*.9,r:(1.2+Math.random()*1.6)*3.4,ph:Math.random()*6.3,vx:(Math.random()-.5)*40,vy:-20-Math.random()*50}));
 const t0=performance.now();let said=false;
 (function loop(n){const t=(n-t0)/1000;x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,W,H);x.globalCompositeOperation='lighter';
  for(const p of P){let px,py,al=1;const q=clamp((t-p.dl)/1.7,0,1),e=1-Math.pow(1-q,3);px=p.sx+(p.tx-p.sx)*e+Math.sin(t*3+p.ph)*(1-e)*14;py=p.sy+(p.ty-p.sy)*e;
   if(t>3.6){const u=t-3.6;px+=p.vx*u;py+=p.vy*u;al=Math.max(0,1-u/1.4)}else al=.7+.3*Math.sin(t*6+p.ph);
   x.globalAlpha=al*clamp(q*2,0,1);x.drawImage(sp,px-p.r,py-p.r,p.r*2,p.r*2)}
  x.globalAlpha=1;if(t>3.6&&!said){said=true;res()}
  if(t<5.2)requestAnimationFrame(loop);else{x.clearRect(0,0,W,H);cv.style.display='none'}})(t0)})}
async function introText(){
 const box=$('#itext');box.style.opacity=1;box.innerHTML=T.intro.paragraphs.map(p=>`<p>${p}</p>`).join('');const ps=[...box.children];
 for(const p of ps){p.classList.add("in");await wait(1200)}
 let tapped=false;const hold=new Promise(r=>{const f=()=>{tapped=true;r()};setTimeout(()=>{app.addEventListener("pointerdown",f,{once:true})},3000);setTimeout(r,12000)});await hold;
 try{await box.animate([{opacity:1,filter:'blur(0px)',transform:'translateY(0)'},{opacity:0,filter:'blur(8px)',transform:'translateY(-18px)'}],{duration:1500,fill:'forwards'}).finished}catch(e){box.style.opacity=0}
 box.innerHTML='';const go=$('#go');go.classList.add('on');go.onclick=fly}
async function fly(){
 $('#go').classList.remove('on');S.introSeen=true;save();$('#skip').classList.add('on');$('#skip').onclick=()=>{endIntro();goMap(false)};
 const guard=setTimeout(()=>{if(cur!=='map')goMap(false)},13000);
 try{const iw=$('#iw'),pano=$('#pano');pano.src=A('city/pano.webp');$('#parts').style.display='none';
  iw.animate([{transform:'scale(1)'},{transform:'scale(4.6)'}],{duration:2700,easing:'cubic-bezier(.5,0,.4,1)',fill:'forwards'});
  await wait(1500);
  if(pano.complete&&pano.naturalWidth)pano.animate([{opacity:0,transform:'scale(1.55) translateX(7%)'},{opacity:1,transform:'scale(1.4) translateX(3%)',offset:.28},{opacity:1,transform:'scale(1.12) translateX(-7%)'}],{duration:4000,fill:'forwards',easing:'linear'});
  await wait(2800);mapInit(true);show('map');await wait(2000);
 }catch(e){}
 clearTimeout(guard);if(cur!=='map')goMap(false);endIntro()}
function goMap(anim){mapInit(anim);show('map')}
/* ---------- карта: pan / pinch-zoom ---------- */
const vp=$('#mvp'),wrap=$('#mwrap'),MW=1199,MH=1312;let V={s:.4,x:0,y:0},s0=.4,smax=2,saved=null,busy=false;
function mapFit(){const W=vp.clientWidth,H=vp.clientHeight;if(!W)return;s0=Math.min(W/MW,H/MH);smax=Math.max(s0*4.5,1.2);if(V.s<s0)V.s=s0;mclamp();mapply()}
function mclamp(){const W=vp.clientWidth,H=vp.clientHeight,w=MW*V.s,h=MH*V.s;V.x=w<=W?(W-w)/2:clamp(V.x,W-w,0);V.y=h<=H?(H-h)/2:clamp(V.y,H-h,0)}
function mapply(){wrap.style.transform=`translate(${V.x}px,${V.y}px) scale(${V.s})`;wrap.style.setProperty('--inv',1/V.s)}
function mapInit(anim){wrap.classList.remove('anim','anim2');const W=vp.clientWidth,H=vp.clientHeight;s0=Math.min(W/MW,H/MH);smax=Math.max(s0*4.5,1.2);
 const fin={s:s0,x:(W-MW*s0)/2,y:(H-MH*s0)/2};
 if(anim){V={s:s0*1.45,x:W/2-MW/2*s0*1.45,y:H/2-MH/2*s0*1.45};mapply();void wrap.offsetWidth;wrap.classList.add('anim2');wrap.style.transitionDuration='2s';V=fin;mapply();setTimeout(()=>{wrap.classList.remove('anim2');wrap.style.transitionDuration=''},2100)}else{V=fin;mapply()}}
const PT=new Map();let G=null;
vp.addEventListener('pointerdown',e=>{if(busy)return;try{vp.setPointerCapture(e.pointerId)}catch(_){}PT.set(e.pointerId,{x:e.clientX,y:e.clientY});wrap.classList.remove('anim','anim2');
 G={t:performance.now(),moved:0};if(PT.size===2){const[a,b]=[...PT.values()];G.d0=Math.hypot(a.x-b.x,a.y-b.y);G.s0=V.s}});
vp.addEventListener('pointermove',e=>{const p=PT.get(e.pointerId);if(!p||!G)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
 if(PT.size===1){G.moved+=Math.abs(dx)+Math.abs(dy);V.x+=dx;V.y+=dy;mclamp();mapply()}
 else if(PT.size===2&&G.d0){const[a,b]=[...PT.values()],d=Math.hypot(a.x-b.x,a.y-b.y),r=vp.getBoundingClientRect(),cx=(a.x+b.x)/2-r.left,cy=(a.y+b.y)/2-r.top;G.moved+=99;zoomAt(cx,cy,clamp(G.s0*d/G.d0,s0,smax))}});
function zoomAt(cx,cy,ns){const k=ns/V.s;V.x=cx-(cx-V.x)*k;V.y=cy-(cy-V.y)*k;V.s=ns;mclamp();mapply()}
const pend=e=>{if(!PT.has(e.pointerId))return;const was=PT.size;PT.delete(e.pointerId);
 if(was===1&&G&&G.moved<10&&performance.now()-G.t<700&&e.type==='pointerup'){const r=vp.getBoundingClientRect();mapTap((e.clientX-r.left-V.x)/V.s,(e.clientY-r.top-V.y)/V.s)}
 if(PT.size===1&&G)G.d0=null;if(!PT.size)G=null};
vp.addEventListener('pointerup',pend);vp.addEventListener('pointercancel',pend);
vp.addEventListener('wheel',e=>{e.preventDefault();const r=vp.getBoundingClientRect();zoomAt(e.clientX-r.left,e.clientY-r.top,clamp(V.s*Math.exp(-e.deltaY*.0015),s0,smax))},{passive:false});
['gesturestart','gesturechange'].forEach(t=>document.addEventListener(t,e=>e.preventDefault()));
document.addEventListener('dblclick',e=>e.preventDefault());
function mapTap(x,y){let best=null,bd=1;for(const d in HS){const[hx,hy,rx,ry]=HS[d],q=((x-hx)/rx)**2+((y-hy)/ry)**2;if(q<bd){bd=q;best=+d}}if(best)openPlace(best)}
// метки дат (только интерфейс, без раскрытия сюрприза)
Object.keys(HS).forEach(d=>{const b=document.createElement('div');b.className='badge';b.id='bd'+d;b.textContent=d;const[x,y,,ry]=HS[d];b.style.left=x+'px';b.style.top=(d==31?y-ry*.6:y-ry*.5)+'px';wrap.insertBefore(b,$('#msnow'))});
function badges(){for(const d in HS){const b=$('#bd'+d),op=d==31?false:isOpen(+d)||false,o31=d==31&&now()>=openAt(31);
 b.classList.toggle('open',op||o31);b.classList.toggle('done',!!(d==31?S.finaleSeen:S.ornaments.includes(+d)))}}
function zoomMap(d,cb){const[x,y]=HS[d],W=vp.clientWidth,H=vp.clientHeight;saved={...V};busy=true;wrap.classList.add('anim');const s=Math.min(smax,s0*3.6);V={s,x:W/2-x*s,y:H/2-y*s};mapply();setTimeout(()=>{cb();setTimeout(()=>{busy=false},400)},1250)}
function restoreMap(){show('map');if(saved){wrap.classList.remove('anim');wrap.classList.add('anim2');V={...saved};mapply();setTimeout(()=>wrap.classList.remove('anim2'),1000)}}
function openPlace(d){if(busy)return;if(d===31){zoomMap(31,()=>enterTree());return}zoomMap(d,()=>enterFacade(d))}
// лёгкий снег на карте
const sc=$('#msnow'),sctx=sc.getContext('2d');sc.width=600;sc.height=656;const fl=Array.from({length:70},()=>({x:Math.random()*600,y:Math.random()*656,r:.8+Math.random()*1.8,v:10+Math.random()*22,w:Math.random()*6.3}));let lt=0;
function snowLoop(t){requestAnimationFrame(snowLoop);if(cur!=='map'||document.hidden)return;const dt=Math.min(.05,(t-lt)/1000||0);lt=t;sctx.clearRect(0,0,600,656);sctx.fillStyle='rgba(255,255,255,.75)';
 for(const f of fl){f.y+=f.v*dt;f.x+=Math.sin(t/900+f.w)*8*dt;if(f.y>660){f.y=-4;f.x=Math.random()*600}sctx.beginPath();sctx.arc(f.x,f.y,f.r,0,6.3);sctx.fill()}}
if(!matchMedia('(prefers-reduced-motion:reduce)').matches)requestAnimationFrame(snowLoop);
function sizeCanvas(){}

/* ---------- фасад ---------- */
let cd=0;
function enterFacade(d){cd=d;const D=DAYS[d],fsc=$('#fsc');
 $('#fc').src=A(`facades/${d}_c.webp`);$('#fo').src=A(`facades/${d}_o.webp`);$('#fbg').src=A(`facades/${d}_c.webp`);
 fsc._ar=D.ar;lay(fsc,'contain',.5);const q=$('#plq');q.style.left=D.fc[0]+'%';q.style.top=D.fc[1]+'%';
 fsc.classList.add('noanim');fsc.classList.toggle('isopen',isOpen(d));void fsc.offsetWidth;fsc.classList.remove('noanim');
 show('fac');preload(A(`interiors/${d}.webp`),...(d<30?[0,1,2].map(i=>A(`boxes/${d}_${i}.webp`)):[]));if(d<30)preload(A(`facades/${d+1}_c.webp`))}
$('#fsc').addEventListener('click',()=>{if(cur==='fac'&&isOpen(cd))enterShop(cd)});
/* ---------- магазин и подарок ---------- */
let stage=0,lock=false,boxH=.2;
const ssc=$('#ssc'),sbox=$('#sbox'),sframe=$('#sframe'),card=$('#scard');
function placeFrame(){const W=app.clientWidth,H=app.clientHeight,s=Math.min(W,H*.62);sframe.style.width=sframe.style.height=s+'px';sframe.style.left=(W-s)/2+'px';sframe.style.top=Math.max(H*.07,(H-s)*.3)+'px'}
function enterShop(d){cd=d;const D=DAYS[d],a=D.a,m=META[d],letter=d===30,done=!!S.openedGifts[d];stage=0;lock=false;
 $('#sint').src=A(`interiors/${d}.webp`);ssc._ar=.75;lay(ssc,'cover',.5);ssc.style.transition='none';ssc.style.transform='none';ssc.classList.remove('blur');void ssc.offsetWidth;ssc.style.transition='';
 card.classList.remove('on');$('#sglow').classList.remove('on');sframe.classList.remove('on','vis');
 [$('#sorn'),$('#sorn2')].forEach(o=>{o.getAnimations&&o.getAnimations().forEach(x=>x.cancel());o.classList.remove('show');o.style.opacity=0;o.style.transform=''});
 const env=$('#env');env.className='';sbox.innerHTML='';sbox.className='';sbox.style.display='none';$('#fimgs').innerHTML='';
 if(letter){boxH=a[2]*.7*.75;env.style.cssText=`left:${a[0]*100}%;top:${a[1]*100}%;width:${a[2]*100}%`;env.classList.add('on',done?'open':'hint')}
 else{const ux0=Math.min(...m.map(b=>b[0])),uy0=Math.min(...m.map(b=>b[1])),uw=Math.max(...m.map(b=>b[2]))-ux0,uh=Math.max(...m.map(b=>b[3]))-uy0;boxH=a[2]*uh/uw*.75;
  sbox.style.display='block';sbox.style.cssText=`display:block;left:${a[0]*100}%;top:${a[1]*100}%;width:${a[2]*100}%;height:0;padding-bottom:${a[2]*100*uh/uw}%`;
  sbox.innerHTML=m.map((b,i)=>`<img src="${A(`boxes/${d}_${i}.webp`)}" alt="" draggable="false" class="${i?'':'cur'}" style="left:${(b[0]-ux0)/uw*100}%;top:${(b[1]-uy0)/uh*100}%;width:${(b[2]-b[0])/uw*100}%;opacity:${i?0:1}">`).join('');
  if(!done)sbox.classList.add('hint');
  if(D.frame){placeFrame();$('#fimgs').innerHTML=[0,1,2].map(i=>`<img src="${A(`boxes/c${d}_${i}.webp`)}" alt="" draggable="false" style="opacity:${i?0:1}">`).join('')}}
 const sg=$('#sglow');sg.style.cssText=`left:${(a[0]-a[2]*.45)*100}%;top:${(a[1]-boxH*1.1)*100}%;width:${a[2]*90}%;height:${boxH*100}%`;
 if(done){stage=3;zoomIn(d,true);if(letter){/* письмо уже открыто */}else{setState(d,2);if(!D.frame)sg.classList.add('on');if(D.frame){sframe.classList.add('on','vis');ssc.classList.add('blur')}showCard(d);riseOrn(d,true)}}
 show('shop')}
function zoomIn(d,instant){const D=DAYS[d],a=D.a,W=app.clientWidth,H=app.clientHeight,k=D.frame?1.5:1.6,L=parseFloat(ssc.style.left),Tp=parseFloat(ssc.style.top),sw=parseFloat(ssc.style.width),sh=parseFloat(ssc.style.height),ox=a[0]*sw,oy=(a[1]-boxH/2)*sh;
 if(instant)ssc.style.transition='none';ssc.style.transformOrigin=`${ox}px ${oy}px`;ssc.style.transform=`translate(${W/2-(L+ox)}px,${H*(D.frame?.36:.44)-(Tp+oy)}px) scale(${k})`;if(instant){void ssc.offsetWidth;ssc.style.transition=''}}
function setState(d,i){[...$('#fimgs').children].forEach((im,k)=>im.style.opacity=k===i?1:0);[...sbox.children].forEach((im,k)=>{im.style.opacity=k===i?1:0;im.classList.toggle('cur',k===i)})}
function showCard(d){const D=DAYS[d];card.querySelector('h3').textContent=D.g;card.querySelector('p').textContent=T.gifts[d];card.querySelector('small').textContent=S.ornaments.includes(d)?'Игрушка уже в шкатулке':'Нажмите на игрушку — она отправится в шкатулку';card.classList.add('on')}
function riseOrn(d,instant){if(S.ornaments.includes(d)||d===30)return;const D=DAYS[d],fr=D.frame,o=fr?$('#sorn2'):$('#sorn');o.src=A(`collection/o${d}.webp`);let from,to;
 if(fr){o.style.left='50%';o.style.top='54%';o.style.width='25%';from='translate(-50%,-30%) scale(.4)';to='translate(-50%,-135%) scale(1)'}
 else{o.style.left=D.a[0]*100+'%';o.style.top=(D.a[1]-boxH*.5)*100+'%';o.style.width='14%';from='translate(-50%,-40%) scale(.4)';to='translate(-50%,-150%) scale(1)'}
 if(instant){o.style.opacity=1;o.style.transform=to;o.classList.add('show');return}
 try{const an=o.animate([{opacity:0,transform:from},{opacity:1,transform:to}],{duration:1500,easing:'cubic-bezier(.2,.8,.3,1)',fill:'forwards'});an.onfinish=()=>{o.style.opacity=1;o.style.transform=to;an.cancel();o.classList.add('show')}}catch(e){o.style.opacity=1;o.style.transform=to;o.classList.add('show')}}
function advance(){if(lock||!cd)return;const d=cd,D=DAYS[d];if(d===30)return advance30();
 if(stage===0){lock=true;stage=1;sbox.classList.remove('hint');zoomIn(d);if(D.frame){sframe.classList.add('on');requestAnimationFrame(()=>sframe.classList.add('vis'));ssc.classList.add('blur')}setTimeout(()=>lock=false,900)}
 else if(stage===1){lock=true;stage=2;setState(d,1);setTimeout(()=>lock=false,800)}
 else if(stage===2){lock=true;stage=3;setState(d,2);if(!D.frame)$('#sglow').classList.add('on');S.openedGifts[d]={opened:true};save();setTimeout(()=>showCard(d),1000);setTimeout(()=>riseOrn(d,false),1400);setTimeout(()=>lock=false,1500)}}
ssc.addEventListener('click',advance);sframe.addEventListener('click',advance);
[$('#sorn'),$('#sorn2')].forEach(o=>o.addEventListener('click',e=>{e.stopPropagation();collect(cd,o,o.getBoundingClientRect().width)}));
function collect(d,srcEl,size){if(S.ornaments.includes(d))return;const r=srcEl.getBoundingClientRect();S.ornaments.push(d);save();
 flyTo(r,A(`collection/o${d}.webp`),size,()=>{cbump();toast(`${DAYS[d].t} — в шкатулке`)});srcEl.classList.remove('show');srcEl.style.opacity=0;ccount();card.querySelector('small').textContent='Игрушка уже в шкатулке'}
function flyTo(r,src,size,done){const t=$('#cbtn').getBoundingClientRect(),ar=app.getBoundingClientRect(),g=new Image();g.src=src;const cx=r.left+r.width/2-ar.left,cy=r.top+r.height/2-ar.top;
 g.style.cssText=`position:absolute;left:${cx-size/2}px;top:${cy-size/2}px;width:${size}px;z-index:65;pointer-events:none;filter:drop-shadow(0 0 12px #ffd37a)`;app.appendChild(g);
 const dx=t.left+t.width/2-ar.left-cx,dy=t.top+t.height/2-ar.top-cy,fin=()=>{g.remove();done&&done()};
 try{g.animate([{transform:'none',opacity:1},{transform:`translate(${dx*.5}px,${dy*.5-40}px) scale(.7)`,opacity:1,offset:.45},{transform:`translate(${dx}px,${dy}px) scale(.16)`,opacity:.9}],{duration:1000,easing:'ease-in-out',fill:'forwards'}).onfinish=fin}catch(e){fin()}}
/* ---------- письмо (30) ---------- */
function advance30(){const env=$('#env');if(stage===0){lock=true;stage=1;env.classList.remove('hint');zoomIn(30);setTimeout(()=>lock=false,900)}
 else if(stage===1){lock=true;stage=3;env.classList.add('open');S.openedGifts[30]={opened:true};save();setTimeout(()=>{showLetter();lock=false},950)}
 else showLetter()}
function showLetter(){$('#ptext').innerHTML=T.letter.map(p=>`<p>${p}</p>`).join('');$('#ptake').hidden=S.ornaments.includes(30);overlay('letter',true)}
$('#pclose').onclick=()=>overlay('letter',false);
$('#ptake').onclick=()=>{const b=$('#ptake');const r=b.getBoundingClientRect();S.ornaments.push(30);save();ccount();overlay('letter',false);flyTo(r,A('collection/o30.webp'),76,()=>{cbump();toast('Конверт — в шкатулке')})};
$('#env').addEventListener('click',()=>{if(cd===30)advance30()});
/* ---------- шкатулка ---------- */
const ccount=()=>{$('#ccount').textContent=S.ornaments.length};
const cbump=()=>{const b=$('#cbtn');b.classList.remove('bump');void b.offsetWidth;b.classList.add('bump')};
let tt;function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),2600)}
function openChest(){const csc=$('#csc');csc._ar=.75;lay(csc,'contain',.4);$('#cimg').src=A('collection/chest.webp');$('#cbg').src=A('collection/chest.webp');
 const cells=$('#ccells');cells.innerHTML='';S.ornaments.slice().sort().forEach(d=>{const[x,y]=CELLS[d-22],im=new Image();im.src=A(`collection/o${d}.webp`);im.className='cell';im.style.cssText=`left:${x}%;top:${y}%;width:${y<50?14:y<60?16:18}%`;im.onclick=()=>{const c=$('#ccard');c.querySelector('h3').textContent=DAYS[d].t;c.querySelector('b').textContent='Подарок: '+DAYS[d].g;c.querySelector('p').textContent=d===30?T.letter[1]:T.gifts[d];c.classList.add('on')};cells.appendChild(im)});
 $('#ccard').classList.remove('on');overlay('chest',true);try{$('#chest').animate([{transform:'scale(.12)',opacity:0},{transform:'none',opacity:1}],{duration:560,easing:'cubic-bezier(.2,.8,.3,1)'})}catch(e){}}
$('#cbtn').onclick=openChest;
$('#cclose').onclick=()=>{if($('#ccard').classList.contains('on')){$('#ccard').classList.remove('on');return}overlay('chest',false)};
$('#chest').addEventListener('click',e=>{if(e.target.id==='csc'||e.target.id==='cimg'||e.target.id==='ccells')$('#ccard').classList.remove('on')});
/* ---------- ёлка ---------- */
const starSVG=id=>`<svg viewBox="0 0 100 100"><defs><radialGradient id="${id}" cx="50%" cy="45%"><stop offset="0" stop-color="#fff6c9"/><stop offset=".55" stop-color="#ffd25e"/><stop offset="1" stop-color="#c88a1e"/></radialGradient></defs><path d="M50 4 L61 37 L96 37 L67 58 L78 92 L50 71 L22 92 L33 58 L4 37 L39 37Z" fill="url(#${id})" stroke="#a8701a" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
const inTree=(x,y)=>y>=.2&&y<=.87&&Math.abs(x-.49)<=.03+(y-.2)/.67*.34;
function enterTree(){const tsc=$('#tsc');$('#timg').src=A('city/tree.webp');$('#tbg').src=A('city/tree.webp');tsc._ar=.75;lay(tsc,'cover',.5);renderTree();show('tree')}
const treeLocked=()=>now()<openAt(31);
let treeWas=null;
function renderTree(){const lockd=treeLocked();treeWas=lockd;const layer=$('#tlayer'),tray=$('#ttray');layer.innerHTML='';tray.innerHTML='';tray.classList.remove('on');
 const placed=S.ornaments.filter(d=>S.treePositions[d]);$('#tsc').classList.toggle('bright',!lockd&&S.starPlaced);treeTick();if(lockd)return;
 placed.forEach(d=>{const p=S.treePositions[d],im=new Image();im.src=A(`collection/o${d}.webp`);im.className='hang';im.draggable=false;im.style.left=p.x*100+'%';im.style.top=p.y*100+'%';im.addEventListener('pointerdown',e=>startDrag(e,d,im,true));layer.appendChild(im)});
 if(S.starPlaced)layer.insertAdjacentHTML('beforeend',`<div class="star" style="left:49%;top:20%">${starSVG('gs1')}</div>`);
 const items=S.ornaments.filter(d=>!S.treePositions[d]),starAvail=placed.length>=9&&!S.starPlaced;
 if(S.starPlaced&&!items.length)return;
 tray.classList.add('on');
 if(!S.ornaments.length)tray.innerHTML='<div class="hintline">Собирайте игрушки в домиках — потом их можно будет повесить на ёлку</div>';
 else{tray.innerHTML=`<div class="hintline">${starAvail?'Золотая звезда — на верхушку ёлки':'Перетащите игрушки на ветви ёлки'}</div>`;
  items.forEach(d=>{const im=new Image();im.src=A(`collection/o${d}.webp`);im.draggable=false;im.addEventListener('pointerdown',e=>startDrag(e,d,im,false));tray.appendChild(im)});
  if(starAvail){const s=document.createElement('div');s.className='starT';s.style.width='62px';s.innerHTML=starSVG('gs2');s.addEventListener('pointerdown',e=>startDrag(e,'star',s,false));tray.appendChild(s)}}}
function startDrag(e,d,src,fromTree){e.preventDefault();const star=d==='star',g=star?document.createElement('div'):new Image();if(star){g.innerHTML=starSVG('gs3');g.style.width='72px'}else g.src=A(`collection/o${d}.webp`);g.className='ghost';app.appendChild(g);if(fromTree)src.style.opacity=0;
 const mv=ev=>{g.style.left=ev.clientX+'px';g.style.top=ev.clientY+'px'};mv(e);
 const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);const r=g.getBoundingClientRect(),t=$('#tsc').getBoundingClientRect();g.remove();
  const x=(r.left+r.width/2-t.left)/t.width;
  if(star){const y=(r.top+r.height/2-t.top)/t.height;if(Math.hypot((x-.49)*t.width,(y-.2)*t.height)<.15*t.width){S.starPlaced=true;save()}}
  else{const y=(r.top+3-t.top)/t.height;if(inTree(x,y)){S.treePositions[d]={x:+x.toFixed(4),y:+y.toFixed(4)};save()}}
  renderTree()};
 addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up)}
function treeTick(){const n=now(),p=$('#tplq');if(treeWas!==null&&treeWas!==treeLocked()&&cur==='tree'){renderTree();return}if(n<openAt(31)){p.className='big';p.innerHTML=timerHTML(openAt(31)-n,'Ёлку украсим 31 декабря')}else if(n<NY){p.className='';p.innerHTML=timerHTML(NY-n,'До Нового года')}else p.className='off'}
/* ---------- финал ---------- */
let fstage=0,fwTok=0,fwBoost=()=>{};
function fbuild(){const m=META[31],box=$('#fbox'),W=app.clientWidth,bw=Math.min(W*.7,360),ux0=Math.min(...m.map(b=>b[0])),uy0=Math.min(...m.map(b=>b[1])),uw=Math.max(...m.map(b=>b[2]))-ux0,uh=Math.max(...m.map(b=>b[3]))-uy0;
 box.className='';box.style.width=bw+'px';box.style.height=bw*uh/uw+'px';box.innerHTML=m.map((b,i)=>`<img src="${A(`boxes/31_${i}.webp`)}" alt="" draggable="false" style="left:${(b[0]-ux0)/uw*100}%;top:${(b[1]-uy0)/uh*100}%;width:${(b[2]-b[0])/uw*100}%;opacity:${i?0:1}">`).join('')}
const fset=i=>[...$('#fbox').children].forEach((im,k)=>im.style.opacity=k===i?1:0);
function openFinale(){fbuild();fstage=0;$('#fcard').classList.remove('on');$('#fhint').style.display='block';show('fin');fwStart();
 if(S.finaleSeen){fstage=2;fset(2);$('#fbox').classList.add('up');$('#fhint').style.display='none';ffill();$('#fcard').classList.add('on')}}
function ffill(){$('#fcard h3').textContent=DAYS[31].g;$('#ftext').innerHTML=T.final.map(p=>`<p>${p}</p>`).join('')}
$('#fin').addEventListener('click',e=>{if(e.target.closest('#fcard')||e.target.closest('.back')||lock)return;
 if(fstage===0){fstage=1;fset(1);$('#fhint').style.display='none'}
 else if(fstage===1){fstage=2;fset(2);lock=true;fwBoost();setTimeout(()=>{$('#fbox').classList.add('up');ffill()},900);setTimeout(()=>{$('#fcard').classList.add('on');S.finaleSeen=true;save();lock=false},1900)}});
$('#fclose').onclick=()=>{fwTok++;show('tree')};
function fwStart(){const tok=++fwTok,c=$('#fw'),W=app.clientWidth,H=app.clientHeight,dpr=Math.min(2,devicePixelRatio||1);c.width=W*dpr;c.height=H*dpr;const x=c.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.fillStyle='#060a1c';x.fillRect(0,0,W,H);
 let P=[],last=performance.now(),nb=0;const cols=[[44,95,62],[350,85,70],[200,90,70],[48,100,85],[300,70,72]];
 const burst=()=>{const bx=W*(.12+Math.random()*.76),by=H*(.1+Math.random()*.4),[h,s,l]=cols[Math.random()*cols.length|0];for(let i=0;i<64;i++){const a=6.283*i/64+Math.random()*.2,v=60+Math.random()*150;P.push({x:bx,y:by,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:0,L:1.3+Math.random(),c:`hsl(${h+Math.random()*14},${s}%,${l}%)`})}};
 fwBoost=()=>{for(let i=0;i<5;i++)setTimeout(burst,i*220)};
 (function loop(t){if(tok!==fwTok||cur!=='fin')return;requestAnimationFrame(loop);const dt=Math.min(.05,(t-last)/1000);last=t;x.globalCompositeOperation='source-over';x.fillStyle='rgba(6,10,28,.2)';x.fillRect(0,0,W,H);x.globalCompositeOperation='lighter';
  if((nb-=dt)<=0){burst();nb=.8+Math.random()*1.2}P=P.filter(p=>(p.l+=dt)<p.L);for(const p of P){p.vy+=70*dt;p.vx*=.992;p.x+=p.vx*dt;p.y+=p.vy*dt;x.globalAlpha=1-p.l/p.L;x.fillStyle=p.c;x.fillRect(p.x-1.3,p.y-1.3,2.6,2.6)}x.globalAlpha=1})(last)}
/* ---------- общее ---------- */
function tick(){badges();const n=now();
 if(cur==='fac'){const o=n>=openAt(cd);$('#fsc').classList.toggle('isopen',o);if(!o)$('#plq').innerHTML=timerHTML(openAt(cd)-n,'Откроется через')}
 if(cur==='tree')treeTick();
 $('#nymap').hidden=$('#nytree').hidden=!(n>=NY);
 if(TEST&&$('#tnow'))$('#tnow').textContent=new Date(n+7*36e5).toISOString().slice(0,19).replace('T',' ')+' (UTC+7)'}
setInterval(tick,500);
$$('.back[data-back]').forEach(b=>b.onclick=()=>{const t=b.dataset.back;if(t==='map')restoreMap();else show(t)});
$('#nymap').onclick=$('#nytree').onclick=openFinale;
if(TEST){const tp=document.createElement('div');tp.id='tp';const opts=[['Реальное время',0]];
 [21].forEach(d=>opts.push([`${d} дек 12:00`,Date.UTC(2026,11,d,5)]));for(let d=22;d<=31;d++){opts.push([`${d-1} дек 23:59:50`,Date.UTC(2026,11,d)-7*36e5-1e4]);opts.push([`${d} дек 00:00:05`,Date.UTC(2026,11,d)-7*36e5+5e3])}
 opts.push(['31 дек 23:59:50',NY-1e4],['1 янв 00:00:05',NY+5e3],['1 янв 12:00',NY+12*36e5]);
 tp.innerHTML=`<div class="th">ТЕСТОВЫЙ РЕЖИМ ▾</div><select id="tsel">${opts.map((o,i)=>`<option value="${i}">${o[0]}</option>`).join('')}</select><button id="treset">Сбросить тестовые данные</button><button id="tintro">Показать вступление заново</button><div id="tnow"></div>`;app.appendChild(tp);
 tp.querySelector('.th').onclick=()=>tp.classList.toggle('min');const CK=KEY+'-clock';const setClock=i=>{skew=opts[i][1]?opts[i][1]-Date.now():0;try{localStorage.setItem(CK,JSON.stringify({i,skew}))}catch(e){}tick()};
 try{const c=JSON.parse(localStorage.getItem(CK));if(c){skew=c.skew;$('#tsel').value=c.i}}catch(e){}
 $('#tsel').onchange=e=>setClock(+e.target.value);
 $('#treset').onclick=()=>{try{localStorage.removeItem(KEY);localStorage.removeItem(CK)}catch(e){}location.reload()};
 $('#tintro').onclick=()=>{S.introSeen=false;save();location.reload()}}
addEventListener('resize',relayout);addEventListener('orientationchange',()=>setTimeout(relayout,300));try{new ResizeObserver(relayout).observe(app)}catch(e){}
async function init(){META=window.BOXMETA||{};$('#mimg').src=$('#mbg').src=A('city/map.webp');$('#cbtn').querySelector('.cimg');ccount();relayout();
 if(S.introSeen){try{await Promise.race([$('#mimg').decode(),wait(5000)])}catch(e){}$('#loader').classList.add('off');goMap(false)}else startIntro();
 window.__adv={S,now,show,enterShop,enterFacade,enterTree,openFinale,HS}}
init();

})();
