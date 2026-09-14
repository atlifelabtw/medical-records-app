const sb=window.sb;
const $=selector=>document.querySelector(selector);
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const friendlyError=message=>({
  'Invalid login credentials':'Email 或密碼錯誤',
  'Email not confirmed':'請先到信箱完成 Email 驗證',
  'User already registered':'這個 Email 已經建立過帳號',
  'super admin required':'只有主管理員可以執行這個操作',
  'duplicate key value violates unique constraint':'名稱已經存在'
}[message]||String(message||'發生錯誤'));

let profile=null;
let patients=[];
let training=null;
let searchText='';
let currentRoute='home';
let modalSubmit=null;

function notify(text){
  const old=$('.toast');if(old)old.remove();
  const node=document.createElement('div');node.className='toast';node.textContent=text;document.body.append(node);
  setTimeout(()=>node.remove(),2200);
}

function setAuthMode(mode){
  $('#authForm [name="mode"]').value=mode;
  const setup=mode==='setup';
  $('#loginTab').classList.toggle('active',!setup);$('#setupTab').classList.toggle('active',setup);
  $('#loginTab').setAttribute('aria-selected',String(!setup));$('#setupTab').setAttribute('aria-selected',String(setup));
  $('#authSubmit').textContent=setup?'建立帳號':'登入';$('#setupHint').hidden=!setup;
  $('#loginPassword').autocomplete=setup?'new-password':'current-password';
  if(setup&&!$('#authForm [name="email"]').value)$('#authForm [name="email"]').value='atlifelabtw@gmail.com';
  $('#authMsg').textContent='';
}

$('#loginTab').onclick=()=>setAuthMode('login');
$('#setupTab').onclick=()=>setAuthMode('setup');
$('#showPassword').onclick=()=>{const field=$('#loginPassword');field.type=field.type==='password'?'text':'password';$('#showPassword').textContent=field.type==='password'?'顯示密碼':'隱藏密碼'};
$('#authForm').onsubmit=async event=>{
  event.preventDefault();
  const data=new FormData(event.currentTarget),mode=String(data.get('mode')),email=String(data.get('email')).trim().toLowerCase(),password=String(data.get('password'));
  $('#authSubmit').disabled=true;$('#authMsg').textContent=mode==='setup'?'建立帳號中…':'登入中…';
  try{
    if(mode==='setup'){
      const result=await sb.auth.signUp({email,password});
      if(result.error)throw Error(result.error.message);
      if(result.data?.access_token){location.reload();return}
      $('#authMsg').textContent='帳號已建立。請到信箱完成驗證，再回來登入。';
      setAuthMode('login');
      $('#authMsg').textContent='帳號已建立。請到信箱完成驗證，再回來登入。';
    }else{
      const result=await sb.auth.signInWithPassword({email,password});
      if(result.error)throw Error(result.error.message);
      await boot();
    }
  }catch(error){$('#authMsg').textContent=friendlyError(error.message)}finally{$('#authSubmit').disabled=false}
};

function openModal(title,fields,onSubmit,submitText='儲存'){
  $('#modalTitle').textContent=title;$('#modalFields').innerHTML=fields;$('#modalError').textContent='';$('#submitButton').textContent=submitText;
  modalSubmit=onSubmit;$('#modal').showModal();
}
function closeModal(){modalSubmit=null;$('#modal').close()}
$('#modalClose').onclick=closeModal;$('#cancel').onclick=closeModal;
$('#modalForm').onsubmit=async event=>{
  event.preventDefault();if(!modalSubmit)return closeModal();
  const button=$('#submitButton');button.disabled=true;$('#modalError').textContent='';
  try{const result=await modalSubmit(new FormData(event.currentTarget));if(result?.error)throw Error(result.error.message);closeModal()}catch(error){$('#modalError').textContent=friendlyError(error.message)}finally{button.disabled=false}
};

function preparePatient(patient){
  $('#pageTitle').textContent=patient.name;
  $('#breadcrumbs').innerHTML=`<button type="button" data-route="library">患者列表</button><span>›</span><span>${esc(patient.name)}</span>`;
  $('#breadcrumbs [data-route]').onclick=()=>navigate('library');
}

