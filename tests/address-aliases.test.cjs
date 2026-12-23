// ══════════════════════════════════════════════════════════════
// اختبار قاموس مرادفات العنوان (v2.28.0) — node tests/address-aliases.test.cjs
// ══════════════════════════════════════════════════════════════
const fs = require('fs');
const src = fs.readFileSync(require('path').join(__dirname,'..','index.js'),'utf8').replace(/export default \{[\s\S]*$/,'');
const api = new Function(src + `
 return { normText, ensureNormalized, matchDistrict, addressFields, resolveAddress, loadAddressAliases,
          applyAliasesToText };`)();
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log('FAIL:', m)); };

const D = (id,name,nameAr,zone='Z') => ({ id, name, nameAr, zone, zoneAr:'', dropOff:true });
const mk = () => { const c = { cities: [
  { cityId:'Jrb6X6ucjiYgMP4T7', cityName:'Alexandria', cityAr:'الإسكندرية', districts:[
      D('a1','Fleming','فليمينج'), D('a2','Sidi Gaber','سيدي جابر') ]},
]}; api.ensureNormalized(c); return c; };
const rule = (term, alias) => ({ id:1, term, alias, termN: api.normText(term), aliasN: api.normText(alias) });
const order = { shippingAddress: { city:'فليمنج', address1:'5 ش يثرب خلف ابراج نوتردام فليمنج الدور 4', province:'Alexandria', provinceCode:'ALX' } };

// ① من غير قاموس: مفيش مطابقة
let c = mk(); c.aliases = [];
let p = api.resolveAddress(order, c);
ok(p.ok && p.mode !== 'district', '① من غير قاموس لا مطابقة منطقة، الحالة: ' + p.mode);

// ② بالقاموس: مطابقة تلقائية على فليمينج
c = mk(); c.aliases = [rule('فليمنج','فليمينج')];
p = api.resolveAddress(order, c);
ok(p.mode === 'district' && p.districtId === 'a1', '② القاموس بيطابق فليمينج: ' + p.mode);

// ③ الاتجاه العكسي (القاعدة مكتوبة بالعكس)
c = mk(); c.aliases = [rule('فليمينج','فليمنج')];
p = api.resolveAddress(order, c);
ok(p.mode === 'district' && p.districtId === 'a1', '③ اتجاهين');

// ④ الكتالوج بيكتب الصيغة التانية (القاموس مش مربوط باتجاه الكتالوج)
c = mk(); c.cities[0].districts[0].nameAr = 'فليمنج'; delete c._normalized; api.ensureNormalized(c);
c.aliases = [rule('فليمنج','فليمينج')];
p = api.resolveAddress({ shippingAddress:{ city:'فليمينج', address1:'x', province:'Alexandria', provinceCode:'ALX' } }, c);
ok(p.mode === 'district' && p.districtId === 'a1', '④ الكتالوج بصيغة المرادف');

// ⑤ حدود الكلمة محفوظة: «فليمنجات» ماتطابقش
c = mk(); c.aliases = [rule('فليمنج','فليمينج')];
p = api.resolveAddress({ shippingAddress:{ city:'اسكندرية', address1:'شارع فليمنجات', province:'Alexandria', provinceCode:'ALX' } }, c);
ok(p.mode !== 'district', '⑤ حدود كلمة');

// ⑥ تطابق كامل: الخانة كلها = المرادف
const f = api.addressFields({ city:'فليمنج' }, [rule('فليمنج','فليمينج')]);
ok(f[0].exactAlt.includes(api.normText('فليمينج')) && f[0].rawN === api.normText('فليمنج'), '⑥ exactAlt');

// ⑦ بلا تسلسل: أ=ب و ب=ج ما بتدّيش أ=ج
const r = api.applyAliasesToText(api.normText('اااا'), [rule('اااا','ببببب'), rule('ببببب','جججج')]);
ok(!r.textN.includes(api.normText('جججج')), '⑦ مفيش تعدية');

// ⑧ loadAddressAliases: بلا DB = [] · وفشل D1 بيتبلّغ
(async () => {
  let l = await api.loadAddressAliases({});
  ok(l.aliases.length === 0 && !l.error, '⑧ بلا DB');
  const bad = { DB: { prepare: () => { throw new Error('d1 down'); } } };
  l = await api.loadAddressAliases(bad, { fresh: true });
  ok(l.aliases.length === 0 && /d1 down/.test(l.error), '⑧ فشل D1 بيتبلّغ');
})();

// ⑨ إنجليزي: Somoha = Smouha (عنوان #69330) — وعربي↔إنجليزي كمان
(async () => {
  await new Promise(r => setTimeout(r, 50));
  const mkA = () => { const c = { cities:[{ cityId:'Jrb6X6ucjiYgMP4T7', cityName:'Alexandria', cityAr:'الإسكندرية', districts:[
    D('s1','Smouha','سموحه'), D('s2','Sidi Gaber','سيدي جابر') ]}]}; api.ensureNormalized(c); return c; };
  const o = { shippingAddress:{ city:'Alexandria', address1:'21kamal Eldin Salah,Somoha', province:'Alexandria', provinceCode:'ALX' } };
  let c = mkA(); c.aliases = [];
  let p = api.resolveAddress(o, c);
  ok(p.mode !== 'district', '⑨ من غير قاعدة: لا مطابقة');
  c = mkA(); c.aliases = [rule('Somoha','Smouha')];
  p = api.resolveAddress(o, c);
  ok(p.mode === 'district' && p.districtId === 's1', '⑨ إنجليزي Somoha=Smouha: ' + p.mode);
  c = mkA(); c.aliases = [rule('Somoha','سموحه')];
  p = api.resolveAddress(o, c);
  ok(p.mode === 'district' && p.districtId === 's1', '⑨ إنجليزي↔عربي');
  // ⑩ #71907: المرادف جزء من اسم مركّب — «سيدي عبدالرحمن» لازم يطابق «سيدي عبد الرحمن»
  const mkM = () => { const c = { cities:[{ cityId:'Jrb6X6ucjiYgMP4T7', cityName:'Alexandria', cityAr:'الإسكندرية', districts:[
    D('m1','Sidi AbdelRahman','سيدي عبد الرحمن','ElAlamein'), D('m2','Other','حي اخر') ]}]}; api.ensureNormalized(c); return c; };
  const om = { shippingAddress:{ city:'مطروح', address1:'مطروح سيدي عبدالرحمن اول الشارع الرئيسي', province:'Alexandria', provinceCode:'ALX' } };
  c = mkM(); c.aliases = [rule('عبدالرحمن','عبد الرحمن')];
  p = api.resolveAddress(om, c);
  ok(p.mode === 'district' && p.districtId === 'm1', '⑩ مرادف جوّه اسم مركّب: ' + p.mode);
  // ⑪ مفيش اسم بيتكوّن عبر الحد بين النص الأصلي والنسخة
  const a = api.applyAliasesToText(api.normText('عبدالرحمن شارع سيدي'), [rule('عبدالرحمن','عبد الرحمن')]);
  ok(!a.textN.includes(api.normText('سيدي عبد الرحمن')), '⑪ الفاصل');
  console.log(`${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
