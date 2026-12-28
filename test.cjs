const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync('LeoFinanceOS.html','utf8').split('<script id="core">')[1].split('</script>')[0];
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
