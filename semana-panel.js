/* ============================================================
   SEMANA · resumen de la semana del atleta en su perfil (panel del entrenador)
   Qué tenía planificado, qué ha hecho, qué le falta y qué ha comentado.
   Usa lo que ya carga openAtletaPerfil: DB.sesiones, DB.resistencia,
   CX.reg (registros de fuerza), CX.ev (actividades) y su wellness.
   ============================================================ */
var PA_SEM={off:0,well:[],nombre:null};
(function(){
  var css='.psem-card{margin:14px 0 16px}'
    +'.psem-top{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px}'
    +'.psem-nav{display:flex;align-items:center;gap:6px}.psem-nav button{border:1px solid var(--border);background:var(--surface2);color:var(--text);border-radius:6px;width:28px;height:28px;cursor:pointer;font-size:15px}'
    +'.psem-tit{font-weight:700;font-size:15px}.psem-sub{font-size:12px;color:var(--text-muted)}'
    +'.psem-kpis{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}'
    +'.psem-kpi{border:1px solid var(--border);border-radius:8px;padding:8px 12px;min-width:120px;flex:1}.psem-kpi b{display:block;font-size:20px;line-height:1.2}.psem-kpi span{font-size:11.5px;color:var(--text-muted)}'
    +'.psem-bar{height:6px;border-radius:4px;background:var(--surface2);overflow:hidden;margin-top:5px}.psem-bar i{display:block;height:100%;border-radius:4px}'
    +'.psem-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}'
    +'.psem-dia{min-width:0;border:1px solid var(--border);border-radius:8px;padding:7px;min-height:86px;background:var(--surface)}.psem-dia.hoy{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent) inset}'
    +'.psem-dh{font-size:11px;color:var(--text-muted);text-transform:uppercase;letter-spacing:.04em;margin-bottom:5px;display:flex;justify-content:space-between}'
    +'.psem-ses{font-size:12px;border-radius:6px;padding:5px 6px;margin-bottom:4px;cursor:pointer;line-height:1.3;border-left:3px solid var(--border);background:var(--surface2)}'
    +'.psem-ses:hover{filter:brightness(.97)}.psem-ses .n{font-weight:600;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.psem-ses .m{color:var(--text-muted);font-size:11px}'
    +'.psem-ses.ok{border-left-color:#16a34a}.psem-ses.no{border-left-color:#ef4444}.psem-ses.par{border-left-color:#f59e0b}.psem-ses.pend{border-left-color:var(--border);opacity:.8}.psem-ses.ext{border-left-color:#8b5cf6}'
    +'.psem-vacio{font-size:11px;color:var(--text-muted);padding:4px 2px}'
    +'.psem-well{font-size:11px;margin-top:4px;color:var(--text-muted)}'
    +'.psem-coms{margin-top:14px}.psem-coms .pa-ct{margin-bottom:4px}'
    +'@media(max-width:820px){.psem-grid{grid-template-columns:minmax(0,1fr)}.psem-dia{min-height:0}}';
  var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
})();

