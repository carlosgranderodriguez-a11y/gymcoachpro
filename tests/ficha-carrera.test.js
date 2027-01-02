// node tests/ficha-carrera.test.js
const assert=require('assert');const F=require('../ficha-carrera.js');
assert.strictEqual(F.segundos(30.1),1806);assert.strictEqual(F.segundos('30:06'),1806);assert.strictEqual(F.segundos('1:02:10'),3730);assert.strictEqual(F.segundos(''),null);
assert.strictEqual(F.reloj(1806),'30:06');assert.strictEqual(F.reloj(3730),'1:02:10');
assert.strictEqual(F.ritmoSeg({ritmo_medio:'6:00'}),360);assert.strictEqual(F.ritmoSeg({ritmo_medio:'1899-12-30T05:58:00.000Z'}),358);
assert.strictEqual(F.ritmoSeg({duracion_real:30,distancia_real:5}),360);
const a={id:'a',disciplina:'Carrera',fecha:'2026-12-07',duracion_real:27.5,distancia_real:4.61,fc_media:138,fc_max:161,desnivel_m:29,ritmo_medio:'5:58',rpe_real:6.2};
const b={id:'b',disciplina:'Carrera',fecha:'2026-12-20',duracion_real:30.1,distancia_real:5.01,fc_media:135,fc_max:165,desnivel_m:100,ritmo_medio:'6:00',rpe_real:5.9,rpe_estimado:'sí',foster_real:177.6,
 zonas_real:[{z:1,min:20},{z:2,min:2},{z:3,min:4},{z:4,min:2},{z:5,min:2}],descripcion:'Sincronizado automáticamente desde Garmin (vía Apple Salud).',
 fc_serie:[[0.1,74],[2.1,122],[4.1,119],[6.1,129],[8.1,132],[10.1,133],[12.1,134],[14.1,137],[16.1,146],[18.1,134],[20.1,138],[22.1,147],[24.1,152],[26.1,165],[28.1,158]]};
const bici={id:'c',disciplina:'Ciclismo',fecha:'2026-12-10',duracion_real:60,distancia_real:25};
assert.strictEqual(F.anterior(b,[a,b,bici]).id,'a');assert.strictEqual(F.anterior(a,[a,b,bici]),null);
const h=F.html(b,[a,b,bici]);
['5,01','30:06','6:00','Esfuerzo estimado','178','Tiempo en cada zona','20 min','Mismo ritmo con 3 pulsaciones menos y más cuesta. Buena señal.','antes 5:58','<svg','hasta 165 ppm','Aún no disponible'].forEach(t=>assert.ok(h.includes(t),'falta: '+t));
assert.ok(!h.includes('Previsto y hecho'));assert.ok(!h.includes('undefined')&&!h.includes('NaN'));
// Sin serie de pulso ni zonas: no hay gráfica ni tarjetas vacías
const h2=F.html({id:'d',disciplina:'Carrera',fecha:'2026-12-01',duracion_real:'25:00',distancia_real:4,rpe_real:5},[]);
assert.ok(!h2.includes('<svg')&&!h2.includes('Tiempo en cada zona')&&!h2.includes('Comparada')&&!h2.includes('NaN'));
assert.ok(h2.includes('6:15'));
// Con plan del entrenador
const h3=F.html(Object.assign({},b,{estructura:[{type:'serie'}],duracion_min:30,distancia_km:5,rpe_objetivo:5}),[]);
assert.ok(h3.includes('Previsto y hecho')&&h3.includes('30 min'));
// Parciales por km
const h4=F.html(Object.assign({},b,{parciales:[[1,372,128,168],[1,365,134,170],[1,358,139,170],[1,350,146,172],[1,341,152,174],[0.01,4,158,'']]}),[]);
assert.ok(h4.includes('Parciales por kilómetro')&&h4.includes('6:12')&&h4.includes('5:41')&&h4.includes('Tu kilómetro más rápido fue el 5 (5:41).')&&h4.includes('más rápida que la primera'));
assert.ok(!h4.includes('Aún no disponible')&&!h4.includes('NaN')&&!h4.includes('undefined'));
assert.ok(!h.includes('fc-par'));
assert.strictEqual(F.parciales({parciales:'[[1,300,140,170],[0.5,160,150,172]]'}).length,2);
console.log('ficha-carrera OK');
