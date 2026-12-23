// 사람: MakeHuman(CC0) 기반 의상·골격 메시 + 걷기/달리기 클립 + 절차적 자세
import * as THREE from 'three';
import {U,patch,bin} from './core.js';
const Q=THREE.Quaternion,V3=THREE.Vector3;
export class Chars{
  constructor(q){this.q=q;}
  async load(){const j=this.j=await fetch('chars/chars.json').then(r=>r.json());const ab=await bin('chars/anim.bin');this.B=j.bones;this.bi=Object.fromEntries(j.bones.map((b,i)=>[b,i]));this.anim={};const nb=j.bones.length;for(const k in j.anim){const a=j.anim[k];this.anim[k]={T:a.T,n:a.n,q:new Int16Array(ab,a.q,a.n*nb*4),h:new Float32Array(ab,a.h,a.n*3)};}
    this.m={};await Promise.all(Object.keys(j.chars).map(async k=>{const c=j.chars[k];const[b,im,nm]=await Promise.all([bin(`chars/${k}.bin`),fetch(`chars/${k}.webp`).then(r=>r.blob()).then(b=>createImageBitmap(b,{premultiplyAlpha:'none'})),fetch(`chars/${k}_n.webp`).then(r=>r.blob()).then(b=>createImageBitmap(b,{premultiplyAlpha:'none',colorSpaceConversion:'none'}))]);
      const lod=c.lod.map(d=>{let o=d.o;const n=d.n,g=new THREE.BufferGeometry();const p=new Uint16Array(b,o,n*4);o+=n*8;const P=new Float32Array(n*3);for(let i=0;i<n;i++)for(let a=0;a<3;a++)P[i*3+a]=c.lo[a]+(c.hi[a]-c.lo[a])*p[i*4+a]/65535;g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(b,o,n*4),4,true));o+=n*4;g.setAttribute('uv',new THREE.BufferAttribute(new Uint16Array(b,o,n*2),2,true));o+=n*4;g.setAttribute('skinIndex',new THREE.BufferAttribute(new Uint8Array(b,o,n*4),4));o+=n*4;g.setAttribute('skinWeight',new THREE.BufferAttribute(new Uint8Array(b,o,n*4),4,true));o+=n*4;g.setIndex(new THREE.BufferAttribute(new Uint16Array(b,o,d.i),1));g.boundingSphere=new THREE.Sphere(new V3(0,.9,0),1.6);return g;});
      const tx=(i,s)=>{const t=new THREE.Texture(i);t.flipY=false;if(s)t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=4;t.needsUpdate=true;return t;};
      this.m[k]={lod,map:tx(im,true),nm:tx(nm,false),J:c.J};}));}
  material(k,tint,pt){const m=this.m[k];const mat=new THREE.MeshStandardMaterial({map:m.map,normalMap:m.nm,roughness:.85,alphaTest:.45,side:THREE.DoubleSide});mat.normalScale.set(.8,.8);
    return patch(mat,{key:'chr',unif:{uTint:{value:tint||new THREE.Vector4(1,1,1,0)},uPt:{value:pt||new THREE.Vector4(1,1,1,0)},uWr:{value:k==='hero'?0:Math.abs(this.m[k].J[this.bi.LeftHand][0])}},vpars:'varying vec3 vBP;',vert:'vBP=position;',pars:'uniform vec4 uTint,uPt;uniform float uWr;varying vec3 vBP;',
      albedo:`{vec2 a=vMapUv*vec2(3.,2.);vec2 c=floor(a);bool skin=c.x==0.&&c.y==0.;if(skin&&abs(vBP.x)>.165&&vBP.y>.75&&abs(vBP.x)<uWr+.012){float f=vns(vBP.xy*260.);diffuseColor.rgb=mix(vec3(.10,.12,.16),uTint.rgb*.8,step(.5,uTint.a))*(.75+.35*f);sR=.92;}else if(skin&&vBP.y<.98&&abs(vBP.x)<.165){diffuseColor.rgb=vec3(.035,.035,.042);sR=.8;}else if(skin){sR=.52;float sl=dot(diffuseColor.rgb,vec3(.4,.5,.1));diffuseColor.rgb=mix(vec3(sl),diffuseColor.rgb,.80)*vec3(1.02,.95,.90)*min(1.,.42/max(sl,.01));}else if(c.x==1.&&c.y==0.){float g=dot(diffuseColor.rgb,vec3(.33));vec2 lu=a-c;if(uPt.a>0.&&lu.y>.415&&lu.x<.73)diffuseColor.rgb=mix(diffuseColor.rgb,uPt.rgb*(.45+g*1.7),uPt.a);else if(uPt.a>0.)diffuseColor.rgb=mix(diffuseColor.rgb,uTint.rgb*(.80+g*.6),uTint.a);else diffuseColor.rgb=mix(diffuseColor.rgb,uTint.rgb*(.25+g*3.),uTint.a);}else if(c.x>=2.||c.y>=1.)sR=.6;}`});}
  make(k,tint,pt){const m=this.m[k];const bones=this.B.map(n=>{const b=new THREE.Bone();b.name=n;return b;});this.j.par.forEach((p,i)=>{const a=m.J[i],q=p<0?[0,0,0]:m.J[p];bones[i].position.set(a[0]-q[0],a[1]-q[1],a[2]-q[2]);if(p>=0)bones[p].add(bones[i]);});
    const mat=this.material(k,tint,pt);const inv=m.J.map(j=>new THREE.Matrix4().makeTranslation(-j[0],-j[1],-j[2]));const sk=new THREE.Skeleton(bones,inv);const g=new THREE.Group();g.add(bones[0]);const mesh=m.lod.map((geo,i)=>{const s=new THREE.SkinnedMesh(geo,mat);s.bindMode='attached';s.bind(sk,new THREE.Matrix4());s.castShadow=true;s.receiveShadow=true;s.visible=!i;s.frustumCulled=true;g.add(s);return s;});
    return new Actor(this,k,g,bones,mesh,sk);}
}
const Z=new V3(0,0,1);const qa=new Q(),qb=new Q(),eu=new THREE.Euler();
const E=(x,y,z)=>new Q().setFromEuler(new THREE.Euler(x,y,z,'YXZ'));
export class Actor{
  constructor(L,k,g,bones,mesh,sk){this.L=L;this.k=k;this.g=g;this.bones=bones;this.mesh=mesh;this.sk=sk;this.hip0=bones[0].position.clone();this.t=Math.random()*2;this.w={idle:1,walk:0,run:0};this.ph=Math.random();this.pose=null;this.pw=0;this.off={};this.lod=0;this.acc=0;this.hy=0;}
  setLod(i){if(i!==this.lod){this.mesh[this.lod].visible=false;this.mesh[i].visible=true;this.lod=i;}}
  // speed m/s drives the blend; stride-locked phase stops foot sliding
  update(dt,speed,o={}){const A=this.L.anim,nb=this.bones.length;const s=Math.abs(speed);let wi=1,wa=0,ru=0;if(s>.05){wi=Math.max(0,1-s/.7);const r=THREE.MathUtils.smoothstep(s,2.0,3.9);wa=(1-wi)*(1-r);ru=(1-wi)*r;}
    const k=Math.min(1,dt*9);this.w.idle+=(wi-this.w.idle)*k;this.w.walk+=(wa-this.w.walk)*k;this.w.run+=(ru-this.w.run)*k;this.t+=dt;
    const f=ru>wa?Math.min(2.15,s/3.3):s/1.42;const cyc=(wa*A.walk.T+ru*A.run.T)/Math.max(wa+ru,.01)||1;this.ph=(this.ph+dt*(s>.05?f/cyc:0)*(speed<0?-1:1)+1)%1;
    const S=[[A.idle,this.t/A.idle.T%1,this.w.idle],[A.walk,this.ph,this.w.walk],[A.run,this.ph,this.w.run]];let hx=0,hy=0,hz=0;
    for(let b=0;b<nb;b++){let first=true,tw=0;for(const[a,p,w]of S){if(w<.01)continue;const x=p*a.n,i=Math.floor(x)%a.n,j=(i+1)%a.n,u=x-Math.floor(x),q=a.q;const o1=(i*nb+b)*4,o2=(j*nb+b)*4;qa.set(q[o1]/32767,q[o1+1]/32767,q[o1+2]/32767,q[o1+3]/32767);qb.set(q[o2]/32767,q[o2+1]/32767,q[o2+2]/32767,q[o2+3]/32767);qa.slerp(qb,u);if(first){this.bones[b].quaternion.copy(qa);tw=w;first=false;}else{tw+=w;this.bones[b].quaternion.slerp(qa,w/tw);}if(!b){hx+=(a.h[i*3]*(1-u)+a.h[j*3]*u)*w;hy+=(a.h[i*3+1]*(1-u)+a.h[j*3+1]*u)*w;}}}
    const B=this.L.bi;const hip=this.bones[0];hip.position.set(this.hip0.x+hx,this.hip0.y+hy,this.hip0.z);
    {const w=this.w.idle,u=this.w.walk;for(const[s,n]of[[1,'Left'],[-1,'Right']]){qa.setFromAxisAngle(Z,-s*(.10*w+.05*u));this.bones[B[n+'UpLeg']].quaternion.premultiply(qa);qa.setFromAxisAngle(Z,s*.07*w);this.bones[B[n+'Foot']].quaternion.premultiply(qa);qa.setFromAxisAngle(Z,-s*(.16*w+.14*u));this.bones[B[n+'Arm']].quaternion.premultiply(qa);}}
    // procedural poses, blended on top (bones are world-aligned at rest, so angles read naturally)
    const T=o.pose?1:0;this.pw+=(T-this.pw)*Math.min(1,dt*(o.fast?16:8));if(o.pose)this.pose=o.pose;if(this.pw>.01&&this.pose){const P=this.pose(this,o);for(const n in P){if(n==='hip'){hip.position.lerp(new V3(this.hip0.x+P.hip[0],this.hip0.y+P.hip[1],this.hip0.z+P.hip[2]),this.pw);continue;}this.bones[B[n]].quaternion.slerp(P[n],this.pw);}}
    if(o.lean){qa.setFromAxisAngle(new V3(0,0,1),o.lean);hip.quaternion.premultiply(qa);}
    if(o.look){const c=Math.max(-1,Math.min(1,o.look));qa.setFromAxisAngle(new V3(0,1,0),c*.5);this.bones[B.Head].quaternion.premultiply(qa);qa.setFromAxisAngle(new V3(0,1,0),c*.3);this.bones[B.Neck].quaternion.premultiply(qa);}
  }
}
// ---- pose library.  arms rest in a T/A mix, legs straight down (-Y)
const R=Math.PI/180;const e=(x,y=0,z=0)=>E(x*R,y*R,z*R);
const uv=(a,b)=>new Q().setFromUnitVectors(new V3(...a).normalize(),new V3(...b).normalize());const DU=uv([-.167,-.191,-.003],[-.80,.02,-.42]),DRAW={RightArm:DU,RightForeArm:DU.clone().invert().multiply(uv([-.133,-.126,.188],[.62,.20,.62]))};
export const POSE={
  sit:(a,o)=>{const s=(o.steer||0)*22;return{hip:[0,-.42,-.05],Hips:e(-8),Spine:e(-4),Spine1:e(2),Spine2:e(4),LeftUpLeg:e(-78,6),RightUpLeg:e(-78,-6),LeftLeg:e(62),RightLeg:e(62),LeftFoot:e(8),RightFoot:e(8),LeftArm:e(-56,0,-40),RightArm:e(-56,0,40),LeftForeArm:e(-34+s*.4,14,0),RightForeArm:e(-34-s*.4,-14,0)};},
  ride:(a,o)=>{const s=(o.steer||0)*14;return{hip:[0,-.30,-.12],Hips:e(10),Spine:e(6),Spine1:e(4),Spine2:e(2),Neck:e(-8),Head:e(-10),LeftUpLeg:e(-74,14),RightUpLeg:e(-74,-14),LeftLeg:e(84),RightLeg:e(84),LeftFoot:e(-14),RightFoot:e(-14),LeftArm:e(-54,s,-38),RightArm:e(-54,s,38),LeftForeArm:e(-18,4),RightForeArm:e(-18,-4)};},
  mount:(a,o)=>{const s=(o.steer||0)*12,h=(o.hop||0)*60;return{hip:[0,-.32,-.10],Hips:e(4+h),Spine:e(4),Spine1:e(3),Spine2:e(2),Neck:e(-4),Head:e(-6-h),LeftUpLeg:e(-46,8,30),RightUpLeg:e(-46,-8,-30),LeftLeg:e(58,0,-14),RightLeg:e(58,0,14),LeftFoot:e(-8),RightFoot:e(-8),LeftArm:e(-40,s,-42),RightArm:e(-40,s,42),LeftForeArm:e(-46,16),RightForeArm:e(-46,-16)};},
  jump:()=>({LeftUpLeg:e(-38),RightUpLeg:e(8),LeftLeg:e(52),RightLeg:e(38),LeftFoot:e(20),RightFoot:e(24),LeftArm:e(-20,0,-24),RightArm:e(20,0,24),LeftForeArm:e(-40),RightForeArm:e(-40)}),
  swing:(a,o)=>{const t=o.t||0;const w=t<.35?-t/.35:t<.55?-1+(t-.35)/.2*2:1-(t-.55)/.45;return{Spine:e(0,-w*22),Spine1:e(4+w*8,-w*18),Spine2:e(4,-w*12),RightArm:e(-70+w*66,-w*20,32),RightForeArm:e(-38+w*26),RightHand:e(-10+w*25),LeftArm:e(-26,0,-36),LeftForeArm:e(-58)};},
  hands:(a)=>{const t=a.t*9;return{LeftArm:e(-158,0,-34+Math.sin(t)*6),RightArm:e(-158,0,34-Math.sin(t*1.1)*6),LeftForeArm:e(-16),RightForeArm:e(-16),Head:e(6)};},
  phone:()=>({RightArm:e(-24,0,40),RightForeArm:e(-98,-6),Head:e(20),Neck:e(10),LeftArm:e(2,0,-42),LeftForeArm:e(-12)}),
  talk:(a)=>{const t=a.t;return{RightArm:e(-14+Math.sin(t*2.1)*7,0,38),RightForeArm:e(-50+Math.sin(t*2.9)*20,-4),LeftArm:e(-6+Math.sin(t*1.7+2)*6,0,-40),LeftForeArm:e(-30+Math.sin(t*2.3+1)*14,4),Head:e(Math.sin(t*1.9)*5,Math.sin(t*.8)*8)};},
  bench:(a)=>({hip:[0,-.45,-.1],Hips:e(-10),Spine:e(-2),LeftUpLeg:e(-80,5),RightUpLeg:e(-80,-5),LeftLeg:e(86),RightLeg:e(82),LeftArm:e(-26,0,-40),RightArm:e(-26,0,40),LeftForeArm:e(-46,8),RightForeArm:e(-46,-8),Head:e(8+Math.sin(a.t*.4)*6,Math.sin(a.t*.23)*20)}),
  dance:(a)=>{const t=a.t*6.2,s=Math.sin(t),c=Math.cos(t);return{hip:[s*.05,-.05-Math.abs(c)*.04,0],Hips:e(0,s*12,s*4),Spine1:e(0,-s*10,-s*5),LeftArm:e(-60+s*30,0,-26),RightArm:e(-60-s*30,0,26),LeftForeArm:e(-70),RightForeArm:e(-70),LeftUpLeg:e(-12+s*10,4),RightUpLeg:e(-12-s*10,-4),LeftLeg:e(22-s*10),RightLeg:e(22+s*10)};},
  stagger:(a)=>{const t=a.t*11;return{hip:[0,-.05,0],Hips:e(-7),Spine:e(-6),Spine1:e(-5),LeftArm:e(-62+Math.sin(t)*22,0,-8),RightArm:e(-62-Math.sin(t)*22,0,8),LeftForeArm:e(-28),RightForeArm:e(-28),LeftUpLeg:e(-24+Math.sin(t)*14,6),RightUpLeg:e(6-Math.sin(t)*14,-6),LeftLeg:e(24),RightLeg:e(18),Head:e(8)};},
  aim:()=>({...DRAW,LeftArm:e(-88,0,-6),LeftForeArm:e(-4),Spine1:e(0,14),Head:e(0,-10),LeftUpLeg:e(-10,6),RightUpLeg:e(8,-6)}),
  down:()=>({hip:[0,-.80,0],Hips:e(-88,0,6),Spine:e(-4),Spine2:e(6),LeftArm:e(-10,0,-18),RightArm:e(-30,0,28),LeftForeArm:e(-24),RightForeArm:e(-50),LeftUpLeg:e(-14,8),RightUpLeg:e(6,-6),LeftLeg:e(32),RightLeg:e(14),Head:e(0,24)})
};