function semIso(d){return fechaLocalISO(d);}
function semAdd(iso,n){var d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return semIso(d);}
function semLunes(iso){var d=new Date(iso+'T12:00:00'),w=(d.getDay()+6)%7;d.setDate(d.getDate()-w);return semIso(d);}
function semNomSes(s){return String((s&&s.nombre)||'Sesión').replace(/^.*· S\d+ · /,'');}
function semQ(v){return escAttr(String(v).replace(/\\/g,'\\\\').replace(/'/g,"\\'"));}

// Todo lo que pasa en la semana del atleta
function semDatos(nombre,lun){
  var dom=semAdd(lun,6),hoy=fechaLocalISO();
  var enSem=function(f){f=String(f||'').slice(0,10);return f>=lun&&f<=dom;};
  var regs=(CX.reg||[]),items=[],coms=[];
  // Fuerza
  (DB.sesiones||[]).filter(function(s){return cxMismo(s.atleta,nombre)&&enSem(s.fecha);}).forEach(function(s){
    var r=regs.find(function(x){return x.sesion_id===s.id&&x.completada;})||regs.find(function(x){return x.sesion_id===s.id;});
    var dt=(r&&r.datos)||{},est=r&&r.completada?'ok':r?'par':(s.fecha<hoy?'no':'pend');
    var pres=0,hech=0;
    if(r){(s.ejercicios||[]).forEach(function(ex,i){var ser=parseInt(getParamVal(ex,'series')||ex.sets)||0;pres+=ser;var er=(dt.ejercicios||[])[i];if(er&&er.id===ex.id)hech+=Math.min(infSetsHechos(er).length,ser||99);});}
    var pct=pres?Math.round(hech/pres*100):null;if(est==='ok'&&pct!=null&&pct<70)est='par';
    items.push({tipo:'fuerza',id:s.id,fecha:s.fecha,nombre:semNomSes(s),est:est,rpe:infNum(dt.rpe),pct:pct,mol:(dt.molestias||[]).length,nota:!!(dt.notas&&String(dt.notas).trim()),
      abrir:"informeSesion('"+semQ(s.id)+"')"});
    if(r){
      if((dt.molestias||[]).length)coms.push({a:nombre,f:s.fecha,ic:'<i class=ic-bandage></i>',t:'Molestias: '+molTxt(dt),ctx:semNomSes(s),sid:s.id});
      if(dt.notas&&String(dt.notas).trim())coms.push({a:nombre,f:s.fecha,ic:BDJ_DOLOR.test(dt.notas)?'<i class=ic-bandage></i>':'<i class=ic-message></i>',t:String(dt.notas).trim(),ctx:semNomSes(s),sid:s.id});
      (dt.ejercicios||[]).forEach(function(e){if(e&&e.nota_adaptacion){var en=((DB.ejercicios||{})[e.id]||{}).nombre||e.id;coms.push({a:nombre,f:s.fecha,ic:'<i class=ic-wrench></i>',t:String(e.nota_adaptacion).trim(),ctx:en+' · '+semNomSes(s),sid:s.id});}});
    }
  });
  // Resistencia (carrera, bici, natación…)
  (DB.resistencia||[]).filter(function(r){return r.tipo==='sesion'&&cxMismo(r.atleta,nombre)&&enSem(r.fecha);}).forEach(function(r){
    var f=String(r.fecha).slice(0,10),hecha=!!(r.duracion_real||r.distancia_real||r.rpe_real||parseFloat(r.tss_real));
    var km=parseFloat(r.distancia_real)||null;
    items.push({tipo:'res',id:r.id,fecha:f,nombre:(r.nombre||r.disciplina||'Resistencia'),disc:r.disciplina||'',est:hecha?'ok':(f<hoy?'no':'pend'),rpe:infNum(r.rpe_real),km:km,
      nota:!!(r.notas_atleta&&String(r.notas_atleta).trim()),reloj:!!r.fuente_datos,abrir:"editResistencia('"+semQ(r.id)+"')"});
    if(r.notas_atleta&&String(r.notas_atleta).trim())coms.push({a:nombre,f:f,ic:BDJ_DOLOR.test(r.notas_atleta)?'<i class=ic-bandage></i>':'<i class=ic-message></i>',t:String(r.notas_atleta).trim(),ctx:(r.nombre||r.disciplina||'Resistencia')});
  });
  // Actividades extra (yoga, pilates…) — no cuentan para el cumplimiento
  (CX.ev||[]).filter(function(e){return esActividad(e)&&enSem(e.fecha);}).forEach(function(e){
    var f=String(e.fecha).slice(0,10);
    items.push({tipo:'act',id:e.id,fecha:f,nombre:e.actividad||e.titulo||'Actividad',est:'ext',rpe:infNum(e.rpe),dur:infNum(e.duracion),nota:!!(e.nota&&e.autor!=='entrenador'),abrir:''});
    if(e.nota&&e.autor!=='entrenador')coms.push({a:nombre,f:f,ic:'<i class=ic-stretch></i>',t:String(e.nota).trim(),ctx:e.actividad||'Actividad'});
  });
  // Wellness
  var well=(PA_SEM.well||[]).filter(function(w){return enSem(w.fecha);});
  well.forEach(function(w){if(w.notas&&String(w.notas).trim())coms.push({a:nombre,f:String(w.fecha).slice(0,10),ic:BDJ_DOLOR.test(w.notas)?'<i class=ic-bandage></i>':'<i class=ic-moon></i>',t:String(w.notas).trim(),ctx:'Wellness'});});
  coms.sort(function(x,y){return x.f.localeCompare(y.f);});
  return {lun:lun,dom:dom,hoy:hoy,items:items,coms:coms,well:well};
}

function paRenderSemana(nombre,well){
  var el=document.getElementById('pa-semana');if(!el)return;
  if(PA_SEM.nombre!==nombre){PA_SEM.nombre=nombre;PA_SEM.off=0;PA_SEM.well=[];}
  if(well)PA_SEM.well=well;
  var lun=semAdd(semLunes(fechaLocalISO()),7*PA_SEM.off),D=semDatos(nombre,lun);
  var fmt=function(f,o){return new Date(f+'T12:00:00').toLocaleDateString('es-ES',o);};
  var tit=PA_SEM.off===0?'Esta semana':PA_SEM.off===-1?'Semana pasada':PA_SEM.off===1?'Próxima semana':'Semana';
  var plan=D.items.filter(function(x){return x.tipo!=='act';});
  var vencidas=plan.filter(function(x){return x.fecha<D.hoy||x.est==='ok'||x.est==='par';}); // lo de hoy sin hacer aún no cuenta
  var hechas=vencidas.filter(function(x){return x.est==='ok'||x.est==='par';}).length;
  var faltan=plan.filter(function(x){return x.est==='no';}).length,pend=plan.filter(function(x){return x.est==='pend';}).length;
  var pct=vencidas.length?Math.round(Math.min(hechas,vencidas.length)/vencidas.length*100):null;
  var col=pct==null?'var(--text-muted)':pct>=80?'#16a34a':pct>=50?'#f59e0b':'#ef4444';
  var mol=D.coms.filter(function(c){return c.ic==='<i class=ic-bandage></i>';}).length;
  var wF=D.well.map(function(w){return parseFloat(w.fatiga);}).filter(function(n){return !isNaN(n);});
  var wS=D.well.map(function(w){return parseFloat(w.sueno);}).filter(function(n){return !isNaN(n);});
  var med=function(a){return a.length?(a.reduce(function(s,n){return s+n;},0)/a.length).toFixed(1).replace('.',','):'—';};

  var h='<div class="pa-card psem-card"><div class="psem-top"><div><div class="psem-tit"><i class=ic-calendar></i> '+tit+'</div><div class="psem-sub">'+fmt(D.lun,{day:'numeric',month:'short'})+' – '+fmt(D.dom,{day:'numeric',month:'short'})+'</div></div>'
    +'<div class="psem-nav"><button onclick="semMover(-1)" title="Semana anterior">‹</button>'+(PA_SEM.off!==0?'<button onclick="semMover(0)" title="Esta semana" style="width:auto;padding:0 8px;font-size:12px">Hoy</button>':'')+'<button onclick="semMover(1)" title="Semana siguiente">›</button></div></div>';

  // Resumen en 4 cifras
  h+='<div class="psem-kpis">'
    +'<div class="psem-kpi"><b style="color:'+col+'">'+(pct==null?'—':pct+' %')+'</b><span>'+(vencidas.length?'Hechas '+Math.min(hechas,vencidas.length)+' de '+vencidas.length+(PA_SEM.off===0?' hasta hoy':''):'Nada que hacer todavía')+'</span><div class="psem-bar"><i style="width:'+(pct||0)+'%;background:'+col+'"></i></div></div>'
    +'<div class="psem-kpi"><b style="color:'+(faltan?'#ef4444':'inherit')+'">'+faltan+'</b><span>Sin hacer'+(pend?' · '+pend+' por delante':'')+'</span></div>'
    +'<div class="psem-kpi"><b>'+D.coms.length+'</b><span>Comentarios'+(mol?' · <span style="color:#ef4444">'+mol+' con molestias</span>':'')+'</span></div>'
    +'<div class="psem-kpi"><b>'+D.well.length+'/7</b><span>Wellness · fatiga '+med(wF)+' · sueño '+med(wS)+'</span></div>'
    +'</div>';

  // Día a día
  var dias=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
  h+='<div class="psem-grid">';
  for(var i=0;i<7;i++){
    var f=semAdd(D.lun,i),L=D.items.filter(function(x){return x.fecha===f;}),w=D.well.find(function(x){return String(x.fecha).slice(0,10)===f;});
    h+='<div class="psem-dia'+(f===D.hoy?' hoy':'')+'"><div class="psem-dh"><span>'+dias[i]+' '+f.slice(8).replace(/^0/,'')+'</span>'+(f===D.hoy?'<b style="color:var(--accent)">hoy</b>':'')+'</div>';
    if(!L.length)h+='<div class="psem-vacio">Descanso</div>';
    L.forEach(function(x){
      var ic=x.est==='ok'?'<i class=ic-check></i>':x.est==='par'?'🟠':x.est==='no'?'<i class=ic-x-circle></i>':x.est==='ext'?'<i class=ic-stretch></i>':'<i class=ic-clock></i>';
      var meta=[];
      if(x.est==='no')meta.push('sin hacer');else if(x.est==='pend')meta.push(x.fecha===D.hoy?'hoy':'pendiente');
      if(x.est==='par')meta.push(x.pct!=null?x.pct+' % de las series':'empezada');
      if(x.km)meta.push((Math.round(x.km*10)/10)+' km');
      if(x.dur)meta.push(x.dur+' min');
      if(x.rpe!=null)meta.push('RPE '+x.rpe);
      if(x.reloj)meta.push('⌚');
      if(x.mol)meta.push('<i class=ic-bandage></i>');
      if(x.nota)meta.push('<i class=ic-message></i>');
      h+='<div class="psem-ses '+x.est+'"'+(x.abrir?' onclick="'+x.abrir+'"':' style="cursor:default"')+' title="'+escAttr(x.nombre)+'"><span class="n">'+ic+' '+escapeHtml(x.nombre)+'</span><span class="m">'+meta.join(' · ')+'</span></div>';
    });
    if(w){var fa=parseFloat(w.fatiga),su=parseFloat(w.sueno),mal=(fa>=4)||(su&&su<=2)||(parseFloat(w.dolor)>=4);
      h+='<div class="psem-well" style="'+(mal?'color:#ef4444':'')+'"><i class=ic-heart-pulse></i> fatiga '+(isNaN(fa)?'—':fa)+' · sueño '+(isNaN(su)?'—':su)+'</div>';}
    h+='</div>';
  }
  h+='</div>';

  // Lo que ha comentado
  h+='<div class="psem-coms"><div class="pa-ct">Lo que ha comentado esta semana'+(D.coms.length?' · '+D.coms.length:'')+'</div>'
    +(D.coms.length?D.coms.map(function(c){return comentarioHtml(c,false,false);}).join(''):'<div class="pa-empty">Sin comentarios esta semana.</div>')+'</div>';
  h+='</div>';
  el.innerHTML=h;
}
function semMover(n){PA_SEM.off=n===0?0:PA_SEM.off+n;paRenderSemana(paAtletaActual);}
