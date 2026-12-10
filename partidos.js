/* ============================================================
   PARTIDOS · histórico de datos de partido por atleta (MC LAB)
   Lo leen atleta.html (pestaña "Partidos") e index.html (tarjeta).

   DÓNDE ESTÁN LOS DATOS: ya NO en este archivo (es público). Viven en el
   servidor, en la hoja Config, una fila por atleta con clave
   «partidos::<Nombre del atleta>» y el JSON {minutosPrevios, fuerza, partidos}.
   El servidor solo se los da a ese atleta y a sus entrenadores.
   Para añadir un partido: edita ese JSON (el más reciente va al final), o
   súbelo desde el panel con el informe PDF (se guarda en partidos_subidos). Cada métrica: {v: valor, p: % respecto al POC, st: ok|warn|bad}
   (p y st son opcionales: si el informe no los trae, se omiten; las métricas que falten se pueden omitir)
   Claves: dt distancia total · hsr alta intensidad · v28 distancia >28 km/h
           acc aceleraciones · sprint · esf28 esfuerzos >28
           dec deceleraciones · vmax velocidad máx. (km/h) · hmld HMLD

   CALENDARIO: cada partido aparece solo en su día (fecha) con el rival.
   Sesiones de fuerza: añade en "fuerza" {fecha:'lunes 19 oct 2026', sesion:'Fuerza tren inferior', nota:'opcional'}
   (misma forma de fecha que los partidos: 'día-semana d mes aaaa')
   ============================================================ */
window.PARTIDOS=window.PARTIDOS||{};
// Mete en window.PARTIDOS los partidos que llegan del servidor (claves «partidos::<Nombre>» de la config)
window.cargarPartidosDeConfig=function(cfg){
  if(!cfg)return;
  var slug=function(n){return String(n||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');};
  Object.keys(cfg).forEach(function(k){
    if(k.indexOf('partidos::')!==0)return;var v=cfg[k];if(!v||typeof v!=='object')return;
    window.PARTIDOS[slug(k.slice(10))]=JSON.parse(JSON.stringify(v));
  });
};
