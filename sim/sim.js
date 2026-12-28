/* DW STAND 기기 거치 시뮬레이션 (PLUS · PRO 공용)
   사용: const s = mountSim(document.querySelector('#sim'), {product:'plus', base:'sim/', color:'silver'});   // product: 'plus' | 'pro'
         s.setColor('black');  s.destroy();                    mountPlusSim(el, 옵션) = product:'plus'
   base   파일이 있는 폴더 주소 (three.min.js, devices.js, plus.data.js, pro.data.js). 모두 스크립트 태그로 부름
   color  'silver' | 'black'
   url    (선택) 파일 이름을 실제 주소로 바꾸는 함수. 주면 base 대신 씀
   flat   (선택) true면 3D 없이 정면 도면만 (시험용)
   좌표는 블렌더 장면과 같음 (1 = 100mm, 앞 -Y, 위 +Z, 바닥 0). three 쪽에서 뿌리만 -90도 돌림
   PLUS 관절: DW_PLUS_영상.py / PRO 관절·한계·단면 충돌: DW_PRO_장면_HQ.py 의 pose(a2,a1,e,tf,tm,tr) 와 구조 뷰어 */
(function(){
'use strict';
const R=Math.PI/180,KO={laptop:'노트북',tablet:'태블릿',phone:'휴대폰',monitor:'휴대용 모니터'};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),norm=s=>s.toLowerCase().normalize('NFC').replace(/[^0-9a-z가-힣.+]/g,'');
const kg=g=>(Math.round(g/100)/10).toFixed(1);

/* ---------- 옆모습(y,z)에서의 회전·이동 : [cos, sin, y, z] ---------- */
const I=[1,0,0,0],mul=(m,n)=>[m[0]*n[0]-m[1]*n[1],m[1]*n[0]+m[0]*n[1],m[0]*n[2]-m[1]*n[3]+m[2],m[1]*n[2]+m[0]*n[3]+m[3]];
const about=(c,d)=>{const k=Math.cos(d*R),s=Math.sin(d*R);return[k,s,c[0]-k*c[0]+s*c[1],c[1]-s*c[0]-k*c[1]]};
const ap=(m,p)=>[m[0]*p[0]-m[1]*p[1]+m[2],m[1]*p[0]+m[0]*p[1]+m[3]];
const split=h=>[h*.72,h*.28],OPEN=135,LID=80;                                // 노트북 두께(아래판/덮개), 최대로 여는 각도, 덮개 각도(책상 기준)
const tiltOf=s=>Math.atan2(s.b[1]-s.a[1],s.b[0]-s.a[0])/R;                   // 놓이는 면의 원래 기울기
const lidUp=t=>Math.max(LID,t+180-OPEN);
/* 기기의 옆모습 네모들. t: 판이 움직인 뒤 놓이는 면의 기울기(도) */
function devPoly(slot,d,M){const a=ap(M,slot.a),t=(tiltOf(slot)+Math.atan2(M[1],M[0])/R)*R,u=[Math.cos(t),Math.sin(t)],n=[-u[1],u[0]],at=(x,z)=>[a[0]+u[0]*x+n[0]*z,a[1]+u[1]*x+n[1]*z],L=d.d/100,H=d.h/100;
  if(d.kind!='laptop')return[[at(0,0),at(L,0),at(L,H),at(0,H)]];
  const[b,k]=split(H),h=at(L-.06,b),q=lidUp(t/R)*R,v=[Math.cos(q),Math.sin(q)],m=[-v[1],v[0]],T=L-.08,lt=(x,z)=>[h[0]+v[0]*x+m[0]*z,h[1]+v[1]*x+m[1]*z];
  return[[at(0,0),at(L,0),at(L,b),at(0,b)],[lt(0,0),lt(T,0),lt(T,k),lt(0,k)]]}
function gap(A,B){let g=-1e9;for(const P of[A,B])for(let i=0;i<P.length;i++){const q=P[(i+1)%P.length],p=P[i],l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l<1e-6)continue;const n=[(q[1]-p[1])/l,-(q[0]-p[0])/l];let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9;for(const v of A){const d=v[0]*n[0]+v[1]*n[1];a0=Math.min(a0,d);a1=Math.max(a1,d)}for(const v of B){const d=v[0]*n[0]+v[1]*n[1];b0=Math.min(b0,d);b1=Math.max(b1,d)}g=Math.max(g,b0-a1,a0-b1)}return g}
const seatZ=(P,id,p)=>{const s=P.slots.find(x=>x.id==id);return ap(P.M(p)[s.g],s.a)[1]*100};

/* ---------- PLUS ---------- */
const PLUS=(()=>{
  const LOW=[.3605,.1775],UP=[-1.25,.1765],T=(y,z)=>[(560-z)/100-.45,(y+18.75)/100],CLEAR=.03,NEARMAX=80;
  const P={file:'plus',title:'내 기기를 올려 보세요',lead:'쓰고 있는 노트북과 태블릿을 고르면 실제 크기로 올라갑니다.',note:'실제 크기 도면 기준의 참고용 화면입니다. 기기는 일반적인 모양으로 표시합니다.',
    slots:[{id:'rear',n:'뒤 거치대',hint:'노트북',ph:'예: 맥북 14, 그램 16',kinds:['laptop'],g:'wide',w:255,kg:4,inch:16,a:T(-7.45,617.7),b:T(9.85,418),first:'mbp14'},
      {id:'front',n:'앞 거치대',hint:'태블릿 · 휴대폰 · 휴대용 모니터',ph:'예: 아이패드 13, 갤럭시 탭',kinds:['tablet','phone','monitor'],g:'near',w:169,kg:3,inch:13,a:T(13.62,642.6),b:T(15.3,480),first:'ipp11'}],
    start:{arm:42,wide:37,near:60},M(p){const A=about(LOW,-p.arm);return{base:I,arm:A,near:mul(A,about(UP,p.arm+p.near)),wide:mul(A,about(UP,p.arm+p.wide))}},
    ctl:[{k:'arm',n:'높이',lo:0,hi:42,out:p=>Math.round(seatZ(P,'rear',p))+'mm'},{k:'wide',n:'뒤 각도',lo:0,hi:45,out:p=>p.wide+'°'},{k:'near',n:'앞 각도',lo:0,hi:NEARMAX,out:p=>p.near+'°'}],
    order:['base','wide','rear','near','front'],bars:[['arm',[[-.768,-.568],[.572,.772]]]]};
  const plateN=[[UP[0]-.095,UP[1]+.108],[UP[0]+1.72,UP[1]+.108],[UP[0]+1.72,UP[1]+.15],[UP[0]-.095,UP[1]+.15]];
  const[sr,sf]=P.slots,t=tiltOf(sr)*R,plateW=[[0,-.07],[2,-.07],[2,0],[0,0]].map(q=>[sr.a[0]+Math.cos(t)*q[0]-Math.sin(t)*q[1],sr.a[1]+Math.sin(t)*q[0]+Math.cos(t)*q[1]]);
  const clear=(p,D)=>{const m=P.M(p),F=[plateN.map(q=>ap(m.near,q)),...(D.front?devPoly(sf,D.front,m.near):[])],B=[plateW.map(q=>ap(m.wide,q)),...(D.rear?devPoly(sr,D.rear,m.wide):[])];return Math.min(...F.flatMap(a=>B.map(b=>gap(a,b))))};
  const minNear=(p,D)=>{if(!D.rear&&!D.front)return p.wide;for(let v=p.wide;v<=NEARMAX;v++)if(clear({...p,near:v},D)>=CLEAR)return v;return null};
  P.clear=clear;
  P.fix=(p,D,by)=>{let m='',w=45;while(w>0&&minNear({...p,wide:w},D)==null)w--;if(p.wide>w){p.wide=w;m='이 기기 조합에서는 뒤 각도를 더 세울 수 없습니다'}
    const n=minNear(p,D)??NEARMAX;if(p.near<n){p.near=n;m=m||(by=='near'?'더 눕히면 뒤 기기나 거치대에 닿습니다':by?'뒤 기기에 닿지 않게 앞 거치대를 함께 세웠습니다':'')}return m};
  P.set=(p,D,k,v)=>{p[k]=v;return P.fix(p,D,k)};
  return P})();

