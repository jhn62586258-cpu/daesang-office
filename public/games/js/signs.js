// 간판 아틀라스: 상호는 모두 이 게임을 위해 지은 가상의 이름
import * as THREE from 'three';
const F={b:'"DP Black"',d:'"DP Do"',j:'"DP Jua"',g:'"DP Gugi"',s:'"DP Song"',p:'"DP Pen"',n:'"DP Noto"'};
// [text, sub, bg, fg, font, kind]  kind c:cafe r:food s:shop o:office
import {SHOPS} from './shops.js';
export {SHOPS,NREAL,NNAME,POS} from './shops.js';
export const PLACES=['동편마을','카페거리'];
export const COL=8,ROWS=28;
export async function fonts(){const m={b:'black',d:'do',j:'jua',g:'gugi',s:'song',p:'pen',n:'noto7'};const n={b:'DP Black',d:'DP Do',j:'DP Jua',g:'DP Gugi',s:'DP Song',p:'DP Pen',n:'DP Noto'};
 await Promise.all(Object.keys(m).map(async k=>{try{const f=new FontFace(n[k],`url(fonts/${m[k]}.woff2)`);await f.load();document.fonts.add(f);}catch(e){}}));}
// cell -> uv rect
export function cell(i){const c=i%COL,r=Math.floor(i/COL);return [c/COL,1-(r+1)/ROWS,(c+1)/COL,1-r/ROWS];}
export const EX={};
export function atlas(size){
  const W=size,H=Math.round(size*ROWS*.25/COL*1.0);const cw=W/COL,ch=H/ROWS;const cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');g.fillStyle='#222';g.fillRect(0,0,W,H);g.textAlign='center';g.textBaseline='middle';
  const put=(i,fn)=>{const x=i%COL*cw,y=Math.floor(i/COL)*ch;g.save();g.beginPath();g.rect(x,y,cw,ch);g.clip();g.translate(x,y);g.scale(cw/512,ch/128);fn(g);g.restore();};
  const fit=(t,f,s,w)=>{g.font=`${s}px ${f},sans-serif`;const m=g.measureText(t).width;if(m>w){s*=w/m;g.font=`${s}px ${f},sans-serif`;}return s;};
  SHOPS.forEach((s,i)=>put(i,()=>{g.fillStyle=s[2];g.fillRect(0,0,512,128);const gd=g.createLinearGradient(0,0,0,128);gd.addColorStop(0,'rgba(255,255,255,.07)');gd.addColorStop(1,'rgba(0,0,0,.12)');g.fillStyle=gd;g.fillRect(0,0,512,128);g.fillStyle=s[3];
    const sub=s[1];if(sub&&s[0].length<6&&sub.length<10){fit(s[0],F[s[4]],84,330);g.textAlign='left';g.fillText(s[0],26,68);g.font=`600 25px ${F.n},sans-serif`;g.textAlign='right';g.globalAlpha=.85;const w=g.measureText(sub).width;if(w>130)g.font=`600 ${25*130/w}px ${F.n},sans-serif`;g.fillText(sub,492,82);g.globalAlpha=1;g.textAlign='center';}
    else{fit(s[0],F[s[4]],sub?70:84,470);g.fillText(s[0],256,sub?54:68);if(sub){g.font=`600 22px ${F.n},sans-serif`;g.globalAlpha=.85;g.fillText(sub,256,106);g.globalAlpha=1;}}}));
  let n=SHOPS.length;const add=(k,fn)=>{EX[k]=n;put(n,fn);n++;};
  const road=(t,b='#1f4e9c')=>()=>{g.fillStyle=b;g.fillRect(0,0,512,128);g.strokeStyle='#fff';g.lineWidth=5;g.strokeRect(9,9,494,110);g.fillStyle='#fff';fit(t,F.n,66,440);g.fillText(t,256,68);};
  add('r0',road('동편로'));add('r1',road('동편로13번길'));add('r2',road('동편로27번길'));add('r3',road('동편로39번길'));add('r4',road('관악대로'));add('r5',road('동편로183번길'));add('r6',road('학의로'));add('r7',road('관양로'));
  add('gate',()=>{g.fillStyle='#2b2320';g.fillRect(0,0,512,128);g.fillStyle='#f6e3bd';fit('동편마을 카페거리',F.b,76,480);g.fillText('동편마을 카페거리',256,68);});
  add('fire',()=>{g.fillStyle='#c8141a';g.fillRect(0,0,512,128);g.fillStyle='#fff';fit('관양 119 안전센터',F.b,70,480);g.fillText('관양 119 안전센터',256,68);});
  add('school',()=>{g.fillStyle='#ece6d8';g.fillRect(0,0,512,128);g.fillStyle='#1f3c66';fit('해오름초등학교',F.n,70,480);g.fillText('해오름초등학교',256,68);});
  add('bus',()=>{g.fillStyle='#0b6b52';g.fillRect(0,0,512,128);g.fillStyle='#fff';fit('동편마을 · 카페거리',F.n,58,470);g.fillText('동편마을 · 카페거리',256,68);});
  add('ad',()=>{const d=g.createLinearGradient(0,0,512,0);d.addColorStop(0,'#0f4a34');d.addColorStop(1,'#a3171c');g.fillStyle=d;g.fillRect(0,0,512,128);g.fillStyle='#fff';fit('메리 크리스마스',F.p,92,470);g.fillText('메리 크리스마스',256,70);});
  add('police',()=>{g.fillStyle='#12408c';g.fillRect(0,0,512,128);g.fillStyle='#fff';fit('인덕원지구대',F.n,78,356);g.fillText('인덕원지구대',312,60);g.font=`600 24px ${F.n},sans-serif`;g.fillText('INDEOGWON POLICE',312,106);g.fillStyle='#f2c230';g.fillRect(24,26,8,76);g.fillStyle='#fff';g.font=`38px ${F.n},sans-serif`;g.fillText('경찰',80,66);});
  add('merry',()=>{g.fillStyle='#7d1216';g.fillRect(0,0,512,128);g.fillStyle='#ffe7b0';fit('메리 크리스마스',F.s,78,470);g.fillText('메리 크리스마스',256,56);g.font=`600 24px ${F.n},sans-serif`;g.fillText('2026 동편마을',256,106);});
  add('spray',()=>{g.fillStyle='#0f7fc1';g.fillRect(0,0,512,128);g.fillStyle='#fff';fit('손세차 · 도색 뚝딱',F.b,70,480);g.fillText('손세차 · 도색 뚝딱',256,68);});
  // plain colours cell and apartment numbers
  add('num',()=>{g.clearRect(0,0,512,128);g.fillStyle='#e9e4da';g.fillRect(0,0,512,128);g.fillStyle='#3c4a5a';g.font=`92px ${F.n},sans-serif`;'0123456789'.split('').forEach((c,i)=>g.fillText(c,25.6+i*51.2,72));});
  add('apt',()=>{g.fillStyle='#e9e4da';g.fillRect(0,0,512,128);g.fillStyle='#2f5d4a';fit('동편마을',F.n,96,440);g.fillText('동편마을',256,72);});
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;return t;
}
