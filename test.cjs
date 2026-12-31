const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('LeoFinanceOS.html','utf8');
// Use only the two known blocks in the checked-in app, in page order.
function appScript(marker){
 const parts=html.split(marker);
 assert.equal(parts.length,2,'Expected exactly one '+marker);
 const end=parts[1].indexOf('</script>');
 assert.ok(end>0 && !parts[1].slice(0,end).includes('<script'),'Missing script boundary');
 return parts[1].slice(0,end);
}
const code=appScript('<script id="core">'),ui=appScript('<script>');
const {analyse,parse,paise,sample,header}=vm.runInNewContext(code+'\n;({analyse,parse,paise,sample,header})');
const rows=parse(sample),r=analyse(rows),data=n=>r[n][4];
test('LedgerLens identifies a weekend',()=>assert.ok(data(0).some(x=>x.at(-1).includes('Weekend'))));
test('GSTBridge shows positive and negative discrepancies',()=>{
 assert.equal(data(1).length,2);assert.equal(data(1)[1].at(-1),'₹90.00');
 assert.equal(analyse(parse(header+'\n2026-02-01,A,B,C,-1,0,1'))[1][4][0].at(-1),'₹-1.00')
});
test('AuditIQ ranks flagged duplicates first',()=>{assert.equal(data(2).length,5);assert.equal(data(2)[0][5],7)});
test('InvoiceGuard normalizes names',()=>assert.equal(analyse(parse(sample.replace('Blue Ink','BLUE  INK')))[3][4].length,2));
test('ClosePilot reconciles signed amounts',()=>assert.equal(data(4)[3][1],'₹85,600.00'));
test('SpendScope ignores inflows',()=>assert.equal(data(5)[0][1],'₹35,400.00'));
test('CashPilot includes calendar gaps and opening only once',()=>{
 const t=analyse(parse(header+'\n2026-02-01,A,B,C,-1,0,0\n2026-02-04,A,D,C,5,0,0'),100);
 assert.equal(t[6][4][3][2],'₹35.00');
});
test('Money is exact and bounded',()=>{assert.equal(paise('-0.09'),-9);for(const x of ['1.001','1e2','','100000000'])assert.throws(()=>paise(x))});
test('Bad dates, malformed rows and invalid GST fail',()=>{for(const x of [header,sample.replace('09-01','02-30'),sample+',extra',sample.replace('3600','-1')])assert.throws(()=>parse(x))});

test('download and Pages entry point stay identical',()=>{
 assert.equal(fs.readFileSync('index.html','utf8'),html);
});

function page(){
 const downloads=[];
 function element(){
  return {children:[],files:[],value:'',textContent:'',
   append(...items){this.children.push(...items)},
   replaceChildren(...items){this.children=items},
   setAttribute(k,v){this[k]=v},
   click(){if(!this.disabled)this.onclick?.()},focus(){}};
 }
 const ids=Object.fromEntries([...html.matchAll(/ id="(\w+)"/g)].map(m=>[m[1],element()]));
 const nodes={nav:element(),thead:element(),tbody:element()};
 const document={getElementById:id=>ids[id],querySelector:q=>nodes[q],querySelectorAll:()=>nodes.nav.children,
  createElement:tag=>tag==='a'?{click(){downloads.push(this.href)}}:element()};
 const ctx=vm.createContext({document,TextDecoder,Blob,URL:{createObjectURL:x=>x,revokeObjectURL(){}},setTimeout:f=>f()});
 vm.runInContext(code,ctx);
 vm.runInContext(ui,ctx);
 function select(name){nodes.nav.children.find(b=>b.textContent===name).click()}
 return {ids,select,downloads};
}
const fixture=header+'\n2026-09-01,River,T-1,Fees,-20.25,0,0';

