/* Educational two-complex approximation, not a calibrated Cu–Cl speciation model.
 * K is a chosen visual teaching coefficient, NOT an experimental formation constant.
 * Concentrations in mol/L, stored quantities in mmol, volume in mL.
 * Intermediate chloride complexes, activities, sulfate and temperature are omitted.
 */
(function(root){
  const VISUAL_K = 0.015;
  function chlorideAmount(o){return Number.isFinite(o.chloride)?Math.max(0,o.chloride):Math.max(0,(o.mix.acid||0)+(o.mix.salt||0));}
  function copperState(o){
    const cu=o.vol>0?Math.max(0,o.mix.copper||0)/o.vol:0;
    const chloride=o.vol>0?chlorideAmount(o)/o.vol:0;
    if(cu<=1e-10)return {copper:cu,chloride,freeChloride:chloride,fraction:0,tone:'Không có Cu²⁺ hòa tan',color:'#92c2c4'};
    // Solve the chloride mass balance: Cl_total = Cl_free + 4[CuCl4].
    let lo=0,hi=chloride;
    for(let i=0;i<55;i++){const free=(lo+hi)/2,w=VISUAL_K*free**4,f=w/(1+w);if(free+4*cu*f>chloride)hi=free;else lo=free;}
    const free=(lo+hi)/2,w=VISUAL_K*free**4,f=w/(1+w);
    const blue=[66,153,213],yellow=[211,194,50],water=[188,220,218];
    const strength=Math.min(1,Math.sqrt(cu/0.07));
    const color='#'+blue.map((v,i)=>Math.round(water[i]+(v*(1-f)+yellow[i]*f-water[i])*strength).toString(16).padStart(2,'0')).join('');
    return {copper:cu,chloride,freeChloride:free,fraction:f,color,tone:f<.08?'Xanh lam':f<.35?'Xanh lam ngả lục':f<.8?'Xanh lục':'Vàng lục'};
  }
  const api={chlorideAmount,copperState,VISUAL_K};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Chemistry=api;
})(typeof globalThis!=='undefined'?globalThis:this);
