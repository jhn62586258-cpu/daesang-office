// 표면 재질을 GPU에서 직접 구워 텍스처 배열로 만든다 (다운로드 0바이트)
import * as THREE from 'three';
export const LAYERS=['asphalt','paver','greenblock','redblock','granite','darkstone','redbrick','greybrick','concrete','stucco','seam','grass','litter','dirt','turf','wood','bark'];
export const L=Object.fromEntries(LAYERS.map((n,i)=>[n,i]));
// metres covered by one tile
export const TILE=[3.2,2.4,1.6,1.6,3.6,2.4,2.0,2.4,3.6,3.0,1.8,2.6,2.2,3.0,2.0,2.4,1.0];
const NOISE=`
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p,float r){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);vec2 a=mod(i,r),b=mod(i+1.,r);return mix(mix(h1(a),h1(vec2(b.x,a.y)),f.x),mix(h1(vec2(a.x,b.y)),h1(b),f.x),f.y);}
float fbm(vec2 u,float r,int o){float s=0.,a=.5;for(int i=0;i<o;i++){s+=a*vn(u*r+float(i)*7.,r);r*=2.;a*=.5;}return s;}
vec3 vor(vec2 u,float r){vec2 p=u*r,i=floor(p),f=fract(p);float d=9.,d2=9.;vec2 id=vec2(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,r),o=h2(c+3.1);float q=length(g+o-f);if(q<d){d2=d;d=q;id=c;}else d2=min(d2,q);}return vec3(d,d2-d,h1(id+9.7));}
struct S{vec3 a;float r,h;};
// bricks : n=(cols,rows) o=row offset  -> edge distance (m-ish), id
vec3 brick(vec2 u,vec2 n,float o,float g){vec2 p=u*n;p.x+=o*mod(floor(p.y),2.);vec2 i=floor(p),f=fract(p);i=mod(i,n);vec2 e=min(f,1.-f)/n;float d=min(e.x,e.y);return vec3(smoothstep(g*.5,g*1.6,d),h1(i+2.3),h1(i+17.));}
S mat(int k,vec2 u){S s;s.r=.85;s.h=.5;s.a=vec3(.5);
 float n=fbm(u,6.,5),m=fbm(u+3.7,24.,4),fi=vn(u*256.,256.);
 if(k==0){vec3 v=vor(u,150.),w=vor(u+.31,70.);float ag=smoothstep(.55,.1,v.x)*(.4+.6*v.z);vec3 t=mix(vec3(.150,.147,.142),vec3(.33,.32,.30),ag*.62*v.z+smoothstep(.4,.1,w.x)*w.z*.18);t*=.72+.42*n+.14*m;float cr=abs(fbm(u+9.,5.,4)-.485);cr=smoothstep(.0035,.0,cr)*smoothstep(.45,.62,fbm(u+1.3,3.,2));t*=1.-.55*cr;s.a=t;s.h=.45+.33*ag+.10*m-.5*cr;s.r=.88-.10*n;}
 else if(k==1){vec3 b=brick(u,vec2(8.,12.),.5,.0022);float t=.40+.12*(b.y-.5)+.10*(n-.5)+.07*(m-.5)+.05*(fi-.5);s.a=mix(vec3(.17,.16,.15),vec3(t*1.02,t,t*.965),b.x);s.h=b.x*(.75+.10*b.z)+.12*m+.06*fi;s.r=.86;}
 else if(k==2){vec2 p=u;p.x+=.012*sin(u.y*6.2832*8.);p.y+=.012*sin(u.x*6.2832*8.);vec3 b=brick(p,vec2(8.,8.),.5,.003);float t=.8+.25*(b.y-.5)+.3*(n-.5)+.16*(m-.5);s.a=mix(vec3(.13,.125,.11),mix(vec3(.265,.33,.275),vec3(.36,.37,.34),b.z*.35)*t,b.x);s.h=b.x*.8+.15*m;s.r=.9;}
 else if(k==3){vec2 p=u*16.;vec2 i=floor(p);float c=mod(i.x-i.y,4.);vec2 f=fract(p);bool hz=c<2.;vec2 q=hz?vec2((c<1.?f.x:f.x+1.)/2.,f.y):vec2(f.x,(mod(c,2.)<1.?1.+f.y:f.y)/2.);vec2 id=hz?i-vec2(c<1.?0.:1.,0.):i-vec2(0.,mod(c,2.)<1.?1.:0.);id=mod(id,16.);vec2 e=min(q,1.-q)*(hz?vec2(2.,1.):vec2(1.,2.));float d=smoothstep(.03,.10,min(e.x,e.y));float t=.82+.36*(h1(id+4.)-.5)+.3*(n-.5)+.14*(m-.5);s.a=mix(vec3(.15,.12,.10),mix(vec3(.37,.225,.175),vec3(.33,.26,.22),h1(id+8.))*t,d);s.h=d*.8+.15*m;s.r=.9;}
 else if(k==4){vec3 b=brick(u,vec2(4.,8.),.5,.0011);float gr=vn(u*200.,200.),g2=vn(u*110.+5.,110.);float t=.60+.045*(b.y-.5)+.05*(n-.5)+.10*(gr-.5)+.07*(g2-.5);s.a=mix(vec3(.24,.225,.20),vec3(t*1.03,t*.985,t*.90),b.x);s.h=b.x*.85+.05*gr;s.r=.66+.12*gr;float st=fbm(vec2(u.x*1.,u.y*.12),22.,2);s.a*=.95+.07*st;}
 else if(k==5){vec3 b=brick(u,vec2(4.,4.),.0,.0011);float g=vn(u*230.,230.),g2=vn(u*120.+4.,120.),g3=vn(u*56.,56.);float t=.062+.022*smoothstep(.45,.95,g)+.018*smoothstep(.5,.95,g2)+.014*(g3-.5)+.012*(b.y-.5)+.02*(n-.5);s.a=mix(vec3(.025),vec3(t,t*1.0,t*1.04),b.x);s.h=b.x*.9;s.r=.22+.12*g;}
 else if(k==6||k==7){vec3 b=k==6?brick(u,vec2(9.,28.),.5,.0021):brick(u,vec2(7.,36.),.5,.0018);float t=.85+.42*(b.y-.5)+.22*(n-.5)+.18*(m-.5);vec3 c=k==6?mix(vec3(.36,.135,.085),vec3(.27,.115,.085),b.z)*t:mix(vec3(.46,.43,.39),vec3(.36,.335,.31),b.z)*t;s.a=mix(k==6?vec3(.34,.32,.29):vec3(.30,.285,.265),c,b.x);s.h=b.x*.75+.22*m+.08*fi;s.r=.87;}
 else if(k==8){vec2 p=u*vec2(3.,4.),f=fract(p);vec2 e=min(f,1.-f)/vec2(3.,4.);float j=smoothstep(.0008,.0022,min(e.x,e.y));vec2 q=abs(f-.5)-vec2(.30,.27);float ho=length(q*vec2(1.2,.9));float hole=smoothstep(.020,.026,ho);float t=.47+.10*(n-.5)+.07*(m-.5)+.05*(h1(floor(p))-.5)+.02*(fi-.5);t*=.94+.1*fbm(vec2(u.x,u.y*.08+.3),18.,2);vec3 v=vor(u,60.);t-=.10*smoothstep(.10,.03,v.x)*step(.8,v.z);s.a=vec3(t,t*.985,t*.955)*mix(.62,1.,j)*mix(.42,1.,hole);s.h=.5*j+.4*hole+.1*m;s.r=.78;}
 else if(k==9){float t=.80+.05*(n-.5)+.05*(m-.5)+.04*(fi-.5);t*=.965+.05*fbm(vec2(u.x,u.y*.06),20.,2);s.a=vec3(t);s.h=.5+.25*m+.2*fi;s.r=.88;}
 else if(k==10){float x=fract(u.x*4.);float r=smoothstep(.0,.018,x)*smoothstep(.075,.055,x);float t=.92+.10*(n-.5)+.05*(m-.5);s.a=vec3(.215,.22,.23)*t*mix(1.,1.12,r);s.h=.2+.75*r;s.r=.42+.1*n;}
 else if(k==11){float a=fbm(u,10.,4),b=vn(vec2(u.x*150.,u.y*60.),30.*2.),c=vn(vec2(u.x*64.+3.,u.y*180.),60.);vec3 v=vor(u,38.);vec3 g=mix(vec3(.17,.185,.062),vec3(.32,.285,.125),smoothstep(.35,.68,a));g*=.76+.26*b*.6+.24*c*.6+.2*v.z;g=mix(g,vec3(.34,.25,.14),smoothstep(.75,.9,v.z)*.45*smoothstep(.45,.2,v.x));s.a=g;s.h=.3*b+.3*c+.35*(1.-v.x);s.r=.95;}
 else if(k==12){vec3 c=vec3(.085,.06,.038);float hh=.1;for(int q=0;q<4;q++){vec3 v=vor(u+float(q)*.237,16.+float(q)*5.);float lf=smoothstep(.46,.40,v.x);float vz=v.z;vec3 lc=vz<.3?vec3(.30,.165,.07):vz<.55?vec3(.38,.22,.09):vz<.75?vec3(.225,.13,.07):vz<.9?vec3(.44,.30,.12):vec3(.19,.17,.075);lc*=.72+.5*vn(u*130.,130.)*.7+.25*(1.-v.x);c=mix(c,lc*(.62+.12*float(q)),lf);hh=mix(hh,.3+.17*float(q)-.2*v.x,lf);}s.a=c*(.8+.4*n);s.h=hh;s.r=.93;}
 else if(k==13){vec3 v=vor(u,46.),w=vor(u+.4,17.);float t=.8+.45*(n-.5)+.3*(m-.5);s.a=vec3(.305,.235,.165)*t;s.a=mix(s.a,vec3(.40,.365,.32)*(.7+.5*v.z),smoothstep(.34,.22,v.x)*step(.62,v.z));s.h=.4*m+.3*n+.4*smoothstep(.36,.1,v.x)*step(.62,v.z);s.r=.95;}
 else if(k==14){float b=vn(u*220.,220.),c=vn(u*90.,90.);s.a=vec3(.085,.215,.085)*(.62+.55*b+.25*c)*(.9+.2*n);s.h=b;s.r=.95;}
 else if(k==15){float x=u.x*16.,f=fract(x),id=mod(floor(x),16.);float j=smoothstep(.0,.05,f)*smoothstep(1.,.95,f);float g=fbm(vec2(u.x*1.+id*.13,u.y*.10),40.,4);float t=.75+.35*(h1(vec2(id,3.))-.5)+.7*(g-.45);s.a=mix(vec3(.05,.03,.02),vec3(.37,.20,.105)*t,j);s.h=j*.8+.15*g;s.r=.62;}
 else {float g=fbm(vec2(u.x,u.y*.35),14.,5);float w1=fbm(vec2(u.x*1.,u.y*.12)+.03*g,34.,3),w2=fbm(vec2(u.x,u.y*.22)+.4,60.,2);float r=smoothstep(.36,.62,w1*.7+w2*.3);float pl=smoothstep(.10,.0,abs(fbm(vec2(u.x*.5,u.y),12.,2)-.5));r*=1.-.35*pl;s.a=vec3(.52)*(.50+.62*r)*(.72+.5*g);s.h=r*.8+.25*g;s.r=.95;}
 s.a=max(s.a,0.);return s;}
`;
const STR=[.55,.9,.8,.8,.35,.12,.75,.6,.35,.12,1.1,1.3,1.6,.9,.6,.5,1.5];
export function bake(renderer,size){
  const mk=(srgb)=>{const t=new THREE.WebGLArrayRenderTarget(size,size,LAYERS.length,{format:THREE.RGBAFormat,type:THREE.UnsignedByteType,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false,depthBuffer:false});t.texture.wrapS=t.texture.wrapT=THREE.RepeatWrapping;t.texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;};
  const A=mk(),B=mk();
  const m=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,uniforms:{k:{value:0},pass:{value:0},str:{value:1},px:{value:1/size}},depthTest:false,depthWrite:false,
   vertexShader:`out vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`precision highp float;precision highp int;in vec2 vU;layout(location=0) out highp vec4 o;uniform int k,pass;uniform float str,px;${NOISE}
   void main(){S s=mat(k,vU);if(pass==0){o=vec4(sqrt(s.a),s.h);}else{float e=px*1.5;float hx=mat(k,vU+vec2(e,0.)).h-mat(k,vU-vec2(e,0.)).h,hy=mat(k,vU+vec2(0.,e)).h-mat(k,vU-vec2(0.,e)).h;vec3 n=normalize(vec3(-hx*str,-hy*str,.55));o=vec4(n.xy*.5+.5,s.r,s.h);}}`});
  const sc=new THREE.Scene(),q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),m),cam=new THREE.Camera();q.frustumCulled=false;sc.add(q);
  for(let i=0;i<LAYERS.length;i++){m.uniforms.k.value=i;m.uniforms.str.value=STR[i];
    const last=i===LAYERS.length-1;
    m.uniforms.pass.value=0;A.texture.generateMipmaps=last;renderer.setRenderTarget(A,i);renderer.render(sc,cam);
    m.uniforms.pass.value=1;B.texture.generateMipmaps=last;renderer.setRenderTarget(B,i);renderer.render(sc,cam);}
  renderer.setRenderTarget(null);q.geometry.dispose();m.dispose();
  return {alb:A.texture,nrm:B.texture,noise:NOISE};
}
