// ══════════════════════════════════════════════════════════════
// مسار 2150 — node tests/open-package-images.test.cjs
// بوسطة رجّعت 400 · 2150 «Product images are required when allowToOpenPackage
// is enabled» → رفع صورة المنتج وإعادة الإرسال مرة واحدة (`bosta-api-helper` 8.13).
// ⛔ ومفيش تحويل صامت لـ allowToOpenPackage:false على الشحن العادي والاستبدال.
// 🔴 CRP (25) مسار تاني (v2.25.0): من غير allowToOpenPackage + رفع صورة الراجع **قبل**
//    الإنشاء في extraData.businessProofOfReturnedPackages (مقيس 24-10-2026) — الصورة
//    تظهر تحت «Returned shipment details» بس. 2150 بقى احتياطي نادر.
// ══════════════════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.js'), 'utf8').replace(/export default \{[\s\S]*$/, '');
let pass = 0, fail = 0;
const ok = (l, c, x) => { if (c) { pass++; console.log(`  ✅ ${l}`); } else { fail++; console.log(`  ❌ ${l}  →  ${JSON.stringify(x)}`); } };
const reply = (status, body) => ({ ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body), json: async () => body,
  headers: { get: () => 'image/png' }, arrayBuffer: async () => new ArrayBuffer(8) });
const load = (f) => new Function('fetch', 'caches', src + '\nreturn { itemSize, resolveReturnItems, uploadOneRE, ensureNormalized, getJob, createDeliveryWithImages, cycleImageUrls, buildPayloadParts, fetchProductImageUrls, planProofSources, proofTileCells, humanizeBostaError };')(f, { default: { match: async () => null, put: async () => {} } });

const D = (id, name, nameAr) => ({ id, name, nameAr, zone: 'Z', zoneAr: '', dropOff: true });
const catalog = { cities: [{ cityId: 'FceDyHXwpSYYF9zGW', cityName: 'Cairo', cityAr: 'القاهرة', districts: [D('c1', 'Nasr City', 'مدينة نصر')] }] };
const li = (sku, img, variantTitle) => ({ node: { quantity: 1, fulfillmentLineItem: { lineItem: { sku, name: sku, variantTitle, originalUnitPriceSet: { shopMoney: { amount: '1650' } }, image: img ? { url: img } : null } } } });
// 🔴 صور الدورة بتيجي من returnLineItems نفسها — مش من قطع الأوردر (#57833)
const order = (imgs = ['https://cdn.shopify.com/p.png', 'https://cdn.shopify.com/p2.png'], sizes = []) => ({ id: 'gid://shopify/Order/1', name: '#53517', note: null,
  shippingAddress: { name: 'Ahmed Ali', firstName: 'Ahmed', lastName: 'Ali', phone: '01019191915', address1: 'مدينة نصر شارع النحاس', city: 'مدينة نصر', province: 'Cairo', provinceCode: 'C' },
  customer: { phone: '01019191915' }, totalOutstandingSet: { shopMoney: { amount: '-1650' } }, outgoingItems: [],
  currentCycle: { name: '#53517-R1', returnLineItems: { edges: imgs.map((u, i) => li('A' + i, u, sizes[i])) } } });
const env = { BOSTA_API_KEY: 'k', SHOP_DOMAIN: 's.myshopify.com' };
const JOB = load(async () => reply(200, {})).getJob('return');

let seq = 0;
function mk({ withImage = true, putStatus = 200, retryFails = false, proofNotEnough = false } = {}) {
  const log = [];
  const f = async (url, opts = {}) => {
    const u = String(url); log.push({ u, method: opts.method, body: opts.body });
    if (u.includes('/admin/api/')) {
      const q = JSON.parse(opts.body).query;
      if (/OrderImages/.test(q)) return reply(200, { data: { node: { lineItems: { nodes: [{ currentQuantity: 1, image: withImage ? { url: 'https://cdn.shopify.com/p.png' } : null }, { currentQuantity: 1, image: withImage ? { url: 'https://cdn.shopify.com/p2.png' } : null }] } } } });
      const v = JSON.parse(opts.body).variables;
      if (/metafieldsSet/.test(q)) return reply(200, { data: { metafieldsSet: { metafields: (v.metafields || []).map(m => ({ key: m.key, value: m.value, namespace: m.namespace, owner: { id: m.ownerId } })), userErrors: [] } } });
      if (/tagsAdd/.test(q)) return reply(200, { data: { tagsAdd: { node: { id: v.id }, userErrors: [] } } });
      return reply(200, { data: {} });
    }
    if (u.startsWith('https://cdn.shopify.com/p')) return reply(200, {});
    if (u.endsWith('/delivery-images/signed-url')) return reply(200, { data: { signedUrl: 'https://storage.googleapis.com/x?sig=1', path: 'imgs/' + (++seq) } });
    // 🔴 مسار صورة الـ Return الحقيقي (مقيس من الداشبورد 22-10-2026)
    // 🔴 بوسطة بترفض الطلب من غير type (400 · 777 · type is required) — مقيس 22-10-2026
    if (u.split('?')[0].endsWith('/deliveries/signedUrl') && !/[?&]type=businessProofOfReturnedPackages(&|$)/.test(u)) return reply(400, { success: false, errorCode: 777, message: 'type is required' });
    if (u.split('?')[0].endsWith('/deliveries/signedUrl')) return reply(200, { data: { signedUrl: `https://storage.googleapis.com/bosta-files/default/BIZ/${++seq}.png?X-Goog-Signature=abc` } });
    if (u.startsWith('https://storage.googleapis.com/')) return reply(putStatus, {});
    if (u.includes('/deliveries')) {
      const b = JSON.parse(opts.body);
      // 🔴 سلوك بوسطة المقيس 24-10-2026: CRP + allowToOpenPackage:true من غير deliveryImages = 2150،
      //    والفلاج false/غايب = 201 (الصورة في extraData.businessProofOfReturnedPackages بتتقبل).
      //    `proofNotEnough` = بوسطة غيّرت السلوك وبقت تطلب deliveryImages على CRP كمان.
      const needsDI = b.type === 25 ? (b.allowToOpenPackage === true || proofNotEnough) : true;
      if ((needsDI && !b.deliveryImages) || retryFails) return reply(400, { success: false, errorCode: 2150, message: 'Product images are required when allowToOpenPackage is enabled.' });
      return reply(201, { success: true, data: { trackingNumber: '777', _id: 'b1' } });
    }
    return reply(200, {});
  };
  return { f, log };
}
const posts = (log) => log.filter(c => c.u.includes('/deliveries') && !c.u.includes('delivery-images') && c.method === 'POST');