test('a second file needs its own opening balance and cannot export the old close',async()=>{
 const {ids,select,downloads}=page();
 ids.balance.value='5000';ids.apply.click();
 select('ClosePilot');
 ids.file.files=[new Blob([fixture])];await ids.file.onchange();
 assert.equal(ids.balance.value,'');
 assert.equal(ids.export.disabled,true);
 ids.apply.click();
 assert.match(ids.error.textContent,/opening/i);
 select('CashPilot');ids.export.click();
 assert.equal(downloads.length,0);
 ids.balance.value='0';ids.apply.click();
 select('ClosePilot');ids.export.click();
 const csv=await downloads[0].text();
 assert.match(csv,/₹-20\.25/);
 assert.doesNotMatch(csv,/₹4,979\.75/);
});

test('changes and failed validation block stale exports until successful checks',async()=>{
 const {ids,select,downloads}=page();
 select('ClosePilot');
 ids.balance.value='50';ids.balance.oninput();
 assert.equal(ids.export.disabled,true);
 ids.input.value='broken';ids.input.oninput();ids.apply.click();
 assert.match(ids.error.textContent,/Previous results/);
 select('InvoiceGuard');ids.export.click();
 assert.equal(downloads.length,0);
 ids.input.value=fixture;ids.input.oninput();ids.apply.click();
 select('ClosePilot');ids.export.click();
 assert.match(await downloads[0].text(),/₹29\.75/);
});

test('a slow file read cannot replace a restored sample',async()=>{
 const {ids,select,downloads}=page();
 let finish;
 ids.file.files=[{size:24,arrayBuffer:()=>new Promise(resolve=>{finish=resolve})}];
 const pending=ids.file.onchange();
 assert.equal(ids.apply.disabled,true);
 ids.reset.click();
 finish(await new Blob([fixture]).arrayBuffer());await pending;
 assert.equal(ids.apply.disabled,false);
 assert.equal(ids.input.value,sample);
 select('ClosePilot');ids.export.click();
 assert.match(await downloads[0].text(),/₹85,600\.00/);
});

test('invalid UTF-8 or oversized files leave the previous input available for review',async()=>{
 const {ids,select,downloads}=page();
 for(const file of [new Blob([new Uint8Array([255,254])]),{size:3000001}]){
  ids.file.files=[file];await ids.file.onchange();
  assert.match(ids.error.textContent,/File not loaded/);
  assert.equal(ids.input.value,sample);
  assert.equal(ids.apply.disabled,false);
  assert.equal(ids.export.disabled,true);
 }
 ids.apply.click();select('ClosePilot');ids.export.click();
 assert.match(await downloads[0].text(),/₹85,600\.00/);
});

test('the last selected file wins, including when a prior read fails later',async()=>{
 const {ids,select,downloads}=page();
 let fail;
 ids.file.files=[{size:50,arrayBuffer:()=>new Promise((_,reject)=>{fail=reject})}];
 const first=ids.file.onchange();
 ids.file.files=[new Blob([fixture])];await ids.file.onchange();
 fail(Error('old read'));await first;
 assert.equal(ids.input.value,fixture);
 assert.match(ids.error.textContent,/Preview loaded/);
 ids.balance.value='100';ids.apply.click();
 select('CashPilot');ids.export.click();
 assert.match(await downloads[0].text(),/₹79\.75/);
});

test('sample file can be reselected with a different opening balance',async()=>{
 const {ids,select,downloads}=page();
 const ledger=fs.readFileSync('sample.csv','utf8');
 assert.equal(ledger.trim(),sample);
 for(const opening of ['1000','0']){
  ids.file.value='sample.csv';
  ids.file.files=[new Blob([ledger])];await ids.file.onchange();
  assert.equal(ids.file.value,'');
  assert.equal(ids.balance.value,'');
  ids.balance.value=opening;ids.apply.click();select('ClosePilot');ids.export.click();
 }
 assert.match(await downloads[0].text(),/₹86,600\.00/);
 assert.match(await downloads[1].text(),/₹85,600\.00/);
});

test('CloseLab isolates repeated lines without combining exclusions',()=>{
 const r=analyse(parse(sample)), cases=r[7][4];
 assert.equal(cases.length,2);
 assert.equal(cases[0][4],'₹97,400.00');
 assert.equal(cases[1][4],cases[0][4]);
 assert.deepEqual(Array.from(cases,x=>x[5]),['₹90.00','₹1,890.00']);
 assert.equal(r[4][4].at(-1)[1],'₹85,600.00');
});