async function load(){
  const result=await sb.from('patients').select('*').order('created_at');
  if(result.error)throw Error(result.error.message);
  patients=(result.data||[]).map(patient=>({...patient,records:[]}));
  await training.load();
  $('#allCount').textContent=String(patients.length);
  applyRoute();
}

function sortedPatients(list){
  const mode=$('#sort').value;
  return [...list].sort((a,b)=>mode==='name'?a.name.localeCompare(b.name,'zh-TW'):mode==='created'?String(b.created_at).localeCompare(String(a.created_at)):String(b.updated_at).localeCompare(String(a.updated_at)));
}
function patientSearchText(patient){
  const sessionText=training.sessions.filter(session=>session.patient_id===patient.id).flatMap(session=>[session.session_date,session.notes,...(session.exercises||[]).flatMap(item=>[item.exercise_name_snapshot,item.notes]),...(session.bfr||[]).flatMap(item=>[item.body_part,item.side,item.pressure,item.lop,item.lop_percent,item.notes,...(item.exercises||[]).flatMap(exercise=>[exercise.exercise_name,exercise.reps_scheme,exercise.notes])])]).join(' ');
  return `${patient.name} ${patient.case_history||''} ${sessionText}`.toLowerCase();
}
function renderHome(focusSearch=false){
  currentRoute='home';$('#pageTitle').textContent='首頁';$('#breadcrumbs').innerHTML='';
  const query=searchText.trim().toLowerCase();
  const visible=sortedPatients(patients.filter(patient=>!query||patientSearchText(patient).includes(query)));
  $('#workspace').innerHTML=`<h2 class="largeTitle">患者</h2><div class="patientGrid">${visible.map(patient=>`<button type="button" class="patientCell" data-patient="${patient.id}"><b>${esc(patient.name)}</b><span>${esc((patient.case_history||'尚未填寫病例').slice(0,90))}</span><small>${training.sessions.filter(session=>session.patient_id===patient.id).length} 次 Session</small></button>`).join('')||`<div class="iosGroup"><p class="emptyState">${query?'沒有符合的患者或訓練紀錄':'尚未建立患者'}</p></div>`}</div>`;
  document.querySelectorAll('[data-patient]').forEach(button=>button.onclick=()=>navigate(`patient/${button.dataset.patient}`));
  if(focusSearch)setTimeout(()=>$('#globalSearch').focus(),0);
}

function renderSettings(){
  currentRoute='settings';$('#pageTitle').textContent='系統設定';$('#breadcrumbs').innerHTML='';
  $('#workspace').innerHTML=`<h2 class="largeTitle">系統設定</h2><div class="iosGroup settingsList">
    <div class="iosRow"><span><b>肌力訓練項目</b><small>新增、改名、排序、停用或恢復共用項目</small></span><div class="settingsActions"><button type="button" id="manageExercises">管理</button></div></div>
    <div class="iosRow"><span><b>完整 JSON 備份</b><small>包含患者、病例、Session、肌力訓練與 BFR</small></span><div class="settingsActions"><button type="button" id="exportJson">匯出</button>${profile.role==='super_admin'?'<button type="button" id="importJson">還原</button>':''}</div></div>
    ${profile.role==='super_admin'?'<div class="iosRow"><span><b>帳號與權限</b><small>啟用已完成註冊的診所工作人員</small></span><div class="settingsActions"><button type="button" id="manageUsers">管理</button></div></div>':''}
  </div>`;
  $('#manageExercises').onclick=()=>training.openLibrary(true);
  $('#exportJson').onclick=exportBackup;
  if($('#importJson'))$('#importJson').onclick=()=>$('#jsonFile').click();
  if($('#manageUsers'))$('#manageUsers').onclick=manageUsers;
}

function patientForm(patient=null){
  openModal(patient?'編輯患者':'新增患者',`<label class="field">姓名<input name="name" required maxlength="100" value="${esc(patient?.name||'')}"></label><label class="field">病例<textarea name="case_history" rows="6" placeholder="手術、疼痛、目前訓練方向…">${esc(patient?.case_history||'')}</textarea></label>`,async data=>{
    const values={name:String(data.get('name')).trim(),case_history:String(data.get('case_history')||''),updated_at:new Date().toISOString()};
    const result=patient?await sb.from('patients').update(values).eq('id',patient.id).select().single():await sb.from('patients').insert(values).select().single();
    if(result.error)return result;
    await load();navigate(`patient/${result.data.id}`);notify(patient?'患者資料已更新':'患者已建立');return result;
  });
}