(async () => {
  console.log('\n① CRP: الصورة بتترفع قبل الإنشاء، من غير allowToOpenPackage، ونداء إنشاء واحد');
  { const { f, log } = mk(); const api = load(f); api.ensureNormalized(catalog);
    const row = await api.uploadOneRE(env, 'tok', order(), catalog, JOB, null);
    const p = posts(log);
    ok('الرفع نجح وفيه رقم تتبع', row.status === 'success' && row.trackingNumber === '777', row);
    ok('نداء إنشاء واحد بس (مفيش 2150 ولا إعادة)', p.length === 1, p.length);
    const b1 = JSON.parse(p[0].body);
    ok('أوردر بمنتجين → صورتين في extraData.businessProofOfReturnedPackages', b1.extraData?.businessProofOfReturnedPackages?.length === 2, b1.extraData);
    ok('imageUrl = المسار بعد bosta-files/default/ (من غير الرابط ولا التوقيع)', /^BIZ\/\d+\.png$/.test(b1.extraData.businessProofOfReturnedPackages[0].imageUrl), b1.extraData);
    ok('⛔ مفيش deliveryImages على CRP (دي بتظهر في New shipment details)', b1.deliveryImages === undefined, b1.deliveryImages);
    ok('🔴 مفيش allowToOpenPackage في جسم CRP خالص (زي الداشبورد)', !('allowToOpenPackage' in b1), Object.keys(b1));
    ok('الرفع بـ GET /deliveries/signedUrl مش POST delivery-images/signed-url', log.some(c => c.u.split('?')[0].endsWith('/deliveries/signedUrl') && c.method === 'GET') && !log.some(c => c.u.includes('delivery-images')));
    const put = log.find(c => c.u.startsWith('https://storage.googleapis.com/'));
    ok('PUT على الرابط الموقّع', put && put.method === 'PUT');
    ok('الرفع الاستباقي قبل الإنشاء', log.findIndex(c => c.u.startsWith('https://storage.googleapis.com/')) < log.findIndex(c => c.u.includes('/deliveries') && c.method === 'POST' && !c.u.includes('signed')));
    ok('proofImage = proof (بيتسجّل في D1)', row.proofImage === 'proof', row.proofImage);
    ok('مفيش ملحوظة صورة', !(row.advisories || []).some(a => /صورة/.test(a)), row.advisories); }

  console.log('\n② CRP: مفيش صورة على شوبيفاي → الشحنة بتتعمل من غير صورة + ملحوظة (قرار أحمد 24-10-2026)');
  { const { f, log } = mk({ withImage: false }); const api = load(f); api.ensureNormalized(catalog);
    const row = await api.uploadOneRE(env, 'tok', order([null]), catalog, JOB, null);
    ok('success وفيه رقم تتبع', row.status === 'success' && row.trackingNumber === '777', row);
    ok('نداء إنشاء واحد بس', posts(log).length === 1);
    ok('من غير extraData', JSON.parse(posts(log)[0].body).extraData === undefined);
    ok('ملحوظة (advisory) مش تحذير', (row.advisories || []).some(a => /من غير صورة الراجع/.test(a) && /مفيش صورة/.test(a)) && !(row.warnings || []).length, { adv: row.advisories, warn: row.warnings });
    ok('proofImage = none', row.proofImage === 'none', row.proofImage); }

  console.log('\n③ CRP: PUT الصورة فشل → ما يتبعتش path وهمي، والشحنة تتعمل بملحوظة');
  { const { f, log } = mk({ putStatus: 403 }); const api = load(f); api.ensureNormalized(catalog);
    const row = await api.uploadOneRE(env, 'tok', order(), catalog, JOB, null);
    ok('success', row.status === 'success', row);
    ok('نداء إنشاء واحد بس', posts(log).length === 1, posts(log).length);
    ok('⛔ ما اتبعتش path وهمي (من غير extraData)', JSON.parse(posts(log)[0].body).extraData === undefined);
    ok('الملحوظة بتقول رفع الصورة فشل (HTTP 403)', (row.advisories || []).some(a => /رفع الصورة لبوسطة فشل/.test(a) && /403/.test(a)), row.advisories);
    ok('proofImage = none', row.proofImage === 'none'); }

  console.log('\n④ CRP: بوسطة لسه 2150 دايمًا → إعادة واحدة بالاتنين وبس، مفيش حلقة');
  { const { f, log } = mk({ retryFails: true }); const api = load(f); api.ensureNormalized(catalog);
    const row = await api.uploadOneRE(env, 'tok', order(), catalog, JOB, null);
    ok('error', row.status === 'error', row);
    ok('نداءين بالظبط (بالإثبات ← بالاتنين)، مفيش حلقة', posts(log).length === 2, posts(log).length); }

  console.log('\n⑤ #57833 — الصورة صورة المرتجع (Salomon) مش القطعة المحتفظ بيها (Columbia)');
  { const { f, log } = mk(); const api = load(f); api.ensureNormalized(catalog);
    const o = order(['https://cdn.shopify.com/p-salomon.png']);
    // قطعة العميل محتفظ بيها على الأوردر (currentQuantity 1) — كانت هي اللي بتتبعت
    o.lineItems = { edges: [{ node: { sku: 'GT1', name: 'Columbia', currentQuantity: 1, unfulfilledQuantity: 0, image: { url: 'https://cdn.shopify.com/p-columbia.png' } } }] };
    const row = await api.uploadOneRE(env, 'tok', o, catalog, JOB, null);
    const dl = log.filter(c => c.u.startsWith('https://cdn.shopify.com/')).map(c => c.u);
    ok('الرفع نجح', row.status === 'success', row.error);
    ok('اتنزّلت صورة Salomon بس', dl.length === 1 && dl[0].includes('p-salomon'), dl);
    ok('⛔ صورة Columbia ما اتنزّلتش', !dl.some(u => u.includes('columbia')), dl);
    ok('ومفيش استعلام صور الأوردر العامة', !log.some(c => c.u.includes('/admin/api/') && /OrderImages/.test(c.body || '')));
    ok('صورة واحدة في businessProofOfReturnedPackages', JSON.parse(posts(log)[0].body).extraData.businessProofOfReturnedPackages.length === 1); }

  console.log('\n⑥ type 30/10 لسه على deliveryImages والفلاج true (مفيش تغيير)');
  for (const t of [10, 30]) {
    const { f, log } = mk(); const api = load(f);
    const r = await api.createDeliveryWithImages(env, 'tok', { id: 'gid://shopify/Order/1' }, { type: t, allowToOpenPackage: true }, true, ['https://cdn.shopify.com/p.png']);
    const p = posts(log);
    ok(`type ${t}: نجح بعد نداءين`, r.ok && p.length === 2, { ok: r.ok, n: p.length });
    ok(`type ${t}: deliveryImages من غير extraData`, JSON.parse(p[1].body).deliveryImages?.[0]?.images?.length === 1 && !JSON.parse(p[1].body).extraData);
    ok(`type ${t}: allowToOpenPackage فضلت true`, JSON.parse(p[1].body).allowToOpenPackage === true);
    ok(`type ${t}: استخدم delivery-images/signed-url`, log.some(c => c.u.endsWith('/delivery-images/signed-url'))); }

  console.log('\n⑦ CRP: بوسطة بقت تطلب deliveryImages حتى من غير الفلاج → مرة أخيرة بالاتنين + imageFallback');
  { const { f, log } = mk({ proofNotEnough: true }); const api = load(f);
    const r = await api.createDeliveryWithImages(env, 'tok', { id: 'gid://shopify/Order/1' }, { type: 25 }, true, ['https://cdn.shopify.com/p.png']);
    const p = posts(log);
    ok('نجح', r.ok, r);
    ok('نداءين (بالإثبات ← بالاتنين)', p.length === 2, p.length);
    const b2 = JSON.parse(p[1].body);
    ok('الأخير فيه الاتنين', !!b2.deliveryImages && b2.extraData.businessProofOfReturnedPackages.length === 1);
    ok('imageFallback ظاهر', r.imageFallback === 'deliveryImages', r.imageFallback);
    ok('⛔ ومفيش allowToOpenPackage اتضاف', !('allowToOpenPackage' in b2)); }

  console.log('\n⑦ب CRP بفلاج true (شحنة A في تجربة 24-10) → 2150 ثم الاحتياطي، ملحوظة بتبان في الصف');
  { const { f, log } = mk({ proofNotEnough: true }); const api = load(f); api.ensureNormalized(catalog);
    const o = order();
    // بنحاكي بوسطة اللي بقت تطلب deliveryImages: الصف لازم يطلع ملحوظة imageFallback
    const row = await api.uploadOneRE(env, 'tok', o, catalog, JOB, null);
    ok('success', row.status === 'success', row);
    ok('proofImage = both', row.proofImage === 'both', row.proofImage);
    ok('ملحوظة إن الصورة في المكانين', (row.advisories || []).some(a => /New shipment details/.test(a) && /Returned shipment details/.test(a)), row.advisories);
    ok('والصف لسه أخضر (مفيش warnings)', !(row.warnings || []).length, row.warnings); }

  console.log('\n⑧ CRP: رابط signedUrl بشكل مختلف → ما يتبعتش path وهمي، والشحنة تتعمل بملحوظة واضحة');
  { const f0 = mk().f; const f = async (url, o = {}) => String(url).split('?')[0].endsWith('/deliveries/signedUrl') ? reply(200, { data: { signedUrl: 'https://storage.googleapis.com/other-bucket/x.png?s=1' } }) : f0(url, o);
    const api = load(f);
    const r = await api.createDeliveryWithImages(env, 'tok', { id: 'gid://shopify/Order/1' }, { type: 25 }, true, ['https://cdn.shopify.com/p.png']);
    ok('الشحنة اتعملت من غير صورة', r.ok && /مسار الملف/.test(r.imageNote || ''), r); }

  console.log('\n⑨ CRP: signedUrl رجّع 400 → ملحوظة فيها errorCode وسبب بوسطة (v2.24.1)');
  { const f0 = mk().f; const f = async (url, o = {}) => String(url).split('?')[0].endsWith('/deliveries/signedUrl') ? reply(400, { success: false, errorCode: 1234, message: 'fileType is required' }) : f0(url, o);
    const api = load(f);
    const r = await api.createDeliveryWithImages(env, 'tok', { id: 'gid://shopify/Order/1' }, { type: 25 }, true, ['https://cdn.shopify.com/p.png']);
    ok('الشحنة اتعملت', r.ok, r);
    ok('الملحوظة فيها HTTP 400 وerrorCode والسبب', /HTTP 400/.test(r.imageNote || '') && /1234/.test(r.imageNote) && /fileType is required/.test(r.imageNote), r.imageNote); }
  { const f0 = mk().f; const f = async (url, o = {}) => String(url).split('?')[0].endsWith('/deliveries/signedUrl') ? { ok: false, status: 502, json: async () => { throw new Error('not json'); } } : f0(url, o);
    const api = load(f);
    const r = await api.createDeliveryWithImages(env, 'tok', { id: 'gid://shopify/Order/1' }, { type: 25 }, true, ['https://cdn.shopify.com/p.png']);
    ok('رد مش JSON → الملحوظة لسه سليمة بالـ HTTP بس', /HTTP 502\)/.test(r.imageNote || ''), r.imageNote); }

  console.log('\n⑩ signedUrl بيتنده بـ ?type=businessProofOfReturnedPackages (نفس قيمة الداشبورد — مقيس 24-10)');
  { const { f, log } = mk(); const api = load(f); api.ensureNormalized(catalog);
    const row = await api.uploadOneRE(env, 'tok', order(), catalog, JOB, null);
    ok('نجح', row.status === 'success', row.error);
    ok('الطلب فيه type=businessProofOfReturnedPackages', log.some(c => /\/deliveries\/signedUrl\?type=businessProofOfReturnedPackages$/.test(c.u)), log.map(c => c.u));
    ok('⛔ مفيش return_prf', !log.some(c => /return_prf/.test(c.u))); }

  // ─── الاستبدال (v2.26.0) ───
  const exOrder = () => { const o = order(['https://cdn.shopify.com/ret1.png', 'https://cdn.shopify.com/ret2.png']);
    o.outgoingItems = [{ label: 'SKU-B', qty: 1, unitPrice: 2400, imageUrl: 'https://cdn.shopify.com/out1.png' }];
    return o; };

  console.log('\n⑪ الاستبدال: صورة الراجع قبل الإنشاء (proof) + الفلاج true + صورة الخارج على 2150');
  { const { f, log } = mk(); const api = load(f); api.ensureNormalized(catalog);
    const JOBX = api.getJob('exchange');
    const row = await api.uploadOneRE(env, 'tok', exOrder(), catalog, JOBX, null);
    const p = posts(log);
    ok('نجح', row.status === 'success' && row.trackingNumber === '777', row);
    ok('نداءين إنشاء (الأول 2150 ثم بـ deliveryImages)', p.length === 2, p.length);
    const b1 = JSON.parse(p[0].body), b2 = JSON.parse(p[1].body);
    ok('الأول: الراجع في extraData (صورتين) ومن غير deliveryImages', b1.extraData?.businessProofOfReturnedPackages?.length === 2 && b1.deliveryImages === undefined, b1);
    ok('⛔ الفلاج true زي ما هو (قرار 13-09)', b1.allowToOpenPackage === true && b2.allowToOpenPackage === true);
    ok('التاني: deliveryImages (الخارج) + الراجع لسه موجود', b2.deliveryImages?.[0]?.images?.length === 1 && b2.extraData?.businessProofOfReturnedPackages?.length === 2, b2);
    const dl = log.filter(c => c.u.startsWith('https://cdn.shopify.com/')).map(c => c.u);
    ok('deliveryImages من صورة الخارج، وproof من الراجع', dl.some(u => u.includes('out1')) && dl.filter(u => u.includes('ret')).length === 2, dl);
    ok('proof اتجاب بـ ?type=businessProofOfReturnedPackages', log.some(c => /\/deliveries\/signedUrl\?type=businessProofOfReturnedPackages$/.test(c.u)));
    ok('proofImage = proof ومفيش ملحوظة', row.proofImage === 'proof' && !(row.advisories || []).some(a => /صورة/.test(a)), { pi: row.proofImage, adv: row.advisories }); }

  console.log('\n⑫ الاستبدال: رفع صورة الراجع فشل → الشحنة تتعمل بصورة الخارج بس + ملحوظة');
  { const { f, log } = mk();
    const f2 = async (url, o = {}) => String(url).split('?')[0].endsWith('/deliveries/signedUrl') ? reply(400, { success: false, errorCode: 1234, message: 'boom' }) : f(url, o);
    const api2 = load(f2); api2.ensureNormalized(catalog);
    const row = await api2.uploadOneRE(env, 'tok', exOrder(), catalog, api2.getJob('exchange'), null);
    const p = posts(log);
    ok('success (الشحنة مش بتقع بسبب صورة الراجع)', row.status === 'success', row);
    ok('⛔ من غير extraData في أي طلب (ما اتبعتش path وهمي)', p.length > 0 && p.every(c => JSON.parse(c.body).extraData === undefined), p.map(c => JSON.parse(c.body).extraData));
    ok('صورة الخارج اتبعتت (deliveryImages)', JSON.parse(p[p.length - 1].body).deliveryImages?.[0]?.images?.length === 1);
    ok('ملحوظة advisory فيها السبب', (row.advisories || []).some(a => /من غير صورة الراجع/.test(a) && /boom/.test(a)), row.advisories);
    ok('proofImage = none', row.proofImage === 'none'); }

  // ─── v2.32.0 (قرار أحمد 10-12-2026): مفيش سقف على صور الطرد الخارج ───
  console.log('\n⑬ صور الخارج من غير سقف (استبدال + شحن عادي)');
  { const api = load(async () => reply(200, {}));
    const rows = (n, p) => Array.from({ length: n }, (_, i) => ({ label: 'S' + i, qty: 1, unitPrice: 100, imageUrl: `https://cdn.shopify.com/${p}${i}.png` }));
    const exOut = api.cycleImageUrls(rows(2, 'r'), rows(8, 'o'), 'exchange');
    ok('استبدال: ٨ صور خارجة كلها بتتبعت (مش ٥)', exOut.length === 8, exOut.length);
    const exFallback = api.cycleImageUrls(rows(7, 'r'), [], 'exchange');
    ok('استبدال: الخارجة من غير صور ← fallback للراجعة من غير سقف (٧)', exFallback.length === 7, exFallback.length);
    ok('استرجاع: قايمة الروابط من غير قص (٩) — التخطيط للإرسال في planProofSources', api.cycleImageUrls(rows(9, 'r'), [], 'return').length === 9);
    const parts = api.buildPayloadParts({ currentCycle: { returnLineItems: { edges: [] } }, outgoingItems: [] }, 'exchange');
    ok('buildPayloadParts شغّال (حارس إن الاستعلام ما اتكسرش)', Array.isArray(parts.proofSources));
    const mkShop = (n) => async (url, o = {}) => reply(200, { data: { node: { lineItems: { nodes: Array.from({ length: n }, (_, i) => ({ currentQuantity: 1, image: { url: 'https://cdn.shopify.com/s' + i + '.png' } })) } } } });
    const s1 = await load(mkShop(9)).fetchProductImageUrls({ SHOP_DOMAIN: 's.myshopify.com' }, 'tok', 'gid://shopify/Order/1');
    ok('شحن عادي: ٩ صور كلها (مش ٥)', s1.length === 9, s1.length); }

  // ─── v2.33.0: collage لصور الراجع (حد بوسطة ٣) ───
  const fakeImages = () => { const rec = { inputs: 0, draws: [], outputs: 0, transforms: [] };
    const chain = () => ({ transform(o) { rec.transforms.push(o); return chain(); }, draw(c, pos) { rec.draws.push(pos); return chain(); },
      async output() { rec.outputs++; return { response: () => new Response(new Uint8Array([137, 80, 78, 71])) }; } });
    rec.texts = []; return { rec, IMAGES: { input() { rec.inputs++; return chain(); }, text(t, o) { rec.texts.push({ t, o }); return { text: t }; } } }; };
  const row = (sku, img, price) => ({ label: sku, qty: 1, unitPrice: price, imageUrl: img });
  const urls = (r) => r.map((x) => typeof x === 'string' ? x : x.collage);

  console.log('\n⑭ التخطيط: ≤٣ من غير تغيير · أكتر = توزيع متساوي والأغلى لوحده');
  { const api = load(async () => reply(200, {}));
    const R = (n, price = () => 100) => Array.from({ length: n }, (_, i) => row('S' + i, `https://cdn.shopify.com/i${i}.png`, price(i)));
    ok('٣ صور ← ٣ نصوص (مفيش collage)', api.planProofSources(R(3)).every((x) => typeof x === 'string') && api.planProofSources(R(3)).length === 3);
    for (const [n, shape] of [[4, '1+1+2'], [5, '1+2+2'], [6, '2+2+2'], [7, '2+2+3'], [9, '3+3+3']]) {
      const sizes = api.planProofSources(R(n)).map((x) => typeof x === 'string' ? 1 : x.collage.length).join('+');
      ok(`${n} صور ← ${shape} (٣ خانات بالظبط)`, sizes === shape, sizes); }
    const p4 = api.planProofSources(R(4, (i) => [1750, 2200, 1750, 1750][i]));
    ok('الأغلى (٢٢٠٠) لوحده في الخانة الأولى', p4[0] === 'https://cdn.shopify.com/i1.png', p4);
    ok('الباقيين مدموجين بترتيب ثابت (أول ظهور عند التعادل)', JSON.stringify(p4[2]) === JSON.stringify({ collage: ['https://cdn.shopify.com/i2.png', 'https://cdn.shopify.com/i3.png'] }), p4);
    const dup = [row('A', 'https://cdn.shopify.com/x.png', 100), row('B', 'https://cdn.shopify.com/x.png', 900), row('C', 'https://cdn.shopify.com/y.png', 500)];
    ok('نفس الصورة لقطعتين = مرة واحدة بأعلى سعر', JSON.stringify(api.planProofSources(dup)) === JSON.stringify(['https://cdn.shopify.com/x.png', 'https://cdn.shopify.com/y.png']), api.planProofSources(dup));
    ok('قطع من غير صور ما بتتحسبش', api.planProofSources([row('A', null, 1), row('B', 'https://cdn.shopify.com/y.png', 1)]).length === 1);
    const pos = (n) => JSON.stringify(api.proofTileCells(n).map((c) => [c.left, c.top, c.w]));
    ok('اتنين = فوق بعض (عمود واحد، متوسّط)', pos(2) === '[[250,0,500],[250,500,500]]', pos(2));
    ok('تلاتة = ٢ أعمدة والأخير متوسّط', pos(3) === '[[0,0,500],[500,0,500],[250,500,500]]', pos(3));
    ok('أربعة = ٢×٢', pos(4) === '[[0,0,500],[500,0,500],[0,500,500],[500,500,500]]', pos(4));
    ok('ستة = ٣×٢ متوسّطة رأسيًا', api.proofTileCells(6).every((c) => c.w === 333) && api.proofTileCells(6)[0].top === 167); }

  console.log('\n⑮ رفع استرجاع بـ٤ صور مختلفة (#69718): شحنة واحدة بـ٣ صور (collage) من غير 500');
  { const { f, log } = mk(); const api = load(f); api.ensureNormalized(catalog);
    const fi = fakeImages();
    const o = order(['https://cdn.shopify.com/p1.png', 'https://cdn.shopify.com/p2.png', 'https://cdn.shopify.com/p3.png', 'https://cdn.shopify.com/p4.png']);
    const rowR = await api.uploadOneRE({ ...env, IMAGES: fi.IMAGES }, 'tok', o, catalog, JOB, null);
    const p = posts(log); const b = JSON.parse(p[0].body);
    ok('نجح', rowR.status === 'success' && rowR.trackingNumber === '777', rowR);
    ok('طلب إنشاء واحد بس', p.length === 1, p.length);
    ok('٣ صور بالظبط في businessProofOfReturnedPackages', b.extraData?.businessProofOfReturnedPackages?.length === 3, b.extraData);
    ok('الـ collage اتبنى مرة واحدة: قماش + خليتين، وخليتين draw فوق بعض', fi.rec.inputs === 3 && fi.rec.draws.length === 2 && fi.rec.outputs === 1 && fi.rec.draws[0].left === 250 && fi.rec.draws[1].top === 500, fi.rec);
    ok('قماش ١٠٠٠×١٠٠٠', fi.rec.transforms[0].width === 1000 && fi.rec.transforms[0].height === 1000, fi.rec.transforms[0]);
    ok('نزّل نسخة مصغّرة (width=800) للقطعتين المدموجتين بس', log.filter((c) => /width=800/.test(c.u)).length === 2, log.map((c) => c.u).filter((u) => u.includes('cdn.shopify')));
    ok('proofImage = collage', rowR.proofImage === 'collage', rowR.proofImage);
    ok('ملحوظة advisory (الصف أخضر) مش warning', (rowR.advisories || []).some((a) => /٤ قطع|4 قطع/.test(a) && /مدموج/.test(a)) && !(rowR.warnings || []).length, { adv: rowR.advisories, w: rowR.warnings });
    ok('allowToOpenPackage مش متبعتة (CRP)', b.allowToOpenPackage === undefined); }

  console.log('\n⑯ الـ binding غايب على أوردر collage ← الصف يتوقف قبل الإنشاء (قرار أحمد 10-12 · v2.34.0)');
  { const { f, log } = mk(); const api = load(f); api.ensureNormalized(catalog);
    const o = order(['https://cdn.shopify.com/p1.png', 'https://cdn.shopify.com/p2.png', 'https://cdn.shopify.com/p3.png', 'https://cdn.shopify.com/p4.png']);
    const rowR = await api.uploadOneRE(env, 'tok', o, catalog, JOB, null);
    ok('الصف فشل (error) برسالة بتسمّي IMAGES', rowR.status === 'error' && /IMAGES/.test(rowR.error || ''), rowR);
    ok('الرسالة بتقول مفيش شحنة اتعملت', /مفيش شحنة اتعملت/.test(rowR.error || ''), rowR.error);
    ok('⛔ صفر طلب إنشاء شحنة لبوسطة', posts(log).length === 0, posts(log).length);
    ok('ومفيش trackingNumber', !rowR.trackingNumber); }

  console.log('\n⑯ب فشل رفع صورة منفردة على أوردر collage ← برضه توقف قبل الإنشاء');
  { const { f, log } = mk({ putStatus: 500 }); const api = load(f); api.ensureNormalized(catalog);
    const fi = fakeImages();
    const o = order(['https://cdn.shopify.com/p1.png', 'https://cdn.shopify.com/p2.png', 'https://cdn.shopify.com/p3.png', 'https://cdn.shopify.com/p4.png']);
    const rowR = await api.uploadOneRE({ ...env, IMAGES: fi.IMAGES }, 'tok', o, catalog, JOB, null);
    ok('error + صفر شحنات', rowR.status === 'error' && posts(log).length === 0, { s: rowR.status, n: posts(log).length }); }

  console.log('\n⑯ج الاستبدال: نفس الوقف قبل الإنشاء لما الـ binding غايب');
  { const { f, log } = mk(); const api = load(f); api.ensureNormalized(catalog);
    const o = order(['p1', 'p2', 'p3', 'p4'].map((n) => `https://cdn.shopify.com/${n}.png`));
    o.outgoingItems = [{ label: 'SKU-B', qty: 1, unitPrice: 2400, imageUrl: 'https://cdn.shopify.com/out1.png' }];
    const rowX = await api.uploadOneRE(env, 'tok', o, catalog, api.getJob('exchange'), null);
    ok('error + صفر شحنات', rowX.status === 'error' && posts(log).length === 0, { s: rowX.status, n: posts(log).length }); }

  console.log('\n⑲ اشتقاق المقاس: variantTitle / name / غير لاتيني');
  { const api = load(async () => reply(200, {}));
    ok('«Navy / 42» ← 42', api.itemSize({ variantTitle: 'Navy / 42' }) === '42');
    ok('«43» ← 43', api.itemSize({ variantTitle: '43' }) === '43');
    ok('Default Title ← fallback للـ name «Shoe - XL»', api.itemSize({ variantTitle: 'Default Title', name: 'Shoe - XL' }) === 'XL');
    ok('name «NC1 - Navy / 42» ← 42', api.itemSize({ name: 'NC1 - Navy / 42' }) === '42');
    ok('عربي ← null (الخط مالوش حروف عربي)', api.itemSize({ variantTitle: 'أسود / كبير' }) === null);
    ok('مفيش ← null', api.itemSize({ name: 'X' }) === null);
    // 🔴 v2.34.2 — المصدر الأكيد selectedOptions (نفس مصدر Orders-Packing-Checker)
    const so = (...o) => ({ variant: { selectedOptions: o.map(([name, value]) => ({ name, value })) } });
    ok('option «Shoe size» ← المقاس', api.itemSize({ ...so(['Shoe size', '43']), variantTitle: '43' }) === '43');
    ok('option «size» (حروف صغيرة) ← المقاس', api.itemSize(so(['size', '41'])) === '41');
    ok('option «المقاس» ← المقاس', api.itemSize(so(['المقاس', '42'])) === '42');
    ok('مقاس نصفي «44.½» ← 44.5', api.itemSize(so(['Shoe size', '44.½'])) === '44.5');
    ok('«41.⅓» ← «41 1/3»', api.itemSize(so(['Shoe size', '41.⅓'])) === '41 1/3');
    ok('«42½» (من غير نقطة) ← 42.5', api.itemSize(so(['Shoe size', '42½'])) === '42.5');
    ok('🔴 option لون بس ← null (مش «Size: Black»)', api.itemSize({ ...so(['Color', 'Black']), variantTitle: 'Black' }) === null);
    ok('لون + مقاس ← المقاس بغض النظر عن الترتيب', api.itemSize(so(['Color', 'Black'], ['Size', '43'])) === '43');
    ok('selectedOptions بتكسب على variantTitle المضلل', api.itemSize({ ...so(['Shoe size', '44']), variantTitle: 'Black' }) === '44');
    ok('🔴 fallback: variantTitle لون («Black») ← null', api.itemSize({ variantTitle: 'Black' }) === null);
    ok('🔴 fallback: «Navy / Black» ← null', api.itemSize({ variantTitle: 'Navy / Black' }) === null);
    ok('🔴 fallback: name «… - in Black» ← null', api.itemSize({ name: 'Columbia Sneaker - in Black' }) === null);
    ok('fallback: name «… - in Black - 43» ← 43', api.itemSize({ name: 'Columbia Sneaker - in Black - 43' }) === '43');
    ok('variant null ← fallback variantTitle', api.itemSize({ variant: null, variantTitle: '44' }) === '44');
    { const cyc = { returnLineItems: { edges: [li('S1', 'https://cdn.shopify.com/a.png', '44.½')] } };
      cyc.returnLineItems.edges[0].node.fulfillmentLineItem.lineItem.variant = { selectedOptions: [{ name: 'Shoe size', value: '44.½' }] };
      ok('resolveReturnItems بتمرّر selectedOptions لـ size', api.resolveReturnItems(cyc)[0].size === '44.5', api.resolveReturnItems(cyc)); }
    const R = (n, sizes) => Array.from({ length: n }, (_, i) => ({ label: 'S' + i, qty: 1, unitPrice: 100 + i, imageUrl: `https://cdn.shopify.com/i${i}.png`, size: sizes[i] }));
    ok('صورة واحدة = تسمية بالمقاس', api.planProofSources(R(1, ['43'])).labels['https://cdn.shopify.com/i0.png'] === 'Size: 43');
    const p2 = api.planProofSources(R(2, ['43', '45']));
    ok('صورتين = تسمية لكل واحدة «Size: X»', p2.labels['https://cdn.shopify.com/i0.png'] === 'Size: 43' && p2.labels['https://cdn.shopify.com/i1.png'] === 'Size: 45', p2.labels);
    const dup = [{ label: 'A', unitPrice: 5, imageUrl: 'https://cdn.shopify.com/x.png', size: '42' }, { label: 'B', unitPrice: 6, imageUrl: 'https://cdn.shopify.com/x.png', size: '43' }, { label: 'C', unitPrice: 7, imageUrl: 'https://cdn.shopify.com/y.png', size: '40' }];
    ok('نفس الصورة بمقاسين = «Size: 42, 43»', api.planProofSources(dup).labels['https://cdn.shopify.com/x.png'] === 'Size: 42, 43', api.planProofSources(dup).labels); }

  console.log('\n⑳ كتابة المقاس: أوردر بصورتين ← كل صورة بتتبني بالـ binding وعليها «Size: X»');
  { const { f, log } = mk(); const api = load(f); api.ensureNormalized(catalog);
    const fi = fakeImages();
    const o = order(['https://cdn.shopify.com/p1.png', 'https://cdn.shopify.com/p2.png'], ['43', 'Navy / 46']);
    const rowR = await api.uploadOneRE({ ...env, IMAGES: fi.IMAGES }, 'tok', o, catalog, JOB, null);
    const b = JSON.parse(posts(log)[0].body);
    ok('نجح بصورتين', rowR.status === 'success' && b.extraData?.businessProofOfReturnedPackages?.length === 2, rowR.error || b.extraData);
    ok('نصّين مكتوبين: Size: 43 وSize: 46', fi.rec.texts.map((x) => x.t).sort().join('|') === 'Size: 43|Size: 46', fi.rec.texts);
    ok('الخط محدد (URL)', fi.rec.texts.every((x) => /^https:\/\/fonts\.gstatic\.com\//.test(x.o.font.url)));
    ok('proofImage = proof (مش collage) والصف أخضر', rowR.proofImage === 'proof' && !(rowR.warnings || []).length, rowR.proofImage); }

  console.log('\n⑳ب صورة واحدة ← المقاس بيتكتب عليها');
  { const { f, log } = mk(); const api = load(f); api.ensureNormalized(catalog);
    const fi = fakeImages();
    const rowR = await api.uploadOneRE({ ...env, IMAGES: fi.IMAGES }, 'tok', order(['https://cdn.shopify.com/p1.png'], ['43']), catalog, JOB, null);
    ok('الشحنة اتعملت بصورة راجعة واحدة', rowR.status === 'success' && JSON.parse(posts(log)[0].body).extraData.businessProofOfReturnedPackages.length === 1, rowR.error);
    ok('المقاس اتكتب على الصورة الوحيدة', fi.rec.texts.length === 1 && fi.rec.texts[0].t === 'Size: 43', fi.rec.texts); }

  console.log('\n⑳ج فشل كتابة المقاس على أوردر ≤٣ (من غير collage) ← الصورة الأصلية + ملحوظة، مش وقف');
  { const { f, log } = mk(); const api = load(f); api.ensureNormalized(catalog);
    const rowR = await api.uploadOneRE(env, 'tok', order(['https://cdn.shopify.com/p1.png'], ['43']), catalog, JOB, null);   // من غير IMAGES
    ok('صورة واحدة: الشحنة اتعملت بالصورة الأصلية', rowR.status === 'success' && JSON.parse(posts(log)[0].body).extraData.businessProofOfReturnedPackages.length === 1, rowR.error);
    ok('صورة واحدة: ملحوظة إن المقاس ما اتكتبش', (rowR.advisories || []).some((a) => /المقاس ما اتكتبش/.test(a)), rowR.advisories); }
  { const { f, log } = mk(); const api = load(f); api.ensureNormalized(catalog);
    const o = order(['https://cdn.shopify.com/p1.png', 'https://cdn.shopify.com/p2.png'], ['43', '46']);
    const rowR = await api.uploadOneRE(env, 'tok', o, catalog, JOB, null);   // من غير IMAGES
    ok('الشحنة اتعملت بصورتين أصليتين', rowR.status === 'success' && JSON.parse(posts(log)[0].body).extraData.businessProofOfReturnedPackages.length === 2, rowR.error);
    ok('ملحوظة advisory إن المقاس ما اتكتبش', (rowR.advisories || []).some((a) => /المقاس ما اتكتبش/.test(a)) && !(rowR.warnings || []).length, rowR.advisories); }

  console.log('\n⑳ج٢ فشل **رفع** الصورة المكتوب عليها المقاس (مش الكتابة) ← الأصلية، ومن غير ملحوظة «المقاس ما اتكتبش» المضلّلة');
  { const { f: f0, log } = mk(); let puts = 0;
    const f = async (url, opts = {}) => (String(url).startsWith('https://storage.googleapis.com/') && ++puts === 1 ? reply(403, {}) : f0(url, opts));
    const api = load(f); api.ensureNormalized(catalog);
    const fi = fakeImages();
    const rowR = await api.uploadOneRE({ ...env, IMAGES: fi.IMAGES }, 'tok', order(['https://cdn.shopify.com/p1.png'], ['43']), catalog, JOB, null);
    ok('الشحنة اتعملت بصورة راجعة (الأصلية)', rowR.status === 'success' && JSON.parse(posts(log)[0].body).extraData.businessProofOfReturnedPackages.length === 1, rowR.error);
    ok('المقاس اترسم (الرسم نجح) والرفع الأول فشل ورفع الأصلية نجح', fi.rec.texts.length === 1 && puts === 2, { t: fi.rec.texts.length, puts });
    ok('🔴 مفيش ملحوظة «المقاس ما اتكتبش» (الكتابة ما فشلتش)', !(rowR.advisories || []).some((a) => /المقاس ما اتكتبش/.test(a)), rowR.advisories); }

  console.log('\n⑳د collage (٤ صور): كل خلية عليها مقاسها + الخانات المنفردة كمان');
  { const { f, log } = mk(); const api = load(f); api.ensureNormalized(catalog);
    const fi = fakeImages();
    const o = order(['p1', 'p2', 'p3', 'p4'].map((n) => `https://cdn.shopify.com/${n}.png`), ['43', '44', '45', '46']);
    const rowR = await api.uploadOneRE({ ...env, IMAGES: fi.IMAGES }, 'tok', o, catalog, JOB, null);
    ok('نجح collage', rowR.status === 'success' && rowR.proofImage === 'collage', rowR.error);
    ok('٤ نصوص (واحد لكل قطعة)', fi.rec.texts.length === 4 && fi.rec.texts.every((x) => /^Size: 4[3-6]$/.test(x.t)), fi.rec.texts); }

  console.log('\n⑰ الاستبدال بـ٥ صور راجعة: proof بـ٣ (collage) + الخارج على 2150 زي ما هو');
  { const { f, log } = mk(); const api = load(f); api.ensureNormalized(catalog);
    const fi = fakeImages();
    const o = order(['p1', 'p2', 'p3', 'p4', 'p5'].map((n) => `https://cdn.shopify.com/${n}.png`));
    o.outgoingItems = [{ label: 'SKU-B', qty: 1, unitPrice: 2400, imageUrl: 'https://cdn.shopify.com/out1.png' }];
    const rowX = await api.uploadOneRE({ ...env, IMAGES: fi.IMAGES }, 'tok', o, catalog, api.getJob('exchange'), null);
    const p = posts(log); const b1 = JSON.parse(p[0].body);
    ok('نجح', rowX.status === 'success', rowX);
    ok('٣ صور راجع (١+٢+٢) في الطلب الأول', b1.extraData?.businessProofOfReturnedPackages?.length === 3, b1.extraData);
    ok('الفلاج true ولسه 2150 ← deliveryImages بصورة الخارج', JSON.parse(p[p.length - 1].body).deliveryImages?.[0]?.images?.length === 1 && b1.allowToOpenPackage === true);
    ok('اتبنى collageين', fi.rec.outputs === 2, fi.rec.outputs);
    ok('proofImage = collage', rowX.proofImage === 'collage', rowX.proofImage); }

  console.log('\n⑱ رسالة 500 على حد صور الراجع (بدل «شكل العنوان غلط»)');
  { const api = load(async () => reply(200, {}));
    const msg = api.humanizeBostaError({ status: 500, errorCode: null, message: 'Delivery validation failed: extraData.businessProofOfReturnedPackages: exceeds the allowed length' }, JOB);
    ok('بتقول عدد الصور والشحنة ما اتعملتش', /٣ صور/.test(msg) && /مفيش شحنة اتعملت/.test(msg) && !/شكل العنوان غلط/.test(msg), msg);
    const other = api.humanizeBostaError({ status: 500, errorCode: null, message: 'boom' }, JOB);
    ok('أي 500 تاني زي ما كان', /شكل العنوان غلط/.test(other), other); }

  console.log(`\n${pass} عدّى · ${fail} فشل`);
  process.exit(fail ? 1 : 0);
})();
