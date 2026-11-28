/* ============================================================
   CARRERA · pestaña «Carrera» del perfil del atleta y ayudas del editor de
   resistencia (panel del entrenador). Los cálculos están en carrera.js.
   ============================================================ */
var carCharts=[], carTestPrev=null;
function carEsc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function carFechaCorta(f){return f?new Date(f+'T12:00:00').toLocaleDateString('es-ES',{day:'numeric',month:'short'}):'—';}
function carKm(v){return (Math.round((v||0)*10)/10).toLocaleString('es-ES');}
function carAnalisis(nombre){return CARRERA.analisis(DB.resistencia||[],nombre,DB.config||{},fechaLocalISO());}

function paRenderCarrera(nombre){
  var box=document.getElementById('pa-car-body');if(!box||!window.CARRERA)return;
  carCharts.forEach(function(c){try{c.destroy();}catch(e){}});carCharts=[];
  var A=carAnalisis(nombre),p=A.p,F=A.forma.hoy,est=CARRERA.estadoForma(F?F.tsb:null);
  var kpi=function(t,v,s,col){return '<div class="pa-card pa-card-sm"><div class="pa-ct">'+t+'</div><div class="pa-mv" style="font-size:24px'+(col?';color:'+col:'')+'">'+v+'</div><div class="pa-ms">'+s+'</div></div>';};
  var h='';

  // ── Perfil: umbral y zonas ──
  h+='<div class="pa-card pa-mb"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div class="pa-ct" style="margin:0">Umbral y zonas de carrera</div>'
    +'<button class="btn btn-primary btn-sm" onclick="carToggleTest()">🧪 Nuevo test</button></div>'
    +'<div id="car-test" style="display:none;margin-top:12px"></div>';
  if(!p){
    h+='<div class="pa-empty" style="margin-top:10px">Sin test todavía. Haz uno (VT2, Cooper, desde sus carreras o valores a mano) y tendrás sus zonas de ritmo y FC para planificar.</div>';
  }else{
    h+='<div class="pa-g4" style="margin-top:12px">'
      +kpi('Ritmo umbral',CARRERA.fmtRitmo(p.ritmo_umbral)+'<span style="font-size:13px">/km</span>',carEsc(CARRERA.METODOS[p.metodo]||p.metodo)+' · '+carFechaCorta(p.fecha))
      +kpi('FC umbral',p.fc_umbral?p.fc_umbral+'<span style="font-size:13px"> ppm</span>':'—',p.fc_umbral_estimada?'estimada (90 % FC máx)':(p.fc_max?'FC máx '+p.fc_max:'sin FC máx'))
      +kpi('VO2máx',p.vo2?String(p.vo2).replace('.',','):'—',p.vo2_estimado?'estimado desde el umbral':'ml/kg/min')
      +kpi('Forma (TSB)',F?Math.round(F.tsb):'—',est.txt,est.color)+'</div>';
    h+='<div style="overflow-x:auto"><table class="pa-tbl" style="min-width:420px"><thead><tr><th>Zona</th><th>Ritmo</th><th>FC</th></tr></thead><tbody>'
      +A.zonas.map(function(z){return '<tr><td><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:'+z.color+';margin-right:6px"></span><b>'+z.z+'</b> '+z.nombre+'</td><td>'+(z.pace||'—')+'</td><td>'+(z.hr||'—')+'</td></tr>';}).join('')
      +'</tbody></table></div>';
  }
  h+='</div>';

  // ── Km ──
  var K=A.km;
  h+='<div class="pa-g4">'+kpi('Esta semana',carKm(K.semana)+'<span style="font-size:13px"> km</span>',K.previstoSemana?('+ '+carKm(K.previstoSemana)+' km previstos'):'lunes a domingo')
    +kpi('Este mes',carKm(K.mes)+'<span style="font-size:13px"> km</span>','desde el día 1')
    +kpi('Este año',carKm(K.ano)+'<span style="font-size:13px"> km</span>','desde el 1 de enero')
    +kpi('Fitness (CTL)',F?Math.round(F.ctl):'—',F?('Fatiga (ATL) '+Math.round(F.atl)+(A.forma.hace7?' · '+(F.ctl>=A.forma.hace7.ctl?'▲':'▼')+' '+Math.abs(Math.round(F.ctl-A.forma.hace7.ctl))+' en 7 d':'')):'sin carreras con carga')+'</div>';

  // ── Forma + predicciones ──
  h+='<div class="pa-g2"><div class="pa-card"><div class="pa-ct">Forma y fatiga de carrera</div>'
    +(A.forma.serie.length?'<div class="pa-cw" style="height:220px"><canvas id="car-ctl"></canvas></div><div class="pa-ms" style="margin-top:6px">CTL = fitness (42 días) · ATL = fatiga (7 días) · TSB = forma (CTL − ATL). Discontinuo: lo planificado.</div>':'<div class="pa-empty">Aparecerá cuando tenga carreras registradas.</div>')
    +'</div><div class="pa-card"><div class="pa-ct">Predicción y mejores marcas</div>'+carPredHtml(A)+'</div></div>';

  // ── Km por semana ──
  h+='<div class="pa-card pa-mb"><div class="pa-ct">Km por semana (12 semanas)</div><div class="pa-cw" style="height:170px"><canvas id="car-km"></canvas></div></div>';

  // ── Últimas carreras ──
  var hechas=A.runs.filter(function(r){return r.hecha;}).slice(-15).reverse();
  h+='<div class="pa-card pa-mb"><div class="pa-ct">Últimas carreras</div>';
  if(!hechas.length)h+='<div class="pa-empty">Sin carreras registradas todavía (sesiones de resistencia con disciplina Carrera, hechas o del reloj).</div>';
  else h+='<div style="overflow-x:auto"><table class="pa-tbl" style="min-width:640px"><thead><tr><th>Fecha</th><th>Sesión</th><th>Km</th><th>Tiempo</th><th>Ritmo</th><th>Zona</th><th>FC</th><th>TSS</th></tr></thead><tbody>'
    +hechas.map(function(r){var t=A.tssDe(r),z=CARRERA.zonaDeRitmo(p,r.pace);return '<tr><td>'+carFechaCorta(r.fecha)+'</td><td>'+carEsc(r.nombre)+'</td><td>'+(r.km?carKm(r.km):'—')+'</td><td>'+CARRERA.fmtTiempo(r.sec)+'</td><td>'+CARRERA.fmtRitmo(r.pace)+'</td><td>'+(z||'—')+'</td><td>'+(r.fc||'—')+'</td><td>'+(t.tss||'—')+(t.fuente?' <span class="pa-ms">'+t.fuente+'</span>':'')+'</td></tr>';}).join('')
    +'</tbody></table></div>';
  h+='</div>';

  // ── Historial de tests ──
  if(A.perfil.historial.length>1||p){
    h+='<div class="pa-card"><div class="pa-ct">Historial de tests</div>'+A.perfil.historial.slice().reverse().map(function(t,i){
      var idx=A.perfil.historial.length-1-i;
      return '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--border)"><div><b>'+carFechaCorta(t.fecha)+'</b> · '+carEsc(CARRERA.METODOS[t.metodo]||t.metodo)+' · umbral '+CARRERA.fmtRitmo(t.ritmo_umbral)+'/km'+(t.fc_umbral?' · '+t.fc_umbral+' ppm':'')+'</div>'
        +'<button class="btn btn-danger btn-xs" onclick="carBorrarTest('+idx+')">✕</button></div>';}).join('')+'</div>';
  }
  box.innerHTML=h;
  carPintarGraficos(A);
}

