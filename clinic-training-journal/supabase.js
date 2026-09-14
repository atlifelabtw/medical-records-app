const SUPABASE_URL='https://sibxvrwjofudhvpjesxs.supabase.co';
const SUPABASE_KEY='sb_publishable_T1PYfAoo-u1iri3UiBNpuw_-tde0e-R';
const SESSION_STORE='clinic_training_session_v1';

const storedSession=()=>{try{return JSON.parse(localStorage.getItem(SESSION_STORE)||'null')}catch{return null}};
async function api(path,options={}){
  const current=storedSession();
  const response=await fetch(SUPABASE_URL+path,{...options,headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${current?.access_token||SUPABASE_KEY}`,'Content-Type':'application/json',Prefer:'return=representation',...options.headers}});
  let data=null;try{data=await response.json()}catch{}
  if(!response.ok)return{data:null,error:{message:data?.message||data?.error_description||data?.error||`連線錯誤 ${response.status}`}};
  return{data,error:null};
}
class Query{
  constructor(table){this.table=table;this.method='GET';this.params=new URLSearchParams();this.headers={};this.body=null;this.one=false}
  select(value='*'){this.params.set('select',value);return this}
  insert(value){this.method='POST';this.body=value;return this}
  update(value){this.method='PATCH';this.body=value;return this}
  delete(){this.method='DELETE';return this}
  eq(key,value){this.params.append(key,`eq.${value}`);return this}
  order(key,{ascending=true}={}){this.params.set('order',`${key}.${ascending?'asc':'desc'}`);return this}
  range(from,to){this.params.set('offset',String(from));this.params.set('limit',String(Math.max(0,to-from+1)));return this}
  limit(value){this.params.set('limit',String(value));return this}
  single(){this.one=true;this.headers.Accept='application/vnd.pgrst.object+json';return this}
  then(resolve,reject){return api(`/rest/v1/${this.table}?${this.params}`,{method:this.method,headers:this.headers,body:this.body===null?undefined:JSON.stringify(this.body)}).then(result=>{if(this.one&&Array.isArray(result.data))result.data=result.data[0]||null;return result}).then(resolve,reject)}
}
window.sb={
  from:table=>new Query(table),
  rpc:(name,args={})=>api(`/rest/v1/rpc/${name}`,{method:'POST',body:JSON.stringify(args)}),
  auth:{
    async getSession(){return{data:{session:storedSession()}}},
    async signInWithPassword(values){const result=await api('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify(values)});if(!result.error)localStorage.setItem(SESSION_STORE,JSON.stringify(result.data));return result},
    async signUp(values){const result=await api('/auth/v1/signup',{method:'POST',body:JSON.stringify(values)});if(!result.error&&result.data?.access_token)localStorage.setItem(SESSION_STORE,JSON.stringify(result.data));return result},
    async updateUser(values){return api('/auth/v1/user',{method:'PUT',body:JSON.stringify(values)})},
    async signOut(){localStorage.removeItem(SESSION_STORE);return{error:null}}
  }
};
