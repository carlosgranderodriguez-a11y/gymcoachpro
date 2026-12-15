/* GymCoach Pro · Resultados del atleta (gamificación)
   Puntos, nivel, rachas, retos, ranking de su grupo, progreso, cumplimiento y logros.
   Todo lo calcula el servidor (acción getGamificacion) con lo que el atleta ya registra. */
(function(){
var G=null,GRANGO='semana',GCARGANDO=false;
var css=''
+'.gm-card{display:flex;align-items:center;gap:14px;background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:12px 14px;margin-bottom:26px;cursor:pointer}'
+'.gm-ring{--p:0;width:52px;height:52px;border-radius:50%;flex:none;display:grid;place-items:center;background:conic-gradient(var(--gm-acc) calc(var(--p)*1%),var(--surface2) 0)}'
+'.gm-ring>div{width:42px;height:42px;border-radius:50%;background:var(--surface);display:grid;place-items:center;line-height:1;text-align:center}'
+'.gm-ring b{font-size:17px;font-weight:800;display:block}.gm-ring span{font-size:8.5px;color:var(--text-dim);text-transform:uppercase;letter-spacing:.5px}'
+'.gm-card .tx{flex:1;min-width:0}.gm-card .tx b{display:block;font-size:15.5px}.gm-card .tx span{font-size:12.5px;color:var(--text-dim)}'
+'.gm-card .pts{text-align:right}.gm-card .pts b{display:block;font-size:19px;font-weight:800;color:var(--gm-acc-ink)}.gm-card .pts span{font-size:11px;color:var(--text-dim)}'
+'.gm-card .fl{display:flex;align-items:center;gap:4px;font-size:12px;font-weight:700;color:var(--gm-fire);margin-top:2px}.gm-card .fl svg{width:14px;height:14px}'
+':root{--gm-acc:#d4a13a;--gm-acc-ink:#a06f12;--gm-fire:#d9602b;--gm-soft:rgba(212,161,58,.12)}'
+'html:not([data-tema="claro"]){--gm-acc-ink:#e8b85a}'
+'.gm-hero{border-radius:20px;padding:20px;background:var(--ce-hero,#163d2a);color:#fff;margin-bottom:18px}'
+'.gm-hero .top{display:flex;align-items:center;gap:16px}'
+'.gm-hero .gm-ring{width:74px;height:74px;background:conic-gradient(#e9c36a calc(var(--p)*1%),rgba(255,255,255,.14) 0)}'
+'.gm-hero .gm-ring>div{width:60px;height:60px;background:var(--ce-hero,#163d2a)}.gm-hero .gm-ring b{font-size:24px}.gm-hero .gm-ring span{color:rgba(255,255,255,.7)}'
+'.gm-hero .nv{font-size:12px;letter-spacing:1px;text-transform:uppercase;color:rgba(255,255,255,.7)}.gm-hero .nn{font-size:25px;font-weight:800;line-height:1.1;margin:2px 0}'
+'.gm-hero .sub{font-size:13px;color:rgba(255,255,255,.75)}'
+'.gm-hero .bar{height:7px;border-radius:4px;background:rgba(255,255,255,.14);margin-top:16px;overflow:hidden}.gm-hero .bar i{display:block;height:100%;background:#e9c36a;border-radius:4px}'
+'.gm-hero .bl{display:flex;justify-content:space-between;font-size:11.5px;color:rgba(255,255,255,.7);margin-top:6px}'
+'.gm-hero .kp{display:flex;gap:8px;margin-top:16px}.gm-hero .kp div{flex:1;background:rgba(255,255,255,.08);border-radius:12px;padding:9px 6px;text-align:center}'
+'.gm-hero .kp b{display:block;font-size:19px;font-weight:800}.gm-hero .kp span{font-size:11px;color:rgba(255,255,255,.7)}'
+'.gm-h{display:flex;justify-content:space-between;align-items:baseline;margin:22px 0 10px}.gm-h h3{font-size:18px;font-weight:800}.gm-h span{font-size:12px;color:var(--text-dim)}'
+'.gm-box{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:14px}'
+'.gm-rachas{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}'
+'.gm-r{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:12px 8px;text-align:center}'
+'.gm-r .ic{width:34px;height:34px;border-radius:10px;margin:0 auto 6px;display:grid;place-items:center;background:var(--gm-soft);color:var(--gm-acc-ink)}.gm-r .ic svg{width:18px;height:18px}'
+'.gm-r.fire .ic{background:rgba(217,96,43,.12);color:var(--gm-fire)}'
+'.gm-r b{display:block;font-size:22px;font-weight:800;line-height:1.1}.gm-r span{font-size:11px;color:var(--text-dim);display:block;line-height:1.25}.gm-r em{font-style:normal;font-size:10.5px;color:var(--text-muted)}'
+'.gm-reto{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:14px;margin-bottom:8px}'
+'.gm-reto .t{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}.gm-reto .t b{font-size:15px}.gm-reto .t .pz{font-size:12px;font-weight:700;color:var(--gm-acc-ink);white-space:nowrap}'
+'.gm-reto .d{font-size:12.5px;color:var(--text-dim);margin:3px 0 10px}'
+'.gm-pb{height:8px;border-radius:4px;background:var(--surface2);overflow:hidden}.gm-pb i{display:block;height:100%;border-radius:4px;background:var(--gm-acc)}'
+'.gm-reto .v{display:flex;justify-content:space-between;font-size:12px;color:var(--text-dim);margin-top:6px}.gm-reto.ok{border-color:var(--gm-acc)}'
+'.gm-tabs{display:flex;gap:4px;background:var(--surface2);border-radius:11px;padding:3px;margin-bottom:10px}'
+'.gm-tabs button{flex:1;border:none;background:transparent;padding:8px 4px;border-radius:9px;font-size:13px;font-weight:600;color:var(--text-dim);cursor:pointer}'
+'.gm-tabs button.on{background:var(--surface);color:var(--text);box-shadow:0 1px 3px rgba(0,0,0,.08)}'
+'.gm-rk{display:flex;align-items:center;gap:12px;padding:11px 4px;border-top:1px solid var(--border)}.gm-rk:first-child{border-top:none}'
+'.gm-rk .ps{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:800;background:var(--surface2);color:var(--text-dim);flex:none}'
+'.gm-rk .ps.p1{background:#e9c36a;color:#4a3405}.gm-rk .ps.p2{background:#cfd4da;color:#3a3f45}.gm-rk .ps.p3{background:#dca77f;color:#4a2a12}'
+'.gm-rk .nm{flex:1;min-width:0}.gm-rk .nm b{display:block;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gm-rk .nm span{font-size:11.5px;color:var(--text-dim)}'
+'.gm-rk .pt{font-size:16px;font-weight:800;text-align:right}.gm-rk .pt span{display:block;font-size:10.5px;color:var(--text-dim);font-weight:500}'
+'.gm-rk.yo{background:var(--gm-soft);border-radius:12px;border-top-color:transparent}.gm-rk.yo+.gm-rk{border-top-color:transparent}'
+'.gm-gn{font-size:12px;font-weight:700;color:var(--text-dim);text-transform:uppercase;letter-spacing:.6px;margin:2px 4px 4px}'
+'.gm-chart{display:flex;align-items:flex-end;gap:6px;height:110px;padding-top:14px}'
+'.gm-chart .c{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:4px}'
+'.gm-chart .c i{display:block;width:100%;max-width:30px;border-radius:6px 6px 3px 3px;background:rgba(212,161,58,.28);min-height:3px}.gm-chart .c.act i{background:var(--gm-acc)}'
+'.gm-chart .c span{font-size:10px;color:var(--text-dim)}.gm-chart .c b{font-size:10.5px;font-weight:700;color:var(--text-dim)}'
+'.gm-tot{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:14px;border-top:1px solid var(--border);padding-top:12px}'
+'.gm-tot div{text-align:center}.gm-tot b{display:block;font-size:17px;font-weight:800}.gm-tot span{font-size:10.5px;color:var(--text-dim)}'
+'.gm-pr{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--border);font-size:13px}.gm-pr:first-child{border-top:none}'
+'.gm-pr .ic{width:28px;height:28px;border-radius:8px;background:var(--gm-soft);color:var(--gm-acc-ink);display:grid;place-items:center;flex:none}.gm-pr .ic svg{width:15px;height:15px}'
+'.gm-pr .n{flex:1}.gm-pr .n span{display:block;font-size:11.5px;color:var(--text-dim)}.gm-pr .k{font-weight:800}'
+'.gm-cu{display:flex;align-items:center;gap:12px;padding:9px 0}.gm-cu .l{width:118px;font-size:13px;font-weight:600}.gm-cu .gm-pb{flex:1}.gm-cu .v{width:44px;text-align:right;font-weight:800;font-size:14px}'
+'.gm-cu .gm-pb i.m{background:#c9a86a}.gm-cu .gm-pb i.b{background:#d9602b}'
+'.gm-lg{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}'
+'.gm-l{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:12px 6px 10px;text-align:center}'
+'.gm-l .md{width:46px;height:46px;border-radius:50%;margin:0 auto 7px;display:grid;place-items:center;background:linear-gradient(145deg,#f3d58a,#d4a13a);color:#4a3405;box-shadow:inset 0 -2px 0 rgba(0,0,0,.12)}'
+'.gm-l .md svg{width:22px;height:22px}.gm-l b{display:block;font-size:12px;line-height:1.2}.gm-l span{display:block;font-size:10.5px;color:var(--text-dim);margin-top:2px;line-height:1.25}'
+'.gm-l.no .md{background:var(--surface2);color:var(--text-muted);box-shadow:none}.gm-l.no b{color:var(--text-dim)}'
+'.gm-l .mp{height:4px;border-radius:2px;background:var(--surface2);margin:6px 8px 0;overflow:hidden}.gm-l .mp i{display:block;height:100%;background:var(--text-muted)}'
+'.gm-ev{display:flex;justify-content:space-between;padding:8px 0;border-top:1px solid var(--border);font-size:13px}.gm-ev:first-child{border-top:none}.gm-ev span{color:var(--text-dim);font-size:12px}.gm-ev b{color:var(--gm-acc-ink)}'
+'.gm-how{font-size:13px}.gm-how div{display:flex;justify-content:space-between;padding:7px 0;border-top:1px solid var(--border)}.gm-how div:first-child{border-top:none}.gm-how b{color:var(--gm-acc-ink)}'
+'.gm-vacio{font-size:13px;color:var(--text-dim);text-align:center;padding:14px 6px}'
+'.gm-est{font-size:12px;color:var(--text-dim);text-align:center;margin:6px 0 0}';
var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

var IC={
  play:'<path d="M7 4.5v15l12-7.5z"/>',
  check:'<circle cx="12" cy="12" r="8.5"/><path d="M8 12.3l2.7 2.7L16 9.6"/>',
  medal:'<circle cx="12" cy="14.5" r="5.5"/><path d="M8.5 3h7l-2 6.2M10.5 9.2L8.5 3"/><path d="M12 12.3v4.4"/>',
  trophy:'<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4"/>',
  star:'<path d="M12 3.8l2.5 5.1 5.6.8-4 3.9 1 5.6-5.1-2.7-5 2.7 1-5.6-4.1-3.9 5.6-.8z"/>',
  crown:'<path d="M4 8l4 4 4-6 4 6 4-4-1.5 10h-13z"/><path d="M5.5 21h13"/>',
  heart:'<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>',
  gauge:'<path d="M4.5 16a8 8 0 1 1 15 0"/><path d="M12 15l3.5-5"/><circle cx="12" cy="15" r="1.2"/>',
  up:'<path d="M4 19h16"/><path d="M7 15l4-4 3 3 5-6"/><path d="M15 8h4v4"/>',
  weight:'<path d="M3 12h18M6.5 8v8M4 9.5v5M17.5 8v8M20 9.5v5"/>',
  route:'<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7"/>',
  flag:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  flame:'<path d="M12 21c-3.6 0-6-2.5-6-5.8 0-3.6 3-5.6 4-9.2 2.6 1.6 4 4 4.2 6.2.8-.6 1.3-1.5 1.5-2.6C17.4 11.2 18 13 18 15.2 18 18.5 15.6 21 12 21z"/>',
  cal:'<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'
};
function svg(k){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(IC[k]||IC.star)+'</svg>';}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function num(n){n=Math.round(n||0);return n.toLocaleString('es-ES');}
function corto(n){var p=String(n||'').replace(/\s*\(.*\)\s*/,'').trim().split(/\s+/);return p.length>1?p[0]+' '+p[1].charAt(0)+'.':p[0];}
function norm(s){return String(s||'').replace(/\s+/g,' ').trim().toLowerCase();}
function clave(){return 'gc_gami_'+norm(window.ATLETA);}
var UNI={sesiones:'sesiones',km:'km',minutos:'min',bienestar:'días',puntos:'pts',kg:'kg',actividades:'actividades'};

window.gamiMarcar=function(){try{localStorage.setItem(clave()+'_sucio','1');}catch(e){}};
window.gamiCargar=async function(forzar){
  if(!window.ATLETA||GCARGANDO)return;
  if(!G){try{G=JSON.parse(localStorage.getItem(clave())||'null');}catch(e){}if(G)pintarTodo();}
  var sucio=false;try{sucio=localStorage.getItem(clave()+'_sucio')==='1';}catch(e){}
  GCARGANDO=true;
  try{
    var r=await api({action:'getGamificacion',atleta:window.ATLETA,fresco:(sucio||forzar)?'1':''});
    if(r&&r.ok){G=r;try{localStorage.setItem(clave(),JSON.stringify(r));localStorage.removeItem(clave()+'_sucio');}catch(e){}}
    else if(!G){G={error:(r&&r.error)||'error'};}
  }catch(e){if(!G)G={error:'sin conexión'};}
  GCARGANDO=false;pintarTodo();
};
function pintarTodo(){window.gamiTarjeta();var p=document.getElementById('page-resultados');if(p&&p.classList.contains('active'))window.gamiRender();}

window.gamiTarjeta=function(){
  var box=document.getElementById('gami-card');if(!box)return;
  if(!G||!G.yo){box.innerHTML='';return;}
  var y=G.yo,racha=y.racha_semanas||0;
  box.innerHTML='<div class="gm-card" onclick="showPage(\'resultados\',null)">'
    +'<div class="gm-ring" style="--p:'+y.nivel.pct+'"><div><span>Nivel</span><b>'+y.nivel.n+'</b></div></div>'
    +'<div class="tx"><b>'+esc(y.nivel.nombre)+'</b><span>Mis resultados y ranking</span>'
    +(racha?'<div class="fl">'+svg('flame')+racha+(racha===1?' semana cumpliendo':' semanas cumpliendo')+'</div>':'')+'</div>'
    +'<div class="pts"><b>+'+num(y.puntos.semana)+'</b><span>pts esta semana</span></div></div>';
};

window.gamiRango=function(r){GRANGO=r;window.gamiRender();};
window.gamiRender=function(){
  var box=document.getElementById('resultados-content');if(!box)return;
  if(!G){box.innerHTML='<div class="gm-vacio">Cargando tus resultados…</div>';window.gamiCargar();return;}
  if(G.error&&!G.yo){box.innerHTML='<div class="gm-vacio">No se han podido cargar tus resultados ('+esc(G.error)+').<br><br><button class="hx-btn" style="max-width:220px;margin:0 auto" onclick="gamiCargar(true)">Reintentar</button></div>';return;}
  if(!G.yo){box.innerHTML='<div class="gm-vacio">Aún no hay resultados para ti.</div>';return;}
  var y=G.yo,h='',nv=y.nivel,falta=nv.hasta-y.puntos.total;
  // Cabecera de nivel
  h+='<div class="gm-hero"><div class="top"><div class="gm-ring" style="--p:'+nv.pct+'"><div><span>Nivel</span><b>'+nv.n+'</b></div></div>'
    +'<div><div class="nv">Tu nivel</div><div class="nn">'+esc(nv.nombre)+'</div><div class="sub">'+num(y.puntos.total)+' puntos esta temporada</div></div></div>'
    +'<div class="bar"><i style="width:'+nv.pct+'%"></i></div><div class="bl"><span>Nivel '+nv.n+'</span><span>'+(falta>0?'Te faltan '+num(falta)+' pts para el nivel '+(nv.n+1):'')+'</span></div>'
    +'<div class="kp"><div><b>+'+num(y.puntos.semana)+'</b><span>esta semana</span></div><div><b>'+num(y.puntos.mes)+'</b><span>este mes</span></div><div><b>'+num(y.totales.sesiones)+'</b><span>sesiones</span></div></div></div>';
  // Rachas
  var rc=y.rachas;
  h+='<div class="gm-h"><h3>Rachas</h3></div><div class="gm-rachas">'
    +'<div class="gm-r fire"><div class="ic">'+svg('flame')+'</div><b>'+rc.semanas+'</b><span>semanas cumpliendo</span><em>mejor: '+rc.mejor_semanas+'</em></div>'
    +'<div class="gm-r"><div class="ic">'+svg('heart')+'</div><b>'+rc.bienestar+'</b><span>días de bienestar</span><em>mejor: '+rc.mejor_bienestar+'</em></div>'
    +'<div class="gm-r"><div class="ic">'+svg('check')+'</div><b>'+rc.sesiones+'</b><span>sesiones seguidas</span><em>'+rc.perfectas+' sem. perfectas</em></div></div>';
  // Retos
  var retos=(G.retos||[]);
  if(retos.length){
    h+='<div class="gm-h"><h3>Retos</h3><span>'+retos.length+' activo'+(retos.length>1?'s':'')+'</span></div>';
    retos.forEach(function(r){
      var v=r.alcance==='grupo'?r.grupo:r.mio.v,pct=Math.min(100,Math.round(v/r.objetivo*100)),ok=v>=r.objetivo,u=UNI[r.tipo]||'';
      var fin=new Date(r.hasta+'T12:00:00').toLocaleDateString('es-ES',{day:'numeric',month:'short'});
      h+='<div class="gm-reto'+(ok?' ok':'')+'"><div class="t"><b>'+esc(r.titulo)+'</b>'+(r.puntos?'<span class="pz">+'+num(r.puntos)+' pts</span>':'')+'</div>'
        +'<div class="d">'+(r.desc?esc(r.desc)+' · ':'')+(r.alcance==='grupo'?'Reto de grupo':'Reto individual')+' · hasta el '+fin+'</div>'
        +'<div class="gm-pb"><i style="width:'+pct+'%"></i></div>'
        +'<div class="v"><span>'+(ok?'Conseguido':num(v)+' de '+num(r.objetivo)+' '+u)+'</span><span>'+(r.alcance==='grupo'?'Tú: '+num(r.mio.v)+' '+u:pct+' %')+'</span></div></div>';
    });
  }
  // Ranking
  if(G.ranking_activo!==false&&(G.grupos||[]).length){
    var lab={semana:'Esta semana',mes:'Este mes',total:'Temporada'};
    h+='<div class="gm-h"><h3>Ranking</h3><span>'+esc(lab[GRANGO])+'</span></div>'
      +'<div class="gm-tabs">'+['semana','mes','total'].map(function(k){return '<button class="'+(GRANGO===k?'on':'')+'" onclick="gamiRango(\''+k+'\')">'+lab[k]+'</button>';}).join('')+'</div>';
    G.grupos.forEach(function(g){
      var fil=g.filas.slice().sort(function(a,b){return b.puntos[GRANGO]-a.puntos[GRANGO]||b.puntos.total-a.puntos.total||a.nombre.localeCompare(b.nombre);});
      h+='<div class="gm-box" style="margin-bottom:10px">'+(G.grupos.length>1||g.nombre.indexOf('Atletas individuales')!==0?'<div class="gm-gn">'+esc(g.nombre)+'</div>':'');
      var pos=0,prev=null;
      fil.forEach(function(f,i){
        if(prev===null||f.puntos[GRANGO]!==prev)pos=i+1;prev=f.puntos[GRANGO];
        var yo=norm(f.nombre)===norm(window.ATLETA);
        h+='<div class="gm-rk'+(yo?' yo':'')+'"><div class="ps'+(pos<=3&&f.puntos[GRANGO]>0?' p'+pos:'')+'">'+pos+'</div>'
          +'<div class="nm"><b>'+esc(yo?'Tú':corto(f.nombre))+'</b><span>Nivel '+f.nivel.n+' · '+esc(f.nivel.nombre)+(f.racha_semanas?' · racha '+f.racha_semanas+' sem.':'')+'</span></div>'
          +'<div class="pt">'+num(f.puntos[GRANGO])+'<span>pts</span></div></div>';
      });
      h+='</div>';
    });
  }
  // Progreso
  var se=y.serie||[],mx=Math.max.apply(null,se.map(function(s){return s.pts;}).concat([1]));
  h+='<div class="gm-h"><h3>Mi progreso</h3><span>puntos por semana</span></div><div class="gm-box"><div class="gm-chart">'
    +se.map(function(s,i){var d=new Date(s.lunes+'T12:00:00');return '<div class="c'+(i===se.length-1?' act':'')+'"><b>'+(s.pts?num(s.pts):'')+'</b><i style="height:'+Math.max(3,Math.round(s.pts/mx*80))+'px"></i><span>'+d.getDate()+'/'+(d.getMonth()+1)+'</span></div>';}).join('')
    +'</div><div class="gm-tot"><div><b>'+num(y.totales.sesiones)+'</b><span>sesiones</span></div><div><b>'+(y.totales.kg>=1000?(y.totales.kg/1000).toLocaleString('es-ES',{maximumFractionDigits:1})+' t':num(y.totales.kg)+' kg')+'</b><span>levantado</span></div><div><b>'+(y.totales.km||0).toLocaleString('es-ES',{maximumFractionDigits:1})+'</b><span>km</span></div><div><b>'+num(y.totales.prs)+'</b><span>mejores marcas</span></div></div></div>';
  if((y.prs||[]).length){
    h+='<div class="gm-h"><h3>Mejores marcas</h3><span>últimas</span></div><div class="gm-box">'
      +y.prs.map(function(p){return '<div class="gm-pr"><div class="ic">'+svg('up')+'</div><div class="n">'+esc(p.ej)+'<span>'+new Date(p.f+'T12:00:00').toLocaleDateString('es-ES',{day:'numeric',month:'short'})+' · antes '+p.antes+' kg</span></div><div class="k">'+p.kg+' kg × '+p.reps+'</div></div>';}).join('')+'</div>';
  }
  // Cumplimiento
  var c=y.cumpl||{};
  function fila(l,p,cl,txt){return '<div class="gm-cu"><div class="l">'+l+'</div><div class="gm-pb"><i class="'+cl+'" style="width:'+(p||0)+'%"></i></div><div class="v">'+(p==null?'–':p+'%')+'</div></div>'+(txt?'<div style="font-size:11.5px;color:var(--text-dim);margin:-4px 0 4px 130px">'+txt+'</div>':'');}
  h+='<div class="gm-h"><h3>Cumplimiento</h3><span>últimos 28 días</span></div><div class="gm-box">'
    +fila('Sesiones',c.pct,'',c.plan?c.hechas+' de '+c.plan+' planificadas':'Sin sesiones planificadas')
    +fila('Bienestar',c.wellness_pct,'m',c.wellness_dias+' de 28 días')
    +fila('RPE anotado',c.rpe_pct,'b','')+'</div>';
  // Logros
  var lg=y.logros||[],con=lg.filter(function(l){return l.ok;}).length;
  h+='<div class="gm-h"><h3>Logros</h3><span>'+con+' de '+lg.length+'</span></div><div class="gm-lg">'
    +lg.slice().sort(function(a,b){return (b.ok?1:0)-(a.ok?1:0);}).map(function(l){
      return '<div class="gm-l'+(l.ok?'':' no')+'"><div class="md">'+svg(l.ic)+'</div><b>'+esc(l.nombre)+'</b><span>'+esc(l.desc)+'</span>'
        +(l.ok?'':'<div class="mp"><i style="width:'+Math.min(100,Math.round(l.v/l.meta*100))+'%"></i></div>')+'</div>';}).join('')+'</div>';
  // Últimos puntos
  if((y.ultimos||[]).length){
    h+='<div class="gm-h"><h3>Últimos puntos</h3></div><div class="gm-box">'
      +y.ultimos.map(function(e){return '<div class="gm-ev"><div>'+esc(e.x)+'<br><span>'+new Date(e.f+'T12:00:00').toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short'})+'</span></div><b>+'+num(e.p)+'</b></div>';}).join('')+'</div>';
  }
  // Cómo se ganan
  var P=G.puntos||{};
  h+='<div class="gm-h"><h3>Cómo sumar puntos</h3></div><div class="gm-box gm-how">'
    +[['Completar una sesión de gimnasio',P.ses_gym],['Completar una sesión de resistencia',P.ses_res],['Entreno extra registrado por tu reloj',P.libre],['Anotar el RPE de la sesión',P.rpe],['Rellenar el bienestar del día',P.wellness],['Registrar una actividad (yoga, pilates…)',P.actividad],['Nueva mejor marca en un ejercicio',P.pr],['Semana perfecta (todas las sesiones)',P.semana_perfecta],['Cada 7 días seguidos de bienestar',P.racha_bienestar]]
      .filter(function(x){return x[1];}).map(function(x){return '<div><span>'+x[0]+'</span><b>+'+x[1]+'</b></div>';}).join('')
    +'</div><div class="gm-est">Temporada desde el '+new Date(G.inicio+'T12:00:00').toLocaleDateString('es-ES',{day:'numeric',month:'long',year:'numeric'})+(GCARGANDO?' · actualizando…':'')+'</div>';
  box.innerHTML=h;
};
})();
