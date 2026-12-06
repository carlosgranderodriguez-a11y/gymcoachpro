/* ============================================================
   PERFIL DE RESISTENCIA · gráfico de la estructura de una sesión de
   resistencia (barras por zona, ancho = tiempo), reparto del tiempo por
   zonas y TSS/IF previstos. Portado del constructor de workouts de la app
   de triatlón (coach.html → renderWorkoutChart / renderZoneDistribution /
   recalcTSS) y adaptado a la estructura de GymCoach:
   {type, reps, dist_km, ritmo, tiempo_total, zona, descanso, notas}.
   Se usa en el editor de resistencia del panel y en la app del atleta.
   ============================================================ */
(function(root){
  var ZB=[ // mismas zonas y colores que carrera.js
    {z:'Z1',nombre:'Recuperación',iff:0.70,color:'#CFE6E3'},
    {z:'Z2',nombre:'Base aeróbica',iff:0.82,color:'#E6CFA8'},
    {z:'Z3',nombre:'Tempo',iff:0.90,color:'#F0B48F'},
    {z:'Z4',nombre:'Umbral',iff:0.98,color:'#E07A5F'},
    {z:'Z5',nombre:'VO2máx',iff:1.06,color:'#B23A48'}
  ];
  function CAR(){return root.CARRERA||(typeof CARRERA!=='undefined'?CARRERA:null);}
  function zonasBase(){var C=CAR();return (C&&C.ZONAS)||ZB;}
  function zInfo(z){var L=zonasBase();for(var i=0;i<L.length;i++)if(L[i].z===z)return L[i];return L[0];}
  var POR_TIPO={calentamiento:'Z1',serie:'Z4',recuperacion:'Z1',vuelta:'Z1'};
  var NOMBRE_TIPO={calentamiento:'Calentamiento',serie:'Serie',recuperacion:'Recuperación',vuelta:'Vuelta a la calma'};

  function num(v){if(v==null||v==='')return 0;var n=parseFloat(String(v).replace(',','.'));return isFinite(n)?n:0;}
  // «10:00», «1:05:00», «45» (min) → segundos
  function reloj(v){
    if(v==null||v==='')return 0;var s=String(v).trim();
    if(s.indexOf(':')===-1)return Math.round(num(s)*60);
    var p=s.split(':').map(function(x){return num(x);});
    if(p.length===3)return Math.round(p[0]*3600+p[1]*60+p[2]);
    if(p.length===2)return Math.round(p[0]*60+p[1]);
    return 0;
  }
  // «2min», «90s», «1:30», «2'», «1 min 30 s» → segundos
  function descansoSec(v){
    if(!v)return 0;var s=String(v).toLowerCase().replace(',','.').trim();
    if(/^\d+(\.\d+)?$/.test(s))return Math.round(num(s)*60); // número solo = minutos
    if(/^\d{1,2}:\d{2}$/.test(s))return reloj(s);
    var t=0,m=s.match(/(\d+(?:\.\d+)?)\s*(?:min|m\b|'|’)/),sg=s.match(/(\d+(?:\.\d+)?)\s*(?:s\b|seg|"|”)/);
    if(m)t+=num(m[1])*60;if(sg)t+=num(sg[1]);
    if(!m&&!sg){var n=s.match(/(\d+(?:\.\d+)?)/);if(n)t=num(n[1])*60;}
    return Math.round(t);
  }
  function rpeAZona(r){return r<=3?'Z1':r<=5?'Z2':r<=6?'Z3':r<=8?'Z4':'Z5';}

  // Zona de un paso: lo escrito (Z1-Z5 o RPE) → ritmo frente al umbral del atleta → por tipo de paso
  function zonaPaso(st,perfil){
    var txt=String(st.zona||'').toUpperCase(),m=txt.match(/Z\s*([1-5])/);
    if(m)return {z:'Z'+m[1],fuente:'escrita'};
    var r=txt.match(/RPE\s*(\d+(?:[.,]\d+)?)/);
    if(r)return {z:rpeAZona(num(r[1])),fuente:'RPE'};
    var pace=reloj(st.ritmo);
    if(pace>0&&perfil&&perfil.ritmo_umbral&&CAR()&&CAR().zonaDeRitmo){
      var zr=CAR().zonaDeRitmo(perfil,pace);if(zr)return {z:zr,fuente:'ritmo'};
    }
    return {z:POR_TIPO[st.type]||'Z2',fuente:'tipo'};
  }
  // Duración de UNA repetición del paso
  function durPaso(st){
    var t=reloj(st.tiempo_total);if(t>0)return t;
    var km=num(st.dist_km),pace=reloj(st.ritmo);
    return km>0&&pace>0?Math.round(km*pace):0;
  }

  // Estructura → tramos en orden (repeticiones desplegadas y descanso entre repeticiones)
  function tramos(estructura,perfil){
    var out=[];
    (estructura||[]).forEach(function(st,i){
      var reps=Math.max(1,Math.round(num(st.reps)||1)),d=durPaso(st),zp=zonaPaso(st,perfil),dsc=descansoSec(st.descanso);
      var km=num(st.dist_km),pace=reloj(st.ritmo);
      for(var k=0;k<reps;k++){
        if(d>0)out.push({paso:i,tipo:st.type,z:zp.z,fuente:zp.fuente,sec:d,km:km,pace:pace,rep:k+1,reps:reps});
        if(dsc>0&&k<reps-1)out.push({paso:i,tipo:'descanso',z:'Z1',fuente:'descanso',sec:dsc,km:0,pace:0,rep:k+1,reps:reps});
      }
    });
    return out;
  }

  // Resumen: tiempo, km, TSS, IF y minutos por zona
  function resumen(estructura,perfil){
    var T=tramos(estructura,perfil),sec=0,km=0,tssAcc=0,ifAcc=0,porZona={};
    zonasBase().forEach(function(z){porZona[z.z]=0;});
    T.forEach(function(t){
      // IF: si hay ritmo y umbral, el real (umbral/ritmo); si no, el típico de la zona
      var IF=(t.pace>0&&perfil&&perfil.ritmo_umbral)?Math.max(0.4,Math.min(1.3,perfil.ritmo_umbral/t.pace)):zInfo(t.z).iff;
      sec+=t.sec;km+=t.km;tssAcc+=t.sec/3600*IF*IF*100;ifAcc+=IF*t.sec;porZona[t.z]=(porZona[t.z]||0)+t.sec;
    });
    return {tramos:T,sec:sec,km:Math.round(km*100)/100,tss:Math.round(tssAcc),IF:sec?Math.round(ifAcc/sec*100)/100:0,porZona:porZona,
      sinTiempo:(estructura||[]).filter(function(st){return !durPaso(st);}).length};
  }

  function fmt(sec){sec=Math.round(sec||0);var h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;
    return h?h+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0'):m+':'+String(s).padStart(2,'0');}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}

  // Gráfico SVG: una barra por tramo, ancho = tiempo, alto = zona
  function svg(R,o){
    o=o||{};var T=R.tramos;if(!T.length||!R.sec)return '';
    var W=800,H=o.alto||120,padB=2,padT=6,cH=H-padB-padT,L=zonasBase(),x=0,b='';
    // líneas guía por zona
    L.forEach(function(z,i){var y=H-padB-cH*(i+1)/L.length;b+='<line x1="0" y1="'+y.toFixed(1)+'" x2="'+W+'" y2="'+y.toFixed(1)+'" stroke="currentColor" stroke-opacity=".08" stroke-width="1"/>';});
    T.forEach(function(t){
      var w=t.sec/R.sec*W,i=Math.max(0,L.findIndex(function(z){return z.z===t.z;})),h=cH*(i+1)/L.length,y=H-padB-h,zi=zInfo(t.z);
      var tit=(t.tipo==='descanso'?'Descanso':(NOMBRE_TIPO[t.tipo]||t.tipo))+(t.reps>1&&t.tipo!=='descanso'?' '+t.rep+'/'+t.reps:'')+' · '+fmt(t.sec)+' · '+t.z+' '+zi.nombre;
      b+='<rect x="'+x.toFixed(2)+'" y="'+y.toFixed(2)+'" width="'+Math.max(w,0.5).toFixed(2)+'" height="'+h.toFixed(2)+'" rx="1.5" fill="'+zi.color+'" opacity="'+(t.tipo==='descanso'?0.45:0.9)+'" stroke="#fff" stroke-width="0.6"><title>'+esc(tit)+'</title></rect>';
      x+=w;
    });
    b+='<line x1="0" y1="'+(H-padB)+'" x2="'+W+'" y2="'+(H-padB)+'" stroke="currentColor" stroke-opacity=".35" stroke-width="1"/>';
    var marcas='<div style="display:flex;justify-content:space-between;font-size:11px;opacity:.55;margin-top:2px"><span>0:00</span><span>'+fmt(R.sec/2)+'</span><span>'+fmt(R.sec)+'</span></div>';
    return '<svg viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" style="width:100%;height:'+(o.altoCss||H)+'px;display:block" role="img" aria-label="Perfil de la sesión por zonas">'+b+'</svg>'+marcas;
  }

  // Reparto del tiempo por zonas (barras horizontales)
  function distribucion(R){
    if(!R.sec)return '';
    return zonasBase().map(function(z){
      var s=R.porZona[z.z]||0;if(!s)return '';var pct=s/R.sec*100;
      return '<div style="margin:5px 0"><div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:3px"><span><b>'+z.z+'</b> '+esc(z.nombre)+'</span><span style="opacity:.7">'+fmt(s)+' · '+Math.round(pct)+' %</span></div>'
        +'<div style="height:6px;border-radius:3px;background:rgba(127,127,127,.15);overflow:hidden"><div style="height:100%;width:'+pct.toFixed(1)+'%;background:'+z.color+';border-radius:3px"></div></div></div>';
    }).join('');
  }

  // Bloque completo listo para pintar (gráfico + chips + reparto)
  function html(estructura,perfil,o){
    o=o||{};var R=resumen(estructura,perfil);if(!R.sec)return '';
    var chip=function(v,u){return '<span style="display:inline-flex;align-items:baseline;gap:3px;padding:3px 9px;border-radius:999px;border:1px solid rgba(127,127,127,.25);font-size:12px"><b>'+v+'</b><span style="opacity:.65;font-size:11px">'+u+'</span></span>';};
    var h='<div class="perfil-res">'
      +'<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">'+chip(fmt(R.sec),'tiempo')+(R.km?chip(String(R.km).replace('.',','),'km'):'')
      +(o.sinTSS?'':chip(R.tss,'TSS')+chip(R.IF.toFixed(2).replace('.',','),'IF'))+'</div>'
      +svg(R,{alto:o.alto,altoCss:o.altoCss})
      +'<div style="margin-top:8px">'+distribucion(R)+'</div>';
    if(R.sinTiempo&&!o.sinAviso)h+='<div style="font-size:11px;opacity:.6;margin-top:4px">'+R.sinTiempo+' paso'+(R.sinTiempo>1?'s':'')+' sin tiempo ni km + ritmo: no salen en el gráfico.</div>';
    return h+'</div>';
  }

  root.PERFIL_RES={resumen:resumen,tramos:tramos,svg:svg,distribucion:distribucion,html:html,zonaPaso:zonaPaso,durPaso:durPaso,descansoSec:descansoSec,fmt:fmt};
  if(typeof module!=='undefined'&&module.exports)module.exports=root.PERFIL_RES;
})(typeof window!=='undefined'?window:this);
