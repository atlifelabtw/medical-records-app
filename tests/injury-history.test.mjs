import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../v2-app.js',import.meta.url),'utf8');
const start=source.indexOf('function historyBodyKey('),end=source.indexOf('function openPatient(',start);
assert.ok(start>0&&end>start);
const grouping=source.split('\n').find(x=>x.startsWith('const recordsByVisitDate='));
const sides=source.split('\n').find(x=>x.startsWith('const sideName='));
const context=vm.createContext({esc:x=>String(x??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')});
vm.runInContext(grouping+'\n'+sides+'\n'+source.slice(start,end)+'\nthis.h={historyBodyKey,historyBodyEntries,patientHistoryOptions,historySideMatches,historyIsDate,historyCustomRange,filterPatientHistory,patientHistoryControls,patientHistoryEntryView};',context);
const h=context.h;
const plain=x=>JSON.parse(JSON.stringify(x));
const dateAgo=days=>{const d=new Date();d.setDate(d.getDate()-days);return d.toLocaleDateString('sv-SE')};
const b=(side,label,notes,id='knee')=>({body_part_option_id:id,side,display_name:label,notes,record_body_part_treatments:[{display_name:'虛構處理'}]});
const right=b('right','右膝','右側 <script>');
const left=b('left','左膝','左側備註');
const both=b('bilateral','雙側膝','共同追蹤');
const center=b('none','下背','中央備註','back');
const before=[{id:'a',visit_date:dateAgo(0),record_body_parts:[right,left]},
{id:'b',visit_date:dateAgo(29),record_body_parts:[b('right','右膝舊名','較早')]},
{id:'c',visit_date:dateAgo(30),record_body_parts:[right]},
{id:'d',visit_date:dateAgo(89),record_body_parts:[right]},
{id:'e',visit_date:dateAgo(90),record_body_parts:[right]},
{id:'legacy',visit_date:dateAgo(1),body_part:'右膝',treatment:'整筆處理'},
{id:'mixed',visit_date:dateAgo(1),record_body_parts:[left,b('right','右踝','另一處','ankle')]},
{id:'both',visit_date:dateAgo(5),record_body_parts:[both]},
{id:'center',visit_date:dateAgo(1),record_body_parts:[center]},
{id:'retired',visit_date:dateAgo(130),record_body_parts:[b('none','舊部位','歷史','old')]},
{id:'both-and-right',visit_date:dateAgo(2),record_body_parts:[both,right]}];
const catalog=[
{id:'shoulder',name:'肩',category:'上肢',side_rule:'required',is_active:true},
{id:'back',name:'下背',category:'軀幹',side_rule:'none',is_active:true},
{id:'ankle',name:'踝',category:'下肢',side_rule:'required',is_active:true},
{id:'knee',name:'膝',category:'下肢',side_rule:'required',is_active:true},
{id:'old',name:'舊部位',category:'其他',side_rule:'none',is_active:false},
{id:'unusedOld',name:'未使用停用部位',category:'其他',side_rule:'none',is_active:false}];
const original=JSON.stringify(before);
test('current catalog names and category order are used, including unused active and used inactive',()=>{
 const opts=plain(h.patientHistoryOptions(before,catalog));
 assert.deepEqual(opts.slice(0,4).map(x=>x.label),['肩','下背','踝','膝']);
 assert.deepEqual(opts.slice(0,4).map(x=>x.category),['上肢','軀幹','下肢','下肢']);
 assert.ok(opts.some(x=>x.label==='舊部位（已停用）'));
 assert.ok(!opts.some(x=>x.label.includes('未使用停用部位')));
 assert.ok(opts.some(x=>x.label==='舊格式：右膝'));
 assert.equal(h.filterPatientHistory(before,opts[0].key).length,0);
});
test('left and right include bilateral, bilateral and midline are exact; never infer legacy',()=>{
 const key=h.historyBodyKey(right);
 assert.equal(h.historyBodyKey(left),key);
 assert.deepEqual(plain(h.filterPatientHistory(before,key,0,'','','right').map(x=>x.id)),['a','b','c','d','e','both','both-and-right']);
 assert.deepEqual(plain(h.filterPatientHistory(before,key,0,'','','left').map(x=>x.id)),['a','mixed','both','both-and-right']);
 assert.deepEqual(plain(h.filterPatientHistory(before,key,0,'','','bilateral').map(x=>x.id)),['both','both-and-right']);
 assert.deepEqual(plain(h.filterPatientHistory(before,h.historyBodyKey(center),0,'','','none').map(x=>x.id)),['center']);
 assert.equal(h.filterPatientHistory(before,key,0,'','','none').length,0);
 const legacy=JSON.stringify(['legacy','右膝']);
 assert.equal(h.filterPatientHistory(before,legacy).length,1);assert.equal(h.filterPatientHistory(before,legacy,0,'','','right').length,0);
});
test('multi-select matches any selected body and counts each source record once',()=>{
 const knee=h.historyBodyKey(right),ankle=h.historyBodyKey(b('right','右踝','','ankle')),back=h.historyBodyKey(center);
 const found=plain(h.filterPatientHistory(before,[knee,ankle,back]));
 assert.equal(found.length,9);assert.equal(found.filter(x=>x.id==='mixed').length,1);
 assert.equal(found.find(x=>x.id==='mixed').historyEntries.length,2);
 assert.equal(found.filter(x=>x.id==='both-and-right').length,1);
 assert.equal(found.find(x=>x.id==='both-and-right').historyEntries.length,2);
});
test('date windows and custom ranges include endpoints, cross-year and leap day; reject invalid dates',()=>{
 const key=h.historyBodyKey(right);
 assert.deepEqual(plain(h.filterPatientHistory(before,key,30,'','','right').map(x=>x.id)),['a','b','both','both-and-right']);
 assert.deepEqual(plain(h.filterPatientHistory(before,key,90,'','','right').map(x=>x.id)),['a','b','c','d','both','both-and-right']);
 const rows=[{id:'old',visit_date:'2023-02-28',record_body_parts:[right]},{id:'leap',visit_date:'2024-02-29',record_body_parts:[both]},{id:'new',visit_date:'2025-01-01',record_body_parts:[right]}];
 assert.deepEqual(plain(h.filterPatientHistory(rows,key,'custom','2023-02-28','2024-02-29','right').map(x=>x.id)),['old','leap']);
 assert.equal(h.filterPatientHistory(rows,key,'custom','2024-02-29','2024-02-29','left').length,1);
 for(const [start,end] of [['','2024-02-29'],['2024-02-29',''],['2024-02-30','2024-03-01'],['2024-03-01','2024-02-29']]){
  assert.ok(h.historyCustomRange(start,end).error);assert.equal(h.filterPatientHistory(rows,key,'custom',start,end).length,0);
 }
 assert.equal(h.filterPatientHistory([{...before[0],visit_date:dateAgo(-1)}],key,30).length,0);
 assert.equal(h.filterPatientHistory([{...before[0],visit_date:null}],key,0).length,1);
});
test('filtered output shows original labels, escapes notes, and never mutates source',()=>{
 const result=h.filterPatientHistory(before,h.historyBodyKey(right),0,'','','right')[0];
 const markup=h.patientHistoryEntryView(result);
 assert.ok(markup.includes('右側 &lt;script&gt;'));assert.ok(!markup.includes('左側備註'));assert.ok(!markup.includes('data-edit'));assert.ok(markup.includes('data-history-open="a"'));
 const bothRecord=h.filterPatientHistory(before,h.historyBodyKey(right),0,'','','right').find(x=>x.id==='both');
 assert.ok(h.patientHistoryEntryView(bothRecord).includes('雙側膝'));
 const legacy=h.filterPatientHistory(before,JSON.stringify(['legacy','右膝']))[0];assert.ok(!h.patientHistoryEntryView(legacy).includes('整筆處理'));
 assert.equal(JSON.stringify(before),original);
});
test('picker mirrors all four side labels, current category buttons, default and custom dates',()=>{
 const markup=h.patientHistoryControls(before,catalog);
 for(const label of ['中央／不分側','左','右','雙側','全部側別','上肢','下肢','舊部位（已停用）','清除選取／完整日期檢視','自訂日期區間'])assert.ok(markup.includes(label),label);
 assert.ok(markup.includes('historyRangeSelect" disabled'));assert.ok(markup.includes('historyCustomDates" hidden'));
 assert.ok(h.patientHistoryControls([],catalog).includes('肩'));assert.ok(!h.patientHistoryControls([],catalog).includes('舊部位（已停用）'));
});
