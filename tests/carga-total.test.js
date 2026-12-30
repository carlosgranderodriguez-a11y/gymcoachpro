// node tests/carga-total.test.js
const assert=require('assert');
globalThis.CARGA=require('../carga.js');globalThis.METRICAS=require('../metricas.js');globalThis.CARRERA=require('../carrera.js');
const T=require('../carga-total.js');
const P=o=>Object.keys(o).map(k=>({id:k,val:String(o[k])}));
const near=(a,b,t,m)=>assert.ok(Math.abs(a-b)<=t,(m||'')+' esperado ~'+b+' y sale '+a);
// ── Fuerza: reps × intensidad × esfuerzo × dificultad × 3,5 ──
const ejDB={sq:{nombre:'Sentadilla',patron:'RD',rol:'Principal',categoria:'Fuerza'},curl:{nombre:'Curl de bíceps',categoria:'Fuerza'},
  zan:{nombre:'Zancada',patron:'RD',rol:'Secundario',unilateral:'Sí',categoria:'Fuerza'},mov:{nombre:'Movilidad de cadera',categoria:'Movilidad',patron:'MOV'},
  pl:{nombre:'Plancha frontal',patron:'CAE',categoria:'Core'},cmj:{nombre:'Salto vertical',categoria:'Pliometría'}};
const ses={id:'s1',ejercicios:[{id:'sq',bloque:'fuerza',params:P({series:4,reps:6,rir:2})}]};
let r=T.fuerzaSesion({datos:{rpe:7,duracion:60,ejercicios:[{id:'sq',sets:[1,2,3,4].map(()=>({reps:'6',load:'100'}))}]}},ses,{ejDB,rm:()=>125});
assert.strictEqual(r.fuente,'series');near(r.ua,80,1,'sentadilla 4×6 con 100 kg (máx 125), RIR 2:');
// sin máximo conocido: intensidad 0,7
r=T.fuerzaSesion({datos:{ejercicios:[{id:'sq',sets:[{reps:6,load:100}]}]}},ses,{ejDB,rm:()=>null});near(r.ua,Math.round(6*0.7*0.8*1.4*T.K_FUERZA),1);
// dificultad por tipo de ejercicio
assert.strictEqual(T.dificultad(ejDB.sq,'dinamico',{}),1.4);assert.strictEqual(T.dificultad(ejDB.curl,'dinamico',{}),0.5);
assert.strictEqual(T.dificultad(ejDB.zan,'dinamico',{}),1.1);assert.strictEqual(T.dificultad(ejDB.pl,'isometrico',{}),0.6);
assert.strictEqual(T.dificultad(ejDB.cmj,'pliometria',{}),1.2);assert.strictEqual(T.dificultad(ejDB.mov,'movilidad',{}),0);
// la movilidad no cuenta; isométrico: 5 s = 1 repetición; pliometría: intensidad 1
r=T.fuerzaSesion({datos:{rpe:8,ejercicios:[{id:'mov',sets:[{reps:10},{reps:10}]},{id:'pl',sets:[{tiempo:'0:30'},{tiempo:'0:30'}]},{id:'cmj',sets:[{reps:5},{reps:5}]}]}},null,{ejDB});
near(r.ua,Math.round((12*0.6*0.8*0.6+10*1*0.8*1.2)*T.K_FUERZA),1,'plancha + saltos:');assert.strictEqual(r.series,4);
// sin series apuntadas: minutos × RPE
r=T.fuerzaSesion({datos:{rpe:6,duracion:50,ejercicios:[]}},ses,{ejDB});assert.deepStrictEqual([r.ua,r.fuente],[300,'rpe']);
r=T.fuerzaSesion({datos:{}},ses,{ejDB});assert.strictEqual(r.ua,0);
// ── Resistencia: corazón + RPE ──
near(T.trimp(50,150,190,50)*3,270,3,'TRIMP × 3:');
r=T.resSesion({min:50,fc:150,rpe:6,disc:'carrera'},{max:190,rep:50});near(r.ua,285,3);assert.strictEqual(r.rpe,300);
r=T.resSesion({min:50,fc:150,rpe:6,disc:'natacion'},{max:190,rep:50});near(r.ua,Math.round(0.3*270+0.7*300),3,'natación 30/70:');
assert.strictEqual(T.resSesion({min:40,fc:0,rpe:5,disc:'bici'},{max:190}).ua,200,'sin pulso: solo RPE');
near(T.resSesion({min:50,fc:150,rpe:0,disc:'carrera'},{max:190,rep:50}).ua,270,3,'sin RPE: solo corazón');
assert.strictEqual(T.resSesion({min:50,fc:150,rpe:6,disc:'carrera'},{}).ua,300,'sin FC máxima: solo RPE');
// ── Aguda, crónica y reparto ──
const hoy='2026-12-30';
const D={nombre:'Alex',config:{},ejDB,
 fuerza:[{id:'s1',fecha:'2026-12-28',nombre:'Fuerza A',ejercicios:ses.ejercicios},{id:'s0',fecha:'2026-12-07',nombre:'Fuerza A',ejercicios:ses.ejercicios},
   {id:'p1',fecha:'2026-12-29',nombre:'Bici suave',ejercicios:[{id:'__resist__',params:P({disc:'bike',dist:'30',tiempo:'1:00:00',rpeFis:4})}]}],
 reg:[{sesion_id:'s1',fecha:'2026-12-28',completada:true,timestamp:'2026-12-28T19:00:00Z',datos:{rpe:7,duracion:60,ejercicios:[{id:'sq',sets:[1,2,3,4].map(()=>({reps:'6',load:'100'}))}]}},
   {sesion_id:'s1',fecha:'2026-12-28',completada:true,timestamp:'2026-12-28T19:00:01Z',datos:{rpe:7,duracion:60,ejercicios:[{id:'sq',sets:[1,2,3,4].map(()=>({reps:'6',load:'100'}))}]}},
   {sesion_id:'s0',fecha:'2026-12-07',completada:true,datos:{rpe:6,duracion:50}},{sesion_id:'p1',fecha:'2026-12-29',completada:true,datos:{}}],
 res:[{id:'r1',fecha:'2026-12-27',disciplina:'Carrera',nombre:'Rodaje',duracion_real:'50:00',distancia_real:'9',fc_media:150,fc_max:178,rpe_real:6},
   {id:'r2',fecha:'2026-12-01',disciplina:'Carrera',duracion_real:'40:00',rpe_real:5,fc_max:190},{id:'r3',fecha:'2027-01-02',disciplina:'Carrera',distancia_km:10}],
 ev:[{id:'e1',tipo:'actividad',actividad:'Pádel',fecha:'2026-12-26',duracion:60,rpe:5},{tipo:'actividad',actividad:'Fisio / recuperación',fecha:'2026-12-26',duracion:45,rpe:2},{tipo:'viaje',fecha:'2026-12-27'}]};
