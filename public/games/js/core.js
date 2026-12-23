// 렌더링 코어: 공용 유니폼, 재질 패치, 계단식 그림자, 하늘/시간/날씨, 후처리
import * as THREE from 'three';
const C=(r,g,b)=>new THREE.Color(r,g,b);
export const U={
  uAlb:{value:null},uNrm:{value:null},uAO:{value:null},uLamp:{value:null},uGrid:{value:new THREE.Vector4()},
  uNight:{value:0},uWet:{value:0},uTime:{value:0},uRain:{value:0},
  uSun:{value:new THREE.Vector3(0,1,0)},uSunC:{value:C(1,1,1)},uZen:{value:C(.2,.4,.8)},uHor:{value:C(.7,.8,.9)},uGlow:{value:C(1,.7,.4)},uFogD:{value:.0008},uCloud:{value:.45},
  uSnowF:{value:.3},uWin:{value:0},uCam:{value:new THREE.Vector3()},uStars:{value:0},uMoon:{value:new THREE.Vector3(0,1,0)}
};
export const SKYFN=`
uniform vec3 uSun,uSunC,uZen,uHor,uGlow;
vec3 skyBase(vec3 d){float y=max(d.y,0.);float t=exp(-y*4.6);t=mix(t,1.,exp(-y*22.)*.35);vec3 c=mix(uZen,uHor,t);float s=max(dot(d,uSun),0.);float low=exp(-y*3.2);
 c+=uGlow*(pow(s,6.)*.38*low+pow(s,48.)*.42+pow(s,2.)*.10*low);return c;}
`;
// ---------------- cascaded shadow: three directional lights, only the first one shades
const chunk=THREE.ShaderChunk.lights_fragment_begin;
{const a=chunk.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'),e=chunk.indexOf('#pragma unroll_loop_end',a),b=chunk.indexOf('#endif',e)+6;
 THREE.ShaderChunk.lights_fragment_begin=chunk.slice(0,a)+`
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  DirectionalLight directionalLight=directionalLights[0];
  getDirectionalLightInfo( directionalLight, directLight );
  float sunVis=1.;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  if(receiveShadow){ float sh=1.; bool done=false;
    #define CASC(i) if(!done){ vec4 q=vDirectionalShadowCoord[i]; vec3 e=abs(q.xyz/q.w*2.-1.); float m=max(e.x,e.y); if(m<.985&&e.z<1.){ float v=getShadow(directionalShadowMap[i],directionalLightShadows[i].shadowMapSize,1.,directionalLightShadows[i].shadowBias,directionalLightShadows[i].shadowRadius,q); float f=smoothstep(.985,.86,m); sh=pend<1.?mix(v,sh,pend):v; pend=pend<1.?1.:f; done=f>=1.; if(pend>=1.)done=true; } }
    float pend=1.; 
    #if NUM_DIR_LIGHT_SHADOWS > 2
    { vec4 q0=vDirectionalShadowCoord[0],q1=vDirectionalShadowCoord[1],q2=vDirectionalShadowCoord[2];
      vec3 e0=abs(q0.xyz/q0.w*2.-1.),e1=abs(q1.xyz/q1.w*2.-1.),e2=abs(q2.xyz/q2.w*2.-1.);
      float w0=smoothstep(.98,.82,max(e0.x,e0.y))*step(e0.z,1.),w1=smoothstep(.98,.86,max(e1.x,e1.y))*step(e1.z,1.),w2=smoothstep(.98,.80,max(e2.x,e2.y))*step(e2.z,1.);
      sh=1.;
      if(w1<1.&&w2>0.)sh=mix(1.,getShadow(directionalShadowMap[2],directionalLightShadows[2].shadowMapSize,1.,directionalLightShadows[2].shadowBias,1.,q2),w2);
      if(w0<1.&&w1>0.)sh=mix(sh,getShadow(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,1.,directionalLightShadows[1].shadowBias,1.,q1),w1);
      if(w0>0.)sh=mix(sh,getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,1.,directionalLightShadows[0].shadowBias,1.6,q0),w0); }
    #elif NUM_DIR_LIGHT_SHADOWS > 1
    { vec4 q0=vDirectionalShadowCoord[0],q1=vDirectionalShadowCoord[1];
      vec3 e0=abs(q0.xyz/q0.w*2.-1.),e1=abs(q1.xyz/q1.w*2.-1.);
      float w0=smoothstep(.98,.82,max(e0.x,e0.y))*step(e0.z,1.),w1=smoothstep(.98,.86,max(e1.x,e1.y))*step(e1.z,1.);
      sh=1.;
      if(w0<1.&&w1>0.)sh=mix(1.,getShadow(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,1.,directionalLightShadows[1].shadowBias,1.,q1),w1);
      if(w0>0.)sh=mix(sh,getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,1.,directionalLightShadows[0].shadowBias,1.4,q0),w0); }
    #endif
    directLight.color*=sh; sunVis=sh; }
  #endif
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
`+chunk.slice(b);
 THREE.ShaderChunk.lights_fragment_begin=THREE.ShaderChunk.lights_fragment_begin.replace(/#define CASC[^\n]*\n/,'');}
const PARS=`
varying vec3 vW;varying vec3 vNW;
uniform highp sampler2DArray uAlb,uNrm;uniform sampler2D uAO,uLamp;uniform vec4 uGrid;uniform float uNight,uWet,uTime,uRain,uFogD,uWin;uniform vec3 uCam;
${SKYFN}
float hh1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float hh1(vec3 p){return hh1(p.xy+p.z*17.13);}
float vns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh1(i),hh1(i+vec2(1,0)),f.x),mix(hh1(i+vec2(0,1)),hh1(i+1.),f.x),f.y);}
vec3 snowC(vec2 q){return vec3(.74,.785,.84)*(.92+.14*vns(q*.7)+.06*vns(q*9.));}
vec2 snowN(vec2 q){float a=vns(q*4.3)+.5*vns(q*13.);return vec2(a-vns(q*4.3+vec2(.45,0.))-.5*vns(q*13.+vec2(.45,0.)),a-vns(q*4.3+vec2(0.,.45))-.5*vns(q*13.+vec2(0.,.45)))*.55;}
vec4 tA(float l,vec2 u){vec4 c=texture(uAlb,vec3(u,l));c.rgb*=c.rgb;return c;}
vec4 tN(float l,vec2 u){return texture(uNrm,vec3(u,l));}
vec3 atmos(vec3 c,vec3 wp){vec3 v=wp-uCam;float d=length(v);v/=max(d,1e-3);float h=max(.5*(wp.y+uCam.y),0.);float o=uFogD*exp(-h*.006);float f=1.-exp(-pow(d*o,1.25));vec3 dir=normalize(vec3(v.x,max(v.y,.0)*.5+.015,v.z));vec3 s=skyBase(dir);return mix(c,s,f);}
vec3 lampLight(vec3 wp,vec3 n){vec4 l=texture2D(uLamp,(wp.xz-uGrid.xy)*uGrid.zw);float k=exp(-max(wp.y-4.5,0.)*.42);float up=.45+.55*max(n.y,0.);return (vec3(1.,.80,.58)*l.r*l.r*2.7*up*k+vec3(1.,.82,.64)*l.g*l.g*1.6*exp(-max(wp.y-2.5,0.)*.9))*uNight;}
`;
// opts: {pars,vpars,vert,albedo,emis,normal,lit,defs,unif}. albedo code sets diffuseColor, sR, sM, sAO ; normal code sets `normal`
export function patch(mat,o={}){
  mat.onBeforeCompile=s=>{
    for(const k in U)s.uniforms[k]=U[k];
    if(o.unif)for(const k in o.unif)s.uniforms[k]=o.unif[k];
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;varying vec3 vNW;uniform float uTime;uniform vec3 uCam;\n'+(o.vpars||''))
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+(o.vnorm||''))
      .replace('#include <begin_vertex>','#include <begin_vertex>\n'+(o.vert||''))
      .replace('#include <project_vertex>',`#include <project_vertex>
      {vec4 w4=vec4(transformed,1.);vec3 wn=objectNormal;
      #ifdef USE_BATCHING
      w4=batchingMatrix*w4;
      #endif
      #ifdef USE_INSTANCING
      w4=instanceMatrix*w4;wn=mat3(instanceMatrix)*wn;
      #endif
      vW=(modelMatrix*w4).xyz;vNW=normalize(mat3(modelMatrix)*wn);}
      ${o.vpost||''}`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+PARS+(o.pars||''))
      .replace('#include <map_fragment>',`float sR=roughness,sM=metalness,sAO=1.,sLamp=1.;vec3 sE=vec3(0.);
        #include <map_fragment>
        ${o.albedo||''}`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=sR;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=sM;')
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+(o.normal||''))
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        {vec3 nW=normalize(inverseTransformDirection(normal,viewMatrix));${o.emis||''}
        if(uNight>.001)totalEmissiveRadiance+=diffuseColor.rgb*(1.-sM*.8)*lampLight(vW,nW)*sLamp;}
        totalEmissiveRadiance+=sE;`)
      .replace('#include <aomap_fragment>',`#include <aomap_fragment>
        reflectedLight.indirectDiffuse*=sAO;reflectedLight.indirectSpecular*=mix(sAO,1.,.25);
        ${o.lit||''}`)
      .replace('#include <opaque_fragment>',`#include <opaque_fragment>
        gl_FragColor.rgb=atmos(gl_FragColor.rgb,vW);${o.post||''}`);
    if(o.matte)s.fragmentShader=s.fragmentShader.replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nif('+o.matte+'){material.specularColor*=.3;material.specularF90=.12;}');
    if(o.gloss)s.fragmentShader=s.fragmentShader.replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.specularColor=max(material.specularColor,vec3(.17)*'+o.gloss+');');
    if(o.hook)o.hook(s);
  };
  mat.customProgramCacheKey=()=>(o.key||'')+(o.albedo||'').length+'_'+(o.vert||'').length+(o.normal||'').length+(o.pars||'').length+(o.emis||'').length;
  return mat;
}
export const NORMAL_XZ=`{vec3 Nn=vec3(sNt.x,sNz,sNt.y);normal=normalize(mat3(viewMatrix)*normalize(mix(vNW,Nn,step(.8,vNW.y))));}`;
// ---------------- sky
const ELV=[ // sun elevation deg -> palette
 {e:-18,z:[.0065,.0092,.0185],h:[.030,.032,.043],g:[0,0,0],s:[0,0,0]},
 {e:-8,z:[.014,.021,.046],h:[.075,.066,.080],g:[.06,.03,.02],s:[0,0,0]},
 {e:-2,z:[.045,.075,.17],h:[.34,.22,.20],g:[.62,.24,.08],s:[0,0,0]},
 {e:2,z:[.090,.155,.33],h:[.60,.42,.33],g:[1.15,.48,.16],s:[1.7,.70,.24]},
 {e:8,z:[.17,.29,.52],h:[.82,.72,.62],g:[1.0,.56,.26],s:[3.0,1.90,1.10]},
 {e:18,z:[.18,.33,.62],h:[.84,.88,.90],g:[.60,.48,.33],s:[3.6,2.88,2.20]},
 {e:40,z:[.17,.34,.66],h:[.80,.90,.98],g:[.42,.40,.34],s:[3.9,3.4,2.85]}];
export class Sky{
  constructor(renderer,scene,q){
    this.r=renderer;this.scene=scene;this.q=q;this.t=15.6;this.cloud=.42;this.rain=0;this.wet=0;this.tc=.42;this.tr=0;this.last=-9;this.flash=0;
    const mk=(fbmO,disc)=>new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,depthTest:disc,toneMapped:false,uniforms:{uSun:U.uSun,uSunC:U.uSunC,uZen:U.uZen,uHor:U.uHor,uGlow:U.uGlow,uCloud:U.uCloud,uTime:U.uTime,uStars:U.uStars,uMoon:U.uMoon,uRain:U.uRain,uNight:U.uNight},
      vertexShader:`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
      fragmentShader:`varying vec3 vD;uniform float uCloud,uTime,uStars,uRain,uNight;uniform vec3 uMoon;${SKYFN}
      float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      float fb(vec2 p){float s=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<${fbmO};i++){s+=a*n(p);p=m*p;a*=.5;}return s;}
      void main(){vec3 d=normalize(vD);vec3 c=skyBase(d);
       ${disc?`if(uStars>.01&&d.y>0.){vec2 q=d.xz/(1.+d.y)*190.;vec2 i=floor(q);float r=h(i);vec2 f=fract(q)-.5-(vec2(h(i+3.),h(i+7.))-.5)*.7;c+=uStars*step(.965,r)*smoothstep(.16,.0,length(f))*(.3+1.2*h(i+1.))*vec3(.85,.9,1.);}
       float md=dot(d,uMoon);if(uNight>.05){vec3 mu=normalize(cross(uMoon,vec3(0,1,0)));vec2 mp=vec2(dot(d,mu),d.y-uMoon.y);float mk=smoothstep(.99985,.99991,md);c+=mk*uNight*vec3(1.15,1.1,.95)*(.72+.4*n(mp*260.));c+=uNight*vec3(.10,.12,.17)*pow(max(md,0.),380.);}
       float sd=dot(d,uSun);c+=uSunC*smoothstep(.99990,.99996,sd)*14.*(1.-uCloud*.6);`:''}
       if(d.y>.012){vec2 p=d.xz/(d.y+.10)*1.25+vec2(uTime*.0028,uTime*.0011);float w=fb(p*.9);float f=fb(p*1.7+w*1.1);float k=1.-uCloud*.86;float cv=smoothstep(k-.10,k+.22,f*.62+w*.52);
        float f2=fb(p*1.7+w*1.1+uSun.xz*.16);float lit=clamp(.62+(f-f2)*3.2,0.,1.4);float s=max(dot(d,uSun),0.);
        vec3 day=mix(uHor*.62+uZen*.30,uSunC*.21+uHor*.42,lit);day+=uGlow*pow(s,8.)*.7*(1.-cv*.7);day=mix(day,vec3(dot(day,vec3(.33)))*.62,uRain*.75);
        float ci=smoothstep(.52,.85,fb(vec2(p.x*.7+p.y*.4,p.y*2.4)*.8+9.))*.34*(1.-uRain);c=mix(c,uSunC*.17+uHor*.55,ci*smoothstep(.02,.25,d.y));
        c=mix(c,day,cv*smoothstep(.012,.15,d.y)*.94);}
       else c=mix(c,uHor*.42,smoothstep(.0,-.25,d.y));
       ${disc?'':'c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(1.05,1.,.95),.80);'}gl_FragColor=vec4(c,1.);
       ${disc?'#include <tonemapping_fragment>\n#include <colorspace_fragment>':''}}`});
    this.dome=new THREE.Mesh(new THREE.SphereGeometry(1,48,24),mk(5,true));this.dome.material.toneMapped=true;this.dome.frustumCulled=false;this.dome.renderOrder=-10;this.dome.scale.setScalar(3000);scene.add(this.dome);
    // environment: sky + suggestion of a street canyon so paint and glass have something to mirror
    this.env=new THREE.Scene();this.env.add(new THREE.Mesh(new THREE.SphereGeometry(80,32,16),mk(3,false)));
    this.eg=new THREE.MeshBasicMaterial({color:0x333333});const g=new THREE.Mesh(new THREE.CircleGeometry(70,24).rotateX(-Math.PI/2),this.eg);g.position.y=-3;this.env.add(g);
    this.eb=[0,1,2].map(()=>new THREE.MeshBasicMaterial());let s=5;const rn=()=>(s=(s*16807)%2147483647)/2147483647;
    for(let i=0;i<26;i++){const a=i/26*6.283+rn()*.1,d=26+rn()*20,hh=4+rn()*7;const b=new THREE.Mesh(new THREE.BoxGeometry(4+rn()*5,hh,3),this.eb[i%3]);b.position.set(Math.cos(a)*d,hh/2-3,Math.sin(a)*d);b.lookAt(0,b.position.y,0);this.env.add(b);}
    this.pm=new THREE.PMREMGenerator(renderer);this.rt=null;
    this.lights=[];const N=q.casc;const sz=[q.sm,q.sm,q.sm2||q.sm];this.R=N===3?[24,84,q.far||300]:[32,150];
    for(let i=0;i<N;i++){const l=new THREE.DirectionalLight(0xffffff,i?0:1);l.castShadow=true;l.shadow.mapSize.set(sz[i],sz[i]);const c=l.shadow.camera,R=this.R[i];c.left=c.bottom=-R;c.right=c.top=R;c.near=1;c.far=900;l.shadow.bias=-.00012-.00006*i;l.shadow.normalBias=[.018,.06,.22][i];l.shadow.autoUpdate=false;l.shadow.needsUpdate=true;scene.add(l,l.target);this.lights.push(l);}
    this.fr=0;this.light=new THREE.Vector3();this.cs=[];
  }
  set(t){this.t=((t%24)+24)%24;this.last=-9;}
  sunAt(t,o){const H=(t-12.45)/12*Math.PI,la=37.41*Math.PI/180,de=-23.4*Math.PI/180;const sy=Math.sin(la)*Math.sin(de)+Math.cos(la)*Math.cos(de)*Math.cos(H);const e=-Math.cos(de)*Math.sin(H),n=Math.cos(la)*Math.sin(de)-Math.sin(la)*Math.cos(de)*Math.cos(H);return o.set(e,sy,-n).normalize();}
  update(dt,focus,speed){
    this.t=(this.t+dt*speed)%24;const S=this.sunAt(this.t,U.uSun.value);const el=Math.asin(S.y)*57.3;
    this.cloud+=(this.tc-this.cloud)*Math.min(1,dt*.12);this.rain+=(this.tr-this.rain)*Math.min(1,dt*.15);this.wet=.5;
    U.uCloud.value=this.cloud;U.uRain.value=0;U.uSnowF.value=.22+.78*this.rain;U.uWet.value=Math.max(0,Math.min(1,this.wet));
    let i=0;while(i<ELV.length-2&&ELV[i+1].e<el)i++;const a=ELV[i],b=ELV[i+1],f=Math.min(1,Math.max(0,(el-a.e)/(b.e-a.e)));const mx=(k,o,m=1)=>o.setRGB(...a[k].map((v,j)=>(v+(b[k][j]-v)*f)*m));
    mx('z',U.uZen.value);mx('h',U.uHor.value);mx('g',U.uGlow.value);mx('s',U.uSunC.value);
    const ov=Math.max(0,(this.cloud-.6)/.4),r=this.rain;const gr=c=>{const l=c.r*.3+c.g*.5+c.b*.2;c.lerp(new THREE.Color(l*.95,l,l*1.06),ov*.8);};gr(U.uZen.value);gr(U.uHor.value);U.uZen.value.lerp(U.uHor.value,ov*.5);U.uHor.value.multiplyScalar(1-r*.30);U.uZen.value.multiplyScalar(1-r*.25);U.uGlow.value.multiplyScalar(1-ov*.92);U.uSunC.value.multiplyScalar((1-ov*.90)*(1-r*.5));
    const night=THREE.MathUtils.smoothstep(-el,-3.5,5);U.uNight.value=Math.max(night,r*.25*(1-night));U.uStars.value=THREE.MathUtils.smoothstep(-el,6,14)*(1-this.cloud*.8);U.uWin.value=THREE.MathUtils.smoothstep(-el,-7,4);
    U.uMoon.value.set(-.42,.55,.72).normalize();U.uFogD.value=(.00030+.0005*ov+.0014*r)*(1+night*.25)+.0004*r;
    // key light: sun, or moon after dusk
    const moon=el<-3;const L=this.light.copy(moon?U.uMoon.value:S);if(!moon&&L.y<.06){L.y=.06;L.normalize();}
    const k=this.lights[0];if(moon){const m=THREE.MathUtils.smoothstep(-el,3,9)*.30*(1-ov*.8);k.color.setRGB(.56,.72,1);k.intensity=m*1.7;}else{const c=U.uSunC.value,m=Math.max(c.r,c.g,c.b,1e-4);k.color.setRGB(c.r/m,c.g/m,c.b/m);k.intensity=m*THREE.MathUtils.smoothstep(el,-3,1.5);}
    if(this.flash>0){this.flash-=dt*3;k.intensity+=Math.max(0,this.flash)*3;}
    // cascades (texel-snapped)
    this.fr++;const up=Math.abs(L.y)>.99?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0);const rx=new THREE.Vector3().crossVectors(up,L).normalize(),ry=new THREE.Vector3().crossVectors(L,rx);
    this.lights.forEach((l,i)=>{const R=this.R[i],tx=2*R/l.shadow.mapSize.x;const need=i===0||(i===1?(this.fr%2===0):(this.fr%24===0))||!this.cs[i]||this.force;if(!need)return;
      const fx=focus.dot(rx),fy=focus.dot(ry),fz=focus.dot(L);const p=new THREE.Vector3().addScaledVector(rx,Math.round(fx/tx)*tx).addScaledVector(ry,Math.round(fy/tx)*tx).addScaledVector(L,fz);
      l.target.position.copy(p);l.position.copy(p).addScaledVector(L,420);l.updateMatrixWorld();l.target.updateMatrixWorld();l.shadow.needsUpdate=true;this.cs[i]=1;});this.force=false;
    this.dome.position.copy(U.uCam.value);
    // refresh reflections when light has changed enough
    if(Math.abs(this.t-this.last)>.12||this.last<0||Math.abs((this.lc??9)-this.cloud-this.rain)>.06){this.last=this.t;this.lc=this.cloud+this.rain;this.bakeEnv();}
  }
  bakeEnv(){const h=U.uHor.value,s=U.uSunC.value,z=U.uZen.value,n=U.uNight.value;const sy=Math.max(U.uSun.value.y,0);this.eg.color.setRGB(.40*(h.r*.7+z.r*.6+s.r*sy*.55)+.030*n,.41*(h.g*.7+z.g*.6+s.g*sy*.55)+.022*n,.43*(h.b*.7+z.b*.6+s.b*sy*.55)+.006*n);
    this.eb.forEach((m,i)=>{const k=[.34,.24,.42][i];m.color.setRGB(k*(h.r*.55+z.r*.4+s.r*.10)+.05*n,k*(h.g*.55+z.g*.4+s.g*.10)+.032*n,k*(h.b*.55+z.b*.4+s.b*.10)+.016*n);});
    const o=this.rt,t=this.r.getRenderTarget();this.rt=this.pm.fromScene(this.env,.0,.1,200);this.r.setRenderTarget(t);this.scene.environment=this.rt.texture;this.scene.environmentIntensity=1.12+.33*(1-U.uNight.value);if(o)o.dispose();}
}
// ---------------- post: bloom + depth-only AO + grade (own chain keeps it to a few cheap passes)
export class Post{
  constructor(r,q){this.r=r;this.q=q;const o={type:THREE.HalfFloatType,depthBuffer:true,samples:q.msaa};this.rt=new THREE.WebGLRenderTarget(4,4,o);this.rt.depthTexture=new THREE.DepthTexture(4,4,THREE.UnsignedIntType);
    const h={type:THREE.HalfFloatType,depthBuffer:false};this.b=[0,1,2,3,4].map(()=>[new THREE.WebGLRenderTarget(4,4,h),new THREE.WebGLRenderTarget(4,4,h)]);this.ao=[0,1].map(()=>new THREE.WebGLRenderTarget(4,4,{depthBuffer:false,type:THREE.UnsignedByteType}));
    this.cam=new THREE.Camera();this.sc=new THREE.Scene();this.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.quad.frustumCulled=false;this.sc.add(this.quad);
    const V=`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`;const M=(u,f)=>new THREE.ShaderMaterial({uniforms:u,vertexShader:V,fragmentShader:'varying vec2 v;'+f,depthTest:false,depthWrite:false,toneMapped:false});
    this.down=M({t:{value:null},p:{value:new THREE.Vector2()},k:{value:0}},`uniform sampler2D t;uniform vec2 p;uniform float k;void main(){vec3 c=texture2D(t,v).rgb*.25;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);c+=texture2D(t,v+o*p).rgb*.1875;}if(k>.5){float l=max(c.r,max(c.g,c.b));c=min(c,vec3(24.));c*=smoothstep(.95,2.6,l);}gl_FragColor=vec4(c,1.);}`);
    this.up=M({t:{value:null},s:{value:null},p:{value:new THREE.Vector2()}},`uniform sampler2D t,s;uniform vec2 p;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float w=(x==0?2.:1.)*(y==0?2.:1.)/16.;c+=texture2D(t,v+vec2(x,y)*p).rgb*w;}gl_FragColor=vec4(c+texture2D(s,v).rgb,1.);}`);
    this.aoM=M({d:{value:null},ip:{value:new THREE.Matrix4()},pr:{value:new THREE.Matrix4()},px:{value:new THREE.Vector2()}},`uniform sampler2D d;uniform mat4 ip,pr;uniform vec2 px;
      vec3 P(vec2 u){float z=texture2D(d,u).x;vec4 q=ip*vec4(vec3(u,z)*2.-1.,1.);return q.xyz/q.w;}
      void main(){float z=texture2D(d,v).x;if(z>.99999){gl_FragColor=vec4(1.);return;}vec3 p=P(v);vec3 r=P(v+vec2(px.x,0.))-p,l=p-P(v-vec2(px.x,0.)),t=P(v+vec2(0.,px.y))-p,b=p-P(v-vec2(0.,px.y));vec3 dx=abs(r.z)<abs(l.z)?r:l,dy=abs(t.z)<abs(b.z)?t:b;vec3 n=normalize(cross(dx,dy));
      float a=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.283;float R=.9,o=0.;float sr=R*pr[1][1]*.5/max(-p.z,.5);sr=min(sr,.16);
      for(int i=0;i<12;i++){float f=(float(i)+.5)/12.;float q=a+float(i)*2.39996;vec2 u=v+vec2(cos(q)*px.x/px.y,sin(q))*sr*sqrt(f);vec3 s=P(u)-p;float dd=dot(s,s);float nd=max(dot(n,s)-.015-.0012*-p.z,0.);o+=nd/(dd+.02)*max(0.,1.-dd/(R*R))*sqrt(dd+.02);}
      gl_FragColor=vec4(vec3(clamp(1.-o/12.*2.5,0.,1.)),1.);}`);
    this.blur=M({t:{value:null},d:{value:null},px:{value:new THREE.Vector2()}},`uniform sampler2D t,d;uniform vec2 px;float L(vec2 u){float z=texture2D(d,u).x;return 1./(1.0001-z);}void main(){float c=L(v),s=0.,w=0.;for(int y=-2;y<=1;y++)for(int x=-2;x<=1;x++){vec2 u=v+(vec2(x,y)+.5)*px;float k=exp(-abs(L(u)-c)/c*22.);s+=texture2D(t,u).r*k;w+=k;}gl_FragColor=vec4(vec3(s/max(w,1e-3)),1.);}`);
    this.fin=M({t:{value:null},b:{value:null},a:{value:null},d:{value:null},px:{value:new THREE.Vector2()},ex:{value:1},night:U.uNight,dmg:{value:0},gray:{value:0},vig:{value:1},useAO:{value:q.ao?1:0},asp:{value:1},rain:U.uRain,time:U.uTime},`uniform sampler2D t,b,a,d;uniform vec2 px;uniform float ex,night,dmg,gray,vig,useAO,asp,time;
      vec3 agx(vec3 c){const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);c=A*c;c=clamp(log2(max(c,1e-10)),-12.47393,4.026069);c=(c+12.47393)/(4.026069+12.47393);vec3 x=c*c,y=x*x;c=15.5*y*x-40.14*y*c+31.96*y-6.868*x*c+.4298*x+.1191*c-.00232;return c;}
      vec3 agxE(vec3 c){const mat3 B=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return pow(max(B*c,0.),vec3(2.2));}
      void main(){vec3 c=texture2D(t,v).rgb;float q=1.;if(useAO>.5){q=texture2D(a,v).r;c*=mix(1.,q,.85*(1.-.35*night));}
       c+=texture2D(b,v).rgb*mix(.045,.085,night);c*=ex*1.38;vec2 w=(v-.5)*vec2(asp,1.);c*=1.-vig*.17*smoothstep(.35,1.15,length(w));
       c=agx(c);float l=dot(c,vec3(.2126,.7152,.0722));c=l+(c-l)*1.30;c=pow(max(c,0.),vec3(1.20));c=mix(c,c*vec3(.975,1.,1.045),1.-.6*night);c=agxE(c);
       c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*vec3(.92,.95,1.),gray);c=mix(c,vec3(.5,.02,.01),dmg*smoothstep(.25,.95,length(w)));
       gl_FragColor=vec4(c,1.);gl_FragColor=sRGBTransferOETF(gl_FragColor);float g=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))));gl_FragColor.rgb+=(g-.5)/255.;}`);
  }
  size(w,h){this.w=w;this.h=h;this.rt.setSize(w,h);let a=w,b=h;for(const p of this.b){a=Math.max(2,a>>1);b=Math.max(2,b>>1);p[0].setSize(a,b);p[1].setSize(a,b);}this.ao.forEach(t=>t.setSize(w>>1,h>>1));}
  pass(m,t){this.quad.material=m;this.r.setRenderTarget(t);this.r.render(this.sc,this.cam);}
  render(scene,cam){const r=this.r,q=this.q;const tm=r.toneMapping,cs=r.outputColorSpace;r.toneMapping=THREE.NoToneMapping;r.setRenderTarget(this.rt);r.clear();r.render(scene,cam);
    const sh=r.shadowMap.autoUpdate;let src=this.rt.texture;this.b.forEach((p,i)=>{this.down.uniforms.t.value=src;this.down.uniforms.k.value=i?0:1;this.down.uniforms.p.value.set(1/(this.w>>i),1/(this.h>>i));this.pass(this.down,p[0]);src=p[0].texture;});
    for(let i=3;i>=0;i--){this.up.uniforms.t.value=(i===3?this.b[4][0]:this.b[i+1][1]).texture;this.up.uniforms.s.value=this.b[i][0].texture;const s=this.b[i+1][0];this.up.uniforms.p.value.set(1/s.width,1/s.height);this.pass(this.up,this.b[i][1]);}
    if(q.ao){const u=this.aoM.uniforms;u.d.value=this.rt.depthTexture;u.ip.value.copy(cam.projectionMatrixInverse);u.pr.value.copy(cam.projectionMatrix);u.px.value.set(2/this.w,2/this.h);this.pass(this.aoM,this.ao[0]);const b=this.blur.uniforms;b.t.value=this.ao[0].texture;b.d.value=this.rt.depthTexture;b.px.value.set(2/this.w,2/this.h);this.pass(this.blur,this.ao[1]);}
    const f=this.fin.uniforms;f.t.value=this.rt.texture;f.b.value=this.b[0][1].texture;f.a.value=this.ao[1].texture;f.asp.value=this.w/this.h;this.pass(this.fin,null);r.toneMapping=tm;}
}
export class RNG{constructor(s=1){this.s=s%2147483647||1;}f(){return(this.s=(this.s*48271)%2147483647)/2147483647;}r(a,b){return a+(b-a)*this.f();}i(n){return Math.floor(this.f()*n);}p(a){return a[this.i(a.length)];}}

// packed geometry: gzip in a JSON string, so every viewer of the page can load it
export async function bin(u){const s=await(await fetch(u+'.json')).json();const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();}