async function deletePatient(patient){
  if(!confirm(`確定刪除「${patient.name}」及其所有 Session？`))return;
  const result=await sb.from('patients').delete().eq('id',patient.id);
  if(result.error)return alert(friendlyError(result.error.message));
  await load();navigate('library');notify('患者已刪除');
}

async function exportBackup(){
  const result=await sb.rpc('export_training_backup');if(result.error)return alert(friendlyError(result.error.message));
  const blob=new Blob([JSON.stringify(result.data,null,2)],{type:'application/json'}),link=document.createElement('a');
  link.href=URL.createObjectURL(blob);link.download=`training-journal-${new Date().toLocaleDateString('sv-SE')}.json`;link.click();URL.revokeObjectURL(link.href);
}
$('#jsonFile').onchange=async event=>{
  const file=event.target.files[0];if(!file)return;
  try{
    const payload=JSON.parse(await file.text());
    if(!confirm('還原會以備份內容取代目前的患者與訓練資料，系統會先保存目前狀態。確定繼續？'))return;
    const result=await sb.rpc('import_training_backup',{p_payload:payload});if(result.error)throw Error(result.error.message);
    await load();navigate('home');notify('備份已還原');
  }catch(error){alert(friendlyError(error.message))}finally{event.target.value=''}
};

async function manageUsers(){
  const result=await sb.from('profiles').select('*').order('created_at');if(result.error)return alert(friendlyError(result.error.message));
  const users=result.data||[];
  openModal('帳號與權限',`<p class="subtle">工作人員先在登入頁選「首次設定」完成註冊，再由主管理員啟用。</p><div class="iosGroup">${users.map(user=>`<div class="iosRow"><b>${esc(user.display_name||user.email)}</b><small>${esc(user.email)} · ${user.role==='super_admin'?'主管理員':user.active?'已啟用':'等待啟用'}</small>${user.role==='super_admin'?'':'<div class="settingsActions"><button type="button" data-user-toggle="'+user.id+'">'+(user.active?'停用':'啟用')+'</button></div>'}</div>`).join('')}</div>`,()=>({}), '完成');
  document.querySelectorAll('[data-user-toggle]').forEach(button=>button.onclick=async()=>{
    const user=users.find(item=>item.id===button.dataset.userToggle),update=await sb.from('profiles').update({active:!user.active,role:'sub_admin',updated_at:new Date().toISOString()}).eq('id',user.id).select().single();
    if(update.error)return alert(friendlyError(update.error.message));closeModal();manageUsers();
  });
}

function navigate(route,{replace=false}={}){
  if(training?.dirty&&!training.allowNavigation())return;
  const hash='#'+route;(replace?history.replaceState:history.pushState).call(history,null,'',hash);applyRoute();closeSidebar();
}
function applyRoute(){
  const route=location.hash.slice(1)||'home';currentRoute=route;
  document.querySelectorAll('.sideItem').forEach(button=>button.classList.toggle('active',route.startsWith(button.dataset.nav)));
  if(route==='home'||route==='library')return renderHome();
  if(route==='search')return renderHome(true);
  if(route==='new-patient')return patientForm();
  if(route==='exercise-library'){training.openLibrary(true);return navigate('settings',{replace:true})}
  if(route==='settings')return renderSettings();
  const patientMatch=route.match(/^patient\/([^/]+)$/);if(patientMatch){const patient=patients.find(item=>item.id===patientMatch[1]);return patient?training.renderPatient(patient):navigate('library',{replace:true})}
  const sessionMatch=route.match(/^session\/([^/]+)\/(\d{4}-\d{2}-\d{2})$/);if(sessionMatch)return training.openDate(sessionMatch[1],sessionMatch[2]);
  navigate('home',{replace:true});
}

