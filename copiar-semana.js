/* ============================================================
   COPIAR SEMANA EN… · planificador (Planes)
   Copia la semana que estás viendo a otros planes (normalmente los planes
   activos de otros atletas). En cada plan eliges qué semana sustituye o si
   se añade al final. Al guardar, el servidor actualiza su calendario como
   cuando editas ese plan a mano; los días que desaparecen se quitan del
   calendario si el atleta aún no los ha hecho.
   ============================================================ */
var CS={src:null,todos:false};
(function(){
  var st=document.createElement('style');
  st.textContent='.cs-row{border:1px solid var(--border);border-radius:10px;padding:10px 12px;margin-bottom:8px;display:grid;grid-template-columns:auto 1fr;gap:4px 10px;align-items:start}'
    +'.cs-row.on{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent) inset}'
    +'.cs-row input[type=checkbox]{width:18px;height:18px;margin-top:2px;accent-color:var(--accent)}'
    +'.cs-nom{font-weight:600;font-size:14px}.cs-at{font-size:12px;color:var(--text-muted)}'
    +'.cs-sel{grid-column:2;display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:4px}'
    +'.cs-sel select{padding:6px 8px;border:1px solid var(--border);border-radius:7px;background:var(--surface);color:var(--text);font-size:13px;max-width:100%}'
    +'.cs-av{font-size:11.5px;color:#b45309}.cs-src{background:var(--surface2);border-radius:8px;padding:10px 12px;font-size:13px;margin-bottom:12px}';
  document.head.appendChild(st);
  var m=document.createElement('div');m.className='modal-overlay';m.id='modal-copiar-semana';
  m.innerHTML='<div class="modal" style="max-width:620px"><div class="modal-title">Copiar semana en…</div><div id="cs-body"></div>'
    +'<div class="modal-actions"><button class="btn btn-secondary" onclick="closeModal(\'copiar-semana\')">Cancelar</button><button class="btn btn-primary" id="cs-ok" onclick="csCopiar()">Copiar</button></div></div>';
  document.addEventListener('DOMContentLoaded',function(){document.body.appendChild(m);});
  if(document.readyState!=='loading')document.body.appendChild(m);
})();

