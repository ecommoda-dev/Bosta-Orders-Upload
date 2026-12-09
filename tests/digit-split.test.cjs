// فصل الأرقام عن الحروف العربية في نص العنوان قبل المطابقة (v2.31.0 · #69913)
const fs = require('fs');
const src = fs.readFileSync(require('path').join(__dirname,'..','index.js'),'utf8').replace(/export default \{[\s\S]*$/,'');
const api = new Function(src + ` return { ensureNormalized, resolveAddress, splitDigitsFromArabic, addressFields };`)();
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log('FAIL:', m)); };
const ALX = 'Jrb6X6ucjiYgMP4T7';
const D = (id,name,nameAr,zone,zoneAr,zoneId) => ({ id, name, nameAr, zone, zoneAr, zoneId, dropOff: true });
const mk = () => { const c = { cities: [{ cityId:ALX, cityName:'Alexandria', cityAr:'الإسكندرية', districts:[
  D('sb','Sidi Beshr Qebli','سيدي بشر قبلي','ElMontazah','المنتزه','MON'),
  D('o','Other','أخرى','Z2','زون','Z2') ]}]}; api.ensureNormalized(c); return c; };
const O = a => ({ shippingAddress:{ city:'Alexandria', address1:a, province:'Alexandria', provinceCode:'ALX' } });

ok(api.splitDigitsFromArabic('4 ش 60سيدي بشر قبلي') === '4 ش 60 سيدي بشر قبلي', '① الفصل');
ok(api.splitDigitsFromArabic('سيدي بشر60') === 'سيدي بشر 60', '② حرف ثم رقم');
ok(api.splitDigitsFromArabic('B1 10th Ramadan ٣٠شارع') === 'B1 10th Ramadan ٣٠ شارع', '③ اللاتيني ما اتلمسش');
let p = api.resolveAddress(O('4 ش 60سيدي بشر قبلي'), mk());
ok(p.mode === 'district' && p.districtId === 'sb', '④ بيطابق بعد الفصل: ' + p.mode);
const raw = O('4 ش 60سيدي بشر قبلي').shippingAddress;
ok(raw.address1 === '4 ش 60سيدي بشر قبلي', '⑤ النص الأصلي ما اتغيّرش');
console.log(`digit-split: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
