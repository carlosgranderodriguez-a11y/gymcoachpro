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
  // Día en que se hizo: el planificado si se registró esa misma semana (da igual apuntarla un día tarde);
  // si se hizo en otra semana distinta de la planificada, manda el día en que se registró
  function lunesDe(f){var d=new Date(f+'T12:00:00');d.setDate(d.getDate()-((d.getDay()+6)%7));return iso(d);}
  function diaHecho(r,s){
    var p=f10((r&&r.fecha)||(s&&s.fecha)),t=r&&r.timestamp?new Date(r.timestamp):null,g=t&&!isNaN(t)?iso(t):'';
    if(!g)return p;if(!p)return g;
    return lunesDe(p)===lunesDe(g)?p:g;
  }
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
  function porFecha(a,b){return String(b.fecha).localeCompare(String(a.fecha));}
  var NOM={carrera:'Carrera',bici:'Bici',natacion:'Natación',otros:'Otros'};

  /* D = {fuerza:[sesiones], res:[resistencia], reg:[registros], ev:[eventos]} */
  function calc(D,per,hoy){
    var R=rango(per,hoy),en=function(f){f=f10(f);return f&&f>=R.desde&&f<=R.hasta;},hastaHoy=function(f){return f10(f)<=hoy;};
    var km={total:0,sesiones:0,min:0,disc:{},items:[]};
    function suma(d,k,m,it){if(!(k>0)&&!(m>0))return;km.sesiones++;km.total+=k;km.min+=m;if(k>0)km.disc[d]=(km.disc[d]||0)+k;it.disc=d;it.km=Math.round(k*100)/100;it.min=Math.round(m);km.items.push(it);}
    // Resistencia planificada por el entrenador o traída del reloj, ya hecha
    (D.res||[]).forEach(function(r){
      if(!en(r.fecha)||!(r.duracion_real||r.distancia_real||r.rpe_real||num(r.tss_real)))return;
      suma(disciplina(r.disciplina),num(r.distancia_real),secs(r.duracion_real)/60,{kind:'resistencia',id:r.id,fecha:f10(r.fecha),nombre:r.nombre||r.disciplina||'Resistencia',rpe:num(r.rpe_real)});
    });
    // Sesiones que el atleta apunta él mismo en «Registrar»
    (D.fuerza||[]).forEach(function(s){
      if(!esRes(s)||!en(s.fecha))return;var ej=s.ejercicios[0];
      var dd=({swim:'natacion',bike:'bici',run:'carrera'})[param(ej,'disc')]||'carrera';
      suma(dd,num(param(ej,'dist')),secs(param(ej,'tiempo'))/60,{kind:'propia',id:s.id,fecha:f10(s.fecha),nombre:s.nombre||NOM[dd],rpe:num(param(ej,'rpeFis'))});
    });
    km.total=Math.round(km.total*10)/10;km.items.sort(porFecha);
    km.lista=Object.keys(km.disc).map(function(d){return {id:d,nombre:NOM[d],km:Math.round(km.disc[d]*10)/10};}).sort(function(a,b){return b.km-a.km;});

    // Fuerza: cuenta en el día en que se hizo (no en el que estaba planificada) y cada sesión una sola vez
    // (el servidor a veces guarda el mismo registro dos veces)
    var plan=(D.fuerza||[]).filter(function(s){return !esRes(s);}),ids={},hechas={};
    plan.forEach(function(s){ids[s.id]=s;});
    (D.reg||[]).forEach(function(r){
      if(!r||!r.completada)return;var s=ids[r.sesion_id],f=diaHecho(r,s);
      if(!en(f))return;var d=r.datos||{};
      var k=(r.sesion_id||r.id)+'|'+f;if(hechas[k]&&(hechas[k].rpe||hechas[k].min))return;
      hechas[k]={id:r.sesion_id,existe:!!s,fecha:f,nombre:(s&&s.nombre)||'Sesión de fuerza',rpe:num(d.rpe),min:num(d.duracion),planificada:f10(s&&s.fecha)};
    });
    var itemsF=Object.keys(hechas).map(function(k){return hechas[k];}).sort(porFecha),nHechas=itemsF.length;
    var previstas=plan.filter(function(s){return en(s.fecha);}).length;
    var fuerza={hechas:nHechas,previstas:Math.max(previstas,nHechas),items:itemsF};

    // Otros deportes: actividades que apunta (pádel, yoga…) y partidos ya jugados
    var act={},nOtros=0,minOtros=0,itemsO=[];
    (D.ev||[]).forEach(function(e){
      if(!en(e.fecha)||!hastaHoy(e.fecha))return;var n;
      if(e.tipo==='actividad'){n=String(e.actividad||e.titulo||'Otro deporte').trim();if(/fisio|recuperaci/i.test(n))return;}
      else if(e.tipo==='partido')n='Partido';
      else return;
      var m=num(e.duracion);nOtros++;minOtros+=m;itemsO.push({id:e.id,tipo:e.tipo,fecha:f10(e.fecha),nombre:e.tipo==='partido'?(e.titulo||'Partido'):n,min:Math.round(m),rpe:num(e.rpe)});
      if(!act[n])act[n]={nombre:n,veces:0,min:0};act[n].veces++;act[n].min+=m;
    });
    var otros={total:nOtros,min:Math.round(minOtros),items:itemsO.sort(porFecha),lista:Object.keys(act).map(function(k){return act[k];}).sort(function(a,b){return b.veces-a.veces||a.nombre.localeCompare(b.nombre);})};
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
    +'.ri-k{border:1px solid var(--border);border-radius:12px;padding:11px 10px 10px;min-width:0;cursor:pointer;position:relative;-webkit-tap-highlight-color:transparent}.ri-k:active{transform:scale(.98)}'
    +'.ri-k .go{position:absolute;top:9px;right:10px;font-size:19px;line-height:1;opacity:.6}'
    +'.rh-tot{font-size:14px;color:var(--text-dim);margin:2px 0 14px}.rh-tot b{color:var(--text)}'
    +'.rh-list{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:0 16px;margin-bottom:26px}'
    +'.rh-row{display:flex;align-items:center;gap:12px;padding:14px 0;border-top:1px solid var(--border)}.rh-row:first-child{border-top:none}.rh-row.clic{cursor:pointer}'
    +'.rh-d{width:46px;flex-shrink:0;text-align:center;line-height:1.1}.rh-d b{display:block;font-size:19px;font-weight:800}.rh-d span{font-size:10.5px;font-weight:800;color:var(--accent-ink);text-transform:uppercase;letter-spacing:.4px}'
    +'.rh-m{flex:1;min-width:0}.rh-m b{display:block;font-size:14.5px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rh-m span{font-size:12.5px;color:var(--text-dim)}'
    +'.rh-c{color:var(--text-dim);font-size:18px}.rh-vacio{padding:26px 0;text-align:center;color:var(--text-dim);font-size:14px}.rh-top{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:2px}.rh-top h2{font-size:19px;font-weight:800;letter-spacing:-.2px}'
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

  var VISTA='fuerza';
  root.resumenInicioPeriodo=function(p){PER=p;try{localStorage.setItem('gc_resumen_per',p);}catch(e){}root.resumenInicioRender();pintarHechas();};
  function datos(){return calc({fuerza:root.FUERZA_SESIONES||[],res:root.RES_SESIONES||[],reg:root.REGISTROS||[],ev:root.EVENTOS||[]},PER,root.fechaLocalISO());}
  function fch(x,o){return new Date(x+'T12:00:00').toLocaleDateString('es-ES',o);}
  function rangoTxt(R){return PER==='semana'?fch(R.desde,{day:'numeric',month:'short'})+' – '+fch(R.hasta,{day:'numeric',month:'short'}):PER==='mes'?fch(R.desde,{month:'long',year:'numeric'}):'Año '+R.desde.slice(0,4);}
  function segHtml(){return [['semana','Semana'],['mes','Mes'],['anio','Año']].map(function(x){return '<button class="'+(PER===x[0]?'on':'')+'" onclick="resumenInicioPeriodo(\''+x[0]+'\')">'+x[1]+'</button>';}).join('');}
  root.resumenInicioRender=function(){
    var el=document.getElementById('ri-card');if(!el)return;
    var R=datos(),rng=rangoTxt(R),seg=segHtml(),listo=root.RI_HISTORIAL_OK!==false;
    var K=R.km,F=R.fuerza,O=R.otros;
    var sKm=K.sesiones?(K.sesiones+(K.sesiones===1?' sesión':' sesiones')+(K.min?'<span>'+dur(K.min)+'</span>':'')):'Sin sesiones todavía';
    if(!listo){F={hechas:'–',previstas:0};}
    var sF=!listo?'Cargando…':F.previstas?('de '+F.previstas+(F.previstas===1?' planificada':' planificadas')):'Sin sesiones planificadas';
    if(!listo){O={total:'–',min:0,lista:[]};}
    var sO=!listo?'Cargando…':O.total?(dur(O.min)||(O.total===1?'actividad':'actividades')):'Nada apuntado';
    var h='<div class="ri"><div class="ri-top"><b>Mi resumen</b><div class="ri-seg">'+seg+'</div></div><div class="ri-rng">'+esc(rng)+'</div>'
      +'<div class="ri-grid">'
      +'<div class="ri-k k1" onclick="resumenInicioAbrir(\'km\')"><span class="go">›</span><div class="ic">'+ico('carrera')+'Kilómetros</div><div class="v">'+nf(K.total)+'<small>km</small></div><div class="s">'+sKm+'</div></div>'
      +'<div class="ri-k k2" onclick="resumenInicioAbrir(\'fuerza\')"><span class="go">›</span><div class="ic">'+ico('fuerza')+'Fuerza</div><div class="v">'+F.hechas+'</div><div class="s">'+sF+'</div></div>'
      +'<div class="ri-k k3" onclick="resumenInicioAbrir(\'otros\')"><span class="go">›</span><div class="ic">'+ico('actividad')+'Otros deportes</div><div class="v">'+O.total+'</div><div class="s">'+sO+'</div></div>'
      +'</div>';
    var chips=[];
    if(K.lista.length>1||(K.lista[0]&&K.lista[0].id!=='carrera'))K.lista.forEach(function(d){chips.push('<span class="ri-chip">'+esc(d.nombre)+' <b>'+nf(d.km)+' km</b></span>');});
    O.lista.forEach(function(a){chips.push('<span class="ri-chip">'+esc(a.nombre)+' <b>'+(a.veces>1?'×'+a.veces:(dur(a.min)||'×1'))+'</b></span>');});
    if(chips.length)h+='<div class="ri-det">'+chips.join('')+'</div>';
    el.innerHTML=h+'</div>';
  };

  // ── Lista de sesiones realizadas (se abre al tocar una ficha) ──
  var TIT={km:'Kilómetros',fuerza:'Sesiones de fuerza',otros:'Otros deportes'};
  function nomSes(n){var t=String(n||'Sesión'),m=t.match(/^(.*?)\s*·\s*S(\d+)\s*·\s*(.+)$/);return m?m[3]:t;}
  function fila(it,sub,clic){
    return '<div class="rh-row'+(clic?' clic" onclick="'+clic:'')+'"><div class="rh-d"><span>'+esc(fch(it.fecha,{weekday:'short'}).replace('.',''))+'</span><b>'+it.fecha.slice(8).replace(/^0/,'')+'</b>'+(PER!=='semana'?'<span>'+esc(fch(it.fecha,{month:'short'}).replace('.',''))+'</span>':'')+'</div>'
      +'<div class="rh-m"><b>'+esc(it.nombre)+'</b><span>'+sub.filter(Boolean).map(esc).join(' · ')+'</span></div>'+(clic?'<div class="rh-c">›</div>':'')+'</div>';
  }
  function pintarHechas(){
    var el=document.getElementById('hechas-content');if(!el)return;
    var R=datos(),h='<div class="rh-top"><h2>'+TIT[VISTA]+'</h2><div class="ri-seg">'+segHtml()+'</div></div><div class="ri-rng">'+esc(rangoTxt(R))+'</div>',L=[],tot='';
    if(VISTA==='km'){
      tot='<b>'+nf(R.km.total)+' km</b> en '+R.km.sesiones+(R.km.sesiones===1?' sesión':' sesiones')+(R.km.min?' · '+dur(R.km.min):'');
      L=R.km.items.map(function(x){return fila(x,[NOM[x.disc],x.km?nf(x.km)+' km':'',dur(x.min),x.rpe?'RPE '+x.rpe:''],x.kind==='resistencia'?"abrirDetalle('resistencia','"+esc(x.id)+"')":'');});
    }else if(VISTA==='fuerza'){
      tot='<b>'+R.fuerza.hechas+(R.fuerza.hechas===1?' sesión hecha':' sesiones hechas')+'</b>'+(R.fuerza.previstas?' de '+R.fuerza.previstas+' planificadas':'');
      L=R.fuerza.items.map(function(x){return fila({fecha:x.fecha,nombre:nomSes(x.nombre)},[dur(x.min),x.rpe?'RPE '+x.rpe:'',x.planificada&&x.planificada!==x.fecha?'planificada el '+fch(x.planificada,{day:'numeric',month:'short'}):''],x.existe?"abrirDetalle('fuerza','"+esc(x.id)+"')":'');});
    }else{
      tot='<b>'+R.otros.total+(R.otros.total===1?' actividad':' actividades')+'</b>'+(R.otros.min?' · '+dur(R.otros.min):'');
      L=R.otros.items.map(function(x){return fila(x,[x.tipo==='partido'?'Partido':'',dur(x.min),x.rpe?'RPE '+x.rpe:''],root.evAbrir&&x.id?"evAbrir('"+esc(x.id)+"')":'');});
    }
    el.innerHTML=h+'<div class="rh-tot">'+tot+'</div><div class="rh-list">'+(L.length?L.join(''):'<div class="rh-vacio">No hay nada hecho en este periodo.</div>')+'</div>';
  }
  root.resumenInicioAbrir=function(v){VISTA=v;pintarHechas();if(root.showPage)root.showPage('hechas',null);};
})(typeof window!=='undefined'?window:globalThis);
