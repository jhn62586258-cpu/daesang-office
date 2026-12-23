// 첫 화면에서 나를 고르고, 같은 시간에 접속한 사람과 함께 다닌다
import * as THREE from 'three';
import {POSE,DANCES} from './chars.js';
import {NAME} from './phys.js';
const $=s=>document.querySelector(s),V4=THREE.Vector4,cl=(v,a,b)=>v<a?a:v>b?b:v,wrap=a=>((a+Math.PI*3)%(Math.PI*2))-Math.PI;
export const STAFF=[['조성화','상무'],['정지선','부장'],['최유정','과장'],['김정훈','이사'],['정현민','사원'],['이서영','과장'],['김유진','과장'],['하지현','사원'],['한상우','부장'],['박재경','전무'],['변성수','상무'],['이한준','과장'],['조한나','사원'],['조대호','대표님'],['변소영','대표님']];
const TOP=[['하늘색','#a9c7e8',.36,.56,.78],['흰색','#f6f4ef',.80,.79,.77],['분홍','#f0b9c4',.80,.44,.50],['연두','#bfe0b4',.46,.70,.40],['베이지','#ecd9a6',.78,.64,.36],['남색','#26365e',.030,.055,.15]];
const BOT=[['남색','#26304d',.030,.042,.095],['회색','#7d828a',.20,.21,.23],['갈색','#6f4e37',.155,.080,.040],['검정','#202124',.016,.016,.018]];
const SAY=['안녕하세요!','메리 크리스마스!','트리 앞에서 만나요.','같이 차 타고 가요!','눈싸움 한 판 해요!','점심 먹으러 가요.'];
const num=(v,a,b,d=0)=>Number.isFinite(v)?cl(v,a,b):d,int=(v,n)=>Number.isInteger(v)&&v>=0&&v<n?v:0,str=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,n):'';
const nim=s=>s.endsWith('님')?s:s+'님';
const sp=(a,al)=>new V4(a[2],a[3],a[4],al);
export class Online{
  constructor(G){this.G=G;this.P=new Map();this.room=null;this.st='wait';this.n={d:0,f:0,e:0,h:0};this.me={i:-1,n:'',t:'',s:0,b:0,h:0,own:false};try{const o=JSON.parse(localStorage.getItem('dp.who')||'null');if(o){const m=this.me;m.i=Number.isInteger(o.i)&&STAFF[o.i]?o.i:-1;m.n=str(o.n,10);m.t=str(o.t,8);m.s=int(o.s,TOP.length);m.b=int(o.b,BOT.length);m.h=int(o.h,2);m.own=!!o.own;}}catch(e){}this.dress();this.connect();}
  dress(){const m=this.me;this.G.setHero({h:m.h,top:sp(TOP[m.s],.96),bot:sp(BOT[m.b],1)});}
  // ---------------------------------------------------------------- first screen
  card(){const m=this.me,w=$('#who');w.hidden=false;$('#title').classList.add('pick');const sw=(k,L)=>L.map((c,i)=>`<button type="button" class="sw" data-k="${k}" data-i="${i}" aria-label="${c[0]}" style="--c:${c[1]}"></button>`).join('');
    w.innerHTML=`<h3>누구로 나갈까요?</h3><div class="wt" role="tablist"><button type="button" role="tab" data-own="0">직원 목록에서 선택</button><button type="button" role="tab" data-own="1">직접 입력</button></div>
<label id="wl"><span>이름 · 직급</span><select id="ws"><option value="-1">이름을 골라 주세요</option></select></label>
<div id="wo"><label><span>이름</span><input id="wn" maxlength="10" autocomplete="off" placeholder="예: 홍길동"></label><label><span>직급</span><input id="wj" maxlength="8" autocomplete="off" placeholder="예: 사원"></label></div>
<div class="wr"><div><span>오늘의 셔츠</span><p>${sw('s',TOP)}</p></div><div><span>슬랙스</span><p>${sw('b',BOT)}</p></div><div><span>헤어</span><p><button type="button" class="hh" data-k="h" data-i="0">짧은 머리</button><button type="button" class="hh" data-k="h" data-i="1">긴 머리</button></p></div></div>
<button type="submit" id="go">동네로 나가기</button><p id="wm" role="status"></p>`;
    $('#ws').onchange=e=>{m.i=+e.target.value;this.msg='';this.paint();};$('#wn').value=m.own?m.n:'';$('#wj').value=m.own?m.t:'';$('#wn').oninput=$('#wj').oninput=()=>{m.n=str($('#wn').value,10);m.t=str($('#wj').value,8);this.msg='';this.paint();};
    w.querySelectorAll('[data-own]').forEach(b=>b.onclick=()=>{m.own=b.dataset.own==='1';if(m.own){m.n=str($('#wn').value,10);m.t=str($('#wj').value,8);}this.msg='';this.paint();});w.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{m[b.dataset.k]=+b.dataset.i;this.dress();this.paint();});
    w.onsubmit=e=>{e.preventDefault();this.G.play();};w.onkeydown=e=>{if(e.key!=='Enter')e.stopPropagation();};this.paint();}
  paint(){if(!$('#ws'))return;const m=this.me,w=$('#who');const used=new Set([...this.P.values()].filter(r=>r.on).map(r=>r.name));const s=$('#ws');const key=[...used].join()+m.i;if(this.k0!==key){this.k0=key;while(s.options.length>1)s.remove(1);STAFF.forEach(([n,t],i)=>s.add(new Option(`${n} ${t}${used.has(n)?' (접속 중)':''}`,i)));s.value=m.i;}
    w.querySelectorAll('[data-own]').forEach(b=>b.setAttribute('aria-selected',(b.dataset.own==='1')===m.own));$('#wl').hidden=m.own;$('#wo').hidden=!m.own;w.querySelectorAll('[data-k]').forEach(b=>b.setAttribute('aria-pressed',m[b.dataset.k]===+b.dataset.i));
    const c=[...this.P.values()].filter(r=>r.on).length;$('#wm').textContent=this.msg||(this.st==='on'?(c?`지금 동료 ${c}명이 동네에 있어요.`:'멀티플레이 연결됨. 지금은 첫 번째 손님이에요.'):this.st==='wait'?'함께할 사람을 찾는 중이에요. 먼저 시작해도 돼요.':'지금은 혼자 하기로 시작해요.');$('#wm').classList.toggle('no',!!this.msg);}
  ready(){const m=this.me;if(!m.own){const s=STAFF[m.i];if(!s){this.msg='목록에서 이름을 골라 주세요.';this.paint();$('#ws').focus();return false;}m.n=s[0];m.t=s[1];}else if(!m.n){this.msg='이름을 적어 주세요.';this.paint();$('#wn').focus();return false;}
    try{localStorage.setItem('dp.who',JSON.stringify(m));}catch(e){}document.activeElement?.blur?.();return true;}
  enter(){this.on=true;this.t0=0;this.push(true);this.pill();}
  // the chosen look stands in front of the title camera
  pose(c){const a=this.G.pl.act.g;if(!this.me)return;const f=new THREE.Vector3(0,0,-1).transformDirection(c.matrixWorld),y=c.aspect<1,l=Math.hypot(f.x,f.z)||1,s=innerHeight<460,d=y?7.1:s?4.5:4.8,o=y?0:s?1.45:-.12;const fx=f.x/l,fz=f.z/l;const x=c.position.x+fx*d+fz*-o*-1,z=c.position.z+fz*d+fx*-o;a.position.set(x,this.G.world.ground(x,z),z);a.rotation.set(0,Math.atan2(c.position.x-x,c.position.z-z)+(y?.12:.28),0);a.visible=true;}
  // ---------------------------------------------------------------- room
  async connect(){let r=null;try{r=await window.claude?.use?.('room');}catch(e){}if(!r){this.st='solo';this.paint();return;}this.room=r;this.st='on';const end=()=>{this.st='solo';for(const id of[...this.P.keys()])this.gone(id);this.room=null;this.paint();this.pill();};
    try{r.onPeers(c=>{try{this.peers(c.peers);}catch(e){console.error(e);}},end);}catch(e){end();return;}this.push(true);this.paint();}
  peers(L){const seen=new Set();for(const p of L){if(p.sameTab){this.id=p.peer;continue;}if(p.kind!=='viewer')continue;seen.add(p.peer);if(seen.size>24)break;this.got(p.peer,p.presence||{});}for(const id of[...this.P.keys()])if(!seen.has(id))this.gone(id);this.paint();this.pill();}
  got(id,s){const G=this.G;let r=this.P.get(id);if(!r){r={id,on:false,name:'',job:'',buf:[],n:{},x:0,y:0,z:0,yaw:0,sp:0,st:'walk',fresh:true};this.P.set(id,r);}if(r.raw===s)return;r.raw=s;const now=performance.now()/1000;
    const nm=str(s.n,10)||'손님',jb=str(s.t,8),on=s.g===1;const L=Array.isArray(s.l)?s.l:[],lk=[int(L[0],TOP.length),int(L[1],BOT.length),int(L[2],2)];r.name=nm;r.job=jb;const full=(nm+' '+jb).trim();
    if(on&&!r.on){r.on=true;r.fresh=true;r.buf.length=0;if(this.on){G.hud.tip('',.01);this.note(`${nim(full)}이 들어왔어요.`);}}else if(!on&&r.on){this.hide(r);r.on=false;}
    if(!on)return;if(r.lk!==lk.join()||!r.act){r.lk=lk.join();if(r.act)this.unact(r);r.act=G.chars.make(lk[2]?'f_casual':'m_sweat',sp(TOP[lk[0]],.96),sp(BOT[lk[1]],1));G.scene.add(r.act.g);}
    if(!r.tag){r.tag=document.createElement('div');r.tag.className='tag';r.tag.append(document.createElement('b'),document.createElement('i'));$('#hud').append(r.tag);}if(r.tl!==full){r.tl=full;r.tag.firstChild.textContent=nm;r.tag.lastChild.textContent=jb;}
    const b=G.world.d.bounds;const q={t:now,x:num(s.x,b[0],b[2],-245.9),y:num(s.y,-20,120),z:num(s.z,b[1],b[3],17.6),w:num(s.w,-50,50),p:num(s.p,-60,90),r:num(s.r,-1,1),a:num(s.a,-1.2,1.2)};r.buf.push(q);if(r.buf.length>12)r.buf.shift();r.last=now;
    const c=s.c==='sleigh'||(typeof s.c==='string'&&Object.hasOwn(NAME,s.c))?s.c:'';const col=int(s.k,0x1000000);if(r.c!==c||(c&&r.col!==col)){this.unride(r);r.c=c;r.col=col;if(c)this.ride(r,q);}
    const ev=(k,f)=>{const a=Array.isArray(s[k])?s[k]:null;if(!a||!Number.isInteger(a[0]))return;const o=r.n[k];r.n[k]=a[0];if(o!==undefined&&a[0]!==o)f(a);};
    ev('d',()=>{const d=Math.hypot(r.x-G.pl.x,r.z-G.pl.z);r.dn=5;r.d0=G.time;if(this.on&&d<45&&!G.pl.car&&!G.mission)G.fun.dance(true);});
    ev('f',a=>{r.sw=.52;const v=a.slice(1).map(n=>num(n,-2000,2000));if(v.length<7)return;const k=v[0]?1:0;if(Math.hypot(v[1]-G.pl.x,v[3]-G.pl.z)<160)G.fun.b.push({x:v[1],y:v[2],z:v[3],vx:cl(v[4],-95,95),vy:cl(v[5],-40,40),vz:cl(v[6],-95,95),g:k?3:9.8,r:k?.055:.19,k,l:3,by:id});});
    ev('e',a=>{if(this.on)G.fun.say(r,[SAY[int(a[1],SAY.length)]],true);});
    ev('h',a=>{if(a[1]!==this.id||!this.on||this.id===undefined)return;const vx=num(a[2],-9,9),vz=num(a[3],-9,9),p=G.pl;if(p.car||p.tum>0||G.dead>0||G.dance>0)return;p.tum=.55;p.tvx=vx;p.tvz=vz;G.shake=Math.min(1,G.shake+.35);G.audio.bonk(p.x,p.z);this.note(`${nim(full)}에게 한 방 맞았어요!`);});}
  note(t){const G=this.G;if(G.hud){const e=document.createElement('span');e.textContent=t;G.hud.tip(e.innerHTML,3,true);}}
  gone(id){const r=this.P.get(id);if(!r)return;if(r.on&&this.on)this.note(`${nim((r.name+' '+r.job).trim())}이 나갔어요.`);this.hide(r);this.P.delete(id);}
  unact(r){this.G.scene.remove(r.act.g);r.act.sk.dispose();r.act.mesh[0].material.dispose();r.act=null;}
  hide(r){this.unride(r);r.c='';if(r.act)this.unact(r);if(r.tag){r.tag.remove();r.tag=null;r.tl=null;}}
  ride(r,q){const G=this.G;let v;if(r.c==='sleigh')v=G.makeSleigh(q.x,q.z,q.w,true);else if(r.c==='deer')v=G.rides.deer(q.x,q.z,q.w,{remote:true});else{v=G.traffic.spawnVehicle(r.c,q.x,q.z,q.w,new THREE.Color(r.col));G.traffic.cars.push(v);}v.remote=v.keep=true;v.tough=0;v.rider=r;r.v=v;}
  unride(r){if(!r.v)return;const v=r.v;r.v=null;v.rider=null;v.remote=false;this.G.rides.drop(v);}
  // what everyone else gets to know about me, ten times a second while moving
  push(force){const G=this.G,p=G.pl,m=this.me;if(!this.room)return;const c=this.on?p.car:null,f=(v,n=100)=>Math.round(v*n)/n;const o=this.on?{g:1,n:m.n,t:m.t,l:[m.s,m.b,m.h],x:f(p.x),y:f(c?c.y:p.y),z:f(p.z),w:f(c?c.yaw:p.yaw,1000),p:f(c?c.fwd:p.vis||0),r:c?f(c.steer||0):0,a:c?f(c.fly?c.fp||0:c.gp||0):0,c:c?(c.sleigh?'sleigh':c.type):'',k:c&&c.mesh.aS?new THREE.Color(c.mesh.aS.value.x,c.mesh.aS.value.y,c.mesh.aS.value.z).getHex():0,d:[this.n.d],f:this.lf||[0],e:this.le||[0],h:this.lh||[0]}:{g:0};
    const k=JSON.stringify(o);if(!force&&k===this.lk)return;this.lk=k;try{this.room.presence(o).catch(()=>{});}catch(e){}}
  did(k,...a){this.n[k]++;const v=[this.n[k],...a];if(k==='f')this.lf=v;if(k==='e')this.le=v;if(k==='h')this.lh=v;this.push(true);}
  fired(b){this.did('f',b.k,...[b.x,b.y,b.z,b.vx,b.vy,b.vz].map(v=>Math.round(v*100)/100));}
  hit(r,vx,vz){this.did('h',r.id,Math.round(vx*10)/10,Math.round(vz*10)/10);}
  near(x,z,y,rad){for(const r of this.P.values())if(r.on&&!r.v&&r.act&&(r.x-x)**2+(r.z-z)**2<rad*rad&&y>r.y&&y<r.y+1.95)return r;return null;}
  talk(on){const G=this.G,e=$('#say');if(G.titleCam!==null||G.paused)return;if(on===undefined)on=e.hidden;e.hidden=!on;if(on)document.exitPointerLock?.();if(!e.children.length)SAY.forEach((t,i)=>{const b=document.createElement('button');b.textContent=t;b.onclick=()=>{e.hidden=true;this.did('e',i);const p=G.pl;G.fun.say({get x(){return p.x;},get y(){return p.y;},get z(){return p.z;},st:'walk'},[t],true);};e.append(b);});}
  icons(o){for(const r of this.P.values())if(r.on)o.push({x:r.x,z:r.z,c:'#7ee0b0',ch:r.name[0]||'·',r:12,far:true,n:(r.name+' '+r.job).trim()});}
  pill(){const e=$('#pp');if(!e)return;const c=[...this.P.values()].filter(r=>r.on).length;e.hidden=this.st!=='on'||!this.on;e.textContent=c?`함께 ${c+1}명`:'접속자 나 혼자';e.classList.toggle('on',c>0);if(this.G.hud?.t==='ppl'&&!$('#menu').hidden)this.list($('#pppl'));}
  list(e){const G=this.G;e.textContent='';const row=(a,b,f)=>{const d=document.createElement('div');d.className='row';const x=document.createElement('div'),h=document.createElement('b'),p=document.createElement('p');h.textContent=a;p.textContent=b;x.append(h,p);d.append(x);if(f){const g=document.createElement('button');g.className='go';g.textContent='옆으로 가기';g.onclick=f;d.append(g);}e.append(d);};row(`${this.me.n} ${this.me.t} (나)`,G.fun.where()[0]);
    for(const r of this.P.values())if(r.on){const n=G.traffic.net.nearest(r.x,r.z);let q=null,bd=60;for(const o of G.fun.P){if(o.k==='x'||o.k==='b')continue;const d=Math.hypot(o.x-r.x,o.z-r.z);if(d<bd){bd=d;q=o;}}row((r.name+' '+r.job).trim(),(q?q.n+' 근처':n.e.n)+(r.c?` · ${r.c==='sleigh'?'산타 썰매':NAME[r.c]} 타는 중`:''),()=>G.fun.portal({n:r.name+' 옆',sf:'',x:r.x+1.2,z:r.z+1.2,fx:r.x,fz:r.z}));}
    const p=document.createElement('p');p.style.cssText='max-width:44em;color:#d6c8b0';p.textContent=this.st==='on'?'같은 시간에 이 게임을 연 동료가 여기에 나타나요. 서로 보이고, 눈덩이를 맞히고, 같이 춤추고, 말을 걸 수 있어요. 마을 사람과 신호등, 시간은 각자 화면마다 달라요.':'지금은 멀티플레이에 연결되지 않았어요. 게임을 공유받은 동료가 Claude에 로그인한 상태로 열면 함께할 수 있어요.';e.append(p);}
  // ---------------------------------------------------------------- frame
  update(dt){const G=this.G;if(this.on&&this.room){this.tt=(this.tt||0)-dt;if(this.tt<0){this.tt=.1;this.push();}}const now=performance.now()/1000,T=now-.18;
    for(const r of this.P.values()){if(!r.on||!r.buf.length)continue;const B=r.buf;let a=B[0],b=B[B.length-1];for(let i=B.length-1;i>0;i--)if(B[i-1].t<=T){a=B[i-1];b=B[i];break;}let u=b.t>a.t?cl((T-a.t)/Math.min(b.t-a.t,.4),0,1):1;if(b.t-a.t>.4)u=cl((T-b.t+.12)/.12,0,1);const x=a.x+(b.x-a.x)*u,y=a.y+(b.y-a.y)*u,z=a.z+(b.z-a.z)*u,w=a.w+wrap(b.w-a.w)*u,sp=a.p+(b.p-a.p)*u;const far=r.fresh||Math.hypot(x-r.x,z-r.z)>14;const k=far?1:Math.min(1,dt*18);const ox=r.x,oz=r.z;r.x+=(x-r.x)*k;r.y+=(y-r.y)*k;r.z+=(z-r.z)*k;r.yaw=far?w:r.yaw+wrap(w-r.yaw)*k;r.sp=sp;r.fresh=false;
      const v=r.v,A=r.act,D=Math.hypot(r.x-G.cam.position.x,r.z-G.cam.position.z);A.setLod(D>G.Q.lodP*1.5?1:0);if(r.sw>0)r.sw-=dt;if(r.dn>0)r.dn-=dt;
      if(v){v.x=r.x;v.y=r.y;v.z=r.z;v.yaw=r.yaw;v.vx=Math.sin(r.yaw)*sp;v.vz=Math.cos(r.yaw)*sp;v.w=0;v.steer=b.r;v.spin+=sp/v.I.r*dt;v.gp=v.sleigh?0:b.a;v.gr=0;v.air=false;v.hp=100;v.lights=G.night>.2&&v.type!=='deer';if(v.two)v.lean+=(cl(b.r*Math.min(1,Math.abs(sp)*.08)*1.1,-.5,.5)-v.lean)*Math.min(1,dt*6);if(v.sleigh){v.fly=r.y>G.world.ground(r.x,r.z,99)+.3;v.av=-Math.tan(b.a)*Math.max(6,Math.abs(sp))/.8;v.sync();G.team(v,dt,false);}else v.sync();A.g.visible=G.rides.shown(v)&&D<150;if(A.g.visible){G.rides.sit(A,v);A.update(dt,0,G.rides.pose(v));}}
      else{A.g.visible=D<150;A.g.position.set(r.x,r.y,r.z);A.g.rotation.set(0,r.yaw,0);const o={};if(r.dn>0){o.pose=DANCES[0];o.bt=(G.time-r.d0)/.3225;o.fast=true;}else if(r.sw>0){o.pose=POSE.swing;o.t=1-r.sw/.52;o.fast=true;}else if(r.y>G.world.ground(r.x,r.z,r.y+.5)+.45)o.pose=POSE.jump;if(A.g.visible)A.update(dt,o.pose&&r.dn>0?0:Math.abs(sp),o);}
      const t=r.tag,q=(this.v3||(this.v3=new THREE.Vector3())).set(r.x,r.y+(v?(v.sleigh||v.type==='deer'?2.7:v.I.H+.6):2.02),r.z).project(G.cam);const ok=G.titleCam===null&&!G.ph&&q.z<1&&Math.abs(q.x)<1.05&&Math.abs(q.y)<1.1&&D<140;t.style.opacity=ok?(D>60?.75:1):0;if(ok)t.style.transform=`translate(-50%,-100%) translate(${((q.x+1)/2*innerWidth).toFixed(1)}px,${((1-q.y)/2*innerHeight).toFixed(1)}px) scale(${cl(1.15-D/160,.72,1).toFixed(2)})`;}}
}
