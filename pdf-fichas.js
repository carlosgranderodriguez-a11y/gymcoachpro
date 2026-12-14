// ═══════════════════════════════════════════════════════════════════
// PDF DE SESIÓN EN FORMATO «FICHAS» (flashcards con chips)
// Compartido por el panel del entrenador (index.html) y la app del atleta (atleta.html).
//
// pdfFichasDoc(d) → jsPDF doc
//  d = {
//    titulo, atleta, fecha (texto), estado:'completada'|'planificada'|'plantilla', estadoTxt?,
//    marca, pie, logo (dataURL o null),
//    resumen: [{v:'7', l:'RPE sesión'}, ...]   (opcional)
//    grupos: [{nombre, color:'#hex', filas:[{nombre, img(dataURL|null), ex, reg, unilateral}]}],
//    opts: {cols:3, imgH:'grande'|'mediano'|'pequeno'|'oculta', notas:true, hecho:true},
//    comentarios: 'texto del atleta' (opcional)
//  }
// ═══════════════════════════════════════════════════════════════════
(function(){
  var W=210,H=297,M=12;
  var INK=[20,23,31],SOFT=[96,102,112],FAINT=[160,164,172],LINE=[226,228,223],PAPER=[247,247,244];
  var LIME=[198,236,74],OK=[30,139,86],OK_BG=[226,245,233];
  var IMG_H={grande:42,mediano:32,pequeno:22,oculta:0};

  function hex(h){h=String(h||'#8a8f98').replace('#','');if(h.length===3)h=h.split('').map(function(c){return c+c;}).join('');var n=parseInt(h,16);if(isNaN(n))n=0x8a8f98;return [(n>>16)&255,(n>>8)&255,n&255];}
  function mix(c,t,k){return [Math.round(c[0]*(1-k)+t[0]*k),Math.round(c[1]*(1-k)+t[1]*k),Math.round(c[2]*(1-k)+t[2]*k)];}
  // En colores pastel (muy claros) el tinte se refuerza para que fondos y bordes se sigan viendo
  function tint(c,k){var L=(0.299*c[0]+0.587*c[1]+0.114*c[2])/255;if(L>0.68)k=Math.min(1,k*2.2);return mix([255,255,255],c,k);}
  function dark(c,k){return mix(c,[0,0,0],k);}
  function lum(c){return (0.299*c[0]+0.587*c[1]+0.114*c[2])/255;}
  function onColor(c){return lum(c)>0.64?INK:[255,255,255];}
  function fill(doc,c){doc.setFillColor(c[0],c[1],c[2]);}
  function stroke(doc,c){doc.setDrawColor(c[0],c[1],c[2]);}
  function ink(doc,c){doc.setTextColor(c[0],c[1],c[2]);}
  function font(doc,st,sz){doc.setFont('helvetica',st);doc.setFontSize(sz);}

  function gp(ex,id){var p=((ex&&ex.params)||[]).find(function(q){return q&&q.id===id;});return p&&p.val!=null?String(p.val).trim():'';}
  function limpio(v){v=String(v==null?'':v).trim();return (v==='—'||v==='-'||v==='0')?'':v;}
  function esCardio(ex){return ((ex&&ex.params)||[]).some(function(q){return q&&(q.id==='tiempo'||q.id==='distancia'||q.id==='ritmo')&&limpio(q.val);});}
  function conUnidad(v,u){return /[a-z:'"]/i.test(v)?v:v+' '+u;}

  // Pauta del ejercicio → chips. El primero ("principal") va en el color del bloque.
  function chipsPauta(f){
    var ex=f.ex||{},out=[];
    var se=limpio(gp(ex,'series')||ex.sets),re=limpio(gp(ex,'reps')||ex.reps);
    var ti=limpio(gp(ex,'tiempo')),di=limpio(gp(ex,'distancia')),ri=limpio(gp(ex,'ritmo')),du=limpio(gp(ex,'duracion'));
    var kg=limpio(gp(ex,'kg')||ex.load),pct=limpio(gp(ex,'pct_rm')),pctD=limpio(gp(ex,'pct_dif'));
    if(!pctD)(ex.params||[]).forEach(function(q){if(q&&/dificultad/i.test(q.id)&&limpio(q.val))pctD=limpio(q.val);});
    var rir=limpio(gp(ex,'rir')),rpe=limpio(gp(ex,'rpe')),de=limpio(gp(ex,'descanso')||ex.rest);
    if(esCardio(ex)){
      var p=[];if(di)p.push(conUnidad(di,'m'));if(ti)p.push(conUnidad(ti,'min'));
      if(p.length||se)out.push({t:(se&&se!=='1'?se+' × ':'')+(p.join(' · ')||'–'),main:true});
      if(ri)out.push({t:ri+' /km'});
    }else{
      if(re)re=String(re).replace(/\s*c\s*\/\s*lado/gi,'/lado');if(re&&f.unilateral&&!/lado/i.test(re))re+='/lado';
      if(se||re)out.push({t:(se||'–')+' × '+(re||(du?conUnidad(du,'s'):'–')),main:true});
      else if(du)out.push({t:conUnidad(du,'s'),main:true});
      if(re&&du)out.push({t:conUnidad(du,'s')});
      if(kg)out.push({t:conUnidad(kg,'kg')});
      else if(pct)out.push({t:pct+'% RM'});
      if(pctD&&!kg)out.push({t:pctD+'% dif.'});
    }
    if(rir)out.push({t:'RIR '+rir});else if(rpe)out.push({t:'RPE '+rpe});
    if(de)out.push({t:'Desc. '+de,soft:true});
    return out;
  }
  function chipsHecho(f){
    var r=f.reg,out=[];if(!r)return out;
    (r.sets||[]).forEach(function(st){
      if(!st)return;
      if(limpio(st.tiempo)||limpio(st.distancia)){out.push({t:[limpio(st.distancia),limpio(st.tiempo),limpio(st.ritmo)?st.ritmo+'/km':''].filter(Boolean).join(' · ')});}
      else{var re=limpio(st.reps),kg=parseFloat(String(st.load||'').replace(',','.'));
        if(re||kg)out.push({t:(re||'–')+(kg?' × '+st.load+' kg':' reps')});}
    });
    if(limpio(r.rpe))out.push({t:'RPE '+r.rpe,bold:true});
    return out;
  }

  // Mide/dibuja una fila de chips que salta de línea dentro de un ancho. Devuelve el alto usado.
  var S=1,CH=5.4,CG=1.4;   // S = escala según la densidad elegida en el diseñador de PDF
  function chips(doc,list,x,y,w,estilo,dibujar){
    var cx=x,cy=y;
    list.forEach(function(c){
      font(doc,'bold',(c.main?8.2:7.4)*S);
      var t=c.t,tw=doc.getTextWidth(t)+(c.main?5:4)*S;
      if(tw>w){t=doc.splitTextToSize(t,w-4)[0];tw=w;}
      if(cx>x&&cx+tw>x+w){cx=x;cy+=CH+CG;}
      if(dibujar){
        var s=estilo(c);fill(doc,s.bg);
        if(s.line){stroke(doc,s.line);doc.setLineWidth(0.25);doc.roundedRect(cx,cy,tw,CH,CH/2,CH/2,'FD');}
        else doc.roundedRect(cx,cy,tw,CH,CH/2,CH/2,'F');
        ink(doc,s.fg);doc.text(t,cx+tw/2,cy+CH/2+1.05*S,{align:'center'});
      }
      cx+=tw+CG;
    });
    return list.length?(cy-y)+CH:0;
  }

  function imagen(doc,b64,x,y,w,h,col,nombre){
    fill(doc,[255,255,255]);doc.roundedRect(x,y,w,h,2.4,2.4,'F');
    var ok=false;
    if(b64){try{var p=doc.getImageProperties(b64),r=p.width/p.height,dw=w-2,dh=dw/r;if(dh>h-2){dh=h-2;dw=dh*r;}
      doc.addImage(b64,'JPEG',x+(w-dw)/2,y+(h-dh)/2,dw,dh);ok=true;}catch(e){}}
    if(!ok){
      fill(doc,tint(col,0.10));doc.roundedRect(x,y,w,h,2.4,2.4,'F');
      var ini=String(nombre||'?').split(/\s+/).filter(Boolean).slice(0,2).map(function(s){return s.charAt(0).toUpperCase();}).join('');
      font(doc,'bold',Math.min(22,h*0.55));ink(doc,tint(col,0.45));doc.text(ini,x+w/2,y+h/2+Math.min(22,h*0.55)*0.17,{align:'center'});
    }
  }


  // ── Variantes de cabecera (opts.cab): 'oscura' (por defecto), 'clara', 'integrada', 'deportiva' ──
  function estadoInfo(d){
    var est=d.estadoTxt||({completada:'COMPLETADA',planificada:'PLANIFICADA',plantilla:'PLANTILLA'}[d.estado]||'SESIÓN');
    return {t:est,ok:d.estado==='completada'};
  }
  function pildora(doc,txt,xr,y,bg,fg,h){
    h=h||7;font(doc,'bold',7.6);var w=doc.getTextWidth(txt)+10;
    fill(doc,bg);doc.roundedRect(xr-w,y,w,h,h/2,h/2,'F');ink(doc,fg);doc.text(txt,xr-w/2,y+h/2+1.2,{align:'center'});return w;
  }
  function logoEn(doc,d,x,y,sz,bg){
    if(!d.logo)return 0;
    try{fill(doc,bg||[255,255,255]);doc.roundedRect(x,y,sz,sz,sz*0.19,sz*0.19,'F');
      doc.addImage(d.logo,d.logo.indexOf('image/png')>0?'PNG':'JPEG',x+sz*0.09,y+sz*0.09,sz*0.82,sz*0.82);return sz+5;}catch(e){return 0;}
  }
  function franjaBloques(doc,d,x,y,w,h){
    var gs=(d.grupos||[]).filter(function(g){return g.filas&&g.filas.length;});
    var vals=gs.map(function(g){var v=0;g.filas.forEach(function(f){v+=cargaFila(f).series||1;});return v;});
    var tot=vals.reduce(function(a,b){return a+b;},0)||1,cx=x;
    gs.forEach(function(g,i){var col=hex(g.color),ww=w*vals[i]/tot;if(lum(col)<0.3)col=tint(col,0.55);fill(doc,col);doc.rect(cx,y,Math.max(0.5,ww-0.6),h,'F');cx+=ww;});
  }
  function cabClara(doc,d){
    var y=M,h=34,e=estadoInfo(d);
    fill(doc,[255,255,255]);stroke(doc,LINE);doc.setLineWidth(0.3);doc.roundedRect(M,y,W-2*M,h,4,4,'FD');
    fill(doc,LIME);doc.roundedRect(M,y,3.2,h,1.6,1.6,'F');
    var x=M+9;x+=logoEn(doc,d,x,y+8,18,PAPER);
    font(doc,'bold',7);ink(doc,SOFT);doc.text(String(d.marca||'').toUpperCase(),x,y+10);
    font(doc,'bold',19);ink(doc,INK);doc.text(doc.splitTextToSize(d.titulo||'Sesión',W-2*M-(x-M)-40)[0],x,y+19.5);
    // atleta y fecha como chips
    var cx=x,cy=y+23.5;
    [d.atleta,d.fecha].filter(Boolean).forEach(function(t,i){font(doc,i?'normal':'bold',7.8);var w=doc.getTextWidth(t)+8;
      fill(doc,i?PAPER:INK);doc.roundedRect(cx,cy,w,6.2,3.1,3.1,'F');ink(doc,i?SOFT:[255,255,255]);doc.text(t,cx+4,cy+4.3);cx+=w+2;});
    pildora(doc,e.t,W-M-7,y+7,e.ok?OK_BG:PAPER,e.ok?OK:SOFT);
    return y+h+5;
  }
  function cabIntegrada(doc,d){
    var y=M,e=estadoInfo(d),st=(d.resumen||[]).filter(function(r){return r&&r.v!=null&&r.v!=='';});
    var h=st.length?50:32;
    fill(doc,INK);doc.roundedRect(M,y,W-2*M,h,4,4,'F');
    var x=M+7;x+=logoEn(doc,d,x,y+7,15);
    font(doc,'bold',7.2);ink(doc,LIME);doc.text(String(d.marca||'').toUpperCase(),x,y+10);
    font(doc,'bold',17);ink(doc,[255,255,255]);doc.text(doc.splitTextToSize(d.titulo||'Sesión',W-2*M-(x-M)-44)[0],x,y+18.5);
    font(doc,'normal',8.8);ink(doc,[190,194,202]);doc.text([d.atleta,d.fecha].filter(Boolean).join('  ·  '),x,y+24.5);
    pildora(doc,e.t,W-M-7,y+6,e.ok?LIME:[58,62,72],e.ok?INK:[220,223,228]);
    if(st.length){
      var n=st.length,g=3,ww=(W-2*M-14-g*(n-1))/n;
      st.forEach(function(r,i){var bx=M+7+i*(ww+g),by=y+30;
        fill(doc,[36,40,50]);doc.roundedRect(bx,by,ww,13,2.6,2.6,'F');
        font(doc,'bold',13);ink(doc,LIME);doc.text(String(r.v),bx+4,by+7.6);
        font(doc,'bold',6);ink(doc,[160,166,176]);doc.text(String(r.l).toUpperCase(),bx+4,by+11.2);});
    }
    // franja de colores con el peso de cada bloque
    franjaBloques(doc,d,M+4,y+h-2.4,W-2*M-8,1.6);
    return y+h+6;
  }

  // ── Variantes de la cabecera integrada: 'int-fecha', 'int-bloques', 'int-anillos', 'int-clara' ──
  function partesFecha(f){var m=String(f||'').match(/^(\S+?),?\s+(\d{1,2})\s+de\s+(\S+)/i);return m?{dia:m[1].slice(0,3).toUpperCase(),num:m[2],mes:m[3].slice(0,3).toUpperCase()}:null;}
  function pctResumen(r){var v=String(r.v),l=String(r.l||'');
    var m=v.match(/(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)/);if(m)return Math.min(1,num(m[1])/(num(m[2])||1));
    if(/rpe/i.test(l))return Math.min(1,num(v)/10);return null;}
  function cabIntegradaV(doc,d,v){
    var y=M,e=estadoInfo(d),st=(d.resumen||[]).filter(function(r){return r&&r.v!=null&&r.v!=='';});
    var claro=v==='int-clara',BG=claro?[255,255,255]:INK,T1=claro?INK:[255,255,255],T2=claro?SOFT:[190,194,202],
        ACC=claro?[96,128,20]:LIME,TILE=claro?PAPER:[36,40,50],TL=claro?FAINT:[160,166,176];
    if(v==='int-bloques'){
      var gsT=(d.grupos||[]).filter(function(g){return g.filas&&g.filas.length;}),nEj=0,nSe=0;
      gsT.forEach(function(g){nEj+=g.filas.length;g.filas.forEach(function(f){nSe+=cargaFila(f).series;});});
      var cs=cargaSesion(d);
      if(cs.ua)st=st.concat([{v:fmtN(cs.ua)+' UA',l:'Carga prevista'+(cs.vol?' · vol. '+String(cs.vol).replace('.',','):'')}]);
      if(gsT.length){st=st.concat([{v:String(gsT.length),l:(gsT.length===1?'Bloque':'Bloques')+' · '+nEj+' ej. · '+fmtN(nSe)+' series',bloques:true}]);}
    }
    var fe=partesFecha(d.fecha),conFecha=v==='int-fecha'&&fe;
    var h=v==='int-bloques'?58:(st.length?(v==='int-anillos'?56:50):32);
    fill(doc,BG);if(claro){stroke(doc,LINE);doc.setLineWidth(0.3);doc.roundedRect(M,y,W-2*M,h,4,4,'FD');fill(doc,LIME);doc.roundedRect(M,y,3,h,1.5,1.5,'F');}
    else doc.roundedRect(M,y,W-2*M,h,4,4,'F');
    var R=W-M-7,x=M+7+(claro?2:0);x+=logoEn(doc,d,x,y+7,15,claro?PAPER:null);
    if(conFecha){
      var fw=26;fill(doc,LIME);doc.roundedRect(R-fw,y+6,fw,24,3,3,'F');
      font(doc,'bold',7);ink(doc,INK);doc.text(fe.dia,R-fw/2,y+11.5,{align:'center'});
      font(doc,'bold',17);doc.text(fe.num,R-fw/2,y+21,{align:'center'});
      font(doc,'bold',7);doc.text(fe.mes,R-fw/2,y+26.6,{align:'center'});
      R-=fw+5;
    }
    font(doc,'bold',7.2);ink(doc,ACC);doc.text(String(d.marca||'').toUpperCase(),x,y+10);
    font(doc,'bold',17);ink(doc,T1);doc.text(doc.splitTextToSize(d.titulo||'Sesión',R-x-(conFecha?2:38))[0],x,y+18.5);
    font(doc,'normal',8.8);ink(doc,T2);
    var sub=conFecha?String(d.atleta||''):[d.atleta,d.fecha].filter(Boolean).join('  ·  ');doc.text(sub,x,y+24.5);
    if(conFecha){var sw=doc.getTextWidth(sub);font(doc,'bold',6.6);var et=e.t,ew=doc.getTextWidth(et)+7;
      fill(doc,e.ok?LIME:[58,62,72]);doc.roundedRect(x+sw+4,y+20.7,ew,5.2,2.6,2.6,'F');ink(doc,e.ok?INK:[220,223,228]);doc.text(et,x+sw+4+ew/2,y+24.3,{align:'center'});}
    else pildora(doc,e.t,R,y+6,e.ok?(claro?OK_BG:LIME):(claro?PAPER:[58,62,72]),e.ok?(claro?OK:INK):(claro?SOFT:[220,223,228]));
    var by=y+30,X0=M+7+(claro?2:0),X1=W-M-7;
    if(st.length&&v==='int-anillos'){
      var n=st.length,g=3,ww=(X1-X0-g*(n-1))/n;
      st.forEach(function(r,i){var bx=X0+i*(ww+g);fill(doc,TILE);doc.roundedRect(bx,by,ww,19,3,3,'F');
        var pc=pctResumen(r),cx=bx+10.5,cy=by+9.5,rr=6.8;
        if(pc!=null){fill(doc,claro?[226,228,222]:[58,62,72]);doc.circle(cx,cy,rr,'F');
          if(pc>0)anillo(doc,cx,cy,rr-2.2,rr,-Math.PI/2,-Math.PI/2+2*Math.PI*Math.max(0.02,pc)-(pc>=1?0:0.001),LIME);
          fill(doc,TILE);doc.circle(cx,cy,rr-2.3,'F');
          font(doc,'bold',6.4);ink(doc,T1);doc.text(Math.round(pc*100)+'%',cx,cy+1.1,{align:'center'});}
        else{fill(doc,LIME);doc.circle(cx,cy,rr,'F');font(doc,'bold',9);ink(doc,INK);doc.text(String(num(r.v)||'–'),cx,cy+1.4,{align:'center'});}
        font(doc,'bold',13);ink(doc,ACC);doc.text(String(r.v),bx+21,by+9.4);
        font(doc,'bold',6);ink(doc,TL);doc.text(String(r.l).toUpperCase(),bx+21,by+13.6);});
      franjaBloques(doc,d,M+4,y+h-2.4,W-2*M-8,1.6);
      return y+h+6;
    }
    if(v==='int-bloques'){
      var lw=st.length?(X1-X0)*(st.length>=4?0.56:(st.length>=2?0.46:0.22)):-5,n2=st.length,g2=2.5,w2=(lw-g2*(n2-1))/n2;
      st.forEach(function(r,i){var bx=X0+i*(w2+g2);fill(doc,r.bloques&&!claro?LIME:TILE);doc.roundedRect(bx,by,w2,21,2.6,2.6,'F');
        font(doc,'bold',12);ink(doc,r.bloques&&!claro?INK:ACC);doc.text(String(r.v),bx+3,by+9.5);
        font(doc,'bold',5.4);ink(doc,r.bloques&&!claro?[60,70,30]:TL);doc.splitTextToSize(String(r.l).toUpperCase(),w2-5).slice(0,3).forEach(function(l,k){doc.text(l,bx+3,by+13.6+k*2.4);});});
      // reparto de la sesión por bloques
      var gx=X0+lw+5,gw=X1-gx;if(!(d.grupos||[]).some(function(g){return g.filas&&g.filas.length;}))return y+h+6;fill(doc,TILE);doc.roundedRect(gx,by,gw,21,2.6,2.6,'F');
      font(doc,'bold',6);ink(doc,TL);doc.text('REPARTO POR BLOQUES',gx+3.5,by+5);
      var gs=(d.grupos||[]).filter(function(g){return g.filas&&g.filas.length;});
      var vals=gs.map(function(g){var t=0;g.filas.forEach(function(f){t+=cargaFila(f).series||1;});return t;}),tot=vals.reduce(function(a,b){return a+b;},0)||1;
      var cx2=gx+3.5,bw=gw-7;
      gs.forEach(function(g,i){var ww2=bw*vals[i]/tot,col=hex(g.color);if(!claro&&lum(col)<0.3)col=tint(col,0.55);fill(doc,col);doc.rect(cx2,by+7.5,Math.max(0.5,ww2-0.6),4.2,'F');cx2+=ww2;});
      var lx=gx+3.5,ly=by+16.8;
      gs.forEach(function(g,i){var col=hex(g.color);if(!claro&&lum(col)<0.3)col=tint(col,0.55);var t=String(g.nombre)+' '+Math.round(vals[i]/tot*100)+'%';font(doc,'bold',6.3);var tw=doc.getTextWidth(t)+4;
        if(lx+tw>gx+gw-2){lx=gx+3.5;ly+=3.2;}
        fill(doc,col);doc.circle(lx+0.9,ly-0.9,0.9,'F');ink(doc,T2);doc.text(t,lx+2.6,ly);lx+=tw+2;});
      return y+h+6;
    }
    if(st.length){
      var n3=st.length,g3=3,w3=(X1-X0-g3*(n3-1))/n3;
      st.forEach(function(r,i){var bx=X0+i*(w3+g3);fill(doc,TILE);doc.roundedRect(bx,by,w3,13,2.6,2.6,'F');
        font(doc,'bold',13);ink(doc,ACC);doc.text(String(r.v),bx+4,by+7.6);
        font(doc,'bold',6);ink(doc,TL);doc.text(String(r.l).toUpperCase(),bx+4,by+11.2);});
    }
    franjaBloques(doc,d,M+4+(claro?2:0),y+h-2.4,W-2*M-8-(claro?2:0),1.6);
    return y+h+6;
  }

  function cabDeportiva(doc,d){
    var y=M,h=36,e=estadoInfo(d),R=W-M;
    fill(doc,INK);doc.roundedRect(M,y,W-2*M,h,4,4,'F');
    // placa diagonal lima con la fecha
    var px=R-46;fill(doc,LIME);
    doc.lines([[R-4-(px+12),0],[0,h],[-(R-4-px),0]],px+12,y,[1,1],'F',true);
    doc.roundedRect(R-8,y,8,h,4,4,'F');
    var m=String(d.fecha||'').match(/^(\S+?),?\s+(\d{1,2})\s+de\s+(\S+)/i);
    if(m){font(doc,'bold',8);ink(doc,INK);doc.text(m[1].slice(0,3).toUpperCase(),R-20,y+10,{align:'center'});
      font(doc,'bold',24);doc.text(m[2],R-20,y+22,{align:'center'});
      font(doc,'bold',8);doc.text(m[3].slice(0,3).toUpperCase(),R-20,y+29,{align:'center'});}
    var x=M+7;x+=logoEn(doc,d,x,y+9,18);
    font(doc,'bold',7.2);ink(doc,LIME);doc.text(String(d.marca||'').toUpperCase(),x,y+11);
    var tt=String(d.titulo||'Sesión').toUpperCase(),fs=19;font(doc,'bold',fs);while(fs>11&&doc.splitTextToSize(tt,px-x-2).length>1){fs-=0.5;font(doc,'bold',fs);}ink(doc,[255,255,255]);doc.text(doc.splitTextToSize(tt,px-x-2)[0],x,y+20.5);
    font(doc,'bold',9);ink(doc,[210,214,220]);doc.text(String(d.atleta||''),x,y+27.5);
    var aw=doc.getTextWidth(String(d.atleta||''));
    font(doc,'bold',6.6);var et=e.t,ew=doc.getTextWidth(et)+7;
    fill(doc,e.ok?LIME:[58,62,72]);doc.roundedRect(x+aw+4,y+23.6,ew,5.4,2.7,2.7,'F');ink(doc,e.ok?INK:[220,223,228]);doc.text(et,x+aw+4+ew/2,y+27.3,{align:'center'});
    return y+h+5;
  }

  function cabecera(doc,d){
    var y=M,h=30;
    fill(doc,INK);doc.roundedRect(M,y,W-2*M,h,4,4,'F');
    var x=M+7;
    if(d.logo){try{fill(doc,[255,255,255]);doc.roundedRect(x,y+7,16,16,3,3,'F');doc.addImage(d.logo,d.logo.indexOf('image/png')>0?'PNG':'JPEG',x+1.5,y+8.5,13,13);x+=21;}catch(e){}}
    font(doc,'bold',7.2);ink(doc,LIME);doc.text(String(d.marca||'').toUpperCase(),x,y+9.5);
    font(doc,'bold',16);ink(doc,[255,255,255]);
    doc.text(doc.splitTextToSize(d.titulo||'Sesión',W-2*M-(x-M)-44)[0],x,y+17.5);
    font(doc,'normal',8.8);ink(doc,[190,194,202]);
    doc.text(doc.splitTextToSize([d.atleta,d.fecha].filter(Boolean).join('  ·  '),W-2*M-(x-M)-10)[0]||'',x,y+24);
    // estado
    var est=d.estadoTxt||({completada:'COMPLETADA',planificada:'PLANIFICADA',plantilla:'PLANTILLA'}[d.estado]||'SESIÓN');
    font(doc,'bold',7.6);var ew=doc.getTextWidth(est)+10;
    var bg=d.estado==='completada'?LIME:[58,62,72],fg=d.estado==='completada'?INK:[220,223,228];
    fill(doc,bg);doc.roundedRect(W-M-7-ew,y+6,ew,7,3.5,3.5,'F');
    ink(doc,fg);doc.text(est,W-M-7-ew/2,y+10.6,{align:'center'});
    return y+h+5;
  }

  function resumen(doc,d,y){
    var it=(d.resumen||[]).filter(function(r){return r&&r.v!=null&&r.v!=='';});if(!it.length)return y;
    var n=it.length,g=4,w=(W-2*M-g*(n-1))/n,h=15;
    it.forEach(function(r,i){var x=M+i*(w+g);
      fill(doc,PAPER);stroke(doc,LINE);doc.setLineWidth(0.25);doc.roundedRect(x,y,w,h,3,3,'FD');
      fill(doc,r.c?hex(r.c):LIME);doc.roundedRect(x,y+3,1.4,h-6,0.7,0.7,'F');
      font(doc,'bold',13);ink(doc,INK);doc.text(String(r.v),x+5,y+8.2);
      font(doc,'bold',6.4);ink(doc,FAINT);doc.text(String(r.l).toUpperCase(),x+5,y+12.3);
    });
    return y+h+6;
  }


  // ── Resumen por bloques (flashcards): una tarjeta global + una por bloque con su carga ──
  function num(v){var m=String(v==null?'':v).replace(',','.').match(/\d+(\.\d+)?/);return m?parseFloat(m[0]):0;}
  function cargaFila(f){
    var ex=f.ex||{},r=f.reg,c={series:0,reps:0,kg:0,m:0,seg:0};
    var sets=(r&&r.sets||[]).filter(function(st){return st&&(limpio(st.reps)||parseFloat(st.load)||limpio(st.tiempo)||limpio(st.distancia));});
    if(sets.length){
      sets.forEach(function(st){c.series++;var re=num(st.reps),kg=num(st.load);c.reps+=re;c.kg+=re*kg;
        var di=limpio(st.distancia);if(di)c.m+=/km/i.test(di)?num(di)*1000:num(di);});
    }else{
      var se=num(gp(ex,'series')||ex.sets)||(esCardio(ex)?1:0),re=num(gp(ex,'reps')||ex.reps),kg=num(gp(ex,'kg')||ex.load);
      c.series=se;c.reps=se*re;c.kg=se*re*kg;
      var di=limpio(gp(ex,'distancia'));if(di)c.m=se*(/km/i.test(di)?num(di)*1000:num(di));
    }
    return c;
  }
  // UA previstas con la fórmula acordada (carga.js): minutos × RPE × factor del bloque
  function uaFila(f,tipo){var C=window.CARGA;if(!C||!C.rpeEjercicio)return 0;var ex=f.ex||{},rpe=C.rpeEjercicio(ex),av=C.uaAltaVel?C.uaAltaVel(ex):0;if(!rpe)return av;
    var d=parseFloat(gp(ex,'duracion'));var se=parseInt(gp(ex,'series')||ex.sets,10)||3,de=parseInt(gp(ex,'descanso')||ex.rest,10)||90;
    var min=d>0?d:se*(45+de)/60;return min*rpe*C.factorBloque(tipo)+av;}
  function cargaSesion(d){var ua=0,vol=0,C=window.CARGA;(d.grupos||[]).forEach(function(g){(g.filas||[]).forEach(function(f){ua+=uaFila(f,g.tipo||claveBloque(g.nombre));if(C&&C.volumenRelativo&&C.factorBloque(g.tipo||'')>0)vol+=C.volumenRelativo(f.ex||{});});});return {ua:Math.round(ua),vol:Math.round(vol*10)/10};}
  function fmtN(n){n=Math.round(n);return String(n).replace(/\B(?=(\d{3})+(?!\d))/g,'.');}
  function resumenBloques(doc,d,y){
    var gs=(d.grupos||[]).filter(function(g){return g.filas&&g.filas.length;});if(!gs.length)return y;
    var tot={series:0,reps:0,kg:0,m:0,ej:0};
    var items=gs.map(function(g){var c={series:0,reps:0,kg:0,m:0,ua:0,ej:g.filas.length};g.filas.forEach(function(f){c.ua+=uaFila(f,g.tipo||claveBloque(g.nombre));});c.ua=Math.round(c.ua);
      g.filas.forEach(function(f){var k=cargaFila(f);c.series+=k.series;c.reps+=k.reps;c.kg+=k.kg;c.m+=k.m;});
      ['series','reps','kg','m','ej'].forEach(function(k){tot[k]+=c[k];});
      var col=hex(g.color);
      return {nombre:g.nombre,col:col,c:c};});
    var sinGlobal=d._cab==='int-bloques'||d._cab==='programa';
    font(doc,'bold',7);ink(doc,FAINT);doc.text(sinGlobal?'BLOQUES DE LA SESIÓN':'RESUMEN DE LA SESIÓN',M,y+1);y+=3.5;
    var lista=(sinGlobal?[]:[{global:true}]).concat(items);
    // Norma de Carlos: hasta 5 fichas van todas en una sola línea (más estrechas y, si hace falta, más altas);
    // con 6 o más se reparten en filas iguales (6 → 3 + 3, 8 → 4 + 4, 10 → 5 + 5…)
    var nF=Math.ceil(lista.length/5),porFila=Math.ceil(lista.length/nF),g=porFila>=5?2.8:3.5,w=(W-2*M-g*(porFila-1))/porFila;
    var K=porFila>=5?0.86:1;
    function detTxt(c){var det=[c.ej+' ej.'];if(c.ua)det.push(fmtN(c.ua)+' UA');if(c.reps)det.push(fmtN(c.reps)+' reps');if(c.kg)det.push(fmtN(c.kg)+' kg');if(c.m)det.push((c.m/1000).toFixed(1).replace('.',',')+' km');return det.join(' · ');}
    var extraMax=0;
    lista.forEach(function(it){if(it.global)return;
      font(doc,'bold',7*K);var nl=Math.min(2,doc.splitTextToSize(String(it.nombre||'').toUpperCase(),w-8).length);
      font(doc,'normal',6.8*K);var dl=Math.min(3,doc.splitTextToSize(detTxt(it.c),w-8).length);
      it._nl=nl;it._dl=dl;extraMax=Math.max(extraMax,(nl-1)*3*K+(dl-1)*3*K);});
    var h=27+extraMax;
    lista.forEach(function(it,i){
      var col_=i%porFila,row=Math.floor(i/porFila),x=M+col_*(w+g),yy=y+row*(h+g);
      if(it.global){
        fill(doc,INK);doc.roundedRect(x,yy,w,h,3.2,3.2,'F');
        font(doc,'bold',6.6);ink(doc,LIME);doc.text('SESIÓN',x+4,yy+5.6);
        font(doc,'bold',17);ink(doc,[255,255,255]);doc.text(String(items.length),x+4,yy+14.5);
        var bw=doc.getTextWidth(String(items.length));
        font(doc,'bold',8);ink(doc,[200,204,210]);doc.text(items.length===1?'bloque':'bloques',x+5+bw,yy+14.5);
        font(doc,'normal',7.2);ink(doc,[190,194,202]);
        var l2=[tot.ej+' ejercicios',fmtN(tot.series)+' series'];
        doc.text(l2.join('  ·  '),x+4,yy+19.8);
        var l3=[];if(tot.reps)l3.push(fmtN(tot.reps)+' reps');if(tot.kg)l3.push(fmtN(tot.kg)+' kg');if(tot.m)l3.push((tot.m/1000).toFixed(1).replace('.',',')+' km');
        if(l3.length)doc.text(doc.splitTextToSize(l3.join('  ·  '),w-8)[0],x+4,yy+23.8);
        return;
      }
      var c=it.c,col=it.col,ex=(it._nl-1)*3*K;
      fill(doc,[255,255,255]);stroke(doc,tint(col,0.4));doc.setLineWidth(0.35);doc.roundedRect(x,yy,w,h,3.2,3.2,'FD');
      fill(doc,col);doc.roundedRect(x,yy,w,4.2,3.2,3.2,'F');fill(doc,[255,255,255]);doc.rect(x+0.2,yy+2.6,w-0.4,1.8,'F');
      fill(doc,col);doc.rect(x+0.2,yy+2.4,w-0.4,0.4,'F');
      font(doc,'bold',7*K);ink(doc,dark(col,0.45));
      doc.splitTextToSize(String(it.nombre||'').toUpperCase(),w-8).slice(0,2).forEach(function(l,k){doc.text(l,x+4,yy+8.6+k*3*K);});
      font(doc,'bold',15*K);ink(doc,INK);var sv=fmtN(c.series);doc.text(sv,x+4,yy+16.2+ex);
      var sw=doc.getTextWidth(sv);font(doc,'bold',7.6*K);ink(doc,SOFT);doc.text('series',x+5+sw,yy+16.2+ex);
      var pct=tot.series?Math.round(c.series/tot.series*100):0;
      font(doc,'bold',7.6*K);ink(doc,dark(col,0.4));doc.text(pct+'%',x+w-4,yy+16.2+ex,{align:'right'});
      fill(doc,tint(col,0.16));doc.roundedRect(x+4,yy+18.2+ex,w-8,1.8,0.9,0.9,'F');
      if(pct){fill(doc,col);doc.roundedRect(x+4,yy+18.2+ex,Math.max(1.8,(w-8)*pct/100),1.8,0.9,0.9,'F');}
      font(doc,'normal',6.8*K);ink(doc,SOFT);
      doc.splitTextToSize(detTxt(c),w-8).slice(0,3).forEach(function(l,k){doc.text(l,x+4,yy+24.2+ex+k*3*K);});
    });
    var filas=Math.ceil(lista.length/porFila);
    return y+filas*h+(filas-1)*g+7;
  }

  function cabBloque(doc,g,y){
    var col=g._col||hex(g.color),txt=String(g.nombre||'Bloque').toUpperCase(),n=g.filas.length;
    font(doc,'bold',9);var tw=doc.getTextWidth(txt)+12;
    fill(doc,col);doc.roundedRect(M,y,tw,7.4,3.7,3.7,'F');
    fill(doc,onColor(col));doc.circle(M+4.4,y+3.7,1.1,'F');
    ink(doc,onColor(col));doc.text(txt,M+7.4,y+5.05);
    var cnt=n+(n===1?' ejercicio':' ejercicios');
    font(doc,'bold',7.4);var cw=doc.getTextWidth(cnt)+7;
    fill(doc,tint(col,0.16));doc.roundedRect(M+tw+2,y,cw,7.4,3.7,3.7,'F');
    ink(doc,dark(col,0.45));doc.text(cnt,M+tw+2+cw/2,y+4.95,{align:'center'});
    stroke(doc,tint(col,0.35));doc.setLineWidth(0.35);doc.line(M+tw+cw+6,y+3.7,W-M,y+3.7);
    return y+11;
  }


  // ═══ PÁGINA DE CARGA MUSCULAR (infografía: regiones en donut + ranking + mapa de tarjetas) ═══
  var REGIONES=[
    {id:'sup',nombre:'Tren superior',col:[63,123,224],zonas:['pectoral','deltoides','dorsal','trapecio','biceps','triceps','antebrazo']},
    {id:'core',nombre:'Core',col:[124,168,34],zonas:['abdominales','lumbar']},
    {id:'inf',nombre:'Tren inferior',col:[236,120,52],zonas:['gluteo','cuadriceps','isquios','aductores','gemelo']}
  ];
  function anillo(doc,cx,cy,r1,r2,a0,a1,col){
    var pts=[],n=Math.max(2,Math.ceil((a1-a0)/0.06)),i,a;
    for(i=0;i<=n;i++){a=a0+(a1-a0)*i/n;pts.push([cx+r2*Math.cos(a),cy+r2*Math.sin(a)]);}
    for(i=n;i>=0;i--){a=a0+(a1-a0)*i/n;pts.push([cx+r1*Math.cos(a),cy+r1*Math.sin(a)]);}
    var del=[];for(i=1;i<pts.length;i++)del.push([pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]]);
    fill(doc,col);stroke(doc,col);doc.setLineWidth(0.1);doc.lines(del,pts[0][0],pts[0][1],[1,1],'FD',true);
  }
  window.pdfMusculosPagina=function(doc,zl,cfg){
    cfg=cfg||{};var labels=cfg.labels||{},metodo=cfg.metodo||'tonelaje';
    var tot=0,max=0;Object.keys(zl).forEach(function(k){var v=+zl[k]||0;tot+=v;if(v>max)max=v;});
    if(!tot)return;
    function val(v){return metodo==='series'?(Math.round(v*10)/10+' series').replace('.',','):fmtN(v)+(metodo==='tonelaje'?' kg·rep':'');}
    function nombre(z){return labels[z]||z.charAt(0).toUpperCase()+z.slice(1);}
    doc.addPage();
    var y=M;
    fill(doc,INK);doc.roundedRect(M,y,W-2*M,24,4,4,'F');
    font(doc,'bold',7.2);ink(doc,LIME);doc.text('TRABAJO MUSCULAR',M+7,y+8);
    font(doc,'bold',15);ink(doc,[255,255,255]);doc.text(cfg.titulo||'Carga muscular de la sesión',M+7,y+15.5);
    font(doc,'normal',8);ink(doc,[190,194,202]);
    doc.text(metodo==='series'?'Series efectivas por grupo muscular (principal 100 % · secundario 50 %)':'Tonelaje (series × reps × kg) por grupo muscular (principal 100 % · secundario 50 %)',M+7,y+20.5);
    y+=31;
    // regiones
    var reg=REGIONES.map(function(r){var v=0;r.zonas.forEach(function(z){v+=+zl[z]||0;});return Object.assign({v:v},r);});
    var otros=0;Object.keys(zl).forEach(function(z){if(!REGIONES.some(function(r){return r.zonas.indexOf(z)>=0;}))otros+=+zl[z]||0;});
    // tarjeta donut
    var cw=(W-2*M-5)/2,ch=62;
    fill(doc,PAPER);stroke(doc,LINE);doc.setLineWidth(0.25);doc.roundedRect(M,y,cw,ch,4,4,'FD');
    font(doc,'bold',7);ink(doc,FAINT);doc.text('REPARTO POR REGIONES',M+5,y+7);
    var cx=M+24,cy=y+35,R=17,r=10.5,a=-Math.PI/2;
    fill(doc,[234,235,231]);doc.circle(cx,cy,R,'F');
    reg.forEach(function(rg){if(!rg.v)return;var a1=a+2*Math.PI*rg.v/tot;anillo(doc,cx,cy,r,R,a,a1-0.025,rg.col);a=a1;});
    fill(doc,PAPER);doc.circle(cx,cy,r-0.2,'F');
    var top=reg.slice().sort(function(p,q){return q.v-p.v;})[0];
    font(doc,'bold',11);ink(doc,INK);doc.text(Math.round(top.v/tot*100)+'%',cx,cy+0.8,{align:'center'});
    font(doc,'bold',5.6);ink(doc,SOFT);doc.text(top.nombre.toUpperCase(),cx,cy+4.6,{align:'center'});
    var lx=M+47,ly=y+20;
    reg.forEach(function(rg){
      var pc=Math.round(rg.v/tot*100);
      fill(doc,rg.col);doc.roundedRect(lx,ly-2.6,3,3,0.8,0.8,'F');
      font(doc,'bold',8.4);ink(doc,INK);doc.text(rg.nombre,lx+5,ly);
      font(doc,'bold',8.4);ink(doc,rg.v?dark(rg.col,0.25):FAINT);doc.text(pc+'%',M+cw-5,ly,{align:'right'});
      fill(doc,tint(rg.col,0.14));doc.roundedRect(lx+5,ly+1.6,M+cw-5-lx-5,1.6,0.8,0.8,'F');
      if(pc){fill(doc,rg.col);doc.roundedRect(lx+5,ly+1.6,Math.max(1.6,(M+cw-10-lx)*pc/100),1.6,0.8,0.8,'F');}
      ly+=12;
    });
    // tarjeta ranking
    var rx=M+cw+5;
    fill(doc,PAPER);stroke(doc,LINE);doc.roundedRect(rx,y,cw,ch,4,4,'FD');
    font(doc,'bold',7);ink(doc,FAINT);doc.text('LOS MÁS TRABAJADOS',rx+5,y+7);
    var rank=Object.keys(zl).filter(function(z){return +zl[z]>0;}).sort(function(p,q){return zl[q]-zl[p];}).slice(0,3);
    var ry=y+11;
    rank.forEach(function(z,i){
      var rg=REGIONES.find(function(R_){return R_.zonas.indexOf(z)>=0;})||{col:SOFT},pc=Math.round(zl[z]/tot*100);
      fill(doc,[255,255,255]);stroke(doc,tint(rg.col,0.35));doc.setLineWidth(0.3);doc.roundedRect(rx+4,ry,cw-8,15,2.6,2.6,'FD');
      fill(doc,i===0?rg.col:tint(rg.col,0.2));doc.circle(rx+11,ry+7.5,4,'F');
      font(doc,'bold',9);ink(doc,i===0?onColor(rg.col):dark(rg.col,0.4));doc.text(String(i+1),rx+11,ry+8.8,{align:'center'});
      font(doc,'bold',9.6);ink(doc,INK);doc.text(nombre(z),rx+18,ry+6.4);
      font(doc,'normal',7);ink(doc,SOFT);doc.text(val(zl[z]),rx+18,ry+11);
      font(doc,'bold',12);ink(doc,dark(rg.col,0.2));doc.text(pc+'%',rx+cw-8,ry+9.6,{align:'right'});
      ry+=17;
    });
    y+=ch+9;
    // mapa de tarjetas por región
    reg.forEach(function(rg){
      var zs=rg.zonas.filter(function(z){return z in labels||+zl[z]>0;});
      if(!zs.length)return;
      font(doc,'bold',8.6);var t=rg.nombre.toUpperCase(),tw=doc.getTextWidth(t)+10;
      fill(doc,rg.col);doc.roundedRect(M,y,tw,6.8,3.4,3.4,'F');ink(doc,onColor(rg.col));doc.text(t,M+5,y+4.7);
      font(doc,'bold',7.4);ink(doc,dark(rg.col,0.3));doc.text(Math.round(rg.v/tot*100)+'% del total',M+tw+3,y+4.6);
      stroke(doc,tint(rg.col,0.3));doc.setLineWidth(0.3);doc.line(M+tw+28,y+3.4,W-M,y+3.4);
      y+=9.5;
      var pf=4,g=3.5,w=(W-2*M-g*(pf-1))/pf,h=19;
      zs.forEach(function(z,i){
        var x=M+(i%pf)*(w+g),yy=y+Math.floor(i/pf)*(h+g),v=+zl[z]||0,k=max?v/max:0;
        var bg=v?tint(rg.col,0.10+0.80*k):[244,244,242],fg=v?(k>0.55?onColor(tint(rg.col,0.10+0.80*k)):INK):FAINT;
        fill(doc,bg);if(!v){stroke(doc,LINE);doc.setLineWidth(0.25);doc.roundedRect(x,yy,w,h,3,3,'FD');}else doc.roundedRect(x,yy,w,h,3,3,'F');
        font(doc,'bold',8.8);ink(doc,fg);doc.text(nombre(z),x+4,yy+6.4);
        var nivel=!v?'Sin carga':(k>0.66?'Alta':(k>0.33?'Media':'Baja'));
        font(doc,'bold',6.2);doc.text(nivel.toUpperCase(),x+w-4,yy+6.4,{align:'right'});
        if(v){font(doc,'bold',13);doc.text(Math.round(v/tot*100)+'%',x+4,yy+14.6);
          font(doc,'normal',6.6);doc.text(val(v),x+w-4,yy+14.6,{align:'right'});}
        else{font(doc,'normal',7);doc.text('—',x+4,yy+14);}
      });
      y+=Math.ceil(zs.length/pf)*(h+g)+5;
    });
  };


  // ── Paletas de color de los bloques para el PDF (opts.paleta). 'app' = los colores de Ajustes ──
  var PALETAS={
    sobria:{activacion:'#7FA3C7',desplazamientos:'#5C7FA3',fuerza:'#1F3B5C',potencia:'#2F6690',pliometria:'#3A7CA5',potenciaresistida:'#4E5D6C',resistencia:'#81A4CD',vueltaalacalma:'#A7B4C2',_:['#1F3B5C','#3A7CA5','#7FA3C7','#4E5D6C','#2F6690','#A7B4C2']},
    deportiva:{activacion:'#2D7FF9',desplazamientos:'#F5A623',fuerza:'#7CB518',potencia:'#E63946',pliometria:'#F77F00',potenciaresistida:'#9B5DE5',resistencia:'#00A6A6',vueltaalacalma:'#43AA8B',_:['#2D7FF9','#7CB518','#E63946','#F77F00','#9B5DE5','#00A6A6']},
    marca:{activacion:'#8DB33A',desplazamientos:'#B5D36B',fuerza:'#14171F',potencia:'#3A4150',pliometria:'#5E6675',potenciaresistida:'#2B3240',resistencia:'#6E8B2A',vueltaalacalma:'#A9AFB8',_:['#14171F','#8DB33A','#5E6675','#6E8B2A','#3A4150','#B5D36B']},
    tierra:{activacion:'#E9A46A',desplazamientos:'#D9B44A',fuerza:'#C2553D',potencia:'#8C3B2E',pliometria:'#D97757',potenciaresistida:'#7A5C4A',resistencia:'#5B8C85',vueltaalacalma:'#9DB4A0',_:['#C2553D','#E9A46A','#5B8C85','#8C3B2E','#D9B44A','#9DB4A0']}
  };
  PALETAS.pastel_tierra={activacion:'#F3C9A3',desplazamientos:'#EBD9A0',fuerza:'#A9C5A0',potencia:'#C7B3D9',pliometria:'#F2B5A7',potenciaresistida:'#BFAE9F',resistencia:'#9FC7C3',vueltaalacalma:'#C9D4C5',_:['#A9C5A0','#F3C9A3','#9FC7C3','#C7B3D9','#EBD9A0','#F2B5A7']};
  PALETAS.pastel_mar={activacion:'#A8D5E2',desplazamientos:'#F6D8A8',fuerza:'#9DB8D9',potencia:'#B8A9D9',pliometria:'#F2C1D1',potenciaresistida:'#C4B7A6',resistencia:'#A8D8C0',vueltaalacalma:'#D6DDE4',_:['#9DB8D9','#A8D5E2','#A8D8C0','#B8A9D9','#F6D8A8','#F2C1D1']};
  PALETAS.pastel_jardin={activacion:'#CFE3A8',desplazamientos:'#F1E1A6',fuerza:'#8FBF9F',potencia:'#A7C7E7',pliometria:'#E8C6A5',potenciaresistida:'#B7B3D6',resistencia:'#9ED2C6',vueltaalacalma:'#DCE5D3',_:['#8FBF9F','#CFE3A8','#A7C7E7','#9ED2C6','#F1E1A6','#E8C6A5']};
  PALETAS.pastel_lavanda={activacion:'#E6D5F0',desplazamientos:'#F5E3C3',fuerza:'#B5B9E8',potencia:'#F0C4CF',pliometria:'#C9E4DE',potenciaresistida:'#D9CBB8',resistencia:'#BFD9EE',vueltaalacalma:'#E3E3E3',_:['#B5B9E8','#E6D5F0','#BFD9EE','#F0C4CF','#C9E4DE','#F5E3C3']};
  PALETAS.calida1={activacion:'#F2D27A',desplazamientos:'#E9C46A',fuerza:'#C2553D',potencia:'#E07A3F',pliometria:'#E9A46A',potenciaresistida:'#B5654A',resistencia:'#6FA39A',vueltaalacalma:'#9DBFA8',_:['#C2553D','#F2D27A','#6FA39A','#E07A3F','#E9A46A','#9DBFA8']};
  PALETAS.calida2={activacion:'#F2D27A',desplazamientos:'#E9C46A',fuerza:'#6FA39A',potencia:'#C2553D',pliometria:'#E9A46A',potenciaresistida:'#E07A3F',resistencia:'#8FB8AE',vueltaalacalma:'#C9D9B8',_:['#6FA39A','#F2D27A','#C2553D','#E9A46A','#E07A3F','#8FB8AE']};
  // Colores oficiales de los bloques (paleta «opción 3» elegida por Carlos, dic 2026). Los usan el PDF, el panel y la app del atleta.
  // Desplazamientos (ocre oscuro) y Pliometría (amarillo claro) van separados a propósito.
  window.COLORES_BLOQUE={activacion:'#7FA99B',desplazamientos:'#C8952F',fuerza:'#E07A3F',especifico:'#9C7A5B',potencia:'#C2553D',pliometria:'#F0D27A','pot-resistida':'#B5654A',resistencia:'#5E8F80',campo:'#4A6FA5','vuelta-calma':'#A9C4B5'};
  window.colorBloqueTipo=function(tipo){tipo=String(tipo||'').split('::')[0];return window.COLORES_BLOQUE[tipo]||null;};
  PALETAS.calida3={activacion:'#7FA99B',desplazamientos:'#C8952F',fuerza:'#E07A3F',potencia:'#C2553D',pliometria:'#F0D27A',potenciaresistida:'#B5654A',resistencia:'#5E8F80',vueltaalacalma:'#A9C4B5',trabajoespecifico:'#9C7A5B',especifico:'#9C7A5B',_:['#E07A3F','#7FA99B','#C2553D','#F0D27A','#5E8F80','#A9C4B5']};
  PALETAS.calida4={activacion:'#F4DC8C',desplazamientos:'#B9CF8E',fuerza:'#D9694A',potencia:'#EE9B5A',pliometria:'#F2BE7A',potenciaresistida:'#C98A6B',resistencia:'#7BAE9F',vueltaalacalma:'#C2D6C4',_:['#D9694A','#F4DC8C','#7BAE9F','#EE9B5A','#F2BE7A','#B9CF8E']};
  PALETAS.calida5={activacion:'#E8C35A',desplazamientos:'#D4C07A',fuerza:'#B84A3A',potencia:'#D9822B',pliometria:'#F0B35E',potenciaresistida:'#9C5B3F',resistencia:'#7D9B6A',vueltaalacalma:'#B9C4A0',_:['#B84A3A','#E8C35A','#7D9B6A','#D9822B','#F0B35E','#D4C07A']};
  PALETAS.calida6={activacion:'#F6E3A1',desplazamientos:'#A8CBB7',fuerza:'#E3735E',potencia:'#F2A65A',pliometria:'#F7C873',potenciaresistida:'#D58C6E',resistencia:'#5FA38E',vueltaalacalma:'#CFE0D3',_:['#E3735E','#F6E3A1','#5FA38E','#F2A65A','#F7C873','#A8CBB7']};
  PALETAS.calida7={activacion:'#F9D976',desplazamientos:'#B8D3A3',fuerza:'#F3904F',potencia:'#D7443E',pliometria:'#FBB46B',potenciaresistida:'#B5543A',resistencia:'#4F8A7B',vueltaalacalma:'#C5D8C9',_:['#F3904F','#F9D976','#4F8A7B','#D7443E','#FBB46B','#B8D3A3']};
  PALETAS.calida8={activacion:'#E6CC8A',desplazamientos:'#B7B48A',fuerza:'#A85A44',potencia:'#C9824E',pliometria:'#DDA76A',potenciaresistida:'#8E5E48',resistencia:'#6E9C88',vueltaalacalma:'#C3CDB8',_:['#A85A44','#E6CC8A','#6E9C88','#C9824E','#DDA76A','#B7B48A']};
  function claveBloque(n){return String(n||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z]/g,'');}
  function aplicarPaleta(d,nombre){
    var P=PALETAS[nombre];
    (d.grupos||[]).forEach(function(g,i){
      if(g._colOrig==null)g._colOrig=g.color;
      if(P){var k=claveBloque(g.nombre),c=(nombre==='calida3'&&g.tipo&&window.colorBloqueTipo(g.tipo))||P[k];
        if(!c)Object.keys(P).forEach(function(kk){if(!c&&kk!=='_'&&k.indexOf(kk)===0)c=P[kk];});
        g.color=c||P._[i%P._.length];
      }else{var col=hex(g._colOrig);if(lum(col)>0.7)col=dark(col,0.18);else if(lum(col)>0.6)col=dark(col,0.08);
        g.color='#'+col.map(function(n){return ('0'+n.toString(16)).slice(-2);}).join('');}
    });
  }


  // ═══════════ ATHLETE PERFORMANCE REPORT · página 1 (resumen ejecutivo) ═══════════
  // E = {titulo, atleta, fecha, estado, contexto:[[etiqueta,valor]], objetivo, secundarios:[], M:METRICAS.sesion(...), respuesta:{notas, molestias:[], wellness:{}}}
  function fmtV(v,dec){if(v==null)return '—';var n=Math.round(v*(dec?10:1))/(dec?10:1);return fmtN(Math.floor(n))+(dec&&n%1?','+String(Math.round((n%1)*10)):'');}
  function secT(doc,t,y,extra){font(doc,'bold',7.4);ink(doc,SOFT);doc.text(t.toUpperCase(),M,y);if(extra){font(doc,'normal',6.6);ink(doc,FAINT);doc.text(extra,W-M,y,{align:'right'});}
    stroke(doc,LINE);doc.setLineWidth(0.3);doc.line(M,y+1.8,W-M,y+1.8);return y+5.5;}
  function paginaEjecutiva(doc,d,E){
    var y=M,h=33,e=estadoInfo(d);
    fill(doc,INK);doc.roundedRect(M,y,W-2*M,h,4,4,'F');
    var x=M+7;x+=logoEn(doc,d,x,y+8,17);
    font(doc,'bold',7.4);ink(doc,LIME);doc.text('ATHLETE PERFORMANCE REPORT',x,y+10);
    font(doc,'bold',17);ink(doc,[255,255,255]);doc.text(doc.splitTextToSize(d.titulo||'Sesión',W-2*M-(x-M)-44)[0],x,y+18.5);
    font(doc,'normal',9);ink(doc,[190,194,202]);doc.text([d.atleta,d.fecha].filter(Boolean).join('  ·  '),x,y+25);
    pildora(doc,e.t,W-M-7,y+6,e.ok?LIME:[58,62,72],e.ok?INK:[220,223,228]);
    font(doc,'normal',6.6);ink(doc,[150,156,166]);doc.text(String(d.marca||''),W-M-7,y+h-6,{align:'right'});
    y+=h+6;
    // contexto
    var ctx=(E.contexto||[]).filter(function(c){return c&&c[1]!=null&&String(c[1]).trim()!=='';});
    if(ctx.length){
      y=secT(doc,'Contexto',y);
      var pc=4,g=3,w=(W-2*M-g*(pc-1))/pc,ch=12.5;
      ctx.forEach(function(c,i){var cx=M+(i%pc)*(w+g),cy=y+Math.floor(i/pc)*(ch+g);
        fill(doc,PAPER);doc.roundedRect(cx,cy,w,ch,2.4,2.4,'F');
        font(doc,'bold',5.9);ink(doc,FAINT);doc.text(String(c[0]).toUpperCase(),cx+3.5,cy+4.6);
        font(doc,'bold',8.8);ink(doc,INK);doc.text(doc.splitTextToSize(String(c[1]),w-6)[0],cx+3.5,cy+9.6);});
      y+=Math.ceil(ctx.length/pc)*(ch+g)+3;
    }
    // objetivos
    if(E.objetivo||(E.secundarios&&E.secundarios.length)){
      y=secT(doc,'Objetivos de la sesión',y);
      font(doc,'bold',10.5);var ol=E.objetivo?doc.splitTextToSize(String(E.objetivo),W-2*M-14).slice(0,3):[];
      var sec=(E.secundarios||[]).filter(Boolean),bh=5+ol.length*4.8+(sec.length?6.5:0);
      fill(doc,PAPER);doc.roundedRect(M,y,W-2*M,bh,3,3,'F');fill(doc,LIME);doc.roundedRect(M,y+2.5,1.6,bh-5,0.8,0.8,'F');
      var oy=y+6.5;ink(doc,INK);ol.forEach(function(l){doc.text(l,M+6,oy);oy+=4.8;});
      if(sec.length){var cx2=M+6;oy+=0.5;sec.forEach(function(t){font(doc,'bold',7.2);var tw=doc.getTextWidth(t)+7;if(cx2+tw>W-M-4)return;fill(doc,[255,255,255]);stroke(doc,LINE);doc.setLineWidth(0.25);doc.roundedRect(cx2,oy-3.8,tw,5.6,2.8,2.8,'FD');ink(doc,SOFT);doc.text(t,cx2+3.5,oy);cx2+=tw+2;});}
      y+=bh+5;
    }
    // KPI
    var Mx=E.M||{},P=Mx.prog||{},R=Mx.real;
    var K=[];
    function kpi(lab,pv_,rv,u,opt){opt=opt||{};var hasP=pv_!=null&&pv_!==0,hasR=rv!=null&&(rv!==0||opt.ceroValido);if(!hasP&&!hasR)return;K.push({l:lab,p:hasP?pv_:null,r:hasR?rv:null,u:u||'',solo:opt.solo,dec:opt.dec});}
    kpi('Duración',P.dur,R&&R.dur,'min');
    kpi('Ejercicios',Mx.ejercicios,R&&R.ejerciciosHechos,'',{ceroValido:true});
    kpi('Series',P.series,R&&R.series,'',{ceroValido:true});
    kpi('Reps dinámicas',P.reps,R&&R.reps,'');
    kpi('Tonelaje',P.ton,R&&R.ton,'kg');
    kpi('Tiempo isométrico',P.iso,R&&R.iso,'s');
    kpi('Contactos pliom.',P.contactos,R&&R.contactos,'');
    kpi('Lanzamientos',P.lanz,R&&R.lanz,'');
    kpi('Desplazamientos',P.dist,R&&R.dist,'m');
    if(R&&R.rpe!=null)K.push({l:'RPE global (CR10)',p:null,r:R.rpe,u:'',solo:'real',dec:true});
    if(R&&R.uaFoster!=null)K.push({l:'Carga interna · sRPE',p:null,r:R.uaFoster,u:'UA',solo:'real'});
    if(P.uaPrevista)K.push({l:'Carga prevista',p:P.uaPrevista,r:null,u:'UA',solo:'prog'});
    if(R&&R.cumplimiento!=null)K.push({l:'Cumplimiento',p:null,r:R.cumplimiento,u:'%',solo:'real'});
    if(K.length){
      y=secT(doc,'Indicadores de la sesión',y,R?'Valor grande = realizado (registrado) · Prog. = programado':'Sesión sin registrar: valores programados');
      var pc2=4,g2=3,w2=(W-2*M-g2*(pc2-1))/pc2,kh=20;
      K.forEach(function(k,i){var cx=M+(i%pc2)*(w2+g2),cy=y+Math.floor(i/pc2)*(kh+g2);
        var real=k.r!=null,acento=k.solo==='real'||real;
        fill(doc,[255,255,255]);stroke(doc,acento?[205,222,150]:LINE);doc.setLineWidth(0.35);doc.roundedRect(cx,cy,w2,kh,2.6,2.6,'FD');
        fill(doc,real?LIME:[214,217,210]);doc.roundedRect(cx,cy+3,1.4,kh-6,0.7,0.7,'F');
        font(doc,'bold',6);ink(doc,FAINT);doc.text(k.l.toUpperCase(),cx+4.5,cy+5);
        var big=real?k.r:k.p;font(doc,'bold',15);ink(doc,INK);var bs=fmtV(big,k.dec);doc.text(bs,cx+4.5,cy+13);
        var bw=doc.getTextWidth(bs);font(doc,'bold',7.4);ink(doc,SOFT);if(k.u)doc.text(k.u,cx+5.5+bw,cy+13);
        font(doc,'normal',6.4);ink(doc,SOFT);
        var sub=k.solo==='prog'?'Ponderada · indicador propio':(k.solo==='real'?'Registrado':(real?(k.p!=null?'Prog. '+fmtV(k.p)+(k.u?' '+k.u:''):'Sin programado'):(R?'Programado · sin registrar':'Programado')));
        doc.text(sub,cx+4.5,cy+17.4);
        font(doc,'bold',5.6);ink(doc,real?[96,128,20]:FAINT);doc.text(real?'REAL':'PROG.',cx+w2-3.5,cy+5,{align:'right'});
      });
      y+=Math.ceil(K.length/pc2)*(kh+g2)+3;
    }
    // reparto por bloques: tres medidas distintas
    var bl=(Mx.bloques||[]).filter(function(b){return b.series||b.min;});
    if(bl.length){
      y=secT(doc,'Distribución de la sesión por bloques',y,'El % de series no equivale al % de carga fisiológica');
      var rows=[['% Series','pctSeries'],['% Tiempo estimado','pctTiempo'],['% Carga prevista ponderada','pctCarga']];
      var lx=M,lw=44,bw2=W-2*M-lw-2;
      rows.forEach(function(rw){
        if(!bl.some(function(b){return b[rw[1]];}))return;
        font(doc,'bold',7);ink(doc,SOFT);doc.text(rw[0],lx,y+3.6);
        var cx=lx+lw;bl.forEach(function(b){var pcv=b[rw[1]]||0;if(!pcv)return;var ww=bw2*pcv/100,col=hex((window.colorBloqueTipo&&window.colorBloqueTipo(b.tipo))||'#8E7CC3');
          fill(doc,col);doc.rect(cx,y,Math.max(0.4,ww-0.5),5,'F');if(ww>9){font(doc,'bold',6.2);ink(doc,onColor(col));doc.text(pcv+'%',cx+ww/2,y+3.5,{align:'center'});}cx+=ww;});
        y+=7.5;
      });
      var cx3=M;bl.forEach(function(b){var col=hex((window.colorBloqueTipo&&window.colorBloqueTipo(b.tipo))||'#8E7CC3'),t=(b.nombre||E.nombreBloque&&E.nombreBloque(b.tipo)||b.tipo)+' · '+b.series+' series · '+fmtV(b.min,true)+' min'+(b.ua?' · '+b.ua+' UA':'');
        font(doc,'normal',6.6);var tw=doc.getTextWidth(t)+6;if(cx3+tw>W-M){cx3=M;y+=4.2;}fill(doc,col);doc.circle(cx3+1.2,y+1.2,1.2,'F');ink(doc,SOFT);doc.text(t,cx3+3.4,y+2.2);cx3+=tw+2;});
      y+=7;
    }
    // respuesta del deportista (solo lo registrado)
    var rp=E.respuesta||{},items=[];
    if(rp.wellness){var wl={sueno:'Sueño',fatiga:'Fatiga',dolor:'Dolor muscular',estres:'Estrés',animo:'Ánimo'};Object.keys(wl).forEach(function(k){if(rp.wellness[k]!=null&&rp.wellness[k]!=='')items.push([wl[k]+' (1-5)',String(rp.wellness[k])]);});}
    if(rp.molestias&&rp.molestias.length)items.push(['Molestias localizadas',rp.molestias.join(', ')]);
    if(items.length||rp.notas){
      y=secT(doc,'Respuesta del deportista (registrada)',y,rp.wellness?'Wellness del día · escala 1-5 (dolor: 5 = mucho)':'');
      if(items.length){var pc4=5,g4=2.5,w4=(W-2*M-g4*(pc4-1))/pc4;items.forEach(function(it,i){var cx=M+(i%pc4)*(w4+g4),cy=y+Math.floor(i/pc4)*13;
        fill(doc,PAPER);doc.roundedRect(cx,cy,w4,11,2.2,2.2,'F');font(doc,'bold',5.8);ink(doc,FAINT);doc.text(it[0].toUpperCase(),cx+3,cy+4.2);font(doc,'bold',8.6);ink(doc,INK);doc.text(doc.splitTextToSize(it[1],w4-5)[0],cx+3,cy+8.9);});
        y+=Math.ceil(items.length/pc4)*13+1;}
      if(rp.notas){font(doc,'italic',8.4);ink(doc,INK);var nl=doc.splitTextToSize('«'+rp.notas+'»',W-2*M-6).slice(0,4);nl.forEach(function(l){doc.text(l,M+3,y+3.5);y+=4.2;});y+=2;}
    }
    return y;
  }
  function leyendaMetodologica(doc,y){
    var L=(window.METRICAS&&METRICAS.LEYENDA)||[];if(!L.length)return y;
    font(doc,'normal',6.4);var alto=6;L.forEach(function(l){alto+=doc.splitTextToSize(l[1],W-2*M-44).length*2.9+1.2;});
    if(y+alto+8>H-14){doc.addPage();y=M;}
    y=secT(doc,'Leyenda metodológica',y+2);
    L.forEach(function(l){font(doc,'bold',6.4);ink(doc,INK);doc.text(l[0],M,y);font(doc,'normal',6.4);ink(doc,SOFT);var ls=doc.splitTextToSize(l[1],W-2*M-44);ls.forEach(function(t,i){doc.text(t,M+44,y+i*2.9);});y+=ls.length*2.9+1.2;});
    font(doc,'italic',6);ink(doc,FAINT);doc.text('Referencias: Foster et al. (2001) J Strength Cond Res 15(1):109-115 · Impellizzeri, Marcora & Coutts (2019) IJSPP 14(2):270-273 · Halson (2014) Sports Med 44(S2):139-147 · Haddad et al. (2017) Front Neurosci 11:612.',M,y+2,{maxWidth:W-2*M});
    return y+8;
  }
  function cabPrograma(doc,d){
    var y=M;fill(doc,INK);doc.roundedRect(M,y,W-2*M,12,3,3,'F');
    font(doc,'bold',7);ink(doc,LIME);doc.text('PROGRAMA DE LA SESIÓN',M+6,y+7.6);
    font(doc,'normal',7.6);ink(doc,[200,204,210]);doc.text([d.titulo,d.atleta].filter(Boolean).join('  ·  '),W-M-6,y+7.6,{align:'right'});
    return y+17;
  }

  // ═══ % DE LA SESIÓN POR GRUPO MUSCULAR (círculo «qué domina», página 1) ═══
  function musculosResumen(doc,d,y){
    var l=(d.musculos||[]).filter(function(e){return e&&e.pct>0;});if(!l.length)return y;
    var h=31,x=M,w=W-2*M;
    fill(doc,[255,255,255]);stroke(doc,LINE);doc.setLineWidth(0.3);doc.roundedRect(x,y,w,h,3.2,3.2,'FD');
    var rr_=l.filter(function(e){return !e.otros;}),topP=rr_.length?rr_[0].pct:0,dom=rr_.filter(function(e){return e.pct===topP;}).slice(0,2).map(function(e){return e.nombre;}).join(' y ');
    font(doc,'bold',7);ink(doc,FAINT);doc.text('GRUPOS MUSCULARES',x+5,y+6.4);
    var tw=doc.getTextWidth('GRUPOS MUSCULARES');font(doc,'normal',7);ink(doc,SOFT);doc.text('% de las series de la sesión'+(dom?'  ·  domina '+dom:''),x+7+tw,y+6.4);
    var cx=x+18,cy=y+18.5,R=10.5,r=6.6,a=-Math.PI/2;
    fill(doc,[238,240,243]);doc.circle(cx,cy,R,'F');
    l.forEach(function(e){var a1=a+2*Math.PI*e.pct/100;anillo(doc,cx,cy,r,R,a,a1-(l.length>1?0.03:0),hex(e.col));a=a1;});
    fill(doc,[255,255,255]);doc.circle(cx,cy,r-0.15,'F');
    font(doc,'bold',9.6);ink(doc,INK);doc.text(l[0].pct+'%',cx,cy+1.2,{align:'center'});
    var lx=x+35,cols=3,gc=6,cw=(x+w-5-lx-gc*(cols-1))/cols,rows=Math.ceil(l.length/cols),rh=rows>1?9.5:11;
    var ly0=y+(rows>1?13.2:16.5);
    l.forEach(function(e,i){
      var c=Math.floor(i/rows),rr=i%rows,ix=lx+c*(cw+gc),iy=ly0+rr*rh,col=hex(e.col);
      fill(doc,col);if(e.otros){stroke(doc,[200,204,210]);doc.setLineWidth(0.2);doc.roundedRect(ix,iy-2.5,2.8,2.8,0.6,0.6,'FD');}else doc.roundedRect(ix,iy-2.5,2.8,2.8,0.6,0.6,'F');
      var esTop=!e.otros&&e.pct===topP;font(doc,esTop?'bold':'normal',8);ink(doc,INK);
      var nm=doc.splitTextToSize(String(e.nombre),cw-16)[0];doc.text(nm,ix+4.6,iy);
      font(doc,'bold',8);ink(doc,esTop?INK:SOFT);doc.text(e.pct+'%',ix+cw,iy,{align:'right'});
      fill(doc,[238,240,243]);doc.roundedRect(ix+4.6,iy+1.5,cw-4.6,1.3,0.65,0.65,'F');
      fill(doc,e.otros?[190,195,202]:col);doc.roundedRect(ix+4.6,iy+1.5,Math.max(1.3,(cw-4.6)*e.pct/100),1.3,0.65,0.65,'F');
    });
    return y+h+6;
  }

  window.pdfFichasDoc=function(d){
    var jsPDF=window.jspdf.jsPDF;
    var doc=new jsPDF({orientation:'p',unit:'mm',format:'a4'});
    var o=Object.assign({cols:3,imgH:'grande',cab:'int-bloques',dens:'normal',notas:true,hecho:true},d.opts||{});
    S={normal:1,compacto:0.86,muycompacto:0.74}[o.dens]||1;CH=5.4*S;CG=1.4*S;
    var cols=Math.max(1,Math.min(4,parseInt(o.cols,10)||3));
    var imgH=IMG_H[o.imgH]!=null?IMG_H[o.imgH]:IMG_H.grande;
    if(cols>=4&&imgH)imgH=Math.round(imgH*0.8);
    if(imgH)imgH=Math.round(imgH*(S<1?S+0.06:1));
    var GAP=4.5*S,cw=(W-2*M-GAP*(cols-1))/cols,P=3*S,iw=cw-2*P;
    var NS=(cols>=4?8.6:9.6)*S;
    var BOTTOM=H-14;
    aplicarPaleta(d,o.paleta||'calida3');   // Paleta elegida por Carlos (dic 2026): Fuerza naranja, Potencia rojo, Activación verde, Pliometría amarillo
    var cab=o.cab||'int-bloques',y;
    d._cab=cab;
    if(d.ejecutivo){paginaEjecutiva(doc,d,d.ejecutivo);doc.addPage();y=cabPrograma(doc,d);d._cab='programa';}
    else if(cab==='clara')y=cabClara(doc,d);
    else if(cab==='integrada')y=cabIntegrada(doc,d);
    else if(/^int-/.test(cab))y=cabIntegradaV(doc,d,cab);
    else if(cab==='deportiva')y=cabDeportiva(doc,d);
    else y=cabecera(doc,d);
    if(!d.ejecutivo&&cab!=='integrada'&&!/^int-/.test(cab))y=resumen(doc,d,y);
    if(d.resumenBloques!==false)y=resumenBloques(doc,d,y);
    if(d.musculos&&d.musculos.length)y=musculosResumen(doc,d,y);
    var num=0;

    function medir(f){
      var m={pauta:chipsPauta(f),hecho:o.hecho!==false?chipsHecho(f):[]};
      font(doc,'bold',NS);m.nom=doc.splitTextToSize(f.nombre||'Ejercicio',iw).slice(0,3);m.nomLH=NS*0.42;
      m.extra=[];
      var r=f.reg;
      if(o.hecho!==false&&r){if(r.alternativa)m.extra.push('En su lugar: '+r.alternativa);if(r.adaptado)m.extra.push('Adaptado'+(r.nota_adaptacion?': '+r.nota_adaptacion:''));}
      var nt=o.notas!==false?limpio(gp(f.ex,'notas')):'';
      font(doc,'italic',7.2*S);m.notas=nt?doc.splitTextToSize(nt,iw).slice(0,4):[];
      font(doc,'normal',7*S);m.extraL=[];m.extra.forEach(function(t){doc.splitTextToSize(t,iw-2).forEach(function(l){m.extraL.push(l);});});
      m.hP=chips(doc,m.pauta,0,0,iw,null,false);
      m.hH=m.hecho.length?chips(doc,m.hecho,0,0,iw,null,false):0;
      var h=P+(imgH?imgH+3*S:0)+m.nom.length*m.nomLH+2.2*S+m.hP;
      if(m.hH||m.extraL.length)h+=(3+3.6)*S+(m.hH?m.hH:0)+(m.extraL.length?(m.extraL.length*3+1)*S:0);
      if(m.notas.length)h+=(2.4+m.notas.length*3.1)*S;
      m.h=h+P+0.6;
      return m;
    }

    function ficha(f,m,x,y,h,col,n){
      fill(doc,[232,233,228]);doc.roundedRect(x+0.6,y+1,cw,h,3.2,3.2,'F');
      fill(doc,[255,255,255]);stroke(doc,tint(col,0.32));doc.setLineWidth(0.35);doc.roundedRect(x,y,cw,h,3.2,3.2,'FD');
      var cy=y+P;
      if(imgH){
        imagen(doc,f.img,x+P,cy,iw,imgH,col,f.nombre);
        stroke(doc,LINE);doc.setLineWidth(0.25);doc.roundedRect(x+P,cy,iw,imgH,2.4,2.4,'S');
        cy+=imgH+3*S;
      }
      // número del ejercicio
      var bx=x+P+3.6*S,by=y+P+3.6*S;
      if(imgH){fill(doc,col);doc.circle(bx,by,3.1*S,'F');font(doc,'bold',7.6*S);ink(doc,onColor(col));doc.text(String(n),bx,by+1.05*S,{align:'center'});}
      if(!imgH){/* sin imagen: el número va a la izquierda del nombre */}
      font(doc,'bold',NS);ink(doc,INK);
      var nx=x+P+(imgH?0:8*S),ny=cy+m.nomLH*0.8;
      if(!imgH){by=cy+1.2*S;fill(doc,col);doc.circle(x+P+3.1*S,by+0.6*S,3.1*S,'F');font(doc,'bold',7.6*S);ink(doc,onColor(col));doc.text(String(n),x+P+3.1*S,by+1.65*S,{align:'center'});font(doc,'bold',NS);ink(doc,INK);}
      m.nom.forEach(function(l){doc.text(l,nx,ny);ny+=m.nomLH;});
      cy+=m.nom.length*m.nomLH+2.2*S;
      chips(doc,m.pauta,x+P,cy,iw,function(c){return c.main?{bg:col,fg:onColor(col)}:(c.soft?{bg:PAPER,fg:SOFT,line:LINE}:{bg:tint(col,0.15),fg:dark(col,0.5)});},true);
      cy+=m.hP;
      if(m.hH||m.extraL.length){
        cy+=3*S;
        font(doc,'bold',6.4*S);ink(doc,OK);doc.text('REALIZADO',x+P,cy+1.2*S);cy+=3.6*S;
        if(m.hH){chips(doc,m.hecho,x+P,cy,iw,function(c){return {bg:c.bold?OK:OK_BG,fg:c.bold?[255,255,255]:dark(OK,0.15)};},true);cy+=m.hH;}
        if(m.extraL.length){font(doc,'normal',7*S);ink(doc,dark(OK,0.1));cy+=S;m.extraL.forEach(function(l){cy+=3*S;doc.text(l,x+P,cy-0.6*S);});}
      }
      if(m.notas.length){
        cy+=2.4*S;font(doc,'italic',7.2*S);ink(doc,SOFT);
        m.notas.forEach(function(l){cy+=3.1*S;doc.text(l,x+P,cy-0.7*S);});
      }
    }

    (d.grupos||[]).forEach(function(g){
      if(!g.filas||!g.filas.length)return;
      var col=hex(g.color);
      // Los colores pastel de los bloques (p. ej. lima #ccff66) se oscurecen un poco para que se lean en papel

      var medidas=g.filas.map(medir);
      var primeraFila=Math.max.apply(null,medidas.slice(0,cols).map(function(m){return m.h;}));
      if(y+11+primeraFila>BOTTOM){doc.addPage();y=M;}
      g._col=col;y=cabBloque(doc,g,y);
      for(var i=0;i<g.filas.length;i+=cols){
        var fila=g.filas.slice(i,i+cols),ms=medidas.slice(i,i+cols);
        var rh=Math.max.apply(null,ms.map(function(m){return m.h;}));
        if(y+rh>BOTTOM){doc.addPage();y=M;}
        fila.forEach(function(f,j){num++;ficha(f,ms[j],M+j*(cw+GAP),y,rh,col,num);});
        y+=rh+GAP;
      }
      y+=3;
    });

    if(d.comentarios&&!d.ejecutivo){
      font(doc,'normal',9);var cl=doc.splitTextToSize(d.comentarios,W-2*M-12);
      var ch=cl.length*4.3+13;if(y+ch>BOTTOM){doc.addPage();y=M;}
      fill(doc,PAPER);stroke(doc,LINE);doc.setLineWidth(0.3);doc.roundedRect(M,y,W-2*M,ch,3.5,3.5,'FD');
      fill(doc,LIME);doc.roundedRect(M,y+3,1.6,ch-6,0.8,0.8,'F');
      font(doc,'bold',7);ink(doc,SOFT);doc.text('COMENTARIOS DEL ATLETA',M+6,y+6.5);
      font(doc,'normal',9);ink(doc,INK);cl.forEach(function(l,i){doc.text(l,M+6,y+12+i*4.3);});
      y+=ch+5;
    }
    if(d.ejecutivo)y=leyendaMetodologica(doc,y);
    doc._fichasPie=function(){
      var pc=doc.internal.getNumberOfPages();
      for(var p=1;p<=pc;p++){doc.setPage(p);font(doc,'normal',7.3);ink(doc,FAINT);
        doc.text(d.pie||'',M,H-7);doc.text('Página '+p+' / '+pc,W-M,H-7,{align:'right'});}
    };
    return doc;
  };
})();
