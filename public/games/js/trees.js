// 나무: 공간점유 알고리즘으로 자란 메시(근거리) + 실행 시 구운 8방향 임포스터(원거리)
import * as THREE from 'three';
import {U,patch,bin} from './core.js';
const NV=8;
export class Trees{
  constructor(q,world){this.q=q;this.w=world;this.group=new THREE.Group();}
  async load(){const[m,b,i]=await Promise.all([fetch('trees/trees.json').then(r=>r.json()),bin('trees/trees.bin'),fetch('trees/leaf.webp').then(r=>r.blob()).then(b=>createImageBitmap(b,{premultiplyAlpha:'none',imageOrientation:'flipY'}))]);
    this.meta=m;const t=this.leaf=new THREE.Texture(i);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=4;t.needsUpdate=true;
    this.geo=m.map(d=>{const g=new THREE.BufferGeometry();let o=d.o;const n=d.n;const V=new Float32Array(b,o,n*3);o+=n*12;const N=new Int8Array(b,o,n*4);o+=n*4;const T=new Float32Array(b,o,n*2);o+=n*8;const K=new Uint8Array(b,o,n*4);o+=n*4;const I=new Uint16Array(b,o,d.i);
      // atlas rows were authored top-down
      const uv=new Float32Array(T);for(let k=0;k<n;k++)if(K[k*4]>128)uv[k*2+1]=1-uv[k*2+1];
      if(d.k==='cherry')for(let k=0;k<n;k++)if(K[k*4]>128)uv[k*2]-=.25;g.setAttribute('position',new THREE.BufferAttribute(V,3));g.setAttribute('normal',new THREE.BufferAttribute(N,4,true));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setAttribute('aK',new THREE.BufferAttribute(K,4,true));g.setIndex(new THREE.BufferAttribute(I,1));g.computeBoundingSphere();return g;});
  }
  mat(bake){const bark=['vec3(.30,.26,.22)','vec3(.42,.25,.16)','vec3(.30,.25,.21)','vec3(.34,.31,.27)','vec3(.31,.28,.25)','vec3(.25,.19,.17)','vec3(.28,.25,.20)'];
    const m=new THREE.MeshStandardMaterial({roughness:.9,side:THREE.DoubleSide});m.shadowSide=THREE.DoubleSide;if(!bake)m.alphaToCoverage=true;
    const W=`float sw=sin(uTime*1.3+wp0.x*.21+wp0.z*.17)*.5+sin(uTime*2.7+wp0.x*.37)*.25;`;
    const vert=`vK=aK;vU2=uv;vTint=aT;
      #ifdef USE_INSTANCING
      vec3 wp0=instanceMatrix[3].xyz;
      #else
      vec3 wp0=vec3(0.);
      #endif
      ${bake?'':`{${W}float hh=position.y*.10;transformed.x+=sw*hh*hh*.09;transformed.z+=sw*hh*hh*.05;if(aK.x>.5){float f=sin(uTime*4.1+position.x*3.+position.z*2.3+wp0.x)*.5+sin(uTime*6.3+position.y*4.)*.3;transformed+=vec3(f*.035,f*.022,-f*.03)*(1.+uRain);}}`}`;
    patch(m,{key:'tree'+bake,matte:'vK.x>.5',unif:{uLeaf:{value:this.leaf}},vpars:`attribute vec4 aK;attribute vec4 aT;varying vec4 vK;varying vec2 vU2;varying vec4 vTint;uniform float uRain;`,vert,
      pars:`varying vec4 vK;varying vec2 vU2;varying vec4 vTint;uniform sampler2D uLeaf;vec3 leafLit=vec3(0.);`,
      albedo:`float isLeaf=step(.5,vK.x);if(isLeaf>.5){vec4 t=texture2D(uLeaf,vU2);vec2 lod=fwidth(vU2)*vec2(2048.,1024.);float ml=max(0.,log2(max(lod.x,lod.y)));float al=t.a*(1.+ml*.28);bool eg=vTint.a>6.5||abs(vTint.a-1.)<.35;float ea=clamp((al-.46)/max(fwidth(al),.05)+.5,0.,1.);if(!eg)ea=mix(ea,clamp(t.a*1.45,0.,1.),smoothstep(.4,1.8,ml));if(ea<${bake?'hh1(gl_FragCoord.xy)*.8+.06':'.07'})discard;diffuseColor.a=ea;vec3 lc=t.rgb*vTint.rgb*1.12;diffuseColor.rgb=mix(vec3(dot(lc,vec3(.35,.5,.15))),lc,.85);if(eg){float sk=smoothstep(.30,.75,vNW.y+(vns(vW.xz*5.+vW.y*3.)-.5)*.9)*(vTint.a>6.5?.95:vTint.a>1.1?.22:.62);diffuseColor.rgb=mix(diffuseColor.rgb,snowC(vW.xz),sk);}sR=.8;}
        else{vec4 a=tA(16.,vU2*vec2(.5,.5));vec3 bk[7]=vec3[7](${bark.join(',')});int sp=int(vTint.a+.5);diffuseColor.rgb=a.rgb*1.45*bk[sp]*(sp==1?mix(vec3(.62,.62,.7),vec3(1.25,1.02,.82),smoothstep(3.,7.,vW.y-uBase())):vec3(1.));sR=.92;{float sk=smoothstep(.18,.55,vNW.y+(vns(vU2*vec2(3.,2.))-.5)*.5);diffuseColor.rgb=mix(diffuseColor.rgb,snowC(vW.xz),sk);}}
        ${bake?'':'{float nf=smoothstep(.9,2.7,length(vW-uCam));if(nf<.1)discard;diffuseColor.a*=nf;}'}sAO=vK.y;diffuseColor.rgb*=mix(.62,1.,vK.y);sR=mix(sR,.4,uWet*.5);`.replace('uBase()','0.'),
      normal:`if(vK.x>.5){normal=normalize((viewMatrix*vec4(vNW,0.)).xyz);}`,
      lit:bake?'':`if(vK.x>.5){float bl=pow(max(dot(normalize(vW-uCam),uSun),0.),3.);float wrap=max(-dot(vNW,uSun)*.6+.35,0.);
        #if NUM_DIR_LIGHTS > 0
        reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*.3183*(wrap*.5+bl*.38)*(.35+diffuseColor.rgb*2.2)*sunVis*vK.y;
        #endif
        }`,
      post:bake?`gl_FragColor=vec4(${bake===1?'sqrt(clamp(diffuseColor.rgb,0.,1.))':'vNW*.5+.5'},1.);`:''});
    return m;}
  shadowMat(){const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});m.onBeforeCompile=s=>{s.uniforms.uLeaf={value:this.leaf};s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aK;varying float vK1;varying vec2 vU2;').replace('#include <begin_vertex>','#include <begin_vertex>\nvK1=aK.x;vU2=uv;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uLeaf;varying float vK1;varying vec2 vU2;').replace('#include <map_fragment>','if(vK1>.5&&texture2D(uLeaf,vU2).a<fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*.7+.12)discard;');};m.customProgramCacheKey=()=>'treeshadow';return m;}
  bakeImpostors(r){ // each species/variant gets a row of NV yaw angles, colour + normal
    const S=this.q.imp,n=this.meta.length;const mk=()=>{const t=new THREE.WebGLRenderTarget(S*NV,S*n,{generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,type:THREE.UnsignedByteType});t.texture.anisotropy=4;return t;};const A=mk(),B=mk();
    const sc=new THREE.Scene();const mats=[this.mat(1),this.mat(2)];const cc=r.getClearColor(new THREE.Color()).clone(),ca=r.getClearAlpha();const env=r.shadowMap.enabled;const tm=r.toneMapping;r.toneMapping=THREE.NoToneMapping;
    this.isz=this.meta.map(d=>Math.max(d.h*1.03,d.w*2.06));
    const cam=new THREE.OrthographicCamera(-1,1,1,-1,.1,100);
    [A,B].forEach((rt,k)=>{r.setRenderTarget(rt);r.setClearColor(k?0x8080ff:0x4a3a22,0);r.clear();rt.scissorTest=true;
      this.meta.forEach((d,j)=>{const z=this.isz[j]/2;cam.left=-z;cam.right=z;cam.top=z*2-.05;cam.bottom=-.05;cam.updateProjectionMatrix();const g=this.geo[j];const m=new THREE.InstancedMesh(g,mats[k],1);m.setMatrixAt(0,new THREE.Matrix4());g.setAttribute('aT',new THREE.InstancedBufferAttribute(new Float32Array([1,1,1,Math.floor(j/2)]),4));m.frustumCulled=false;sc.add(m);
        for(let v=0;v<NV;v++){const a=v/NV*Math.PI*2;cam.position.set(Math.sin(a)*40,3.5,Math.cos(a)*40);cam.lookAt(0,3.5-0,0);cam.position.y=0;cam.position.y=0;cam.updateMatrixWorld();cam.matrixWorld.lookAt(new THREE.Vector3(Math.sin(a),0,Math.cos(a)),new THREE.Vector3(),new THREE.Vector3(0,1,0));cam.matrixWorld.setPosition(Math.sin(a)*40,0,Math.cos(a)*40);cam.matrixAutoUpdate=false;cam.matrix.copy(cam.matrixWorld);cam.matrixWorldInverse.copy(cam.matrixWorld).invert();cam.matrixWorldAutoUpdate=false;
          rt.viewport.set(v*S,j*S,S,S);rt.scissor.set(v*S,j*S,S,S);r.setRenderTarget(rt);r.render(sc,cam);}
        sc.remove(m);g.deleteAttribute('aT');m.dispose();});rt.scissorTest=false;rt.viewport.set(0,0,S*NV,S*n);});
    // bleed leaf colour and normals past the silhouette so mips never pick up a dark rim
    const dl=src=>{const o=mk();const q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,uniforms:{t:{value:src.texture}},vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D t;void main(){ivec2 p=ivec2(gl_FragCoord.xy),z=textureSize(t,0);vec4 c=texelFetch(t,p,0);vec3 s=vec3(0.);float w=0.;for(int y=-6;y<=6;y++)for(int x=-6;x<=6;x++){vec4 q=texelFetch(t,clamp(p+ivec2(x,y),ivec2(0),z-1),0);if(q.a>.5){float k=exp(-float(x*x+y*y)*.35);s+=q.rgb*k;w+=k;}}if(c.a<.98&&w>0.)c.rgb=mix(s/w,c.rgb,0.);gl_FragColor=c;}'}));q.frustumCulled=false;const S2=new THREE.Scene();S2.add(q);r.setRenderTarget(o);r.setClearColor(0,0);r.clear();r.render(S2,new THREE.Camera());src.dispose();return o;};const A2=dl(A),B2=dl(B);
    r.setRenderTarget(null);r.setClearColor(cc,ca);r.toneMapping=tm;this.iA=A2.texture;this.iB=B2.texture;
  }
  build(){
    const T=this.w.d.trees;const rnd=s=>{const x=Math.sin(s*127.1)*43758.5453;return x-Math.floor(x);};
    this.t=T.map((t,i)=>{const[k,x,z,s,q,y]=t;const v=rnd(i+.5)<.5?0:1;const u=rnd(i*1.7),w=rnd(i*2.3);const b=.82+.36*u;const ever=k===1;return{k,x,z,y:y-.05,s,r:q*6.283,m:k*2+v,c:ever?[b,b*(.96+.08*w),b*.95]:[b,b*(.97+.05*w),b*(.95+.08*w)]};});
    // spatial grid
    this.cell=48;this.grid=new Map();this.t.forEach((t,i)=>{const k=Math.floor(t.x/this.cell)+','+Math.floor(t.z/this.cell);let a=this.grid.get(k);if(!a)this.grid.set(k,a=[]);a.push(i);});
    // near meshes
    this.max=this.q.nearTrees;const mat=this.mat(0),sm=this.shadowMat();this.near=this.geo.map((g,j)=>{const n=j<4?this.max:Math.ceil(this.max*.7);const gg=g.clone();const at=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);at.setUsage(THREE.DynamicDrawUsage);gg.setAttribute('aT',at);const m=new THREE.InstancedMesh(gg,mat,n);m.count=0;m.frustumCulled=false;m.castShadow=true;m.receiveShadow=true;m.customDepthMaterial=sm;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.group.add(m);return m;});
    // impostors: one instanced quad mesh per terrain cell block for culling
    const quad=new THREE.PlaneGeometry(1,1);quad.translate(0,.5,0);const blocks={};this.t.forEach((t,i)=>{const k=Math.floor(t.x/160)+','+Math.floor(t.z/160);(blocks[k]||(blocks[k]=[])).push(i);});
    const im=this.impMat(false),id=this.impMat(true);
    for(const k in blocks){const L=blocks[k],n=L.length;const g=new THREE.InstancedBufferGeometry();g.index=quad.index;g.setAttribute('position',quad.attributes.position);g.setAttribute('normal',quad.attributes.normal);g.setAttribute('uv',quad.attributes.uv);const P=new Float32Array(n*4),Q=new Float32Array(n*4);let cx=0,cy=0,cz=0;L.forEach((i,j)=>{const t=this.t[i];P.set([t.x,t.y,t.z,t.s*this.isz[t.m]],j*4);Q.set([...t.c.map(v=>v),t.m+t.r/6.2832*.999],j*4);cx+=t.x;cy+=t.y;cz+=t.z;});{const at=new THREE.InstancedBufferAttribute(P,4);g.setAttribute('iP',at);L.forEach((i,j)=>{this.t[i].im=[at,j,P[j*4+3]];});}g.setAttribute('iQ',new THREE.InstancedBufferAttribute(Q,4));g.instanceCount=n;const c=new THREE.Vector3(cx/n,cy/n+8,cz/n);let R=0;L.forEach(i=>{const t=this.t[i];R=Math.max(R,c.distanceTo(new THREE.Vector3(t.x,t.y+8,t.z)));});g.boundingSphere=new THREE.Sphere(c,R+14);const m=new THREE.Mesh(g,im);m.customDepthMaterial=id;m.castShadow=c.distanceTo(new THREE.Vector3(-10,0,-100))<1000;m.receiveShadow=true;this.group.add(m);}
    this.last=new THREE.Vector3(1e9,0,0);this.uNear={value:this.q.treeD};
  }
  impMat(depth){const m=depth?new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide}):new THREE.MeshStandardMaterial({roughness:.95,side:THREE.DoubleSide});if(!depth)m.alphaToCoverage=true;
    const V=`attribute vec4 iP,iQ;varying vec2 vI;varying vec2 vI2;varying float vMix;varying vec3 vCol;varying vec2 vRot;varying float vD;uniform vec3 uVc;`;
    const B=`{vec3 c=iP.xyz;vec3 e=uVc-c;vD=length((uCamN-c).xz);float az=atan(e.x,e.z);vec3 rt=normalize(vec3(cos(az),0.,-sin(az)));float idx=floor(iQ.w);float yaw=fract(iQ.w)*6.2832;float a=(az-yaw)/6.2832*${NV}.;float f=floor(a);vMix=a-f;float v0=mod(f,${NV}.),v1=mod(f+1.,${NV}.);vec2 q=vec2(position.x+.5,position.y);vI=vec2((v0+clamp(q.x,.004,.996))/${NV}.,(idx+clamp(q.y,.002,.998))/${this.meta.length}.);vI2=vec2((v1+clamp(q.x,.004,.996))/${NV}.,vI.y);vCol=iQ.rgb;vRot=vec2(cos(yaw),sin(yaw));
      transformed=c+rt*position.x*iP.w+vec3(0.,position.y*iP.w-.05*iP.w/9.,0.);objectNormal=vec3(e.x,0.,e.z)/max(length(e.xz),.01);if(vD<uNearD-9.)transformed=vec3(0.,-9999.,0.);}`;
    const uv={uIA:{value:this.iA},uIB:{value:this.iB},uVc:this.vc||(this.vc={value:new THREE.Vector3()}),uCamN:U.uCam,uNearD:{value:this.q.treeD}};
    const FR=`varying vec2 vI,vI2;varying float vMix;varying vec3 vCol;varying vec2 vRot;varying float vD;uniform sampler2D uIA,uIB;uniform float uNearD;`;
    if(depth){m.onBeforeCompile=s=>{Object.assign(s.uniforms,uv);s.uniforms.uVc=this.sv||(this.sv={value:new THREE.Vector3()});s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 uCamN;uniform float uNearD;vec3 objectNormal;'+V).replace('#include <begin_vertex>','#include <begin_vertex>\n'+B);s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+FR).replace('#include <map_fragment>','if(texture2D(uIA,vI).a<fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*.8+.1)discard;');};m.customProgramCacheKey=()=>'impd';return m;}
    patch(m,{key:'imp',matte:'true',unif:uv,vpars:'uniform float uNearD;uniform vec3 uCamN;'+V.replace('uniform vec3 uVc;','uniform vec3 uVc;'),vert:B,pars:FR,
      albedo:`{float dn=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));bool sw=vMix>dn;vec2 iu=sw?vI2:vI;vec2 gx=dFdx(vI),gy=dFdy(vI);vec4 t=textureGrad(uIA,iu,gx,gy);vec2 lod=fwidth(vI)*vec2(textureSize(uIA,0));float ml=max(0.,log2(max(lod.x,lod.y)));float al=t.a*(1.+ml*.22);float ea=clamp((al-.42)/max(fwidth(al),.05)+.5,0.,1.);ea=mix(ea,clamp(t.a*1.35,0.,1.),smoothstep(.1,1.2,ml));if(ea<.07)discard;diffuseColor.a=ea;float fd=smoothstep(uNearD-9.,uNearD,vD);if(fd<dn)discard;diffuseColor.rgb=t.rgb*t.rgb*vCol*1.12;vec3 n=normalize(textureGrad(uIB,iu,gx,gy).xyz*2.-1.);n=vec3(n.x*vRot.x+n.z*vRot.y,n.y,-n.x*vRot.y+n.z*vRot.x);impN=n;sR=.85;sAO=.80;}`,
      normal:`normal=normalize((viewMatrix*vec4(impN,0.)).xyz);`,
      lit:`{float bl=pow(max(dot(normalize(vW-uCam),uSun),0.),3.);float wrap=max(-dot(impN,uSun)*.6+.35,0.);
        #if NUM_DIR_LIGHTS > 0
        reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*.3183*(wrap*.5+bl*.7)*sunVis*.8;
        #endif
        }`});const o=m.onBeforeCompile;m.onBeforeCompile=s=>{o(s);s.fragmentShader=s.fragmentShader.replace('varying vec2 vI,vI2;','vec3 impN=vec3(0.,1.,0.);varying vec2 vI,vI2;');};
    return m;}
  update(cam,sunDir){this.vc.value.copy(cam);if(this.sv)this.sv.value.copy(cam).addScaledVector(sunDir,500);
    if(this.last.distanceToSquared(cam)<9)return;this.last.copy(cam);const D=this.q.treeD+3,c=this.cell;const cnt=this.near.map(()=>0);const L=[];const r=Math.ceil(D/c),cx=Math.floor(cam.x/c),cz=Math.floor(cam.z/c);
    for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){const a=this.grid.get((cx+i)+','+(cz+j));if(!a)continue;for(const k of a){const t=this.t[k];const d=(t.x-cam.x)**2+(t.z-cam.z)**2;if(d<D*D)L.push([d,t]);}}
    L.sort((a,b)=>a[0]-b[0]);const M=new THREE.Matrix4(),q=new THREE.Quaternion(),Y=new THREE.Vector3(0,1,0),p=new THREE.Vector3(),s=new THREE.Vector3();
    for(const[,t]of L){const m=this.near[t.m];const i=cnt[t.m];if(i>=m.instanceMatrix.count)continue;q.setFromAxisAngle(Y,t.r);if(t.tilt)q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(t.tilt.x,0,t.tilt.z),t.tilt.a));M.compose(p.set(t.x,t.y,t.z),q,s.setScalar(t.s));m.setMatrixAt(i,M);m.geometry.attributes.aT.setXYZW(i,...t.c,t.k);cnt[t.m]++;}
    this.near.forEach((m,i)=>{m.count=cnt[i];m.visible=cnt[i]>0;m.instanceMatrix.needsUpdate=true;m.geometry.attributes.aT.needsUpdate=true;});}
}