function carPredHtml(A){
  var P=A.pred;if(!P)return '<div class="pa-empty">Necesito al menos una carrera hecha de 2 km y 8 min.</div>';
  var h='<table class="pa-tbl"><tbody>'+P.lista.map(function(x){return '<tr><td>'+x.nombre+'</td><td><b>'+CARRERA.fmtTiempo(x.sec)+'</b></td><td>'+CARRERA.fmtRitmo(x.pace)+'/km</td></tr>';}).join('');
  if(P.mejor)h+='<tr><td>Mejor ritmo medio</td><td><b>'+CARRERA.fmtRitmo(P.mejor.pace)+'/km</b></td><td>'+carKm(P.mejor.km)+' km · '+carFechaCorta(P.mejor.fecha)+'</td></tr>';
  if(P.larga)h+='<tr><td>Tirada más larga</td><td><b>'+carKm(P.larga.km)+' km</b></td><td>'+carFechaCorta(P.larga.fecha)+'</td></tr>';
  h+='</tbody></table><div class="pa-ms" style="margin-top:6px">Fórmula de Riegel sobre sus '+P.basadoEn+' carreras (se queda con la mejor). Con solo rodajes suaves sale conservadora.</div>';
  var T=A.tend;
  if(T){var mej=T.dif<-2,peor=T.dif>2;
    h+='<div style="margin-top:10px;padding:8px 10px;border-radius:8px;background:var(--surface2);font-size:13px"><b style="color:'+(mej?'#16a34a':peor?'#ef4444':'var(--text-dim)')+'">'+(mej?'▲ Mejorando':peor?'▼ Más lento':'= Estable')+'</b> · ritmo medio de sus '+T.n+' últimas: '+CARRERA.fmtRitmo(T.paceUlt)+'/km (antes '+CARRERA.fmtRitmo(T.paceAnt)+')'
      +(T.efPct!=null?'<br><span class="pa-ms">Eficiencia aeróbica (velocidad por pulsación): '+(T.efPct>=0?'+':'')+T.efPct.toFixed(1).replace('.',',')+' %</span>':'')+'</div>';}
  return h;
}

