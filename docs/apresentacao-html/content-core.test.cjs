const test=require('node:test');
const assert=require('node:assert/strict');
const {validate,serialize,escape,safeUrl}=require('./content-core.cjs');
const deck=require('./conteudo.json');
test('presentation contains the required topics and an eleven-minute route',()=>{
 const result=validate(deck);
 assert.equal(result.slides.length,13);
 assert.equal(result.slides.reduce((n,s)=>n+s.seconds,0),660);
 for(const id of ['publico','comunidade','worker','moderacao','planos','custo-1000'])assert.ok(result.slides.some(s=>s.id===id));
});
test('cost scenario keeps the reproducible budget and capacity caveat',()=>{
 const cost=validate(deck).slides.find(s=>s.id==='custo-1000');
 assert.equal(cost.layout,'costs');
 const subtotal=7*6+(0.25*720*0.106+5*0.35)*6+(100-5)*0.15*6+200+50;
 assert.ok(Math.abs(subtotal-502.48)<0.0001);
 assert.equal(Math.ceil(subtotal*1.3/10)*10,660);
 assert.match(cost.visual.limits,/1.000 simultâneos/);
 assert.match(cost.notes,/não resultados de benchmark/);
});
test('downloaded data cannot terminate its script or create markup',()=>{
 const malicious={...deck,slides:[{...deck.slides[0],title:'</script><img src=x onerror=alert(1)>'}]};
 const safe=serialize(validate(malicious));
 assert.ok(!safe.includes('<'));
 assert.equal(JSON.parse(safe).slides[0].title,malicious.slides[0].title);
 assert.equal(escape('<img "x">&'), '&lt;img &quot;x&quot;&gt;&amp;');
});
test('import rejects duplicate IDs and excessive decks',()=>{
 assert.throws(()=>validate({...deck,slides:[deck.slides[0],deck.slides[0]]}),/identificador/);
 assert.throws(()=>validate({...deck,slides:Array(41).fill(deck.slides[0])}),/40 telas/);
 assert.throws(()=>validate({...deck,slides:[{id:'x'}]}),/título/);
});
test('import rejects executable demo links and credentials',()=>{
 for(const value of ['javascript:alert(1)','data:text/html,test','https://user:secret@example.com'])assert.equal(safeUrl(value),'');
 assert.equal(safeUrl('https://coreletter.onrender.com'),'https://coreletter.onrender.com/');
});
test('import normalizes fields without allowing HTML or prototype pollution',()=>{
 const input=JSON.parse('{"slides":[{"id":"safe","title":"Normal","layout":"script","visual":{"__proto__":{"polluted":true},"valueA":"200"}}]}');
 const result=validate(input);
 assert.equal(result.slides[0].layout,'standard');
 assert.equal(result.slides[0].visual.valueA,'200');
 assert.equal({}.polluted,undefined);
 assert.equal(Object.hasOwn(result.slides[0].visual,'__proto__'),false);
});