/* ---------- PRO ---------- */
const PRO=(()=>{
  const S=(z,y)=>[-(z-277)/100,(y+35.85)/100],A2=S(189,-17.4),A1=S(188.9,-17.9),B=S(332.2,59.9),C=S(398,58.3),PITCH=.041;
  const TH2=Math.atan2(58.3+17.4,398-189)/R,TH1=Math.atan2(59.9+17.9,332.2-188.9)/R,CF=24.28,CM=27.01,CR=29.47;    // 도면에 그려진 자세
  const P={file:'pro',title:'내 기기를 올려 보세요',lead:'자리를 고르고 기기를 올려 보세요. 버튼을 누르면 자세가 바뀝니다.',note:'실제 크기 도면 기준의 참고용 화면입니다. 출시 제품과 다를 수 있습니다.',tabs:true,fold:true,
    slots:[{id:'rear',n:'뒤',hint:'노트북',ph:'예: 맥북 14, 그램 16',kinds:['laptop'],g:'rear',w:255,a:S(309.199,63.46),b:S(93.287,185.468),first:'mbp14'},
      {id:'mid',n:'가운데',hint:'태블릿',ph:'예: 아이패드 11, 갤럭시 탭',kinds:['tablet'],g:'mid',w:169,a:S(339.787,71.866),b:S(148.238,169.508),first:'ipp11'},
      {id:'front',n:'앞',hint:'태블릿',ph:'예: 아이패드 13, 갤럭시 탭',kinds:['tablet'],g:'front',w:223,a:S(422.385,66.819),b:S(226.403,155.227),first:'ipa11'}],
    start:{a2:20,a1:75,e:0,tf:60,tm:60,tr:25},
    M(p){const N=about(A2,TH2-p.a2),L=p.e*PITCH,Sl=mul(N,[1,0,-L*Math.cos(TH2*R),L*Math.sin(TH2*R)]),O=about(A1,TH1-p.a1);
      return{base:I,inner:N,slider:Sl,front:mul(Sl,about(C,p.a2-TH2+p.tf-CF)),outer:O,mid:mul(O,about(B,p.a1-TH1+p.tm-CM)),rear:mul(O,about(B,p.a1-TH1+p.tr-CR))}},
    ctl:[{k:'e',n:'앞 길이',lo:0,hi:20,out:p=>Math.round(p.e*4.1)+'mm'},{k:'a1',n:'뒤 높이',lo:2,hi:100,out:p=>Math.round(seatZ(P,'rear',p))+'mm'},{k:'a2',n:'앞 높이',lo:0,hi:100,out:p=>Math.round(seatZ(P,'front',p))+'mm'},
      {k:'tr',n:'뒤 각도',lo:0,hi:75,out:p=>Math.round(p.tr)+'°'},{k:'tm',n:'가운데 각도',lo:-40,hi:85,out:p=>Math.round(p.tm)+'°'},{k:'tf',n:'앞 각도',lo:0,hi:85,out:p=>Math.round(p.tf)+'°'}],
    order:['base','rear','rear*','mid','mid*','front','front*'],bars:[['outer',[[-1.115,-.865],[.865,1.115]]],['slider',[[-.611,-.343],[.343,.611]]]]};
  /* 자세 버튼: 렌더 영상에 쓴 값과 같음 */
  P.pre=[{id:'trio',n:'세 대 거치',p:()=>({...P.start}),off:[]},{id:'two',n:'두 대 거치',p:()=>({...P.start,tm:-34}),off:['mid']},
    {id:'write',n:'필기',p:c=>({a2:10,a1:75,e:20,tf:17,tm:c.tm<0?-34:60,tr:25}),off:c=>c.tm<0?['mid']:[]},{id:'fold',n:'접기',p:()=>({a2:-.4,a1:1.7,e:0,tf:4.1,tm:1.1,tr:6.2}),off:['rear','mid','front']}];
  /* 관절 한계(구조 뷰어): 팔은 책상 기준, 판은 팔-판 사이 각 */
  const LIM=[[-2.4,157.5],[1.6,198.3],[-2.4,182.1],[-60,200],[-60,172.1]],joint=p=>[p.a2,p.a1,180-p.tf-p.a2,180-p.tm-p.a1,180-p.tr-p.a1].every((v,i)=>v>=LIM[i][0]-.05&&v<=LIM[i][1]+.05);
  /* 단면 충돌(구조 뷰어와 같은 방법): 2mm 간격으로 자른 단면끼리 겹치는지 */
  const G=['base','inner','slider','front','outer','mid','rear'],PAIR=[];G.forEach((a,i)=>G.slice(i+1).forEach(b=>{if(a!='inner'||b!='slider')PAIR.push([a,b])}));
  const ID=['rear','mid','front'];ID.forEach((k,i)=>{G.forEach(g=>{if(g!=k)PAIR.push(['*'+k,g])});ID.slice(i+1).forEach(l=>PAIR.push(['*'+k,'*'+l]))});
  const box=o=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(let i=0;i<o.length;i+=2){a=Math.min(a,o[i]);c=Math.max(c,o[i]);b=Math.min(b,o[i+1]);d=Math.max(d,o[i+1])}return[a,b,c,d]},apart=(a,b)=>a[0]>b[2]||b[0]>a[2]||a[1]>b[3]||b[1]>a[3];
  const inside=(x,y,p)=>{let c=false;for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)if((p[i+1]>y)!=(p[j+1]>y)&&x<(p[j]-p[i])*(y-p[i+1])/(p[j+1]-p[i+1])+p[i])c=!c;return c};
  const edges=(r,b)=>{const o=[],p=r.p,n=p.length;for(let i=0;i<n;i+=2){const j=(i+2)%n,x=p[i],y=p[i+1],X=p[j],Y=p[j+1];if(Math.max(x,X)<b[0]||Math.min(x,X)>b[2]||Math.max(y,Y)<b[1]||Math.min(y,Y)>b[3])continue;o.push(x,y,X,Y)}return o};
  const cross=(a,b)=>{const E=edges(a,b.b);if(!E.length)return false;const F=edges(b,a.b);for(let i=0;i<E.length;i+=4)for(let j=0;j<F.length;j+=4){const x=E[i],y=E[i+1],dx=E[i+2]-x,dy=E[i+3]-y,u=F[j]-x,v=F[j+1]-y,U=F[j+2]-x,V=F[j+3]-y;if((dx*v-dy*u)*(dx*V-dy*U)>=0)continue;const ex=F[j+2]-F[j],ey=F[j+3]-F[j+1],p=x-F[j],q=y-F[j+1],s=E[i+2]-F[j],t=E[i+3]-F[j+1];if((ex*q-ey*p)*(ex*t-ey*s)<0)return true}return false};
  let prof=null,cache={};
  P.load=meta=>{prof={};for(const g in meta.prof){prof[g]={};for(const s in meta.prof[g])prof[g][s]=meta.prof[g][s].map(r=>r.map(v=>v*meta.profScale))}};
  const place=(g,m,D)=>{const isD=g[0]=='*',k=isD?g.slice(1):g,M=m[k],key=M.map(v=>v.toFixed(5)).join()+(isD?D[k].id:'');if(cache[g]&&cache[g].key==key)return cache[g];const st={};let bb=[1e9,1e9,-1e9,-1e9];
    const add=(s,o)=>{const b=box(o);(st[s]=st[s]||[]).push({p:o,b});bb=[Math.min(bb[0],b[0]),Math.min(bb[1],b[1]),Math.max(bb[2],b[2]),Math.max(bb[3],b[3])]};
    if(isD){const Q=devPoly(P.slots.find(s=>s.id==k),D[k],M).map(q=>q.flat());for(let i=0;i<=126;i+=2)if(Math.abs(-126.75+2*i)<D[k].w/2)for(const q of Q)add(i,q)}
    else for(const s in prof[g])for(const r of prof[g][s]){const o=new Float64Array(r.length);for(let i=0;i<r.length;i+=2){o[i]=M[0]*r[i]-M[1]*r[i+1]+M[2];o[i+1]=M[1]*r[i]+M[0]*r[i+1]+M[3]}add(s,o)}
    return cache[g]={key,st,bb}};
  P.hit=(p,D)=>{if(!prof)return null;if(!joint(p))return['joint'];const m=P.M(p);
    for(const[a,b]of PAIR){if((a[0]=='*'&&!D[a.slice(1)])||(b[0]=='*'&&!D[b.slice(1)]))continue;const A=place(a,m,D),Q=place(b,m,D);if(apart(A.bb,Q.bb))continue;
      for(const s in A.st){const y=Q.st[s];if(!y)continue;for(const u of A.st[s])for(const v of y)if(!apart(u.b,v.b)&&(cross(u,v)||(a[0]=='*'&&(inside(u.p[0],u.p[1],v.p)||inside(v.p[0],v.p[1],u.p)))))return[a,b]}}
    for(const g of[...G.slice(1),...ID.filter(k=>D[k]).map(k=>'*'+k)])if(place(g,m,D).bb[1]<-.003)return[g,'desk'];return null};
  const NM={base:'바닥판',inner:'앞 다리',slider:'앞 다리',front:'앞 거치대',outer:'뒤 다리',mid:'가운데 거치대',rear:'뒤 거치대',desk:'책상','*rear':'노트북','*mid':'가운데 태블릿','*front':'앞 태블릿'};
  const wa=t=>t+((t.charCodeAt(t.length-1)-44032)%28?'이':'가');
  const say=h=>h[0]=='joint'?'여기까지 움직입니다':h[1]=='desk'?`${wa(NM[h[0]])} 책상에 닿습니다`:`${NM[h[0]]}${(NM[h[0]].charCodeAt(NM[h[0]].length-1)-44032)%28?'과':'와'} ${wa(NM[h[1]])} 닿습니다`;
  P.set=(p,D,k,v)=>{const c=P.ctl.find(x=>x.k==k);v=clamp(v,c.lo,c.hi);if(P.hit(p,D)){p[k]=v;const h=P.hit(p,D);return h?say(h):''}
    const dir=v>p[k]?1:-1;let cur=p[k];while(cur!=v){const nx=Math.abs(v-cur)<=1?v:cur+dir,h=P.hit({...p,[k]:nx},D);if(h){p[k]=cur;return say(h)}cur=nx}p[k]=v;return''};
  /* 고른 기기가 닿으면 가까운 각도를 찾아 맞춤 */
  P.fix=(p,D)=>{const h=P.hit(p,D);if(!h)return'';const o=[];for(let a=-24;a<=24;a+=3)for(let b=-24;b<=24;b+=3)for(const c of[0,-6,6])if(a||b||c)o.push([Math.abs(a)+Math.abs(b)+1.5*Math.abs(c),a,b,c]);o.sort((x,y)=>x[0]-y[0]);
    for(const[,a,b,c]of o){const q={...p,tm:D.mid?p.tm+a:p.tm,tf:p.tf+b,tr:p.tr+c};if((!D.mid&&a)||q.tf<0||q.tf>85||q.tr<0||q.tr>75||q.tm>85)continue;if(!P.hit(q,D)){Object.assign(p,q);return'기기끼리 닿지 않게 각도를 맞췄습니다'}}
    return say(h)+'. 각도나 길이를 바꿔 보세요'};
  /* 접었다 펼 때 움직이는 순서: 판을 먼저 세우고 다리를 올림 (영상과 같음) */
  P.time=(from,to)=>{const lo=from.a1<15,hi=to.a1<15;if(lo==hi)return null;const w={tf:[0,.42],tm:[.16,.58],tr:[.4,.68],a1:[.5,1],a2:[.5,1],e:[.5,1]};if(hi)for(const k in w)w[k]=[1-w[k][1],1-w[k][0]];return w};
  return P})();
