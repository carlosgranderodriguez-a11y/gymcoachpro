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
    el.innerHTML=cargaHtml()+h+'</div>';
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
    if(VISTA==='carga'){pintarCarga();return;}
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

  // ══════════ MI CARGA · aguda, crónica y reparto por actividad (carga-total.js) ══════════
  var cssC='.mc-chip{font-size:12px;font-weight:700;color:var(--accent-ink);background:var(--ce-soft);border:1px solid var(--ce-soft-b);border-radius:999px;padding:4px 10px;white-space:nowrap}'
    +'.mc-hero{background:var(--ce-hero);border-radius:14px;padding:16px;color:#fff;display:flex;align-items:center;gap:16px;margin-top:10px}'
    +'.mc-ring{position:relative;width:132px;height:132px;flex-shrink:0}.mc-ring .c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}'
    +'.mc-ring .c b{font-size:26px;font-weight:800;letter-spacing:-.4px;line-height:1}.mc-ring .c span{font-size:11px;font-weight:700;color:#c8f57a;margin-top:3px}'
    +'.mc-ac{flex:1;min-width:0;display:flex;flex-direction:column;gap:10px}.mc-ac div+div{border-top:1px solid rgba(255,255,255,.16);padding-top:10px}'
    +'.mc-ac span{display:block;font-size:11.5px;font-weight:700;color:rgba(255,255,255,.82)}.mc-ac b{font-size:22px;font-weight:800;letter-spacing:-.4px;line-height:1.15}.mc-ac b small{font-size:12px;font-weight:700;color:#c8f57a;margin-left:3px}'
    +'.mc-box{border:1px solid var(--border);border-radius:12px;padding:12px;margin-top:12px}'
    +'.mc-rt{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:12.5px;font-weight:700}.mc-rt b{font-size:20px;font-weight:800}'
    +'.mc-g{position:relative;margin:12px 0 6px;height:10px}.mc-g .z{display:flex;gap:2px;height:10px;border-radius:5px;overflow:hidden}.mc-g .m{position:absolute;top:-4px;width:4px;height:18px;margin-left:-2px;border-radius:2px;background:var(--text);box-shadow:0 0 0 2px var(--surface)}'
    +'.mc-gl{display:flex;justify-content:space-between;font-size:10.5px;color:var(--text-dim)}.mc-fr{font-size:12.5px;line-height:1.4;margin-top:10px}.mc-fr b{color:var(--accent-ink)}.mc-fr.av b{color:#b7791f}.mc-fr.al b{color:#c0453c}'
    +'.mc-h{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:16px 0 4px}.mc-h b{font-size:13.5px}.mc-h span{font-size:11.5px;color:var(--text-dim)}'
    +'.mc-row{display:block;width:100%;text-align:left;background:none;border:none;border-top:1px solid var(--surface2);padding:10px 0 12px;color:var(--text);font-family:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}.mc-row:active{opacity:.7}'
    +'.mc-rh{display:flex;align-items:baseline;gap:8px;font-size:13px}.mc-rh i{width:9px;height:9px;border-radius:3px;flex-shrink:0;align-self:center}.mc-rh b{font-weight:700}.mc-rh b.n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mc-rh span{font-size:11.5px;color:var(--text-dim);white-space:nowrap}.mc-rh b.v{min-width:34px;text-align:right}.mc-rh em{font-style:normal;color:var(--text-dim);font-size:16px}'
    +'.mc-bar{position:relative;height:12px;margin-top:6px;background:var(--surface2);border-radius:6px}.mc-bar i{display:block;height:12px;border-radius:6px}.mc-bar u{position:absolute;top:-3px;width:3px;height:18px;margin-left:-1.5px;border-radius:2px;background:var(--text);box-shadow:0 0 0 1.5px var(--surface)}'
    +'.mc-leg{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;font-size:11.5px;color:var(--text-dim);border-top:1px solid var(--border);padding-top:11px}.mc-leg span{display:flex;align-items:center;gap:6px}.mc-leg i{width:18px;height:8px;border-radius:4px;background:var(--accent-ink)}.mc-leg u{width:3px;height:14px;border-radius:2px;background:var(--text)}'
    +'.mc-vacio{font-size:13px;color:var(--text-dim);line-height:1.45;margin-top:10px}'
    +'.md-hero{background:var(--ce-hero);border-radius:16px;padding:16px;color:#fff;display:flex;justify-content:space-between;align-items:flex-end;gap:10px;margin:12px 0 14px}'
    +'.md-hero .l span{font-size:11.5px;font-weight:700;color:rgba(255,255,255,.82)}.md-hero .l b{display:block;font-size:34px;font-weight:800;letter-spacing:-.6px;line-height:1.05;margin-top:4px}.md-hero .l b small{font-size:13px;font-weight:700;color:#c8f57a;margin-left:4px}.md-hero .l em{display:block;font-style:normal;font-size:12px;color:rgba(255,255,255,.82);margin-top:6px}'
    +'.md-hero .r{text-align:right;white-space:nowrap}.md-hero .r b{font-size:16px;font-weight:800;color:#c8f57a}.md-hero .r span{display:block;font-size:11.5px;color:rgba(255,255,255,.82)}'
    +'.md-card{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:16px;margin-bottom:14px}.md-card h3{font-size:15.5px;font-weight:800;margin:0}.md-card .sub{font-size:12px;color:var(--text-dim);margin:2px 0 14px}'
    +'.md-don{display:flex;align-items:center;gap:16px}.md-don .d{position:relative;width:104px;height:104px;flex-shrink:0}.md-don .d .c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}.md-don .d .c b{font-size:20px;font-weight:800;line-height:1}.md-don .d .c span{font-size:10.5px;color:var(--text-dim);margin-top:2px}'
    +'.md-reg{flex:1;display:flex;flex-direction:column;gap:8px;font-size:13px}.md-reg div{display:flex;align-items:center;gap:8px}.md-reg i{width:9px;height:9px;border-radius:3px}.md-reg span{flex:1}'
    +'.md-mu{display:flex;flex-direction:column;gap:9px;border-top:1px solid var(--border);padding-top:14px;margin-top:14px}.md-mu div{display:flex;align-items:center;gap:10px;font-size:12.5px}.md-mu span{width:86px;flex-shrink:0}.md-mu em{flex:1;height:10px;background:var(--surface2);border-radius:5px}.md-mu em i{display:block;height:10px;border-radius:5px}.md-mu b{width:38px;text-align:right}'
    +'.md-ua{text-align:right;flex-shrink:0;line-height:1.1}.md-ua b{font-size:16px;font-weight:800}.md-ua span{display:block;font-size:10.5px;color:var(--text-dim)}'
    +'.md-ch{display:flex;gap:8px;margin-top:8px;font-size:11.5px;color:var(--text-dim)}.md-ch span{background:var(--surface2);border-radius:999px;padding:3px 9px}.rh-m .md-ch span{font-size:11.5px;color:var(--text-dim)}.rh-m .md-ch b{display:inline;font-size:11.5px;color:var(--text)}'
    +'.rh-row.pend{opacity:.62}.md-nota{background:var(--ce-soft);border:1px solid var(--ce-soft-b);border-radius:12px;padding:11px 12px;font-size:12.5px;line-height:1.45;margin-bottom:26px}.md-nota b{color:var(--accent-ink)}';
  var st2=document.createElement('style');st2.textContent=cssC;document.head.appendChild(st2);

  var COL={fuerza:['var(--accent-ink)','#c8f57a'],carrera:['var(--orange)','#fb923c'],bici:['var(--blue)','#60a5fa'],natacion:['#5fb8ab','#9fe0d6']};
  var COL_OTROS=[['#8c998f','#cdd6c9'],['#8b6fd6','#c4b5fd'],['#c79a1e','#fcd34d'],['#c2577a','#f9a8d4']];
  function colores(L){var k=0;return L.map(function(a){return COL[a.id]||COL_OTROS[(k++)%COL_OTROS.length];});}
  function ent(v){return String(Math.round(v||0)).replace(/\B(?=(\d{3})+(?!\d))/g,'.');}
  var CT=null,ACT=0;
  function cargaDatos(){
    if(!root.CARGA_TOTAL)return null;
    return root.CARGA_TOTAL.calc({fuerza:root.FUERZA_SESIONES||[],res:root.RES_SESIONES||[],reg:root.REGISTROS||[],ev:root.EVENTOS||[],
      ejDB:root.EJERCICIOS_DB||{},config:root.CONFIG_ALL||{},nombre:root.ATLETA||''},root.fechaLocalISO());
  }
  function anillo(L,cols,tot){
    var C=2*Math.PI*52,off=0,seg='';
    if(tot>0)L.forEach(function(a,i){if(!(a.aguda>0))return;var len=a.aguda/tot*C,vis=Math.max(1,len-(len>8?3:0));
      seg+='<circle cx="66" cy="66" r="52" stroke="'+cols[i][1]+'" stroke-dasharray="'+vis.toFixed(1)+' '+C.toFixed(1)+'" stroke-dashoffset="'+(-off).toFixed(1)+'"/>';off+=len;});
    return '<svg width="132" height="132" viewBox="0 0 132 132" aria-hidden="true"><circle cx="66" cy="66" r="52" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="14"/><g transform="rotate(-90 66 66)" fill="none" stroke-width="14">'+seg+'</g></svg>';
  }
  function difTxt(a){return a.dif==null?(a.aguda>0?'nuevo':''):(a.dif>0?'+':a.dif<0?'−':'')+Math.abs(a.dif)+' % vs habitual';}
  function cargaHtml(){
    if(!root.CARGA_TOTAL)return '';
    var cab='<div class="ri mc"><div class="ri-top"><b>Mi carga</b><span class="mc-chip">Últimos 7 días</span></div>';
    if(root.RI_HISTORIAL_OK===false)return cab+'<div class="mc-vacio">Cargando tu historial…</div></div>';
    CT=cargaDatos();var L=CT.actividades,cols=colores(L);
    if(!L.length)return cab+'<div class="mc-vacio">Cuando apuntes tus entrenamientos verás aquí tu carga de la semana, repartida por actividad.</div></div>';
    var h=cab+'<div class="mc-hero"><div class="mc-ring">'+anillo(L,cols,CT.aguda)+'<div class="c"><b>'+ent(CT.aguda)+'</b><span>UA en total</span></div></div>'
      +'<div class="mc-ac"><div><span>Carga aguda · 7 días</span><b>'+ent(CT.aguda)+'<small>UA</small></b></div><div><span>Carga crónica · 4 sem.</span><b>'+ent(CT.cronica)+'<small>UA</small></b></div></div></div>';
    if(CT.ratio!=null){var e=CT.estado,pos=Math.max(1,Math.min(99,CT.ratio/2*100));
      h+='<div class="mc-box"><div class="mc-rt"><span>Relación aguda / crónica</span><b>'+String(CT.ratio.toFixed(2)).replace('.',',')+'</b></div>'
        +'<div class="mc-g"><div class="z"><i style="width:40%;background:#b6c6e0"></i><i style="width:25%;background:#2f6b33"></i><i style="width:10%;background:#e0a93a"></i><i style="flex:1;background:#c0453c"></i></div><div class="m" style="left:'+pos.toFixed(1)+'%"></div></div>'
        +'<div class="mc-gl"><span>Poca carga</span><span>Tu zona</span><span>Subida rápida</span></div>'
        +'<div class="mc-fr'+(e.id==='precaucion'?' av':e.id==='alta'?' al':'')+'"><b>'+esc(e.txt)+'.</b> '+esc(e.frase)+'</div></div>';
    }else h+='<div class="mc-box"><div class="mc-rt"><span>Relación aguda / crónica</span><b>—</b></div><div class="mc-fr">Con cuatro semanas de entrenamientos apuntados te diré si vas en tu zona o subiendo demasiado rápido.</div></div>';
    var mx=1;L.forEach(function(a){mx=Math.max(mx,a.aguda,a.cronica);});
    h+='<div class="mc-h"><b>Por actividad</b><span>Toca una para ver el detalle</span></div>';
    L.forEach(function(a,i){
      h+='<button type="button" class="mc-row" onclick="resumenInicioCarga('+i+')"><div class="mc-rh"><i style="background:'+cols[i][0]+'"></i><b class="n">'+esc(a.nombre)+'</b><span>'+esc(difTxt(a))+'</span><b class="v">'+ent(a.aguda)+'</b><em aria-hidden="true">›</em></div>'
        +'<div class="mc-bar"><i style="width:'+(a.aguda/mx*100).toFixed(1)+'%;background:'+cols[i][0]+'"></i>'+(CT.hayHist&&a.cronica>0?'<u style="left:'+Math.min(99,a.cronica/mx*100).toFixed(1)+'%"></u>':'')+'</div></button>';
    });
    h+='<div class="mc-leg"><span><i></i>Esta semana</span>'+(CT.hayHist?'<span><u></u>Tu habitual (media 4 sem.)</span>':'')+'</div>';
    return h+'</div>';
  }

  // ── Detalle de una actividad: carga de cada sesión y, en fuerza, el resumen muscular ──
  function musculosHtml(items){
    var Z=root.progZona,REG=root.PROG_REG,LAB=root.PROG_ZLAB,DB=root.EJERCICIOS_DB||{};if(!Z||!REG||!LAB)return '';
    var zl={},tot=0,nSeries=0;
    items.forEach(function(it){var r=it._reg;((r&&r.datos&&r.datos.ejercicios)||[]).forEach(function(e){
      if(!e||!e.id)return;var db=DB[e.id]||{};
      if(String(db.categoria||'').toLowerCase()==='movilidad'||String(db.patron||'').toUpperCase()==='MOV')return;
      var n=(e.sets||[]).filter(function(s){return s&&(s.reps||s.load||s.tiempo);}).length;if(!n)return;nSeries+=n;
      var gr=db.grupos_musculares;if(typeof gr==='string')gr=gr.split(',');gr=(gr||[]).map(function(x){return String(x).trim();}).filter(Boolean);
      var us={};gr.forEach(function(g,i){var z=Z(g);if(!z||us[z])return;us[z]=1;var v=n*(i===0?1:0.5);zl[z]=(zl[z]||0)+v;tot+=v;});
    });});
    if(!tot)return '<div class="md-card"><h3>Grupos musculares</h3><div class="sub" style="margin-bottom:0">Aún no hay series apuntadas esta semana para calcularlo.</div></div>';
    var top=Object.keys(zl).sort(function(a,b){return zl[b]-zl[a];}),C=2*Math.PI*40,off=0,seg='',leg='';
    REG.map(function(R){var v=0;R.z.forEach(function(z){v+=zl[z]||0;});return {n:R.n,c:R.c,v:v};}).sort(function(a,b){return b.v-a.v;}).forEach(function(R){
      var len=R.v/tot*C;if(R.v>0)seg+='<circle cx="52" cy="52" r="40" stroke="'+R.c+'" stroke-dasharray="'+Math.max(1,len-2.5).toFixed(1)+' '+C.toFixed(1)+'" stroke-dashoffset="'+(-off).toFixed(1)+'"/>';off+=len;
      leg+='<div><i style="background:'+R.c+'"></i><span>'+R.n+'</span><b>'+Math.round(R.v/tot*100)+' %</b></div>';});
    var h='<div class="md-card"><h3>Grupos musculares</h3><div class="sub">% de las series de la semana · domina '+esc(LAB[top[0]])+'</div>'
      +'<div class="md-don"><div class="d"><svg width="104" height="104" viewBox="0 0 104 104" aria-hidden="true"><g transform="rotate(-90 52 52)" fill="none" stroke-width="13">'+seg+'</g></svg><div class="c"><b>'+nSeries+'</b><span>series</span></div></div><div class="md-reg">'+leg+'</div></div><div class="md-mu">';
    top.forEach(function(z){var R=REG.find(function(x){return x.z.indexOf(z)>=0;})||{c:'#888'};
      h+='<div><span>'+esc(LAB[z])+'</span><em><i style="width:'+(zl[z]/zl[top[0]]*100).toFixed(0)+'%;background:'+R.c+'"></i></em><b>'+Math.round(zl[z]/tot*100)+' %</b></div>';});
    return h+'</div></div>';
  }
  function filaCarga(it,sub,ua,clic,extra,pend){
    return '<div class="rh-row'+(pend?' pend':'')+(clic?' clic" onclick="'+clic:'')+'"><div class="rh-d"><span>'+esc(fch(it.fecha,{weekday:'short'}).replace('.',''))+'</span><b>'+it.fecha.slice(8).replace(/^0/,'')+'</b></div>'
      +'<div class="rh-m"><b>'+esc(it.nombre)+'</b><span>'+sub.filter(Boolean).map(esc).join(' · ')+'</span>'+(extra||'')+'</div><div class="md-ua"><b>'+(ua?ent(ua):'—')+'</b><span>UA</span></div></div>';
  }
  function pintarCarga(){
    var el=document.getElementById('hechas-content');if(!el)return;
    CT=cargaDatos();var a=CT&&CT.actividades[ACT];
    if(!a){el.innerHTML='<div class="rh-vacio">No hay datos de esta actividad.</div>';return;}
    var fz=a.id==='fuerza',min=0,km=0,series=0;a.items.forEach(function(x){min+=x.min||0;km+=x.km||0;series+=x.series||0;});
    var res=[a.items.length+(a.items.length===1?' sesión':' sesiones'),km?nf(km)+' km':'',dur(min),fz&&series?series+' series':''].filter(Boolean).join(' · ');
    var h='<div class="rh-top"><h2>'+esc(a.nombre)+'</h2><span class="mc-chip">Últimos 7 días</span></div>'
      +'<div class="md-hero"><div class="l"><span>Carga de '+esc(a.nombre.toLowerCase())+'</span><b>'+ent(a.aguda)+'<small>UA</small></b><em>'+esc(res)+'</em></div>'
      +(a.dif!=null&&CT.hayHist?'<div class="r"><b>'+(a.dif>0?'+':a.dif<0?'−':'')+Math.abs(a.dif)+' %</b><span>vs habitual ('+ent(a.cronica)+')</span></div>':'')+'</div>';
    if(fz)h+=musculosHtml(a.items);
    var L=a.items.map(function(x){
      if(fz)return filaCarga({fecha:x.fecha,nombre:nomSes(x.nombre)},[dur(x.min),x.rpe?'RPE '+x.rpe:'',x.series?x.series+' series':''],x.ua,x.existe?"abrirDetalle('fuerza','"+esc(x.id)+"')":'');
      var ch=(x.corazon||x.rpeUa)&&x.kind!=='evento'?'<div class="md-ch">'+(x.corazon?'<span>Corazón <b>'+ent(x.corazon)+'</b></span>':'')+(x.rpeUa?'<span>RPE <b>'+ent(x.rpeUa)+'</b></span>':'')+'</div>':'';
      var clic=x.kind==='resistencia'&&x.id?"abrirDetalle('resistencia','"+esc(x.id)+"')":x.kind==='evento'&&x.id&&root.evAbrir?"evAbrir('"+esc(x.id)+"')":'';
      return filaCarga({fecha:x.fecha,nombre:x.nombre||a.nombre},[x.km?nf(x.km)+' km':'',dur(x.min),x.fc?'FC '+Math.round(x.fc):'',x.rpe?'RPE '+x.rpe:''],x.ua,clic,ch);
    });
    if(fz){ // lo que queda de la semana, con su carga prevista
      var hoy=root.fechaLocalISO(),fin=rango('semana',hoy).hasta,C=root.CARGA,DB=root.EJERCICIOS_DB||{},hechas={};
      (root.REGISTROS||[]).forEach(function(r){if(r&&r.completada)hechas[r.sesion_id]=1;});
      (root.FUERZA_SESIONES||[]).filter(function(s){return s&&!esRes(s)&&f10(s.fecha)>=hoy&&f10(s.fecha)<=fin&&!hechas[s.id];})
        .sort(function(p,q){return String(p.fecha).localeCompare(String(q.fecha));}).forEach(function(s){
          var c=C&&C.cargaSesion?C.cargaSesion(s.ejercicios||[],function(ex){var db=DB[ex.id]||{};return String(db.categoria||'').toLowerCase()==='movilidad'||String(db.patron||'').toUpperCase()==='MOV';}):null;
          L.push(filaCarga({fecha:f10(s.fecha),nombre:nomSes(s.nombre)},['Pendiente',c&&c.ua?'carga prevista':''],c?c.ua:0,"abrirDetalle('fuerza','"+esc(s.id)+"')",'',true));});
    }
    h+='<div class="rh-list">'+(L.length?L.join(''):'<div class="rh-vacio">No hay nada hecho en los últimos 7 días.</div>')+'</div>';
    h+='<div class="md-nota"><b>Cómo se calcula.</b> '+(fz?'Cada serie suma según las repeticiones, el peso respecto a tu máximo, lo cerca que te quedas del fallo y la dificultad del ejercicio. Si no apuntas las series, se usa minutos × RPE.'
      :a.id==='carrera'||a.id==='bici'||a.id==='natacion'||a.id.indexOf('res:')===0?'La carga de cada sesión es la media entre lo que dice tu corazón (pulso medio y minutos) y lo que tú notaste (RPE × minutos). Si falta uno de los dos datos, se usa el otro.'
      :'Minutos × el esfuerzo que notaste (RPE).')+'</div>';
    el.innerHTML=h;
  }
  root.resumenInicioCarga=function(i){ACT=i;VISTA='carga';pintarCarga();if(root.showPage)root.showPage('hechas',null);try{root.scrollTo(0,0);}catch(e){}};
})(typeof window!=='undefined'?window:globalThis);
