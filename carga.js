/* ============================================================
   CARGA · kg de trabajo a partir de reps + RIR y del máximo del atleta
   Lo usan index.html (planificador, editor de sesiones) y atleta.html.

   % del máximo (1RM) = tabla RTS (RPE = 10 − RIR): con N reps y R repeticiones
   en reserva se usa la fila de N+R reps al fallo.
   Máximo: el vigente de la pestaña Máximos (config «rm::Nombre»); si no hay,
   se estima con las series registradas (Epley, series de 1 a 12 reps).
   ============================================================ */
(function(root){
  //            reps al fallo:  1    2    3    4    5    6    7    8    9   10   11   12   13   14   15   16   17   18   19   20
  var PCT=[null,100,95.5,92.2,89.2,86.3,83.7,81.1,78.6,76.2,73.9,70.7,68.0,65.3,62.6,59.9,57.4,55.0,52.7,50.6,48.6];
  function norm(s){return String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\s+/g,' ').trim();}
  // «8» · «6-8» (se toma el alto: más reps → menos kg) · «8 c/lado» · «2,5»
  function numReps(v){var m=String(v==null?'':v).replace(',','.').match(/\d+(\.\d+)?/g);if(!m)return null;return Math.max.apply(null,m.map(Number));}
  // RIR «2» · «2-3» (se toma la media)
  function numRir(v){var m=String(v==null?'':v).replace(',','.').match(/\d+(\.\d+)?/g);if(!m)return null;var a=m.map(Number);return a.reduce(function(x,y){return x+y;},0)/a.length;}
  function serie(v,i){var a=String(v==null?'':v).split('/').map(function(x){return x.trim();}).filter(function(x){return x!=='';});if(!a.length)return '';return a[Math.min(i,a.length-1)];}
  function pv(ex,id){var p=((ex&&ex.params)||[]).find(function(q){return q.id===id;});return p?String(p.val==null?'':p.val):'';}
  // cualquier parámetro de «dificultad» creado en Ajustes (p. ej. _dificultad_de_la_carga) cuenta como % de dificultad
  function esDif(id){return id==='pct_dif'||/dificultad/i.test(String(id||''));}
  function pvDif(ex){var p=((ex&&ex.params)||[]).find(function(q){return esDif(q.id)&&String(q.val==null?'':q.val).trim()!=='';});return p?String(p.val):'';}

  function pct(reps,rir){
    var r=numReps(reps),q=numRir(rir);
    if(!(r>0)||q==null||q<0)return null;
    var t=r+q;if(t<1||t>20)return null;
    var lo=Math.floor(t),hi=Math.ceil(t),p=lo===hi?PCT[lo]:PCT[lo]+(PCT[hi]-PCT[lo])*(t-lo);
    return Math.round(p); // % entero: 73,9 → 74
  }
  function redondea(kg){return Math.round(kg*2)/2;} // al medio kilo
  function epley(kg,reps){return (kg>0&&reps>0&&reps<=12)?kg*(1+reps/30):0;}


  // ── EJERCICIOS SIN CARGA EXTERNA (criterio de Carlos, 21 dic 2026) ──
  // Movilidad / estiramientos nunca llevan kg. Peso corporal (push up, planchas, puentes, dead bug…),
  // activación, core, desplazamientos y pliometría tampoco, salvo que el ejercicio use material con carga
  // (mancuerna, barra, kettlebell, landmine, polea, máquina, balón medicinal, chaleco, trineo…).
  var MAT_CARGA=/mancuerna|barra|kettlebell|pesa rusa|landmine|polea|m[aá]quina|bal[oó]n medicinal|chaleco|lastr|disco|trineo|saco|iso-?inercial|sandbag/;
  var NOM_CARGA=/mancuerna|dumb+b?ell|kettlebell|barra|landmine|polea|chaleco|lastr|disco|trineo|goblet|press|remo|row|tracci|snatch|swing|clean|curl/;
  var NOM_SIN_CARGA=/push ?-?ups?|flexi[oó]n|flexiones|plancha|plank|dead ?bug|bird ?dog|sin peso|n[oó]rdico|nordic|wall drill|lateral walk|estiramiento|stretch|foam roll|movilidad|mobility|cars\b/;
  function sinKg(db){
    if(!db)return false;
    var cat=norm(db.categoria),pt=String(db.patron||'').toUpperCase(),nom=norm(db.nombre);
    var mat=(Array.isArray(db.material)?db.material:String(db.material||'').split(/[|,]/)).map(norm).filter(Boolean);
    if(cat==='movilidad'||cat.indexOf('estiramiento')>=0||pt==='MOV'||pt==='MO')return true;
    if(/cardio|resistencia|campo/.test(cat))return false; // cardio y campo no usan kg de todas formas
    var matCarga=mat.some(function(m){return MAT_CARGA.test(m);});
    if(!matCarga&&/remo invertido|trx|suspension/.test(nom+' '+mat.join(' ')))return true;
    // banda elástica / goma / miniband / tubing sin otro material con carga: la resistencia es la banda, no kg
    if(!matCarga&&/banda|goma|miniband|mini band|tubing|band(ed)?\b/.test(nom+' '+mat.join(' '))&&!/mancuerna|dumb+b?ell|kettlebell|barra|landmine|polea|disco|chaleco|lastr|trineo/.test(nom))return true;
    if(matCarga||NOM_CARGA.test(nom))return false;
    if(NOM_SIN_CARGA.test(nom))return true;
    if(/activacion|core|desplazamiento|pliometria/.test(cat))return true;
    if(mat.length&&mat.every(function(m){return /peso corporal|banda|goma|miniband|mini banda|fitball|trx|suspension|bosu|cajon|banco|valla|cono|slide/.test(m);}))return true;
    return false;
  }

  // máximo del atleta en el ejercicio → {kg, estimado, origen}
  function rm(ctx,exId){
    var cfg=ctx.config||{},nombre=norm(ctx.nombre),fecha=ctx.fecha||'9999-12-31';
    var key=Object.keys(cfg).find(function(k){return k.indexOf('rm::')===0&&norm(k.slice(4))===nombre;});
    var h=((key&&cfg[key]&&cfg[key][exId])||[]).filter(function(x){return x&&x.kg>0;}).slice().sort(function(a,b){return String(a.f).localeCompare(String(b.f));});
    if(h.length){
      var v=null;h.forEach(function(x){if(!x.f||x.f<=fecha)v=x;});if(!v)v=h[h.length-1];
      return {kg:Number(v.kg),estimado:v.t==='est',origen:'maximo',fecha:v.f};
    }
    // estimación con las últimas sesiones registradas de ese ejercicio
    var regs=(ctx.registros||[]).filter(function(r){return r&&r.datos&&r.datos.ejercicios&&(!r.fecha||r.fecha<=fecha);})
      .sort(function(a,b){return String(b.fecha||'').localeCompare(String(a.fecha||''));});
    var best=0,usadas=0,fEst='';
    for(var i=0;i<regs.length&&usadas<3;i++){
      var hay=false;
      regs[i].datos.ejercicios.forEach(function(er){
        if(!er||er.id!==exId)return;
        (er.sets||[]).forEach(function(st){var e=epley(parseFloat(String(st.load||'').replace(',','.'))||0,parseInt(st.reps,10)||0);if(e>0){hay=true;if(e>best){best=e;fEst=regs[i].fecha;}}});
      });
      if(hay)usadas++;
    }
    return best>0?{kg:Math.round(best*10)/10,estimado:true,origen:'series',fecha:fEst}:null;
  }

  // ejercicio → una fila por serie con %, kg y RIR. El % sale de reps + RIR o, si no hay RIR, del
  // «% de dificultad» que pone el entrenador (pct_rm / pct_dif). Los kg puestos a mano mandan.
  // ── DIFICULTAD DE LA CARGA (criterio de Carlos, 13 dic 2026) ──
  // La dificultad es el % del máximo del atleta PARA ESAS MISMAS REPETICIONES (90 % a 10 reps = 90 % de lo
  // máximo que mueve a 10 reps), no un % del 1RM. RIR = reps × (100 − dificultad) / 100, redondeado
  // (90 % a 10 reps → RIR 1). Al atleta se le propone una gama de ±2,5 % alrededor de ese peso.
  var GAMA=2.5;
  function fallo(n){n=Math.round(n);if(!(n>=1))n=1;if(n>20)n=20;return PCT[n];}           // % del 1RM que es su máximo a n reps
  function rirDe(reps,dif){var r=numReps(reps),d=numPct(dif);if(!(r>0)||d==null)return null;return Math.max(0,Math.round(r*(100-d)/100));}
  function difDe(reps,rir){var r=numReps(reps),q=numRir(rir);if(!(r>0)||q==null||q<0)return null;return Math.max(1,Math.min(100,Math.round(100-q*100/r)));}
  function numPct(v){var m=String(v==null?'':v).replace(',','.').match(/\d+(\.\d+)?/);if(!m)return null;var x=parseFloat(m[0]);return (x>0&&x<=110)?x:null;}
  // Serie → {dif (% del máximo a esas reps), rir, pct (equivalente en % del 1RM, para volumen e intensidad)}
  function difSerie(repsV,rirV,difV,i){
    var reps=serie(repsV,i),d=numPct(serie(difV,i)),q=serie(rirV,i);
    if(d==null&&String(q).trim()!=='')d=difDe(reps,q);
    if(d==null)return null;
    var r=String(q).trim()!==''?q:rirDe(reps,d),n=numReps(reps)||1;
    return {reps:reps,dif:d,rir:r==null?'':String(r),pct:Math.round(d*fallo(n)/100*10)/10,n:n};
  }
  function catalogo(ctx){return (ctx&&ctx.ejercicios)||(root.DB&&root.DB.ejercicios)||root.EJERCICIOS_DB||null;}
  function exSinKg(ex,ctx){var c=catalogo(ctx);return !!(c&&ex&&sinKg(c[ex.id]));}
  function calc(ex,ctx){
    if(exSinKg(ex,ctx))return null; // movilidad / peso corporal: nunca se calculan kg
    var rirV=pv(ex,'rir'),difV=pv(ex,'pct_rm')||pvDif(ex),conDif=String(difV).trim()!=='';
    if(!conDif&&String(rirV).trim()==='')return null;
    var repsV=pv(ex,'reps')||(ex&&ex.reps)||'',n=parseInt(pv(ex,'series')||(ex&&ex.sets),10)||Math.max(1,String(repsV).split('/').length,String(difV).split('/').length);
    n=Math.min(n,20);
    var m=ctx&&ctx.nombre?rm(ctx,ex.id):null,kgMano=pv(ex,'kg'),series=[];
    for(var i=0;i<n;i++){
      var d=difSerie(repsV,rirV,difV,i),km=serie(kgMano,i);
      if(!d){series.push({reps:serie(repsV,i),rir:serie(rirV,i),dif:null,pct:null,kg:null,kgMin:null,kgMax:null,nrm:null,kgMano:km});continue;}
      var nrm=m?m.kg*fallo(d.n)/100:null; // máximo del atleta a esas reps
      series.push({reps:d.reps,rir:d.rir,dif:d.dif,pct:d.pct,nrm:nrm!=null?redondea(nrm):null,
        kg:nrm!=null?redondea(nrm*d.dif/100):null,kgMin:nrm!=null?redondea(nrm*Math.max(1,d.dif-GAMA)/100):null,kgMax:nrm!=null?redondea(nrm*Math.min(100,d.dif+GAMA)/100):null,kgMano:km});
    }
    return {rm:m,series:series,origen:conDif?'pct':'rir'};
  }
  // «62,5» o «60/62,5/65» (mismo formato que el resto de parámetros por serie)
  function juntar(arr){var a=arr.map(function(x){return x==null?'':String(x).replace('.',',');});if(a.every(function(x){return x===a[0];}))return a[0]||'';return a.join('/');}

  // ── FÓRMULA DE CARGA DE LA SESIÓN (acordada con Carlos, dic 2026) ──
  // Carga del bloque (UA) = minutos × RPE del bloque × factor del tipo de bloque
  //  · RPE de cada ejercicio: el escrito a mano manda; si no, 10 − RIR; si no, se saca de % del máximo + reps
  //    (tabla RTS: reps al fallo con ese % − reps hechas = RIR).
  //  · Factor por tipo de bloque (movilidad no cuenta).
  // Volumen relativo (solo fuerza/potencia): series × reps × % del máximo / 100.
  var FACTOR_BLOQUE={'vuelta-calma':0,movilidad:0,activacion:0.5,desplazamientos:0.7,especifico:0.8,campo:1,fuerza:1,potencia:1,pliometria:1,'pot-resistida':1,resistencia:1};
  function factorBloque(tipo){tipo=String(tipo||'').split('::')[0];return FACTOR_BLOQUE.hasOwnProperty(tipo)?FACTOR_BLOQUE[tipo]:1;}
  // % del máximo → repeticiones al fallo (inverso de la tabla)
  function repsAlFallo(p){if(!(p>0))return null;if(p>=100)return 1;for(var r=1;r<20;r++){if(p<=PCT[r]&&p>=PCT[r+1])return r+(PCT[r]-p)/(PCT[r]-PCT[r+1]);}return 20;}
  // % del 1RM equivalente (para volumen relativo e intensidad): dificultad × máximo a esas reps
  function pctEj(ex){
    var d=difSerie(pv(ex,'reps')||(ex&&ex.reps)||'',pv(ex,'rir'),pv(ex,'pct_rm')||pvDif(ex),0);
    return d?d.pct:null;
  }
  function rpeEjercicio(ex){
    var r=parseFloat(String(pv(ex,'rpe')).replace(',','.'));if(r>0)return Math.min(10,r);
    var q=numRir(pv(ex,'rir'));if(q!=null)return Math.max(1,Math.min(10,10-q));
    // solo dificultad: RIR = reps × (100 − dificultad) / 100 → RPE = 10 − RIR (mínimo 5: se ejecuta a máxima intención)
    var d=difSerie(pv(ex,'reps')||(ex&&ex.reps)||'','',pv(ex,'pct_rm')||pvDif(ex),0);
    if(d&&d.rir!==''){return Math.max(5,Math.min(10,10-Number(d.rir)));}
    return null;
  }
  function volumenRelativo(ex){
    var p=pctEj(ex),se=parseInt(pv(ex,'series')||(ex&&ex.sets),10)||0,re=numReps(pv(ex,'reps')||(ex&&ex.reps))||0;
    return (p&&se&&re)?se*re*p/100:0;
  }
  // Minutos estimados de un ejercicio (igual que el panel): duración, o series × (45 s + descanso)
  // «duracion» es Duración(s) por serie (no minutos totales): min = series × (trabajo + descanso) / 60
  // «tiempo» (tareas de campo y cardio): «4 min» · «4» (min) · «90 s» · «1:30» — por serie
  function segTiempo(v){v=String(v==null?'':v).trim().toLowerCase().replace(',','.');if(!v)return 0;if(/^\d+(\.\d+)?\s*s(eg)?$/.test(v))return parseFloat(v);if(/^\d+(\.\d+)?\s*(min|')?$/.test(v))return parseFloat(v)*60;var q=v.split(':').map(Number);if(q.some(isNaN))return 0;if(q.length===2)return q[0]*60+q[1];if(q.length===3)return q[0]*3600+q[1]*60+q[2];return 0;}
  function minutosEj(ex){var se=parseInt(pv(ex,'series')||(ex&&ex.sets),10)||3,de=parseInt(pv(ex,'descanso')||(ex&&ex.rest),10);if(!(de>=0))de=90;if(/min/i.test(pv(ex,'descanso')))de*=60;var d=parseInt(pv(ex,'duracion'),10);if(!(d>0)){var t=segTiempo(serie(pv(ex,'tiempo'),0));if(t>0){if(!(parseInt(pv(ex,'descanso'),10)>=0))de=0;d=t;}}return se*((d>0?d:45)+de)/60;}
  // Carga prevista de una sesión: {ua, vol, series, bloques:[{key,tipo,ua,series,ej}]}. esMov(ex) → true si es movilidad (no cuenta)
  // ── CARGA DE ALTA VELOCIDAD (tareas de campo, dic 2026) ──
  // UA extra = metros HSR (>19,8 km/h) × peso HSR + metros sprint (>25 km/h) × peso sprint.
  // Pesos por defecto 0,2 y 0,5 UA/m; los manda la app de fútbol (config «carga_alta_vel»).
  var ALTA_VEL={hsr:0.2,sprint:0.5};
  function setAltaVel(o){if(!o||typeof o!=='object')return;var h=parseFloat(o.hsr),s=parseFloat(o.sprint);if(h>=0)ALTA_VEL.hsr=h;if(s>=0)ALTA_VEL.sprint=s;}
  function metrosPar(v){var m=String(v==null?'':v).replace(',','.').match(/\d+(\.\d+)?/);return m?parseFloat(m[0]):0;}
  function uaAltaVel(ex){return metrosPar(pv(ex,'hsr'))*ALTA_VEL.hsr+metrosPar(pv(ex,'sprint'))*ALTA_VEL.sprint;}
  function uaAltaVelLista(ejs,esMov){return (ejs||[]).reduce(function(a,ex){return a+((esMov&&esMov(ex))?0:uaAltaVel(ex));},0);}
  function cargaSesion(ejercicios,esMov){
    var map={},orden=[],out={ua:0,vol:0,series:0,bloques:[]};
    (ejercicios||[]).forEach(function(ex){
      var tipo=String(ex.bloque||'fuerza').split('::')[0],key=tipo+(ex.bloqueInstancia?'::'+ex.bloqueInstancia:'');
      if(!map[key]){map[key]={key:key,tipo:tipo,nombre:ex.bloqueNombre||'',ua:0,series:0,ej:0,conIntensidad:false};orden.push(key);}
      var b=map[key];b.ej++;var se=parseInt(pv(ex,'series')||(ex&&ex.sets),10)||0;b.series+=se;out.series+=se;
      if(esMov&&esMov(ex))return;
      var f=factorBloque(tipo),rpe=rpeEjercicio(ex);
      if(rpe&&f>0){b.ua+=minutosEj(ex)*rpe*f;b.conIntensidad=true;}
      var av=uaAltaVel(ex);if(av>0){b.ua+=av;b.conIntensidad=true;}
      if(f>0)out.vol+=volumenRelativo(ex);
    });
    orden.forEach(function(k){var b=map[k];b.ua=Math.round(b.ua);out.ua+=b.ua;out.bloques.push(b);});
    out.vol=Math.round(out.vol*10)/10;return out;
  }
  root.CARGA={sinKg:sinKg,exSinKg:exSinKg,esDif:esDif,pct:pct,rirDe:rirDe,difDe:difDe,fallo:fallo,GAMA:GAMA,rm:rm,calc:calc,juntar:juntar,numReps:numReps,numRir:numRir,factorBloque:factorBloque,FACTOR_BLOQUE:FACTOR_BLOQUE,rpeEjercicio:rpeEjercicio,volumenRelativo:volumenRelativo,repsAlFallo:repsAlFallo,pctEj:pctEj,minutosEj:minutosEj,cargaSesion:cargaSesion,ALTA_VEL:ALTA_VEL,setAltaVel:setAltaVel,uaAltaVel:uaAltaVel,uaAltaVelLista:uaAltaVelLista};
  if(typeof module!=='undefined')module.exports=root.CARGA;
})(typeof window!=='undefined'?window:this);