function openSidebar(){$('#sidebar').classList.add('open');$('#sidebarOverlay').hidden=false;$('#mobileMenu').setAttribute('aria-expanded','true')}
function closeSidebar(){$('#sidebar').classList.remove('open');$('#sidebarOverlay').hidden=true;$('#mobileMenu').setAttribute('aria-expanded','false')}
$('#mobileMenu').onclick=openSidebar;$('#sidebarClose').onclick=closeSidebar;$('#sidebarOverlay').onclick=closeSidebar;
document.querySelectorAll('[data-nav]').forEach(button=>button.onclick=()=>navigate(button.dataset.nav));
$('#homeBrand').onclick=()=>navigate('home');$('#headerSettings').onclick=()=>navigate('settings');$('#addPatient').onclick=()=>patientForm();
$('#globalSearch').oninput=event=>{searchText=event.target.value;renderHome()};$('#sort').onchange=()=>renderHome();
$('#logout').onclick=async()=>{await sb.auth.signOut();location.hash='';location.reload()};
addEventListener('hashchange',applyRoute);

function registerWebTools(){
  const context=document.modelContext;if(!context?.registerTool)return;
  const controller=new AbortController();
  Promise.resolve(context.registerTool({name:'search_patients',title:'搜尋患者與訓練紀錄',description:'以姓名、病例、日期、訓練動作、BFR 或備註搜尋目前診所資料。',inputSchema:{type:'object',properties:{query:{type:'string'}},required:['query'],additionalProperties:false},annotations:{readOnlyHint:true,untrustedContentHint:true},execute(input){const query=String(input?.query||'').trim();if(!query)throw Error('query is required');const found=patients.filter(patient=>patientSearchText(patient).includes(query.toLowerCase())).map(patient=>({id:patient.id,name:patient.name}));searchText=query;$('#globalSearch').value=query;navigate('home');return{count:found.length,patients:found}}},{signal:controller.signal})).catch(()=>{});
  Promise.resolve(context.registerTool({name:'create_patient',title:'建立患者',description:'建立一位新的診所患者，並在患者頁顯示病例。',inputSchema:{type:'object',properties:{name:{type:'string',minLength:1,maxLength:100},caseHistory:{type:'string'}},required:['name'],additionalProperties:false},annotations:{readOnlyHint:false,untrustedContentHint:false},async execute(input){const name=String(input?.name||'').trim();if(!name)throw Error('name is required');const result=await sb.from('patients').insert({name,case_history:String(input?.caseHistory||'')}).select().single();if(result.error)throw Error(result.error.message);await load();navigate(`patient/${result.data.id}`);return{id:result.data.id,name:result.data.name}}},{signal:controller.signal})).catch(()=>{});
}

async function boot(){
  const sessionResult=await sb.auth.getSession();if(!sessionResult.data.session)return;
  const profileResult=await sb.rpc('get_my_profile');
  if(profileResult.error){$('#authMsg').textContent=friendlyError(profileResult.error.message);return}
  profile=Array.isArray(profileResult.data)?profileResult.data[0]:profileResult.data;
  if(profile&&!profile.active&&profile.email==='atlifelabtw@gmail.com'){
    const claim=await sb.rpc('claim_bootstrap_admin');
    if(!claim.error&&claim.data===true){const refreshed=await sb.rpc('get_my_profile');profile=Array.isArray(refreshed.data)?refreshed.data[0]:refreshed.data}
  }
  if(!profile?.active){
    $('#auth').hidden=true;$('#app').hidden=true;
    document.body.insertAdjacentHTML('beforeend','<section class="profilePending"><h2>帳號等待啟用</h2><p>這個 Email 已完成註冊。請由主管理員在「系統設定 → 帳號與權限」啟用。</p><button type="button" id="pendingLogout">返回登入</button></section>');
    $('#pendingLogout').onclick=async()=>{await sb.auth.signOut();location.reload()};return;
  }
  $('#auth').hidden=true;$('#app').hidden=false;$('#profileName').textContent=profile.display_name||profile.email;
  training=window.createAtLifeTraining({sb,esc,friendlyError,patients:()=>patients,preparePatient,editPatient:patientForm,movePatient:()=>{},deletePatient,recordForm:()=>{},deleteRecord:()=>{},recordEntryView:()=>'',openLegacyPatient:()=>{},resetSearchCache:()=>{},navigate,reload:load});
  try{await load();registerWebTools()}catch(error){alert(friendlyError(error.message))}
}

boot();
