/* ============================================================
   CARGA TOTAL · una sola unidad (UA) para fuerza, resistencia y otros deportes
   (fórmula acordada con Carlos, 30 dic 2026). La usa «Mi carga» en la app del atleta.

   FUERZA (lo registrado, serie a serie):
     puntos de la serie = reps × intensidad × esfuerzo × dificultad del ejercicio
       · intensidad = kg ÷ máximo del atleta en ese ejercicio (sin kg: 0,6; pliometría: 1)
       · esfuerzo   = 1 − 0,1 × RIR (mínimo 0,5); el RIR sale de lo prescrito o del RPE de la sesión
       · dificultad = factor por tipo de ejercicio (tabla DIF)
       · isométricos: 5 s = 1 repetición
     carga de la sesión = puntos × K_FUERZA (3,7: ajustado el 30 dic 2026 con 74 sesiones reales de 13 atletas
     para que, de media, dé lo mismo que minutos × RPE).   Sin series apuntadas: minutos × RPE.
   RESISTENCIA (carrera, bici, natación…):
     corazón = minutos × ΔFC × 0,64 × e^(1,92 × ΔFC) × K_FC,  ΔFC = (FC media − reposo) ÷ (máx − reposo)
     rpe     = minutos × RPE
     carga   = media de las dos (natación 30 % corazón / 70 % RPE); si falta una, la otra.
   OTROS DEPORTES Y PARTIDOS: minutos × RPE.
   AGUDA = últimos 7 días · CRÓNICA = media semanal de los últimos 28 días.
   El cálculo no toca la pantalla: node tests/carga-total.test.js
   ============================================================ */
