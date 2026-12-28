/* 책상 위에 올려 보기 — sim.js 의 덧붙임
   사용: mountSim(el, {product:'pro', base:'', plugin:SimDesk()})      (sim.css 다음에 desk.css 도 불러야 함)
   하는 일: 책상 크기·상판 색을 고르고, 키보드·마우스·모니터와 함께 제품을 실제 비율로 올려 본다. 제품은 마우스로 끌어 옮긴다.
   단위와 방향은 sim.js 와 같다: 1 = 100mm, 책상 윗면 높이 0, 오른쪽 +X, 위 +Y, 앉은 사람 쪽 +Z */
(function(){
'use strict';

/* ---------- 고를 수 있는 값 ---------- */
const SIZES=[[1000,600],[1200,600],[1400,700],[1600,800]];            // 흔한 책상 크기 (가로, 세로 mm)
const LIMIT={w:[800,2000],d:[500,1000]};                              // 직접 넣을 수 있는 범위 (mm)
const TOPS=[['white','흰색'],['wood','나무'],['black','검정']];
const THINGS=[['kb','키보드'],['ms','마우스'],['mon','모니터']];
const SPOTS=[['left','왼쪽'],['center','가운데'],['right','오른쪽']];
const VIEWS=[['iso','비스듬히'],['top','위에서'],['front','앞에서']];
const ANGLE={iso:[-30,27],top:[0,88],front:[0,15]};                   // 보는 방향 [좌우, 위아래] (도)

/* ---------- 치수 (모두 1 = 100mm) ---------- */
const THICK=.25, LEG=.4, LEG_IN=.5, LEG_H=7.1;                        // 상판 두께, 다리 굵기, 다리가 안쪽으로 들어간 정도, 다리 길이
const EDGE=.6, BACK=.2;                                               // 제품과 책상 좌우 가장자리 사이, 뒤 가장자리 사이에 두는 간격
const KB={w:3.12,d:1.18}, MS={w:.6,d:1.04}, MON={w:6.12,h:3.58,up:1.05,foot:[2.3,1.7]};
const KB_FRONT=.5, MS_GAP=.6, SIDE=.3;                                // 키보드 앞 여백, 키보드와 마우스 사이, 물건끼리 띄우는 간격
const SHADOW={size:21,res:1024};                                      // 바닥 그림자를 찍는 범위(가장 큰 책상보다 조금 큼)

const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const mm=v=>Math.round(v*100);
const buttons=(list,attr)=>list.map(([k,t])=>`<button type="button" data-${attr}="${k}">${t}</button>`).join('');

window.SimDesk=function(){
  /* 상태. spot: 제품 자리 버튼('' = 직접 끌어 옮김), at: 끌어 옮긴 자리 */
  const desk={w:1400,d:700,top:'white',kb:true,ms:true,mon:false,spot:'center',at:{x:0,z:0}};
  let host=null, repaint=()=>{}, info=()=>{};

  /* ---------- 옆 칸 ---------- */
  const panelHTML=()=>`<div class="pd-box">
<p class="pd-t">책상 크기 <span>가로 × 세로</span></p>
<div class="ps-pre pd-size">${SIZES.map(([w,d])=>`<button type="button" data-size="${w}x${d}">${w} × ${d}</button>`).join('')}</div>
<div class="pd-num">${[['w','가로'],['d','세로']].map(([k,t])=>`<label>${t}<input type="number" data-n="${k}" min="${LIMIT[k][0]}" max="${LIMIT[k][1]}" step="10" inputmode="numeric"><i>mm</i></label>`).join('')}</div>
<p class="pd-t">상판</p><div class="pd-row pd-top" role="group" aria-label="상판 색">${TOPS.map(([k,t])=>`<button type="button" data-top="${k}"><i></i>${t}</button>`).join('')}</div>
<p class="pd-t">함께 놓기</p><div class="pd-row" role="group" aria-label="함께 놓을 물건">${buttons(THINGS,'thing')}</div>
<p class="pd-t">제품 자리 <span>마우스로 끌어도 됩니다</span></p><div class="pd-row" role="group" aria-label="제품 자리">${buttons(SPOTS,'spot')}</div>
</div>`;
  const stageHTML=()=>'<p class="pd-info" aria-live="polite"></p>';

  function refresh(){
    const q=s=>[...host.querySelectorAll(s)], press=(s,on)=>q(s).forEach(b=>b.setAttribute('aria-pressed',on(b.dataset)));
    press('[data-size]',d=>d.size==desk.w+'x'+desk.d); press('[data-top]',d=>d.top==desk.top);
    press('[data-thing]',d=>desk[d.thing]); press('[data-spot]',d=>d.spot==desk.spot);
    q('[data-n]').forEach(i=>{if(document.activeElement!==i)i.value=desk[i.dataset.n]});
  }
  const change=()=>{refresh();repaint()};
  /* 모니터를 켜면 가운데는 모니터 자리이므로 제품을 옆으로 비킨다 */
  const makeRoom=()=>{if(desk.mon&&desk.spot=='center')desk.spot='right'};

  function mount(el,st,paint){
    host=el; repaint=paint; st.desk=desk;
    const say=el.querySelector('.pd-info'); info=t=>{if(say.textContent!==t)say.textContent=t};
    el.addEventListener('click',e=>{
      const b=e.target.closest('.pd-box button'); if(!b)return; const d=b.dataset;
      if(d.size){[desk.w,desk.d]=d.size.split('x').map(Number)}
      else if(d.top)desk.top=d.top;
      else if(d.thing){desk[d.thing]=!desk[d.thing];makeRoom()}
      else if(d.spot)desk.spot=d.spot;
      change();
    });
    el.querySelectorAll('[data-n]').forEach(i=>i.addEventListener('change',()=>{
      const k=i.dataset.n, v=clamp(Math.round(+i.value||desk[k]),...LIMIT[k]); desk[k]=v; i.value=v; change();
    }));
    refresh();
  }

  /* ---------- 3D ---------- */
  function scene({THREE,sc,cam,root,stage,make,mats,redraw}){
    const {slab,face,put,screen,mat,wall}=make, V=(x,y,z)=>new THREE.Vector3(x,y,z);
    const all=new THREE.Group(); sc.add(all);
    /* mm 로 만든 물건을 책상 위에 눕혀 놓는 틀: 안에서는 X 오른쪽 · Y 뒤쪽 · Z 위 */
    const flat=()=>{const g=new THREE.Group(); g.rotation.x=-Math.PI/2; g.scale.setScalar(.01); all.add(g); return g};

    /* 상판 재질 */
    const woodMap=(()=>{
      const c=document.createElement('canvas'); c.width=1024; c.height=512; const g=c.getContext('2d');
      g.fillStyle='#c9a983'; g.fillRect(0,0,1024,512);
      let seed=7; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;                 // 늘 같은 무늬가 나오게
      for(let i=0;i<620;i++){                                                                // 가늘고 긴 결
        const y=rnd()*512, a=.02+rnd()*.07, w=.4+rnd()*2.2, k=rnd()*6, p=rnd()*6;
        g.strokeStyle=`rgba(${rnd()<.5?'112,78,44':'236,212,178'},${a})`; g.lineWidth=w; g.beginPath();
        for(let x=0;x<=1024;x+=32)g.lineTo(x,y+Math.sin(x/170+p)*k); g.stroke();
      }
      const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(1/900,1/450); t.anisotropy=8; return t;
    })();
    const TOP={white:mat(.84,0,.58), wood:new THREE.MeshStandardMaterial({map:woodMap,metalness:0,roughness:.62}), black:mat(.035,0,.5)};
    const LEGC={white:.78, wood:.05, black:.05};
    /* 다리는 아래로 갈수록 사라지게 (책상 밑은 보여 줄 필요가 없음) */
    const legMat=mat(.78,.2,.5); legMat.transparent=true;
    legMat.onBeforeCompile=s=>{
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying float vHigh;').replace('#include <begin_vertex>','#include <begin_vertex>\nvHigh=(modelMatrix*vec4(position,1.)).y;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vHigh;').replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.a*=smoothstep(-4.6,-.5,vHigh);');
    };

    /* 책상 */
    const topG=flat(); let topMesh=null;
    const legs=[0,1,2,3].map(()=>{const m=new THREE.Mesh(new THREE.BoxGeometry(LEG,LEG_H,LEG),legMat); m.castShadow=false; all.add(m); return m});

    /* 물건: 로고 없는 일반형 */
    const light=mat(.8,0,.5), dark=mats.key;
    const kb=flat(); {
      put(kb,slab(KB.w*100,KB.d*100,9,8,1.5),mats.body);
      const cols=15, rows=5, pitch=19.4, key=new THREE.InstancedMesh(slab(17,16.6,3,2.4,.4),dark,cols*rows), m=new THREE.Matrix4(); let n=0;
      for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){m.makeTranslation((c-(cols-1)/2)*pitch,11+r*pitch,8.2); key.setMatrixAt(n++,m)}
      key.castShadow=false; kb.add(key);
    }
    const ms=flat(); put(ms,slab(MS.w*100,MS.d*100,32,29,14),light);
    const mon=flat(); {
      put(mon,slab(MON.foot[0]*100,MON.foot[1]*100,7,12,1.5),mats.body,0,-MON.foot[1]*50);            // 받침
      const neck=put(mon,new THREE.BoxGeometry(46,14,MON.up*100+150),mats.body,0,18,(MON.up*100+150)/2);  // 기둥
      neck.castShadow=true;
      const panel=new THREE.Group(); panel.rotation.x=Math.PI/2-.07; panel.position.set(0,0,MON.up*100); mon.add(panel);   // 화면: 세워서 조금 뒤로 기울임
      put(panel,slab(MON.w*100,MON.h*100,13,7,2),mats.mon); screen(panel,MON.w*100-3,MON.h*100-3,13,6,7,wall(['#8f99a8','#bcc2c9','#dedbd5']),1.5);
    }

    /* 제품이 차지하는 자리(제품 기준, 기기 포함) — corners() 가 불릴 때마다 새로 잼 */
    const fp={x0:-1.3,x1:1.3,z0:-1.5,z1:1.5,h:3};
    const pos={x:0,z:0}, goal={x:0,z:0}; let placed=false, drag=null, floorClip=null, lamps=[];
    const half=()=>({w:desk.w/200,d:desk.d/200});

    function layout(){
      const {w,d}=half();
      if(topMesh){topG.remove(topMesh); topMesh.geometry.dispose()}
      topMesh=put(topG,slab(w*200,d*200,THICK*100,14,1.6),TOP[desk.top],0,-d*100,-THICK*100-.4); topMesh.castShadow=false;
      legMat.color.setScalar(LEGC[desk.top]);
      legs.forEach((m,i)=>m.position.set((i%2?1:-1)*(w-LEG_IN-LEG/2),-THICK-LEG_H/2,(i<2?1:-1)*(d-LEG_IN-LEG/2)));
      arrange();
      if(floorClip)floorClip.set(w*2/SHADOW.size,d*2/SHADOW.size);
    }
    /* 모니터·키보드·마우스 자리. 제품과 겹치면 옆으로 비키고, 비킬 자리도 없으면 clash 에 적어 둠 */
    let clash='';
    function arrange(){
      const {w,d}=half(), left=goal.x+fp.x0-SIDE, right=goal.x+fp.x1+SIDE;                  // 제품이 차지하는 좌우(간격 포함)
      /* want 를 가운데로 왼쪽 a·오른쪽 b 만큼 차지하는 물건을 제품과 안 겹치는 가장 가까운 자리에 */
      const beside=(want,a,b)=>{
        if(want+b<=left||want-a>=right)return want;
        const L=left-b, R=right+a, okL=L-a>=-w+SIDE, okR=R+b<=w-SIDE;
        if(okL&&okR)return Math.abs(L-want)<Math.abs(R-want)?L:R;
        return okL?L:okR?R:null;
      };
      clash='';
      let mx=0; if(desk.mon){const x=beside(0,MON.w/2,MON.w/2); if(x==null)clash='모니터'; else mx=x}
      const kz=d-KB_FRONT, hand=KB.w/2+MS_GAP+MS.w;                                         // hand: 키보드 가운데에서 마우스 오른쪽 끝까지
      const reach=desk.ms?hand:KB.w/2, inFront=goal.z+fp.z1<=kz-KB.d-SIDE;                  // 제품 앞에 키보드 놓을 자리가 있는가
      let kx=desk.mon?mx:0; if((desk.kb||desk.ms)&&!inFront){const x=beside(kx,KB.w/2,reach); if(x==null)clash=clash||'키보드'; else kx=x}
      mon.visible=desk.mon; mon.position.set(mx,0,-d+BACK+MON.foot[1]/2);
      kb.visible=desk.kb; kb.position.set(kx,0,kz);
      ms.visible=desk.ms; ms.position.set(kx+KB.w/2+MS_GAP+MS.w/2,0,kz-.06);
    }
    /* 제품 자리: 버튼이면 그 자리, 끌어 옮겼으면 그 자리. 어느 쪽이든 책상 밖으로 나가지 않게 */
    function aim(){
      const {w,d}=half(), fw=(fp.x1-fp.x0)/2, cx=(fp.x0+fp.x1)/2;
      if(desk.spot){
        const side=Math.max(0,w-EDGE-fw), sx=desk.spot=='left'?-side:desk.spot=='right'?side:0;
        desk.at.x=sx-cx; desk.at.z=-d+BACK-fp.z0;
      }
      goal.x=clamp(desk.at.x,-w-fp.x0,w-fp.x1); goal.z=clamp(desk.at.z,-d-fp.z0,d-fp.z1);
      if(fp.x1-fp.x0>2*w)goal.x=-cx; if(fp.z1-fp.z0>2*d)goal.z=-(fp.z0+fp.z1)/2;          // 책상보다 크면 가운데에
    }
    function tell(){
      const fw=mm(fp.x1-fp.x0), fd=mm(fp.z1-fp.z0);
      if(fw>desk.w||fd>desk.d)return info(`기기를 올린 제품 자리(가로 ${fw}mm · 세로 ${fd}mm)가 이 책상보다 큽니다`);
      const left=mm(pos.x+fp.x0+desk.w/200), right=mm(desk.w/200-pos.x-fp.x1), front=mm(desk.d/200-pos.z-fp.z1);
      if(clash)return info(`${clash} 놓을 자리가 모자랍니다 (제품 자리 가로 ${fw}mm · 세로 ${fd}mm). 제품을 옮기거나 더 큰 책상을 골라 보세요`);
      info(`제품 자리 가로 ${fw}mm · 세로 ${fd}mm (기기 포함)  ·  남는 자리 왼쪽 ${left}mm · 오른쪽 ${right}mm · 앞 ${front}mm`);
    }

    /* 카메라에 담을 점: 책상 네 귀 + 가장 높은 물건 높이. 제품을 옮겨도 화면이 출렁이지 않게 책상 전체를 기준으로 삼음 */
    function corners(own){
      let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9,h=0; for(const p of own){x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z);h=Math.max(h,p.y)}
      Object.assign(fp,{x0,x1,z0,z1,h}); aim(); if(!placed){placed=true;pos.x=goal.x;pos.z=goal.z;apply()} arrange(); tell();
      const {w,d}=half(), top=Math.max(h,desk.mon?MON.up+MON.h:0), o=[];
      for(const x of[-w,w])for(const z of[-d,d])o.push(V(x,0,z),V(x*.8,top,z*.5)); return o;
    }
    function apply(){
      root.position.set(pos.x,0,pos.z);
      for(const l of lamps){l.light.position.copy(l.at).add(root.position); l.light.target.position.set(pos.x,.9,pos.z)}    // 그림자 조명이 제품을 따라감
    }
    function tick(dt,k){
      aim(); const dx=goal.x-pos.x, dz=goal.z-pos.z; if(!dx&&!dz)return false;
      const snap=drag||k>=1||Math.hypot(dx,dz)<.004; pos.x+=snap?dx:dx*k; pos.z+=snap?dz:dz*k; apply(); return true;
    }

    /* 마우스로 제품을 잡아 책상 위에서 끌기 (손가락은 화면 돌리기에 씀) */
    const ray=new THREE.Raycaster(), plane=new THREE.Plane(V(0,1,0),0), hit=V(0,0,0);
    function onDesk(e){const r=stage.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),cam); return ray.ray.intersectPlane(plane,hit)?hit.clone():null}
    function down(e){
      if(e.pointerType!='mouse')return false;
      const p=onDesk(e), box=new THREE.Box3(V(pos.x+fp.x0,0,pos.z+fp.z0),V(pos.x+fp.x1,fp.h,pos.z+fp.z1));
      if(!p||!ray.ray.intersectsBox(box))return false;
      drag={id:e.pointerId,from:p,x:pos.x,z:pos.z}; desk.spot=''; refresh(); stage.setPointerCapture(e.pointerId); stage.classList.add('pd-drag'); return true;
    }
    function move(e){if(!drag||e.pointerId!=drag.id)return; const p=onDesk(e); if(!p)return; desk.at.x=drag.x+p.x-drag.from.x; desk.at.z=drag.z+p.z-drag.from.z; redraw()}
    function up(e){if(drag&&e.pointerId==drag.id){drag=null; stage.classList.remove('pd-drag')}}
    stage.addEventListener('pointermove',move); stage.addEventListener('pointerup',up); stage.addEventListener('pointercancel',up);

    layout();
    return {
      views:ANGLE, maxEl:88, far:260, shadow:SHADOW, corners, tick, down,
      ready({floor,sun,sky}){floorClip=floor.material.uniforms.c.value; floor.position.y=.003; lamps=[sun,sky].map(light=>({light,at:light.position.clone()})); layout()},
      sync(){layout()},
      dispose(){stage.removeEventListener('pointermove',move); stage.removeEventListener('pointerup',up); stage.removeEventListener('pointercancel',up); all.traverse(o=>o.geometry&&o.geometry.dispose()); woodMap.dispose()},
    };
  }

  return {title:'내 책상에 올려 보세요', lead:'책상 크기를 고르면 제품이 실제 비율로 올라갑니다.', views:VIEWS, panelHTML, stageHTML, mount, scene};
};
})();
