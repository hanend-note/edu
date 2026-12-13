// High-level hand-drawn diagram templates -> HIDDEN-style specs, rendered with drawHand()
(function(){
const W=600;
function tw(s,fs){let w=0;for(const ch of s){w+=(/[\x00-\x7f]/.test(ch)?0.42:0.78)*fs;}return w;}
function wrap(s,maxW,fs){ if(tw(s,fs)<=maxW) return [s];
  const parts=s.split(/(?<=[ ·,])/); const lines=[]; let cur='';
  for(const p of parts){ if(cur&&tw(cur+p,fs)>maxW){lines.push(cur.trim());cur=p;} else cur+=p; }
  if(cur.trim())lines.push(cur.trim());
  // hard split if still long
  return lines.flatMap(l=>{ if(tw(l,fs)<=maxW*1.08) return [l]; const out=[];let c='';for(const ch of l){if(tw(c+ch,fs)>maxW){out.push(c);c=ch;}else c+=ch;}if(c)out.push(c);return out;});
}
function node(id,x,y,w,text,fs,FS,extra){ const lines=wrap(text,w-14,(fs||1)*FS);
  return Object.assign({id,x,y,w,h:Math.max(30,lines.length*(fs||1)*FS*1.08+12),text:lines,fs:fs||1},extra||{});}
window.makeSpec=function(d,FS,TH){ const th_text=(TH&&TH.text)||'#2a2d35', th_ink=(TH&&TH.ink)||'#2a3f8f';
  FS=FS||17; let nodes=[],edges=[],notes=(d.notes||[]).slice(),H=200;
  if(d.type==='tree'){
    const n=d.branches.length, colW=W/n;
    nodes.push(node('r',W/2,26,Math.min(260,tw(d.root,FS*1.3)+40),d.root,1.3,FS,{shape:'ellipse',emph:true}));
    let maxY=0;
    d.branches.forEach((b,i)=>{const x=colW*(i+0.5), bw=Math.min(colW-12,200);
      const bn=node('b'+i,x,92,bw,b.label,1.05,FS,{shape:b.box?'rect':'under',color:b.color}); nodes.push(bn);
      edges.push({from:'r',to:'b'+i,curve:[0,-6]});
      let y=92+bn.h/2+22, prev='b'+i;
      (b.leaves||[]).forEach((lf,j)=>{const ln=node(`l${i}_${j}`,x,0,bw,lf,0.9,FS,{shape:d.leafShape||'rect'}); ln.y=y+ln.h/2; nodes.push(ln);
        edges.push({from:prev,to:ln.id,arrow:j===0}); prev=ln.id; y+=ln.h+12;});
      maxY=Math.max(maxY,y);
    });
    H=maxY+ (notes.length?26:6);
  } else if(d.type==='flow'){
    const st=d.steps, n=st.length; const inW=d.inputs?130:0; const gap=26;
    const bw=(W-inW-(n-1)*gap-10)/n; let x0=inW+5+bw/2; const y=d.inputs?Math.max(60,d.inputs.length*22+10):40;
    let maxSub=0;
    st.forEach((s,i)=>{const nd=node('s'+i,x0+i*(bw+gap),y,bw,s.t||s,1,FS,{shape:s.shape||'rect',emph:!!s.emph}); nodes.push(nd);
      if(i>0)edges.push({from:'s'+(i-1),to:'s'+i});
      if(s.sub){const ls=wrap(s.sub,bw+gap-6,0.78*FS); ls.forEach((l,k)=>notes.push({x:nd.x,y:y+nd.h/2+18+k*FS*0.85,text:l,fs:0.78,rot:0,color:'#555'})); maxSub=Math.max(maxSub,ls.length);}
    });
    if(d.inputs){const k=d.inputs.length; d.inputs.forEach((t,i)=>{const yy=y+(i-(k-1)/2)*Math.max(40,FS*2.2); const nd=node('i'+i,62,yy,118,t,0.88,FS,{shape:'under'});nodes.push(nd);edges.push({from:'i'+i,to:'s0'});});}
    H=y+40+maxSub*FS*0.85+ (d.loop?40:10);
    if(d.loop){edges.push({from:'s'+(n-1),to:'s0',curve:[0,(H-y)*0.9],label:d.loop,ly:H-y-40});}
    if(d.inputs)H=Math.max(H,y+d.inputs.length*Math.max(40,FS*2.2)/2+30);
  } else if(d.type==='vs'){
    const cw=250; const L=d.left,R=d.right;
    nodes.push(node('L',150,24,cw,L.title,1.15,FS,{shape:'ellipse',emph:true}));
    nodes.push(node('R',450,24,cw,R.title,1.15,FS,{shape:'ellipse',emph:true,color:d.rcolor}));
    let yl=70,yr=70;
    L.items.forEach((t,i)=>{const nd=node('li'+i,150,0,cw,t,1.0,FS,{shape:'none'});nd.y=yl+nd.h/2;yl+=nd.h+4;nodes.push(nd);});
    R.items.forEach((t,i)=>{const nd=node('ri'+i,450,0,cw,t,1.0,FS,{shape:'none'});nd.y=yr+nd.h/2;yr+=nd.h+4;nodes.push(nd);});
    notes.push({x:300,y:Math.max(yl,yr)/2+20,text:d.mid||'vs',fs:1.8,rot:-6});
    H=Math.max(yl,yr)+(d.bottom?40:10);
    if(d.bottom)notes.push({x:300,y:H-12,text:d.bottom,fs:0.9,rot:-1.5});
    d._divider=Math.max(yl,yr);
  } else if(d.type==='hub'){
    const items=d.items, n=items.length, cx=W/2, cy=d.cy||120, rx=d.rx||220, ry=d.ry||88;
    nodes.push(node('c',cx,cy,Math.min(200,tw(d.center,FS*1.25)+36),d.center,1.25,FS,{shape:'ellipse',emph:true}));
    items.forEach((t,i)=>{const a=-Math.PI/2+i*2*Math.PI/n; const nd=node('h'+i,cx+rx*Math.cos(a),cy+ry*Math.sin(a),150,t,0.88,FS,{shape:d.itemShape||'rect'});nodes.push(nd);edges.push({from:'c',to:'h'+i,arrow:!!d.arrows});});
    H=cy+ry+40;
  } else if(d.type==='rings'){
    // concentric (중핵형 등): rings from inside out
    H=d.h||230; nodes=[]; d._rings=d.rings;
    (d.side||[]).forEach((t,i)=>nodes.push(node('sd'+i,505,40+i*44,170,t,0.85,FS,{shape:'under'})));

  } else if(d.type==='mindmap'){
    H=d.h||880; const cx=W/2, cy=d.cy||30;
    nodes.push(node('c',cx,cy,Math.min(190,tw(d.center,FS*1.5)+40),d.center,1.5,FS,{shape:'ellipse',emph:true}));
    const br=d.branches, half=Math.ceil(br.length/2); const cols=[br.slice(0,half),br.slice(half)];
    const F=d.fs||1.3;
    cols.forEach((col,ci)=>{ const x=ci===0?140:460, bw=272;
      const blocks=col.map((b,bi)=>{const lab=node(`m${ci}_${bi}`,x,0,bw-40,b.label,1.08*F,FS,{shape:'rect',emph:!!b.hot});
        const lines=(b.items||[]).flatMap(t=>wrap('· '+t,bw-8,0.86*F*FS)); return {b,lab,lines,h:lab.h+8+lines.length*FS*0.95*F};});
      const tot=blocks.reduce((a,b)=>a+b.h,0); const gap=Math.max(14,(H-100-tot)/(blocks.length)); let y=88;
      blocks.forEach(bk=>{bk.lab.y=y+bk.lab.h/2; nodes.push(bk.lab); if(bk===blocks[0])edges.push({from:'c',to:bk.lab.id,curve:[ci===0?-20:20,0],arrow:false}); (d._sp=d._sp||[]).push({ci,x:ci===0?x-bw/2+2:x+bw/2-2,y:bk.lab.y,lx:ci===0?x-(bw-40)/2:x+(bw-40)/2});
        bk.lines.forEach((l,k)=>notes.push({x:x-bw/2+4,y:y+bk.lab.h+10+FS*0.7*F+k*FS*0.95*F,text:l,fs:0.86*F,rot:0,anchor:'start',color:th_text}));
        y+=bk.h+gap;});
    });
  } else if(d.type==='timeline'){
    const ev=d.events; H=d.h||880; const x0=90, top=34, bot=H-24, step=(bot-top)/Math.max(1,ev.length-1);
    d._tl={x0,top,bot};
    ev.forEach((e,i)=>{const y=top+i*step; d._tl['y'+i]=y;
      const F=d.fs||1.25;
      notes.push({x:x0-20,y:y+7,text:e.t,fs:(e.mark?1.15:1.0)*F,rot:0,anchor:'end',color:e.mark?'#c0392b':th_ink});
      const ls=wrap(e.d,W-x0-30,0.9*F*FS); ls.forEach((l,k)=>notes.push({x:x0+22,y:y+7+k*FS*0.98*F,text:l,fs:0.9*F,rot:0,anchor:'start',color:th_text}));
    });
  } else if(d.type==='raw'){ nodes=d.nodes; edges=d.edges||[]; H=d.h||240; }
  if(d.memo){H+=22; notes.push({x:W-8,y:H-8,text:d.memo,fs:0.85,rot:-3,anchor:'end'});}
  return {w:W,h:H,nodes,edges,notes,_d:d};
};
window.drawDia=function(svgId,d,th){
  const spec=makeSpec(d,th.fs,th); drawHand(svgId,spec,th);
  const svg=document.getElementById(svgId); const rc=rough.svg(svg); const NS='http://www.w3.org/2000/svg';
  if(d.type==='vs'){svg.appendChild(rc.line(300,60,300,d._divider,{stroke:th.ink,strokeWidth:1,roughness:1.5,strokeLineDash:[4,6]}));}
  if(d.type==='mindmap'&&d._sp){[0,1].forEach(ci=>{const ps=d._sp.filter(p=>p.ci===ci); if(ps.length<2)return; const sx=ci===0?6:594;
    svg.insertBefore(rc.line(sx,ps[0].y,sx,ps[ps.length-1].y,{stroke:th.ink,strokeWidth:1.3,roughness:1.4,seed:7+ci}),svg.firstChild);
    ps.forEach((p,k)=>svg.insertBefore(rc.line(sx,p.y,p.lx,p.y,{stroke:th.ink,strokeWidth:1.1,roughness:1.4,seed:20+k+ci*9}),svg.firstChild));});}
  if(d.type==='timeline'){const t=d._tl; svg.insertBefore(rc.line(t.x0,t.top-14,t.x0,t.bot+10,{stroke:th.ink,strokeWidth:1.8,roughness:1.2,seed:3}),svg.firstChild);
    d.events.forEach((e,i)=>{svg.appendChild(rc.circle(t.x0,t['y'+i],e.mark?13:9,{stroke:e.mark?th.accent:th.ink,strokeWidth:1.4,fill:e.mark?th.emphFill:'#fff',fillStyle:'solid',roughness:1,seed:5+i}));});}
  if(d.type==='rings'){const cx=200,cy=spec.h/2; const n=d.rings.length;
    d.rings.slice().reverse().forEach((r,k)=>{const i=n-1-k; const rad=34+i*((spec.h/2-12-34)/Math.max(1,n-1));
      svg.insertBefore(rc.ellipse(cx,cy,rad*2*1.55,rad*2,{stroke:i===0?th.accent:th.ink,strokeWidth:i===0?2:1.2,roughness:1.4,fill:i===0?th.emphFill:undefined,fillStyle:'zigzag',hachureGap:6,seed:3+i}),svg.firstChild);
      const t=document.createElementNS(NS,'text');t.setAttribute('x',cx);t.setAttribute('y',i===0?cy+6:cy-rad+FSY(th)*1.2);t.setAttribute('text-anchor','middle');t.setAttribute('class','hl');t.setAttribute('font-size',(i===0?1.15:0.8)*th.fs);t.setAttribute('fill',i===0?th.accent:th.text||th.ink);t.textContent=r;svg.appendChild(t);});
  }
};
function FSY(th){return th.fs;}
})();