// ---- 5-second party: everything is locked to the beat (o.bt counts quarter notes)
const P2=Math.PI,Sn=Math.sin,Cs=Math.cos,Ab=Math.abs;
export const DANCES=[
  (a,o)=>{const b=o.bt||0,s=Sn(b*P2),h=Ab(Cs(b*P2));return{hip:[s*.09,-.10+h*.08,0],Hips:e(0,s*16,s*7),Spine:e(4,-s*8),Spine1:e(2,-s*12,-s*6),Head:e(6-h*10,s*10),LeftArm:e(-150+s*26,0,-30),RightArm:e(-150-s*26,0,30),LeftForeArm:e(-34-s*22),RightForeArm:e(-34+s*22),LeftUpLeg:e(-22+s*16,6),RightUpLeg:e(-22-s*16,-6),LeftLeg:e(36-s*20),RightLeg:e(36+s*20)};},
  (a,o)=>{const b=o.bt||0,s=Sn(b*P2),h=Ab(Sn(b*P2)),k=Math.floor(b)%2?1:-1;return{hip:[0,h*.13,0],Hips:e(0,k*14*h),LeftArm:e(-20-h*70,0,-20),RightArm:e(-20-h*70,0,20),LeftForeArm:e(-96+s*30),RightForeArm:e(-96-s*30),LeftUpLeg:e(k>0?-58*h:-4,4),RightUpLeg:e(k<0?-58*h:-4,-4),LeftLeg:e(k>0?72*h:6),RightLeg:e(k<0?72*h:6),Head:e(-6*h,k*12)};},
  (a,o)=>{const b=o.bt||0,s=Sn(b*P2),c=Cs(b*P2*.5);return{hip:[c*.07,-.13+.05*s,0],Hips:e(6,c*26,0),Spine1:e(0,-c*22),LeftArm:e(-62,0,-24+c*24),RightArm:e(-62,0,24+c*24),LeftForeArm:e(-70+s*24,20),RightForeArm:e(-70-s*24,-20),LeftUpLeg:e(-26,12),RightUpLeg:e(-26,-12),LeftLeg:e(48),RightLeg:e(48),Head:e(4+s*8,-c*14)};},
  (a,o)=>{const b=o.bt||0,k=Math.floor(b/2)%2?1:-1,h=Ab(Sn(b*P2));return{hip:[k*.05,-.05-h*.05,0],Hips:e(0,k*10,k*8),Spine1:e(0,0,-k*10),LeftArm:k>0?e(-168,0,-14):e(-10,0,-54),RightArm:k<0?e(-168,0,14):e(-10,0,54),LeftForeArm:e(k>0?-8:-92),RightForeArm:e(k<0?-8:-92),LeftUpLeg:e(-10,8+k*4),RightUpLeg:e(-10,-8+k*4),LeftLeg:e(18+h*18),RightLeg:e(18+h*18),Head:e(-8,k*18)};}
];
