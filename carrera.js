/* ============================================================
   CARRERA · métricas de análisis de carrera (traídas de la app de triatlón)
   Lo usan index.html (perfil del atleta y editor de resistencia) y atleta.html.

   - Zonas Z1-Z5 de ritmo y FC a partir de un test (VT2, Cooper 12', sus
     carreras o valores a mano). Se guardan en la config del servidor con la
     clave «carrera::Nombre» (igual que los máximos «rm::Nombre»).
   - TSS de carrera (rTSS): reloj → ritmo vs umbral → FC vs FC umbral → RPE.
   - Forma / fatiga: CTL (42 d), ATL (7 d) y TSB = CTL − ATL.
   - Predicción Riegel (T2 = T1 · (D2/D1)^1,06), mejor ritmo y tendencia.
   - Km por semana, mes y año.
   ============================================================ */
(function(root){
  var RIEGEL=1.06;
  // Zonas: ritmo en % del ritmo umbral (tiempo por km, Friel) y FC en % de la FC umbral
  // lento/rapido = límites de la zona en tiempo por km relativo al umbral (1,29 = 29 % más lento)
  var ZONAS=[
    {z:'Z1',nombre:'Recuperación',  lento:null,rapido:1.29,fLo:null,fHi:0.85,iff:0.70,color:'#CFE6E3'},
    {z:'Z2',nombre:'Base aeróbica', lento:1.29,rapido:1.14,fLo:0.85,fHi:0.90,iff:0.82,color:'#E6CFA8'},
    {z:'Z3',nombre:'Tempo',         lento:1.14,rapido:1.06,fLo:0.90,fHi:0.95,iff:0.90,color:'#F0B48F'},
    {z:'Z4',nombre:'Umbral',        lento:1.06,rapido:0.99,fLo:0.95,fHi:1.00,iff:0.98,color:'#E07A5F'},
    {z:'Z5',nombre:'VO2máx',        lento:0.99,rapido:null,fLo:1.00,fHi:null,iff:1.06,color:'#B23A48'}
  ];
  var METODOS={vt2:'Test VT2',cooper:'Test de Cooper 12′',carreras:'Desde sus carreras',manual:'Valores a mano'};

  function num(v){if(v==null||v==='')return null;var n=parseFloat(String(v).replace(',','.'));return isFinite(n)?n:null;}
  function norm(s){return String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\s+/g,' ').trim();}
  function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function d0(s){return new Date(String(s).slice(0,10)+'T12:00:00');}
  function addDias(s,n){var d=d0(s);d.setDate(d.getDate()+n);return iso(d);}
  function lunes(s){var d=d0(s),w=(d.getDay()+6)%7;d.setDate(d.getDate()-w);return iso(d);}

  // «5:30» · «1:05:00» → segundos
  function parseClock(v){
    if(v==null||v==='')return 0;var s=String(v).trim();
    if(s.indexOf(':')===-1){var n=num(s);return n?Math.round(n*60):0;}
    var p=s.split(':').map(function(x){return parseFloat(String(x).replace(',','.'))||0;});
    if(p.length===3)return Math.round(p[0]*3600+p[1]*60+p[2]);
    if(p.length===2)return Math.round(p[0]*60+p[1]);
    return 0;
  }
  // Duración guardada: «45:30» (el atleta) o minutos (panel / reloj) → segundos
  function durSec(v){
    if(v==null||v==='')return 0;
    if(String(v).indexOf(':')>-1)return parseClock(v);
    var n=num(v);return n?Math.round(n*60):0;
  }
  // ritmo_medio puede venir como «6:28» o como fecha (Sheets lo convierte): → segundos/km
  function ritmoSec(v){
    if(!v)return 0;var s=String(v);
    if(/^\d{1,3}:\d{2}$/.test(s))return parseClock(s);
    var m=s.match(/T(\d{2}):(\d{2}):(\d{2})/);if(m)return parseInt(m[1],10)*60+parseInt(m[2],10);
    var d=new Date(s);if(!isNaN(d.getTime()))return d.getUTCHours()*60+d.getUTCMinutes();
    return 0;
  }
  function fmtRitmo(sec){if(!(sec>0)||!isFinite(sec))return '—';var m=Math.floor(sec/60),s=Math.round(sec-m*60);if(s===60){m++;s=0;}return m+':'+String(s).padStart(2,'0');}
  function fmtTiempo(sec){if(!(sec>0)||!isFinite(sec))return '—';sec=Math.round(sec);var h=Math.floor(sec/3600),m=Math.floor((sec%3600)/60),s=sec%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s).padStart(2,'0');}

  function esCarrera(r){return /carrera|running|\brun\b|trail|cinta|correr/i.test(String((r&&r.disciplina)||''));}
  function completada(r){return !!(r&&(r.duracion_real||r.distancia_real||r.rpe_real||num(r.tss_real)));}

  // Sesión de resistencia (hoja Resistencia) → carrera normalizada
  function normaliza(r){
    var hecha=completada(r);
    var kmP=num(r.distancia_km)||0,secP=durSec(r.duracion_min);
    var km=hecha?(num(r.distancia_real)||kmP):kmP;
    var sec=hecha?(durSec(r.duracion_real)||secP):secP;
    var pace=hecha?ritmoSec(r.ritmo_medio):0;
    if(!pace&&km>0&&sec>0)pace=sec/km;
    return {id:r.id,fecha:String(r.fecha||'').slice(0,10),nombre:r.nombre||'',hecha:hecha,km:km||0,sec:sec||0,pace:pace||0,
      fc:hecha?num(r.fc_media):null,rpe:hecha?(num(r.rpe_real)||num(r.rpe_objetivo)):num(r.rpe_objetivo),
      tssReloj:hecha?num(r.tss_real):null,tssPlan:num(r.tss),zonas:r.zonas||[],fuente:r.fuente_datos||'',raw:r};
  }
  // Todas las carreras de un atleta (lista = DB.resistencia o RES_SESIONES)
  function carreras(lista,nombre){
    var k=nombre!=null?norm(nombre):null;
    return (lista||[]).filter(function(r){return r&&r.tipo==='sesion'&&esCarrera(r)&&r.fecha&&(k==null||norm(r.atleta)===k);})
      .map(normaliza).sort(function(a,b){return a.fecha.localeCompare(b.fecha);});
  }

  // ── Perfil (umbral + zonas) ──
  function clave(nombre){return 'carrera::'+String(nombre||'').trim();}
  function perfilDe(config,nombre){
    var cfg=config||{},k=norm(nombre);
    var key=Object.keys(cfg).find(function(x){return x.indexOf('carrera::')===0&&norm(x.slice(9))===k;});
    var v=key?cfg[key]:null;if(typeof v==='string'){try{v=JSON.parse(v);}catch(e){v=null;}}
    if(!v||typeof v!=='object')return {actual:null,historial:[]};
    var h=Array.isArray(v.historial)?v.historial.slice():[];
    h.sort(function(a,b){return String(a.fecha).localeCompare(String(b.fecha));});
    return {actual:h.length?h[h.length-1]:null,historial:h};
  }
  // ritmo de 1 h (≈ umbral) a partir de un esfuerzo de km en sec
  function ritmoHora(km,sec){var d60=km*Math.pow(3600/sec,1/RIEGEL);return 3600/d60;}
  function umbralDeCarreras(runs){
    var best=null;
    (runs||[]).forEach(function(r){
      if(!r.hecha||r.km<3||r.sec<15*60)return;
      var p=ritmoHora(r.km,r.sec);if(!best||p<best.pace)best={pace:p,fecha:r.fecha,km:r.km,sec:r.sec};
    });
    return best;
  }
  // datos = {fecha, vel, fc, metros, ritmo, fc_umbral, fc_max, fc_rep}
  function calcularTest(metodo,datos,runs){
    datos=datos||{};var t={fecha:datos.fecha||iso(new Date()),metodo:metodo};
    if(metodo==='vt2'){var v=num(datos.vel);if(!(v>0))return {error:'Pon la velocidad en VT2 (km/h)'};t.ritmo_umbral=Math.round(3600/v);t.fc_umbral=num(datos.fc);t.datos={vel:v,fc:num(datos.fc)};}
    else if(metodo==='cooper'){var m=num(datos.metros);if(!(m>1000))return {error:'Pon los metros recorridos en 12 minutos'};t.ritmo_umbral=Math.round(ritmoHora(m/1000,720));t.vo2=Math.round((m-504.9)/44.73*10)/10;t.datos={metros:m,ritmo12:Math.round(720/(m/1000))};}
    else if(metodo==='carreras'){var b=umbralDeCarreras(runs);if(!b)return {error:'Necesito al menos una carrera hecha de 3 km y 15 min o más'};t.ritmo_umbral=Math.round(b.pace);t.datos={desde:b.fecha,km:b.km,sec:b.sec};}
    else if(metodo==='manual'){var p=parseClock(datos.ritmo);if(!(p>0))return {error:'Pon el ritmo umbral (min/km)'};t.ritmo_umbral=p;t.fc_umbral=num(datos.fc_umbral);}
    else return {error:'Método desconocido'};
    if(t.fc_umbral==null&&num(datos.fc_umbral))t.fc_umbral=num(datos.fc_umbral);
    t.fc_max=num(datos.fc_max);t.fc_rep=num(datos.fc_rep);
    if(!t.fc_umbral&&t.fc_max){t.fc_umbral=Math.round(t.fc_max*0.9);t.fc_umbral_estimada=true;}
    if(!t.vo2&&t.ritmo_umbral){t.vo2=Math.round(vo2DeUmbral(t.ritmo_umbral)*10)/10;t.vo2_estimado=true;}
    return t;
  }
  // VO2máx aproximado (Daniels): el umbral ≈ 88 % de vVO2máx
  function vo2DeUmbral(pace){var vMin=1000/(pace/60)/0.88;return -4.6+0.182258*vMin+0.000104*vMin*vMin;}

  function zonas(p){
    if(!p)return [];var u=p.ritmo_umbral,f=p.fc_umbral;
    return ZONAS.map(function(z){
      var o={z:z.z,nombre:z.nombre,color:z.color,iff:z.iff,
        paceLento:(u&&z.lento)?Math.round(u*z.lento):null,paceRapido:(u&&z.rapido)?Math.round(u*z.rapido):null,
        fcLo:(f&&z.fLo)?(Math.round(f*z.fLo)+(z.fLo===1?1:0)):null,fcHi:(f&&z.fHi)?(Math.round(f*z.fHi)-(z.fHi===1?0:1)):null};
      // textos listos para mostrar / guardar en la sesión (rápido–lento)
      o.pace=!u?'':(o.paceLento&&o.paceRapido)?(fmtRitmo(o.paceRapido)+'-'+fmtRitmo(o.paceLento)+'/km'):o.paceRapido?('>'+fmtRitmo(o.paceRapido)+'/km'):('<'+fmtRitmo(o.paceLento)+'/km');
      o.hr=!f?'':(o.fcLo&&o.fcHi)?(o.fcLo+'-'+o.fcHi+' ppm'):o.fcHi?('<'+(o.fcHi+1)+' ppm'):('>'+o.fcLo+' ppm');
      if(f&&z.z==='Z5'&&p.fc_max)o.hr=o.fcLo+'-'+Math.round(p.fc_max)+' ppm';
      return o;
    });
  }
  function zonaDeRitmo(p,pace){if(!p||!p.ritmo_umbral||!(pace>0))return null;var x=pace/p.ritmo_umbral;for(var i=0;i<ZONAS.length;i++){var z=ZONAS[i];if((z.rapido==null||x>=z.rapido)&&(z.lento==null||x<z.lento))return z.z;}return null;}

  // ── TSS de carrera ──
  function clampIF(x){return Math.max(0.4,Math.min(1.3,x));}
  function tssDe(sec,IF){return Math.round(sec/3600*IF*IF*100);}
  function tss(run,p){
    if(!run||!(run.sec>0))return {tss:0,fuente:''};
    if(run.hecha){
      if(run.tssReloj>0)return {tss:Math.round(run.tssReloj),fuente:'reloj'};
      if(p&&p.ritmo_umbral&&run.pace>0)return {tss:tssDe(run.sec,clampIF(p.ritmo_umbral/run.pace)),fuente:'ritmo'};
      if(p&&p.fc_umbral&&run.fc>0)return {tss:tssDe(run.sec,clampIF(run.fc/p.fc_umbral)),fuente:'FC'};
      if(run.rpe>0)return {tss:tssDe(run.sec,0.4+run.rpe*0.07),fuente:'RPE'};
      return {tss:0,fuente:''};
    }
    return tssPlan(run,p);
  }
  // Sesión planificada: TSS puesto a mano → ritmo previsto → zonas objetivo → RPE objetivo
  function tssPlan(run,p){
    if(run.tssPlan>0)return {tss:Math.round(run.tssPlan),fuente:'plan'};
    if(!(run.sec>0))return {tss:0,fuente:''};
    if(p&&p.ritmo_umbral&&run.pace>0)return {tss:tssDe(run.sec,clampIF(p.ritmo_umbral/run.pace)),fuente:'ritmo'};
    var zs=(run.zonas||[]).map(function(z){return ZONAS.find(function(Z){return Z.z===String(z.nombre||'').trim().toUpperCase().slice(0,2);});}).filter(Boolean);
    if(zs.length){var mx=zs.reduce(function(a,z){return Math.max(a,z.iff);},0),mn=zs.reduce(function(a,z){return Math.min(a,z.iff);},9);return {tss:tssDe(run.sec,(mx+mn)/2),fuente:'zonas'};}
    if(run.rpe>0)return {tss:tssDe(run.sec,0.4+run.rpe*0.07),fuente:'RPE'};
    return {tss:0,fuente:''};
  }
  // Estimación para el editor (minutos + ritmo «5:30» + RPE + zonas)
  function estimarTSS(o,p){
    var sec=(num(o.minutos)||0)*60,km=num(o.km)||0,pace=parseClock(o.ritmo)||(km>0&&sec>0?sec/km:0);
    return tssPlan({sec:sec,pace:pace,rpe:num(o.rpe),zonas:o.zonas||[],tssPlan:0},p);
  }

  // ── Forma / fatiga (CTL / ATL / TSB) ──
  function forma(runs,p,hoy){
    hoy=hoy||iso(new Date());var map={},hayFut=false,maxF=hoy;
    (runs||[]).forEach(function(r){
      var fut=r.fecha>=hoy&&!r.hecha;if(!r.hecha&&!fut)return; // planificada y no hecha en el pasado: 0
      var t=tss(r,p).tss;if(!(t>0))return;map[r.fecha]=(map[r.fecha]||0)+t;
      if(fut){hayFut=true;if(r.fecha>maxF&&r.fecha<=addDias(hoy,28))maxF=r.fecha;}
    });
    var fechas=Object.keys(map).filter(function(f){return f<=maxF;}).sort();
    if(!fechas.length)return {serie:[],hoy:null};
    var cC=1-Math.exp(-1/42),cA=1-Math.exp(-1/7),ctl=0,atl=0,serie=[],f=fechas[0];
    while(f<=maxF){var t2=map[f]||0;ctl+=(t2-ctl)*cC;atl+=(t2-atl)*cA;serie.push({fecha:f,tss:t2,ctl:ctl,atl:atl,tsb:ctl-atl,futuro:f>hoy});f=addDias(f,1);}
    var h=null;serie.forEach(function(x){if(x.fecha<=hoy)h=x;});
    var h7=null;serie.forEach(function(x){if(x.fecha<=addDias(hoy,-7))h7=x;});
    return {serie:serie,hoy:h,hace7:h7,conFuturo:hayFut};
  }
  function estadoForma(tsb){
    if(tsb==null)return {txt:'—',color:'var(--text-dim)'};
    if(tsb>25)return {txt:'Muy descansado (pierde forma)',color:'#3b82f6'};
    if(tsb>5)return {txt:'Fresco',color:'#16a34a'};
    if(tsb>=-10)return {txt:'Neutro',color:'#64748b'};
    if(tsb>=-30)return {txt:'Cargando (fatiga productiva)',color:'#f59e0b'};
    return {txt:'Fatiga alta',color:'#ef4444'};
  }

  // ── Predicción, mejores marcas y tendencia ──
  function predicciones(runs){
    var res=(runs||[]).filter(function(r){return r.hecha&&r.km>=2&&r.sec>=8*60;});
    if(!res.length)return null;
    function pred(km){var b=null;res.forEach(function(r){var t=r.sec*Math.pow(km/r.km,RIEGEL);if(!b||t<b.t)b={t:t,desde:r};});return b;}
    var out=[['5 km',5],['10 km',10],['Media maratón',21.0975]].map(function(x){var b=pred(x[1]);return {nombre:x[0],km:x[1],sec:b.t,pace:b.t/x[1],desde:b.desde};});
    var mejor=null;(runs||[]).forEach(function(r){if(r.hecha&&r.km>=1&&r.pace>0&&(!mejor||r.pace<mejor.pace))mejor=r;});
    var larga=null;(runs||[]).forEach(function(r){if(r.hecha&&r.km>0&&(!larga||r.km>larga.km))larga=r;});
    return {lista:out,mejor:mejor,larga:larga,basadoEn:res.length};
  }
  function tendencia(runs){
    var L=(runs||[]).filter(function(r){return r.hecha&&r.km>=2&&r.pace>0;});
    if(L.length<4)return null;
    var n=Math.min(5,Math.floor(L.length/2)),ult=L.slice(-n),ant=L.slice(-2*n,-n);
    var med=function(a,f){return a.reduce(function(s,x){return s+f(x);},0)/a.length;};
    var pu=med(ult,function(x){return x.pace;}),pa=med(ant,function(x){return x.pace;});
    var o={n:n,paceUlt:pu,paceAnt:pa,dif:pu-pa};
    var fu=ult.filter(function(x){return x.fc>0;}),fa=ant.filter(function(x){return x.fc>0;});
    if(fu.length>=2&&fa.length>=2){ // eficiencia aeróbica: metros por minuto por pulsación
      var e=function(x){return (1000/(x.pace/60))/x.fc;};
      o.efUlt=med(fu,e);o.efAnt=med(fa,e);o.efPct=(o.efUlt/o.efAnt-1)*100;
    }
    return o;
  }

  // ── Km por semana / mes / año ──
  function km(runs,hoy){
    hoy=hoy||iso(new Date());var lun=lunes(hoy),mes=hoy.slice(0,8)+'01',ano=hoy.slice(0,5)+'01-01';
    var H=(runs||[]).filter(function(r){return r.hecha&&r.km>0&&r.fecha<=hoy;});
    var suma=function(desde){return H.filter(function(r){return r.fecha>=desde;}).reduce(function(s,r){return s+r.km;},0);};
    var semanas=[];for(var i=11;i>=0;i--){var l=addDias(lun,-7*i),f=addDias(l,6);var k=0,ses=0;H.forEach(function(r){if(r.fecha>=l&&r.fecha<=f){k+=r.km;ses++;}});semanas.push({lunes:l,km:Math.round(k*10)/10,sesiones:ses});}
    var plan=(runs||[]).filter(function(r){return !r.hecha&&r.fecha>=hoy&&r.fecha<=addDias(lun,6);}).reduce(function(s,r){return s+(r.km||0);},0);
    return {semana:suma(lun),mes:suma(mes),ano:suma(ano),semanas:semanas,previstoSemana:plan,total:H.length};
  }

  // Todo junto para pintar (perfil del panel y app del atleta)
  function analisis(lista,nombre,config,hoy){
    var runs=carreras(lista,nombre),perfil=perfilDe(config,nombre),p=perfil.actual;
    return {runs:runs,perfil:perfil,p:p,zonas:zonas(p),forma:forma(runs,p,hoy),pred:predicciones(runs),tend:tendencia(runs),km:km(runs,hoy),
      tssDe:function(r){return tss(r,p);}};
  }

  root.CARRERA={ZONAS:ZONAS,METODOS:METODOS,esCarrera:esCarrera,carreras:carreras,clave:clave,perfilDe:perfilDe,calcularTest:calcularTest,
    zonas:zonas,zonaDeRitmo:zonaDeRitmo,tss:tss,estimarTSS:estimarTSS,forma:forma,estadoForma:estadoForma,predicciones:predicciones,
    tendencia:tendencia,km:km,analisis:analisis,umbralDeCarreras:umbralDeCarreras,fmtRitmo:fmtRitmo,fmtTiempo:fmtTiempo,parseClock:parseClock,durSec:durSec,ritmoSec:ritmoSec,lunes:lunes,addDias:addDias};
})(typeof window!=='undefined'?window:this);
