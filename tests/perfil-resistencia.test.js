const assert=require('assert');
const vm=require('vm');const fs=require('fs');
const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync(__dirname+'/../carrera.js','utf8'),ctx);
global.CARRERA=ctx.CARRERA;
const P=require('../perfil-resistencia.js');
assert.strictEqual(P.descansoSec('2min'),120);assert.strictEqual(P.descansoSec('90s'),90);
assert.strictEqual(P.descansoSec('1:30'),90);assert.strictEqual(P.descansoSec("1'30\""),90);assert.strictEqual(P.descansoSec('2'),120);
const E=[
 {type:'calentamiento',reps:'1',tiempo_total:'10:00',zona:''},
 {type:'serie',reps:'6',dist_km:'1',ritmo:'4:00',zona:'Z4',descanso:'2min'},
 {type:'vuelta',reps:'1',tiempo_total:'5:00',zona:'RPE 3'}];
const R=P.resumen(E,null);
assert.strictEqual(R.tramos.length,1+6+5+1,'6 series + 5 descansos');
assert.strictEqual(R.sec,600+6*240+5*120+300);
assert.strictEqual(R.km,6);assert.strictEqual(R.porZona.Z4,1440);assert.strictEqual(R.porZona.Z1,600+600+300);
assert.ok(R.tss>40&&R.tss<80,'TSS razonable '+R.tss);
// con umbral: el ritmo decide la zona y el IF
const perfil={ritmo_umbral:240};
assert.strictEqual(P.zonaPaso({type:'serie',ritmo:'4:50'},perfil).z,'Z2');
const R2=P.resumen([{type:'serie',reps:1,tiempo_total:'60:00',ritmo:'4:00'}],perfil);
assert.strictEqual(R2.tss,100,'1 h a ritmo umbral = 100 TSS');assert.strictEqual(R2.IF,1);
assert.ok(P.svg(R).indexOf('<rect')>0);assert.strictEqual(P.html([],null),'');
assert.strictEqual(P.resumen([{type:'serie',reps:3}],null).sinTiempo,1);
console.log('perfil-resistencia OK');