(function(root){
  var K_FUERZA=3.7,K_FC=3,RES_ID='__resist__';
  var DIF={pesado:1.4,potencia:1.2,unilateral:1.1,superior:1.0,accesorio:0.8,core:0.6,analitico:0.5};
  function num(v){var n=parseFloat(String(v==null?'':v).replace(',','.'));return isNaN(n)?0:n;}
  function norm(t){return String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();}
  function f10(v){return String(v||'').slice(0,10);}
  function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function addDias(f,n){var d=new Date(f+'T12:00:00');d.setDate(d.getDate()+n);return iso(d);}
  function lunesDe(f){var d=new Date(f+'T12:00:00');d.setDate(d.getDate()-((d.getDay()+6)%7));return iso(d);}
  function secs(t){if(!t)return 0;var p=String(t).trim().split(':').map(Number);if(p.some(isNaN))return 0;return p.length===3?p[0]*3600+p[1]*60+p[2]:p.length===2?p[0]*60+p[1]:p[0]*60;}
  function param(ej,k){var p=((ej&&ej.params)||[]).find(function(x){return x&&x.id===k;});return p?p.val:'';}
  function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
  function esRes(s){return !!(s&&s.ejercicios&&s.ejercicios[0]&&s.ejercicios[0].id===RES_ID);}
  // mismo criterio que «Mi resumen»: cuenta el día planificado si se apuntó esa misma semana; si no, el día en que se apuntó
  function diaHecho(r,s){
    var p=f10((r&&r.fecha)||(s&&s.fecha)),t=r&&r.timestamp?new Date(r.timestamp):null,g=t&&!isNaN(t)?iso(t):'';
    if(!g)return p;if(!p)return g;return lunesDe(p)===lunesDe(g)?p:g;
  }

  // ── Dificultad del ejercicio ──
  function dificultad(db,tipo,ex){
    db=db||{};var pat=String(db.patron||'').toUpperCase(),rol=norm(db.rol),cat=norm(db.categoria),n=norm(db.nombre||(ex&&ex.id)),bl=norm(String(ex&&ex.bloque||'').split('::')[0]);
    var uni=/^s/i.test(String(db.unilateral||'').trim());
    if(tipo==='movilidad')return 0;
    if(tipo==='pliometria'||tipo==='lanzamiento'||bl==='potencia'||bl==='pot-resistida'||cat==='potencia')return DIF.potencia;
    if(pat.indexOf('CA')===0||cat==='core'||/plancha|plank|pallof|dead bug|bird dog|hollow/.test(n))return DIF.core;
    if(/curl|extension de (codo|rodilla|triceps|cuadriceps)|elevacion(es)? lateral|aperturas|face pull|gemelo|abduccion|aduccion|pull ?over|kick ?back/.test(n))return DIF.analitico;
    if(tipo==='isometrico')return DIF.core;
    if(pat==='RD'||pat==='CD'){if(uni)return DIF.unilateral;return rol==='accesorio'?DIF.accesorio:DIF.pesado;}
    if(/^(EH|EV|TH|TV)$/.test(pat))return rol==='accesorio'?DIF.accesorio:DIF.superior;
    if(uni)return DIF.unilateral;
    return rol==='accesorio'||bl==='activacion'?DIF.accesorio:DIF.superior;
  }
  function esfuerzoDe(rpe){return rpe>0?clamp(1-0.1*(10-rpe),0.5,1):0.8;}

  /* Carga de una sesión de fuerza registrada.
     reg = registro {datos:{rpe,duracion,ejercicios:[{id,sets:[{reps,load,tiempo,distancia}]}]}}
     ses = sesión planificada (para el RIR prescrito y el bloque) · ctx = {ejDB, rm(exId)→kg|null} */
  function fuerzaSesion(reg,ses,ctx){
    ctx=ctx||{};var d=(reg&&reg.datos)||{},ejDB=ctx.ejDB||{},M=root.METRICAS,C=root.CARGA;
    var rpeSes=num(d.rpe),min=num(d.duracion),puntos=0,series=0,plan=(ses&&ses.ejercicios)||[];
    (d.ejercicios||[]).forEach(function(e,i){
      if(!e||!e.id)return;var db=ejDB[e.id]||{};
      var ex=(plan[i]&&plan[i].id===e.id)?plan[i]:(plan.find(function(x){return x&&x.id===e.id;})||{id:e.id});
      var tipo=M&&M.tipoEstimulo?M.tipoEstimulo(ex,db):'dinamico',D=dificultad(db,tipo,ex);if(!(D>0))return;
      var rpeEj=C&&C.rpeEjercicio?C.rpeEjercicio(ex):null,E=esfuerzoDe(rpeEj||rpeSes);
      var maxKg=null,duPres=num(param(ex,'duracion'));
      (e.sets||[]).forEach(function(st){
        if(!st)return;var rr=num(st.reps),kk=num(st.load),seg=secs(st.tiempo)||0,mm=num(st.distancia),reps=0,I=0.6;
        if(!(rr||kk||seg||mm))return;
        if(tipo==='isometrico'){var s=seg||duPres||(rr>=10?rr:0);reps=s?s/5:rr;}
        else if(tipo==='desplazamiento'){reps=seg?seg/5:(mm?mm/10:rr);I=0.8;}
        else reps=rr||(seg?seg/5:0);
        if(!(reps>0))return;
        if(tipo==='pliometria'||tipo==='lanzamiento')I=1;
        else if(kk>0){if(maxKg===null)maxKg=(ctx.rm&&ctx.rm(e.id))||0;I=maxKg>0?clamp(kk/maxKg,0.3,1):0.7;}
        puntos+=reps*I*E*D;series++;
      });
    });
    if(puntos>0)return {ua:Math.round(puntos*K_FUERZA),fuente:'series',series:series,min:min,rpe:rpeSes};
    if(!min&&series)min=Math.max(20,Math.round(series*2.5));
    if(min>0&&rpeSes>0)return {ua:Math.round(min*rpeSes),fuente:'rpe',series:series,min:min,rpe:rpeSes};
    return {ua:0,fuente:'',series:series,min:min,rpe:rpeSes};
  }

  // ── Resistencia: corazón + RPE ──
  function disciplina(t){
    t=norm(t);
    if(/nata|swim|piscina/.test(t))return 'natacion';
    if(/bici|bike|cicl|rodillo|spinning/.test(t))return 'bici';
    if(/carrera|run|trail|cinta|correr|rodaje|sprint/.test(t)||!t)return 'carrera';
    return 'otros';
  }
  function trimp(min,fc,fcMax,fcRep){
    if(!(min>0&&fc>0&&fcMax>0))return 0;fcRep=fcRep>0?fcRep:60;if(fcMax<=fcRep+20)return 0;
    var x=clamp((fc-fcRep)/(fcMax-fcRep),0,1);return min*x*0.64*Math.exp(1.92*x);
  }
  // o = {min, fc, rpe, disc} · fc = {max, rep}
  function resSesion(o,fc){
    fc=fc||{};var c=Math.round(trimp(o.min,o.fc,fc.max,fc.rep)*K_FC),r=o.min>0&&o.rpe>0?Math.round(o.min*o.rpe):0,w=o.disc==='natacion'?0.3:0.5;
    var ua=c&&r?Math.round(w*c+(1-w)*r):(c||r);
    return {ua:ua,corazon:c||null,rpe:r||null};
  }
  // FC máxima y de reposo del atleta: perfil de carrera; si no, la más alta vista en sus sesiones
  function fcAtleta(D){
    var o={max:0,rep:0},P=root.CARRERA&&root.CARRERA.perfilDe?root.CARRERA.perfilDe(D.config,D.nombre).actual:null;
    if(P){o.max=num(P.fc_max);o.rep=num(P.fc_rep);}
    if(D.fc){if(num(D.fc.max))o.max=num(D.fc.max);if(num(D.fc.rep))o.rep=num(D.fc.rep);}
    if(!o.max){(D.res||[]).forEach(function(r){var m=num(r.fc_max);if(m>o.max&&m<230)o.max=m;});o.estimada=o.max>0;}
    return o;
  }

  /* D = {fuerza:[sesiones], res:[resistencia], reg:[registros], ev:[eventos], ejDB, config, nombre, fc:{max,rep}}
     → lista de sesiones hechas con su carga: {act, nombre, fecha, ua, …} */
  function sesiones(D){
    D=D||{};var out=[],C=root.CARGA,fc=fcAtleta(D);
    var plan={};(D.fuerza||[]).forEach(function(s){if(s&&s.id)plan[s.id]=s;});
    // máximos: una vez por ejercicio
    var cacheRm={},ctx={ejDB:D.ejDB||{},rm:function(id){
      if(cacheRm[id]===undefined){var m=C&&C.rm?C.rm({config:D.config||{},nombre:D.nombre,registros:D.reg||[]},id):null;cacheRm[id]=m&&m.kg?m.kg:0;}
      return cacheRm[id];}};
    // fuerza: cada sesión una sola vez (el servidor a veces guarda el mismo registro dos veces)
    var m={};(D.reg||[]).forEach(function(r){if(!r||!r.completada)return;var s=plan[r.sesion_id];if(s&&esRes(s))return;
      var k=(r.sesion_id||r.id)+'|'+diaHecho(r,s),t=String(r.timestamp||'');if(!m[k]||String(m[k].timestamp||'')<=t)m[k]=r;});
    Object.keys(m).forEach(function(k){var r=m[k],s=plan[r.sesion_id],f=diaHecho(r,s);if(!f)return;var c=fuerzaSesion(r,s,ctx);
      out.push({act:'fuerza',nombre:(s&&s.nombre)||'Sesión de fuerza',fecha:f,ua:c.ua,fuente:c.fuente,min:c.min,rpe:c.rpe,series:c.series,id:r.sesion_id,existe:!!s,_reg:r});});
    // resistencia planificada o del reloj, ya hecha
    (D.res||[]).forEach(function(r){
      if(!r||!r.fecha||!(r.duracion_real||r.distancia_real||r.rpe_real))return;
      var disc=disciplina(r.disciplina),min=secs(r.duracion_real)/60,c=resSesion({min:min,fc:num(r.fc_media),rpe:num(r.rpe_real),disc:disc},fc);
      if(!c.ua&&num(r.foster_real))c.ua=Math.round(num(r.foster_real));
      out.push({act:disc==='otros'?'res:'+norm(r.disciplina):disc,nombre:r.nombre||r.disciplina||'Resistencia',etiqueta:disc==='otros'?String(r.disciplina||'Resistencia').trim():'',fecha:f10(r.fecha),ua:c.ua,corazon:c.corazon,rpeUa:c.rpe,
        min:Math.round(min),km:num(r.distancia_real),fc:num(r.fc_media),rpe:num(r.rpe_real),id:r.id,kind:'resistencia'});
    });
    // resistencia que el atleta apunta él mismo en «Registrar»
    (D.fuerza||[]).forEach(function(s){
      if(!esRes(s)||!s.fecha)return;var ej=s.ejercicios[0],disc=({swim:'natacion',bike:'bici',run:'carrera'})[param(ej,'disc')]||'carrera';
      var min=secs(param(ej,'tiempo'))/60,c=resSesion({min:min,fc:num(param(ej,'fc')),rpe:num(param(ej,'rpeFis')),disc:disc},fc);
      if(!(min>0)&&!num(param(ej,'dist')))return;
      out.push({act:disc,nombre:s.nombre||'',fecha:f10(s.fecha),ua:c.ua,corazon:c.corazon,rpeUa:c.rpe,min:Math.round(min),km:num(param(ej,'dist')),fc:num(param(ej,'fc')),rpe:num(param(ej,'rpeFis')),id:s.id,kind:'propia'});
    });
    // otros deportes y partidos: minutos × RPE
    (D.ev||[]).forEach(function(e){
      if(!e||!e.fecha)return;var n;
      if(e.tipo==='actividad'){n=String(e.actividad||e.titulo||'Otro deporte').trim();if(/fisio|recuperaci/i.test(n))return;}
      else if(e.tipo==='partido')n='Partido';else return;
      var min=num(e.duracion),rpe=num(e.rpe);
      out.push({act:'ev:'+norm(n),etiqueta:n,nombre:e.tipo==='partido'?(e.titulo||'Partido'):n,fecha:f10(e.fecha),ua:min>0&&rpe>0?Math.round(min*rpe):0,min:Math.round(min),rpe:rpe,id:e.id,kind:'evento'});
    });
    return out.filter(function(x){return x.fecha;});
  }

  var NOM={fuerza:'Fuerza',carrera:'Carrera',bici:'Bici',natacion:'Natación'},ORDEN=['fuerza','carrera','bici','natacion'];
  function estadoRatio(r){
    if(r==null)return null;
    if(r<0.8)return {id:'baja',txt:'Poca carga',frase:'Vas por debajo de lo habitual: buena semana para recuperar o para apretar un poco.'};
    if(r<=1.3)return {id:'zona',txt:'En tu zona',frase:r>=1.02?'Estás un '+Math.round((r-1)*100)+' % por encima de lo habitual: subida progresiva.':r<=0.98?'Estás un '+Math.round((1-r)*100)+' % por debajo de lo habitual: carga controlada.':'Estás en tu carga habitual.'};
    if(r<=1.5)return {id:'precaucion',txt:'Subida rápida',frase:'Has subido un '+Math.round((r-1)*100)+' % sobre lo habitual: cuida el descanso estos días.'};
    return {id:'alta',txt:'Subida brusca',frase:'Llevas un '+Math.round((r-1)*100)+' % más que lo habitual: conviene bajar un punto y recuperar.'};
  }
  // Resumen: carga aguda, crónica, relación y reparto por actividad
  function calc(D,hoy){
    var S=sesiones(D).filter(function(x){return x.fecha<=hoy;}),d7=addDias(hoy,-6),d28=addDias(hoy,-27);
    var acts={},aguda=0,cron=0;
    S.forEach(function(x){
      if(x.fecha<d28)return;
      var a=acts[x.act]||(acts[x.act]={id:x.act,nombre:NOM[x.act]||x.etiqueta||'Otros',aguda:0,cronica:0,items:[]});
      a.cronica+=x.ua/4;cron+=x.ua/4;
      if(x.fecha>=d7){a.aguda+=x.ua;aguda+=x.ua;a.items.push(x);}
    });
    var lista=Object.keys(acts).map(function(k){var a=acts[k];a.aguda=Math.round(a.aguda);a.cronica=Math.round(a.cronica);
      a.dif=a.cronica>0?Math.round((a.aguda-a.cronica)/a.cronica*100):null;a.items.sort(function(p,q){return String(q.fecha).localeCompare(String(p.fecha));});return a;})
      .filter(function(a){return a.aguda>0||a.cronica>0||a.items.length;})
      .sort(function(a,b){var i=ORDEN.indexOf(a.id),j=ORDEN.indexOf(b.id);if(i>=0||j>=0)return (i<0?99:i)-(j<0?99:j);return b.aguda-a.aguda||a.nombre.localeCompare(b.nombre);});
    var primera=S.filter(function(x){return x.ua>0;}).map(function(x){return x.fecha;}).sort()[0];
    var hayHist=!!primera&&primera<=addDias(hoy,-21)&&cron>0;
    aguda=Math.round(aguda);cron=Math.round(cron);
    var ratio=hayHist?Math.round(aguda/cron*100)/100:null;
    return {hoy:hoy,desde:d7,aguda:aguda,cronica:cron,ratio:ratio,estado:estadoRatio(ratio),hayHist:hayHist,actividades:lista,
      sinCarga:S.filter(function(x){return x.fecha>=d7&&!x.ua;}).length};
  }

  root.CARGA_TOTAL={calc:calc,sesiones:sesiones,fuerzaSesion:fuerzaSesion,resSesion:resSesion,trimp:trimp,dificultad:dificultad,disciplina:disciplina,estadoRatio:estadoRatio,DIF:DIF,K_FUERZA:K_FUERZA,K_FC:K_FC};
  if(typeof module!=='undefined')module.exports=root.CARGA_TOTAL;
})(typeof window!=='undefined'?window:globalThis);
