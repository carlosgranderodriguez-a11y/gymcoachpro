/* ============================================================
   CIENCIA · ficha científica de cada ejercicio
   Se guarda como JSON en la columna «ciencia» de la hoja Ejercicios.
   · Vacía = el ejercicio funciona exactamente como antes.
   · El generador NO la lee: sigue usando patron / rol / unilateral / combinado.
   · Un campo vacío significa «sin identificar», nunca se inventa.
   · estado: pendiente | propuesta | revision | validado. Lo validado no se
     sobrescribe automáticamente (la IA solo puede proponer sobre lo no validado).
   ============================================================ */
(function(root){
  var V={
    patrones:[
      'Sentadilla bilateral','Sentadilla unilateral','Zancada','Bisagra de cadera','Puente / empuje de cadera',
      'Flexión de rodilla','Extensión de rodilla','Aducción de cadera','Abducción de cadera','Flexión de cadera','Rotación de cadera',
      'Empuje horizontal','Empuje vertical','Tracción horizontal','Tracción vertical',
      'Anti-extensión','Anti-flexión lateral','Anti-rotación','Rotación de tronco','Flexión de tronco','Extensión de tronco',
      'Acarreo / transporte','Flexión plantar','Dorsiflexión',
      'Salto vertical','Salto horizontal','Salto lateral','Aceleración / sprint','Cambio de dirección'],
    planos:['Sagital','Frontal','Transversal','Multiplanar'],
    lateralidad:['Bilateral','Unilateral','Alterna','Asimétrica'],
    conteo:{'por-lado':'Por lado (el total cuenta × 2)','total':'Total (sin duplicar)'},
    direccion:['Vertical','Horizontal','Lateral','Rotacional','Multidireccional'],
    cadena:['Abierta','Cerrada','Mixta'],
    regiones:[
      ['Tren superior',['Pectoral mayor','Deltoides anterior','Deltoides medio','Deltoides posterior','Dorsal ancho','Trapecio','Romboides','Manguito rotador','Serrato anterior','Bíceps braquial','Tríceps braquial','Antebrazo']],
      ['Tronco',['Recto abdominal','Oblicuos','Transverso abdominal','Erectores espinales','Cuadrado lumbar','Multífidos','Suelo pélvico']],
      ['Tren inferior',['Glúteo mayor','Glúteo medio','Glúteo menor','Psoas-ilíaco','Recto femoral','Vastos','Isquiotibiales','Aductor largo','Aductor mayor','Aductores cortos','Tensor de la fascia lata','Sartorio','Gastrocnemio','Sóleo','Tibial anterior','Tibial posterior','Peroneos','Musculatura intrínseca del pie']]
    ],
    contraccion:['Concéntrica','Excéntrica','Isométrica'],
    cea:['Sin ciclo','Lento','Rápido'],
    perfiles:{
      'fuerza-carga':{n:'Fuerza dinámica con carga',u:'Reps y tonelaje (kg)'},
      'fuerza-pc':{n:'Fuerza con peso corporal',u:'Reps'},
      'isometrico':{n:'Isométrico',u:'Segundos'},
      'pliometria':{n:'Pliometría',u:'Contactos'},
      'lanzamiento':{n:'Lanzamiento',u:'Lanzamientos'},
      'velocidad':{n:'Velocidad / aceleración',u:'Metros'},
      'cod':{n:'Cambios de dirección',u:'Repeticiones'},
      'resistencia':{n:'Resistencia / continuo',u:'Minutos y metros'},
      'intermitente':{n:'Intermitente / HIIT',u:'Minutos de trabajo'},
      'movilidad':{n:'Movilidad',u:'Solo duración'},
      'activacion':{n:'Activación / control motor',u:'Reps o segundos'},
      'especifico':{n:'Específico deportivo',u:'Minutos'}
    },
    estados:{pendiente:'Pendiente','propuesta':'Propuesta IA','revision':'Pendiente de revisión','validado':'Validado'}
  };
  V.musculos=[].concat.apply([],V.regiones.map(function(r){return r[1];}));
  V.regionDe={};V.regiones.forEach(function(r){r[1].forEach(function(m){V.regionDe[m]=r[0];});});

  // Equivalencia con el código antiguo del generador (solo informativa: no se escribe en «patron»)
  var LEGACY={'Sentadilla bilateral':'RD','Sentadilla unilateral':'RD','Zancada':'RD','Extensión de rodilla':'RD',
    'Bisagra de cadera':'CD','Puente / empuje de cadera':'CD','Flexión de rodilla':'CD','Aducción de cadera':'CD','Abducción de cadera':'CD',
    'Empuje horizontal':'EH','Empuje vertical':'EV','Tracción horizontal':'TH','Tracción vertical':'TV',
    'Anti-extensión':'CAE','Flexión de tronco':'CAE','Anti-flexión lateral':'CAR','Anti-rotación':'CAR','Rotación de tronco':'CAR'};

  // Grupos musculares antiguos → músculos (para el borrador automático)
  var GRUPO_MUSC={'cuadriceps':['Recto femoral','Vastos'],'gluteos':['Glúteo mayor'],'gluteo medio':['Glúteo medio'],'aductores':['Aductor largo','Aductor mayor'],
    'abductores':['Glúteo medio','Tensor de la fascia lata'],'isquios':['Isquiotibiales'],'isquiotibiales':['Isquiotibiales'],'gemelos/soleo':['Gastrocnemio','Sóleo'],'gemelos':['Gastrocnemio'],'soleo':['Sóleo'],
    'tibial anterior':['Tibial anterior'],'pectoral':['Pectoral mayor'],'pectorales':['Pectoral mayor'],'hombros':['Deltoides anterior','Deltoides medio'],'deltoides':['Deltoides anterior','Deltoides medio'],
    'dorsal':['Dorsal ancho'],'trapecio':['Trapecio'],'romboides':['Romboides'],'biceps':['Bíceps braquial'],'triceps':['Tríceps braquial'],'antebrazos':['Antebrazo'],
    'recto abdominal':['Recto abdominal'],'oblicuos':['Oblicuos'],'transverso':['Transverso abdominal'],'lumbar/erectores':['Erectores espinales'],'erectores':['Erectores espinales'],'cuadrado lumbar':['Cuadrado lumbar'],
    'suelo pelvico':['Suelo pélvico'],'flexores de cadera':['Psoas-ilíaco','Recto femoral'],'psoas':['Psoas-ilíaco'],'manguito rotador':['Manguito rotador'],'serrato':['Serrato anterior']};
  var PAT_LEGACY_A={'RD':'Sentadilla bilateral','CD':'Bisagra de cadera','EH':'Empuje horizontal','EV':'Empuje vertical','TH':'Tracción horizontal','TV':'Tracción vertical','CAE':'Anti-extensión','CAR':'Anti-rotación'};

  function norm(t){return String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').trim();}
  function arr(v){if(Array.isArray(v))return v.map(String).filter(Boolean);return String(v||'').split(',').map(function(x){return x.trim();}).filter(Boolean);}

  function vacia(){return {v:1,estado:'pendiente',mov:{principal:'',secundarios:[],planos:[],planoPred:'',lateralidad:'',conteo:'',direccion:[],cadena:''},
    musc:{p:[],s:[],e:[]},contr:{pred:'',sec:[],cea:''},perfiles:[],componentes:[],ia:null,validadoEn:'',historial:[]};}

  // Lee la ficha de un ejercicio (string JSON u objeto). Devuelve null si no tiene.
  function leer(e){
    var c=e&&e.ciencia;if(!c)return null;
    if(typeof c==='string'){try{c=JSON.parse(c);}catch(err){return null;}}
    if(!c||typeof c!=='object')return null;
    var b=vacia();
    ['estado','validadoEn'].forEach(function(k){if(c[k]!=null)b[k]=c[k];});
    b.mov=Object.assign(b.mov,c.mov||{});b.musc=Object.assign(b.musc,c.musc||{});b.contr=Object.assign(b.contr,c.contr||{});
    b.perfiles=c.perfiles||[];b.componentes=c.componentes||[];b.ia=c.ia||null;b.historial=c.historial||[];
    return b;
  }
  function serializar(c){return c?JSON.stringify(c):'';}

  // Borrador a partir de lo que ya tiene la ficha antigua. Solo rellena lo que se deduce con seguridad.
  function borradorDesdeFicha(e,tipoEstimulo){
    var c=vacia();c.estado='revision';
    var pat=String(e.patron||'').toUpperCase();
    if(PAT_LEGACY_A[pat]&&pat!=='RD'&&pat!=='CD')c.mov.principal=PAT_LEGACY_A[pat];
    var uni=/^s/i.test(String(e.unilateral||''));
    c.mov.lateralidad=uni?'Unilateral':'';if(uni)c.mov.conteo='por-lado';
    var vistos={};
    arr(e.grupos_musculares).forEach(function(g){(GRUPO_MUSC[norm(g)]||[]).forEach(function(m){if(!vistos[m]){vistos[m]=1;c.musc.p.push(m);}});});
    var tc=norm(arr(e.tipo_contraccion).join(' '));
    if(tc.indexOf('isom')>=0&&tc.indexOf('concen')<0&&tc.indexOf('excen')<0)c.contr.pred='Isométrica';
    else if(tc.indexOf('excen')>=0&&tc.indexOf('concen')<0)c.contr.pred='Excéntrica';
    if(tc.indexOf('pliom')>=0)c.contr.cea='Rápido';
    var t=tipoEstimulo||'';
    var map={movilidad:'movilidad',isometrico:'isometrico',pliometria:'pliometria',lanzamiento:'lanzamiento',desplazamiento:'resistencia'};
    if(map[t])c.perfiles=[map[t]];
    else if(t==='dinamico'){var mat=norm(arr(e.material).join(' '));c.perfiles=[(!mat||mat==='peso corporal')?'fuerza-pc':'fuerza-carga'];}
    if(norm(e.categoria)==='activacion')c.perfiles.push('activacion');
    c.historial=[{f:new Date().toISOString().slice(0,10),q:'borrador automático desde la ficha antigua'}];
    return c;
  }

  // Cuántos campos tiene rellenos (para indicar si la ficha está completa)
  function completitud(c){
    if(!c)return 0;
    var ok=[!!c.mov.principal,(c.mov.planos||[]).length>0,!!c.mov.lateralidad,(c.musc.p||[]).length>0,!!c.contr.pred,(c.perfiles||[]).length>0];
    return Math.round(ok.filter(Boolean).length/ok.length*100);
  }

  // Filtro combinado (todos los criterios a la vez). f = {patron, plano, lateralidad, musculo, contraccion, perfil, estado, region}
  function cumple(e,f){
    var c=leer(e);
    if(f.estado){var est=c?c.estado:'sin';if(f.estado==='sin'?!!c:est!==f.estado)return false;}
    var claves=['patron','plano','lateralidad','musculo','contraccion','perfil','region','cea'];
    var hay=claves.some(function(k){return f[k];});
    if(!hay)return true;
    if(!c)return false;
    if(f.patron&&c.mov.principal!==f.patron&&(c.mov.secundarios||[]).indexOf(f.patron)<0)return false;
    if(f.plano&&(c.mov.planos||[]).indexOf(f.plano)<0)return false;
    if(f.lateralidad&&c.mov.lateralidad!==f.lateralidad)return false;
    if(f.musculo&&(c.musc.p||[]).indexOf(f.musculo)<0&&(c.musc.s||[]).indexOf(f.musculo)<0)return false;
    if(f.region&&!(c.musc.p||[]).some(function(m){return V.regionDe[m]===f.region;}))return false;
    if(f.contraccion&&c.contr.pred!==f.contraccion&&(c.contr.sec||[]).indexOf(f.contraccion)<0)return false;
    if(f.cea&&c.contr.cea!==f.cea)return false;
    if(f.perfil&&(c.perfiles||[]).indexOf(f.perfil)<0)return false;
    return true;
  }

  // Patrón y rol del generador a partir de la ficha científica + categoría (solo para rellenar huecos vacíos).
  var PAT_GEN={'Sentadilla bilateral':'RD','Sentadilla unilateral':'RD','Zancada':'RD','Extensión de rodilla':'RD','Bisagra de cadera':'CD','Puente / empuje de cadera':'CD','Flexión de rodilla':'CD','Extensión de tronco':'CD',
    'Empuje horizontal':'EH','Empuje vertical':'EV','Tracción horizontal':'TH','Tracción vertical':'TV','Anti-extensión':'CAE','Flexión de tronco':'CAE','Anti-flexión lateral':'CAR','Anti-rotación':'CAR','Rotación de tronco':'CAR','Acarreo / transporte':'CAR',
    'Salto vertical':'RD','Salto lateral':'RD','Salto horizontal':'CD','Aceleración / sprint':'CD','Cambio de dirección':'RD'};
  function generadorDesde(c,categoria){
    var cat=norm(categoria),P=(c&&c.perfiles)||[],pr=c?c.mov.principal:'',pat='',rol='';
    var especial=cat==='pliometria'||cat==='potencia'||cat==='cardio';
    if(cat==='cardio')pat='AIS';
    else if(P.indexOf('movilidad')>=0||cat==='movilidad'||cat==='vuelta a la calma')pat='MOV';
    else if(cat==='pliometria')pat=(PAT_GEN[pr]==='EH')?'EH':(['Salto horizontal','Aceleración / sprint','Bisagra de cadera','Puente / empuje de cadera'].indexOf(pr)>=0?'CD':(pr?'RD':''));
    else if(cat==='potencia'&&pr&&['EV','EH','TV','TH'].indexOf(PAT_GEN[pr])<0)pat=(['Zancada','Sentadilla bilateral','Sentadilla unilateral','Salto vertical','Salto lateral'].indexOf(pr)>=0)?'RD':'CD';
    else if(pr)pat=PAT_GEN[pr]||'AIS';
    if(!pat)return {patron:'',rol:''};
    if(especial||pat==='MOV'||P.indexOf('movilidad')>=0||P.indexOf('activacion')>=0||P.indexOf('resistencia')>=0||cat==='activacion')rol='Accesorio';
    else if(pat==='AIS'||pat==='CAE'||pat==='CAR'||P.indexOf('isometrico')>=0)rol='Accesorio';
    else if(c&&c.mov.lateralidad==='Bilateral'&&P.indexOf('fuerza-carga')>=0&&!(c.mov.secundarios||[]).length)rol='Principal';
    else rol='Secundario';
    return {patron:pat,rol:rol};
  }
  root.CIENCIA={generadorDesde:generadorDesde,V:V,LEGACY:LEGACY,vacia:vacia,leer:leer,serializar:serializar,borradorDesdeFicha:borradorDesdeFicha,completitud:completitud,cumple:cumple,_norm:norm};
  if(typeof module!=='undefined')module.exports=root.CIENCIA;
})(typeof window!=='undefined'?window:globalThis);
