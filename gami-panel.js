/* GymCoach Pro · Panel del entrenador → Resultados (gamificación)
   Ranking por grupo, cumplimiento, ficha de cada atleta, retos y reglas de puntos.
   Los datos vienen de la acción getGamificacion; retos y reglas se guardan en Config (gami_retos, gami_reglas). */
(function(){
var GP=null,GP_GRUPO='',GP_RANGO='semana',GP_SEL='',GP_CARGANDO=false;
var css=''
+'#page-resultados .gp-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:18px}'
+'#page-resultados .gp-kpi{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:14px 16px}'
+'#page-resultados .gp-kpi b{display:block;font-size:26px;font-weight:800;line-height:1.1}#page-resultados .gp-kpi span{font-size:12px;color:var(--text-dim)}'
+'.gp-cols{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:16px;align-items:start}'
+'@media(max-width:1000px){.gp-cols{grid-template-columns:1fr}#page-resultados .gp-kpis{grid-template-columns:repeat(2,1fr)}}'
+'.gp-card{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:16px;margin-bottom:16px}'
+'.gp-card h3{font-size:15px;font-weight:700;margin:0 0 12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}'
+'.gp-card h3 a{font-size:12px;font-weight:600;color:var(--accent-ink);cursor:pointer}'
+'.gp-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}'
+'.gp-bar select{padding:7px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);font-size:13px}'
+'.gp-seg{display:inline-flex;background:var(--surface2,#eef1f6);border-radius:9px;padding:3px}.gp-seg button{border:none;background:transparent;padding:6px 12px;border-radius:7px;font-size:12.5px;font-weight:600;color:var(--text-dim);cursor:pointer}.gp-seg button.on{background:var(--surface);color:var(--text);box-shadow:0 1px 2px rgba(0,0,0,.08)}'
+'.gp-tab{width:100%;border-collapse:collapse;font-size:13px}.gp-tab th{font-size:11px;text-transform:uppercase;letter-spacing:.5px;color:var(--text-dim);font-weight:600;text-align:right;padding:6px 8px;border-bottom:1px solid var(--border);white-space:nowrap}'
+'.gp-tab th:nth-child(-n+2){text-align:left}.gp-tab td{padding:9px 8px;border-bottom:1px solid var(--border);text-align:right;white-space:nowrap}.gp-tab td:nth-child(-n+2){text-align:left}'
+'.gp-tab tr.r{cursor:pointer}.gp-tab tr.r:hover td{background:rgba(0,0,0,.025)}.gp-tab tr.sel td{background:rgba(212,161,58,.10)}'
+'.gp-pos{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;font-size:12px;font-weight:800;background:#eef1f6;color:#566177}'
+'.gp-pos.p1{background:#e9c36a;color:#4a3405}.gp-pos.p2{background:#cfd4da;color:#3a3f45}.gp-pos.p3{background:#dca77f;color:#4a2a12}'
+'.gp-nm b{font-weight:700}.gp-nm span{display:block;font-size:11.5px;color:var(--text-dim)}'
+'.gp-pc{display:inline-block;min-width:42px;padding:2px 7px;border-radius:6px;font-weight:700;font-size:12px;text-align:center}'
+'.gp-pc.a{background:#e8f3ea;color:#2f6b33}.gp-pc.m{background:#fbf1dc;color:#8a5a00}.gp-pc.b{background:#fdecec;color:#b42318}.gp-pc.n{background:#eef1f6;color:#7f8aa0}'
+'.gp-fl{color:#d9602b;font-weight:700}'
+'.gp-ring{--p:0;width:64px;height:64px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(#d4a13a calc(var(--p)*1%),#eef1f6 0);flex:none}.gp-ring div{width:52px;height:52px;border-radius:50%;background:var(--surface);display:grid;place-items:center;line-height:1;text-align:center}.gp-ring b{font-size:20px;font-weight:800;display:block}.gp-ring span{font-size:8.5px;color:var(--text-dim);text-transform:uppercase}'
+'.gp-det-h{display:flex;gap:14px;align-items:center;margin-bottom:14px}.gp-det-h .n{font-size:17px;font-weight:800}.gp-det-h .s{font-size:12.5px;color:var(--text-dim)}'
+'.gp-mini{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px}.gp-mini div{background:#f6f7fa;border-radius:10px;padding:9px;text-align:center}.gp-mini b{display:block;font-size:17px;font-weight:800}.gp-mini span{font-size:11px;color:var(--text-dim)}'
+'.gp-ch{display:flex;align-items:flex-end;gap:5px;height:90px;margin:4px 0 14px}.gp-ch div{flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:3px;height:100%}.gp-ch i{display:block;width:100%;border-radius:4px 4px 2px 2px;background:#f1e3c2;min-height:2px}.gp-ch div:last-child i{background:#d4a13a}.gp-ch span{font-size:9.5px;color:var(--text-dim)}'
+'.gp-lg{display:flex;flex-wrap:wrap;gap:6px}.gp-lg span{font-size:11.5px;padding:4px 9px;border-radius:20px;background:#fbf1dc;color:#7a5200;font-weight:600}.gp-lg span.no{background:#f3f4f7;color:#9aa3b5;font-weight:500}'
+'.gp-reto{border:1px solid var(--border);border-radius:12px;padding:12px;margin-bottom:10px}.gp-reto .t{display:flex;justify-content:space-between;gap:8px}.gp-reto .t b{font-size:14px}.gp-reto .t span{font-size:12px;color:var(--text-dim)}'
+'.gp-reto .d{font-size:12px;color:var(--text-dim);margin:2px 0 8px}.gp-pb{height:7px;border-radius:4px;background:#eef1f6;overflow:hidden}.gp-pb i{display:block;height:100%;background:#d4a13a;border-radius:4px}'
+'.gp-reto .top{font-size:12px;color:var(--text-dim);margin-top:7px}.gp-reto .acc{display:flex;gap:10px;margin-top:8px}.gp-reto .acc a{font-size:12px;color:var(--accent-ink);cursor:pointer;font-weight:600}.gp-reto .acc a.del{color:var(--red)}'
+'.gp-reglas{display:grid;grid-template-columns:1fr 1fr;gap:4px 14px}.gp-reglas label{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12.5px;padding:5px 0;border-bottom:1px solid var(--border)}.gp-reglas input{width:70px;padding:5px 7px;border:1px solid var(--border);border-radius:6px;text-align:right;font-size:13px}'
+'.gp-vacio{font-size:13px;color:var(--text-dim);padding:12px 0}';
var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function num(n){return Math.round(n||0).toLocaleString('es-ES');}
function norm(s){return String(s||'').replace(/\s+/g,' ').trim().toLowerCase();}
function pc(v){if(v==null)return '<span class="gp-pc n">–</span>';return '<span class="gp-pc '+(v>=80?'a':v>=50?'m':'b')+'">'+v+'%</span>';}
function fCorta(f){return new Date(f+'T12:00:00').toLocaleDateString('es-ES',{day:'numeric',month:'short'});}
var TIPOS={sesiones:'Sesiones completadas',km:'Kilómetros',minutos:'Minutos de entrenamiento',bienestar:'Días con bienestar',puntos:'Puntos',kg:'Kg levantados',actividades:'Actividades propias'};
var UNI={sesiones:'sesiones',km:'km',minutos:'min',bienestar:'días',puntos:'pts',kg:'kg',actividades:'actividades'};
var REGLAS=[['ses_gym','Sesión de gimnasio completada'],['ses_res','Sesión de resistencia completada'],['libre','Entreno extra del reloj'],['rpe','RPE anotado'],['wellness','Bienestar del día'],['actividad','Actividad propia'],['pr','Nueva mejor marca'],['semana_perfecta','Semana perfecta'],['racha_bienestar','Cada 7 días de bienestar']];

window.gpCargar=async function(fresco){
  if(GP_CARGANDO)return;GP_CARGANDO=true;
  var box=document.getElementById('gp-root');if(box&&!GP)box.innerHTML='<div class="gp-vacio">Calculando resultados de todos los atletas… (la primera vez tarda unos segundos)</div>';
  try{var r=await api({action:'getGamificacion',fresco:fresco?'1':''});
    if(r&&r.ok)GP=r;else if(!GP){GP_CARGANDO=false;if(box)box.innerHTML='<div class="gp-vacio">No se han podido cargar los resultados: '+esc((r&&r.error)||'error')+'</div>';return;}
  }catch(e){}
  GP_CARGANDO=false;window.gpRender();
};
window.gpSet=function(k,v){if(k==='grupo'){GP_GRUPO=v;GP_SEL='';}if(k==='rango')GP_RANGO=v;if(k==='sel')GP_SEL=(GP_SEL===v?'':v);window.gpRender();};

window.gpRender=function(){
  var box=document.getElementById('gp-root');if(!box)return;
  if(!GP){window.gpCargar();return;}
  var grupos=(GP.grupos||[]).slice().sort(function(x,y){function t(g,k){return g.filas.reduce(function(s,f){return s+(f.puntos[k]||0);},0);}return t(y,'semana')-t(x,'semana')||t(y,'total')-t(x,'total');});
  if(!GP_GRUPO||!grupos.some(function(g){return g.id===GP_GRUPO;}))GP_GRUPO=grupos.length?grupos[0].id:'';
  var g=grupos.filter(function(x){return x.id===GP_GRUPO;})[0];
  var ats=Object.keys(GP.atletas||{}).map(function(k){return GP.atletas[k];});
  var activos=ats.filter(function(a){return a.puntos.semana>0;}).length,ptsSem=0,cu=[],retosAct=(GP.retos||[]).filter(function(r){return r.hasta>=GP.hoy;}).length;
  ats.forEach(function(a){ptsSem+=a.puntos.semana;if(a.cumpl&&a.cumpl.pct!=null)cu.push(a.cumpl.pct);});
  var cuMed=cu.length?Math.round(cu.reduce(function(s,x){return s+x;},0)/cu.length):null;
  var h='<div class="gp-kpis">'
    +'<div class="gp-kpi"><b>'+activos+' <span style="font-size:14px;font-weight:600">/ '+ats.length+'</span></b><span>atletas con puntos esta semana</span></div>'
    +'<div class="gp-kpi"><b>'+num(ptsSem)+'</b><span>puntos sumados esta semana</span></div>'
    +'<div class="gp-kpi"><b>'+(cuMed==null?'–':cuMed+'%')+'</b><span>cumplimiento medio (28 días)</span></div>'
    +'<div class="gp-kpi"><b>'+retosAct+'</b><span>retos activos</span></div></div>';
  h+='<div class="gp-cols"><div>';
  // Ranking
  h+='<div class="gp-card"><h3>Ranking <a onclick="gpCargar(true)">↻ Recalcular</a></h3><div class="gp-bar">'
    +'<select onchange="gpSet(\'grupo\',this.value)">'+grupos.map(function(x){return '<option value="'+esc(x.id)+'"'+(x.id===GP_GRUPO?' selected':'')+'>'+esc(x.nombre)+' ('+x.filas.length+')</option>';}).join('')+'</select>'
    +'<div class="gp-seg">'+[['semana','Semana'],['mes','Mes'],['total','Temporada']].map(function(x){return '<button class="'+(GP_RANGO===x[0]?'on':'')+'" onclick="gpSet(\'rango\',\''+x[0]+'\')">'+x[1]+'</button>';}).join('')+'</div></div>';
  if(!g)h+='<div class="gp-vacio">No hay atletas activos.</div>';
  else{
    var fil=g.filas.slice().sort(function(a,b){return b.puntos[GP_RANGO]-a.puntos[GP_RANGO]||b.puntos.total-a.puntos.total||a.nombre.localeCompare(b.nombre);});
    h+='<div style="overflow-x:auto"><table class="gp-tab"><thead><tr><th>#</th><th>Atleta</th><th>Puntos</th><th>Racha</th><th>Sesiones</th><th>Bienestar</th><th>RPE</th></tr></thead><tbody>';
    var pos=0,prev=null;
    fil.forEach(function(f,i){
      if(prev===null||f.puntos[GP_RANGO]!==prev)pos=i+1;prev=f.puntos[GP_RANGO];
      var c=f.cumpl||{};
      h+='<tr class="r'+(norm(GP_SEL)===norm(f.nombre)?' sel':'')+'" onclick="gpSet(\'sel\',\''+esc(f.nombre).replace(/'/g,"\\'")+'\')">'
        +'<td><span class="gp-pos'+(pos<=3&&f.puntos[GP_RANGO]>0?' p'+pos:'')+'">'+pos+'</span></td>'
        +'<td class="gp-nm"><b>'+esc(f.nombre)+'</b><span>Nivel '+f.nivel.n+' · '+esc(f.nivel.nombre)+'</span></td>'
        +'<td><b>'+num(f.puntos[GP_RANGO])+'</b></td>'
        +'<td>'+(f.racha_semanas?'<span class="gp-fl">'+f.racha_semanas+' sem</span>':'–')+'</td>'
        +'<td title="'+(c.plan?c.hechas+' de '+c.plan:'sin plan')+'">'+pc(c.pct)+'</td><td>'+pc(c.wellness_pct)+'</td><td>'+pc(c.rpe_pct)+'</td></tr>';
    });
    h+='</tbody></table></div><div style="font-size:11.5px;color:var(--text-dim);margin-top:8px">Sesiones, bienestar y RPE: últimos 28 días. Los atletas ven este ranking (solo puntos, nivel y racha)'+(GP.reglas&&GP.reglas.ranking_atletas===false?' — <b>ahora mismo desactivado</b>':'')+'.</div>';
  }
  h+='</div>';
  // Retos
  h+='<div class="gp-card"><h3>Retos <a onclick="gpRetoEditar()">+ Nuevo reto</a></h3>';
  var retos=GP.retos||[];
  if(!retos.length)h+='<div class="gp-vacio">Aún no hay retos. Crea uno (p. ej. «12 sesiones en diciembre» o «300 km entre todo el equipo») y aparecerá en la app de los atletas.</div>';
  retos.forEach(function(r){
    var eq=(GP.grupos||[]).filter(function(x){return x.id===r.equipo;})[0];
    var hechos=r.prog.filter(function(p){return p.fin;}).length,v=r.alcance==='grupo'?r.total:null;
    var pct=r.alcance==='grupo'?Math.min(100,Math.round(r.total/r.objetivo*100)):(r.prog.length?Math.round(hechos/r.prog.length*100):0);
    h+='<div class="gp-reto"><div class="t"><b>'+esc(r.titulo)+'</b><span>'+fCorta(r.desde)+' – '+fCorta(r.hasta)+(r.hasta<GP.hoy?' · terminado':'')+'</span></div>'
      +'<div class="d">'+esc(TIPOS[r.tipo]||r.tipo)+': '+num(r.objetivo)+' '+(UNI[r.tipo]||'')+' · '+(r.alcance==='grupo'?'entre todo el grupo':'cada atleta')+' · '+(eq?esc(eq.nombre):'todos los atletas')+(r.puntos?' · +'+num(r.puntos)+' pts':'')+'</div>'
      +'<div class="gp-pb"><i style="width:'+pct+'%"></i></div>'
      +'<div class="top">'+(r.alcance==='grupo'?num(v)+' de '+num(r.objetivo)+' '+(UNI[r.tipo]||''):hechos+' de '+r.prog.length+' atletas lo han conseguido')
      +(r.prog.length?' · Va primero: '+esc(r.prog[0].nombre)+' ('+num(r.prog[0].v)+')':'')+'</div>'
      +'<div class="acc"><a onclick="gpRetoEditar(\''+esc(r.id)+'\')">Editar</a><a class="del" onclick="gpRetoBorrar(\''+esc(r.id)+'\')">Quitar</a></div></div>';
  });
  h+='</div></div><div>';
  // Ficha del atleta seleccionado
  var a=null;if(GP_SEL)Object.keys(GP.atletas).forEach(function(k){if(norm(k)===norm(GP_SEL))a=GP.atletas[k];});
  h+='<div class="gp-card">';
  if(!a)h+='<h3>Ficha del atleta</h3><div class="gp-vacio">Pincha en un atleta del ranking para ver su progreso, rachas, logros y mejores marcas.</div>';
  else{
    var se=a.serie||[],mx=Math.max.apply(null,se.map(function(s){return s.pts;}).concat([1]));
    var defs=GP.logros_def||[];
    h+='<div class="gp-det-h"><div class="gp-ring" style="--p:'+a.nivel.pct+'"><div><span>Nivel</span><b>'+a.nivel.n+'</b></div></div><div><div class="n">'+esc(a.nombre)+'</div><div class="s">'+esc(a.nivel.nombre)+' · '+num(a.puntos.total)+' pts en la temporada · +'+num(a.puntos.semana)+' esta semana</div></div></div>'
      +'<div class="gp-mini"><div><b>'+a.rachas.semanas+'</b><span>semanas cumpliendo</span></div><div><b>'+a.rachas.bienestar+'</b><span>días de bienestar</span></div><div><b>'+a.rachas.perfectas+'</b><span>semanas perfectas</span></div>'
      +'<div><b>'+num(a.totales.sesiones)+'</b><span>sesiones</span></div><div><b>'+(a.totales.kg>=1000?(a.totales.kg/1000).toLocaleString('es-ES',{maximumFractionDigits:1})+' t':num(a.totales.kg)+' kg')+'</b><span>levantado</span></div><div><b>'+(a.totales.km||0).toLocaleString('es-ES',{maximumFractionDigits:1})+'</b><span>km</span></div></div>'
      +'<div style="font-size:12px;font-weight:600;color:var(--text-dim)">Puntos por semana</div><div class="gp-ch">'+se.map(function(s){var d=new Date(s.lunes+'T12:00:00');return '<div title="'+s.pts+' pts · '+s.ses+' sesiones"><i style="height:'+Math.max(2,Math.round(s.pts/mx*70))+'px"></i><span>'+d.getDate()+'/'+(d.getMonth()+1)+'</span></div>';}).join('')+'</div>'
      +'<div style="font-size:12px;font-weight:600;color:var(--text-dim);margin-bottom:6px">Logros ('+a.logros.length+' de '+defs.length+')</div><div class="gp-lg">'+defs.map(function(l){return '<span class="'+(a.logros.indexOf(l.id)>=0?'':'no')+'" title="'+esc(l.desc)+'">'+esc(l.nombre)+'</span>';}).join('')+'</div>';
    if((a.prs||[]).length)h+='<div style="font-size:12px;font-weight:600;color:var(--text-dim);margin:14px 0 4px">Últimas mejores marcas</div>'+a.prs.map(function(p){return '<div style="display:flex;justify-content:space-between;font-size:12.5px;padding:5px 0;border-top:1px solid var(--border)"><span>'+esc(p.ej)+' <span style="color:var(--text-dim)">· '+fCorta(p.f)+'</span></span><b>'+p.kg+' kg × '+p.reps+' <span style="color:var(--text-dim);font-weight:500">(antes '+p.antes+')</span></b></div>';}).join('');
  }
  h+='</div>';
  // Reglas
  var R=GP.reglas||{};
  h+='<div class="gp-card"><h3>Puntos y ajustes <a onclick="gpReglasGuardar()">Guardar</a></h3><div class="gp-reglas">'
    +REGLAS.map(function(x){return '<label>'+x[1]+'<input type="number" min="0" step="5" id="gpr-'+x[0]+'" value="'+(R[x[0]]==null?'':R[x[0]])+'"></label>';}).join('')+'</div>'
    +'<div class="form-group" style="margin-top:12px"><label>Inicio de temporada</label><input type="date" id="gpr-inicio" value="'+esc(R.inicio||GP.inicio)+'"></div>'
    +'<label style="display:flex;gap:8px;align-items:center;font-size:13px;margin-bottom:10px"><input type="checkbox" id="gpr-rank"'+(R.ranking_atletas===false?'':' checked')+'> Los atletas ven el ranking de su grupo</label>'
    +'<div style="font-size:11px;color:var(--text-dim);text-transform:uppercase;letter-spacing:1px;margin:6px 0">Equipos fuera del ranking</div>'
    +'<div style="display:flex;flex-direction:column;gap:4px;max-height:140px;overflow:auto">'+((window.DB&&DB.equipos)||[]).map(function(e){return '<label style="display:flex;gap:8px;font-size:13px"><input type="checkbox" class="gpr-ex" value="'+esc(e.id)+'"'+((R.excluir_equipos||[]).indexOf(e.id)>=0?' checked':'')+'> '+esc(e.nombre)+'</label>';}).join('')+'</div>'
    +'<div style="font-size:11.5px;color:var(--text-dim);margin-top:10px">Los niveles van de 1 (Inicio) a 10 (Leyenda, 15.000 pts). Los puntos se calculan solos con lo que registran los atletas; los cambios aquí recalculan toda la temporada.</div></div>';
  h+='</div></div>';
  box.innerHTML=h;
};

async function guardaCfg(k,v){
  var r=await apiPost({action:'saveConfig',key:k,value:v});
  if(r&&r.ok){toast('Guardado');GP=null;window.gpCargar(true);}else toast((r&&r.error)||'No se pudo guardar','err');
}
function retosCfg(){return (GP.retos||[]).map(function(r){return {id:r.id,titulo:r.titulo,desc:r.desc,tipo:r.tipo,objetivo:r.objetivo,alcance:r.alcance,equipo:r.equipo,desde:r.desde,hasta:r.hasta,puntos:r.puntos};});}
window.gpReglasGuardar=function(){
  var v={};REGLAS.forEach(function(x){var n=document.getElementById('gpr-'+x[0]).value;if(n!=='')v[x[0]]=Math.max(0,parseInt(n,10)||0);});
  v.inicio=document.getElementById('gpr-inicio').value||'';
  v.ranking_atletas=document.getElementById('gpr-rank').checked;
  v.excluir_equipos=[].slice.call(document.querySelectorAll('.gpr-ex:checked')).map(function(i){return i.value;});
  guardaCfg('gami_reglas',v);
};
window.gpRetoBorrar=function(id){
  if(!confirm('¿Quitar este reto? Los atletas dejarán de verlo y no sumará más puntos.'))return;
  guardaCfg('gami_retos',retosCfg().filter(function(r){return r.id!==id;}));
};
window.gpRetoEditar=function(id){
  var r=id?retosCfg().filter(function(x){return x.id===id;})[0]:null;
  var hoy=GP.hoy,fin=new Date(hoy+'T12:00:00');fin.setDate(fin.getDate()+27);
  r=r||{id:'',titulo:'',desc:'',tipo:'sesiones',objetivo:10,alcance:'individual',equipo:'',desde:hoy,hasta:fin.toISOString().slice(0,10),puntos:150};
  var m=document.getElementById('modal-gpreto');
  if(!m){m=document.createElement('div');m.className='modal-overlay';m.id='modal-gpreto';document.body.appendChild(m);}
  var eqs=(window.DB&&DB.equipos)||[];
  m.innerHTML='<div class="modal"><div style="font-size:18px;font-weight:700;margin-bottom:16px">'+(id?'Editar reto':'Nuevo reto')+'</div>'
    +'<div class="form-group"><label>Título</label><input id="gpt-titulo" value="'+esc(r.titulo)+'" placeholder="Ej.: Diciembre sin fallar"></div>'
    +'<div class="form-group"><label>Descripción (opcional)</label><input id="gpt-desc" value="'+esc(r.desc)+'" placeholder="Lo que verá el atleta"></div>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div class="form-group"><label>Qué se cuenta</label><select id="gpt-tipo">'+Object.keys(TIPOS).map(function(k){return '<option value="'+k+'"'+(r.tipo===k?' selected':'')+'>'+TIPOS[k]+'</option>';}).join('')+'</select></div>'
    +'<div class="form-group"><label>Objetivo</label><input id="gpt-obj" type="number" min="1" value="'+esc(r.objetivo)+'"></div></div>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div class="form-group"><label>Quién</label><select id="gpt-alc"><option value="individual"'+(r.alcance!=='grupo'?' selected':'')+'>Cada atleta por su cuenta</option><option value="grupo"'+(r.alcance==='grupo'?' selected':'')+'>Entre todo el equipo</option></select></div>'
    +'<div class="form-group"><label>Equipo</label><select id="gpt-eq"><option value="">Todos los atletas</option>'+eqs.map(function(e){return '<option value="'+esc(e.id)+'"'+(r.equipo===e.id?' selected':'')+'>'+esc(e.nombre)+'</option>';}).join('')+'</select></div></div>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px"><div class="form-group"><label>Desde</label><input id="gpt-desde" type="date" value="'+esc(r.desde)+'"></div><div class="form-group"><label>Hasta</label><input id="gpt-hasta" type="date" value="'+esc(r.hasta)+'"></div><div class="form-group"><label>Puntos premio</label><input id="gpt-pts" type="number" min="0" step="10" value="'+esc(r.puntos)+'"></div></div>'
    +'<div style="font-size:12px;color:var(--text-dim);margin-bottom:14px">Un reto «entre todo el equipo» necesita un equipo. Al conseguirlo, cada atleta que haya aportado recibe los puntos.</div>'
    +'<div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-secondary" onclick="document.getElementById(\'modal-gpreto\').classList.remove(\'open\')">Cancelar</button><button class="btn btn-primary" onclick="gpRetoGuardar(\''+esc(r.id)+'\')">Guardar reto</button></div></div>';
  m.classList.add('open');
};
window.gpRetoGuardar=function(id){
  var v=function(x){return document.getElementById(x).value;};
  var r={id:id||('reto_'+Date.now()),titulo:v('gpt-titulo').trim(),desc:v('gpt-desc').trim(),tipo:v('gpt-tipo'),objetivo:parseFloat(v('gpt-obj'))||0,
    alcance:v('gpt-alc'),equipo:v('gpt-eq'),desde:v('gpt-desde'),hasta:v('gpt-hasta'),puntos:parseInt(v('gpt-pts'),10)||0};
  if(!r.titulo){toast('Ponle un título','err');return;}
  if(r.objetivo<=0){toast('El objetivo tiene que ser mayor que 0','err');return;}
  if(!r.desde||!r.hasta||r.hasta<r.desde){toast('Revisa las fechas','err');return;}
  if(r.alcance==='grupo'&&!r.equipo){toast('Un reto de equipo necesita un equipo','err');return;}
  var lst=retosCfg().filter(function(x){return x.id!==r.id;});lst.push(r);
  document.getElementById('modal-gpreto').classList.remove('open');
  guardaCfg('gami_retos',lst);
};
})();