const PROD={plus:PLUS,pro:PRO};

/* ---------- 화면 틀 ---------- */
let uid=0;const LOAD={},tint=c=>/black|블랙|검정/i.test(c||'')?'black':'silver';
const slotHTML=(P,s,id)=>`<div class="ps-slot" data-slot="${s.id}"${P.tabs?` role="tabpanel" id="${id}-${s.id}-p" aria-labelledby="${id}-${s.id}-t"`:''}><div class="ps-top"><label for="${id}-${s.id}">${P.tabs?s.n+' 자리':s.n}</label><span>${s.hint}</span></div>
<div class="ps-pick"><input id="${id}-${s.id}" type="text" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="${id}-${s.id}-l" autocomplete="off" spellcheck="false" placeholder="${s.ph}"><button type="button" class="ps-del" aria-label="${s.n} 기기 빼기">빼기</button><ul class="ps-list" id="${id}-${s.id}-l" role="listbox" aria-label="기기 목록" hidden></ul></div>
${s.kg?`<div class="ps-load"><p class="w" aria-live="polite"></p><div class="ps-bar" role="meter" aria-label="${s.n} 무게" aria-valuemin="0" aria-valuemax="${s.kg}"><i></i></div><div class="ps-scale"><span>0</span><span>최대 ${s.kg}kg</span></div><p class="ps-fit"></p></div>`:'<p class="ps-fit" aria-live="polite"></p>'}</div>`;
const html=(P,id,X)=>`<div class="ps-head"><h2>${X.title||P.title}</h2><p>${X.lead||P.lead}</p></div>
<div class="ps-grid"><div class="ps-left"><div class="ps-stage" tabindex="0" role="application" aria-label="거치 화면. 화살표 키로 돌려 볼 수 있습니다."><div class="ps-wait">불러오는 중</div></div>
<div class="ps-tabs ps-views" role="group" aria-label="보는 방향">${(X.views||[['iso','비스듬히'],['front','정면'],['side','옆'],['back','뒤']]).map(([k,t])=>`<button type="button" data-view="${k}">${t}</button>`).join('')}</div>${X.stageHTML?X.stageHTML():''}</div>
<div class="ps-side">${X.panelHTML?X.panelHTML(id):''}<div class="ps-colors" role="group" aria-label="색상"><button type="button" data-color="silver"><i></i>실버</button><button type="button" data-color="black"><i></i>블랙</button></div>
${P.pre?`<div class="ps-pre" role="group" aria-label="자세">${P.pre.map(q=>`<button type="button" data-pre="${q.id}">${q.n}</button>`).join('')}</div>`:''}
${P.tabs?`<div class="ps-tabs ps-seat" role="tablist" aria-label="기기를 올릴 자리">${P.slots.map(s=>`<button type="button" role="tab" id="${id}-${s.id}-t" aria-controls="${id}-${s.id}-p" data-seat="${s.id}">${s.n}</button>`).join('')}</div>`:''}
${P.slots.map(s=>slotHTML(P,s,id)).join('')}
${P.fold?`<button type="button" class="ps-more" aria-expanded="false" aria-controls="${id}-a">각도 직접 조절</button>`:''}
<div class="ps-ang" id="${id}-a"${P.fold?' hidden':''}>${P.ctl.map(c=>`<div><label for="${id}-r-${c.k}">${c.n}</label><input id="${id}-r-${c.k}" data-r="${c.k}" type="range" min="${c.lo}" max="${c.hi}" step="1"><output for="${id}-r-${c.k}"></output></div>`).join('')}</div><p class="ps-lim" aria-live="polite"></p></div></div>
<p class="ps-note">${P.note}</p>`;

