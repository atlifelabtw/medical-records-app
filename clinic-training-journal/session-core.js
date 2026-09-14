/* Shared, dependency-free Session rules. No patient data is stored in the browser. */
(function(root){
  const clone=value=>JSON.parse(JSON.stringify(value));
  const ordered=items=>[...(items||[])].sort((a,b)=>(a.sort_order||0)-(b.sort_order||0)||String(a.id).localeCompare(String(b.id)));
  const today=()=>new Date().toLocaleDateString('sv-SE');
  const dates=(patient,sessions)=>[...new Set([...(patient.records||[]).map(r=>r.visit_date),...sessions.filter(s=>s.patient_id===patient.id).map(s=>s.session_date)])].sort((a,b)=>b.localeCompare(a));
  const previous=(sessions,patientId,date)=>sessions.filter(s=>s.patient_id===patientId&&s.session_date<date).sort((a,b)=>b.session_date.localeCompare(a.session_date))[0]||null;
  const blank=(patientId,date=today())=>({id:null,patient_id:patientId,session_date:date,notes:'',exercises:[],bfr:[]});
  const copy=(session,date=today())=>({...blank(session.patient_id,date),exercises:ordered(session.exercises).map(({id,session_id,...x})=>clone(x)),bfr:ordered(session.bfr).map(({id,session_id,...x})=>({...clone(x),exercises:ordered(x.exercises).map(({id,bfr_session_id,...e})=>clone(e))}))});
  const number=(value,integer=false)=>{if(value===''||value===null||value===undefined)return null;const str=String(value).trim();if(!(integer?/^\d+$/:/^\d+(\.\d+)?$/).test(str))throw Error(integer?'次數與組數請填非負整數':'數值請填非負數字');const n=Number(str);if(!Number.isFinite(n)||n>1000000)throw Error('數值超出可儲存範圍');return n};
  const payload=d=>({...clone(d),exercises:d.exercises.map((x,i)=>({...x,weight:number(x.weight),reps:number(x.reps,true),sets:number(x.sets,true),sort_order:i})),bfr:d.bfr.map((x,i)=>({...x,pressure:number(x.pressure),lop:number(x.lop),lop_percent:number(x.lop_percent),pressure_unit:'mmHg',sort_order:i,exercises:x.exercises.map((e,j)=>({...e,sort_order:j}))}))});
  root.AtLifeSessionCore={clone,ordered,today,dates,previous,blank,copy,number,payload};
})(globalThis);
