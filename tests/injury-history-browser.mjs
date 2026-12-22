// Isolated browser regression check. All Supabase requests use synthetic fixtures.
// PLAYWRIGHT_MODULE may point to a locally bundled Playwright installation.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fixedTime='2026-09-09T02:35:00.000Z';
const errors=[];
const server=createServer(async(req,res)=>{
  try{
    const [version,...parts]=new URL(req.url,'http://localhost').pathname.slice(1).split('/');
    const name=parts.join('/')||'index.html';
    if(!['after'].includes(version)||!/^[-\w.]+$/.test(name))throw new Error('Invalid fixture path');
    const body=await readFile(new URL(name,new URL('../',import.meta.url)));
    res.writeHead(200,{'Content-Type':name.endsWith('.css')?'text/css':name.endsWith('.js')?'text/javascript':name.endsWith('.json')?'application/json':'text/html','Cache-Control':'no-store'});res.end(body);
  }catch{res.writeHead(404);res.end('Not found')}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin=`http://127.0.0.1:${server.address().port}`;
let browser;
function fixture(role='super_admin'){
  const member={id:'member-test',display_name:'測試管理員',email:'fixture@example.invalid',role,active:true,permissions:{},member_color:'#3F6B8A'};
  return{member,categories:[{id:'pitcher',name:'投手',sort_order:0},{id:'coach',name:'教練',sort_order:1}],
    body_part_options:[{id:'ankle',name:'踝',category:'下肢',side_rule:'required',sort_order:0,is_active:true}],
    treatment_options:[{id:'bfr',name:'BFR',sort_order:0,is_active:true,usage_count:12,created_at:fixedTime}],
    patients:Array.from({length:12},(_,i)=>({id:`p${i}`,name:`虛擬個案${i}`,category_id:i<8?'pitcher':i<11?'coach':null,
      created_at:'2026-09-01T00:00:00Z',updated_at:fixedTime,created_by:member.id,updated_by:member.id,
      records:[{id:`r${i}`,patient_id:`p${i}`,visit_date:'2026-09-09',body_part:'右踝',treatment:'BFR',notes:`測試備註 ${i}`,
        created_at:fixedTime,updated_at:fixedTime,created_by:member.id,updated_by:member.id,
        record_body_parts:[{id:`b${i}`,body_part_option_id:'ankle',side:'right',display_name:'右踝',notes:'局部備註',sort_order:0,
          record_body_part_treatments:[{treatment_option_id:'bfr',display_name:'BFR',sort_order:0}]}]}]}))};
}
async function session(viewport,role='super_admin'){
  const data=fixture(role),requests=[];
  const p=data.patients[0],base=p.records[0];
  const body=(id,side,label,notes,treatment)=>({id,body_part_option_id:id,side,display_name:label,notes,record_body_part_treatments:[{treatment_option_id:treatment,display_name:treatment}]});
  const right=(note)=>body('knee','right','右膝',note,'虛構右側處理');
  const left=(note)=>body('knee','left','左膝',note,'虛構左側處理');
  p.records=[
    {...base,id:'r0',visit_date:'2026-09-09',record_body_parts:[right('右膝虛構近期 <安全>'),left('不可出現在右膝篩選')]},
    {...base,id:'r1',visit_date:'2026-07-01',record_body_parts:[right('右膝虛構較早')]},
    {...base,id:'r2',visit_date:'2026-01-01',record_body_parts:[right('右膝虛構歷史')]},
    {...base,id:'r3',visit_date:'2026-09-03',record_body_parts:[],body_part:'舊傷膝踝',treatment:'舊格式共用處理'},
    {...base,id:'r4',visit_date:'2026-09-07',record_body_parts:[left('左膝虛構近期')]},
    {...base,id:'r5',visit_date:'2026-01-07',record_body_parts:[body('elbow','right','右肘','舊右肘','其他處理')]},
    {...base,id:'r6',visit_date:'2026-09-06',record_body_parts:[body('knee','bilateral','雙側膝','共同追蹤','評估')]},
    {...base,id:'r7',visit_date:'2026-09-05',record_body_parts:[body('back','none','下背','中央追蹤','評估')]},
    {...base,id:'r8',visit_date:'2025-09-05',record_body_parts:[body('old','none','舊部位','歷史紀錄','評估')]}
  ];
  data.body_part_options.push({id:'knee',name:'膝',category:'下肢',side_rule:'required',sort_order:1,is_active:true},
    {id:'elbow',name:'肘',category:'上肢',side_rule:'required',sort_order:2,is_active:true},
    {id:'shoulder',name:'肩',category:'上肢',side_rule:'required',sort_order:3,is_active:true},
    {id:'back',name:'下背',category:'軀幹',side_rule:'none',sort_order:4,is_active:true},
    {id:'old',name:'舊部位',category:'其他',side_rule:'none',sort_order:5,is_active:false});

  const context=await browser.newContext({viewport,locale:'zh-TW',timezoneId:'Asia/Taipei',hasTouch:viewport.width<=1024});
  await context.addInitScript(()=>localStorage.setItem('medical_session',JSON.stringify({access_token:'synthetic-test-session'})));
  await context.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.origin===origin)return route.continue();
    if(url.hostname!=='ethrejmgwrizrsxqwjhz.supabase.co'){errors.push(`Blocked unexpected host: ${url.hostname}`);return route.abort()}
    requests.push({path:url.pathname,method:request.method(),body:request.postDataJSON()});
    const name=url.pathname.split('/').at(-1);
    let result=[];
    if(name==='get_my_profile')result=data.member;
    else if(name==='get_member_directory')result=[data.member];
    else if(data[name])result=data[name];
    else if(!['mark_current_login','write_audit','backup_snapshots','activity_logs'].includes(name))errors.push(`Unexpected mock API: ${name}`);
    return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(result)});
  });
  const page=await context.newPage();await page.clock.setFixedTime(new Date(fixedTime));
  page.on('pageerror',error=>errors.push(error.message));
  return{context,page,data,requests};
}
try {
 browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'},headless:true});
 for(const viewport of [{width:390,height:844},{width:768,height:1024},{width:1440,height:900}]){
  const {context,page,requests}=await session(viewport);
  await page.goto(origin+'/after/#home');await page.locator('.homeCategory').first().waitFor();
  await page.locator('[data-home-category="pitcher"]').click();
  await page.locator('[data-patient="p0"]').click();await page.locator('#historyBodyGroups').waitFor();
  const body=label=>page.locator('#historyBodyGroups').getByRole('button',{name:label,exact:true}),side=value=>page.locator('[data-history-side="'+value+'"]'),clear=()=>page.locator('#historyClear').click();
  assert.equal(await page.locator('#historyRangeSelect').isDisabled(),true);
  assert.equal(await page.locator('.recordFile').count(),9);
  assert.equal(await body('肩').count(),1);assert.equal(await body('舊部位（已停用）').count(),1);
  await side('right').click();await body('膝').click();
  assert.equal(await page.locator('[data-history-record]').count(),4);
  assert.equal(await side('right').getAttribute('aria-pressed'),'true');
  assert.ok((await page.locator('#patientHistoryResults').innerText()).includes('雙側膝'));
  assert.ok(!(await page.locator('#patientHistoryResults').innerText()).includes('不可出現在右膝篩選'));
  assert.equal(await page.locator('[data-edit]').count(),0);
  await page.locator('#historyRangeSelect').selectOption('30');assert.equal(await page.locator('[data-history-record]').count(),2);
  await page.locator('#historyRangeSelect').selectOption('90');assert.equal(await page.locator('[data-history-record]').count(),3);
  await page.locator('#historyRangeSelect').selectOption('custom');
  assert.equal(await page.locator('#historyCustomDates').isVisible(),true);assert.equal(await page.locator('[data-history-record]').count(),0);
  await page.locator('#historyStartDate').fill('2026-01-01');await page.locator('#historyEndDate').fill('2026-07-01');
  await page.locator('#historyEndDate').dispatchEvent('change');assert.equal(await page.locator('[data-history-record]').count(),2);
  await page.locator('#historyStartDate').fill('2026-07-02');await page.locator('#historyStartDate').dispatchEvent('change');
  assert.equal(await page.locator('[data-history-record]').count(),0);assert.ok((await page.locator('#patientHistoryStatus').innerText()).includes('不得晚於'));
  await page.locator('#historyRangeSelect').selectOption('0');assert.equal(await page.locator('#historyCustomDates').isVisible(),false);assert.equal(await page.locator('[data-history-record]').count(),4);
  await body('肘').click();assert.equal(await page.locator('[data-history-record]').count(),5);
  await body('肘').click();await side('left').click();assert.equal(await page.locator('[data-history-record]').count(),3);
  await side('bilateral').click();assert.equal(await page.locator('[data-history-record]').count(),1);
  await clear();await side('none').click();await body('下背').click();assert.equal(await page.locator('[data-history-record]').count(),1);
  await clear();await body('肩').click();assert.equal(await page.locator('[data-history-record]').count(),0);
  await clear();await body('舊部位（已停用）').click();assert.equal(await page.locator('[data-history-record]').count(),1);
  await clear();await body('舊格式：舊傷膝踝').click();assert.equal(await page.locator('[data-history-record]').count(),1);assert.ok((await page.locator('#patientHistoryResults').innerText()).includes('舊資料沒有獨立'));
  await clear();await side('right').click();await body('膝').click();await page.locator('[data-history-open="r0"]').click();
  assert.equal(await side('all').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#historyRangeSelect').isDisabled(),true);
  const current=page.locator('[data-record="r0"]');assert.equal(await current.isVisible(),true);assert.ok((await current.innerText()).includes('不可出現在右膝篩選'));
  await current.locator('[data-edit]').click();await page.locator('#modal[open]').waitFor();await page.locator('#cancel').click();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.ok(!requests.some(r=>/save_structured_record|delete_record|restore_case_library_backup/.test(r.path)));
  console.log('PASS '+viewport.width+'px: category buttons, multiple selection, sides, date range, inactive/legacy, full record, no writes');
  await context.close();
 }
 assert.deepEqual(errors,[]);
 console.log('All isolated browser checks passed');
} finally {if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