const R=T.calc(D,hoy);
assert.deepStrictEqual(R.actividades.map(a=>a.id),['fuerza','carrera','bici','ev:padel']);
const A=id=>R.actividades.find(a=>a.id===id);
assert.strictEqual(A('fuerza').items.length,1,'registro duplicado cuenta una vez');
near(A('fuerza').aguda,Math.round(24*(100/125)*0.8*1.4*T.K_FUERZA),8,'fuerza con máximo estimado de las propias series:');
near(A('carrera').aguda,276,3,'FC máxima = la más alta vista (190), reposo 60 por defecto:');assert.strictEqual(A('bici').aguda,240);assert.strictEqual(A('ev:padel').aguda,300);
assert.strictEqual(A('ev:padel').nombre,'Pádel');
assert.strictEqual(R.aguda,R.actividades.reduce((s,a)=>s+a.aguda,0));
near(R.cronica,(R.aguda+300)/4,3,'crónica = 28 días ÷ 4 (la de fuerza del 7 dic entra; la carrera del 1 dic no)');
assert.ok(R.hayHist&&R.ratio>1.5&&R.estado.id==='alta');
assert.strictEqual(T.calc({},hoy).aguda,0);assert.strictEqual(T.calc({},hoy).ratio,null);
assert.strictEqual(T.estadoRatio(1.05).id,'zona');assert.strictEqual(T.estadoRatio(0.6).id,'baja');assert.strictEqual(T.estadoRatio(1.4).id,'precaucion');
console.log('carga-total OK');
