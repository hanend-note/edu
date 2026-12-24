// Hand-drawn structure diagram renderer (rough.js + handwriting font)
function seeded(seed){let s=seed;return()=>{s=(s*16807)%2147483647;return (s-1)/2147483646;};}
function drawHand(svgId, spec, th){
  const svg=document.getElementById(svgId);
  const NS='http://www.w3.org/2000/svg';
  svg.setAttribute('viewBox',`0 0 ${spec.w} ${spec.h}`);
  const rc=rough.svg(svg);
  const rnd=seeded(th.seed||7);
  const N={}; spec.nodes.forEach(n=>N[n.id]=n);
  const base={roughness:th.roughness??1.3,bowing:th.bowing??1.2,stroke:th.ink,strokeWidth:th.sw??1.3,seed:th.seed||7};
  // edges first
  function clip(n,tx,ty){const cx=n.x,cy=n.y,dx=tx-cx,dy=ty-cy;const hw=n.w/2+4,hh=n.h/2+4;
    if(n.shape==='ellipse'){const t=1/Math.sqrt((dx*dx)/(hw*hw)+(dy*dy)/(hh*hh));return[cx+dx*t,cy+dy*t];}
    const t=Math.min(Math.abs(hw/(dx||1e-6)),Math.abs(hh/(dy||1e-6)));return[cx+dx*t,cy+dy*t];}
  (spec.edges||[]).forEach(e=>{const a=N[e.from],b=N[e.to];
    let [x1,y1]=clip(a,b.x,b.y),[x2,y2]=clip(b,a.x,a.y);
    const o=Object.assign({},base,{stroke:e.color||th.ink,strokeWidth:(th.sw??1.3)*0.9});
    if(e.dash)o.strokeLineDash=[5,5];
    if(e.curve){const mx=(x1+x2)/2+e.curve[0],my=(y1+y2)/2+e.curve[1];
      svg.appendChild(rc.curve([[x1,y1],[mx,my],[x2,y2]],o));
      x1=mx;y1=my;} else svg.appendChild(rc.line(x1,y1,x2,y2,o));
    if(e.arrow!==false){const ang=Math.atan2(y2-y1,x2-x1),L=9;
      [0.45,-0.45].forEach(d=>svg.appendChild(rc.line(x2,y2,x2-L*Math.cos(ang+d),y2-L*Math.sin(ang+d),o)));}
    if(e.label){const t=document.createElementNS(NS,'text');t.setAttribute('x',(x1+x2)/2+(e.lx||0));t.setAttribute('y',(y1+y2)/2+(e.ly||-4));
      t.setAttribute('text-anchor','middle');t.setAttribute('class','hl');t.setAttribute('fill',e.color||th.accent);t.setAttribute('font-size',th.fs*0.85);t.textContent=e.label;svg.appendChild(t);}
  });
  spec.nodes.forEach(n=>{
    const o=Object.assign({},base,{stroke:n.emph?th.accent:th.ink,strokeWidth:n.emph?(th.sw??1.3)*1.5:(th.sw??1.3)});
    if(n.fill||(n.emph&&th.emphFill)){o.fill=n.fill||th.emphFill;o.fillStyle=th.fillStyle||'hachure';o.hachureGap=th.hachureGap||5;o.fillWeight=th.fillWeight||1;}
    if(n.shape!=='none'){
      if(n.shape==='ellipse')svg.appendChild(rc.ellipse(n.x,n.y,n.w+14,n.h+10,o));
      else if(n.shape==='under'){svg.appendChild(rc.line(n.x-n.w/2,n.y+n.h/2,n.x+n.w/2,n.y+n.h/2,o));}
      else svg.appendChild(rc.rectangle(n.x-n.w/2,n.y-n.h/2,n.w,n.h,o));
    }
    const lines=Array.isArray(n.text)?n.text:[n.text];
    const fs=(n.fs||1)*th.fs, lh=fs*1.05;
    const g=document.createElementNS(NS,'g');
    const rot=(rnd()-0.5)*2.2;
    g.setAttribute('transform',`rotate(${rot.toFixed(2)} ${n.x} ${n.y})`);
    lines.forEach((ln,i)=>{const t=document.createElementNS(NS,'text');
      t.setAttribute('x',n.x);t.setAttribute('y',n.y+(i-(lines.length-1)/2)*lh+fs*0.33);
      t.setAttribute('text-anchor','middle');t.setAttribute('class','hl');t.setAttribute('font-size',fs);
      t.setAttribute('fill',(i===0&&n.emph)||n.color?(n.color||th.accent):th.text||th.ink);
      t.textContent=ln;g.appendChild(t);});
    svg.appendChild(g);
  });
  (spec.notes||[]).forEach(nt=>{const t=document.createElementNS(NS,'text');t.setAttribute('x',nt.x);t.setAttribute('y',nt.y);
    t.setAttribute('class','hl');t.setAttribute('font-size',(nt.fs||0.9)*th.fs);t.setAttribute('fill',nt.color||th.accent);
    t.setAttribute('transform',`rotate(${nt.rot??-3} ${nt.x} ${nt.y})`);t.setAttribute('text-anchor',nt.anchor||'middle');t.textContent=nt.text;svg.appendChild(t);
    if(nt.circle){svg.appendChild(rc.ellipse(nt.x,nt.y-nt.fs*th.fs*0.3,nt.circle[0],nt.circle[1],Object.assign({},base,{stroke:nt.color||th.accent,strokeWidth:1})));}
  });
}
// common diagram: 잠재적 교육과정 구조도
const HIDDEN_SPEC={w:640,h:268,nodes:[
 {id:'c',x:320,y:128,w:150,h:40,text:'잠재적 교육과정',shape:'ellipse',emph:true,fs:1.35},
 {id:'s',x:320,y:30,w:180,h:34,text:['표면적(공식적) 교육과정'],fs:1},
 {id:'j',x:105,y:42,w:150,h:34,text:['잭슨 「교실에서의 생활」'],shape:'under'},
 {id:'j1',x:105,y:105,w:170,h:30,text:'군집 → 기다림·인내'},
 {id:'j2',x:105,y:152,w:170,h:30,text:'상찬 → 평가에 맞추기'},
 {id:'j3',x:105,y:199,w:170,h:30,text:'권력 → 권위에 순응'},
 {id:'p',x:535,y:42,w:150,h:34,text:'어떻게 보나?',shape:'under'},
 {id:'p1',x:535,y:105,w:180,h:30,text:'기능론: 드리븐 4규범'},
 {id:'p2',x:535,y:152,w:180,h:30,text:'갈등론: 보울스·진티스'},
 {id:'p3',x:535,y:199,w:180,h:30,text:'현상학: 경험의 의미'},
 {id:'t',x:320,y:226,w:230,h:46,text:['교사가 할 일','의도하지 않은 결과까지 고려'],shape:'rect'}
],edges:[
 {from:'s',to:'c',arrow:false,dash:true},
 {from:'c',to:'j',curve:[-10,-20]},{from:'j',to:'j1'},{from:'j1',to:'j2',arrow:false},{from:'j2',to:'j3',arrow:false},
 {from:'c',to:'p',curve:[10,-20]},{from:'p',to:'p1'},{from:'p1',to:'p2',arrow:false},{from:'p2',to:'p3',arrow:false},
 {from:'c',to:'t'}
],notes:[{x:312,y:84,text:'함께 존재·상호작용',rot:-2,fs:0.8,anchor:'end'},{x:105,y:250,text:'※ 영 교육과정과 헷갈리지 말 것!',rot:-3,fs:0.85}]};