function csISO(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function csAdd(iso,n){var d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return csISO(d);}
function csCorta(iso){return typeof psFechaCorta==='function'?psFechaCorta(iso):iso;}
function csDiasSemana(w){var n=0;for(var dk=1;dk<=7;dk++){if((w.dias||{})[dk]||(w.sesiones||{})[dk])n++;}return n;}
// Atletas con el plan asignado y fecha de inicio (lunes de su semana 1)
function csAsignados(p){return peAsignadosLocal(p).filter(function(a){return a.inicio;});}
function csActivo(p){var hoy=fechaLocalISO();return csAsignados(p).some(function(a){return a.ultimaSesion>=hoy;});}

function abrirCopiarSemana(wi){
  if(!currentPrograma)return;
  CS.src={wi:wi,prog:currentPrograma.id,nombre:currentPrograma.name,semana:JSON.parse(JSON.stringify(currentPrograma.weeks[wi]))};
  var sel=psCalSel&&psCalSel();CS.srcLunes=sel?csAdd(sel.inicio,wi*7):'';
  CS.todos=false;csPintar();openModal('copiar-semana');
}
function csPintar(){
  var b=document.getElementById('cs-body');if(!b||!CS.src)return;
  var nd=csDiasSemana(CS.src.semana),hoy=fechaLocalISO(),lunHoy=(function(){var d=new Date(hoy+'T12:00:00'),w=(d.getDay()+6)%7;d.setDate(d.getDate()-w);return csISO(d);})();
  var planes=(DB.programas||[]).filter(function(p){return p.id!==CS.src.prog&&(p.weeks||[]).length;});
  var activos=planes.filter(csActivo),lista=CS.todos?planes:activos;
  lista=lista.slice().sort(function(a,b){return String(a.name).localeCompare(String(b.name));});
  var h='<div class="cs-src"><b>'+escapeHtml(CS.src.nombre)+' · Semana '+(CS.src.wi+1)+'</b>'+(CS.srcLunes?' ('+csCorta(CS.srcLunes)+' – '+csCorta(csAdd(CS.srcLunes,6))+')':'')
    +'<br><span style="color:var(--text-muted)">'+nd+(nd===1?' día de entrenamiento':' días de entrenamiento')+'. En cada plan marcado, la semana que elijas pasa a ser una copia de esta (la fase de ese plan se mantiene).</span></div>';
  h+='<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px"><input id="cs-q" placeholder="Buscar plan o atleta…" oninput="csFiltrar()" style="flex:1;padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text)">'
    +'<label style="font-size:12px;color:var(--text-muted);display:flex;gap:6px;align-items:center;white-space:nowrap"><input type="checkbox" '+(CS.todos?'checked':'')+' onchange="CS.todos=this.checked;csPintar()"> Ver todos los planes</label></div>';
  if(!lista.length)h+='<div class="pa-empty" style="padding:16px 0">'+(CS.todos?'No hay otros planes.':'No hay otros planes activos (asignados a un atleta con sesiones por delante). Marca «Ver todos los planes» para elegir cualquiera.')+'</div>';
  lista.forEach(function(p){
    var as=csAsignados(p),quien=as.map(function(a){return a.nombre;}).join(', ');
    // Semana del plan que cae en las mismas fechas (o en la semana actual si la de origen no tiene fecha)
    var ref=CS.srcLunes||lunHoy,def=-1;
    if(as[0]){var k=Math.round((new Date(ref+'T12:00:00')-new Date(as[0].inicio+'T12:00:00'))/864e5/7);if(k>=0&&k<p.weeks.length)def=k;}
    if(def<0)def=Math.min(CS.src.wi,p.weeks.length-1);
    var opts='';for(var i=0;i<p.weeks.length;i++){var lab='Semana '+(i+1);if(as[0]){var l=csAdd(as[0].inicio,i*7);lab+=' · '+csCorta(l)+' – '+csCorta(csAdd(l,6));}
      if(csDiasSemana(p.weeks[i]))lab+=' · '+csDiasSemana(p.weeks[i])+' días';else lab+=' · vacía';opts+='<option value="'+i+'"'+(i===def?' selected':'')+'>'+lab+'</option>';}
    opts+='<option value="nueva">+ Añadir como semana '+(p.weeks.length+1)+' (al final)</option>';
    var txt=(escapeHtml(p.name)+' '+quien).toLowerCase();
    h+='<label class="cs-row" data-txt="'+escAttr(txt)+'"><input type="checkbox" class="cs-chk" value="'+escAttr(p.id)+'" onchange="this.closest(\'.cs-row\').classList.toggle(\'on\',this.checked);csBoton()">'
      +'<div><div class="cs-nom">'+escapeHtml(p.name)+'</div><div class="cs-at">'+(quien?'<i class=gi-users></i> '+escapeHtml(quien)+(csActivo(p)?'':' · terminado'):'Sin asignar')+'</div></div>'
      +'<div class="cs-sel" onclick="event.stopPropagation()">Sustituir: <select class="cs-wk" data-id="'+escAttr(p.id)+'" onchange="csAviso(this)">'+opts+'</select><span class="cs-av"></span></div></label>';
  });
  b.innerHTML=h;
  b.querySelectorAll('.cs-wk').forEach(csAviso);csBoton();
}
function csFiltrar(){var q=(document.getElementById('cs-q').value||'').toLowerCase().trim();document.querySelectorAll('#cs-body .cs-row').forEach(function(r){r.style.display=!q||r.dataset.txt.indexOf(q)>-1?'':'none';});}
function csAviso(sel){
  var p=(DB.programas||[]).find(function(x){return x.id===sel.dataset.id;}),av=sel.parentNode.querySelector('.cs-av');if(!p||!av)return;
  av.textContent=sel.value!=='nueva'&&csDiasSemana(p.weeks[+sel.value])?'Se sustituye lo que tiene':'';
}
function csBoton(){var n=document.querySelectorAll('#cs-body .cs-chk:checked').length,bt=document.getElementById('cs-ok');if(bt){bt.disabled=!n;bt.textContent=n?'Copiar en '+n+(n===1?' plan':' planes'):'Copiar';}}

async function csCopiar(){
  var marcados=[].slice.call(document.querySelectorAll('#cs-body .cs-chk:checked'));if(!marcados.length)return;
  var bt=document.getElementById('cs-ok');bt.disabled=true;
  var res=[],creadas=0,act=0,errores=[];
  for(var i=0;i<marcados.length;i++){
    var id=marcados[i].value,sel=document.querySelector('#cs-body .cs-wk[data-id="'+CSS.escape(id)+'"]');
    var p=JSON.parse(JSON.stringify((DB.programas||[]).find(function(x){return x.id===id;})));if(!p)continue;
    bt.textContent='Copiando '+(i+1)+'/'+marcados.length+'…';
    var copia=JSON.parse(JSON.stringify(CS.src.semana)),t;
    if(sel.value==='nueva'){copia.fase=(p.weeks[p.weeks.length-1]||{}).fase||'';p.weeks.push(copia);t=p.weeks.length-1;}
    else{
      t=+sel.value;var vieja=p.weeks[t]||{};copia.fase=vieja.fase||'';
      // Días que tenía y la copia no: se quitarán de su calendario (si no los ha hecho)
      var L=PS_DIAS_BORRADOS[p.id]||(PS_DIAS_BORRADOS[p.id]=[]);
      for(var dk=1;dk<=7;dk++){var tenia=(vieja.dias||{})[dk]||(vieja.sesiones||{})[dk],tiene=(copia.dias||{})[dk]||(copia.sesiones||{})[dk];if(tenia&&!tiene)L.push({sem:t+1,dk:String(dk)});}
      p.weeks[t]=copia;
    }
    try{
      var r=await apiPost({action:'saveProgram',program:p});
      if(r&&r.ok){
        var ix=DB.programas.findIndex(function(x){return x.id===id;});DB.programas[ix]=p;
        var s=r.sincronizadas||{};creadas+=s.creadas||0;act+=s.actualizadas||0;
        res.push(p.name+' (S'+(t+1)+')');
        try{await psAplicarDiasBorrados(p);}catch(e){}
      }else errores.push(p.name+': '+((r&&r.error)||'el servidor no lo aceptó'));
    }catch(e){errores.push(p.name+': sin conexión');}
    if(i<marcados.length-1)await new Promise(function(r){setTimeout(r,600);});
  }
  try{localStorage.setItem('gc_programas',JSON.stringify(DB.programas));}catch(e){}
  closeModal('copiar-semana');
  if(res.length){
    var cal=[];if(creadas)cal.push(creadas+' sesiones nuevas');if(act)cal.push(act+' actualizadas');
    toast('Semana copiada en '+res.join(', ')+(cal.length?' · calendario: '+cal.join(' y '):''));
    try{await recargarSesionesTrasPlan();}catch(e){}
    try{renderProgramaList();}catch(e){}
  }
  if(errores.length)toast('No se pudo copiar en '+errores.join(' · '),'err');
}
