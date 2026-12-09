// اختبار: مطابقتين في نفس الزون ("المدينة") = رفع بالزون تلقائيًا (v2.30.0 · #69796)
const fs = require('fs');
const src = fs.readFileSync(require('path').join(__dirname,'..','index.js'),'utf8').replace(/export default \{[\s\S]*$/,'');
const api = new Function(src + ` return { ensureNormalized, resolveAddress, buildAddressObject };`)();
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log('FAIL:', m)); };
const ALX = 'Jrb6X6ucjiYgMP4T7';
const D = (id,name,nameAr,zone,zoneAr,zoneId) => ({ id, name, nameAr, zone, zoneAr, zoneId, dropOff: true });
const mk = (extra=[]) => { const c = { cities: [{ cityId:ALX, cityName:'Alexandria', cityAr:'الإسكندرية', districts:[
  D('h','ElHanouvel','الهانوفيل','ElDekhela','الدخيله','DK1'),
  D('a','ElAgamy','العجمي','ElDekhela','الدخيله','DK1'),
  ...extra ]}]}; api.ensureNormalized(c); return c; };
const O = a => ({ shippingAddress:{ city:'الاسكندريه', address1:a, province:'Alexandria', provinceCode:'ALX' } });
const ADDR = 'اسكندرية العجمي الهانوفيل ش خليل خيرالله برج لمار';

// ① الاتنين في زون واحد → zone تلقائي
let p = api.resolveAddress(O(ADDR), mk());
ok(p.ok && p.mode === 'zone' && !p.ambiguous && p.zoneId === 'DK1' && !p.cityDoubt, '① zone: ' + p.mode);
ok(JSON.stringify(api.buildAddressObject(p,'zone','x')) === JSON.stringify({ zoneId:'DK1', firstLine:'x' }), '① payload zoneId');

// ② في زونين مختلفين → يفضل غموض
p = api.resolveAddress(O(ADDR), (() => { const c = mk(); c.cities[0].districts[1].zoneId='OTHER'; c.cities[0].districts[1].zone='Other'; api.ensureNormalized(c); return c; })());
ok(p.mode === 'province' && p.ambiguous, '② زونين = ambiguous: ' + p.mode);

// ③ مرشح من غير zoneId → غموض
p = api.resolveAddress(O(ADDR), (() => { const c = mk(); c.cities[0].districts[1].zoneId=null; api.ensureNormalized(c); return c; })());
ok(p.mode === 'province' && p.ambiguous, '③ بلا zoneId = ambiguous: ' + p.mode);

console.log(`same-zone-ambiguity: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