window.mountSim=function(el,opt){
  opt=opt||{};const P=PROD[opt.product]||PLUS,id='psim'+(++uid),src=opt.url||(n=>(opt.base||'')+n),$=q=>el.querySelector(q),$$=q=>[...el.querySelectorAll(q)],slot=k=>P.slots.find(s=>s.id==k),X=opt.plugin||{};   // X: 덧붙임(예: desk.js 의 책상). 없으면 빈 것
  el.classList.add('psim');el.innerHTML=html(P,id,X);
  const stage=$('.ps-stage'),still=matchMedia('(prefers-reduced-motion:reduce)');
  const st={p:{...P.start},dev:{},off:[],mode:P.pre?'trio':'',seat:P.tabs?'rear':'',color:tint(opt.color),view:X.views?X.views[0][0]:'iso',on:null};P.slots.forEach(s=>st.dev[s.id]=null);
  st.shown=()=>{const o={};for(const k in st.dev)o[k]=st.off.includes(k)?null:st.dev[k];return o};
  let list=[],scene3=null,meta=null,flat=false,started=false,dead=false;

  /* 상태 -> 글자·막대 */
  const short=d=>d.name.replace(/\s*\(.*\)$/,''),say=t=>{$('.ps-lim').textContent=t||''};
  function panel(){
    for(const s of P.slots){const d=st.dev[s.id],box=$(`[data-slot=${s.id}]`),fit=box.querySelector('.ps-fit'),inp=box.querySelector('input'),off=st.off.includes(s.id);
      if(document.activeElement!==inp)inp.value=d?d.name:'';box.querySelector('.ps-del').hidden=!d;if(P.tabs)box.hidden=st.seat!=s.id;
      const over=d?Math.round((d.w-s.w)/2):0,side=!d?'':over>0?`거치대보다 양옆으로 ${over}mm씩 나옵니다`:'거치대 폭 안에 들어옵니다';
      if(s.kg){const w=box.querySelector('.w'),bar=box.querySelector('.ps-bar'),bad=d&&d.g/1000>s.kg;box.classList.toggle('bad',!!bad);bar.firstChild.style.transform=`translateX(${d?Math.min(0,d.g/10/s.kg-100):-100}%)`;bar.setAttribute('aria-valuenow',d?d.g/1000:0);
        const t=!d?'기기를 고르면 무게가 표시됩니다':bad?`${short(d)} ${kg(d.g)}kg · 권장 무게를 넘습니다`:`${short(d)} ${kg(d.g)}kg · 여유 ${(s.kg-kg(d.g)).toFixed(1)}kg`;if(w.textContent!==t)w.textContent=t;bar.setAttribute('aria-valuetext',t);
        const big=d&&Math.floor(d.inch)>s.inch;fit.classList.toggle('over',!!big);fit.textContent=!d?`권장 크기 ${s.inch}인치까지`:big?`${d.inch}인치 · 권장 크기(${s.inch}인치)를 넘습니다`:`${d.inch}인치 · 권장 크기(${s.inch}인치까지)에 맞습니다`}
      else fit.textContent=!d?'기기를 고르면 크기를 비교합니다':off?(st.mode=='fold'?'접은 자세에서는 기기를 내려 둡니다':'가운데 거치대를 뒤로 넘겨 기기를 내려 둡니다'):side}
    for(const c of P.ctl){const i=$(`[data-r=${c.k}]`),t=c.out(st.p);i.value=st.p[c.k];i.nextElementSibling.textContent=t;i.setAttribute('aria-valuetext',t)}
    const press=(q,k,v)=>$$(q).forEach(b=>b.setAttribute('aria-pressed',b.dataset[k]==v));press('[data-color]','color',st.color);press('[data-view]','view',st.view);press('[data-pre]','pre',st.mode);
    $$('[data-seat]').forEach(b=>{const on=b.dataset.seat==st.seat;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1})}
  const paint=by=>{panel();if(flat)drawFlat();else if(scene3)scene3.sync(by)};
  function setColor(c){st.color=tint(c);paint('color')}
  function preset(id){const q=P.pre.find(x=>x.id==id);if(!q)return;const cur=st.p,off=typeof q.off=='function'?q.off(cur):q.off;st.mode=id;st.off=[...off];st.p=q.p(cur);say(P.fix(st.p,st.shown()));if(st.off.includes(st.seat)&&st.off.length<P.slots.length)st.seat='rear';paint('pose')}

  /* 기기 고르기 */
  function find(s,q){const all=list.filter(d=>s.kinds.includes(d.kind)),t=q.toLowerCase().match(/[a-z가-힣]+|[0-9.]+|\+/g)||[];if(!t.length)return all;
    const whole=norm(q);return all.map(d=>[d._h.includes(whole)?2:t.every(x=>/^[0-9.]+$/.test(x)?d._n.some(n=>n===x||(x.length>1&&n.startsWith(x))):d._h.includes(x))?1:0,d]).filter(x=>x[0]).sort((a,b)=>b[0]-a[0]).map(x=>x[1])}
  for(const s of P.slots){const box=$(`[data-slot=${s.id}]`),inp=box.querySelector('input'),ul=box.querySelector('ul');let hit=[],at=-1;
    const mark=()=>{[...ul.children].forEach((l,i)=>l.setAttribute('aria-selected',i==at));const l=ul.children[at];if(l&&hit.length){inp.setAttribute('aria-activedescendant',l.id);if(l.offsetTop<ul.scrollTop||l.offsetTop+l.offsetHeight>ul.scrollTop+ul.clientHeight)ul.scrollTop=l.offsetTop-8}else inp.removeAttribute('aria-activedescendant')};
    const open=q=>{hit=find(s,q);at=q&&hit.length?0:-1;ul.replaceChildren(...(hit.length?hit.map((d,i)=>{const l=document.createElement('li'),m=document.createElement('small');l.id=`${id}-${s.id}-${i}`;l.setAttribute('role','option');l.append(d.name);m.textContent=`${KO[d.kind]} ${d.inch}″`;l.append(m);l.dataset.i=i;return l}):[Object.assign(document.createElement('li'),{className:'none',textContent:'목록에 없는 기기입니다'})]));ul.hidden=false;ul.scrollTop=0;inp.setAttribute('aria-expanded','true');mark()};
    const close=()=>{ul.hidden=true;inp.setAttribute('aria-expanded','false');inp.removeAttribute('aria-activedescendant')};
    const pick=d=>{st.dev[s.id]=d;inp.value=d?d.name:'';close();if(d&&st.off.includes(s.id)){st.on=s.id;return preset('trio')}st.on=s.id;say(P.fix(st.p,st.shown(),'pick'));paint('pick-'+s.id)};
    inp.addEventListener('focus',()=>{inp.select();open('')});inp.addEventListener('click',()=>{if(ul.hidden)open('')});inp.addEventListener('input',()=>open(inp.value));
    inp.addEventListener('blur',()=>{close();const d=st.dev[s.id];inp.value=d?d.name:''});
    inp.addEventListener('keydown',e=>{if(e.isComposing)return;if(e.key=='ArrowDown'||e.key=='ArrowUp'){e.preventDefault();if(ul.hidden)open('');else if(hit.length){at=(at+(e.key=='ArrowDown'?1:at<0?0:-1)+hit.length)%hit.length;mark()}}else if(e.key=='Enter'&&!ul.hidden){e.preventDefault();if(hit[at])pick(hit[at])}else if(e.key=='Escape'&&!ul.hidden){e.stopPropagation();close()}});
    ul.addEventListener('mousedown',e=>e.preventDefault());ul.addEventListener('click',e=>{const l=e.target.closest('[data-i]');if(l){pick(hit[+l.dataset.i]);if(matchMedia('(pointer:coarse)').matches)inp.blur()}});
    box.querySelector('.ps-del').addEventListener('click',()=>{pick(null);if(!matchMedia('(pointer:coarse)').matches){inp.focus();close()}})}
  $$('[data-r]').forEach(i=>i.addEventListener('input',()=>{const k=i.dataset.r;if(+i.value!=Math.round(st.p[k]))st.mode='';say(P.set(st.p,st.shown(),k,+i.value));paint(k)}));
  $$('[data-color]').forEach(b=>b.addEventListener('click',()=>setColor(b.dataset.color)));
  $$('[data-view]').forEach(b=>b.addEventListener('click',()=>{st.view=b.dataset.view;panel();if(scene3)scene3.view(st.view)}));
  $$('[data-pre]').forEach(b=>b.addEventListener('click',()=>preset(b.dataset.pre)));
  $$('[data-seat]').forEach((b,i,a)=>{b.addEventListener('click',()=>{st.seat=b.dataset.seat;paint('seat')});b.addEventListener('keydown',e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(d){e.preventDefault();const n=a[(i+d+a.length)%a.length];n.click();n.focus()}})});
  if(P.fold)$('.ps-more').addEventListener('click',e=>{const a=$('.ps-ang');a.hidden=!a.hidden;e.currentTarget.setAttribute('aria-expanded',!a.hidden)});

  if(X.mount)X.mount(el,st,()=>paint('ext'));

  /* 3D를 못 쓰는 기기: 정면 도면 그림 */
  function goFlat(){if(flat)return;flat=true;stage.querySelectorAll('canvas,.ps-over').forEach(x=>x.remove());stage.classList.add('on');stage.style.cursor='default';stage.removeAttribute('tabindex');stage.setAttribute('role','img');stage.setAttribute('aria-label','거치 정면 도면');$('.ps-views').style.display='none';drawFlat()}
  function drawFlat(){if(!meta)return;const M=P.M(st.p),O=[],D=st.shown(),col=st.color=='silver'?['#d9dadd','#a4a5a9']:['#38383b','#19191b'],Y=v=>-v*100;let top=0;
    const rect=(x0,x1,z0,z1,f,r)=>{top=Math.max(top,z1);O.push(`<rect x="${x0*100}" y="${Y(z1)}" width="${(x1-x0)*100}" height="${Math.max(2,(z1-z0)*100)}" rx="${r||3}" fill="${f}" stroke="${col[1]}" stroke-width=".8"/>`)};
    const span=(q,m)=>{const v=q.map(a=>ap(m,a)[1]);return[Math.min(...v),Math.max(...v)]};
    const plate=g=>{const e=meta.ext[g];rect(e.x[0],e.x[1],...span(e.p,M[g]),col[0],4)};
    const device=k=>{const s=slot(k),d=D[k];if(!d)return;devPoly(s,d,M[s.g]).forEach((q,i,a)=>{const z=q.map(v=>v[1]),lo=Math.min(...z),hi=Math.max(...z),lap=d.kind=='laptop',scr=lap?i:1;rect(-d.w/200,d.w/200,lo,hi,lap?'#d2d3d6':'#2a2c31',9);if(scr&&hi-lo>.2)O.push(`<rect x="${-d.w/2+6}" y="${Y(hi)+6}" width="${d.w-12}" height="${(hi-lo)*100-12}" rx="6" fill="${lap?'#8f99a6':'#c3c6cb'}"/>`)});
      const e=span([s.a,[s.a[0]-.02,s.a[1]+.12]],M[s.g]);rect(-s.w/200,s.w/200,e[0]-.04,e[1],col[0],3)};
    const bars=()=>P.bars.forEach(([g,xs])=>{const z=span(meta.ext[g].p,M[g]);xs.forEach(x=>rect(x[0],x[1],...z,col[0],3))});
    P.slots.forEach((s,i)=>{if(i==P.slots.length-1)bars();plate(s.g);device(s.id)});plate('base');
    const dim=(k,y,ya)=>{const s=slot(k),d=D[k];if(!d)return;const p=s.w/2,w=d.w/2,o=Math.round(w-p),q=Math.max(w,p);O.push(`<path class="dim" d="M${-q} ${y}H${q}M${-w} ${y-4}v8M${w} ${y-4}v8M${-p} ${y-4}v8M${p} ${y-4}v8"/><text x="0" y="${y+ya}">${o>0?`거치대 ${s.w}mm · 양옆 ${o}mm씩`:`거치대 폭 ${s.w}mm 안쪽`}</text>`)};
    const ty=Y(top)-12;dim(P.tabs&&st.seat!='front'?st.seat:'rear',ty,-9);dim('front',16,19);
    stage.querySelectorAll('svg').forEach(x=>x.remove());stage.insertAdjacentHTML('beforeend',`<svg class="ps-flat" aria-hidden="true" viewBox="-215 ${ty-30} 430 ${75-ty}">${O.join('')}</svg>`)}

  /* 불러오기: 화면 가까이 왔을 때만 */
  const script=n=>{const u=src(n);return LOAD[u]=LOAD[u]||new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>{delete LOAD[u];s.remove();no(Error(n))};document.head.append(s)})};
  const has=(k,n)=>window.SIMDATA&&SIMDATA[k]?Promise.resolve():script(n),bytes=b=>{const s=atob(b),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return a.buffer};
  async function start(){if(started)return;started=true;
    await Promise.allSettled([has('devices','devices.js'),has(P.file,P.file+'.data.js')]);const DB=window.SIMDATA||{};list=(DB.devices||[]).map(d=>({...d}));meta=DB[P.file]?DB[P.file].meta:null;
    if(dead)return;if(meta&&P.load)P.load(meta);
    for(const d of list){d._h=norm(d.name+d.ko+(d.alias||'')+d.maker);d._n=[...new Set((d.name+' '+d.ko+' '+(d.alias||'')+' '+d.inch+' '+Math.floor(d.inch)).match(/[0-9.]+/g)||[])]}
    for(const s of P.slots)st.dev[s.id]=list.find(d=>d.id==s.first)||null;P.fix(st.p,st.shown());panel();
    if(opt.flat)return goFlat();
    try{const c=document.createElement('canvas');if(!(c.getContext('webgl2')||c.getContext('webgl')))throw Error('webgl');
      if(!(window.THREE&&THREE.PMREMGenerator))await script('three.min.js');if(dead)return;
      scene3=build(P,stage,meta,bytes(DB[P.file].bin),st,still,()=>{if(st.view){st.view='';panel()}},()=>{scene3=null;goFlat()},X);stage.classList.add('on')}
    catch(e){if(scene3)scene3.stop();scene3=null;if(!dead)goFlat()}}
  const io=new IntersectionObserver(es=>{const v=es[es.length-1].isIntersecting;if(v)start();if(scene3)scene3.show(v)},{rootMargin:'240px'});io.observe(el);
  panel();
  return{setColor,destroy(){if(dead)return;dead=true;io.disconnect();if(scene3)scene3.stop();scene3=null;el.innerHTML='';el.classList.remove('psim')},
    get _test(){return{P,st,list,three:scene3,find,bad:P.hit?P.hit(st.p,st.shown()):P.clear(st.p,st.shown())<0}}}};
