// 탈것: 돌아다니는 루돌프, 트리 옆 산타 썰매, 좌석에 앉은 사람
import * as THREE from 'three';
import {POSE} from './chars.js';
const V3=THREE.Vector3,wrap=a=>((a+Math.PI*3)%(Math.PI*2))-Math.PI,R=(a,b)=>a+(b-a)*Math.random();
const eu=new THREE.Euler(),off=new V3();
export class Rides{
  constructor(G){this.G=G;this.t=0;this.herd=[];this.max=G.opt.q==='low'?4:6;this.seats={};}
  // where a rider sits, following the lean and pitch of what carries them
  sit(a,v){const s=v.sleigh?[0,.21,-.50]:v.seat;if(!s)return;eu.set(v.fly?v.fp||0:v.gp||0,v.yaw,(v.fly?0:v.gr||0)+(v.lean||0),'YXZ');off.set(s[0],s[1]+(v.hop||0),s[2]).applyEuler(eu);a.g.position.set(v.x+off.x,v.y+off.y,v.z+off.z);a.g.rotation.copy(eu);}
  pose(v){return{pose:v.type==='deer'?POSE.mount:v.two?POSE.ride:POSE.sit,fast:true,steer:-(v.steer||0)*2,hop:v.hop||0};}
  shown(v){return !!(v.seat||v.sleigh);}
  // ---------------------------------------------------------------- reindeer
  deer(x,z,yaw,o={}){const G=this.G,v=G.traffic.spawnVehicle('deer',x,z,yaw);v.keep=true;v.w_={t:R(0,3),s:'idle',yaw,sp:0};v.cr=G.critters.add('deer',x,z,{keep:true,s:1,yaw,sd:Math.random()});Object.assign(v,o);if(!v.remote){v.brain=(q,dt)=>this.wander(q,dt);this.herd.push(v);}G.traffic.cars.push(v);return v;}
  drop(v){const T=this.G.traffic,L=this.G.critters.L;if(v.cr)L.splice(L.indexOf(v.cr),1);if(v.deer)for(const e of v.deer)L.splice(L.indexOf(e),1);const i=T.cars.indexOf(v);if(i>=0)T.cars.splice(i,1);if(v.sleigh){G_remove(this.G,v);}else T.free(v);}
  clear(x,z,yaw,L=1.2,r=.7){const G=this.G,s=Math.sin(yaw),c=Math.cos(yaw);for(const o of[-L,0,L]){const q={x:x+s*o,z:z+c*o};if(G.phys.disc(q,r,G.world.ground(q.x,q.z)))return false;}return !G.near(x,z,4).length;}
  setup(){const G=this.G,T=G.xmas.giant;if(T){let b=null;for(let i=0;i<48;i++)for(const d of[18.4,20.5,23]){const a=i/48*6.283,x=T.x+Math.cos(a)*d,z=T.z+Math.sin(a)*d,yaw=Math.atan2(-Math.sin(a),Math.cos(a));if(G.world.surf(x,z)===1||!this.clear(x,z,yaw,2.6,1.0)||!this.clear(x+Math.sin(yaw)*3,z+Math.cos(yaw)*3,yaw,1.4,1.0))continue;const h=[-1.6,0,1.6,4].map(o=>G.world.ground(x+Math.sin(yaw)*o,z+Math.cos(yaw)*o));const k=Math.hypot(x-T.x-17,z-T.z-4)*.12+(Math.max(...h)-Math.min(...h))*30+d*.05;if(!b||k<b.k)b={k,x,z,yaw};}
      if(b){this.home=b;G.makeSleigh(b.x,b.z,b.yaw);let n=0;for(let i=0;i<60&&n<2;i++){const x=b.x+R(-9,9),z=b.z+R(-9,9),d=Math.hypot(x-b.x,z-b.z);if(d<5.5||Math.hypot(x-T.x,z-T.z)<16.5||G.world.surf(x,z)===1||!this.clear(x,z,0,.6,.7))continue;this.deer(x,z,R(0,6.28),{home:[x,z]});n++;}}}
    for(let i=0;i<6;i++){const x=-245.9+R(-9,3),z=17.6+R(1,9);if(G.world.surf(x,z)!==1&&this.clear(x,z,1.2,.6,.6)&&Math.hypot(x-G.pl.x,z-G.pl.z)>3){this.deer(x,z,1.2);break;}}
    for(let i=0;i<14&&this.herd.length<this.max;i++)this.place(true);}
  place(first,v){const G=this.G,F=G.focus;for(let i=0;i<60;i++){const e=G.traffic.net.E[Math.floor(Math.random()*G.traffic.net.E.length)],P=G.traffic.sideline(e,Math.random()<.5?1:-1),q=P.at(Math.random()*P.L,{}),d=Math.hypot(q.x-F.x,q.z-F.z);if(d<(first?14:38)||d>95||G.world.surf(q.x,q.z)===1||(!first&&G.traffic.visible(q.x,q.z,1.5))||!this.clear(q.x,q.z,0,.6,.6))continue;if(!v)return this.deer(q.x,q.z,Math.atan2(q.dx,q.dz));v.x=q.x;v.z=q.z;v.y=G.world.ground(q.x,q.z);return v;}return null;}
  wander(v,dt){const G=this.G,w=v.w_,W=G.world,F=G.focus;const fd=Math.hypot(v.x-F.x,v.z-F.z);if(!v.home&&fd>130&&!G.traffic.visible(v.x,v.z,2)){if((w.c=(w.c||0)-dt)<0){w.c=1.5;this.place(false,v);}}if(fd>220){v.vx=v.vz=0;return;}
    w.t-=dt;if(w.t<0){const r=Math.random();w.s=r<.62?'walk':r<.80?'graze':'idle';w.t=w.s==='walk'?R(5,12):R(2.5,6);w.yaw=v.yaw+R(-1.1,1.1);if(v.home&&Math.hypot(v.x-v.home[0],v.z-v.home[1])>7)w.yaw=Math.atan2(v.home[0]-v.x,v.home[1]-v.z);}
    let sp=w.s==='walk'?1.15:0;const tame=!G.pl.car&&fd<4.6&&G.titleCam===null;if(tame){sp=0;w.look=1;}else w.look=0;
    if(sp){const nx=v.x+Math.sin(w.yaw)*1.8,nz=v.z+Math.cos(w.yaw)*1.8;if(W.surf(nx,nz)===1&&W.surf(v.x,v.z)!==1){w.yaw+=(v.cr.sd<.5?1:-1)*dt*2.6;sp=.3;}}
    w.sp+=(sp-w.sp)*Math.min(1,dt*3);const ox=v.x,oz=v.z;v.yaw+=wrap(w.yaw-v.yaw)*Math.min(1,dt*1.6)*(w.sp>.1?1:0);v.x+=Math.sin(v.yaw)*w.sp*dt;v.z+=Math.cos(v.yaw)*w.sp*dt;const q={x:v.x+Math.sin(v.yaw)*.6,z:v.z+Math.cos(v.yaw)*.6},a={...q};if(G.phys.disc(q,.38,v.y)){v.x+=q.x-a.x;v.z+=q.z-a.z;w.yaw+=(v.cr.sd<.5?1:-1)*dt*4;}
    v.vx=dt?(v.x-ox)/dt:0;v.vz=dt?(v.z-oz)/dt:0;if(Math.hypot(v.vx,v.vz)>3){v.vx=v.vz=0;}v.w=0;v.gp=v.gr=0;v.lean*=1-Math.min(1,dt*5);const g=W.ground(v.x,v.z,v.y+.6);v.y+=(g-v.y)*Math.min(1,dt*10);}
  release(v){v.brain=(q,dt)=>this.wander(q,dt);v.keep=true;v.w_.t=2;v.w_.s='idle';v.w_.sp=0;v.w_.yaw=v.yaw;}
  body(v,dt){const e=v.cr,G=this.G,sp=v.speed;e.x=v.x;e.z=v.z;e.yaw=v.yaw;const run=Math.min(1,Math.max(0,(sp-3.2)/4));e.ph+=(sp>.15?2.2+Math.min(13,sp*1.5):0)*dt;e.am=Math.min(.66,sp*.32);const k=Math.sin(e.ph);v.hop=v.air?0:run*.13*Math.abs(k);e.y=v.y+v.hop;e.pitch=(v.gp||0)+run*.07*Math.cos(e.ph)-(v.nos?.05:0);e.roll=v.lean;const hd=v.w_.look?-.10:v.w_.s==='graze'&&sp<.3&&v.brain?.85+.08*Math.sin(this.t*5):run*.18;e.head+=(hd-e.head)*Math.min(1,dt*4);
    if(v===G.pl.car&&sp>3){this.hf=(this.hf||0)-dt*Math.min(6,1.5+sp*.4);if(this.hf<0){this.hf=1;G.audio.foot(G.world.surf(v.x,v.z),true);if(Math.random()<.5)G.audio.bells();}}}
  // ---------------------------------------------------------------- drivers you can see in open cars
  drivers(dt){const G=this.G;for(const v of G.traffic.cars){if(v.type==='deer'){this.body(v,dt);continue;}if(v.type!=='open')continue;const m=v.mesh,on=!!(v.ai&&v.ai.mode!=='dead')||v.rider;if(on&&!m.drv&&!v.rider){const k=['m_sweat','f_coat','f_casual','m_suit'][Math.floor(Math.random()*4)];m.drv=G.traffic.newActor(k);}const a=m.drv;if(!a)continue;const D=Math.hypot(v.x-G.cam.position.x,v.z-G.cam.position.z);a.g.visible=on&&!v.rider&&m.g.visible&&D<130;if(!a.g.visible)continue;a.setLod(D>G.Q.lodP?1:0);this.sit(a,v);m.dt=(m.dt||0)+dt;if(m.dt>(D<25?0:.12)){a.update(m.dt,0,this.pose(v));m.dt=0;}}
    for(const t in G.traffic.pool)if(t==='open')for(const m of G.traffic.pool[t])if(m.drv)m.drv.g.visible=false;}
  update(dt){this.t+=dt;this.drivers(dt);const G=this.G,v=G.sl,h=this.home;if(v&&h&&G.pl.car!==v&&!v.fly){const d=Math.hypot(v.x-h.x,v.z-h.z),p=Math.hypot(v.x-G.focus.x,v.z-G.focus.z);if(d>30&&p>160&&!G.traffic.visible(v.x,v.z,3)){v.x=h.x;v.z=h.z;v.yaw=h.yaw;v.y=G.world.ground(h.x,h.z);v.vx=v.vz=v.w=0;}}}
}
const G_remove=(G,v)=>{G.scene.remove(v.mesh.g);};
