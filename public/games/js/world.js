// 동편마을 월드: 실제 지도에서 추출한 도로·필지·건물 윤곽으로 거리와 건물을 세운다
import * as THREE from 'three';
import {U,patch,RNG} from './core.js';
import {L,TILE} from './tex.js';
import {atlas,cell,SHOPS,EX,NREAL,NNAME,POS} from './signs.js';
const L_=L;const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const TILEG=`const float TL[17]=float[17](${TILE.map(t=>t.toFixed(2)).join(',')});`;
export async function loadImg(u){const r=await fetch(u);const b=await createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});return b;}
function pix(b){const c=document.createElement('canvas');c.width=b.width;c.height=b.height;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(b,0,0);return g.getImageData(0,0,b.width,b.height).data;}
// ---------- geometry buffer
export class GB{constructor(){this.p=[];this.n=[];this.u=[];this.a=[];this.c=[];this.i=[];this.k=0;}
  v(x,y,z,nx,ny,nz,u,w,a,c){this.p.push(x,y,z);this.n.push(nx,ny,nz);this.u.push(u,w);this.a.push(a[0],a[1],a[2],a[3]);this.c.push(Math.min(255,c[0]*85),Math.min(255,c[1]*85),Math.min(255,c[2]*85),(c[3]??1)*255);return this.k++;}
  q(a,b,c,d){this.i.push(a,b,c,a,c,d);}
  geo(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Int8BufferAttribute(new Int8Array(this.n.map(v=>v*127)),3,true));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setAttribute('aA',new THREE.Float32BufferAttribute(this.a,4));g.setAttribute('aC',new THREE.Uint8BufferAttribute(new Uint8Array(this.c),4,true));g.setIndex(this.k>65535?new THREE.Uint32BufferAttribute(this.i,1):new THREE.Uint16BufferAttribute(this.i,1));g.computeBoundingSphere();return g;}}