window.mountPlusSim=(el,opt)=>window.mountSim(el,{...opt,product:'plus'});

/* ---------- 3D ---------- */
function build(P,stage,meta,bin,st,still,onTurn,onLost,X){
  const L={top:3.4,key:2.6,rim:2.4,front:1.55,back:1.9,sun:.3};
  const V=(x,y,z)=>new THREE.Vector3(x,y,z),cv=document.createElement('canvas');stage.prepend(cv);
  const rn=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});
  rn.setPixelRatio(Math.min(Math.max(devicePixelRatio||1,1.5),2));rn.toneMapping=THREE.LinearToneMapping;rn.toneMappingExposure=1;rn.shadowMap.enabled=true;rn.shadowMap.type=THREE.VSMShadowMap;rn.shadowMap.autoUpdate=false;
  const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(14,1,2,60),root=new THREE.Group();root.rotation.x=-Math.PI/2;sc.add(root);

  /* 촬영장 조명: 상자마다 가운데가 밝고 가장자리로 사라지는 빛(PRO 렌더의 위쪽 창빛 + 좌우 긴 빛) */
  {const e=new THREE.Scene(),m0=c=>new THREE.MeshBasicMaterial({color:new THREE.Color(c,c,c),side:THREE.DoubleSide}),b=(x,y,z,w,h,d,c)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m0(c));m.position.set(x,y,z);e.add(m)};
    const soft=(x,y,z,w,h,c,p,o)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{c:{value:c},p:{value:p}},vertexShader:'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float c,p;varying vec2 u;void main(){vec2 q=1.-abs(u);float k=smoothstep(0.,p,q.x)*smoothstep(0.,p,q.y);gl_FragColor=vec4(vec3(.17+c*k),1.);}'}));m.position.set(x,y,z);m.lookAt(o||0,1,0);e.add(m)};
    b(0,5,0,26,14,26,.17);b(0,-1.95,0,25,.1,25,.46);
    soft(-1.5,10.8,-4,13,8,L.top,.9);soft(-11,5,4.5,5,11,L.key,.8);soft(11,4.6,-2.5,2.6,10,L.rim,.7);soft(5,7.6,9,17,9,L.front,1);soft(0,5,-12,20,7,L.back,.9);
    const p=new THREE.PMREMGenerator(rn);sc.environment=p.fromScene(e,.02).texture;p.dispose()}
  const lamp=(x,y,z,c,r)=>{const l=new THREE.DirectionalLight(0xffffff,c);l.position.set(x,y,z);l.target.position.set(0,.9,0);l.castShadow=true;l.shadow.mapSize.set(r>9?512:1024,r>9?512:1024);Object.assign(l.shadow.camera,{left:-3.8,right:3.8,top:3.8,bottom:-3.8,near:2,far:18});l.shadow.radius=r;l.shadow.blurSamples=25;l.shadow.bias=-.0004;l.shadow.normalBias=.02;sc.add(l,l.target);return l};
  const sun=lamp(-4.2,8.4,4.4,L.sun,9),sky=lamp(.6,10,1.2,.2,24);

  const mat=(c,m,r)=>new THREE.MeshStandardMaterial({color:new THREE.Color(c,c,c),metalness:m,roughness:r});
  const M={alu:mat(.66,1,.36),pad:mat(.2,0,.66),cap:mat(.27,0,.6),pla:mat(.2,0,.6),steel:mat(.76,1,.16),scr:mat(.78,1,.2),nyl:mat(.012,0,.5)};
  if(P===PRO)M.alu.side=THREE.DoubleSide;
  /* 아노다이징 알루미늄: 고운 입자(가까이 볼 때만), 가려진 곳은 반사도 어두워짐 */
  const N3='float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}';
  const finish=(m,g,o)=>{m.onBeforeCompile=q=>{q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vO,vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvO=position;vW=((modelMatrix*vec4(position,1.)).xyz-vec3(0.,1.2,0.))*vec3(.17,.20,.17);');
    q.fragmentShader=q.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vO,vW;'+N3)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      float gw=length(fwidth(vO))*170.,gk=1.-smoothstep(.45,1.5,gw);vec3 gp=vO*170.;float ga=n3(gp),gb=n3(gp+37.),gc=n3(gp*.47+11.);normal=normalize(normal+(vec3(ga,gb,gc)-.5)*${g}*gk);`)
      .replace('#include <envmap_physical_pars_fragment>',THREE.ShaderChunk.envmap_physical_pars_fragment.replace('reflectVec = inverseTransformDirection( reflectVec, viewMatrix );','reflectVec = normalize(inverseTransformDirection( reflectVec, viewMatrix )+vW);'))
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      #if NUM_DIR_LIGHT_SHADOWS > 1
      float o0=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]),o1=getShadow(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,directionalLightShadows[1].shadowBias,directionalLightShadows[1].shadowRadius,vDirectionalShadowCoord[1]);
      float oc=mix(${o},1.,o1)*mix(.96,1.,o0);reflectedLight.indirectSpecular*=oc;reflectedLight.indirectDiffuse*=oc;
      #endif`)};m.customProgramCacheKey=()=>'f'+g+o};
  const D={body:mat(.56,1,.4),dark:mat(.014,.1,.2),well:mat(.44,1,.5),key:mat(.02,0,.55),mon:mat(.06,.6,.45)};
  function wall(a){const c=document.createElement('canvas');c.width=512;c.height=340;const g=c.getContext('2d'),l=g.createLinearGradient(0,0,512,340);a.forEach((x,i)=>l.addColorStop(i/(a.length-1),x));g.fillStyle=l;g.fillRect(0,0,512,340);const r=g.createRadialGradient(390,60,10,390,60,330);r.addColorStop(0,'#ffffff59');r.addColorStop(1,'#ffffff00');g.fillStyle=r;g.fillRect(0,0,512,340);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshBasicMaterial({map:t,toneMapped:false})}
  finish(M.alu,'.10','.62');for(const n of['pad','cap','pla'])finish(M[n],'.16','.55');finish(D.body,'.06','.6');D.dark.envMapIntensity=.35;
  const W={rear:wall(['#8d98a6','#b9bfc6','#dcd9d3']),mid:wall(['#a9b1b0','#c9ccc6','#e2dfd6']),front:wall(['#b7bcc4','#d2d1cf','#e6e1da'])};

  /* 제품: 묶음마다 옆모습 회전·이동을 그대로 행렬로 */
  const G={};for(const g in P.M(st.p)){G[g]=new THREE.Group();G[g].matrixAutoUpdate=false;root.add(G[g])}
  for(const p of meta.parts){const g=new THREE.BufferGeometry(),q=new Int16Array(bin,p.v,p.n*4),v=new Float32Array(p.n*3),n8=new Int8Array(bin,p.v,p.n*8),n=new Float32Array(p.n*3);
    for(let i=0;i<p.n;i++){for(let c=0;c<3;c++)v[i*3+c]=q[i*4+c]*meta.scale;let x=n8[i*8+6]/127,y=n8[i*8+7]/127;const z=1-Math.abs(x)-Math.abs(y);if(z<0){const a=x;x=(1-Math.abs(y))*(x<0?-1:1);y=(1-Math.abs(a))*(y<0?-1:1)}const l=Math.hypot(x,y,z);n[i*3]=x/l;n[i*3+1]=y/l;n[i*3+2]=z/l}
    g.setAttribute('position',new THREE.BufferAttribute(v,3));g.setAttribute('normal',new THREE.BufferAttribute(n,3));g.setIndex(new THREE.BufferAttribute(p.w==2?new Uint16Array(bin,p.i,p.f):new Uint32Array(bin,p.i,p.f),1));
    const m=new THREE.Mesh(g,M[p.m]);m.castShadow=m.receiveShadow=true;m.frustumCulled=false;G[p.g].add(m)}

  /* 기기: 로고 없는 일반형. 단위 mm, 자리 기준 X 오른쪽 · Y 판을 따라 위 · Z 판에서 바깥 */
  const slab=(w,h,d,r,b)=>{b=Math.min(b,d/2-.05);const s=new THREE.Shape(),x=w/2-b,y=h/2-b,q=Math.max(.5,r-b);s.moveTo(-x+q,-y);s.lineTo(x-q,-y);s.absarc(x-q,-y+q,q,-Math.PI/2,0);s.lineTo(x,y-q);s.absarc(x-q,y-q,q,0,Math.PI/2);s.lineTo(-x+q,y);s.absarc(-x+q,y-q,q,Math.PI/2,Math.PI);s.lineTo(-x,-y+q);s.absarc(-x+q,-y+q,q,Math.PI,Math.PI*1.5);
    const g=new THREE.ExtrudeGeometry(s,{depth:d-2*b,bevelEnabled:b>0,bevelThickness:b,bevelSize:b,bevelSegments:3,curveSegments:10});g.translate(0,h/2,b);return g};
  const face=(w,h,r)=>{const q=slab(w,h,.1,r,0),g=new THREE.ShapeGeometry(q.parameters.shapes,10).translate(0,h/2,0),p=g.attributes.position,u=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){u[i*2]=p.getX(i)/w+.5;u[i*2+1]=p.getY(i)/h}q.dispose();g.setAttribute('uv',new THREE.BufferAttribute(u,2));return g};
  const put=(g,geo,m,x,y,z,sh)=>{const o=new THREE.Mesh(geo,m);o.position.set(x||0,y||0,z||0);o.castShadow=sh!==0;o.receiveShadow=true;g.add(o);return o};
  function screen(g,w,h,z,r,b,m,y0){put(g,face(w,h,r),D.dark,0,y0,z+.12,0);put(g,face(w-2*b,h-2*b,Math.max(2,r-b)),m,0,y0+b,z+.24,0)}
  function laptop(d,W_){const g=new THREE.Group(),[b,l]=split(d.h),k=d.w/356,q=d.d/248;put(g,slab(d.w,d.d,b,11,1.6),D.body);
    const kw=Math.min(d.w-34,274),ky=102*q,u=kw/14.26,ks=.93;put(g,face(kw+6,6*18.6*ks+3,4),D.well,0,ky-3,b+.02,0);
    const im=new THREE.InstancedMesh(slab(u*.9,16.2*ks,1,2,.3),D.key,84),mm=new THREE.Matrix4();let n=0;for(let i=0;i<6;i++)for(let j=0;j<14;j++){mm.makeScale(1,i==5?.58:1,1);mm.setPosition((j-6.5)*u*1.018,ky+i*18.6*ks,b-.35);im.setMatrixAt(n++,mm)}g.add(im);
    put(g,face(128*Math.max(.85,k),Math.min(79*q,ky-14),5),D.well,0,7,b+.02,0);
    const L=new THREE.Group();L.position.set(0,d.d-6,b);put(L,slab(d.w,d.d-8,l,11,1.2),D.body);screen(L,d.w-3,d.d-11,l,9.5,6,W_,1.5);g.add(L);g.userData.lid=L;return g}
  function tablet(d,W_){const g=new THREE.Group(),r=d.kind=='phone'?13:d.kind=='monitor'?6:15;put(g,slab(d.w,d.d,d.h,r,d.kind=='monitor'?1.2:Math.min(1.8,d.h*.3)),d.kind=='monitor'?D.mon:D.body);screen(g,d.w-2.4,d.d-2.4,d.h,r-1.2,d.kind=='phone'?2.5:7.3,W_,1.2);return g}
  const seat={},dev={},cur_={},up={};      // 자리, 올린 기기, 어떤 기기인지, 들린 정도(1=다 들림)
  for(const s of P.slots){const o=seat[s.id]=new THREE.Group();o.position.set(0,s.a[0],s.a[1]);o.rotation.x=tiltOf(s)*R;o.scale.setScalar(.01);G[s.g].add(o);dev[s.id]=null;cur_[s.id]=null;up[s.id]={r:0,far:false}}
  function load(k,d){const o=dev[k];if(o){seat[k].remove(o);o.traverse(x=>x.geometry&&x.geometry.dispose())}dev[k]=null;cur_[k]=d||null;if(d){dev[k]=(d.kind=='laptop'?laptop:tablet)(d,W[k]);seat[k].add(dev[k])}}

  /* 덧붙임: 장면에 물건을 더하고 카메라·그림자 범위를 바꿈. 없으면 아래에서 모두 기본값을 씀
     ext = {views, maxEl, far, shadow:{size,res}, corners(제품 모서리)->카메라에 담을 점들, ready({floor,sun,sky}), down(e)->잡았으면 true, tick(dt,k)->움직였으면 true, sync(), dispose()} */
  const ext=X.scene?X.scene({THREE,sc,cam,root,stage,st,make:{slab,face,put,screen,mat,wall},mats:D,redraw:()=>{dirty=true;kick()}}):{};

  /* 바닥 그림자: 아래에서 깊이를 찍고 번지게 */
  const N=ext.shadow?ext.shadow.res:512,S=ext.shadow?ext.shadow.size:7.2,rt=()=>new THREE.WebGLRenderTarget(N,N),A=rt(),B=rt(),oc=new THREE.OrthographicCamera(-S/2,S/2,S/2,-S/2,0,2.2);
  oc.position.set(0,-.002,0);oc.up.set(0,0,1);oc.lookAt(0,1,0);
  const dm=new THREE.MeshDepthMaterial({side:THREE.DoubleSide});dm.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );','float k=1.0-fragCoordZ;gl_FragColor=vec4(0.,0.,0.,k*k);')};
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:{t:{value:null},d:{value:new THREE.Vector2()}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D t;uniform vec2 d;varying vec2 u;void main(){float a=0.,w=0.;for(int i=-7;i<=7;i++){float f=float(i),g=exp(-f*f/22.);a+=texture2D(t,u+d*f).a*g;w+=g;}gl_FragColor=vec4(0.,0.,0.,a/w);}',depthTest:false,depthWrite:false,blending:THREE.NoBlending}));quad.frustumCulled=false;
  const qs=new THREE.Scene();qs.add(quad);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(S,S),new THREE.ShaderMaterial({uniforms:{t:{value:A.texture},o:{value:.5},c:{value:new THREE.Vector2(1,1)}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform sampler2D t;uniform float o;uniform vec2 c;varying vec2 u;void main(){if(abs(u.x-.5)>c.x*.5||abs(u.y-.5)>c.y*.5)discard;vec2 e=smoothstep(vec2(0.),vec2(.12),u)*smoothstep(vec2(0.),vec2(.12),1.-u);gl_FragColor=vec4(.05,.05,.06,texture2D(t,vec2(u.x,1.-u.y)).a*o*e.x*e.y);}',transparent:true,depthWrite:false}));floor.rotation.x=-Math.PI/2;sc.add(floor);
  function ground(){floor.visible=false;const env=sc.environment;sc.environment=null;sc.overrideMaterial=dm;rn.setClearAlpha(0);rn.setRenderTarget(A);rn.clear();rn.render(sc,oc);sc.overrideMaterial=null;sc.environment=env;
    for(const k of[1.15,2.4,.7]){quad.material.uniforms.t.value=A.texture;quad.material.uniforms.d.value.set(k/N,0);rn.setRenderTarget(B);rn.render(qs,oc);quad.material.uniforms.t.value=B.texture;quad.material.uniforms.d.value.set(0,k/N);rn.setRenderTarget(A);rn.render(qs,oc)}
    rn.setRenderTarget(null);floor.visible=true}
  if(ext.far)cam.far=ext.far;if(ext.ready)ext.ready({floor,sun,sky});

  /* 카메라: 기기까지 다 들어오게 거리를 맞춤 */
  const VIEW=ext.views||{iso:[-34,17],front:[0,3],side:[87,4],back:[180,12]},EL=ext.maxEl||55,v0=VIEW[st.view]||[-34,17],cur={az:v0[0],el:v0[1]},goal={az:v0[0],el:v0[1]};
  const pose={...st.p};let mats=P.M(pose);
  function setPose(){mats=P.M(pose);for(const g in G){const m=mats[g];G[g].matrix.set(1,0,0,0,0,m[0],-m[1],m[2],0,m[1],m[0],m[3],0,0,0,1);G[g].matrixWorldNeedsUpdate=true}
    for(const s of P.slots){const o=dev[s.id],u=up[s.id];if(!o)continue;const t=tiltOf(s)+Math.atan2(mats[s.g][1],mats[s.g][0])/R;if(o.userData.lid)o.userData.lid.rotation.x=(lidUp(t)-t)*R;
      const h=u.far?340*u.r:42*u.r*u.r,q=u.far?t*R:0;o.position.set(0,Math.sin(q)*h,Math.cos(q)*h);o.visible=!(u.far&&u.r>.995)}
    root.updateMatrixWorld(true)}
  const corners=()=>ext.corners?ext.corners(own(true)):own();
  function own(bare){const o=[];   // bare: 그림자 여유 없이 제품과 기기의 실제 모서리만
  for(const g in meta.ext){const e=meta.ext[g],m=mats[g];for(const q of e.p){const p=ap(m,q);o.push(V(e.x[0],p[1],-p[0]),V(e.x[1],p[1],-p[0]))}}
    for(const s of P.slots){const d=cur_[s.id];if(d)for(const q of devPoly(s,d,mats[s.g]))for(const p of q){o.push(V(-d.w/200,p[1],-p[0]),V(d.w/200,p[1],-p[0]));if(!bare&&p[1]<1.6)o.push(V(-d.w/200-.15,0,-p[0]+.12),V(d.w/200+.15,0,-p[0]+.12))}}return o}   // 바닥 그림자 자리까지
  function fit(az,el){const asp=cam.aspect,tv=Math.tan(cam.fov*R/2),a=az*R,e=el*R,f=V(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)),r=V(Math.cos(a),0,-Math.sin(a)),u=V().crossVectors(f,r);
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;const P=corners().map(p=>{const q=[p.dot(r),p.dot(u),p.dot(f)];x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1]);return q}),cx=(x0+x1)/2,cy=(y0+y1)/2,fr=clamp(1-Math.abs(((az+540)%360+360)%360-180)/20,0,1),mx=.92-.03*fr,my=.9-.07*fr;
    let d=4;for(const q of P)d=Math.max(d,q[2]+Math.abs(q[0]-cx)/(tv*asp*mx),q[2]+Math.abs(q[1]-cy)/(tv*my));return{d,cx,cy,f,r,u}}
  let F=null;
  function place(k){const t=fit(cur.az,cur.el);if(!F||k>=1)F={d:t.d,cx:t.cx,cy:t.cy};else for(const n in F)F[n]+=(t[n]-F[n])*k;
    const c=t.r.clone().multiplyScalar(F.cx).addScaledVector(t.u,F.cy);cam.position.copy(c).addScaledVector(t.f,F.d);cam.lookAt(c);cam.updateMatrixWorld();return Math.abs(t.d-F.d)+Math.abs(t.cx-F.cx)+Math.abs(t.cy-F.cy)}

  /* 정면 치수선 */
  const ov=document.createElementNS('http://www.w3.org/2000/svg','svg');ov.setAttribute('class','ps-over');ov.setAttribute('aria-hidden','true');stage.append(ov);
  let w=0,h=0;const px=(x,y,z)=>{const p=V(x,z,-y).project(cam);return[(p.x+1)*w/2,(1-p.y)*h/2]};
  function dims(){const calm=!tl&&P.slots.every(s=>!up[s.id].r),on=calm&&!ext.corners&&Math.abs(((cur.az+540)%360+360)%360-180)<4&&cur.el<10;ov.style.opacity=on?1:0;if(!on)return;
    const o=[],n1=v=>v.toFixed(1),L=(a,b,c)=>o.push(`<line${c?` class="${c}"`:''} x1="${n1(a[0])}" y1="${n1(a[1])}" x2="${n1(b[0])}" y2="${n1(b[1])}"/>`),X=(x,y,t,c)=>o.push(`<text${c?` class="${c}"`:''} x="${n1(x)}" y="${n1(y)}">${t}</text>`);
    let lo=[0,1e9];for(const p of meta.ext.base.p)if(p[0]<lo[0]||p[0]==lo[0]&&p[1]<lo[1])lo=p;
    for(const s of P.slots){const d=cur_[s.id];if(!d||(st.seat&&st.seat!=s.id))continue;const below=s.id=='front',a=ap(mats[s.g],s.a),q=devPoly(s,d,mats[s.g]),e=below?a:q[q.length-1][d.kind=='laptop'?1:2],line=below?px(0,lo[0],0)[1]+16:px(0,e[0],e[1])[1]-20,dir=below?1:-1;
      const p=s.w/200,W=d.w/200,big=s.inch&&Math.floor(d.inch)>s.inch,ex=Math.round((d.w-s.w)/2),el=px(-W,e[0],e[1]),er=px(W,e[0],e[1]),pl=px(-p,a[0],a[1]),pr=px(p,a[0],a[1]);
      for(const v of[el,er])L(v,[v[0],line-5*dir],'ext');for(const v of[pl,pr])L(v,[v[0],line-5*dir],'ext far');
      for(const x of[el[0],pl[0],pr[0],er[0]])L([x,line-4],[x,line+4]);L([Math.min(el[0],pl[0]),line],[Math.max(er[0],pr[0]),line]);
      const ty=dir<0?line-9:line+18;if(ex>0){X((el[0]+pl[0])/2,ty,ex+'mm',big?'over':'');X((er[0]+pr[0])/2,ty,ex+'mm',big?'over':'')}X(w/2,ty,ex>0?`거치대 ${s.w}mm`:`거치대 폭 ${s.w}mm 안쪽`)}
    ov.innerHTML=o.join('')}

  /* 자세 버튼: 닿는 기기를 먼저 들어 올리고 -> 거치대를 움직이고 -> 다시 앉힘 */
  let tl=null;const ez=x=>x*x*(3-2*x),K=Object.keys(pose);
  function mix(from,to,win,t){const o={};for(const k of K){const w=win?win[k]:[0,1],x=ez(clamp((t-w[0])/(w[1]-w[0]),0,1));o[k]=from[k]+(to[k]-from[k])*x}return o}
  /* 접거나 펼 때는 세 대 거치 자세를 거쳐 감(판끼리 닿지 않는 길) */
  function route(from,to){if(!P.time||!P.time(from,to))return[{from,to,win:null,b:.95}];const m={...P.start},d=(a,b)=>K.some(k=>Math.abs(a[k]-b[k])>2),up_=from.a1<15,o=[];
    if(up_){o.push({from,to:m,win:P.time(from,m),b:1.5});if(d(m,to))o.push({from:m,to,win:null,b:.8})}else{if(d(from,m)){o.push({from,to:m,win:null,b:.8});from=m}o.push({from,to,win:P.time(from,to),b:1.5})}return o}
  function along(seg,t){let n=0,all=seg.reduce((a,x)=>a+x.b,0);t*=all;while(n<seg.length-1&&t>seg[n].b)t-=seg[n++].b;const q=seg[n];return mix(q.from,q.to,q.win,clamp(t/q.b,0,1))}
  function plan(){const next=st.shown(),from={...pose},to={...st.p},seg=route(from,to),stay={},lift=[];
    for(const s of P.slots){const k=s.id;if(cur_[k]&&next[k]&&cur_[k].id==next[k].id&&!up[k].r)stay[k]=next[k];else if(cur_[k]||next[k])lift.push(k)}
    if(P.hit)for(let i=1;i<20;i++){const p=along(seg,i/20);let h,n=0;while(n++<4&&(h=P.hit(p,stay))){const b=h.filter(x=>x[0]=='*').map(x=>x.slice(1));if(!b.length)break;for(const k of b){delete stay[k];lift.push(k)}}}
    const wait=lift.some(k=>cur_[k]);tl={t:0,to,seg,lift,next,r0:Object.fromEntries(lift.map(k=>[k,cur_[k]?up[k].r:1])),a:wait?.42:0,b:seg.reduce((a,x)=>a+x.b,0),c:lift.some(k=>next[k])?.55:0,swap:false};
    for(const k of lift)up[k].far=true;if(still.matches){for(const s of P.slots){load(s.id,next[s.id]);up[s.id]={r:0,far:false}}Object.assign(pose,to);tl=null}}
  function run(dt){const T=tl;T.t+=dt;const x=T.a?clamp(T.t/T.a,0,1):1,y=clamp((T.t-T.a)/T.b,0,1),z=T.c?clamp((T.t-T.a-T.b)/T.c,0,1):1;
    for(const k of T.lift)up[k].r=z>0?(1-z)**3:T.r0[k]+(1-T.r0[k])*x*x;
    if(x>=1&&!T.swap){T.swap=true;for(const k of T.lift)load(k,T.next[k])}
    Object.assign(pose,y>=1?T.to:along(T.seg,y));if(z>=1&&y>=1){for(const k of T.lift)up[k]={r:0,far:false};tl=null}}

  /* 그리기: 바뀔 때만 */
  let raf=0,vis=true,last=0,dirty=true,ends=false;
  const size=()=>{const r=stage.getBoundingClientRect();if(!r.width||ends)return;w=r.width;h=r.height;rn.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();F=null;dirty=true;cancelAnimationFrame(raf);raf=0;last=performance.now()-16;frame(last+16)};
  function frame(t){raf=0;if(!vis||ends)return;const dt=clamp((t-last)/1000,.001,.05),k=still.matches?1:1-Math.exp(-dt*9);last=t;let mv=false,moved=dirty;
    const go=(o,n,g)=>{const d=g-o[n];if(Math.abs(d)<.05||k==1)o[n]=g;else{o[n]+=d*k;mv=true}};
    if(tl){run(dt);moved=mv=true}else for(const n of K)if(pose[n]!==st.p[n]){go(pose,n,st.p[n]);moved=true}
    if('near'in pose&&pose.near<pose.wide)pose.near=pose.wide;
    if(!tl)for(const k in up)if(up[k].r>0){up[k].r=Math.max(0,up[k].r-dt/.42);moved=mv=true}
    go(cur,'az',goal.az);go(cur,'el',goal.el);if(ext.tick&&ext.tick(dt,k))moved=mv=true;setPose();if(place(F?k:1)>.002&&k<1)mv=true;else place(1);
    if(moved){rn.shadowMap.needsUpdate=true;ground()}dirty=false;
    rn.render(sc,cam);dims();if(mv)kick()}
  function kick(){if(!raf&&vis&&!ends)raf=requestAnimationFrame(frame)}
  function tone(){const b=st.color=='black';M.alu.color.setScalar(b?.036:.66);M.alu.metalness=b?.75:.88;M.alu.roughness=b?.40:.34;M.alu.envMapIntensity=b?.9:1;for(const n of['pad','pla'])M[n].color.setScalar(b?.022:.2);M.cap.color.setScalar(b?.024:.3);
    if(P===PRO){M.steel.color.setScalar(b?.05:.62);M.scr.color.setScalar(b?.07:.78)}}   // PLUS 금속 핀은 늘 은색, PRO 블랙은 핀·나사도 블랙(렌더 파일과 같음)
  /* 드래그: 좌우는 늘 회전, 위아래는 마우스만 (휴대폰 세로 스크롤은 그대로) */
  const ac=new AbortController(),on=(e,f)=>stage.addEventListener(e,f,{signal:ac.signal});let dg=null;
  on('pointerdown',e=>{if(e.button)return;if(ext.down&&ext.down(e))return;dg={x:e.clientX,y:e.clientY,az:goal.az,el:goal.el,id:e.pointerId,m:e.pointerType=='mouse'};if(dg.m)stage.setPointerCapture(e.pointerId)});
  on('pointermove',e=>{if(!dg||e.pointerId!=dg.id)return;const dx=e.clientX-dg.x,dy=e.clientY-dg.y;if(!dg.on&&Math.abs(dx)<3&&(!dg.m||Math.abs(dy)<3))return;dg.on=1;goal.az=dg.az-dx*.42;if(dg.m)goal.el=clamp(dg.el+dy*.25,0,EL);onTurn();kick()});
  const end=e=>{if(dg&&e.pointerId==dg.id)dg=null};on('pointerup',end);on('pointercancel',end);
  on('keydown',e=>{const k={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,6],ArrowDown:[0,-6]}[e.key];if(!k)return;e.preventDefault();goal.az+=k[0];goal.el=clamp(goal.el+k[1],0,EL);onTurn();kick()});
  const ro=new ResizeObserver(size),stop=()=>{if(ends)return;ends=true;cancelAnimationFrame(raf);ro.disconnect();ac.abort();rn.dispose();if(ext.dispose)ext.dispose()};
  cv.addEventListener('webglcontextlost',()=>{if(!ends){stop();onLost()}});
  {const n=st.shown();for(const k in n)load(k,n[k])}tone();ro.observe(stage);size();
  return{sync(by){if(by=='color')tone();else if(by=='ext'){if(ext.sync)ext.sync()}else if(by=='pose')plan();else if(by!='seat'){const n=st.shown();if(tl){tl=null;for(const k in up)up[k]={r:0,far:false}}
      for(const k in n)if((n[k]&&n[k].id)!=(cur_[k]&&cur_[k].id)){load(k,n[k]);if(n[k]&&by=='pick-'+k&&!still.matches)up[k]={r:1,far:false}}}dirty=true;kick()},
    _route:route,_along:along,view(v){const[a,e]=VIEW[v];goal.az=a+360*Math.round((cur.az-a)/360);goal.el=e;kick()},
    show(v){vis=v;if(v)kick()},stop,busy:()=>!!raf,sun,_root:root}}
})();
