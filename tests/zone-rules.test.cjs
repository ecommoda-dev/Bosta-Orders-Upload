// ══════════════════════════════════════════════════════════════
// اختبار قواعد «كلمة ← مدينة بوسطة (زون)» (v2.29.0) — node tests/zone-rules.test.cjs
// ══════════════════════════════════════════════════════════════
const fs = require('fs');
const src = fs.readFileSync(require('path').join(__dirname,'..','index.js'),'utf8').replace(/export default \{[\s\S]*$/,'');
const api = new Function(src + `
 return { normText, ensureNormalized, resolveAddress, loadZoneRules, applyZoneRules, buildRow, buildAddressObject };`)();
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log('FAIL:', m)); };

const ALX = 'Jrb6X6ucjiYgMP4T7', BEH = 'BEHIRA1', MONT = 'Dcz5iviLLiJ', BASAL = 'tUD8uZW2NIm';
const D = (id,name,nameAr,zone,zoneAr,zoneId,dropOff=true) => ({ id, name, nameAr, zone, zoneAr, zoneId, dropOff });
const mk = () => { const c = { cities: [
  { cityId:ALX, cityName:'Alexandria', cityAr:'الإسكندرية', districts:[
    D('s1','As Soyouf Bahri','السيوف بحري','ElMontazah','المنتزه',MONT),
    D('s2','As Soyouf Kebli','السيوف قبلي','ElMontazah','المنتزه',MONT),
    D('m1','Montazah 1','المنتزه أول','ElMontazah','المنتزه',MONT),
    D('w1','ElWardiyan Qebli','الورديان قبلي','Mina ElBasal','مينا البصل',BASAL),
    D('w2','ElWardiyan Sharq','الورديان شرق','Mina ElBasal','مينا البصل',BASAL),
    D('g1','Sidi Gaber','سيدي جابر','Sidi Gaber','سيدي جابر','SG1'),
    D('c1','Closed One','مقفولة','ClosedZ','المغلقة','CZ1', false),
  ]},
  { cityId:BEH, cityName:'Behira', cityAr:'البحيرة', districts:[
    D('b1','Othman Ibn Affan','عثمان بن عفان','Damanhour','دمنهور','DM1'),
    D('b2','Mina ElBasal Behira','مينا','Damanhour','دمنهور','DM1'),
  ]},
]}; api.ensureNormalized(c); return c; };
const R = (id, term, cityId, zoneId) => ({ id, term, termN: api.normText(term), cityId, zoneId, zoneName:'' });
const O = (city, address1, code='ALX', prov='Alexandria') => ({ shippingAddress:{ city, address1, province:prov, provinceCode:code } });

// ① بلا قواعد: السلوك زي ما كان (province)
let c = mk(); c.zoneRules = [];
let p = api.resolveAddress(O('الاسكندريه','76 شارع بن عدي الورديان'), c);
ok(p.ok && p.mode === 'province', '① بلا قواعد province، الحالة: ' + p.mode);
c = mk(); delete c.zoneRules;
p = api.resolveAddress(O('الاسكندريه','76 شارع بن عدي الورديان'), c);
ok(p.mode === 'province', '① بلا الحقل أصلًا');

// ② #69010: الورديان ← مينا البصل
c = mk(); c.zoneRules = [R(1,'الورديان',ALX,BASAL)];
p = api.resolveAddress(O('الاسكندريه','76 شارع بن عدي الورديان'), c);
ok(p.mode === 'zone' && p.zoneId === BASAL && p.zoneRule && p.zoneRule.term === 'الورديان', '② الورديان بالزون: ' + p.mode);
ok(!p.cityDoubt && p.crossCity.length === 0, '② مفيش شك مدينة');
ok(JSON.stringify(api.buildAddressObject(p,'zone','x')) === JSON.stringify({ zoneId: BASAL, firstLine: 'x' }), '② الـ payload zoneId لوحده');

// ③ السيوف + عنوان فيه «عثمان بن عفان» — الكاشف مابيقترحش البحيرة
c = mk(); c.zoneRules = [R(1,'السيوف',ALX,MONT)];
p = api.resolveAddress(O('السيوف','جميلة بوحريد السيوف تقاطع عثمان بن عفان مع القدس'), c);
ok(p.mode === 'zone' && p.zoneId === MONT && !p.cityDoubt && p.crossCity.length === 0, '③ السيوف · بلا اقتراح البحيرة');
c.zoneRules = [];
p = api.resolveAddress(O('السيوف','جميلة بوحريد السيوف تقاطع عثمان بن عفان مع القدس'), c);
ok(p.mode !== 'zone', '③ بدون القاعدة مفيش زون (ضابط)');

// ④ مطابقة منطقة حقيقية → القاعدة تتجاهل نفسها
c = mk(); c.zoneRules = [R(1,'الورديان',ALX,BASAL)];
p = api.resolveAddress(O('الاسكندريه','سيدي جابر بجوار الورديان'), c);
ok(p.mode === 'district' && p.districtId === 'g1' && !p.zoneRule, '④ المنطقة أسبق: ' + p.mode);

// ⑤ تعارض: كلمتين لزونين مختلفين
c = mk(); c.zoneRules = [R(1,'الورديان',ALX,BASAL), R(2,'السيوف',ALX,MONT)];
p = api.resolveAddress(O('الاسكندريه','شارع السيوف قرب الورديان'), c);
ok(p.mode === 'province' && !p.zoneRule && p.zoneRuleConflict && p.zoneRuleConflict.length === 2, '⑤ تعارض: ' + p.mode);

