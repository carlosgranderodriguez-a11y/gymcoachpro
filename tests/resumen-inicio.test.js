// node tests/resumen-inicio.test.js
const assert=require('assert');const R=require('../resumen-inicio.js');
const P=o=>Object.keys(o).map(k=>({id:k,val:String(o[k])}));
const hoy='2026-12-26'; // sábado; semana 21-27 dic
assert.deepStrictEqual(R.rango('semana',hoy),{desde:'2026-12-21',hasta:'2026-12-27'});
assert.deepStrictEqual(R.rango('mes',hoy),{desde:'2026-12-01',hasta:'2026-12-31'});
assert.deepStrictEqual(R.rango('anio',hoy),{desde:'2026-01-01',hasta:'2026-12-31'});
assert.deepStrictEqual(R.rango('semana','2026-12-27'),{desde:'2026-12-21',hasta:'2026-12-27'},'domingo sigue en su semana');
const D={
 fuerza:[{id:'f1',fecha:'2026-12-22',ejercicios:[{id:'sq'}]},{id:'f2',fecha:'2026-12-24',ejercicios:[{id:'sq'}]},{id:'f3',fecha:'2026-12-27',ejercicios:[{id:'sq'}]},{id:'f0',fecha:'2026-12-03',ejercicios:[{id:'sq'}]},
   {id:'a1',fecha:'2026-12-23',ejercicios:[{id:'__resist__',params:P({disc:'bike',dist:'30,5',tiempo:'1:05:00'})}]}],
 res:[{fecha:'2026-12-21',disciplina:'Carrera',distancia_real:'8.2',duracion_real:'45:00'},{fecha:'2026-12-25',disciplina:'Carrera',distancia_km:'10'},
   {fecha:'2026-12-10',disciplina:'Natación',distancia_real:'1.5',duracion_real:'30:00'},{fecha:'2026-12-26T00:00:00',disciplina:'Running',distancia_real:5,rpe_real:6}],
 reg:[{sesion_id:'f1',fecha:'2026-12-22',completada:true},{sesion_id:'f1',fecha:'2026-12-22',completada:true},{sesion_id:'f2',fecha:'2026-12-24',completada:false},{sesion_id:'f0',fecha:'2026-12-03',completada:true}],
 ev:[{tipo:'actividad',actividad:'Pádel',fecha:'2026-12-22',duracion:'90'},{tipo:'actividad',actividad:'Pádel',fecha:'2026-12-25',duracion:60},{tipo:'actividad',actividad:'Fisio / recuperación',fecha:'2026-12-23',duracion:45},
   {tipo:'partido',fecha:'2026-12-20'},{tipo:'partido',fecha:'2026-12-27'},{tipo:'viaje',fecha:'2026-12-24'},{tipo:'actividad',actividad:'Yoga',fecha:'2026-12-05',duracion:60}]};
let r=R.calc(D,'semana',hoy);
assert.strictEqual(r.km.total,43.7,'8,2 + 5 + 30,5; la planificada sin hacer no cuenta');
assert.strictEqual(r.km.sesiones,3);assert.strictEqual(r.km.min,110);
assert.deepStrictEqual(r.km.lista.map(x=>x.id+x.km),['bici30.5','carrera13.2']);
assert.deepStrictEqual([r.fuerza.hechas,r.fuerza.previstas],[1,3],'registro duplicado cuenta una vez; la registrada a mano no es fuerza');
assert.strictEqual(r.fuerza.items[0].id,'f1');assert.strictEqual(r.km.items.length,3);assert.strictEqual(r.km.items[0].fecha,'2026-12-26','lo más reciente primero');assert.strictEqual(r.otros.items.length,2);
assert.strictEqual(r.otros.total,2,'fisio y viaje fuera; partido futuro fuera');assert.strictEqual(r.otros.min,150);
r=R.calc(D,'mes',hoy);
assert.strictEqual(r.km.total,45.2);assert.deepStrictEqual([r.fuerza.hechas,r.fuerza.previstas],[2,4]);
assert.deepStrictEqual(r.otros.lista.map(x=>x.nombre+x.veces),['Pádel2','Partido1','Yoga1']);
r=R.calc({},'semana',hoy);assert.strictEqual(r.km.total,0);assert.deepStrictEqual([r.fuerza.hechas,r.fuerza.previstas,r.fuerza.items.length],[0,0,0]);assert.strictEqual(r.otros.total,0);
// Cuenta el día en que se hizo (cuándo se registró), no el día planificado
const D2={fuerza:[{id:'a',fecha:'2026-12-14',nombre:'Plan · S4 · Sesión B',ejercicios:[{id:'sq'}]},{id:'b',fecha:'2026-12-23',ejercicios:[{id:'sq'}]},{id:'c',fecha:'2026-12-24',ejercicios:[{id:'sq'}]},{id:'d',fecha:'2026-12-22',ejercicios:[{id:'sq'}]}],
 reg:[{sesion_id:'a',fecha:'2026-12-14',completada:true,timestamp:'2026-12-21T19:16:21.934Z',datos:{rpe:7,duracion:50}},{sesion_id:'a',fecha:'2026-12-14',completada:true,timestamp:'2026-12-21T19:16:22.889Z'},
  {sesion_id:'b',fecha:'2026-12-23',completada:true,timestamp:'2026-12-26T12:35:09.265Z'},{sesion_id:'c',fecha:'2026-12-24',completada:true,timestamp:'2026-12-26T12:33:52.016Z'}]};
r=R.calc(D2,'semana',hoy);
assert.deepStrictEqual([r.fuerza.hechas,r.fuerza.previstas],[3,3],'la planificada el 14 y hecha el 21 cuenta esta semana');
assert.deepStrictEqual(r.fuerza.items.map(x=>x.id+x.fecha),['c2026-12-24','b2026-12-23','a2026-12-21'],'apuntada tarde en la misma semana: conserva su día');
assert.strictEqual(r.fuerza.items[2].planificada,'2026-12-14');assert.strictEqual(r.fuerza.items[2].min,50);
r=R.calc(D2,'semana','2026-12-16');assert.strictEqual(r.fuerza.hechas,0,'y no cuenta la semana en que estaba planificada');
console.log('resumen-inicio OK');
