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
  function fmtN(n){n=Math.round(n);return String(n).replace(/\B(?=(\d{3})+(?!\d))/g,'.');}
  function resumenBloques(doc,d,y){
    var gs=(d.grupos||[]).filter(function(g){return g.filas&&g.filas.length;});if(!gs.length)return y;
    var tot={series:0,reps:0,kg:0,m:0,ej:0};
    var items=gs.map(function(g){var c={series:0,reps:0,kg:0,m:0,ej:g.filas.length};
      g.filas.forEach(function(f){var k=cargaFila(f);c.series+=k.series;c.reps+=k.reps;c.kg+=k.kg;c.m+=k.m;});
      ['series','reps','kg','m','ej'].forEach(function(k){tot[k]+=c[k];});
      var col=hex(g.color);if(lum(col)>0.7)col=dark(col,0.18);else if(lum(col)>0.6)col=dark(col,0.08);
      return {nombre:g.nombre,col:col,c:c};});
    font(doc,'bold',7);ink(doc,FAINT);doc.text('RESUMEN DE LA SESIÓN',M,y+1);y+=3.5;
    var lista=[{global:true}].concat(items);
    var porFila=Math.min(4,lista.length),g=3.5,w=(W-2*M-g*(porFila-1))/porFila,h=27;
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
      var c=it.c,col=it.col;
      fill(doc,[255,255,255]);stroke(doc,tint(col,0.4));doc.setLineWidth(0.35);doc.roundedRect(x,yy,w,h,3.2,3.2,'FD');
      fill(doc,col);doc.roundedRect(x,yy,w,4.2,3.2,3.2,'F');fill(doc,[255,255,255]);doc.rect(x+0.2,yy+2.6,w-0.4,1.8,'F');
      fill(doc,col);doc.rect(x+0.2,yy+2.4,w-0.4,0.4,'F');
      font(doc,'bold',7);ink(doc,dark(col,0.45));doc.text(doc.splitTextToSize(String(it.nombre||'').toUpperCase(),w-8)[0],x+4,yy+8.6);
      font(doc,'bold',15);ink(doc,INK);var sv=fmtN(c.series);doc.text(sv,x+4,yy+16.2);
      var sw=doc.getTextWidth(sv);font(doc,'bold',7.6);ink(doc,SOFT);doc.text('series',x+5+sw,yy+16.2);
      var pct=tot.series?Math.round(c.series/tot.series*100):0;
      font(doc,'bold',7.6);ink(doc,dark(col,0.4));doc.text(pct+'%',x+w-4,yy+16.2,{align:'right'});
      fill(doc,tint(col,0.16));doc.roundedRect(x+4,yy+18.2,w-8,1.8,0.9,0.9,'F');
      if(pct){fill(doc,col);doc.roundedRect(x+4,yy+18.2,Math.max(1.8,(w-8)*pct/100),1.8,0.9,0.9,'F');}
      var det=[c.ej+(c.ej===1?' ej.':' ej.')];if(c.reps)det.push(fmtN(c.reps)+' reps');if(c.kg)det.push(fmtN(c.kg)+' kg');if(c.m)det.push((c.m/1000).toFixed(1).replace('.',',')+' km');
      font(doc,'normal',6.8);ink(doc,SOFT);doc.text(doc.splitTextToSize(det.join(' · '),w-8)[0],x+4,yy+24.2);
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
    if(d.resumenBloques!==false)y=resumenBloques(doc,d,y);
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