function carPintarGraficos(A){
  if(!window.Chart)return;
  var S=A.forma.serie.slice(-120);
  var cv=document.getElementById('car-ctl');
  if(cv&&S.length){
    var iHoy=S.findIndex(function(x){return x.futuro;});
    var dash={borderDash:function(c){return (iHoy>-1&&c.p1DataIndex>=iHoy)?[5,4]:undefined;}};
    carCharts.push(new Chart(cv,{type:'bar',data:{labels:S.map(function(x){return x.fecha.slice(8)+'/'+x.fecha.slice(5,7);}),datasets:[
      {type:'line',label:'CTL fitness',data:S.map(function(x){return Math.round(x.ctl);}),borderColor:'#3b82f6',pointRadius:0,tension:.25,segment:dash},
      {type:'line',label:'ATL fatiga',data:S.map(function(x){return Math.round(x.atl);}),borderColor:'#ec4899',pointRadius:0,tension:.25,segment:dash},
      {type:'bar',label:'TSB forma',data:S.map(function(x){return Math.round(x.tsb);}),backgroundColor:S.map(function(x){return x.futuro?'rgba(148,163,184,.25)':(x.tsb>=0?'rgba(34,197,94,.45)':'rgba(245,158,11,.45)');})}
    ]},options:{responsive:true,maintainAspectRatio:false,interaction:{mode:'index',intersect:false},plugins:{legend:{labels:{boxWidth:10,font:{size:10}}}},scales:{x:{ticks:{maxTicksLimit:8,color:'#888'}},y:{ticks:{color:'#888'}}}}}));
  }
  var ck=document.getElementById('car-km');
  if(ck){var W=A.km.semanas;
    carCharts.push(new Chart(ck,{type:'bar',data:{labels:W.map(function(w){return w.lunes.slice(8)+'/'+w.lunes.slice(5,7);}),datasets:[{data:W.map(function(w){return w.km;}),backgroundColor:'#9bd34a',borderRadius:5}]},
      options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:function(c){return c.raw+' km · '+W[c.dataIndex].sesiones+' carreras';}}}},scales:{x:{ticks:{color:'#888'}},y:{ticks:{color:'#888'}}}}}));
  }
}

