/* ============================================================
   METRICAS · cálculo central de indicadores de una sesión
   Lo usan el panel (index.html), la app del atleta (atleta.html) y el PDF (pdf-fichas.js),
   para que la app y el informe nunca calculen distinto.

   Reglas:
   · Programado = lo prescrito en la sesión. Realizado = lo registrado por el atleta. Nunca se mezclan.
   · Dato no registrado = null (se muestra «—» o se omite). Cero solo si de verdad es cero.
   · Cada tipo de estímulo se cuantifica con su propia unidad (kg, s, contactos, lanzamientos, m);
     NUNCA se suman unidades distintas entre sí.
   · Unilaterales: la prescripción va «por lado»; los totales cuentan los dos lados (× 2) y se indica.
   · Movilidad / vuelta a la calma: cuentan en duración, no en volumen ni en carga.
   · Carga interna (Foster et al., 2001): UA = duración REAL (min) × RPE global de sesión (CR10).
     Si falta la duración real o el RPE, no se calcula (no se estima).
   · «Carga prevista ponderada» = indicador propio de la app (carga.js): min × RPE estimado × factor de bloque.
   ============================================================ */
(function(root){
  function pv(ex,id){var p=((ex&&ex.params)||[]).find(function(q){return q&&q.id===id;});return p&&p.val!=null?String(p.val).trim():'';}
  function num(v){if(v==null)return null;var s=String(v).replace(',','.').trim();if(!s||s==='—'||s==='-')return null;var m=s.match(/-?\d+(\.\d+)?/);return m?parseFloat(m[0]):null;}
  function norm(t){return String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');}
  function grupos(db){var g=db&&db.grupos_musculares;if(typeof g==='string')g=g.split(',');return (g||[]).map(function(x){return String(x).trim();}).filter(Boolean);}
  function lista(v){if(Array.isArray(v))return v.map(String);return String(v||'').split(',').map(function(x){return x.trim();}).filter(Boolean);}
  function esUni(db){return /^s/i.test(String(db&&db.unilateral||'').trim());}
  function metros(v){var s=String(v||''),n=num(s);if(n==null)return null;return /km/i.test(s)?n*1000:n;}

  // ── Tipo de estímulo de un ejercicio (determina con qué unidad se cuantifica) ──
  function tipoEstimulo(ex,db){
    db=db||{};
    // Si el ejercicio tiene ficha científica con perfil, manda la ficha (ciencia.js)
    var CI=root.CIENCIA,fc=CI&&CI.leer(db);
    if(fc&&(fc.perfiles||[]).length){var pf=fc.perfiles[0],bl0=norm(String(ex&&ex.bloque||'').split('::')[0]);
      if(bl0==='vuelta-calma'||pf==='movilidad')return 'movilidad';
      var MAP={isometrico:'isometrico',pliometria:'pliometria',lanzamiento:'lanzamiento',resistencia:'desplazamiento',velocidad:'desplazamiento',cod:'desplazamiento',intermitente:'desplazamiento'};
      if(MAP[pf])return (MAP[pf]==='desplazamiento'&&!(pv(ex,'distancia')||pv(ex,'tiempo'))&&pv(ex,'reps'))?'dinamico':MAP[pf];
      return 'dinamico';}var bl=norm(String(ex&&ex.bloque||'').split('::')[0]),cat=norm(db.categoria),n=norm(db.nombre||(ex&&ex.id)),pat=String(db.patron||'').toUpperCase();
    var contr=norm(lista(db.tipo_contraccion).join(' '));
    if(cat==='movilidad'||pat==='MOV'||bl==='vuelta-calma'||bl==='movilidad'||/foam|estiramiento|stretch/.test(n))return 'movilidad';
    if(pv(ex,'distancia')||pv(ex,'tiempo')&&!pv(ex,'reps')||bl==='resistencia')return 'desplazamiento';
    if(/lanzamiento|throw|slam|balon medicinal/.test(n))return 'lanzamiento';
    if(bl==='pliometria'||cat==='pliometria'||/\bsalto|jump|drop|bound|pogo|hop\b|skipping/.test(n))return 'pliometria';
    if(/isometric|\biso\b|plancha|plank|copenhague|wall sit|sentadilla isometrica/.test(n)||(contr.indexOf('isom')>=0&&contr.indexOf('concentr')<0))return 'isometrico';
    if(bl==='desplazamientos')return 'desplazamiento';
    return 'dinamico';
  }

  // ── Indicadores de una sesión ──
  // ejercicios: ejercicios de la sesión (con params). registro: {datos:{rpe,duracion,ejercicios:[…]}} o null.
  // ejDB: biblioteca {id:{…}}. opts.minutosEj(ex) para la duración estimada (por defecto, la de carga.js).
  function sesion(ejercicios,registro,ejDB,opts){
    opts=opts||{};ejDB=ejDB||{};
    var C=root.CARGA||{};
    var minEj=opts.minutosEj||C.minutosEj||function(ex){var d=num(pv(ex,'duracion')),se=num(pv(ex,'series')||ex.sets)||3,de=num(pv(ex,'descanso')||ex.rest);if(de==null)de=90;return se*((d||45)+de)/60;};
    var rd=(registro&&registro.datos)||null,regEx=(rd&&rd.ejercicios)||[];
    function z(){return {series:0,reps:0,ton:null,iso:null,contactos:null,lanz:null,dist:null};}
    var P=z(),R=rd?z():null,porTipo={},filas=[];
    var durProg=0,nEj=0,nEjCarga=0,seriesProgCarga=0,seriesRealCarga=0,hechos=0;
    function add(o,k,v){if(v==null)return;o[k]=(o[k]||0)+v;}
    (ejercicios||[]).forEach(function(ex,i){
      var db=ejDB[ex.id]||{},tipo=tipoEstimulo(ex,db),uni=esUni(db),lados=uni?2:1;
      nEj++;durProg+=minEj(ex)||0;porTipo[tipo]=(porTipo[tipo]||0)+1;
      var se=num(pv(ex,'series')||ex.sets)||0,re=num(pv(ex,'reps')||ex.reps),kg=num(pv(ex,'kg')||ex.load),du=num(pv(ex,'duracion')),dist=metros(pv(ex,'distancia'));
      var fila={id:ex.id,tipo:tipo,uni:uni,prog:{series:se},real:null};
      if(tipo!=='movilidad'){
        nEjCarga++;seriesProgCarga+=se;P.series+=se;
        if(tipo==='dinamico'){if(re!=null){add(P,'reps',se*re*lados);}if(re!=null&&kg)add(P,'ton',se*re*kg*lados);}
        else if(tipo==='isometrico'){var s1=du!=null?du:(re!=null&&re>=10?re:null);if(s1!=null)add(P,'iso',se*s1*lados);}
        else if(tipo==='pliometria'){if(re!=null)add(P,'contactos',se*re*lados);}
        else if(tipo==='lanzamiento'){if(re!=null)add(P,'lanz',se*re*lados);}
        else if(tipo==='desplazamiento'){if(dist!=null)add(P,'dist',(se||1)*dist);}
      }
      // realizado
      var r=regEx[i];
      if(R&&r&&r.sets){
        var sets=r.sets.filter(function(st){return st&&(String(st.reps||'').trim()||String(st.load||'').trim()||String(st.tiempo||'').trim()||String(st.distancia||'').trim());});
        if(sets.length)hechos++;
        fila.real={series:sets.length};
        if(tipo!=='movilidad'){
          seriesRealCarga+=sets.length;R.series+=sets.length;
          sets.forEach(function(st){
            var rr=num(st.reps),kk=num(st.load),dd=metros(st.distancia);
            if(tipo==='dinamico'){if(rr!=null)add(R,'reps',rr*lados);if(rr!=null&&kk)add(R,'ton',rr*kk*lados);}
            else if(tipo==='isometrico'){var s2=du!=null?du:(rr!=null&&rr>=10?rr:null);if(s2!=null)add(R,'iso',s2*lados);}
            else if(tipo==='pliometria'){if(rr!=null)add(R,'contactos',rr*lados);}
            else if(tipo==='lanzamiento'){if(rr!=null)add(R,'lanz',rr*lados);}
            else if(tipo==='desplazamiento'){if(dd!=null)add(R,'dist',dd);else if(dist!=null)add(R,'dist',dist);}
          });
        }
      }
      filas.push(fila);
    });
    var rpe=rd?num(rd.rpe):null,durReal=rd?num(rd.duracion):null;
    var cs=C.cargaSesion?C.cargaSesion(ejercicios||[],function(ex){return tipoEstimulo(ex,ejDB[ex.id])==='movilidad';}):null;
    var out={
      ejercicios:nEj,ejerciciosCarga:nEjCarga,porTipo:porTipo,filas:filas,
      prog:{dur:Math.round(durProg)||null,series:P.series,reps:P.reps||null,ton:P.ton,iso:P.iso,contactos:P.contactos,lanz:P.lanz,dist:P.dist,
            uaPrevista:cs&&cs.ua?cs.ua:null,volRel:cs&&cs.vol?cs.vol:null},
      real:R?{dur:durReal,series:R.series,reps:R.reps||null,ton:R.ton,iso:R.iso,contactos:R.contactos,lanz:R.lanz,dist:R.dist,
            rpe:rpe,uaFoster:(durReal&&rpe)?Math.round(durReal*rpe):null,ejerciciosHechos:hechos,
            cumplimiento:seriesProgCarga?Math.round(seriesRealCarga/seriesProgCarga*100):null}:null,
      bloques:cs?cs.bloques:[]
    };
    // reparto por bloque: % series, % tiempo y % carga prevista (tres medidas distintas, no intercambiables)
    var tiempoB={};(ejercicios||[]).forEach(function(ex){var k=String(ex.bloque||'fuerza').split('::')[0]+(ex.bloqueInstancia?'::'+ex.bloqueInstancia:'');tiempoB[k]=(tiempoB[k]||0)+(minEj(ex)||0);});
    var tS=0,tT=0,tU=0;out.bloques.forEach(function(b){b.min=Math.round((tiempoB[b.key]||0)*10)/10;tS+=b.series;tT+=b.min;tU+=b.ua;});
    out.bloques.forEach(function(b){b.pctSeries=tS?Math.round(b.series/tS*100):null;b.pctTiempo=tT?Math.round(b.min/tT*100):null;b.pctCarga=tU?Math.round(b.ua/tU*100):null;});
    return out;
  }

  // Leyenda metodológica (se imprime en el informe)
  var LEYENDA=[
    ['Carga interna (UA)','Método session-RPE (Foster et al., 2001): duración real (min) × RPE global de sesión (CR10). Medición: reportada por el deportista.'],
    ['Carga prevista ponderada','Indicador propio de la app: min estimados × RPE estimado (RPE escrito, 10 - RIR o tabla %1RM–repeticiones) × factor del bloque (movilidad 0 · activación 0,5 · desplazamientos 0,7 · específico 0,8 · resto 1). Estimación metodológica, no valor fisiológico.'],
    ['Tonelaje','Suma de repeticiones × kg (variable derivada). Solo ejercicios dinámicos con carga externa registrada.'],
    ['Repeticiones dinámicas','Suma de series × repeticiones de ejercicios dinámicos. Unilaterales: ambos lados.'],
    ['Tiempo isométrico','Suma de series × segundos por contracción. Unilaterales: ambos lados.'],
    ['Contactos / lanzamientos','Suma de series × repeticiones de ejercicios pliométricos / de lanzamiento. Unilaterales: ambos lados.'],
    ['Cumplimiento','Series registradas ÷ series programadas (sin movilidad).'],
    ['Duración prevista','Estimación: series × (segundos de trabajo prescritos, o 45 s si no se indican, + descanso).']
  ];
  root.METRICAS={sesion:sesion,tipoEstimulo:tipoEstimulo,LEYENDA:LEYENDA,_num:num,_metros:metros};
  if(typeof module!=='undefined')module.exports=root.METRICAS;
})(typeof window!=='undefined'?window:globalThis);