// ⑥ كلمتين لنفس الزون
c = mk(); c.zoneRules = [R(1,'السيوف',ALX,MONT), R(2,'سموحه',ALX,MONT)];
p = api.resolveAddress(O('الاسكندريه','شارع السيوف سموحه'), c);
ok(p.mode === 'zone' && p.zoneId === MONT, '⑥ نفس الزون');

// ⑦ مربوطة بالمحافظة: قاعدة الإسكندرية ما بتشتغلش على البحيرة
c = mk(); c.zoneRules = [R(1,'الورديان',ALX,BASAL)];
p = api.resolveAddress(O('دمنهور','شارع الورديان','BEH','Beheira'), c);
ok(p.mode !== 'zone' || p.zoneId !== BASAL, '⑦ محافظة تانية: ' + p.mode);

// ⑧ حدود الكلمة + ال/بدون ال
c = mk(); c.zoneRules = [R(1,'الورديان',ALX,BASAL)];
ok(api.resolveAddress(O('x','عمارة ورديان 5'), c).mode === 'zone', '⑧ بدون ال');
ok(api.resolveAddress(O('x','عمارة وردياني 5'), c).mode !== 'zone', '⑧ كلمة أطول ما تطابقش');
ok(api.resolveAddress(O('x','عمارة الورديانات'), c).mode !== 'zone', '⑧ جمع ما يطابقش');

// ⑨ قاعدة قديمة (زون مش في الكتالوج) أو مقفول → ما تشتغلش
c = mk(); c.zoneRules = [R(1,'الورديان',ALX,'GONE')];
ok(api.resolveAddress(O('x','الورديان'), c).mode !== 'zone', '⑨ زون اتشال');
c = mk(); c.zoneRules = [R(1,'مقفولة',ALX,'CZ1')];
ok(api.resolveAddress(O('x','حي مقفولة'), c).mode !== 'zone', '⑨ زون مقفول');

// ⑩ غموض كل مرشحينه في نفس زون القاعدة → الزون
c = mk(); c.zoneRules = [R(1,'الورديان',ALX,BASAL)];
p = api.resolveAddress(O('x','الورديان قبلي والورديان شرق'), c);
ok(p.ambiguous !== true && p.mode === 'zone' && p.zoneId === BASAL, '⑩ غموض داخل الزون: ' + p.mode + ' amb=' + p.ambiguous);
// غموض بين زونين → يفضل غامض
c = mk(); c.zoneRules = [R(1,'الورديان',ALX,BASAL)];
p = api.resolveAddress(O('x','الورديان قبلي والسيوف بحري'), c);
ok(p.ambiguous === true && p.mode === 'province', '⑩ غموض بين زونين يفضل غامض: ' + p.mode);

// ⑪ مرادفات + قاعدة: المرادف يوصّل الكلمة للقاعدة
c = mk(); c.aliases = [{ termN: api.normText('وردیان القديم'), aliasN: api.normText('الورديان') }];
c.aliases = [{ id:1, term:'ورديانه', alias:'الورديان', termN: api.normText('ورديانه'), aliasN: api.normText('الورديان') }];
c.zoneRules = [R(1,'الورديان',ALX,BASAL)];
ok(api.resolveAddress(O('x','عمارة 3 ورديانه'), c).mode === 'zone', '⑪ مرادف ثم قاعدة');

// ⑫ buildRow بيعرض zoneRule
c = mk(); c.zoneRules = [R(1,'الورديان',ALX,BASAL)];
const ord = { id:'gid://shopify/Order/1', name:'#1', legacyResourceId:'1', shippingAddress: O('x','عمارة الورديان').shippingAddress, lineItems:{nodes:[]}, tags:[] };
const row = api.buildRow(ord, c);
ok(row.mode === 'zone' && row.zoneRule && row.zoneRule.term === 'الورديان', '⑫ buildRow zoneRule');

(async () => {
  // ⑬ loadZoneRules: بلا DB = [] · فشل D1 بيتبلّغ
  let l = await api.loadZoneRules({});
  ok(l.rules.length === 0 && !l.error, '⑬ بلا DB');
  l = await api.loadZoneRules({ DB: { prepare: () => { throw new Error('d1 down'); } } }, { fresh: true });
  ok(l.rules.length === 0 && /d1 down/.test(l.error), '⑬ فشل D1 بيتبلّغ');
  // ⑭ v2.29.1: الاسم العربي بيتقرا من D1، وALTER «duplicate column» متجاهَل (الجدول متعمل قبل كده)
  const sqls = [];
  const dbA = { prepare: (q) => ({ run: async () => { sqls.push(q); if (/ALTER/.test(q)) throw new Error('duplicate column name: city_name_ar'); },
    all: async () => ({ results: [{ id:1, term:'السيوف', term_n:'السيوف', city_id:ALX, city_name:'Alexandria', city_name_ar:'الإسكندرية',
      zone_id:MONT, zone_name:'ElMontazah', zone_name_ar:'المنتزه', created_by:'a', created_at:'2026-12-07' }] }) }) };
  l = await api.loadZoneRules({ DB: dbA }, { fresh: true });
  ok(!l.error && l.rules[0].cityNameAr === 'الإسكندرية' && l.rules[0].zoneNameAr === 'المنتزه', '⑭ الاسم العربي بيتقرا: ' + JSON.stringify(l));
  ok(sqls.filter(q => /ALTER/.test(q)).length === 2, '⑭ ALTER للعمودين');
  console.log(`zone-rules: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
