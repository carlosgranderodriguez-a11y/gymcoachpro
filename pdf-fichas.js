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
  function tint(c,k){return mix([255,255,255],c,k);}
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
      if(re&&f.unilateral&&!/lado/i.test(re))re+='/lado';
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

  window.pdfFichasDoc=function(d){
    var jsPDF=window.jspdf.jsPDF;
    var doc=new jsPDF({orientation:'p',unit:'mm',format:'a4'});
    var o=Object.assign({cols:3,imgH:'grande',dens:'normal',notas:true,hecho:true},d.opts||{});
    S={normal:1,compacto:0.86,muycompacto:0.74}[o.dens]||1;CH=5.4*S;CG=1.4*S;
    var cols=Math.max(1,Math.min(4,parseInt(o.cols,10)||3));
    var imgH=IMG_H[o.imgH]!=null?IMG_H[o.imgH]:IMG_H.grande;
    if(cols>=4&&imgH)imgH=Math.round(imgH*0.8);
    if(imgH)imgH=Math.round(imgH*(S<1?S+0.06:1));
    var GAP=4.5*S,cw=(W-2*M-GAP*(cols-1))/cols,P=3*S,iw=cw-2*P;
    var NS=(cols>=4?8.6:9.6)*S;
    var BOTTOM=H-14;
    var y=cabecera(doc,d);
    y=resumen(doc,d,y);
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
      if(lum(col)>0.7)col=dark(col,0.18);else if(lum(col)>0.6)col=dark(col,0.08);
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

    if(d.comentarios){
      font(doc,'normal',9);var cl=doc.splitTextToSize(d.comentarios,W-2*M-12);
      var ch=cl.length*4.3+13;if(y+ch>BOTTOM){doc.addPage();y=M;}
      fill(doc,PAPER);stroke(doc,LINE);doc.setLineWidth(0.3);doc.roundedRect(M,y,W-2*M,ch,3.5,3.5,'FD');
      fill(doc,LIME);doc.roundedRect(M,y+3,1.6,ch-6,0.8,0.8,'F');
      font(doc,'bold',7);ink(doc,SOFT);doc.text('COMENTARIOS DEL ATLETA',M+6,y+6.5);
      font(doc,'normal',9);ink(doc,INK);cl.forEach(function(l,i){doc.text(l,M+6,y+12+i*4.3);});
      y+=ch+5;
    }
    doc._fichasPie=function(){
      var pc=doc.internal.getNumberOfPages();
      for(var p=1;p<=pc;p++){doc.setPage(p);font(doc,'normal',7.3);ink(doc,FAINT);
        doc.text(d.pie||'',M,H-7);doc.text('Página '+p+' / '+pc,W-M,H-7,{align:'right'});}
    };
    return doc;
  };
})();
