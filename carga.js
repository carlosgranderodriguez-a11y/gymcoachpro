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
  function numPct(v){var m=String(v==null?'':v).replace(',','.').match(/\d+(\.\d+)?/);if(!m)return null;var x=parseFloat(m[0]);return (x>0&&x<=110)?x:null;}
  function calc(ex,ctx){
    var rirV=pv(ex,'rir'),pctV=pv(ex,'pct_rm')||pvDif(ex),conRir=String(rirV).trim()!=='';
    if(!conRir&&String(pctV).trim()==='')return null;
    var repsV=pv(ex,'reps')||(ex&&ex.reps)||'',n=parseInt(pv(ex,'series')||(ex&&ex.sets),10)||Math.max(1,String(repsV).split('/').length,String(pctV).split('/').length);
    n=Math.min(n,20);
    var m=ctx&&ctx.nombre?rm(ctx,ex.id):null,kgMano=pv(ex,'kg'),series=[];
    for(var i=0;i<n;i++){
      var p=conRir?pct(serie(repsV,i),serie(rirV,i)):numPct(serie(pctV,i)),km=serie(kgMano,i);
      series.push({reps:serie(repsV,i),rir:conRir?serie(rirV,i):'',pct:p,kg:(m&&p!=null)?redondea(m.kg*p/100):null,kgMano:km});
    }
    return {rm:m,series:series,origen:conRir?'rir':'pct'};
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
  function pctEj(ex){
    var rirV=pv(ex,'rir'),repsV=pv(ex,'reps')||(ex&&ex.reps)||'';
    if(String(rirV).trim()!==''){var q=pct(repsV,rirV);if(q)return q;}
    return numPct(pv(ex,'pct_rm')||pvDif(ex));
  }
  function rpeEjercicio(ex){
    var r=parseFloat(String(pv(ex,'rpe')).replace(',','.'));if(r>0)return Math.min(10,r);
    var q=numRir(pv(ex,'rir'));if(q!=null)return Math.max(1,Math.min(10,10-q));
    var p=pctEj(ex),reps=numReps(pv(ex,'reps')||(ex&&ex.reps));
    // con cargas ligeras y pocas reps (potencia) la tabla daría RPE muy bajos: mínimo 5, porque se ejecuta a máxima intención
    if(p&&reps){var f=repsAlFallo(p);if(f!=null){var rir=Math.max(0,f-reps);return Math.max(5,Math.min(10,Math.round((10-rir)*10)/10));}}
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
  function cargaSesion(ejercicios,esMov){
    var map={},orden=[],out={ua:0,vol:0,series:0,bloques:[]};
    (ejercicios||[]).forEach(function(ex){
      var tipo=String(ex.bloque||'fuerza').split('::')[0],key=tipo+(ex.bloqueInstancia?'::'+ex.bloqueInstancia:'');
      if(!map[key]){map[key]={key:key,tipo:tipo,nombre:ex.bloqueNombre||'',ua:0,series:0,ej:0,conIntensidad:false};orden.push(key);}
      var b=map[key];b.ej++;var se=parseInt(pv(ex,'series')||(ex&&ex.sets),10)||0;b.series+=se;out.series+=se;
      if(esMov&&esMov(ex))return;
      var f=factorBloque(tipo),rpe=rpeEjercicio(ex);
      if(rpe&&f>0){b.ua+=minutosEj(ex)*rpe*f;b.conIntensidad=true;}
      if(f>0)out.vol+=volumenRelativo(ex);
    });
    orden.forEach(function(k){var b=map[k];b.ua=Math.round(b.ua);out.ua+=b.ua;out.bloques.push(b);});
    out.vol=Math.round(out.vol*10)/10;return out;
  }
  root.CARGA={esDif:esDif,pct:pct,rm:rm,calc:calc,juntar:juntar,numReps:numReps,numRir:numRir,factorBloque:factorBloque,FACTOR_BLOQUE:FACTOR_BLOQUE,rpeEjercicio:rpeEjercicio,volumenRelativo:volumenRelativo,repsAlFallo:repsAlFallo,pctEj:pctEj,minutosEj:minutosEj,cargaSesion:cargaSesion};
  if(typeof module!=='undefined')module.exports=root.CARGA;
})(typeof window!=='undefined'?window:this);