// ── Test de umbral ──
function carToggleTest(){
  var el=document.getElementById('car-test');if(!el)return;
  if(el.style.display!=='none'){el.style.display='none';return;}
  var p=(CARRERA.perfilDe(DB.config,paAtletaActual).actual)||{};
  el.style.display='block';carTestPrev=null;
  el.innerHTML='<div style="background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:12px">'
    +'<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px">'
    +'<div class="form-group"><label>Método</label><select id="car-metodo" onchange="carCamposTest()">'+Object.keys(CARRERA.METODOS).map(function(k){return '<option value="'+k+'">'+CARRERA.METODOS[k]+'</option>';}).join('')+'</select></div>'
    +'<div class="form-group"><label>Fecha</label><input type="date" id="car-fecha" value="'+fechaLocalISO()+'"></div>'
    +'<div class="form-group"><label>FC máx (ppm)</label><input type="number" id="car-fcmax" value="'+(p.fc_max||'')+'"></div>'
    +'<div class="form-group"><label>FC reposo (ppm)</label><input type="number" id="car-fcrep" value="'+(p.fc_rep||'')+'"></div>'
    +'</div><div id="car-campos" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px"></div>'
    +'<div style="display:flex;gap:8px;margin-top:6px"><button class="btn btn-secondary btn-sm" onclick="carCalcTest()">Calcular zonas</button><button class="btn btn-primary btn-sm" onclick="carGuardarTest()">💾 Guardar test</button></div>'
    +'<div id="car-prev" style="margin-top:10px"></div></div>';
  carCamposTest();
}
function carCamposTest(){
  var m=document.getElementById('car-metodo').value,c=document.getElementById('car-campos');
  var f=function(id,l,ph){return '<div class="form-group"><label>'+l+'</label><input type="text" id="'+id+'" placeholder="'+ph+'"></div>';};
  c.innerHTML=m==='vt2'?f('car-vel','Velocidad en VT2 (km/h)','14,5')+f('car-fcvt','FC en VT2 (ppm)','168')
    :m==='cooper'?f('car-metros','Metros en 12 minutos','3100')
    :m==='manual'?f('car-ritmo','Ritmo umbral (min/km)','4:20')+f('car-fcu','FC umbral (ppm)','170')
    :'<div class="pa-ms" style="grid-column:1/-1;padding:4px 0 10px">Usa su mejor carrera hecha de 3 km y 15 min o más y la proyecta a 1 hora (Riegel), que es el ritmo umbral aproximado.</div>';
  document.getElementById('car-prev').innerHTML='';carTestPrev=null;
}
function carLeerTest(){
  var g=function(id){var e=document.getElementById(id);return e?e.value:'';};
  var A=carAnalisis(paAtletaActual);
  return CARRERA.calcularTest(g('car-metodo'),{fecha:g('car-fecha'),vel:g('car-vel'),fc:g('car-fcvt'),metros:g('car-metros'),ritmo:g('car-ritmo'),fc_umbral:g('car-fcu'),fc_max:g('car-fcmax'),fc_rep:g('car-fcrep')},A.runs);
}
function carCalcTest(){
  var t=carLeerTest(),el=document.getElementById('car-prev');
  if(t.error){el.innerHTML='<div class="pa-ms" style="color:#ef4444">'+carEsc(t.error)+'</div>';carTestPrev=null;return null;}
  carTestPrev=t;
  el.innerHTML='<div class="pa-ms" style="margin-bottom:6px">Umbral <b>'+CARRERA.fmtRitmo(t.ritmo_umbral)+'/km</b>'+(t.fc_umbral?' · FC umbral <b>'+t.fc_umbral+'</b>'+(t.fc_umbral_estimada?' (estimada)':''):'')+(t.vo2?' · VO2máx ≈ '+String(t.vo2).replace('.',','):'')+'</div>'
    +'<table class="pa-tbl"><tbody>'+CARRERA.zonas(t).map(function(z){return '<tr><td><b>'+z.z+'</b> '+z.nombre+'</td><td>'+(z.pace||'—')+'</td><td>'+(z.hr||'—')+'</td></tr>';}).join('')+'</tbody></table>';
  return t;
}
async function carGuardarPerfil(nombre,historial){
  var cfg=DB.config||(DB.config={}),k=CARRERA.clave(nombre);
  var ex=Object.keys(cfg).find(function(x){return x.indexOf('carrera::')===0&&peNormNombre(x.slice(9))===peNormNombre(nombre);});if(ex)k=ex;
  var val={historial:historial};
  try{var r=await apiPost({action:'saveConfig',key:k,value:val});if(!r||!r.ok){toast('No se pudo guardar: '+((r&&r.error)||'sin respuesta'),'err');return false;}}
  catch(e){toast('Sin conexión: no se guardó','err');return false;}
  cfg[k]=val;return true;
}
async function carGuardarTest(){
  var t=carTestPrev||carCalcTest();if(!t)return;
  var h=CARRERA.perfilDe(DB.config,paAtletaActual).historial.filter(function(x){return !(x.fecha===t.fecha&&x.metodo===t.metodo);});
  h.push(t);
  if(await carGuardarPerfil(paAtletaActual,h)){toast('✅ Test guardado: zonas de carrera actualizadas');paRenderCarrera(paAtletaActual);}
}
async function carBorrarTest(idx){
  if(!confirm('¿Borrar este test?'))return;
  var h=CARRERA.perfilDe(DB.config,paAtletaActual).historial;h.splice(idx,1);
  if(await carGuardarPerfil(paAtletaActual,h)){toast('Test borrado');paRenderCarrera(paAtletaActual);}
}