// face on a wall: o=left-bottom point, T=right, N=out
class Face{constructor(g,ox,oy,oz,tx,tz,w){this.g=g;this.o=[ox,oy,oz];this.tx=tx;this.tz=tz;this.nx=-tz;this.nz=tx;this.w=w;}
  P(u,v,d){return[this.o[0]+this.tx*u+this.nx*d,this.o[1]+v,this.o[2]+this.tz*u+this.nz*d];}
  rect(u0,v0,u1,v1,d,ly,c,ty=0,sx=1,sy=1,uv){if(u1-u0<1e-3||v1-v0<1e-3)return;const g=this.g,a=[ly,ty,sx,sy],t=uv||[u0+this.o[0]*.37+this.o[2]*.61,v0+this.o[1],u1+this.o[0]*.37+this.o[2]*.61,v1+this.o[1]];const f=(u,v,p,q)=>{const P=this.P(u,v,d);return g.v(P[0],P[1],P[2],this.nx,0,this.nz,p,q,a,c);};g.q(f(u0,v0,t[0],t[1]),f(u1,v0,t[2],t[1]),f(u1,v1,t[2],t[3]),f(u0,v1,t[0],t[3]));}
  side(u,v0,v1,d0,d1,right,ly,c){const g=this.g,s=right?1:-1,a=[ly,0,1,1];const f=(d,v)=>{const P=this.P(u,v,d);return g.v(P[0],P[1],P[2],this.tx*s,0,this.tz*s,d,v+this.o[1],a,c);};if(right)g.q(f(d1,v0),f(d0,v0),f(d0,v1),f(d1,v1));else g.q(f(d0,v0),f(d1,v0),f(d1,v1),f(d0,v1));}
  cap(v,u0,u1,d0,d1,up,ly,c){const g=this.g,a=[ly,0,1,1];const f=(u,d)=>{const P=this.P(u,v,d);return g.v(P[0],P[1],P[2],0,up?1:-1,0,u,d,a,c);};if(up)g.q(f(u0,d1),f(u1,d1),f(u1,d0),f(u0,d0));else g.q(f(u0,d0),f(u1,d0),f(u1,d1),f(u0,d1));}
  box(u0,v0,u1,v1,d0,d1,ly,c,ty=0){this.rect(u0,v0,u1,v1,d1,ly,c,ty);this.side(u0,v0,v1,d0,d1,false,ly,c);this.side(u1,v0,v1,d0,d1,true,ly,c);this.cap(v1,u0,u1,d0,d1,true,ly,c);this.cap(v0,u0,u1,d0,d1,false,ly,c);}
  // wall band with rectangular openings (sorted by u). returns nothing; openings get recessed panes
  wall(v0,v1,wins,ly,c,rev=.13,uB){let u=0;const w=this.w;wins=wins.filter(q=>q.u>.02&&q.u+q.w<w-.02).sort((a,b)=>a.u-b.u);if(!wins.length){this.rect(0,v0,w,v1,0,ly,c);return;}
    const lo=Math.min(...wins.map(q=>q.v)),hi=Math.max(...wins.map(q=>q.v+q.h));this.rect(0,v0,w,lo,0,ly,c);this.rect(0,hi,w,v1,0,ly,c);
    for(const q of wins){this.rect(u,lo,q.u,hi,0,ly,c);if(q.v>lo+.01)this.rect(q.u,lo,q.u+q.w,q.v,0,ly,c);if(q.v+q.h<hi-.01)this.rect(q.u,q.v+q.h,q.u+q.w,hi,0,ly,c);u=q.u+q.w;
      this.rect(q.u,q.v,q.u+q.w,q.v+q.h,-rev,q.k??0,[q.c?.[0]??.3,q.c?.[1]??.3,q.c?.[2]??.3,q.s],q.t||1,q.w,q.h,[0,0,1,1]);
      if(rev>.05){const r=[c[0]*.8,c[1]*.8,c[2]*.8];this.side(q.u,q.v,q.v+q.h,-rev,0,true,ly,r);this.side(q.u+q.w,q.v,q.v+q.h,-rev,0,false,ly,r);this.cap(q.v,q.u,q.u+q.w,-rev,0,true,ly,r);this.cap(q.v+q.h,q.u,q.u+q.w,-rev,0,false,ly,r);}}
    this.rect(u,lo,w,hi,0,ly,c);}
}
function hbox(g,x,y,z,w,h,d,rot,ly,c,ty=0){const co=Math.cos(rot),s=Math.sin(rot);for(let k=0;k<4;k++){const a=rot+k*Math.PI/2,W=k%2?d:w,D=k%2?w:d;const tx=Math.cos(a),tz=Math.sin(a);const f=new Face(g,x-tx*W/2-tz*D/2,y,z-tz*W/2+tx*D/2,tx,tz,W);f.rect(0,0,W,h,0,ly,c,ty);if(!k){f.cap(h,0,W,-D,0,true,ly,c);}}}
export class World{
  constructor(q){this.q=q;this.group=new THREE.Group();this.mats={};this.chunks=[];}
  async load(){
    const [w,hi,sp,sf,ao]=await Promise.all([fetch('world.json').then(r=>r.json()),loadImg('height.png'),loadImg('splat.png'),loadImg('surf.png'),loadImg('ao.png')]);this.d=w;
    const [gx,gz,R,gw,gh]=w.grid;this.g={gx,gz,R,gw,gh};const h=pix(hi);this.h=new Float32Array(gw*gh);for(let i=0;i<gw*gh;i++)this.h[i]=(h[i*4]*256+h[i*4+1])/65535*200-6;
    const s=pix(sf);this.sw=sf.width;this.sh=sf.height;this.s=new Uint8Array(this.sw*this.sh);for(let i=0;i<this.s.length;i++)this.s[i]=Math.round(s[i*4]/80);
    const tx=(b,o={})=>{const t=new THREE.Texture(b);t.flipY=false;t.generateMipmaps=!!o.m;t.minFilter=o.m?THREE.LinearMipmapLinearFilter:THREE.LinearFilter;t.needsUpdate=true;return t;};
    this.splat=tx(sp);U.uAO.value=tx(ao);const W=ao.width,H=ao.height;U.uGrid.value.set(gx-.5,gz-.5,1/W,1/H);this.mapW=W;this.mapH=H;
    this.makeLamps();
  }
  hAt(x,z){const g=this.g;let i=Math.min(Math.max((x-g.gx)/g.R,0),g.gw-1.001),j=Math.min(Math.max((z-g.gz)/g.R,0),g.gh-1.001);const a=i|0,b=j|0;i-=a;j-=b;const h=this.h,k=b*g.gw+a;return(h[k]*(1-i)+h[k+1]*i)*(1-j)+(h[k+g.gw]*(1-i)+h[k+g.gw+1]*i)*j;}
  surf(x,z){const s=this.d.surf;const i=Math.round((x-s[0])/s[2]),j=Math.round((z-s[1])/s[2]);return i<0||j<0||i>=this.sw||j>=this.sh?0:this.s[j*this.sw+i];}
  // y : current height, lets things pass under the bridges
  ground(x,z,y=99){const k=this.surf(x,z);if(k){const top=k===1?0:.13;const h=this.hAt(x,z);if(h<-1.5&&y<-1.2)return h;return top;}const h=this.hAt(x,z),n=this.nog&&this.nog.get(Math.round(x*2)*8192+Math.round(z*2));return n===undefined?h:Math.max(h,n);}
  makeLamps(){ // top-down light map : R street lamps, G shop glow
    const s=.5,c=document.createElement('canvas');c.width=Math.round(this.mapW*s);c.height=Math.round(this.mapH*s);const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);g.globalCompositeOperation='lighter';this.lampC=c;this.lampG=g;this.lampS=s;
    for(const l of this.d.lamps){const r=l[3]?16:26;const x=(l[0]+Math.cos(l[2])*(l[3]?.9:2.2)-this.g.gx)*s,y=(l[1]+Math.sin(l[2])*(l[3]?.9:2.2)-this.g.gz)*s;const gr=g.createRadialGradient(x,y,0,x,y,r*s);gr.addColorStop(0,`rgba(235,0,0,${l[3]?.72:.92})`);gr.addColorStop(.35,`rgba(235,0,0,${l[3]?.42:.56})`);gr.addColorStop(1,'rgba(225,0,0,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,2*r,2*r);}
  }
  glow(x,z,r,a){const s=this.lampS,g=this.lampG,X=(x-this.g.gx)*s,Y=(z-this.g.gz)*s;const gr=g.createRadialGradient(X,Y,0,X,Y,r*s);gr.addColorStop(0,`rgba(0,235,0,${a})`);gr.addColorStop(1,'rgba(0,235,0,0)');g.fillStyle=gr;g.fillRect(X-r,Y-r,2*r,2*r);}
  // ------------------------------------------------------------ materials
  materials(){
    const self=this;
    const dirc=`vec4 aoT=texelFetch(uAO,ivec2((vW.xz-uGrid.xy)*vec2(1./(uGrid.z*float(textureSize(uAO,0).x)),1./(uGrid.w*float(textureSize(uAO,0).y)))),0);`;
    const wet=`float pud=smoothstep(.52,.66,vns(vW.xz*.23)*.7+vns(vW.xz*1.1)*.3)*uWet;diffuseColor.rgb*=mix(1.,.55,uWet);sR=mix(sR,.22,uWet*.8);sR=mix(sR,.035,pud);`;
    // --- hard ground (roads, pavements, markings)
    this.mats.hard=patch(new THREE.MeshStandardMaterial({roughness:1,metalness:0}),{key:'hard',vpars:'attribute vec4 aA;attribute vec4 aC;varying vec4 vA;varying vec4 vC;varying vec2 vU2;',vert:'vA=aA;vC=vec4(aC.rgb*3.,aC.a);vU2=uv;',
      pars:`varying vec4 vA;varying vec4 vC;varying vec2 vU2;vec2 sNt=vec2(0.);float sNz=1.;${TILEG}`,
      albedo:`${dirc}vec4 aoS=texture2D(uAO,(vW.xz-uGrid.xy)*uGrid.zw);float ly=vA.x;vec2 q=vW.xz;float an=aoT.g*3.14159;float ca=cos(an),sa=sin(an);vec2 q2=vec2(q.x*ca+q.y*sa,-q.x*sa+q.y*ca);
       float dr=(aoS.r*255.-128.)/8.;float isUp=step(.5,vNW.y);
       if(isUp<.5)q2=vec2(vU2.x,vW.y);
       if(ly<.5)q2=q;
       vec2 u=q2/TL[int(ly+.5)];vec4 a=tA(ly,u),b=tN(ly,u);
       if(ly<.5){vec2 u2=(q+vec2(3.7,9.1))*mat2(.8,.6,-.6,.8)/5.3;a.rgb=mix(a.rgb,tA(0.,u2).rgb,.5);b=mix(b,tN(0.,u2),.4);float big=vns(q*.045)*.6+vns(q*.21)*.4;a.rgb*=.80+.42*big;
         // repair patches, tyre-polished lanes and dirty gutters
         vec2 pc=floor(q2/vec2(7.3,3.1));float pr=hh1(pc);vec2 pf=fract(q2/vec2(7.3,3.1));if(pr>.93&&pf.x>.15&&pf.x<.15+.7*hh1(pc+3.)&&pf.y>.2&&pf.y<.85){a.rgb*=.72;b.z*=.95;}
         a.rgb*=1.-.22*smoothstep(-1.1,-.1,dr)*(.6+.4*vns(q*1.3));a.rgb=mix(a.rgb,vec3(.20,.165,.12),smoothstep(-.7,-.1,dr)*.28*vns(q*3.1));}
       else{float big=vns(q*.12)*.6+vns(q*.6)*.4;a.rgb*=.80+.38*big;}
       a.rgb*=vC.rgb;
       if(vA.y>.5){float w=vns(q*2.3)*.5+vns(q*9.)*.3+vns(q*31.)*.2;float k=smoothstep(.20,.46,w+.10+a.a*.2)*.90;vec3 pc=vA.y<1.5?vec3(.74,.74,.71):vA.y<2.5?vec3(.80,.52,.09):vA.y<3.5?vec3(.10,.30,.62):vA.y<4.5?vec3(.42,.12,.09):vec3(.12,.34,.22);a.rgb=mix(a.rgb,pc*(.72+.42*w),k);b.z=mix(b.z,.6,k);}
       diffuseColor.rgb=a.rgb;sR=b.z;sAO=mix(1.,aoS.b,.9)*mix(1.,.55+.45*b.w,.6);sNt=(b.xy*2.-1.)*(ly<.5?.75:1.);if(isUp>.5&&ly>.5)sNt=vec2(sNt.x*ca-sNt.y*sa,sNt.x*sa+sNt.y*ca);
       diffuseColor.rgb*=mix(1.,.72+.28*aoS.b,.8);${wet}sNt*=1.-pud;
       if(uRain>.05&&pud>.1){vec2 rp=q*3.;vec2 ri=floor(rp);float rt=fract(uTime*1.3+hh1(ri));vec2 rf=fract(rp)-.5-(vec2(hh1(ri+1.),hh1(ri+2.))-.5)*.5;float rl=length(rf);sNt+=normalize(rf+1e-4)*sin((rl-rt*.4)*70.)*smoothstep(.06,.0,abs(rl-rt*.4))*(1.-rt)*.35*uRain;}
       if(uWet*uNight>.02&&isUp>.5){vec3 vv=normalize(vW-uCam);float ty=max(-vv.y,.015);vec2 hd=normalize(vv.xz);float hz=length(vv.xz)/ty;float F=.035+.9*pow(1.-ty,5.);vec2 j=(vec2(vns(q*7.),vns(q*7.+9.))-.5)*(1.1-.8*pud)+sNt*1.6;
         vec4 L1=texture2D(uLamp,(q+hd*min(7.*hz,70.)+j*1.4-uGrid.xy)*uGrid.zw),L2=texture2D(uLamp,(q+hd*min(1.7*hz,40.)+j-uGrid.xy)*uGrid.zw);
         sE+=uWet*uNight*F*(vec3(1.,.76,.48)*pow(L1.r,6.)*38.*(ly<.5?1.:.30)+vec3(1.,.78,.54)*L2.g*L2.g*6.*(ly<.5?1.:.35)*smoothstep(45.,8.,1.7*hz))*(.45+.55*pud)*aoS.b;}
       if(isUp<.5){float s0=.86*step(-.06,vW.y)*step(vW.y,.165)*smoothstep(.25,.45,vns(vec2(dot(q,vec2(.7,.71))*1.7,vW.y*3.))*.6+vns(q*7.)*.4);diffuseColor.rgb=mix(diffuseColor.rgb,snowC(q),s0);sR=mix(sR,.8,s0);sE*=1.-s0;}
       else{float n1=vns(q*.9)*.5+vns(q*3.7)*.3+vns(q*12.)*.2,sn;vec3 sc=snowC(q);
         if(vA.y>8.5){sn=1.;if(vW.y-(dr>.0?.13:.0)+(n1-.5)*.07<.014)discard;}
         else if((ly<.5||vW.y<.06)&&dr<.03){float e=-dr,tw=abs(fract((e-1.15)/1.65+.5)-.5)*1.65;float bank=smoothstep(.95,.25,e+(n1-.5)*1.2),mid=smoothstep(.26,.62,tw+(n1-.5)*.9)*(.22+.62*smoothstep(.3,.7,vns(q*.06+3.)));sn=max(bank*.94,mid*.72);sc*=mix(.66,.92,bank);}
         else{float w=smoothstep(.55,.95,dr+(n1-.5)*.6)*smoothstep(3.1,2.2,dr+(n1-.5)*1.1);sn=1.-w*(.42+.46*smoothstep(.36,.60,n1));if(ly>.5&&dr>3.1)sn*=.80+.20*smoothstep(.30,.42,vns(q*.35)*.6+vns(q*1.9)*.4);sc*=mix(.80,1.,smoothstep(.5,.9,sn));}
         diffuseColor.rgb=mix(diffuseColor.rgb,sc,sn);sR=mix(sR,.78,sn);sNt=mix(sNt,snowN(q)*smoothstep(26.,4.,length(vW-uCam)),sn);sE*=1.-sn;sAO=mix(sAO,aoS.b*1.22,sn);}`,
      normal:`if(vNW.y>.5){float fd=1./(1.+.0009*dot(vViewPosition,vViewPosition));vec3 Nn=normalize(vec3(sNt.x*fd,1.,sNt.y*fd));normal=normalize(mat3(viewMatrix)*Nn);}`});
    // --- terrain
    this.mats.terr=patch(new THREE.MeshStandardMaterial({roughness:1,metalness:0}),{key:'terr',matte:'true',unif:{uSplat:{value:this.splat}},pars:`uniform sampler2D uSplat;vec2 sNt=vec2(0.);${TILEG}`,
      albedo:`vec2 q=vW.xz;vec2 gu=(q-uGrid.xy)*uGrid.zw;vec2 jit=(vec2(vns(q*.8),vns(q*.8+7.))-.5)*2.4;vec3 sp=texture2D(uSplat,(q+jit-uGrid.xy)*uGrid.zw).rgb;vec4 aoS=texture2D(uAO,gu);
       vec2 ug=q/TL[11],ul=q/TL[12],ud=q/TL[13];vec2 r1=q*mat2(.8,.6,-.6,.8);
       vec4 g=tA(11.,ug),l=tA(12.,ul),d=tA(13.,ud);vec4 gn=tN(11.,ug),ln=tN(12.,ul),dn=tN(13.,ud);
       g.rgb=mix(g.rgb,tA(11.,r1/6.7).rgb,.5);l.rgb=mix(l.rgb,tA(12.,r1/5.1).rgb,.4);d.rgb=mix(d.rgb,tA(13.,r1/7.9).rgb,.4);
       float big=vns(q*.035)*.55+vns(q*.17)*.45;float slope=1.-vNW.y;
       float wg=sp.r*(.6+g.a),wl=sp.g*(.6+l.a)*1.1,wd=sp.b*(.6+d.a)+slope*1.4;float lf=smoothstep(.52,.75,vns(q*.31)*.6+vns(q*1.7)*.4)*.75;wl+=sp.r*lf*(.35+l.a);
       float bk=smoothstep(-.35,-1.1,vW.y)*smoothstep(-3.6,-2.6,vW.y);wg=mix(wg,1.25*(.5+g.a),bk);float bed=smoothstep(-2.75,-3.25,vW.y);wd+=bed*4.;
       float mx=max(wg,max(wl,wd))-.28;wg=max(wg-mx,0.);wl=max(wl-mx,0.);wd=max(wd-mx,0.);float s=wg+wl+wd+1e-4;
       vec3 c=(g.rgb*wg+l.rgb*wl+d.rgb*wd)/s;vec4 nn=(gn*wg+ln*wl+dn*wd)/s;c*=.72+.55*big;c=mix(c,c*vec3(1.05,.93,.72),smoothstep(.45,.8,vns(q*.09+4.))*.5);
       c=mix(c,c*vec3(.55,.55,.5),bed);
       diffuseColor.rgb=c*mix(1.,.6+.4*aoS.b,.9);sAO=aoS.b*(.55+.45*nn.w);sR=mix(nn.z,.6,uWet*.6);diffuseColor.rgb*=mix(1.,.62,uWet);sNt=(nn.xy*2.-1.);
       {float n1=vns(q*.9)*.5+vns(q*3.7)*.3+vns(q*12.)*.2;float sn=smoothstep(.60,.84,vNW.y+(n1-.5)*.22)*(1.-smoothstep(-3.0,-3.35,vW.y+(n1-.5)*.4));sn*=1.-.60*smoothstep(.35,.7,sp.g)*smoothstep(.50,.66,vns(q*.45)*.6+vns(q*2.1)*.4);sn*=1.-.5*smoothstep(.66,.78,vns(q*.8+9.)*.5+vns(q*6.)*.5);diffuseColor.rgb=mix(diffuseColor.rgb,snowC(q)*mix(.8,1.,aoS.b),sn);sR=mix(sR,.8,sn);sNt=mix(sNt,snowN(q)*smoothstep(40.,4.,length(vW-uCam)),sn);sAO=mix(sAO,aoS.b*1.22,sn);}`,
      normal:`{float fd=1./(1.+.0007*dot(vViewPosition,vViewPosition));vec3 Nn=normalize(vNW+vec3(sNt.x,0.,sNt.y)*fd);normal=normalize(mat3(viewMatrix)*Nn);}`});
    // --- buildings
    this.sign=atlas(this.q.sign);
    this.mats.bld=patch(new THREE.MeshStandardMaterial({roughness:1,metalness:0,shadowSide:THREE.DoubleSide}),{key:'bld',gloss:'sGl',unif:{uSign:{value:this.sign}},vpars:'attribute vec4 aA;attribute vec4 aC;varying vec4 vA;varying vec4 vC;varying vec2 vU2;',vert:'vA=aA;vC=vec4(aC.rgb*3.,aC.a);vU2=uv;',
      pars:`varying vec4 vA;varying vec4 vC;varying vec2 vU2;uniform sampler2D uSign;vec3 sN3=vec3(0.,0.,1.);float sGl=0.;${TILEG}
      vec3 room(vec2 p,vec2 sz,vec3 rd,float dep,float sd,float shop,out float lit){ // interior box behind the pane
        vec3 ro=vec3(p,0.);vec3 bx=vec3(sz,dep);vec3 t1=(step(0.,rd)*bx-ro)/rd;float t=min(t1.x,min(t1.y,t1.z));vec3 h=ro+rd*t;vec3 c;float hh=fract(sd*7.31);
        vec3 wallc=mix(vec3(.62,.56,.48),vec3(.46,.44,.42),hh);if(shop>.5)wallc=hh<.3?vec3(.42,.24,.14):hh<.55?vec3(.55,.50,.43):hh<.8?vec3(.20,.22,.22):vec3(.50,.32,.22);
        bool bz=t1.z<=t1.x&&t1.z<=t1.y,by=!bz&&t1.y<=t1.x;if(bz){c=wallc;vec2 w=h.xy/sz;
          if(shop>.5){ if(hh<.5){ // counter bar : menu board, shelves of cups and bottles
              float sh=step(.50,w.y)*step(w.y,.80)*step(.05,w.x)*step(w.x,.52);vec2 cl=vec2(h.x*9.,(h.y-sz.y*.5)*3.4);float it=hh1(floor(cl)+sd*91.);vec3 pc=mix(vec3(.50,.46,.40),vec3(.24,.17,.12),it);pc=mix(pc,vec3(.20,.26,.22),step(.86,it));float bt=step(abs(fract(cl.x)-.5),.22+.16*it)*step(fract(cl.y),.45+.4*fract(it*7.))*step(.12,it);c=mix(c,mix(vec3(.13,.10,.08),pc,bt),sh);c=mix(c,vec3(.30,.20,.13),sh*step(.93,fract(cl.y)));
              float mb=step(.58,w.x)*step(w.x,.94)*step(.52,w.y)*step(w.y,.84);float tx=step(.45,fract(h.y*9.))*step(hh1(vec2(floor(h.x*7.),floor(h.y*9.))+sd),.62);c=mix(c,mix(vec3(.05),vec3(.75,.72,.62),tx*.8),mb);c=mix(c,vec3(.22,.14,.09)*(.8+.2*step(.5,fract(h.x*2.))),step(w.y,.36));}
            else{ float sl=step(.12,fract(h.x*7.));c*=mix(1.,.72+.28*sl,step(.5,fract(sd*4.4)));vec2 q=vec2(fract(w.x*3.)-.5,w.y-.60);float fr=step(abs(q.x),.24)*step(abs(q.y),.13),inr=step(abs(q.x),.21)*step(abs(q.y),.11);float id=hh1(vec2(floor(w.x*3.),sd*31.));c=mix(c,vec3(.10,.08,.07),fr*step(.35,id));c=mix(c,mix(vec3(.62,.58,.50),vec3(.30,.34,.33),fract(id*9.)),inr*step(.35,id));c=mix(c,c*.6,step(w.y,.30));}}
          else{float pic=step(.3,w.x)*step(w.x,.62)*step(.5,w.y)*step(w.y,.8);c=mix(c,vec3(hh,.4,.6-hh*.4)*.35+.12,pic*step(.6,fract(sd*3.3)));}}
        else if(by){if(rd.y>0.){c=vec3(.52);vec2 lp=abs(fract(h.xz*vec2(.55,.5))-.5);if(shop>.5&&max(lp.x,lp.y)<.07)c=mix(vec3(.52),vec3(4.),1.-smoothstep(.05,.14,.02/max(rd.y,.02)));}else c=mix(vec3(.36,.24,.15),vec3(.30,.29,.28),step(.5,fract(sd*5.7)))*(.9+.2*step(.5,fract(h.x*4.)));}
        else c=wallc*.82;
        c*=mix(1.,.50,clamp(h.z/dep,0.,1.)*.8);
        if(shop>.5){ // tables with chairs, pendant lamps
          for(int k=0;k<2;k++){float zp=k==0?1.1:2.7;float tt=zp/rd.z;if(tt<t){vec3 m=ro+rd*tt;float cw=1.45;float ix=floor(m.x/cw+float(k)*.4);float r=hh1(vec2(ix+float(k)*9.,sd*57.));vec2 l=vec2((fract(m.x/cw+float(k)*.4)-.5)*cw,m.y);
            float tb=step(abs(l.x),.38)*step(abs(l.y-.73),.022)+step(abs(l.x),.028)*step(l.y,.73)+step(abs(l.x),.2)*step(l.y,.03);float cx=abs(l.x)-.60;float ch=step(abs(cx),.20)*step(abs(l.y-.44),.03)+step(abs(cx),.19)*step(abs(l.y-.72),.14)*step(.035,abs(l.y-.68))+step(abs(abs(cx)-.17),.016)*step(l.y,.80);
            float pl=step(length((l-vec2(0.,2.02))*vec2(1.,1.5)),.15)*step(2.0,l.y),bl=step(length(l-vec2(0.,1.99)),.05),cd=step(abs(l.x),.006)*step(2.1,l.y)*step(length(vW-uCam),14.);
            if(r>.18&&tb+ch>.5){c=mix(vec3(.20,.125,.075),vec3(.07,.065,.06),step(.5,fract(sd*8.3)))*(k==0?1.:.7)*(.55+.6*step(.68,l.y));t=tt;}
            if(pl+cd>.5&&bl<.5){c=vec3(.05,.045,.04);t=tt;}if(bl>.5){c=vec3(5.,4.2,3.);t=tt;}}}}
        lit=1.;return c;}`,
      albedo:`float ty=floor(vA.y+.5);int li=int(vA.x+.5);vec3 Tw=normalize(cross(vec3(0.,1.,0.),vNW)+vec3(1e-5,0.,0.));vec3 vd=normalize(vW-uCam);float dist=length(vW-uCam);
       if(ty<.5){vec2 u=vU2/TL[li];vec4 a=tA(vA.x,u),b=tN(vA.x,u);float st=vns(vec2(dot(vW.xz,vec2(.7,.7))*1.6,vW.y*.10))*.5+vns(vU2*.33)*.5;a.rgb*=vC.rgb*(.86+.24*st);
         float gr=smoothstep(1.6,.0,vW.y)*step(abs(vNW.y),.5);a.rgb*=1.-.24*gr*(.5+.5*vns(vU2*2.));diffuseColor.rgb=a.rgb;sR=b.z;sM=li==10?.45:0.;sN3=vec3((b.xy*2.-1.),1.);sAO=(.55+.45*b.w)*mix(.62,1.,smoothstep(.0,3.2,vW.y));if(li==5)sR*=1.;}
       else if(ty<1.5||(ty>3.5&&ty<4.5)){ // window / shopfront
         float shop=ty>3.?1.:0.;vec2 sz=floor(vA.zw*200.+.5)/200.+.0007,p=vU2*sz;float sd=floor(vC.a*4096.+.5)/4096.;vec3 rd=vec3(dot(vd,Tw),vd.y,-dot(vd,vNW));rd.z=max(rd.z,.02);float n=shop>.5?max(1.,floor(sz.x/1.55+.5)):(sz.x>1.35?2.:1.);if(sz.x>3.2&&shop<.5)n=floor(sz.x/1.4+.5);
         float fw=shop>.5?.045:.05;vec2 e=min(p,sz-p);float cx=abs(fract(p.x/sz.x*n)-.5)/n*sz.x;float mu=n>1.5?(sz.x/n*.5-cx):9.;float tr=shop>.5&&sz.y>2.57?abs(p.y-2.25):9.;if(shop<.5&&sz.y>1.873)tr=min(tr,abs(p.y-.95));
         float d=min(min(e.x,e.y),min(mu,tr));float aa=fwidth(d)*.75+1e-4;float fr=1.-smoothstep(fw-aa,fw+aa,d);fr*=smoothstep(140.,60.,dist)*.0+1.;
         float lt;vec3 rm=room(p,sz,rd,shop>.5?5.:3.4,sd,shop,lt);
         float cur=shop>.5?0.:step(.25,fract(sd*11.3));float cw=.12+.38*fract(sd*23.7);float cu=max(step(p.x/sz.x,cw),step(1.-cw,p.x/sz.x))*cur;if(shop<.5&&fract(sd*31.)>.52)cu=max(cu,step(1.-p.y/sz.y,.35+.7*fract(sd*17.)));
         vec3 cc=mix(vec3(.62,.58,.52),vec3(.50,.46,.44),fract(sd*41.))*(.80+.2*sin(p.x*46.));rm=mix(rm,cc,cu*.95);
         float on=shop>.5?step(.12,fract(sd*3.77)):step(1.-uWin*.52,fract(sd*3.77+.13*floor(uTime*.004+sd*9.)));vec3 lc=mix(vec3(1.,.74,.44),vec3(.86,.93,1.),step(.74,fract(sd*13.1)));
         vec3 tint=shop>.5?vec3(.80,.84,.82):vec3(.56,.76,.70);
         vec3 dayI=rm*tint*(shop>.5?.22:mix(.17,.62,cu));diffuseColor.rgb=mix(dayI,vC.rgb*vC.rgb,fr);sR=mix(.045+.05*vns(p*3.),.42,fr);sM=mix(0.,.25,fr);sLamp=mix(.25,1.,fr);
         vec3 nl=rm*lc*tint;float gl=shop>.5?mix(.42,1.0,uNight):uNight*.55;if(shop<.5)gl*=mix(1.,.62,cu);sE=nl*on*gl*(1.-fr);sGl=1.-fr;
         if(shop>.5){float wi=floor(p.x/sz.x*n),wh=hh1(vec2(wi+sd*61.,sd*17.));vec2 wc=vec2((fract(p.x/sz.x*n)-.5)*sz.x/n,p.y);vec3 pc=wh<.5?vec3(.78,.75,.68):wh<.75?vec3(.62,.20,.14):vec3(.16,.30,.27);float pm=0.;
           if(wh<.24){vec2 a=abs(wc-vec2((wh*4.-.5)*.5,1.42));pm=step(a.x,.21)*step(a.y,.30);vec2 b=(wc-vec2((wh*4.-.5)*.5,1.42))/vec2(.21,.30);float ph=step(-.15,b.y)*step(abs(b.x),.8)*step(b.y,.82);pc=mix(pc,mix(vec3(.30,.17,.10),vec3(.70,.50,.28),smoothstep(.55,.2,length(b-vec2(.05,.33)))),ph);pc=mix(pc,vec3(.12),step(b.y,-.3)*step(-.75,b.y)*step(abs(b.x),.7)*step(.5,fract(b.y*5.)));}
           else if(wh>.62&&sd>.35){pm=step(abs(wc.y-1.02),.10)*.72;pc=vec3(.80,.82,.80);}
           else if(wh>.42&&wh<.62){vec2 b=vec2(wc.x*9.,(wc.y-1.62)*7.);float gl2=step(.38,hh1(floor(b*vec2(1.6,1.))+sd*77.));pm=step(abs(wc.x),.34)*step(abs(wc.y-1.55),.16)*gl2*step(.25,fract(b.y))*step(.2,fract(b.x*1.6));pc=vec3(.90,.89,.85);}
           pm*=1.-fr;diffuseColor.rgb=mix(diffuseColor.rgb,pc*.8,pm);sE*=1.-pm*.72;sGl*=1.-pm;sR=mix(sR,.4,pm);sLamp=mix(sLamp,1.,pm);}
         sN3=vec3((vns(p*1.1+sd*40.)-.5)*.018,(vns(p*1.3+sd*70.)-.5)*.018,1.);sAO=mix(1.,.75,smoothstep(.12,.0,min(e.x,sz.y-p.y)));}
       else if(ty<2.5){vec4 s=texture2D(uSign,vU2);diffuseColor.rgb=s.rgb*.86;sR=.42;sE=s.rgb*s.rgb*(vA.z*uNight*1.15+.0);sLamp=.6;}
       else if(ty<3.5){diffuseColor.rgb=vC.rgb;sE=vC.rgb*vC.rgb*vA.z*mix(.35,1.,uNight);sR=.5;}
       else if(ty<5.5){ // curtain wall
         vec2 c=vec2(vA.z,vA.w);vec2 g=vU2/c;vec2 id=floor(g),f=fract(g)*c;float sd=hh1(id+floor(vC.a*97.));vec3 rd=vec3(dot(vd,Tw),vd.y,-dot(vd,vNW));rd.z=max(rd.z,.03);
         vec2 e=min(f,c-f);float aa=fwidth(f.x)+1e-4,ab=fwidth(f.y)+1e-4;float fr=max(1.-smoothstep(.03-aa*.6,.03+aa*.6,e.x),1.-smoothstep(.035-ab*.6,.035+ab*.6,e.y))*smoothstep(1.6,.3,aa*3.);float sp=smoothstep(c.y*.76-ab,c.y*.76+ab,f.y);
         float lt;vec3 rm=dist<220.?room(vec2(mod(g.x,3.)*c.x,f.y),vec2(c.x*3.,c.y*.78),rd,6.,hh1(vec2(floor(g.x/3.),id.y)+vC.a*51.),0.,lt):vec3(.42);
         vec3 gc=vC.rgb;diffuseColor.rgb=mix(rm*gc*.30,gc*.16,sp);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.21,.22),fr);sR=mix(.05,.35,fr);sM=mix(.45,.6,fr);diffuseColor.rgb+=gc*.10*(1.-fr);
         float on=step(1.-uWin*.42,hh1(vec2(floor(g.x/3.),id.y)+vC.a*31.));sE=rm*vec3(1.,.88,.70)*on*uNight*.55*(1.-sp)*(1.-fr);sN3=vec3((hh1(id+1.)-.5)*.012,(hh1(id+2.)-.5)*.012,1.);sLamp=.3;}
       else { // far facade, everything in the shader
         vec2 c=vec2(vA.z,3.0);vec2 g=vU2/c;vec2 id=floor(g),f=fract(g);float sd=hh1(id+floor(vC.a*197.));vec2 aa=fwidth(g)+1e-4;float wx=smoothstep(.14-aa.x,.14+aa.x,f.x)*smoothstep(.86+aa.x,.86-aa.x,f.x),wy=smoothstep(.28-aa.y,.28+aa.y,f.y)*smoothstep(.80+aa.y,.80-aa.y,f.y);float w=mix(wx*wy,.37,smoothstep(.5,1.4,max(aa.x,aa.y)));
         vec4 a=tA(9.,vU2/3.);diffuseColor.rgb=mix(a.rgb*vC.rgb,vec3(.045,.06,.065)+.03*sd,w);sR=mix(.85,.12,w);float on=step(1.-uWin*.45,fract(sd*7.7));sE=mix(vec3(1.,.72,.42),vec3(.9,.95,1.),step(.7,fract(sd*17.)))*on*uNight*.34*w;}
       if(ty<3.5&&ty>-.5){float sk=smoothstep(.22,.55,vNW.y+(vns(vW.xz*2.3)-.5)*.3)*step(-3.2,vW.y);if(vNW.y>.9)sk*=.86+.14*smoothstep(.28,.40,vns(vW.xz*.8)*.6+vns(vW.xz*5.)*.4);if(abs(vNW.y)<.3&&ty<.5){float al=dot(vW.xz,vec2(.71,.69));sk=.92*smoothstep(.0,-.10,vW.y-.13-.34*vns(vec2(al*1.3,3.))*vns(vec2(al*.31,7.)));}
         diffuseColor.rgb=mix(diffuseColor.rgb,snowC(vW.xz),sk);sR=mix(sR,.8,sk);sM*=1.-sk;sE*=1.-sk;if(sk>.01)sN3=mix(sN3,vec3(snowN(vW.xz),1.),sk*step(.3,vNW.y));}`,
      normal:`{vec3 Bw=normalize(cross(vNW,Tw));if(abs(vNW.y)>.9){Tw=vec3(1.,0.,0.);Bw=vec3(0.,0.,-1.)*sign(vNW.y);}float fd=1./(1.+.0012*dot(vViewPosition,vViewPosition));vec3 Nn=normalize(vNW*sN3.z+(Tw*sN3.x+Bw*sN3.y)*fd);normal=normalize(mat3(viewMatrix)*Nn);}`});
  }
  // ------------------------------------------------------------ ground
  buildGround(){
    const {gx,gz,R,gw,gh}=this.g,T=128/R|0,grp=this.group;const nx=(x,z)=>{const e=R;return V(this.hAt(x-e,z)-this.hAt(x+e,z),2*e,this.hAt(x,z-e)-this.hAt(x,z+e)).normalize();};
    const inb=(x,z)=>x>-640&&x<620&&z>-950&&z<700;
    for(let j=0;j<gh-1;j+=T)for(let i=0;i<gw-1;i+=T){const x0=gx+i*R,z0=gz+j*R;const near=inb(x0+64,z0+64);const st=near?1:4;const n=Math.min(T,gw-1-i,gh-1-j);const W=Math.min(T,gw-1-i)/st|0,H=Math.min(T,gh-1-j)/st|0;if(W<1||H<1)continue;
      // cell-level decimation: drop fully flat, fully paved cells
      const P=[],N=[],I=[];for(let b=-1;b<=H+1;b++)for(let a=-1;a<=W+1;a++){const ca=Math.min(Math.max(a,0),W),cb=Math.min(Math.max(b,0),H);const x=x0+ca*st*R,z=z0+cb*st*R;const sk=(a!==ca||b!==cb)?-1.2:0;P.push(x,this.h[(j+cb*st)*gw+i+ca*st]+sk,z);const nn=nx(x,z);N.push(nn.x,nn.y,nn.z);}
      const w=W+3;for(let b=0;b<H+2;b++)for(let a=0;a<W+2;a++){const k=b*w+a;if(near&&a>0&&a<=W&&b>0&&b<=H){const x=P[k*3],z=P[k*3+2];if(this.surf(x,z)&&this.surf(x+R,z)&&this.surf(x,z+R)&&this.surf(x+R,z+R)&&this.surf(x+R/2,z+R/2)&&P[k*3+1]>-.3)continue;}I.push(k,k+w,k+1,k+1,k+w,k+w+1);}
      if(!I.length)continue;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setIndex(I);g.computeBoundingSphere();const m=new THREE.Mesh(g,this.mats.terr);m.receiveShadow=true;m.castShadow=false;grp.add(m);}
    // hardscape polygons
    const gb={};const G=(x,z)=>{const k=Math.floor((x+900)/200)+'_'+Math.floor((z+1212)/200);return gb[k]||(gb[k]=new GB());};
    const poly=(ps,y,ly,c,skirt)=>{for(const p of ps){const o=p[0].map(q=>new THREE.Vector2(q[0],q[1])),hs=p.slice(1).map(r=>r.map(q=>new THREE.Vector2(q[0],q[1])));const all=[o,...hs].flat();const tri=THREE.ShapeUtils.triangulateShape(o,hs);
      const mp={};for(const t of tri){const cx=(all[t[0]].x+all[t[1]].x+all[t[2]].x)/3,cz=(all[t[0]].y+all[t[1]].y+all[t[2]].y)/3;const g=G(cx,cz);const id=t.map(k=>g.v(all[k].x,y,all[k].y,0,1,0,all[k].x,all[k].y,[ly,0,1,1],c));const a=all[t[0]],b=all[t[1]],d=all[t[2]];const cr=(b.x-a.x)*(d.y-a.y)-(b.y-a.y)*(d.x-a.x);if(cr>0)g.i.push(id[0],id[2],id[1]);else g.i.push(id[0],id[1],id[2]);}
      if(skirt)for(const r of p)for(let k=0;k<r.length;k++){const a=r[k],b=r[(k+1)%r.length];this.skirt(G((a[0]+b[0])/2,(a[1]+b[1])/2),a,b,y,skirt,ly,c,p);}}};
    const d=this.d,wh=[1,1,1];
    poly(d.road,0,L.asphalt,wh);
    // alley pavements are green block, trunk pavements brown block : split by polygon area of nearest road
    poly(d.walkB,.13,L.redblock,[1.02,1,.98],.35);poly(d.walkA,.13,L.greenblock,[1.05,1.05,1.05],.35);poly(d.lot,.13,L.paver,wh,.35);poly(d.yard,.10,L.asphalt,[1.25,1.25,1.25],.3);poly(d.pitch,.11,L.turf,wh,.3);
    // curbs along the carriageway
    const sgA=(p,r)=>{let q=0;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];q+=a[0]*b[1]-b[0]*a[1];}return(q>0)!==(r!==p[0])?1:-1;};this.sgA=sgA;for(const p of d.road)for(const r of p)for(let k=0,sg=sgA(p,r);k<r.length;k++){const a=r[k],b=r[(k+1)%r.length];const l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.05)continue;const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2;const tx=(b[0]-a[0])/l,tz=(b[1]-a[1])/l;let nx_=tz*sg,nz_=-tx*sg;
        if(this.surf(mx+nx_*.8,mz+nz_*.8)===0&&this.hAt(mx+nx_,mz+nz_)<-1)continue;
        const g=G(mx,mz),c=[.98,.97,.93],A=[L.concrete,0,1,1];const flip=(tx*nz_-tz*nx_)>0;const y=.152,w=.17;const pt=(s,o,h)=>[a[0]+tx*s+nx_*o,h,a[1]+tz*s+nz_*o];
        const quad=(p0,p1,p2,p3,n)=>{const id=[p0,p1,p2,p3].map((q,i)=>g.v(q[0],q[1],q[2],n[0],n[1],n[2],[0,l,l,0][i],[0,0,.17,.17][i],A,c));const e1=[p1[0]-p0[0],p1[1]-p0[1],p1[2]-p0[2]],e2=[p2[0]-p0[0],p2[1]-p0[1],p2[2]-p0[2]];const dt=(e1[1]*e2[2]-e1[2]*e2[1])*n[0]+(e1[2]*e2[0]-e1[0]*e2[2])*n[1]+(e1[0]*e2[1]-e1[1]*e2[0])*n[2];dt<0?g.q(id[1],id[0],id[3],id[2]):g.q(id[0],id[1],id[2],id[3]);};
        quad(pt(0,.015,-.03),pt(l,.015,-.03),pt(l,.03,y),pt(0,.03,y),[-nx_,0,-nz_]);quad(pt(0,.03,y),pt(l,.03,y),pt(l,w,y),pt(0,w,y),[0,1,0]);}
    this.markings(G);this.banks(G);
    for(const k in gb){const m=new THREE.Mesh(gb[k].geo(),this.mats.hard);m.receiveShadow=true;m.castShadow=false;grp.add(m);}
    this.draped();this.bridges();this.highway();
  }
  banks(G){ // ridges of ploughed snow along the kerbs, open at crossings and beside parked cars
    const d=this.d,n1=(x,z)=>{const f=(a,b)=>{const q=Math.sin(a*127.1+b*311.7)*43758.5453;return q-Math.floor(q);};const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j;return(f(i,j)*(1-u)+f(i+1,j)*u)*(1-v)+(f(i,j+1)*(1-u)+f(i+1,j+1)*u)*v;};const hot=new Map();const key=(x,z)=>Math.floor(x/8)*4096+Math.floor(z/8);const put=(x,z,r)=>{for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const k=key(x+i*8,z+j*8);let a=hot.get(k);if(!a)hot.set(k,a=[]);a.push([x,z,r]);}};for(const c of d.cw)put(c[0],c[1],Math.min(7.5,c[4]/2+2));for(const c of d.cars)put(c[0],c[1],2.1);
    const O=[-.30,-.02,.20,.48,.78,1.05],P=[0,.55,.95,1,.55,0],Y=[.004,.158,.160,.134,.134,.134];
    for(const p of d.road)for(const r of p){const m=r.length,sg=this.sgA(p,r);let L=0;const cum=[0];for(let k=0;k<m;k++){const a=r[k],b=r[(k+1)%m];L+=Math.hypot(b[0]-a[0],b[1]-a[1]);cum.push(L);}if(L<12)continue;const N=Math.round(L/1.15);const at=s=>{s=((s%L)+L)%L;let k=0,hi=m;while(hi-k>1){const q=(k+hi)>>1;cum[q]<=s?k=q:hi=q;}const a=r[k],b=r[(k+1)%m],t=(s-cum[k])/Math.max(1e-6,cum[k+1]-cum[k]);return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];};
      const H=[],Q=[];for(let i=0;i<=N;i++){const s=i*L/N,q=at(s),a=at(s-1.3),b=at(s+1.3);let l=Math.hypot(b[0]-a[0],b[1]-a[1]);let tx=(b[0]-a[0])/(l||1),tz=(b[1]-a[1])/(l||1),nx=tz*sg,nz=-tx*sg;let h=.05+.30*Math.max(0,n1(q[0]*.16,q[1]*.16)*1.5-.35)+.10*n1(q[0]*.9,q[1]*.9);const s1=this.surf(q[0]+nx*.8,q[1]+nz*.8);if(l<1.6||s1===1||(s1===0&&this.hAt(q[0]+nx,q[1]+nz)<-.4)||q[0]<-560||q[0]>470)h=0;const A=hot.get(key(q[0],q[1]));if(A&&h)for(const c of A){const e=Math.hypot(c[0]-q[0],c[1]-q[1])-c[2];if(e<1.2)h*=Math.max(0,e/1.2);}H.push(h);Q.push([q[0],q[1],nx,nz]);}
      for(let i=0;i<N;i++){if(H[i]<.02&&H[i+1]<.02)continue;const g=G(Q[i][0],Q[i][1]);const row=(k)=>{const[x,z,nx,nz]=Q[k],h=H[k],w=.55+Math.min(.45,h*2);return O.map((o,j)=>{const e=o>0?o*w*1.15:o*w;const s=(P[Math.max(0,j-1)]-P[Math.min(5,j+1)])*h*1.6;const sl=Math.hypot(s,1);return g.v(x+nx*e,Y[j]+P[j]*h-(h<.02?.03:0),z+nz*e,nx*s/sl,1/sl,nz*s/sl,x,z,[L_.asphalt,9,1,1],[1,1,1]);});};const a=row(i),b=row(i+1);const A=Q[i],B=Q[i+1];const f=((B[0]-A[0])*A[3]-(B[1]-A[1])*A[2])>0;for(let j=0;j<5;j++)f?g.q(a[j],a[j+1],b[j+1],b[j]):g.q(a[j],b[j],b[j+1],a[j+1]);}}}
  skirt(g,a,b,y,h,ly,c){const l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.02)return;const tx=(b[0]-a[0])/l,tz=(b[1]-a[1])/l;const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2;for(const s of[1,-1]){const nx=tz*s,nz=-tx*s;if(this.surf(mx+nx*.7,mz+nz*.7)!==0)continue;let lo=y-h;const nS=Math.ceil(l/1.2);for(let k=0;k<=nS;k++)for(const o of[.1,.7,1.3]){const e=this.hAt(a[0]+tx*l*k/nS+nx*o,a[1]+tz*l*k/nS+nz*o);if(e>-3)lo=Math.min(lo,e-.3);}h=y-lo;const A=[L.concrete,0,1,1],cc=[.86,.86,.84];const f=(p,yy,u)=>g.v(p[0],yy,p[1],nx,0,nz,u,yy,A,cc);const q=[f(a,y-h,0),f(b,y-h,l),f(b,y,l),f(a,y,0)];s>0?g.q(q[1],q[0],q[3],q[2]):g.q(q[0],q[1],q[2],q[3]);}}
  strip(G,p,w,pc,dash,y=.012){ // painted line following a polyline
    const seg=(a,b)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.02)return;const nx=-(b[1]-a[1])/l*w/2,nz=(b[0]-a[0])/l*w/2;const g=G((a[0]+b[0])/2,(a[1]+b[1])/2);const f=(x,z)=>g.v(x,y,z,0,1,0,x,z,[L.asphalt,pc,1,1],[1,1,1]);g.q(f(a[0]+nx,a[1]+nz),f(b[0]+nx,b[1]+nz),f(b[0]-nx,b[1]-nz),f(a[0]-nx,a[1]-nz));};
    if(!dash){for(let i=0;i<p.length-1;i++)seg(p[i],p[i+1]);return;}
    let s=0;for(let i=0;i<p.length-1;i++){const a=p[i],b=p[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);let t=0;while(t<l){const ph=(s+t)%8,on=ph<3,ne=Math.min(l,t+(on?3-ph:8-ph)+1e-3);if(on)seg([a[0]+(b[0]-a[0])*t/l,a[1]+(b[1]-a[1])*t/l],[a[0]+(b[0]-a[0])*ne/l,a[1]+(b[1]-a[1])*ne/l]);t=ne;}s+=l;}}
  markings(G){const d=this.d;for(const l of d.lines)this.strip(G,l.p,l.w,l.c?2:1,l.d);
    for(const c of d.cw){const[x,z,dx,dz,W,D]=c;for(let o=-W/2+.55;o<W/2-.3;o+=.92){const cx=x-dz*o,cz=z+dx*o;this.strip(G,[[cx-dx*D/2,cz-dz*D/2],[cx+dx*D/2,cz+dz*D/2]],.46,1,0,.014);}
      // yellow tactile pads at both kerbs
      for(const s of[1,-1]){const o=(W/2+.75)*s,cx=x-dz*o,cz=z+dx*o;if(this.surf(cx,cz)===2){const g=G(cx,cz);const f=(u,v)=>g.v(cx+dx*u-dz*v,.138,cz+dz*u+dx*v,0,1,0,u,v,[L.paver,2,1,1],[1,1,1]);g.q(f(-D/2,.45),f(D/2,.45),f(D/2,-.45),f(-D/2,-.45));}}}
    for(const s of d.stops){const[x,z,dx,dz,W,one]=s;const nx=-dz,nz=dx;const a=one?-W/2+.3:.3,b=W/2-.3;/* stop bar for the approaching half */const sg=-1;this.strip(G,[[x+nx*(one?a:a*sg-0),z+nz*(one?a:a*sg)],[x+nx*(one?b:b*sg),z+nz*(one?b:b*sg)]],.45,1,0,.013);
      // lane arrows
      const lanes=one?[-W/3,0,W/3]:[-W*.375,-W*.125];for(const o of lanes){const cx=x+nx*o+dx*7,cz=z+nz*o+dz*7;const g=G(cx,cz);const A=[L.asphalt,1,1,1],P=(u,v)=>g.v(cx-dx*u+nx*v,.013,cz-dz*u+nz*v,0,1,0,u,v,A,[1,1,1]);if(this.surf(cx,cz)!==1)continue;g.q(P(-1.6,-.09),P(-1.6,.09),P(.5,.09),P(.5,-.09));const t=[P(.5,-.36),P(.5,.36),P(1.9,0)];g.i.push(t[0],t[1],t[2]);}}
    // manholes & drains
    const r=new RNG(5);for(const e of d.net.edges){for(let i=1;i<e.p.length;i++){const a=e.p[i-1],b=e.p[i];const l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<6||r.f()>.75)continue;const t=r.f(),o=r.r(-.3,.3)*e.W,x=a[0]+(b[0]-a[0])*t-(b[1]-a[1])/l*o,z=a[1]+(b[1]-a[1])*t+(b[0]-a[0])/l*o;const g=G(x,z);const A=[L.darkstone,0,1,1],c0=g.v(x,.011,z,0,1,0,x,z,A,[2.6,2.4,2.2]);let p=null,f0=null;for(let k=0;k<=14;k++){const q=k/14*6.2832,v=g.v(x+Math.cos(q)*.33,.011,z+Math.sin(q)*.33,0,1,0,x+Math.cos(q)*.33,z+Math.sin(q)*.33,A,[2.2,2,1.8]);if(p!==null)g.i.push(c0,v,p);p=v;}}}
  }
  draped(){ // footpaths and stream trail follow the terrain
    this.nog=new Map();
    const g=new GB();const dr=(p,w,ly,c,up)=>{let s=0;const Q=[];for(let i=0;i<p.length-1;i++){const a=p[i],b=p[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(l/1.5));for(let k=0;k<n;k++)Q.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}Q.push(p[p.length-1]);for(let i=0;i<Q.length-1;i++)for(let t=0;t<1;t+=.3){const x=Q[i][0]+(Q[i+1][0]-Q[i][0])*t,z=Q[i][1]+(Q[i+1][1]-Q[i][1])*t,R=w/2,yy=Math.max(this.hAt(x,z),this.hAt(x+.8*(Q[i+1][1]-Q[i][1])/1.5,z-.8*(Q[i+1][0]-Q[i][0])/1.5),this.hAt(x-.8*(Q[i+1][1]-Q[i][1])/1.5,z+.8*(Q[i+1][0]-Q[i][0])/1.5))+up;for(let u=-R;u<=R;u+=.4)for(let v=-R;v<=R;v+=.4)if(u*u+v*v<R*R)this.nog.set(Math.round((x+u)*2)*8192+Math.round((z+v)*2),yy);}let pv=null;Q.forEach((q,i)=>{const a=Q[Math.max(0,i-1)],b=Q[Math.min(Q.length-1,i+1)];const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l;if(i)s+=Math.hypot(q[0]-Q[i-1][0],q[1]-Q[i-1][1]);const sf=this.surf(q[0],q[1])&&this.hAt(q[0],q[1])>-1.5;const y=Math.max(this.hAt(q[0]+nx*w/2,q[1]+nz*w/2),this.hAt(q[0],q[1]),this.hAt(q[0]-nx*w/2,q[1]-nz*w/2))+up;const row=[1,-1].map(k=>g.v(q[0]+nx*k*w/2,y,q[1]+nz*k*w/2,0,1,0,s,k*w/2,[ly,0,1,1],c));const ed=[1,-1].map(k=>g.v(q[0]+nx*k*w/2,y-.5,q[1]+nz*k*w/2,nx*k,0,nz*k,s,y,[L.concrete,0,1,1],[.9,.9,.9]));if(pv&&!sf&&!pv.sf){g.q(pv.row[0],row[0],row[1],pv.row[1]);g.q(row[0],pv.row[0],pv.ed[0],ed[0]);g.q(pv.row[1],row[1],ed[1],pv.ed[1]);}pv={row,ed,sf};});};
    for(const p of this.d.path)dr(p,2.6,L.redblock,[1.05,1,.95],.05);
    // riverside trail: offset of the water outline
    this.trail=[];for(const w of this.d.water){const r=w[0];let run=[];const off=6.5;const n=r.length;for(let i=0;i<=n;i++){const a=r[(i-1+n)%n],b=r[(i+1)%n],q=r[i%n];const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;let nx=(b[1]-a[1])/l,nz=-(b[0]-a[0])/l;if(this.hAt(q[0]+nx*off,q[1]+nz*off)<this.hAt(q[0]-nx*off,q[1]-nz*off)){nx=-nx;nz=-nz;}const x=q[0]+nx*off,z=q[1]+nz*off;if(x>-610&&x<590&&z<655&&z>0)run.push([x,z]);else{if(run.length>1)this.trail.push(run);run=[];}}if(run.length>1)this.trail.push(run);}
    for(const t of this.trail)dr(t,2.4,L.redblock,[.95,.62,.52],.06);
    const m=new THREE.Mesh(g.geo(),this.mats.hard);m.receiveShadow=true;this.group.add(m);
  }
  bridges(){const g=new GB();const b=this.d.net.edges;const c=[1.05,1.04,1.0];
    // parapet, white balusters and girders wherever a road polygon edge hangs over the channel
    const run=(r)=>{for(let k=0;k<r.length;k++){const a=r[k],q=r[(k+1)%r.length];const l=Math.hypot(q[0]-a[0],q[1]-a[1]);if(l<.3)continue;const tx=(q[0]-a[0])/l,tz=(q[1]-a[1])/l;const n=Math.ceil(l/2);for(let i=0;i<n;i++){const s0=l*i/n,s1=l*(i+1)/n,mx=a[0]+tx*(s0+s1)/2,mz=a[1]+tz*(s0+s1)/2;for(const s of[1,-1]){const nx=tz*s,nz=-tx*s;if(this.surf(mx+nx*.7,mz+nz*.7)!==0||this.hAt(mx+nx*1.2,mz+nz*1.2)>-1.3)continue;
        // outward n ; build a face with T so that N points outward
        const T=[-nz*-1,-nx*-1];const tX=nz,tZ=-nx;/* N=(-tz,tx) => want N=n */const TX=nz,TZ=-nx;const w=s1-s0;const f=new Face(g,mx-TX*w/2,0,mz-TZ*w/2,TX,TZ,w);f.box(0,-1.0,w,.16,-.5,.02,L.concrete,[.9,.9,.88]);f.box(0,-1.3,w,-1.0,-6,-.4,L.concrete,[.62,.62,.6]);f.box(0,1.12,w,1.22,-.18,-.04,L.stucco,[1.15,1.15,1.18]);f.box(0,.24,w,.29,-.14,-.08,L.stucco,[1.1,1.1,1.14]);for(let u=.08;u<w;u+=.14)f.box(u,.28,u+.045,1.13,-.13,-.085,L.stucco,[1.1,1.12,1.16]);if(i%2===0)f.box(0,.16,.14,1.28,-.2,-.04,L.stucco,[1.05,1.07,1.12]);}}}};
    for(const p of[...this.d.bridge,...this.d.bridgew])for(const r of p)run(r);
    const m=new THREE.Mesh(g.geo(),this.mats.bld);m.castShadow=m.receiveShadow=true;this.group.add(m);}
  highway(){const g=new GB();const p=this.d.hw;const Y=9;for(let i=0;i<p.length-1;i++){const a=p[i],b=p[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]),tx=(b[0]-a[0])/l,tz=(b[1]-a[1])/l,W=24;for(const s of[1,-1]){const TX=tx*s,TZ=tz*s;const ox=s>0?a[0]:b[0],oz=s>0?a[1]:b[1];const f=new Face(g,ox-TZ*W/2,Y,oz+TX*W/2,TX,TZ,l);f.rect(0,-2,l,.9,0,L.concrete,[.95,.95,.94]);for(let u=0;u<l-4;u+=4){f.rect(u+.08,.9,u+3.92,4.4,-.15,L.seam,[1.4,1.7,1.6],0);f.box(u-.08,.9,u+.08,4.5,-.25,-.08,L.concrete,[.7,.7,.72]);}if(s>0){f.cap(0,0,l,-W,0,true,L.asphalt,[1,1,1]);f.cap(-2,0,l,-W,0,false,L.concrete,[.7,.7,.7]);}}
      for(let u=14;u<l;u+=34)for(const o of[-7,7]){const x=a[0]+tx*u-tz*o,z=a[1]+tz*u+tx*o,h=this.hAt(x,z);if(h<Y-2)hbox(g,x,h-1,z,2.2,Y-1.9-h+1,1.6,Math.atan2(tz,tx),L.concrete,[.9,.9,.9]);}}
    const m=new THREE.Mesh(g.geo(),this.mats.bld);m.castShadow=m.receiveShadow=true;this.group.add(m);}
  // ------------------------------------------------------------ buildings
  buildBuildings(){
    const r=new RNG(20260117);this.r=r;const ch={};this.shops=[];this.bld=[];
    const E=this.d.net.edges;const segs=[];for(const e of E)for(let i=1;i<e.p.length;i++)segs.push([...e.p[i-1],...e.p[i],e.W]);
    const near=(x,z)=>{let b=1e9;for(const s of segs){if(Math.abs(s[0]-x)>70&&Math.abs(s[2]-x)>70)continue;const dx=s[2]-s[0],dz=s[3]-s[1],l2=dx*dx+dz*dz;let t=((x-s[0])*dx+(z-s[1])*dz)/l2;t=Math.max(0,Math.min(1,t));const d=Math.hypot(s[0]+dx*t-x,s[1]+dz*t-z)-s[4]/2;if(d<b)b=d;}return b;};this.near=near;
    this.aptN=401;
    this.d.b.forEach((b,i)=>{let cx=0,cz=0;for(const p of b.p){cx+=p[0];cz+=p[1];}cx/=b.p.length;cz/=b.p.length;const k=Math.floor((cx+900)/110)+'_'+Math.floor((cz+1212)/110);const c=ch[k]||(ch[k]={g:new GB(),d:new GB(),x:0,z:0,n:0});c.x+=cx;c.z+=cz;c.n++;this.g0=c.g;this.g1=c.d;
      const n=b.p.length;const F=[];for(let j=0;j<n;j++){const p=b.p[j],q=b.p[(j+1)%n];/* polygon is CCW in (x,z): outward=(dz,-dx), so T runs q->p */const l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l<.15)continue;const tx=(p[0]-q[0])/l,tz=(p[1]-q[1])/l;F.push({x:q[0],z:q[1],tx,tz,l,nx:-tz,nz:tx,mx:(p[0]+q[0])/2,mz:(p[1]+q[1])/2});}
      for(const f of F)f.rd=near(f.mx+f.nx*1.,f.mz+f.nz*1.);
      const o={b,F,cx,cz,by:.12};{const cm=b.t==='comm',fr=F.reduce((a,c)=>c.rd<a.rd?c:a);o.Fs=F.slice().sort((a,c)=>a.rd-c.rd);for(const f of F)f.sq=[];this.co=o;o.used=[];
        if(b.s){const el=F.filter(f=>f===fr||(b.t!=='villa'&&f.rd<(cm?16:11)&&f.l>(cm?5:6)));const sd=(f,p)=>{const u=Math.max(0,Math.min(f.l,(p[0]-f.x)*f.tx+(p[1]-f.z)*f.tz));f.u_=u;return Math.hypot(f.x+f.tx*u-p[0],f.z+f.tz*u-p[1]);};
          for(const j of b.s){let bf=null,bd=1e9;for(const f of el){const d=sd(f,POS[j])+(cm?0:f.sq.length*6)+(f===fr?0:2);if(d<bd){bd=d;bf=f;}}sd(bf,POS[j]);bf.sq.push([bf.u_,j]);}for(const f of F)f.sq=f.sq.sort((a,c)=>a[0]-c[0]).map(q=>q[1]);}}if(b.t==='back')o.by=this.hAt(cx,cz)-.3;if(b.t==='factory'||b.t==='vinyl'||b.t==='apt')o.by=Math.min(.12,this.hAt(cx,cz)+.1);o.H=this[b.t]?this[b.t](o):this.villa(o);this.bld.push({p:b.p,h:o.H,t:b.t,x:cx,z:cz});});
    for(const k in ch){const c=ch[k];const m=new THREE.Mesh(c.g.geo(),this.mats.bld);m.castShadow=m.receiveShadow=true;this.group.add(m);if(c.d.k){const n=new THREE.Mesh(c.d.geo(),this.mats.bld);n.castShadow=n.receiveShadow=true;this.group.add(n);this.chunks.push({m:n,s:n.geometry.boundingSphere});}}
  }
  face(f,y,d=0,g=this.g0){const q=new Face(g,f.x+f.nx*d,y,f.z+f.nz*d,f.tx,f.tz,f.l);q.f=f;return q;}
  flat(o,y,ly,c,g=this.g0,inset=0){const p=o.b.p.map(q=>new THREE.Vector2(q[0],q[1]));const tri=THREE.ShapeUtils.triangulateShape(p,[]);for(const t of tri){const id=t.map(k=>g.v(p[k].x,y,p[k].y,0,1,0,p[k].x,p[k].y,[ly,0,1,1],c));const a=p[t[0]],b=p[t[1]],d=p[t[2]];const cr=(b.x-a.x)*(d.y-a.y)-(b.y-a.y)*(d.x-a.x);cr>0?g.i.push(id[0],id[2],id[1]):g.i.push(id[0],id[1],id[2]);}}
  parapet(o,y,h,ly,c,cap=[.42,.42,.43]){for(const f of o.F){const F=this.face(f,y);F.rect(0,0,f.l,h,0,ly,c);const I=new Face(this.g0,f.x+f.tx*f.l-f.nx*.18,y,f.z+f.tz*f.l-f.nz*.18,-f.tx,-f.tz,f.l);I.rect(0,0,f.l,h,0,ly,[c[0]*.8,c[1]*.8,c[2]*.8]);F.box(-.04,h,f.l+.04,h+.06,-.22,.05,L.stucco,cap);}}
  win(u,v,w,h,c=[.25,.26,.27],t=1){return{u,v,w,h,c,t,s:this.r.f()};}
  sill(F,q,c){F.box(q.u-.06,q.v-.07,q.u+q.w+.06,q.v,-.02,.08,L.stucco,c);}
  rail(F,q,c=[.10,.10,.11]){const g=this.g1;const f=new Face(g,F.o[0],F.o[1],F.o[2],F.tx,F.tz,F.w);const y0=q.v+.02,y1=Math.min(q.v+.95,q.v+q.h*.62);f.box(q.u-.05,y1-.04,q.u+q.w+.05,y1,.10,.14,L.stucco,c);f.box(q.u-.05,y0,q.u+q.w+.05,y0+.035,.10,.14,L.stucco,c);for(let u=q.u;u<=q.u+q.w+.01;u+=.13){f.rect(u-.009,y0,u+.009,y1,.12,L.stucco,c);}f.side(q.u-.05,y0,y1,0,.13,false,L.stucco,c);f.side(q.u+q.w+.05,y0,y1,0,.13,true,L.stucco,c);}
  ac(F,u,v){const f=new Face(this.g1,F.o[0],F.o[1],F.o[2],F.tx,F.tz,F.w);f.box(u,v,u+.82,v+.62,.06,.38,L.stucco,[.95,.95,.93]);f.rect(u+.07,v+.06,u+.58,v+.56,.385,L.seam,[.5,.5,.5]);f.box(u-.03,v-.05,u+.85,v,.02,.40,L.seam,[.6,.6,.6]);}
  pipe(F,u,v0,v1,c){const f=new Face(this.g1,F.o[0],F.o[1],F.o[2],F.tx,F.tz,F.w);f.box(u,v0,u+.09,v1,.02,.11,L.stucco,c);}
  shopSign(F,u0,v,w,h,i,g=this.g1,d=.14,glow=1){const f=new Face(g,F.o[0],F.o[1],F.o[2],F.tx,F.tz,F.w);const R=cell(i);const asp=w/h;const cu=(R[2]-R[0]),cv=(R[3]-R[1]);let a=R[0],b=R[2],e=R[1],q=R[3];f.box(u0,v,u0+w,v+h,.0,d,L.stucco,[.16,.16,.17]);
    // keep the 4:1 lettering, extend the end colour for longer boards
    const sw=Math.min(w,h*4),s0=u0+(w-sw)/2;const m=.004;f.rect(s0,v+.03,s0+sw,v+h-.03,d+.012,0,[1,1,1],2,glow,1,[a+m*.3,e+m*.3,b-m*.3,q-m*.3]);if(w-sw>.05){const uu=[a+.002,e+cv*.45,a+.004,e+cv*.55];f.rect(u0+.02,v+.03,s0,v+h-.03,d+.010,0,[1,1,1],2,glow*.8,1,uu);f.rect(s0+sw,v+.03,u0+w-.02,v+h-.03,d+.010,0,[1,1,1],2,glow*.8,1,uu);}}
  // shopfront between u0..u1 of a ground floor of height H ; returns openings
  uq(id,list,r){const q=this.rec||(this.rec=[]);for(let k=0;k<12&&q.includes(id);k++)id=r.p(list);q.push(id);if(q.length>16)q.shift();return id;}
  pickShop(f,kind){const o=this.co,r=this.r;let id;if(f.sq&&f.sq.length)id=f.sq.shift();else if(o.b.s&&(o.b.t!=='comm'||r.f()<.5)&&o.used.length)id=o.used[r.i(o.used.length)];
    else if(o.b.t==='house'&&o.used.length)id=o.used[0];else{this.un=this.un||Array.from({length:NNAME-NREAL},(_,i)=>NREAL+i);if(kind.includes('c')&&o.b.t==='house'&&o.cz<40&&o.cz>-480&&this.un.length&&r.f()<.7)id=this.un.shift();else{const L=[];for(let i=NNAME;i<SHOPS.length;i++)if(kind.includes(SHOPS[i][5]))L.push(i);id=this.uq(r.p(L),L,r);}}
    o.used.push(id);return id;}
  blade(f,y0,ids){const x=f.x+f.tx*(f.l-.25)+f.nx*.05,z=f.z+f.tz*(f.l-.25)+f.nz*.05;ids.forEach((i,k)=>{const y=y0+k*1.05;for(const s of[1,-1]){const q=new Face(this.g1,s>0?x:x+f.nx*1.9,y,s>0?z:z+f.nz*1.9,f.nx*s,f.nz*s,1.9);const R=cell(i);q.o[0]+=q.nx*.12;q.o[2]+=q.nz*.12;q.rect(0,.24,1.9,.715,0,0,[1,1,1],2,1,1,R);const uu=[R[0]+.001,R[1]+.012,R[0]+.002,R[1]+.013];q.rect(0,0,1.9,.24,0,0,[1,1,1],2,.8,1,uu);q.rect(0,.715,1.9,.95,0,0,[1,1,1],2,.8,1,uu);}const e=new Face(this.g1,x+f.nx*1.9-f.tx*.12,y,z+f.nz*1.9-f.tz*.12,f.tx,f.tz,.24);e.rect(0,0,.24,.95,0,L.stucco,[.7,.7,.7]);e.cap(.95,0,.24,-1.9,0,true,L.stucco,[.7,.7,.7]);});}
  shop(F,u0,u1,H,wallL,wallC,kind,sgn=true){const r=this.r,w=u1-u0;const id=this.pickShop(F.f||{},kind);const gh=H-1.05;const x=F.o[0]+F.tx*(u0+w/2)+F.nx*1.6,z=F.o[2]+F.tz*(u0+w/2)+F.nz*1.6;this.glow(x,z,Math.min(9,3.5+w*.55),.75);
    const q={u:u0+.12,v:.14,w:w-.24,h:gh-.1,c:r.p([[.10,.10,.11],[.10,.10,.11],[.32,.20,.12],[.55,.55,.55],[.07,.12,.10]]),t:4,s:r.f()};
    if(sgn){{const sw=Math.min(w-.1,r.p([4.4,5.2,7]));this.shopSign(F,u0+w/2-sw/2,gh+.08,sw,.92,id);};if(r.f()<.45){const f=new Face(this.g1,F.o[0],F.o[1],F.o[2],F.tx,F.tz,F.w);const c=r.p([[.35,.08,.07],[.08,.20,.16],[.82,.78,.70],[.12,.14,.20],[.70,.42,.12]]);const g=this.g1,d=1.15,y1=gh+.08,y0=gh-.32;const n=Math.max(4,Math.round(w/.3));for(let i=0;i<n;i++){const a=u0+.1+(w-.2)*i/n,b=u0+.1+(w-.2)*(i+1)/n,cc=i%2?[.88,.86,.80]:c;const P=[f.P(a,y0,d),f.P(b,y0,d),f.P(b,y1,.05),f.P(a,y1,.05)];const nn=[f.nx*.35,.93,f.nz*.35];const v=P.map((p,k)=>g.v(p[0],p[1],p[2],...nn,k%3?1:0,0,[L.stucco,0,1,1],cc));g.q(...v);const v2=P.map((p,k)=>g.v(p[0],p[1]-.01,p[2],-nn[0],-nn[1],-nn[2],k%3?1:0,0,[L.stucco,0,1,1],[cc[0]*.6,cc[1]*.6,cc[2]*.6]));g.q(v2[1],v2[0],v2[3],v2[2]);f.rect(a,y0-.18,b,y0,d,L.stucco,cc);}}}
    this.shops.push({x:F.o[0]+F.tx*(u0+w/2),z:F.o[2]+F.tz*(u0+w/2),nx:F.nx,nz:F.nz,w,id,h:F.o[1]+gh+1.03,k:SHOPS[id][5]});return q;}
  gable(o,y,ang,rise,ly,c,ov=.35,wl,wc){ // pitched roof over an (approximately) rectangular plan
    const F=o.F;if(F.length!==4)return this.flat(o,y,ly,c);const A=F[0],B=F[1];const along=(A.l>=B.l)!==(ang===1);const f=along?A:B,g=this.g0;const L2=f.l,D=along?B.l:A.l;/* origin at f left, T along, -N deep */const P=(u,d,h)=>[f.x+f.tx*u-f.nx*d,y+h,f.z+f.tz*u-f.nz*d];const m=o.asym??.5;const rd=D*m;
    const quad=(p,n,uv)=>{const v=p.map((q,i)=>g.v(...q,...n,uv[i][0],uv[i][1],[ly,0,1,1],c));g.q(...v);};const s1=Math.hypot(rd+ov,rise),s2=Math.hypot(D-rd+ov,rise);const h0=-ov*rise/rd,h1=-ov*rise/(D-rd);
    const n1=[f.nx*rise/s1,rd/s1,f.nz*rise/s1],n2=[-f.nx*rise/s2,(D-rd)/s2,-f.nz*rise/s2];const e=ov*.7;
    quad([P(-e,-ov,h0),P(L2+e,-ov,h0),P(L2+e,rd,rise),P(-e,rd,rise)],n1,[[0,0],[L2,0],[L2,s1],[0,s1]]);quad([P(L2+e,D+ov,h1),P(-e,D+ov,h1),P(-e,rd,rise),P(L2+e,rd,rise)],n2,[[0,0],[L2,0],[L2,s2],[0,s2]]);
    // thickness: eaves fascia + soffit + verge
    const t=.16,dk=[c[0]*.55,c[1]*.55,c[2]*.55];const qd=(p,n)=>{const v=p.map((q,i)=>g.v(...q,...n,[0,1,1,0][i],[0,0,t,t][i],[L.stucco,0,1,1],dk));g.q(...v);};
    qd([P(-e,-ov,h0-t),P(L2+e,-ov,h0-t),P(L2+e,-ov,h0),P(-e,-ov,h0)],[f.nx,0,f.nz]);qd([P(L2+e,D+ov,h1-t),P(-e,D+ov,h1-t),P(-e,D+ov,h1),P(L2+e,D+ov,h1)],[-f.nx,0,-f.nz]);
    for(const[u,s]of[[-e,-1],[L2+e,1]]){const N=[f.tx*s,0,f.tz*s];const a=[P(u,-ov,h0-t),P(u,rd,rise-t),P(u,rd,rise),P(u,-ov,h0)],b=[P(u,rd,rise-t),P(u,D+ov,h1-t),P(u,D+ov,h1),P(u,rd,rise)];if(s>0){qd(a,N);qd(b,N);}else{qd(a.slice().reverse(),N);qd(b.slice().reverse(),N);}}
    quad([P(L2+e,-ov,h0-t),P(-e,-ov,h0-t),P(-e,rd,rise-t),P(L2+e,rd,rise-t)],[-n1[0],-n1[1],-n1[2]],[[0,0],[1,0],[1,1],[0,1]]);quad([P(-e,D+ov,h1-t),P(L2+e,D+ov,h1-t),P(L2+e,rd,rise-t),P(-e,rd,rise-t)],[-n2[0],-n2[1],-n2[2]],[[0,0],[1,0],[1,1],[0,1]]);
    // gable walls with a small attic window
    for(const u of[0,L2]){const s=u?1:-1,N=[f.tx*s,0,f.tz*s];const a=P(u,0,0),b=P(u,D,0),k=P(u,rd,rise-.02);const v=[[a,0,0],[b,D,0],[k,rd,rise]].map(q=>g.v(...q[0],...N,q[1],q[2]+y,[wl,0,1,1],wc));s>0?g.i.push(v[0],v[1],v[2]):g.i.push(v[1],v[0],v[2]);}
  }
  // ---- café-street mixed use house (1F shop, 2–4F homes)
  house(o){const r=this.r,F=o.F;const ST=r.p([
      {m:L.granite,c:[1.02,1,.98],a:L.wood,ac:[1.5,1.15,.9],b:L.darkstone,bc:[1.6,1.6,1.6],f:[.16,.16,.17],s:[.24,.24,.25]},{m:L.granite,c:[.86,.85,.84],a:L.redbrick,ac:[1.25,1.1,1.1],b:L.darkstone,bc:[1.3,1.3,1.35],f:[.12,.12,.13],s:[.20,.20,.21]},
      {m:L.concrete,c:[1.02,1.02,1.02],a:L.granite,ac:[1.22,1.02,.74],b:L.concrete,bc:[.7,.7,.7],f:[.36,.38,.40],s:[.30,.31,.32]},{m:L.stucco,c:[.98,.97,.94],a:L.greybrick,ac:[1.1,.95,.86],b:L.granite,bc:[.55,.53,.52],f:[.12,.12,.13],s:[.35,.34,.33]},
      {m:L.greybrick,c:[1.18,1.12,1.05],a:L.seam,ac:[.9,.9,.95],b:L.darkstone,bc:[1.5,1.5,1.5],f:[.1,.1,.11],s:[.18,.18,.19]},{m:L.redbrick,c:[1.12,1.1,1.1],a:L.stucco,ac:[.94,.92,.88],b:L.darkstone,bc:[1.8,1.7,1.6],f:[.14,.13,.13],s:[.60,.58,.54]},
      {m:L.granite,c:[.98,.98,.98],a:L.stucco,ac:[.62,.05,.05],b:L.granite,bc:[.5,.5,.52],f:[.12,.12,.13],s:[.55,.06,.06]},{m:L.stucco,c:[.80,.78,.74],a:L.wood,ac:[1.2,.95,.75],b:L.stucco,bc:[.32,.31,.31],f:[.12,.12,.13],s:[.22,.21,.2]}]);
    const G=3.75,h=2.95,n=o.b.f-1,by=o.by;const fr=F.reduce((a,b)=>b.rd<a.rd?b:a);const over=r.f()<.55?.65:0;const pitch=r.f()<.72;const top=by+G+n*h;
    const isShop=f=>f===fr||(f.rd<11&&f.l>6&&f!==fr);
    for(const f of o.Fs){const front=f===fr,sh=isShop(f)&&f.l>4;const g=this.face(f,by);
      if(sh){const door=front?1.5:0;const ws=[];const a=front?door+.35:.5,b=f.l-.4;const split=(b-a>8.5&&r.f()<.6)||(b-a>5.4&&f.sq.length>1);if(split){const m=(a+b)/2;ws.push(this.shop(g,a,m-.15,G,ST.b,ST.bc,front?'cr':'crs'),this.shop(g,m+.15,b,G,ST.b,ST.bc,'crs'));}else ws.push(this.shop(g,a,b,G,ST.b,ST.bc,front?'cccr':'crs'));if(front)ws.push({u:.35,v:.14,w:1.1,h:2.3,c:[.12,.12,.13],t:4,s:.05});g.wall(0,G,ws,ST.b,ST.bc,.22);if(f.sq.length)this.blade({...f,x:f.x+f.nx*(front?over:0),z:f.z+f.nz*(front?over:0)},by+G+.25,f.sq.splice(0,3));}
      else{const ws=[];if(f.l>7&&r.f()<.5)ws.push(this.win(f.l*.5,1.5,1.2,.7,ST.f));g.wall(0,G,ws,ST.b,ST.bc);if(r.f()<.7)this.ac(g,f.l*.2,.2);}
      // upper storeys
      const d=front?over:0;const U2=this.face(f,by+G,d);if(front&&over){U2.cap(0,0,f.l,-over,0,false,L.wood,[.9,.75,.62]);U2.side(0,0,n*h,-over,0,false,ST.m,ST.c);U2.side(f.l,0,n*h,-over,0,true,ST.m,ST.c);U2.cap(n*h,0,f.l,-over,0,true,ST.m,ST.c);}
      const long=f.l>5.5;const strip=front&&f.l>7?{u:f.l*r.p([.12,.62,.40]),w:1.55}:null;const bays=long?Math.max(2,Math.round((f.l-1)/3.3)):(f.l>3?1:0);const wB=front?r.p([1.8,2.1,2.4]):r.p([1.0,1.3,1.6]),hB=front?1.55:1.25;const door=front&&r.f()<.5;const ju=r.f()<.6;
      for(let k=0;k<n;k++){const ws=[];for(let i=0;i<bays;i++){const cu=(i+.5)*f.l/bays;if(strip&&Math.abs(cu-strip.u-strip.w/2)<wB/2+strip.w/2+.1)continue;if(!front&&(i+k*0+Math.round(f.mx))%4===3)continue;const tall=door&&i%2===0;ws.push(this.win(cu-wB/2,tall?.25:.95,wB,tall?2.25:hB,ST.f));}
        if(strip)ws.push(this.win(strip.u+.5,.7,.55,1.7,ST.f));
        U2.wall(k*h,(k+1)*h,ws.map(q=>({...q,v:q.v+k*h})),ST.m,ST.c,.14);
        for(const q of ws){if(strip&&q.w<.6)continue;const Q={...q,v:q.v+k*h};if(q.h>2||(ju&&front))this.rail(U2,Q);else this.sill(new Face(this.g1,...U2.o,f.tx,f.tz,f.l),Q,ST.s);}
        if(front||f.rd<9){const b=new Face(this.g1,...U2.o,f.tx,f.tz,f.l);if(o.band??(o.band=r.f()<.4))b.box(0,k*h-.08,f.l,k*h+.08,-.01,.06,L.stucco,ST.s);}}
      if(strip){const s=new Face(this.g0,...U2.o,f.tx,f.tz,f.l);const a=strip.u,b=a+strip.w,H=n*h+(pitch?-.1:.5);const sd=.16;s.rect(a,0,a+.5,H,sd,ST.a,ST.ac);s.rect(a+1.05,0,b,H,sd,ST.a,ST.ac);for(let k=0;k<n;k++){s.rect(a+.5,k*h,a+1.05,k*h+.7,sd,ST.a,ST.ac);s.rect(a+.5,k*h+2.4,a+1.05,(k+1)*h,sd,ST.a,ST.ac);}if(H>n*h)s.rect(a+.5,n*h,a+1.05,H,sd,ST.a,ST.ac);s.side(a,0,H,0,sd,false,ST.a,ST.ac);s.side(b,0,H,0,sd,true,ST.a,ST.ac);s.cap(H,a,b,-.2,sd,true,ST.a,ST.ac);s.cap(0,a,b,0,sd,false,ST.a,ST.ac);}
      if(!front){this.pipe(U2,f.l*.92,-G,n*h,[.30,.30,.31]);if(r.f()<.6&&f.l>4)this.ac(U2,f.l*.45,h*r.i(n)+.15);if(r.f()<.4)this.pipe(U2,f.l*.08,-G+.5,n*h-.5,[.72,.62,.15]);}
    }
    if(pitch){o.asym=r.p([.5,.5,.32,.68]);this.gable(o,top,r.i(2),r.r(1.5,2.4),L.seam,r.p([[1,1,1],[.7,.72,.76],[1.15,1.05,.95],[.55,.55,.57]]),.32,ST.m,ST.c);if(over){}
      return top+2.4;}
    this.flat(o,top,L.stucco,r.p([[.30,.42,.34],[.50,.50,.48],[.42,.42,.40]]));this.parapet(o,top-.02,1.0,ST.m,ST.c,ST.s);this.roofBits(o,top,true);return top+1;}
  roofBits(o,y,small){const P=o.b.p,inp=(x,z)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++)if((P[i][1]>z)!==(P[j][1]>z)&&x<(P[j][0]-P[i][0])*(z-P[i][1])/(P[j][1]-P[i][1])+P[i][0])c=!c;return c;};const hb=(g,x,y,z,W,...a)=>{const d=W*.5+.35;if(inp(x+d,z)&&inp(x-d,z)&&inp(x,z+d)&&inp(x,z-d))hbox(g,x,y,z,W,...a);};const r=this.r,g=this.g0,f=o.F[0],a=Math.atan2(f.tz,f.tx);const b=o.b.p;let w=0;for(const q of o.F)w=Math.max(w,q.l);const k=Math.min(3.4,w*.3);hb(g,o.cx+r.r(-1,1),y,o.cz+r.r(-1,1),k,2.5,k*.85,a,L.stucco,[.82,.80,.76]);if(r.f()<.7)hb(this.g1,o.cx+f.tx*w*.26,y,o.cz+f.tz*w*.26,1.4,1.3,1.4,a,L.stucco,r.p([[.85,.72,.18],[.25,.45,.72],[.75,.76,.77]]));for(let i=0;i<(small?2:5);i++)hb(this.g1,o.cx+r.r(-.3,.3)*w,y,o.cz+r.r(-.2,.2)*w*.6,.95,.8,.4,a,L.stucco,[.92,.92,.90]);}
  // ---- brick walk-up
  villa(o){const r=this.r,F=o.F,by=o.by,h=2.85,n=o.b.f;const m=r.p([{m:L.redbrick,c:[1.05,1,1]},{m:L.redbrick,c:[1.25,1.1,1]},{m:L.redbrick,c:[.85,.82,.82]},{m:L.greybrick,c:[1.1,1.05,.98]},{m:L.stucco,c:[.86,.82,.74]},{m:L.granite,c:[.94,.92,.9]}]);const fr=F.reduce((a,b)=>b.rd<a.rd?b:a);const comm=(r.f()<.34&&fr.l>6)||!!o.b.s;const f0=r.p([[.75,.75,.74],[.20,.20,.21],[.62,.60,.55]]);const G=comm?3.4:h;const H=by+G+(n-1)*h;
    for(const f of o.Fs){const g=this.face(f,by);const bays=f.l>3?Math.max(1,Math.round(f.l/3.4)):0;const front=f===fr;const w=front?1.7:1.2;
      for(let k=0;k<n;k++){const y0=k?G+(k-1)*h:0,y1=k?y0+h:G;const ws=[];if(!k&&front&&comm){const c=r.f()<.5;const nk=Math.max(1,Math.min(f.sq.length,Math.floor((f.l-2.1)/2.6)));for(let q=0;q<nk;q++){const a=.4+(f.l-2.1)*q/nk;ws.push(this.shop(g,a+(q?.1:0),.4+(f.l-2.1)*(q+1)/nk-(q<nk-1?.1:0),G,m.m,m.c,'rs'));}if(f.sq.length)this.blade(f,by+G+.2,f.sq.splice(0,2));ws.push({u:f.l-1.45,v:.12,w:1.05,h:2.2,c:[.4,.4,.4],t:4,s:.05});}
        else for(let i=0;i<bays;i++){const cu=(i+.5)*f.l/bays;if(front&&!k&&i===bays-1){ws.push({u:cu-.6,v:.1,w:1.2,h:2.2,c:[.35,.35,.36],t:4,s:.05});continue;}if(!front&&(i*7+k*0+Math.round(f.mz))%3===0)continue;ws.push(this.win(cu-w/2,y0+.95,w,1.3,f0));}
        g.wall(y0,y1,ws,m.m,m.c,.10);for(const q of ws)if(q.t===1){this.sill(new Face(this.g1,...g.o,f.tx,f.tz,f.l),q,[.72,.70,.66]);if(k&&front&&r.f()<.35)this.rail(g,q,[.5,.5,.5]);if(r.f()<.16)this.ac(g,Math.min(q.u,f.l-1),q.v-.75);}
        if(k){const b=new Face(this.g1,...g.o,f.tx,f.tz,f.l);b.box(0,y0-.10,f.l,y0+.10,-.01,.03,L.concrete,[1.1,1.1,1.05]);}}
      if(!front){this.pipe(g,f.l*.12,.3,H-by,[.74,.66,.16]);this.pipe(g,f.l*.9,0,H-by,[.6,.6,.58]);}}
    this.flat(o,H,L.stucco,r.p([[.16,.40,.27],[.18,.44,.30],[.40,.42,.40],[.15,.36,.26]]));this.parapet(o,H-.02,.95,m.m,m.c,[.66,.65,.62]);this.roofBits(o,H,true);return H+1;}
  slab(o){const r=this.r,by=o.by,h=2.8,n=o.b.f;for(const f of o.F){const g=this.face(f,by);const long=f.l>14;for(let k=0;k<n;k++){const ws=[];if(long){const c=Math.floor(f.l/3.2);for(let i=0;i<c;i++)ws.push(this.win((i+.5)*f.l/c-1.1,k*h+.85,2.2,1.45,[.75,.75,.74]));}g.wall(k*h,(k+1)*h,ws,L.stucco,k===0?[.62,.56,.48]:[.90,.86,.78],.18);}}this.flat(o,by+n*h,L.stucco,[.17,.40,.28]);this.parapet(o,by+n*h,.9,L.stucco,[.9,.86,.78]);return by+n*h;}
  // ---- apartment tower
  apt(o){const r=this.r,F=o.F,by=o.by,h=2.85,n=o.b.f;const no=o.cz<-560?(o.cx<-250?100:300)+r.i(20)+1:o.cx>250?1100+r.i(9)+1:o.cx<-150&&o.cz<-150?(this.aptN++):200+r.i(12)+1;const pal=o.cz<-560&&o.cx<20?{a:[.93,.90,.84],b:[.70,.60,.50],c:[.46,.52,.56]}:o.cx>250?{a:[.94,.94,.93],b:[.45,.46,.48],c:[.20,.27,.36]}:{a:[.95,.93,.88],b:[.80,.70,.58],c:[.52,.40,.32]};
    let big=F.reduce((a,b)=>b.l>a.l?b:a);let lab=0;
    for(const f of F){const g=this.face(f,by);const s=f.nz;/* south-facing balconies */const bal=f.l>5&&s>.25;const c=f.l>3.4?Math.max(1,Math.round(f.l/(bal?4.2:3.6))):0;const blank=f.l>6&&f.l<14&&Math.abs(s)<.35;
      for(let k=0;k<n;k++){const y=k*h;const ws=[];if(!blank)for(let i=0;i<c;i++){const cu=(i+.5)*f.l/c;const w=bal?Math.min(3.5,f.l/c-.5):Math.min(1.7,f.l/c-.6);if(w>.5)ws.push(this.win(cu-w/2,y+(bal?.55:.95),w,bal?1.95:1.25,[.72,.73,.74]));}
        const cc=k<2?pal.b:(k===n-1?pal.c:pal.a);g.wall(y,y+h,ws,k<2?L.granite:L.stucco,cc,.12);}
      if(!blank&&f.l>3){const b=new Face(this.g1,...g.o,f.tx,f.tz,f.l);for(let k=2;k<n;k+=1)b.box(0,k*h-.05,f.l,k*h+.05,-.01,.035,L.stucco,[pal.a[0]*.86,pal.a[1]*.86,pal.a[2]*.86]);}
      if(blank){for(const x of[f.l*.2,f.l*.8-.25])g.rect(x,2*h,x+.25,n*h,.015,L.stucco,pal.c);
        if(lab<2){lab++;const s4=String(no);const dw=1.5,x0=f.l/2-dw*s4.length/2;const q=new Face(this.g0,...g.o,f.tx,f.tz,f.l);const R=cell(EX.num);for(let i=0;i<s4.length;i++){const dgt=+s4[i],a=R[0]+(R[2]-R[0])*dgt/10,b=a+(R[2]-R[0])/10;q.rect(x0+i*dw,n*h-6.2,x0+(i+1)*dw,n*h-2.6,.03,0,[1,1,1],2,.12,1,[a,R[1],b,R[3]]);}const A=cell(EX.apt);if(f.l>7)q.rect(f.l/2-2.6,n*h-8.0,f.l/2+2.6,n*h-6.7,.03,0,[1,1,1],2,.12,1,A);}}}
    const H=by+n*h;this.flat(o,H,L.stucco,[.40,.43,.40]);this.parapet(o,H,1.2,L.stucco,pal.c);const a=Math.atan2(big.tz,big.tx);hbox(this.g0,o.cx,H,o.cz,7.5,4.6,5.5,a,L.stucco,pal.a);hbox(this.g0,o.cx,H+4.6,o.cz,8.3,.35,6.3,a,L.stucco,pal.c);return H+5;}
  annex(o){return this.lab(o);}
  // ---- commercial block with stacked signs
  comm(o){const r=this.r,F=o.F,by=o.by,n=o.b.f;const h=3.7,G=4.3;const ST=r.p([{m:L.stucco,c:[.93,.93,.92],f:[.6,.62,.63]},{m:L.granite,c:[.98,.97,.95],f:[.2,.2,.21]},{m:L.granite,c:[.60,.60,.62],f:[.14,.14,.15]},{m:L.stucco,c:[.62,.60,.57],f:[.18,.18,.19]},{m:L.redbrick,c:[1.1,1,.95],f:[.16,.16,.17]},{m:L.greybrick,c:[1.05,1,.95],f:[.12,.12,.13]}]);const mode=r.i(4);const H=by+G+(n-1)*h;const gc=r.p([[.46,.62,.62],[.40,.56,.66],[.42,.50,.52]]);
    for(const f of o.Fs){const g=this.face(f,by);const st=f.rd<16&&f.l>5;
      if(st){const m=Math.max(1,Math.round(f.l/6.5),Math.min(f.sq.length,Math.floor(f.l/4))),ws=[];for(let i=0;i<m;i++)ws.push(this.shop(g,i*f.l/m+.2,(i+1)*f.l/m-.2,G,ST.m,ST.c,'crsso'));g.wall(0,G,ws,L.darkstone,[1.8,1.8,1.8],.2);}
      else g.wall(0,G,f.l>8?[this.win(1,1.2,2,1.2,ST.f)]:[],ST.m,ST.c);
      for(let k=1;k<n;k++){const y=G+(k-1)*h;const ws=[];const cw=mode===0&&st&&k<n-1;
        if(cw){const q={u:.6,v:y+.85,w:f.l-1.2,h:h-1.25};g.rect(0,y,f.l,q.v,0,ST.m,ST.c);g.rect(0,q.v+q.h,f.l,y+h,0,ST.m,ST.c);g.rect(0,q.v,.6,q.v+q.h,0,ST.m,ST.c);g.rect(f.l-.6,q.v,f.l,q.v+q.h,0,ST.m,ST.c);g.rect(.6,q.v,f.l-.6,q.v+q.h,-.1,0,[...gc,r.f()],5,1.5,q.h,[0,0,q.w,q.h*.999]);}
        else if(mode===3&&f.l>7){const c=Math.max(2,Math.round(f.l/3.1)),w=1.05;let u=0;for(let i=0;i<c;i++){const a=(i+.5)*f.l/c-w/2;g.rect(u,y,a,y+h,0,ST.m,ST.c);g.rect(a,y,a+w,y+h,-.16,0,[...gc,r.f()],5,w,h,[0,0,w,h*.999]);g.side(a,y,y+h,-.16,0,true,ST.m,ST.c);g.side(a+w,y,y+h,-.16,0,false,ST.m,ST.c);u=a+w;}g.rect(u,y,f.l,y+h,0,ST.m,ST.c);}
        else{const c=Math.max(1,Math.round(f.l/(mode===1?2.4:3.4)));const w=mode===1?1.25:Math.min(2.4,f.l/c-.7);if(f.l>3)for(let i=0;i<c;i++)ws.push(this.win((i+.5)*f.l/c-w/2,y+.95,w,1.7,ST.f));g.wall(y,y+h,ws,ST.m,ST.c,.16);}
        // tenant boards: the part of a Korean street everyone recognises
        if(st&&k<5){const m=Math.max(1,Math.round(f.l/7));for(let i=0;i<m;i++)if(r.f()<.78){const list=[];for(let j=NNAME;j<SHOPS.length;j++)if(SHOPS[j][5]==='o'||(k<3&&SHOPS[j][5]==='r'))list.push(j);const w=Math.min(5.4,f.l/m-.8);const nid=f.sq.length?f.sq.shift():this.uq(r.p(list),list,r);o.used.push(nid);this.shopSign(g,(i+.5)*f.l/m-w/2,y+.08,w,.72,nid,this.g1,.12);}}}
      if(st&&n>3&&(f.sq.length||r.f()<.7)){const ids=[...f.sq.splice(0),...new Set(o.used)].slice(0,Math.min(n-1,5));this.blade(f,by+G+.2,ids);}
      this.pipe(g,f.l-.3,0,H-by,[.5,.5,.5]);}
    this.flat(o,H,L.stucco,r.p([[.20,.42,.30],[.48,.48,.46]]));this.parapet(o,H-.02,1.25,ST.m,ST.c);this.roofBits(o,H,false);return H+1.2;}
  lab(o){const r=this.r,by=o.by,h=3.9,n=o.b.f;const c=r.p([[.86,.87,.88],[.42,.43,.45],[.76,.72,.66]]),gc=[.40,.55,.62];for(const f of o.F){const g=this.face(f,by);g.rect(0,0,f.l,.5,0,L.darkstone,[2,2,2]);for(let k=0;k<n;k++){const y=k*h+(k?0:.5);if(f.l>4){g.rect(0,k*h+1.15,f.l,k*h+3.1,-.0,0,[...gc,r.f()],5,1.4,1.95,[0,0,f.l,1.949]);g.rect(0,y,f.l,k*h+1.15,.06,L.seam,[c[0]*2.6,c[1]*2.6,c[2]*2.6]);g.rect(0,k*h+3.1,f.l,(k+1)*h,.06,L.seam,[c[0]*2.6,c[1]*2.6,c[2]*2.6]);g.cap(k*h+3.1,0,f.l,0,.06,false,L.stucco,c);g.cap(k*h+1.15,0,f.l,0,.06,true,L.stucco,c);}else g.rect(0,y,f.l,(k+1)*h,0,L.stucco,c);}}const H=by+n*h;this.flat(o,H,L.stucco,[.5,.5,.5]);this.parapet(o,H,1.1,L.stucco,c);this.roofBits(o,H,false);return H+1;}
  office(o){const r=this.r,by=o.by,n=o.b.f,h=3.9;const gc=r.p([[.34,.50,.60],[.38,.56,.60],[.30,.42,.52],[.44,.58,.62]]);const H=n*h;const s=r.f();for(const f of o.F){const g=this.face(f,by);g.rect(0,0,f.l,H,0,0,[...gc,s],5,1.5,h,[0,0,f.l,H]);if(f.l>8){for(const u of[0,f.l-.5])g.box(u,0,u+.5,H+1.5,-.1,.35,L.stucco,[.78,.79,.80]);g.box(0,4.2,f.l,4.8,-.1,1.2,L.stucco,[.75,.76,.77]);}g.rect(0,H,f.l,H+1.5,0,L.stucco,[.7,.71,.72]);}this.flat(o,by+H+.2,L.stucco,[.45,.45,.45]);this.roofBits(o,by+H+.2,false);if(o.F.reduce((a,b)=>a+b.l,0)>90)this.glow(o.cx,o.cz+30,20,.3);return by+H+1.5;}
  school(o){const by=o.by,h=3.6,n=o.b.f;for(const f of o.F){const g=this.face(f,by);const c=f.l>5?Math.round(f.l/3.6):0;for(let k=0;k<n;k++){const ws=[];for(let i=0;i<c;i++)ws.push(this.win((i+.5)*f.l/c-1.3,k*h+.95,2.6,1.75,[.85,.85,.84]));g.wall(k*h,(k+1)*h,ws,k?L.stucco:L.redbrick,k?[[.95,.86,.62],[.93,.92,.88],[.72,.82,.80]][k%3]:[1.1,1,1],.2);}}const H=by+n*h;this.flat(o,H,L.stucco,[.2,.42,.3]);this.parapet(o,H,1.1,L.stucco,[.93,.92,.88]);const f=o.F.reduce((a,b)=>b.l>a.l?b:a);const g=this.face(f,by);if(f.l>16)this.shopSign(g,f.l/2-4,n*h+.05,8,2,EX.school,this.g0,.1,.3);return H;}
  fire(o){const by=o.by,h=4.2,n=3;const fr=o.F.reduce((a,b)=>b.rd<a.rd?b:a);for(const f of o.F){const g=this.face(f,by);if(f===fr||f.l>9){const m=Math.max(2,Math.floor(f.l/4.4));const ws=[];g.wall(0,h,[],L.stucco,[.72,.10,.08]);for(let i=0;i<m;i++){const u=i*f.l/m+.35,w=f.l/m-.7;g.box(u-.1,0,u+w+.1,3.75,0,.06,L.stucco,[.85,.85,.84]);for(let k=0;k<7;k++)g.box(u,.05+k*.5,u+w,.52+k*.5,.05,.09,L.stucco,[.78,.80,.81]);g.rect(u+w*.12,1.62,u+w*.88,1.98,.10,0,[.3,.3,.3,.4],1,w*.76,.36,[0,0,1,1]);}this.shopSign(g,f.l/2-3.2,h+.05,6.4,1.5,EX.fire,this.g0,.15,.9);}else g.rect(0,0,f.l,h,0,L.stucco,[.75,.10,.08]);for(let k=1;k<n;k++){const c=Math.max(1,Math.round(f.l/3.2)),ws=[];for(let i=0;i<c;i++)ws.push(this.win((i+.5)*f.l/c-1,h+(k-1)*3.4+1.75*(k===1?1:.6),2,1.3));g.wall(h+(k-1)*3.4,h+k*3.4,ws,L.stucco,[.93,.92,.90],.15);}}const H=by+h+6.8;this.flat(o,H,L.stucco,[.4,.42,.42]);this.parapet(o,H,1,L.stucco,[.93,.92,.9]);this.roofBits(o,H,true);return H+1;}
  police(o){ // 인덕원지구대: grey panel box under a dark metal crown, as in the 2018 street view
    const by=o.by,H=by+7.3,c0=[.80,.81,.82],c1=[.62,.63,.65];for(const f of o.F){const g=this.face(f,by),d=new Face(this.g1,...g.o,f.tx,f.tz,f.l);const north=f.nz<-.8&&f.l>9,east=f.nx>.8&&f.l>7;g.rect(0,0,f.l,.35,0,L.darkstone,[1.7,1.7,1.7]);
      const lo=[],hi=[];if(north){lo.push(this.win(f.l*.12,1.35,3.4,.75,[.12,.12,.13]));hi.push(this.win(f.l*.14,4.05,1.5,1.05,[.12,.12,.13]),this.win(f.l*.72,4.05,1.3,1.05,[.12,.12,.13]));}else if(f.l>5){const n=Math.floor(f.l/3);for(let i=0;i<n;i++){if(east&&i===n-1)lo.push({u:(i+.5)*f.l/n-1.1,v:.40,w:2.2,h:2.3,c:[.15,.18,.3],t:4,s:.3});else lo.push(this.win((i+.5)*f.l/n-.8,1.2,1.6,1.2,[.14,.14,.15]));hi.push(this.win((i+.5)*f.l/n-.8,4.05,1.6,1.1,[.14,.14,.15]));}}
      g.wall(.35,3.3,lo,L.granite,c0,.14);g.wall(3.3,5.6,hi,L.granite,c1,.14);g.rect(0,5.6,f.l,7.3,.05,L.seam,[.62,.62,.68]);g.cap(5.6,0,f.l,0,.05,false,L.seam,[.6,.6,.65]);
      if(north){this.shopSign(d,f.l/2-3.1,2.45,6.2,1.45,EX.police,this.g1,.16,1);}if(east){const u=(Math.floor(f.l/3)-.5)*f.l/Math.floor(f.l/3);d.box(u-1.6,2.95,u+1.6,3.2,0,1.5,L.stucco,[.05,.16,.42]);this.shopSign(d,u-1.6,3.25,3.2,.78,EX.police,this.g1,.2,1);}}
    this.flat(o,H-.35,L.stucco,[.5,.52,.5]);this.parapet(o,H-.4,.55,L.seam,[.62,.62,.68],[.3,.3,.32]);this.glow(-247,30,9,.6);return H+.2;}
  factory(o){const r=this.r,by=o.by,H=r.r(8,12);const c=r.p([[2.6,2.65,2.7],[1.8,2.0,2.3],[2.7,2.6,2.4]]);for(const f of o.F){const g=this.face(f,by);g.rect(0,0,f.l,1.2,0,L.concrete,[.9,.9,.9]);g.rect(0,1.2,f.l,H-2.4,0,L.seam,c);g.rect(0,H-2.4,f.l,H-1.2,0,0,[.5,.6,.65,.3],5,2.4,1.2,[0,0,f.l,1.199]);g.rect(0,H-1.2,f.l,H,0,L.seam,c);g.box(-.05,H-.3,f.l+.05,H,-.1,.1,L.stucco,[.2,.35,.5]);if(f.l>14)g.rect(f.l*.4,0,f.l*.4+4.5,4.6,.05,L.seam,[1.2,1.25,1.3]);}this.flat(o,by+H,L.seam,[2.2,2.2,2.2]);this.roofBits(o,by+H,false);return by+H;}
  vinyl(o){const f=o.F.reduce((a,b)=>b.l>a.l?b:a);const g=this.g0,w=o.F.find(q=>q!==f&&Math.abs(q.l-f.l)>2)?.l||7,n=9,y=this.hAt(o.cx,o.cz);const c=[.92,.94,.95];const P=(u,k)=>{const a=k/n*Math.PI;const d=w/2-Math.cos(a)*w/2;return[[f.x+f.tx*u-f.nx*d,y+Math.sin(a)**.75*2.9,f.z+f.tz*u-f.nz*d],[f.nx*Math.cos(a),Math.sin(a),f.nz*Math.cos(a)]];};for(let k=0;k<n;k++){const a=P(0,k),b=P(f.l,k),d=P(f.l,k+1),e=P(0,k+1);const v=[a,b,d,e].map((q,i)=>g.v(...q[0],...q[1],[0,f.l,f.l,0][i],k+(i>1?1:0),[L.stucco,0,1,1],c));g.q(...v);}for(const u of[0,f.l]){const s=u?1:-1,id=[];for(let k=0;k<=n;k++)id.push(g.v(...P(u,k)[0],f.tx*s,0,f.tz*s,k,0,[L.stucco,0,1,1],[.85,.87,.88]));for(let k=1;k<n;k++)s>0?g.i.push(id[0],id[k+1],id[k]):g.i.push(id[0],id[k],id[k+1]);}return y+2.9;}
  back(o){const r=this.r,n=o.b.f,H=n*3;const c=n>9?r.p([[.92,.90,.86],[.88,.86,.82],[.84,.86,.88]]):r.p([[.62,.30,.22],[.80,.76,.68],[.66,.64,.62],[.55,.27,.2]]);const s=r.f();for(const f of o.F){const g=this.face(f,o.by);g.rect(0,0,f.l,H,0,9,[...c,s],6,n>9?4:3,1,[0,0,f.l,H]);g.rect(0,H,f.l,H+1,0,L.stucco,c);}this.flat(o,o.by+H+.5,L.stucco,n>9?[.45,.45,.45]:[.17,.38,.27]);if(n>9)hbox(this.g0,o.cx,o.by+H,o.cz,7,4,6,Math.atan2(o.F[0].tz,o.F[0].tx),L.stucco,c);return o.by+H;}
  finish(){const t=this.lampT=new THREE.CanvasTexture(this.lampC);t.flipY=false;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;U.uLamp.value=t;}
  update(cam){for(const c of this.chunks)c.m.visible=c.s.center.distanceTo(cam)<c.s.radius+(this.q.detail||150);}
}
