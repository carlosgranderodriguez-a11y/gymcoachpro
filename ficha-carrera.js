// Ficha de una sesión de resistencia ya hecha (carrera, bici, etc.), tal como la ve el atleta.
// Solo usa lo que ya llega del reloj: resumen, pulso, zonas y la sesión anterior para comparar.
// Pruebas: node tests/ficha-carrera.test.js
(function (root) {
  var ZCOL = { 1: '#CFE6E3', 2: '#E6CFA8', 3: '#F0B48F', 4: '#E07A5F', 5: '#B23A48' };
  var ZNOM = { 1: 'Suave', 2: 'Aeróbico', 3: 'Ritmo', 4: 'Umbral', 5: 'Máximo' };

  function num(v) { if (v === null || v === undefined || v === '') return null; var n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? null : n; }
  function esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function coma(n, dec) { return n.toFixed(dec).replace('.', ','); }

  // Duración en segundos: admite minutos (30.1) o texto «30:06» / «1:02:10»
  function segundos(v) {
    if (v === null || v === undefined || v === '') return null;
    var s = String(v).trim();
    if (s.indexOf(':') >= 0) {
      var p = s.split(':').map(Number); if (p.some(isNaN)) return null;
      return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1];
    }
    var n = num(s); return n === null ? null : Math.round(n * 60);
  }
  function reloj(seg) {
    if (seg === null) return '—';
    var h = Math.floor(seg / 3600), m = Math.floor((seg % 3600) / 60), s = Math.round(seg % 60);
    if (s === 60) { s = 0; m++; }
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
  }
  // Ritmo en segundos por km. Sheets a veces convierte «6:28» en una hora (1899-12-30T06:28:00Z)
  function ritmoSeg(r) {
    var v = r.ritmo_medio;
    if (v) {
      var s = String(v), m = s.match(/^(\d{1,3}):(\d{2})$/) || s.match(/T(\d{2}):(\d{2}):\d{2}/);
      if (m) return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
    }
    var seg = segundos(r.duracion_real), km = num(r.distancia_real);
    return (seg && km && km > 0.2) ? Math.round(seg / km) : null;
  }
  function ritmoTxt(seg) { return seg === null ? '—' : Math.floor(seg / 60) + ':' + String(seg % 60).padStart(2, '0'); }
  function hecha(r) { return !!(r && (r.duracion_real || r.distancia_real || r.rpe_real)); }
  function norm(t) { return String(t || '').trim().toLowerCase(); }

  function serie(r) {
    var s = r.fc_serie;
    if (typeof s === 'string') { try { s = JSON.parse(s); } catch (e) { s = null; } }
    if (!s || !s.length) return [];
    return s.map(function (p) { return [num(p[0]), num(p[1])]; }).filter(function (p) { return p[0] !== null && p[1] !== null; });
  }
  function zonas(r) {
    var z = r.zonas_real;
    if (typeof z === 'string') { try { z = JSON.parse(z); } catch (e) { z = null; } }
    return (z || []).map(function (x) { return { z: x.z, min: num(x.min) || 0 }; });
  }

  // Parciales por km que manda el reloj: [[km, segundos, ppm, cadencia], …]
  function parciales(r) {
    var p = r.parciales;
    if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { p = null; } }
    return (p || []).map(function (x) { return { km: num(x[0]), seg: num(x[1]), fc: num(x[2]), cad: num(x[3]) }; })
      .filter(function (x) { return x.km > 0 && x.seg > 0; });
  }
  function fraseParciales(p) {
    var c = p.filter(function (x) { return x.km >= 0.95; });
    if (c.length < 2) return '';
    var rap = 0; c.forEach(function (x, i) { if (x.seg < c[rap].seg) rap = i; });
    var f = 'Tu kilómetro más rápido fue el ' + (p.indexOf(c[rap]) + 1) + ' (' + ritmoTxt(Math.round(c[rap].seg)) + ').';
    if (c.length >= 4) {
      var m = Math.floor(c.length / 2), med = function (a) { return a.reduce(function (x, y) { return x + y.seg; }, 0) / a.length; };
      var d = Math.round(med(c.slice(c.length - m)) - med(c.slice(0, m)));
      if (d <= -5) f += ' La segunda mitad te salió ' + (-d) + ' s/km más rápida que la primera: bien repartido.';
      else if (d >= 10) f += ' La segunda mitad te salió ' + d + ' s/km más lenta: prueba a salir un poco más suave.';
      else f += ' Ritmo muy parejo de principio a fin.';
    }
    return f;
  }
  function tarjetaParciales(r) {
    var p = parciales(r).filter(function (x) { return x.km >= 0.1; });
    if (p.length < 2) return '';
    var rit = p.map(function (x) { return x.seg / x.km; }), ent = [];
    p.forEach(function (x, i) { if (x.km >= 0.95) ent.push(rit[i]); });
    if (!ent.length) ent = rit;
    var lo = Math.min.apply(null, ent), hi = Math.max.apply(null, ent), rapido = -1, acum = 0;
    p.forEach(function (x, i) { if (x.km >= 0.95 && rit[i] === lo && rapido < 0) rapido = i; });
    var conFc = p.some(function (x) { return x.fc !== null; });
    var h = '<div class="fc-card"><h3 class="fc-h">Parciales por kilómetro</h3>'
      + '<div class="fc-par fc-par-h"><span>Km</span><span class="fc-parh"></span><b>Ritmo</b>' + (conFc ? '<em>Pulso</em>' : '') + '</div>';
    p.forEach(function (x, i) {
      acum += x.km;
      var ancho = hi > lo ? Math.round(35 + 65 * (hi - rit[i]) / (hi - lo)) : 100;
      ancho = Math.max(20, Math.min(100, ancho));
      h += '<div class="fc-par' + (i === rapido ? ' fc-par-r' : '') + '"><span>' + (x.km >= 0.95 ? (i + 1) : coma(acum, 1)) + '</span>'
        + '<span class="fc-parb"><i style="width:' + ancho + '%"></i></span><b>' + ritmoTxt(Math.round(rit[i])) + '</b>'
        + (conFc ? '<em>' + (x.fc !== null ? Math.round(x.fc) : '—') + '</em>' : '') + '</div>';
    });
    var fr = fraseParciales(p);
    return h + (fr ? '<div class="fc-nota">' + fr + '</div>' : '') + '</div>';
  }

  // Sesión anterior comparable: misma disciplina, ya hecha y con distancia
  function anterior(r, lista) {
    var c = (lista || []).filter(function (x) {
      return x && x.id !== r.id && hecha(x) && norm(x.disciplina) === norm(r.disciplina) && x.fecha && x.fecha < r.fecha && num(x.distancia_real) > 0.5;
    });
    c.sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
    return c[0] || null;
  }

  // Frase que explica la gráfica (solo con datos suficientes)
  function frasePulso(s) {
    if (s.length < 6) return '';
    var fin = s[s.length - 1][0], a = [], b = [], mx = s[0];
    s.forEach(function (p) { if (p[0] > 3 && p[0] <= fin * 0.66) a.push(p[1]); if (p[0] > fin * 0.66) b.push(p[1]); if (p[1] > mx[1]) mx = p; });
    if (!a.length || !b.length) return '';
    var ma = a.reduce(function (x, y) { return x + y; }, 0) / a.length, mb = b.reduce(function (x, y) { return x + y; }, 0) / b.length;
    var lo = Math.min.apply(null, a), hi = Math.max.apply(null, a);
    var base = (hi - lo <= 15) ? 'La primera parte fue estable, en torno a ' + Math.round(lo) + '–' + Math.round(hi) + ' ppm. ' : '';
    if (mb - ma >= 8) return base + 'El pulso subió en el tramo final, hasta ' + Math.round(mx[1]) + ' ppm.';
    if (ma - mb >= 8) return base + 'En el tramo final el pulso bajó.';
    return (hi - lo <= 15) ? 'Pulso estable durante toda la sesión, en torno a ' + Math.round(ma) + ' ppm.' : '';
  }

  function grafica(s) {
    var W = 360, H = 150, x0 = 8, x1 = 330, y0 = 128, yTop = 14;
    var fin = Math.max(s[s.length - 1][0], 1);
    var vs = s.filter(function (p) { return p[0] > 1 || s.length < 4; }).map(function (p) { return p[1]; });
    var lo = Math.floor((Math.min.apply(null, vs) - 12) / 10) * 10, hi = Math.ceil((Math.max.apply(null, vs) + 4) / 10) * 10;
    if (hi - lo < 40) lo = hi - 40;
    function X(t) { return Math.round((x0 + t / fin * (x1 - x0)) * 10) / 10; }
    function Y(v) { return Math.round((y0 - (Math.max(lo, v) - lo) / (hi - lo) * (y0 - yTop)) * 10) / 10; }
    var pts = s.map(function (p) { return X(p[0]) + ',' + Y(p[1]); }).join(' '), mx = s[0];
    s.forEach(function (p) { if (p[1] > mx[1]) mx = p; });
    var g = '';
    var paso = (hi - lo) > 80 ? 40 : (hi - lo) > 50 ? 30 : 20;
    for (var v = Math.ceil((lo + 10) / paso) * paso; v < hi; v += paso) {
      g += '<line x1="' + x0 + '" y1="' + Y(v) + '" x2="' + x1 + '" y2="' + Y(v) + '" stroke="var(--border)" stroke-width="1"/>'
        + '<text x="' + (x1 + 5) + '" y="' + (Y(v) + 4) + '" font-size="10" fill="var(--text-dim)">' + v + '</text>';
    }
    var pasoT = fin > 100 ? 30 : fin > 50 ? 20 : fin > 22 ? 10 : 5, ejes = '<text x="' + x0 + '" y="144" font-size="10" fill="var(--text-dim)">0 min</text>';
    for (var t = pasoT; t <= fin + 0.01; t += pasoT) ejes += '<text x="' + X(t) + '" y="144" font-size="10" text-anchor="middle" fill="var(--text-dim)">' + t + '</text>';
    return '<svg class="fc-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Gráfica de pulso de la sesión, máxima de ' + Math.round(mx[1]) + ' ppm en el minuto ' + Math.round(mx[0]) + '">'
      + g
      + '<polygon points="' + X(s[0][0]) + ',' + y0 + ' ' + pts + ' ' + X(s[s.length - 1][0]) + ',' + y0 + '" fill="#E07A5F" fill-opacity="0.16"/>'
      + '<polyline points="' + pts + '" fill="none" stroke="#C9523D" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>'
      + '<circle cx="' + X(mx[0]) + '" cy="' + Y(mx[1]) + '" r="5" fill="#B23A48" stroke="var(--surface)" stroke-width="2"/>'
      + '<line x1="' + x0 + '" y1="' + y0 + '" x2="' + x1 + '" y2="' + y0 + '" stroke="var(--text-muted)" stroke-width="1"/>' + ejes + '</svg>';
  }

  function tile(lab, val, ud, sub) {
    return '<div class="fc-tile"><div class="fc-lab">' + lab + '</div><div class="fc-val">' + val + (ud ? ' <span>' + ud + '</span>' : '') + '</div>'
      + (sub ? '<div class="fc-lab" style="margin-top:2px">' + sub + '</div>' : '') + '</div>';
  }

  function comparacion(r, p) {
    var ra = ritmoSeg(r), rb = ritmoSeg(p), fa = num(r.fc_media), fb = num(p.fc_media), da = num(r.desnivel_m), db = num(p.desnivel_m);
    var t = [];
    if (ra !== null && rb !== null) t.push(tile('Ritmo', ritmoTxt(ra), '', 'antes ' + ritmoTxt(rb)));
    if (fa !== null && fb !== null) t.push(tile('Pulso medio', Math.round(fa), '', 'antes ' + Math.round(fb)));
    if (da !== null && db !== null) t.push(tile('Desnivel', Math.round(da) + ' m', '', 'antes ' + Math.round(db) + ' m'));
    else t.push(tile('Distancia', coma(num(r.distancia_real) || 0, 2) + ' km', '', 'antes ' + coma(num(p.distancia_real), 2) + ' km'));
    if (t.length < 2) return '';
    var frase = '';
    if (ra !== null && rb !== null && fa !== null && fb !== null) {
      var dr = ra - rb, df = Math.round(fa - fb), cuesta = (da !== null && db !== null && da - db >= 30) ? ' y más cuesta' : '';
      var pl = function (n) { return n + (n === 1 ? ' pulsación' : ' pulsaciones'); };
      if (Math.abs(dr) <= 5 && df <= -2) frase = 'Mismo ritmo con ' + pl(-df) + ' menos' + cuesta + '. Buena señal.';
      else if (dr < -5 && df <= 2) frase = 'Más rápido con un pulso parecido' + cuesta + '. Buena señal.';
      else if (Math.abs(dr) <= 5 && df >= 3) frase = 'Mismo ritmo con ' + pl(df) + ' más. Puede ser cansancio, calor o más cuesta.';
    }
    var f = new Date(p.fecha + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
    return '<div class="fc-card"><h3 class="fc-h">Comparada con tu sesión anterior</h3>'
      + '<div class="fc-lab">' + esc(f.charAt(0).toUpperCase() + f.slice(1)) + ' · ' + coma(num(p.distancia_real), 2) + ' km</div>'
      + '<div class="fc-tiles">' + t.join('') + '</div>' + (frase ? '<div class="fc-nota">' + frase + '</div>' : '') + '</div>';
  }

  function previsto(r) {
    var plan = (r.estructura && r.estructura.length) || (r.zonas && r.zonas.length) || num(r.rpe_objetivo) !== null;
    if (!plan) return '';
    var filas = [], dp = num(r.duracion_min), dr = segundos(r.duracion_real), kp = num(r.distancia_km), kr = num(r.distancia_real);
    function fila(a, b, c) { filas.push('<div class="fc-prev"><span>' + a + '</span><span>' + b + '</span><b>' + c + '</b></div>'); }
    if (dp !== null && dr !== null) fila('Duración', Math.round(dp) + ' min', reloj(dr));
    if (kp !== null && kr !== null) fila('Distancia', coma(kp, 1) + ' km', coma(kr, 2) + ' km');
    if (num(r.rpe_objetivo) !== null && num(r.rpe_real) !== null) fila('Esfuerzo', num(r.rpe_objetivo) + ' de 10', coma(num(r.rpe_real), 1));
    if (!filas.length) return '';
    return '<div class="fc-card"><h3 class="fc-h">Previsto y hecho</h3>'
      + '<div class="fc-prev fc-prev-h"><span></span><span>Previsto</span><b>Hecho</b></div>' + filas.join('') + '</div>';
  }

  function html(r, lista) {
    var seg = segundos(r.duracion_real), km = num(r.distancia_real), rit = ritmoSeg(r), des = num(r.desnivel_m);
    var fcm = num(r.fc_media), fcx = num(r.fc_max), rpe = num(r.rpe_real), carga = num(r.foster_real), cad = num(r.cadencia);
    var est = String(r.rpe_estimado || '').toLowerCase().indexOf('s') === 0;
    var h = '<div class="fc">';

    // ── Cabecera ──
    h += '<div class="fc-card"><div class="fc-lab" style="font-weight:600">' + esc(r.disciplina || 'Resistencia') + '</div>';
    if (km !== null && km > 0) h += '<div class="fc-big">' + coma(km, 2) + '<span>km</span></div>';
    else h += '<div class="fc-big">' + reloj(seg) + '</div>';
    var t = [];
    if (km !== null && km > 0) t.push(tile('Tiempo', reloj(seg)));
    if (rit !== null && km > 0.2) t.push(tile('Ritmo medio', ritmoTxt(rit), '/km'));
    if (des !== null && des > 0) t.push(tile('Desnivel', Math.round(des), 'm'));
    else if (cad !== null && cad > 40) t.push(tile('Cadencia', Math.round(cad), 'ppm'));
    if (t.length) h += '<div class="fc-tiles fc-n' + t.length + '">' + t.join('') + '</div>';
    if (rpe !== null || carga !== null) {
      var niv = rpe === null ? '' : rpe < 4 ? 'suave' : rpe < 6.5 ? 'moderado' : rpe < 8.5 ? 'duro' : 'muy duro';
      h += '<div class="fc-dos">'
        + (rpe !== null ? '<div><div class="fc-lab">Esfuerzo' + (est ? ' estimado' : '') + '</div><div class="fc-val">' + coma(rpe, 1) + ' <span>de 10 · ' + niv + '</span></div></div>' : '')
        + (carga !== null ? '<div><div class="fc-lab">Carga de la sesión</div><div class="fc-val">' + Math.round(carga) + ' <span>puntos</span></div></div>' : '')
        + '</div>';
      if (est) h += '<div class="fc-lab" style="margin-top:8px">El esfuerzo sale de tu pulso. Si lo sentiste distinto, cámbialo: manda tu sensación.</div>';
    }
    h += '</div>';

    // ── Pulso ──
    var s = serie(r);
    if (fcm !== null || s.length >= 4) {
      var mx = null; s.forEach(function (p) { if (!mx || p[1] > mx[1]) mx = p; });
      h += '<div class="fc-card"><div class="fc-fila"><h3 class="fc-h">Tu pulso durante la sesión</h3><span class="fc-lab">ppm</span></div><div class="fc-pulso">'
        + (fcm !== null ? '<div><b>' + Math.round(fcm) + '</b> <span class="fc-lab">media</span></div>' : '')
        + (fcx !== null ? '<div><b style="color:#B23A48">' + Math.round(fcx) + '</b> <span class="fc-lab">máxima' + (mx && Math.abs(mx[1] - fcx) <= 3 ? ', min ' + Math.round(mx[0]) : '') + '</span></div>' : '')
        + '</div>';
      if (s.length >= 4) { h += grafica(s); var fr = frasePulso(s); if (fr) h += '<div class="fc-nota">' + fr + '</div>'; }
      h += '</div>';
    }

    // ── Parciales ──
    var par = tarjetaParciales(r);
    h += par;

    // ── Zonas ──
    var z = zonas(r), tot = z.reduce(function (a, x) { return a + x.min; }, 0);
    if (tot > 0) {
      h += '<div class="fc-card"><h3 class="fc-h">Tiempo en cada zona</h3><div class="fc-zbar" role="img" aria-label="Reparto del tiempo por zonas de pulso">';
      z.forEach(function (x) { if (x.min > 0) h += '<div style="flex:' + x.min + ';background:' + (ZCOL[x.z] || '#999') + '"></div>'; });
      h += '</div>';
      z.forEach(function (x) {
        h += '<div class="fc-z"><i style="background:' + (ZCOL[x.z] || '#999') + '"></i><b>Z' + x.z + '</b><span>' + (ZNOM[x.z] || '') + '</span><b>'
          + (x.min ? (Math.round(x.min * 10) / 10 + ' min').replace('.', ',') : '—') + '</b></div>';
      });
      h += '</div>';
    }

    // ── Comparación y plan ──
    var p = (km !== null && km > 0.5) ? anterior(r, lista) : null;
    if (p) h += comparacion(r, p);
    h += previsto(r);

    // ── Lo que el reloj aún no comparte ──
    if (/apple salud/i.test(String(r.descripcion || '')) && cad === null && !par) {
      h += '<div class="fc-pend"><b>Aún no disponible con tu reloj</b>Parciales por kilómetro, cadencia y recorrido. Llegarán cuando el reloj comparta la sesión completa.</div>';
    }
    return h + '</div>';
  }

  var API = { html: html, segundos: segundos, reloj: reloj, ritmoSeg: ritmoSeg, anterior: anterior, frasePulso: frasePulso, serie: serie, parciales: parciales, fraseParciales: fraseParciales, tarjetaParciales: tarjetaParciales };
  root.FICHA_CARRERA = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
