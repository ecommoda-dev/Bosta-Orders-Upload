// اسم منطقة مركّب بأي ترتيب + مدن العنوان مع الاحتمالات (v2.36.0 · #71899) — node tests/compound-name.test.cjs
const fs = require('fs');
const src = fs.readFileSync(require('path').join(__dirname,'..','index.js'),'utf8').replace(/export default \{[\s\S]*$/,'');
const api = new Function(src + 'return { ensureNormalized, resolveAddress, compoundParts };')();
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log('FAIL:', m)); };
const D = (id,name,nameAr,zone,zoneAr) => ({ id, name, nameAr, zone, zoneAr, zoneId:'z-'+zone, dropOff:true });
const mk = () => { const c = { cities:[{ cityId:'Jrb6X6ucjiYgMP4T7', cityName:'Alexandria', cityAr:'الإسكندرية', districts:[
  D('1','Salah ElDin','صلاح الدين','Masr ElGedida','مصر الجديده'), D('2','ElZaher','الظاهر','Daher','الضاهر'),
  D('3','ElMokattam - ElHadaba ElWosta','المقطم - الهضبه الوسطي','ElMokattam','المقطم') ]}]}; api.ensureNormalized(c); return c; };
const run = a => api.resolveAddress({ shippingAddress:{ city:'x', address1:a, province:'Alexandria', provinceCode:'ALX' } }, mk());

// ① العنوان الحقيقي: الترتيب معكوس
let p = run('٣٨شارع الظاهر بيبرس من صلاح الدين الهضبه الوسطي المقطم');
ok(p.ambiguous && p.candidates.length === 3 && p.candidates.some(c => c.id === '3'), '① المقطم ضمن الاحتمالات');
ok(p.addressZones.some(z => z.zoneId === 'z-ElMokattam'), '① مدينة المقطم في أزرار المدينة');
// ② جزء واحد مش كفاية — لكن المدينة المكتوبة بتظهر
p = run('شارع الظاهر من صلاح الدين المقطم');
ok(!p.candidates.some(c => c.id === '3'), '② جزء واحد مابيطابقش المنطقة');
ok(p.addressZones.some(z => z.zoneId === 'z-ElMokattam'), '② المدينة بتظهر');
// ③ لوحده = مطابقة منطقة
p = run('الهضبة الوسطى - المقطم');
ok(p.mode === 'district' && p.districtId === '3', '③ مطابقة تلقائية: ' + p.mode);
// ④ شرطة من غير مسافات مابتتقسمش
ok(api.compoundParts('6-October') === null && api.compoundParts('ElMokattam- Hay Elasmarat').length === 2, '④ التقسيم');
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