// ── Editor de resistencia: zonas del atleta y TSS estimado ──
function resCarreraAyudas(){
  var box=document.getElementById('res-carrera-perfil');if(!box||!window.CARRERA||typeof editingRes==='undefined'||!editingRes)return;
  var disc=document.getElementById('res-disciplina').value;
  if(!CARRERA.esCarrera({disciplina:disc})){box.innerHTML='';box.style.display='none';return;}
  box.style.display='block';
  var plan=editingRes.tipo==='plantilla',at=plan?'':document.getElementById('res-atleta').value;
  var p=at?CARRERA.perfilDe(DB.config,at).actual:null,Z=CARRERA.zonas(p);
  var est=CARRERA.estimarTSS({minutos:document.getElementById('res-duracion').value,km:document.getElementById('res-distancia').value,ritmo:document.getElementById('res-ritmo').value,rpe:document.getElementById('res-rpe').value,zonas:editingRes.zonas},p);
  var h='';
  if(p){
    h+='<div style="font-size:12px;color:var(--text-dim);margin-bottom:6px">Zonas de <b>'+carEsc(at)+'</b> (umbral '+CARRERA.fmtRitmo(p.ritmo_umbral)+'/km) · pulsa para añadirla a la sesión:</div><div style="display:flex;gap:6px;flex-wrap:wrap">'
      +Z.map(function(z){return '<button type="button" class="btn btn-secondary btn-xs" style="border-left:4px solid '+z.color+'" onclick="resAddZonaAtleta(\''+z.z+'\')" title="'+carEsc(z.hr)+'"><b>'+z.z+'</b> '+carEsc(z.pace)+'</button>';}).join('')+'</div>';
  }else if(!plan&&at){
    h+='<div style="font-size:12px;color:var(--text-muted)">'+carEsc(at)+' no tiene test de carrera: hazlo en su perfil → Carrera para ver aquí sus ritmos por zona.</div>';
  }
  if(est.tss>0){
    var actual=document.getElementById('res-tss').value;
    h+='<div style="font-size:12px;margin-top:8px">≈ <b>'+est.tss+' TSS</b> <span style="color:var(--text-muted)">(calculado por '+est.fuente+')</span>'
      +(String(actual)!==String(est.tss)?' · <a href="#" onclick="document.getElementById(\'res-tss\').value=\''+est.tss+'\';resCarreraAyudas();return false;">usar</a>':' ✓')+'</div>';
  }
  box.innerHTML=h;
}
function resAddZonaAtleta(zn){
  var at=document.getElementById('res-atleta').value,p=CARRERA.perfilDe(DB.config,at).actual;if(!p)return;
  var z=CARRERA.zonas(p).find(function(x){return x.z===zn;});if(!z)return;
  if(!editingRes.zonas)editingRes.zonas=[];
  var i=editingRes.zonas.findIndex(function(x){return String(x.nombre||'').trim().toUpperCase()===zn;});
  var row={nombre:zn,hr:z.hr,pace:z.pace,watts:'—'};
  if(i>-1)editingRes.zonas[i]=row;else editingRes.zonas.push(row);
  editingRes.zonas.sort(function(a,b){return String(a.nombre).localeCompare(String(b.nombre));});
  renderZonas();resCarreraAyudas();
}
