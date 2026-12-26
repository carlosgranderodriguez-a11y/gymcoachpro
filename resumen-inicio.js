/* ============================================================
   RESUMEN DE INICIO · app del atleta
   Lo primero que ve al entrar: kilómetros recorridos, sesiones de
   fuerza hechas y otros deportes, por semana, mes o año.
   El cálculo (RESUMEN_INICIO.calc) no toca la pantalla: se prueba
   con node tests/resumen-inicio.test.js
   ============================================================ */
(function(root){
  var RES_ID='__resist__';
  function num(v){var n=parseFloat(String(v==null?'':v).replace(',','.'));return isNaN(n)?0:n;}
  function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function f10(v){return String(v||'').slice(0,10);}
  function secs(t){if(!t)return 0;var p=String(t).trim().split(':').map(Number);if(p.some(isNaN))return 0;return p.length===3?p[0]*3600+p[1]*60+p[2]:p.length===2?p[0]*60+p[1]:p[0]*60;}
  function param(ej,k){var p=((ej&&ej.params)||[]).find(function(x){return x.id===k;});return p?p.val:'';}
  function esRes(s){return !!(s&&s.ejercicios&&s.ejercicios[0]&&s.ejercicios[0].id===RES_ID);}

  // Rango del periodo: semana (lunes-domingo), mes natural o año natural
  function rango(per,hoy){
    var d=new Date(hoy+'T12:00:00'),a,b;
    if(per==='mes'){a=new Date(d.getFullYear(),d.getMonth(),1,12);b=new Date(d.getFullYear(),d.getMonth()+1,0,12);}
    else if(per==='anio'){a=new Date(d.getFullYear(),0,1,12);b=new Date(d.getFullYear(),11,31,12);}
    else{a=new Date(d);a.setDate(a.getDate()-((a.getDay()+6)%7));b=new Date(a);b.setDate(b.getDate()+6);}
    return {desde:iso(a),hasta:iso(b)};
  }
  // Disciplina de resistencia → carrera / bici / natación / otros
  function disciplina(t){
    t=String(t||'').toLowerCase();
    if(/nata|swim|piscina/.test(t))return 'natacion';
    if(/bici|bike|cicl|rodillo|spinning/.test(t))return 'bici';
    if(/carrera|run|trail|cinta|correr|rodaje|sprint/.test(t)||!t)return 'carrera';
    return 'otros';
  }
  var NOM={carrera:'Carrera',bici:'Bici',natacion:'Natación',otros:'Otros'};

  /* D = {fuerza:[sesiones], res:[resistencia], reg:[registros], ev:[eventos]} */
  function calc(D,per,hoy){
    var R=rango(per,hoy),en=function(f){f=f10(f);return f&&f>=R.desde&&f<=R.hasta;},hastaHoy=function(f){return f10(f)<=hoy;};
    var km={total:0,sesiones:0,min:0,disc:{}};
    function suma(d,k,m){if(!(k>0)&&!(m>0))return;km.sesiones++;km.total+=k;km.min+=m;if(k>0)km.disc[d]=(km.disc[d]||0)+k;}
    // Resistencia planificada por el entrenador o traída del reloj, ya hecha
    (D.res||[]).forEach(function(r){
      if(!en(r.fecha)||!(r.duracion_real||r.distancia_real||r.rpe_real||num(r.tss_real)))return;
      suma(disciplina(r.disciplina),num(r.distancia_real),secs(r.duracion_real)/60);
    });
    // Sesiones que el atleta apunta él mismo en «Registrar»
    (D.fuerza||[]).forEach(function(s){
      if(!esRes(s)||!en(s.fecha))return;var ej=s.ejercicios[0];
      suma(({swim:'natacion',bike:'bici',run:'carrera'})[param(ej,'disc')]||'carrera',num(param(ej,'dist')),secs(param(ej,'tiempo'))/60);
    });
    km.total=Math.round(km.total*10)/10;
    km.lista=Object.keys(km.disc).map(function(d){return {id:d,nombre:NOM[d],km:Math.round(km.disc[d]*10)/10};}).sort(function(a,b){return b.km-a.km;});

    // Fuerza: cada sesión completada cuenta una vez (el servidor a veces guarda el mismo registro dos veces)
    var plan=(D.fuerza||[]).filter(function(s){return !esRes(s);}),ids={},hechas={};
    plan.forEach(function(s){ids[s.id]=s;});
    (D.reg||[]).forEach(function(r){
      if(!r||!r.completada)return;var s=ids[r.sesion_id],f=f10(r.fecha||(s&&s.fecha));
      if(!en(f))return;hechas[(r.sesion_id||r.id)+'|'+f]=1;
    });
    var nHechas=Object.keys(hechas).length;
    var previstas=plan.filter(function(s){return en(s.fecha);}).length;
    var fuerza={hechas:nHechas,previstas:Math.max(previstas,nHechas)};

    // Otros deportes: actividades que apunta (pádel, yoga…) y partidos ya jugados
    var act={},nOtros=0,minOtros=0;
    (D.ev||[]).forEach(function(e){
      if(!en(e.fecha)||!hastaHoy(e.fecha))return;var n;
      if(e.tipo==='actividad'){n=String(e.actividad||e.titulo||'Otro deporte').trim();if(/fisio|recuperaci/i.test(n))return;}
      else if(e.tipo==='partido')n='Partido';
      else return;
      var m=num(e.duracion);nOtros++;minOtros+=m;
      if(!act[n])act[n]={nombre:n,veces:0,min:0};act[n].veces++;act[n].min+=m;
    });
    var otros={total:nOtros,min:Math.round(minOtros),lista:Object.keys(act).map(function(k){return act[k];}).sort(function(a,b){return b.veces-a.veces||a.nombre.localeCompare(b.nombre);})};
    return {per:per,desde:R.desde,hasta:R.hasta,km:km,fuerza:fuerza,otros:otros};
  }

  root.RESUMEN_INICIO={calc:calc,rango:rango,disciplina:disciplina};
  if(typeof module!=='undefined')module.exports=root.RESUMEN_INICIO;
  if(typeof document==='undefined')return;

  // ── Pantalla ──
  var css='.ri{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:16px 16px 14px;margin-bottom:22px}'
    +'.ri-top{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:4px}'
    +'.ri-top b{font-size:15.5px}'
    +'.ri-seg{display:flex;background:var(--surface2);border-radius:10px;padding:3px}'
    +'.ri-seg button{border:none;background:transparent;color:var(--text-dim);font-size:12.5px;font-weight:700;padding:6px 11px;border-radius:8px;cursor:pointer;font-family:inherit}'
    +'.ri-seg button.on{background:var(--surface);color:var(--text);box-shadow:0 1px 2px rgba(0,0,0,.12)}'
    +'.ri-rng{font-size:12px;color:var(--text-dim);margin-bottom:12px}'
    +'.ri-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}'
    +'.ri-k{border:1px solid var(--border);border-radius:12px;padding:11px 10px 10px;min-width:0}'
    +'.ri-k .ic{display:flex;flex-direction:column;gap:5px;font-size:11.5px;font-weight:700;color:var(--text-dim);line-height:1.2;white-space:nowrap}'
    +'.ri-k .ic svg{flex-shrink:0;color:var(--accent-ink)}'
    +'.ri-k .v{font-size:26px;font-weight:800;line-height:1.1;margin:8px 0 2px;letter-spacing:-.4px}'
    +'.ri-k .v small{font-size:13px;font-weight:700;color:var(--text-dim);margin-left:3px;letter-spacing:0}'
    +'.ri-k .s{font-size:11.5px;color:var(--text-dim);line-height:1.35}.ri-k .s span{display:block;white-space:nowrap}'
    +'.ri-k .ic svg{width:30px;height:30px;padding:6px;border-radius:9px;box-sizing:border-box}'
    +'.ri-k.k1{background:var(--ce-hero);border-color:transparent;color:#fff}.ri-k.k1 .ic,.ri-k.k1 .s{color:rgba(255,255,255,.82)}.ri-k.k1 .v small{color:var(--accent)}.ri-k.k1 .ic svg{background:var(--accent);color:#122417}'
    +'.ri-k.k2{background:var(--ce-soft);border-color:var(--ce-soft-b)}.ri-k.k2 .v{color:var(--accent-ink)}.ri-k.k2 .ic svg{background:var(--accent-ink);color:var(--surface)}'
    +'.ri-k.k3{background:var(--accent);border-color:transparent;color:#122417}.ri-k.k3 .ic,.ri-k.k3 .s{color:rgba(18,36,23,.78)}.ri-k.k3 .ic svg{background:#122417;color:var(--accent)}'
    +'.ri-det{margin-top:10px;display:flex;flex-wrap:wrap;gap:6px}'
    +'.ri-chip{font-size:12px;border:1px solid var(--ce-soft-b);background:var(--ce-soft);border-radius:999px;padding:4px 10px;color:var(--text-dim)}.ri-chip b{color:var(--accent-ink);font-weight:700}'
    +'@media(max-width:360px){.ri-k .v{font-size:21px}.ri-k .v small{font-size:11px}.ri-k{padding:10px 7px}.ri-k .ic{font-size:10px;letter-spacing:-.2px}.ri-k .s{font-size:10.5px}.ri{padding:14px 12px}.ri-top b{white-space:nowrap}.ri-seg button{padding:6px 8px}}';
  var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

  var PER='semana';try{PER=localStorage.getItem('gc_resumen_per')||'semana';}catch(e){}
  if(['semana','mes','anio'].indexOf(PER)<0)PER='semana';
  function esc(t){return String(t==null?'':t).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function nf(v){return (Math.round((v||0)*10)/10).toLocaleString('es-ES');}
  function dur(min){min=Math.round(min||0);if(!min)return '';var h=Math.floor(min/60),m=min%60;return h?(h+' h'+(m?' '+m+' min':'')):(m+' min');}
  function ico(n){return root.ui?root.ui(n,18):'';}

  root.resumenInicioPeriodo=function(p){PER=p;try{localStorage.setItem('gc_resumen_per',p);}catch(e){}root.resumenInicioRender();};
  root.resumenInicioRender=function(){
    var el=document.getElementById('ri-card');if(!el)return;
    var hoy=root.fechaLocalISO();
    var R=calc({fuerza:root.FUERZA_SESIONES||[],res:root.RES_SESIONES||[],reg:root.REGISTROS||[],ev:root.EVENTOS||[]},PER,hoy);
    var f=function(x,o){return new Date(x+'T12:00:00').toLocaleDateString('es-ES',o);};
    var rng=PER==='semana'?f(R.desde,{day:'numeric',month:'short'})+' – '+f(R.hasta,{day:'numeric',month:'short'})
      :PER==='mes'?f(R.desde,{month:'long',year:'numeric'}):'Año '+R.desde.slice(0,4);
    var seg=[['semana','Semana'],['mes','Mes'],['anio','Año']].map(function(x){return '<button class="'+(PER===x[0]?'on':'')+'" onclick="resumenInicioPeriodo(\''+x[0]+'\')">'+x[1]+'</button>';}).join('');
    var K=R.km,F=R.fuerza,O=R.otros;
    var sKm=K.sesiones?(K.sesiones+(K.sesiones===1?' sesión':' sesiones')+(K.min?'<span>'+dur(K.min)+'</span>':'')):'Sin sesiones todavía';
    var sF=F.previstas?('de '+F.previstas+(F.previstas===1?' planificada':' planificadas')):'Sin sesiones planificadas';
    var sO=O.total?(dur(O.min)||(O.total===1?'actividad':'actividades')):'Nada apuntado';
    var h='<div class="ri"><div class="ri-top"><b>Mi resumen</b><div class="ri-seg">'+seg+'</div></div><div class="ri-rng">'+esc(rng)+'</div>'
      +'<div class="ri-grid">'
      +'<div class="ri-k k1"><div class="ic">'+ico('carrera')+'Kilómetros</div><div class="v">'+nf(K.total)+'<small>km</small></div><div class="s">'+sKm+'</div></div>'
      +'<div class="ri-k k2"><div class="ic">'+ico('fuerza')+'Fuerza</div><div class="v">'+F.hechas+'</div><div class="s">'+sF+'</div></div>'
      +'<div class="ri-k k3"><div class="ic">'+ico('actividad')+'Otros deportes</div><div class="v">'+O.total+'</div><div class="s">'+sO+'</div></div>'
      +'</div>';
    var chips=[];
    if(K.lista.length>1||(K.lista[0]&&K.lista[0].id!=='carrera'))K.lista.forEach(function(d){chips.push('<span class="ri-chip">'+esc(d.nombre)+' <b>'+nf(d.km)+' km</b></span>');});
    O.lista.forEach(function(a){chips.push('<span class="ri-chip">'+esc(a.nombre)+' <b>'+(a.veces>1?'×'+a.veces:(dur(a.min)||'×1'))+'</b></span>');});
    if(chips.length)h+='<div class="ri-det">'+chips.join('')+'</div>';
    el.innerHTML=h+'</div>';
  };
})(typeof window!=='undefined'?window:globalThis);
