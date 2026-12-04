// Pruebas de los cálculos centrales: node tests/metricas.test.js
const assert=require('assert');
globalThis.window=globalThis;require('../carga.js');const M=require('../metricas.js');
const P=o=>Object.keys(o).map(k=>({id:k,val:String(o[k])}));
const DB={sq:{nombre:'Sentadilla'},zr:{nombre:'Zancada',unilateral:'Sí'},cp:{nombre:'Copenhague',tipo_contraccion:['isometrica']},dj:{nombre:'Drop jump'},lb:{nombre:'Lanzamiento balón medicinal'},mv:{nombre:'Movilidad cadera',categoria:'Movilidad'},sp:{nombre:'Sprints'}};
const ej=[
 {id:'mv',bloque:'activacion',params:P({series:2,reps:8})},
 {id:'sq',bloque:'fuerza',params:P({series:4,reps:6,kg:80,rir:2,descanso:'120s'})},
 {id:'zr',bloque:'fuerza',params:P({series:3,reps:8,kg:12})},
 {id:'cp',bloque:'fuerza',params:P({series:3,duracion:30})},
 {id:'dj',bloque:'pliometria',params:P({series:3,reps:5})},
 {id:'lb',bloque:'potencia',params:P({series:3,reps:6,kg:4})},
 {id:'sp',bloque:'desplazamientos',params:P({series:4,distancia:30})}
];
let r=M.sesion(ej,null,DB);
assert.strictEqual(r.ejercicios,7);
assert.strictEqual(r.prog.series,20,'series sin movilidad');
assert.strictEqual(r.prog.reps,4*6+3*8*2,'reps dinámicas, unilateral ×2');
assert.strictEqual(r.prog.ton,4*6*80+3*8*12*2,'tonelaje');
assert.strictEqual(r.prog.iso,90,'isométrico s');
assert.strictEqual(r.prog.contactos,15);
assert.strictEqual(r.prog.lanz,18);
assert.strictEqual(r.prog.dist,120);
assert.strictEqual(r.real,null,'sin registro no hay realizado');
// con registro
const reg={datos:{rpe:7,duracion:60,ejercicios:[null,{sets:[{reps:6,load:80},{reps:6,load:85},{reps:5,load:85},{reps:'',load:''}]},{sets:[{reps:8,load:12}]},null,{sets:[{reps:5},{reps:5},{reps:5}]},null,null]}};
r=M.sesion(ej,reg,DB);
assert.strictEqual(r.real.series,3+1+3);
assert.strictEqual(r.real.ton,6*80+6*85+5*85+8*12*2);
assert.strictEqual(r.real.uaFoster,420,'Foster = 60 × 7');
assert.strictEqual(r.real.cumplimiento,Math.round(7/20*100));
assert.strictEqual(r.real.iso,null,'iso no registrado = null, no 0');
// sin duración real → sin Foster
r=M.sesion(ej,{datos:{rpe:7,ejercicios:[]}},DB);assert.strictEqual(r.real.uaFoster,null);
// tipos
assert.strictEqual(M.tipoEstimulo(ej[0],DB.mv),'movilidad');assert.strictEqual(M.tipoEstimulo(ej[3],DB.cp),'isometrico');
// reparto por bloque suma 100
r=M.sesion(ej,null,DB);const s=r.bloques.reduce((a,b)=>a+b.pctSeries,0);assert.ok(Math.abs(s-100)<=2);
console.log('OK · metricas', JSON.stringify(r.prog));
// con ficha científica manda el perfil
globalThis.CIENCIA=require('../ciencia.js');
const DB2={pa:{nombre:'Press pallof tumbado',ciencia:JSON.stringify({perfiles:['isometrico'],mov:{},musc:{},contr:{}})}};
const r2=M.sesion([{id:'pa',bloque:'core',params:P({series:3,duracion:30})}],null,DB2);
assert.strictEqual(r2.prog.iso,90,'pallof isométrico por ficha');assert.strictEqual(r2.prog.reps,null);
console.log('ficha científica OK');
