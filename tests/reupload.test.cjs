// ══════════════════════════════════════════════════════════════
// إعادة الرفع (تاب «إعادة رفع») من الـ endpoint للنهاية — node tests/reupload.test.cjs
//
// بيشغّل الـ handler نفسه على شوبيفاي وبوسطة وD1 مزيّفين. القاعدة اللي بيحرسها:
// 🔴 **مفيش إلغاء غير لما كل حاجة تانية تعدّي**، وأي شك = منع. الإلغاء لا رجعة فيه
//    والإنشاء بيكلّف فلوس.
// ══════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.js'), 'utf8')
  .replace(/export default \{/, 'return {');

let pass = 0, fail = 0;
function ok(label, cond, extra) {
  if (cond) { pass++; console.log(`  ✅ ${label}`); }
  else { fail++; console.log(`  ❌ ${label}${extra !== undefined ? `  →  ${JSON.stringify(extra)}` : ''}`); }
}

const GID = 'gid://shopify/Order/999';
const NAME = '#53517';
const CITY = 'FceDyHXwpSYYF9zGW';

// ─── العالم المزيّف ───
function makeWorld(over = {}) {
  const w = {
    s1: 'Confirmed', s2: null, zone: 'Other_Regions', courier: 'Bosta', cancelledAt: null,
    trackS1: '1111111111', trackS2: null, tags: ['Bosta_Uploaded_S1'],
    phone: '01019191915',
    returns: null,
    shipments: [ship('1111111111', 10, 10)],
    terminateFails: null, terminateGone: null,
    createResults: [],          // كل عنصر دالة(body) → رد، بالترتيب
    searchOverride: null,
    newTn: '2222222222',
    calls: [], terminated: [], created: [], tagRemoved: [], mfDeleted: [], mfSet: [],
    logs: [], locks: new Map(), historyCount: 0,
    ...over,
  };
  return w;
}
function ship(tn, type, state, extra = {}) {
  const value = { 10: 'Send', 25: 'Customer Return Pickup', 30: 'Exchange', 20: 'Return to Origin' }[type] || 'X';
  return { trackingNumber: tn, type: { code: type, value }, state: { code: state, value: 'x' },
    businessReference: NAME, createdAt: '2026-10-10T10:00:00Z', ...extra };
}

const li = () => ({ currentQuantity: 1, sku: 'SKU-A', title: 'T', variantTitle: null });
function s1Order(w) {
  return {
    id: GID, legacyResourceId: '999', name: NAME, createdAt: '2026-09-01T10:00:00Z', note: null,
    phone: w.phone, tags: w.tags, displayFinancialStatus: 'PENDING', displayFulfillmentStatus: 'UNFULFILLED',
    totalOutstandingSet: { presentmentMoney: { amount: '1650', currencyCode: 'EGP' } },
    currentSubtotalPriceSet: { presentmentMoney: { amount: '1650', currencyCode: 'EGP' } },
    shippingAddress: { name: 'Ahmed Ali', firstName: 'Ahmed', lastName: 'Ali', phone: w.phone,
      address1: 'مدينة نصر شارع مصطفى النحاس', address2: null, city: 'مدينة نصر', province: 'Cairo',
      provinceCode: 'C', countryCodeV2: 'EG', zip: null },
    mfStatus: w.s1 ? { value: w.s1 } : null, mfZone: w.zone ? { value: w.zone } : null,
    mfCourier: w.courier ? { value: w.courier } : null,
    mfTrackS1: w.trackS1 ? { value: w.trackS1 } : null, mfTrackOld: null,
    lineItems: { nodes: [li()] },
    cancelledAt: w.cancelledAt, s2Status: w.s2 ? { value: w.s2 } : null,
    mfTrackS2: w.trackS2 ? { value: w.trackS2 } : null,
  };
}
const retLine = { node: { quantity: 1, fulfillmentLineItem: { lineItem: { sku: 'SKU-A', name: 'SKU-A',
  originalUnitPriceSet: { shopMoney: { amount: '1650' } } } } } };
const cycle = (over = {}) => ({ name: `${NAME}-R1`, status: 'OPEN', createdAt: '2026-10-01T10:00:00Z', closedAt: null,
  returnLineItems: { edges: [retLine] }, exchangeLineItems: { edges: [] }, ...over });
function reOrder(w) {
  return {
    id: GID, legacyResourceId: '999', name: NAME, phone: w.phone, note: null, createdAt: '2026-09-01T10:00:00Z',
    tags: w.tags, totalOutstandingSet: { shopMoney: { amount: '-1650' } },
    shippingAddress: s1Order(w).shippingAddress, customer: { phone: w.phone },
    s2Status: w.s2 ? { value: w.s2 } : null, courier: w.courier ? { value: w.courier } : null,
    mfTrackS2: w.trackS2 ? { value: w.trackS2 } : null,
    lineItems: { edges: [] },
    returns: { pageInfo: { hasNextPage: false }, edges: (w.returns || [cycle()]).map((n) => ({ node: n })) },
  };
}

const jr = (status, body) => ({ ok: status >= 200 && status < 300, status,
  text: async () => JSON.stringify(body), json: async () => body,
  arrayBuffer: async () => new ArrayBuffer(8), headers: { get: () => 'image/png' } });

function fakeFetch(w) {
  return async (url, opts = {}) => {
    const u = String(url);
    if (u.includes('/admin/oauth/')) return jr(200, { access_token: 'tok' });
    if (u.includes('/admin/api/')) {
      const { query, variables } = JSON.parse(opts.body);
      const op = (query.match(/(?:query|mutation)\s+(\w+)/) || [])[1] || 'anon';
      w.calls.push(`gql:${op}`);
      if (op === 'ReupFindOrder') return jr(200, { data: { orders: { nodes: w.noOrder ? [] : [{ id: GID, name: NAME }] } } });
      if (op === 'ReupOrder') return jr(200, { data: { nodes: [s1Order(w)] } });
      if (op === 'FetchReDetails') return jr(200, { data: { nodes: [reOrder(w)] } });
      if (/metafieldsSet/.test(query)) {
        w.mfSet.push(...variables.metafields);
        return jr(200, { data: { metafieldsSet: { metafields: variables.metafields.map((m) =>
          ({ key: m.key, value: m.value, namespace: m.namespace, owner: { id: m.ownerId } })), userErrors: [] } } });
      }
      if (/metafieldsDelete/.test(query)) {
        w.mfDeleted.push(...variables.metafields);
        return jr(200, { data: { metafieldsDelete: { deletedMetafields: variables.metafields, userErrors: [] } } });
      }
      if (/tagsRemove/.test(query)) { w.tagRemoved.push(...variables.tags); return jr(200, { data: { tagsRemove: { node: { id: GID }, userErrors: [] } } }); }
      if (/tagsAdd/.test(query)) return jr(200, { data: { tagsAdd: { node: { id: GID }, userErrors: [] } } });
      if (op === 'OrderImages') return jr(200, { data: { node: { lineItems: { nodes: [{ currentQuantity: 1, image: { url: 'https://cdn/x.png' } }] } } } });
      return jr(200, { data: {} });
    }
    if (u.includes('getAllDistricts')) {
      return jr(200, { data: [{ _id: CITY, name: 'Cairo', nameAr: 'القاهرة', districts: [
        { districtId: 'c1', districtName: 'Nasr City', districtOtherName: 'مدينة نصر', dropOffAvailability: true, zoneId: 'z1', zoneName: 'Z', zoneOtherName: 'ز' }] }] });
    }
    if (u.includes('/deliveries/search')) {
      const body = JSON.parse(opts.body);
      w.calls.push(body.trackingNumbers ? 'bosta:searchTn' : 'bosta:searchRef');
      if (w.searchOverride) return w.searchOverride(body);
      const list = body.trackingNumbers
        ? w.shipments.filter((s) => body.trackingNumbers.includes(s.trackingNumber))
        : w.shipments;   // 🔴 عمدًا بيرجّع كل حاجة — الفلترة لازم تبقى عندنا
      return jr(200, { success: true, data: { deliveries: list } });
    }
    const one = u.match(/\/deliveries\/business\/(\d+)$/);
    if (one && (opts.method || 'GET') === 'GET') {
      w.calls.push(`bosta:get:${one[1]}`);
      if (w.getFails) return jr(500, { success: false });
      return jr(200, { success: true, data: { trackingNumber: one[1], ...(w.details?.[one[1]] || {}) } });
    }
    if (u.includes('/terminate')) {
      const tn = u.split('/business/')[1].split('/')[0];
      w.calls.push(`bosta:terminate:${tn}`);
      if (w.terminateFails === tn) return jr(400, { success: false, message: 'cannot terminate' });
      if (w.terminateGone === tn) return jr(404, { success: false, errorCode: 1066, message: 'Delivery not found.' });
      w.terminated.push(tn);
      w.shipments = w.shipments.filter((s) => s.trackingNumber !== tn);
      return jr(200, { success: true });
    }
    if (u.includes('/signed-url') || u.includes('signedUrl')) return jr(200, { data: { signedUrl: 'https://gcs/bosta-files/default/b/1.png', path: 'p/1.png' } });
    if (u.startsWith('https://cdn/') || u.startsWith('https://gcs/')) return jr(200, {});
    if (u.includes('/deliveries')) {
      const body = JSON.parse(opts.body);
      w.calls.push('bosta:create');
      w.created.push(body);
      const custom = w.createResults.shift();
      if (custom) return custom(body);
      w.shipments.push(ship(w.newTn, body.type, 10, { createdAt: '2026-10-20T10:00:00Z' }));
      return jr(201, { success: true, data: { trackingNumber: w.newTn, _id: 'b1' } });
    }
    return jr(404, {});
  };
}

function fakeDb(w) {
  const prepare = (sql) => {
    let args = [];
    const st = {
      bind: (...a) => { args = a; return st; },
      run: async () => {
        if (/INSERT INTO logs/.test(sql)) w.logs.push({ tool: args[1], type: args[2], orderId: args[4], notes: args[11], extra: JSON.parse(args[12] || '{}'), valueBefore: args[9], valueAfter: args[10] });
        if (/INSERT OR IGNORE INTO reupload_locks/.test(sql)) {
          if (w.locks.has(args[0])) return { meta: { changes: 0 } };
          w.locks.set(args[0], args[1]);
          return { meta: { changes: 1 } };
        }
        if (/DELETE FROM reupload_locks WHERE order_id = \?$/.test(sql)) w.locks.delete(args[0]);
        return { meta: { changes: 0 } };
      },
      first: async () => (/COUNT\(\*\) AS n FROM logs/.test(sql) ? { n: w.historyCount } : null),
      all: async () => ({ results: [] }),
    };
    return st;
  };
  return { prepare, batch: async (list) => { for (const s of list) await s.run(); return []; } };
}

function makeWorker(w) {
  return new Function('fetch', 'caches', src)(fakeFetch(w), { default: { match: async () => null, put: async () => {} } });
}
async function call(w, action, body) {
  const env = { WORKER_SECRET: 's', SHOP_DOMAIN: 'shop', CLIENT_ID: 'c', CLIENT_SECRET: 'x', BOSTA_API_KEY: 'k', DB: fakeDb(w) };
  const res = await makeWorker(w).fetch(new Request(`https://w.dev/?action=${action}`, {
    method: 'POST', headers: { Authorization: 'Bearer s' }, body: JSON.stringify(body),
  }), env);
  return { status: res.status, body: await res.json() };
}
const lookup = (w, method = 'order', value = '53517') => call(w, 'reupload_lookup', { method, value });
const redo = (w, over = {}) => call(w, 'reupload', { jobType: 's1', employee: 'u', orderName: NAME, expectedCancel: ['1111111111'], expectedTracking: '1111111111', ...over });
const types = (w) => w.logs.map((l) => l.type);
const idx = (w, name) => w.calls.indexOf(name);

(async () => {
  console.log('⓪ محتوى الشحنة القديمة والمعاينة');
  {
    const w = makeWorld({ details: { 1111111111: { specs: { packageDetails: { itemsCount: 2, description: 'SKU-A / 42 x2' } } } } });
    const r = await lookup(w);
    const c = r.body.shipments?.[0]?.contents;
    ok('عدد القطع والمنتجات من بوسطة', c?.length === 1 && c[0].count === 2 && c[0].description === 'SKU-A / 42 x2' && c[0].dir === 'out', r.body.shipments);
    ok('وصف الشحنة الجديدة = اللي هيتبعت', r.body.row?.itemsDescription === 'SKU-A / - x1', r.body.row?.itemsDescription);
    await redo(w);
    ok('نفس الوصف في payload الإنشاء', w.created[0]?.specs?.packageDetails?.description === r.body.row?.itemsDescription, w.created[0]?.specs);
    ok('التنفيذ مابيقراش تفاصيل البوليصة', w.calls.filter((x) => x.startsWith('bosta:get:')).length === 1, w.calls);
  }
  {
    const w = makeWorld({ getFails: true });
    const r = await lookup(w);
    ok('فشل قراءة التفاصيل مابيمنعش', r.body.ok && !r.body.blocked && r.body.cancel.length === 1 && !!r.body.shipments[0].contentsError, r.body);
  }
  {
    const w = makeWorld({ s2: 'Confirmed + EXCHANGE', trackS1: null, trackS2: '3333333333', tags: ['Bosta_Uploaded_S2'],
      returns: [cycle({ exchangeLineItems: { edges: [] } })],
      shipments: [ship('3333333333', 30, 10)],
      details: { 3333333333: { specs: { packageDetails: { itemsCount: 1, description: 'NEW x1' } },
        returnSpecs: { packageDetails: { itemsCount: 1, description: 'OLD x1' } } } } });
    const r = await lookup(w);
    const c = r.body.shipments?.[0]?.contents || [];
    ok('استبدال: الخارج والراجع', c.length === 2 && c[0].dir === 'out' && c[1].dir === 'back', c);
  }
  {
    const w = makeWorld({ s2: 'Confirmed + RETURN', trackS1: null, trackS2: '4444444444', tags: ['Bosta_Uploaded_S2'],
      shipments: [ship('4444444444', 25, 10, { specs: { packageDetails: { itemsCount: 1 } }, returnSpecs: { packageDetails: { itemsCount: 1, description: 'BACK x1' } } })] });
    const r = await lookup(w);
    const c = r.body.shipments?.[0]?.contents || [];
    ok('استرجاع: الراجع بس (specs الافتراضي بيتهمل)', c.length === 1 && c[0].dir === 'back' && c[0].description === 'BACK x1', c);
    ok('البوليصة بتتقرا مرة واحدة (للعنوان)', w.calls.filter((x) => x.startsWith('bosta:get:')).length === 1, w.calls);
  }

  console.log('① البحث برقم الأوردر');
  {
    const w = makeWorld();
    const r = await lookup(w);
    ok('شحن عادي ومفيش منع', r.body.ok && r.body.jobType === 's1' && !r.body.blocked, r.body);
    ok('الشحنة القديمة في قايمة الإلغاء', JSON.stringify(r.body.cancel) === '["1111111111"]', r.body.cancel);
    ok('صف الشحنة الجديدة قابل للرفع', r.body.row && r.body.row.uploadable === true, r.body.row && r.body.row.problems);
    ok('مفيش أي إلغاء ولا إنشاء ولا كتابة', !w.terminated.length && !w.created.length && !w.mfSet.length && !w.logs.length);
  }
  {
    const w = makeWorld();
    const r = await lookup(w, 'order', '#٥٣٥١٧');
    ok('أرقام عربي و# بيتقبلوا', r.body.ok && r.body.orderName === NAME, r.body);
    const bad = await lookup(makeWorld(), 'order', '53517x');
    ok('إدخال غلط = 400', bad.status === 400, bad.body);
  }
  console.log('② البحث بالبوليصة');
  {
    const w = makeWorld();
    const r = await lookup(w, 'awb', '1111111111');
    ok('وصل للأوردر من المرجع', r.body.ok && r.body.orderName === NAME && r.body.scanned === '1111111111', r.body);
    const nf = await lookup(makeWorld(), 'awb', '9999999999');
    ok('بوليصة مش موجودة', nf.body.ok === false && nf.body.code === 'AWB_NOT_FOUND', nf.body);
  }
  console.log('③ بوسطة بترجّع شحنات أوردرات تانية — مابتدخلش');
  {
    const w = makeWorld();
    w.shipments.push(ship('3333333333', 10, 10, { businessReference: '#99999' }));
    const r = await lookup(w);
    ok('شحنة أوردر تاني مش في القايمة', !r.body.shipments.some((s) => s.trackingNumber === '3333333333') && r.body.cancel.length === 1, r.body.shipments);
  }
  console.log('④ حالات بتمنع');
  for (const [state, code] of [[21, 'IN_PROGRESS'], [30, 'IN_PROGRESS'], [999, 'IN_PROGRESS'], [45, 'DELIVERED'], [46, 'RETURNED_TO_BUSINESS']]) {
    const w = makeWorld({ shipments: [ship('1111111111', 10, state)] });
    const r = await lookup(w);
    ok(`state ${state} ⇒ ${code}`, r.body.blocked?.code === code && !r.body.cancel.length, r.body.blocked);
    const x = await redo(w, { expectedCancel: [] });
    ok(`state ${state}: reupload بيرفض من غير إلغاء`, x.status === 409 && !w.terminated.length && !w.created.length, x.body);
  }
  {
    const r = await lookup(makeWorld({ s1: 'Shipped' }));
    ok('حالة مش مسموحة', r.body.blocked?.code === 'STATUS_NOT_ALLOWED', r.body.blocked);
    const c = await lookup(makeWorld({ cancelledAt: '2026-10-01T00:00:00Z' }));
    ok('أوردر ملغي', c.body.blocked?.code === 'ORDER_CANCELLED', c.body.blocked);
    const u = await lookup(makeWorld({ shipments: [ship('1111111111', 77, 10)] }));
    ok('نوع مجهول قابل للإلغاء = منع ومش في القايمة', u.body.blocked?.code === 'UNKNOWN_TYPE' && !u.body.cancel.length, u.body.blocked);
    const rto = await lookup(makeWorld({ shipments: [ship('1111111111', 20, 20, { oldType: 'SEND' })] }));
    ok('RTO مابيتلغيش', rto.body.blocked?.code === 'IN_PROGRESS' && !rto.body.cancel.length, rto.body.blocked);
    const str = await lookup(makeWorld({ shipments: [{ ...ship('1111111111', 10, 10), type: 'Send' }] }));
    ok('type كنص', str.body.cancel[0] === '1111111111' && str.body.shipments[0].jobType === 's1', str.body);
    const rtoS = await lookup(makeWorld({ shipments: [{ ...ship('1111111111', 10, 20), type: 'RTO', oldType: 'SEND' }] }));
    ok('RTO كنص مابيتلغيش', rtoS.body.blocked?.code === 'IN_PROGRESS' && !rtoS.body.cancel.length, rtoS.body);
    const nv = await lookup(makeWorld({ shipments: [], trackS1: null, tags: [] }));
    ok('ما اترفعش قبل كده', nv.body.blocked?.code === 'NEVER_UPLOADED', nv.body.blocked);
    const hist = await lookup(makeWorld({ shipments: [], trackS1: null, tags: [], historyCount: 1 }));
    ok('سجل الأداة دليل كفاية', !hist.body.blocked, hist.body.blocked);
  }
  {
    const w = makeWorld({ searchOverride: () => jr(200, { success: true, weird: 1 }) });
    const r = await lookup(w);
    ok('شكل رد بحث مجهول = خطأ مش «مفيش شحنات»', r.status === 500 && !r.body.jobType, r.body);
    const x = await redo(w);
    ok('ومفيش إلغاء', x.status === 500 && !w.terminated.length && !w.created.length, x.body);
    ok('والقفل اتفك', w.locks.size === 0);
  }
  console.log('⑤ المسار الناجح');
  {
    const w = makeWorld();
    const r = await redo(w);
    ok('نجاح برقم التتبع الجديد', r.body.ok && r.body.status === 'success' && r.body.row.trackingNumber === '2222222222', r.body);
    ok('الإلغاء قبل الإنشاء', idx(w, 'bosta:terminate:1111111111') >= 0 && idx(w, 'bosta:terminate:1111111111') < idx(w, 'bosta:create'), w.calls);
    ok('رقم التتبع الجديد اتكتب', w.mfSet.some((m) => m.key === 'bosta_tracking_number_s1' && m.value === '2222222222'), w.mfSet);
    ok('سجل الإلغاء والرفع', JSON.stringify(types(w)) === JSON.stringify(['s1_cancelled', 'uploaded', 'update']), types(w));
    ok('سجل الرفع بيقول بدل أنهي', w.logs[1].extra.reupload?.replaced?.[0] === '1111111111' && w.logs[1].notes.startsWith('إعادة رفع (بدل 1111111111)'), w.logs[1]);
    ok('مفيش مسح علامات', !w.tagRemoved.length && !w.mfDeleted.length);
    ok('القفل اتفك', w.locks.size === 0);
  }
  {
    const w = makeWorld({ shipments: [] });
    const r = await redo(w, { expectedCancel: [] });
    ok('من غير شحنة قديمة: رفع بدون إلغاء', r.body.status === 'success' && !w.terminated.length && w.created.length === 1, r.body);
  }
  console.log('⑥ التحقق قبل الإلغاء');
  {
    const w = makeWorld({ phone: '12' });
    const r = await redo(w);
    ok('بيانات ناقصة: مفيش إلغاء ولا إنشاء', r.body.status === 'error' && !w.terminated.length && !w.created.length, r.body);
    ok('ومفيش مسح علامات', !w.mfDeleted.length && !r.body.orphaned);
  }
  {
    const w = makeWorld({ terminateFails: '1111111111' });
    const r = await redo(w);
    ok('فشل الإلغاء: مفيش إنشاء', r.body.status === 'error' && !w.created.length && !r.body.orphaned && !w.mfDeleted.length, r.body);
    ok('متسجّل في السجل', types(w).includes('s1_cancelled') && w.logs[0].extra.result === 'error', w.logs);
  }
  {
    const w = makeWorld({ terminateGone: '1111111111' });
    const r = await redo(w);
    ok('الشحنة اتلغت من مكان تاني: مفيش إنشاء', r.body.status === 'error' && !w.created.length, r.body);
  }
  {
    const w = makeWorld();
    const r = await redo(w, { expectedCancel: [] });
    ok('الشحنات اتغيّرت = 409 من غير إلغاء', r.status === 409 && r.body.code === 'SHIPMENTS_CHANGED' && !w.terminated.length, r.body);
    const t = await redo(makeWorld(), { expectedTracking: '5' });
    ok('رقم التتبع اتغيّر = 409', t.status === 409 && t.body.code === 'TRACKING_CHANGED', t.body);
    const l = makeWorld(); l.locks.set(GID, 'other');
    const x = await redo(l);
    ok('قفل موظف تاني = 409', x.status === 409 && x.body.code === 'LOCKED' && !l.terminated.length, x.body);
  }
  console.log('⑦ الإنشاء فشل بعد الإلغاء');
  {
    const w = makeWorld({ createResults: [() => jr(400, { success: false, errorCode: 1000, message: 'bad' })] });
    const r = await redo(w);
    ok('الأوردر من غير شحنة', r.body.orphaned === true && r.body.status === 'error' && r.body.cancelled.length === 1, r.body);
    ok('علامة الرفع اتمسحت', w.tagRemoved.includes('Bosta_Uploaded_S1') && w.mfDeleted.some((m) => m.key === 'bosta_tracking_number_s1'), w);
    ok('مسجّل', JSON.stringify(types(w)) === JSON.stringify(['s1_cancelled', 's1_marks_cleared', 'upload_failed']), types(w));
    // إعادة المحاولة تعدّي — دليل الرفع من السجل
    w.trackS1 = null; w.tags = []; w.historyCount = 1;
    const again = await redo(w, { expectedCancel: [], expectedTracking: null });
    ok('إعادة المحاولة ترفع', again.body.status === 'success', again.body);
  }
  {
    const w = makeWorld();
    w.createResults = [(body) => { w.shipments.push(ship('4444444444', body.type, 10)); throw new Error('socket hang up'); }];
    const r = await redo(w);
    ok('الرد ضاع لكن الشحنة اتعملت: بنتبنّاها', r.body.status === 'warning' && r.body.row.trackingNumber === '4444444444' && !r.body.orphaned, r.body);
    ok('اتكتبت على الأوردر', w.mfSet.some((m) => m.value === '4444444444'), w.mfSet);
    ok('مفيش مسح علامات', !w.mfDeleted.length && !w.tagRemoved.length);
  }
  {
    const w = makeWorld({ createResults: [() => { throw new Error('timeout'); }] });
    let n = 0;
    w.searchOverride = (body) => (++n > 1 ? jr(500, {}) : jr(200, { success: true, data: { deliveries: w.shipments } }));
    const r = await redo(w);
    ok('مش قادرين نتأكد: مفيش مسح ولا orphaned', r.body.unknownState === true && !r.body.orphaned && !w.mfDeleted.length, r.body);
    ok('ومش متسجّل uploaded', !types(w).includes('uploaded') && types(w).includes('upload_failed'), types(w));
  }
  console.log('⑧ 2150 — الإلغاء مرة واحدة');
  {
    const w = makeWorld({ createResults: [() => jr(400, { success: false, errorCode: 2150, message: 'images' })] });
    const r = await redo(w);
    ok('اتعاد بالصورة ونجح', r.body.status === 'success' && w.created.length === 2, r.body);
    ok('إلغاء واحد بس', w.terminated.length === 1 && w.calls.filter((c) => c.startsWith('bosta:terminate')).length === 1, w.calls);
  }
  console.log('⑨ استرجاع / استبدال');
  const reWorld = (over) => makeWorld({ s1: 'Delivered', s2: 'Confirmed + RETURN', trackS1: null, trackS2: '1111111111',
    tags: ['Bosta_Uploaded_S2'], shipments: [ship('1111111111', 25, 10)], ...over });
  {
    const w = reWorld();
    const look = await lookup(w);
    ok('استرجاع قابل لإعادة الرفع', look.body.jobType === 'return' && !look.body.blocked && look.body.row?.uploadable, look.body.blocked || look.body.row?.problems);
    const r = await redo(w, { jobType: 'return' });
    ok('نجاح type 25', r.body.status === 'success' && w.created[0]?.type === 25, r.body);
    ok('سجل الحالة (Confirmed + RETURN → In-Return)', w.logs.some((l) => l.tool === 'metafields_change' && l.valueAfter === 'In-Return'), w.logs);
    ok('سجل الإلغاء تحت bosta_exchange_export', w.logs[0].tool === 'bosta_exchange_export' && w.logs[0].type === 're_cancelled' && w.logs[0].orderId === GID, w.logs[0]);
  }
  {
    const w = reWorld({ s2: 'In-Return' });
    const r = await redo(w, { jobType: 'return' });
    ok('In-Return: نجاح', r.body.status === 'success', r.body);
    ok('من غير صف نقلة حالة (القيمة ما اتغيّرتش)', !w.logs.some((l) => l.tool === 'metafields_change'), w.logs);
  }
  {
    const exch = cycle({ name: `${NAME}-R1`, exchangeLineItems: { edges: [{ node: { quantity: 1, lineItems: [{ id: 'l2', sku: 'SKU-B', name: 'SKU-B', originalUnitPriceSet: { shopMoney: { amount: '1650' } } }] } }] } });
    const w = reWorld({ s2: 'Confirmed + EXCHANGE', returns: [exch] });
    const look = await lookup(w);
    ok('استبدال: شحنة استرجاع قديمة معلّقة بتتلغي', look.body.jobType === 'exchange' && look.body.cancel[0] === '1111111111', look.body);
    const sc = await lookup(reWorld({ s2: 'Confirmed + EXCHANGE', returns: [exch], shipments: [ship('1111111111', 25, 10), ship('5555555555', 10, 45)] }), 'awb', '5555555555');
    ok('بوليصة الشحن العادي على أوردر استبدال = منع', sc.body.blocked?.code === 'SCANNED_OTHER', sc.body.blocked);
    const inr = await lookup(reWorld({ s2: 'In-Return', returns: [exch] }));
    ok('In-Return ودورة استبدال = منع', inr.body.blocked?.code === 'TYPE_MISMATCH', inr.body.blocked);
  }
  {
    const old = ship('1111111111', 25, 46, { createdAt: '2026-09-10T10:00:00Z' });
    const w = reWorld({ shipments: [old] });
    const r = await lookup(w);
    ok('شحنة دورة أقدم رجعت = تاريخ مش مانع', !r.body.blocked && r.body.shipments[0].role === 'history' && !r.body.cancel.length, r.body);
    const cur = await lookup(reWorld({ shipments: [ship('1111111111', 25, 46)] }));
    ok('رجعت في الدورة الحالية = منع', cur.body.blocked?.code === 'RETURNED_TO_BUSINESS', cur.body.blocked);
    const cr = await lookup(reWorld({ courier: 'Mandoub' }));
    ok('كوريَر مش Bosta = منع', cr.body.blocked?.code === 'COURIER_NOT_BOSTA', cr.body.blocked);
    const two = [cycle({ status: 'CLOSED', closedAt: '2026-10-01T00:00:00Z', createdAt: '2026-09-01T10:00:00Z' }), cycle({ name: `${NAME}-R2` })];
    const byRef = await lookup(reWorld({ returns: two, shipments: [ship('1111111111', 25, 46, { createdAt: undefined, uniqueBusinessReference: `${NAME}-R1` })] }));
    ok('من غير تاريخ: مرجع دورة أقدم = تاريخ', !byRef.body.blocked && byRef.body.shipments[0].role === 'history', byRef.body);
    const nc = await lookup(reWorld({ returns: [cycle({ status: 'CLOSED', closedAt: '2026-10-05T00:00:00Z' })] }));
    ok('مفيش دورة مفتوحة = منع', nc.body.blocked?.code === 'NO_OPEN_CYCLE', nc.body.blocked);
  }

  console.log('⑩ شحنة أقدم من الأوردر (رقم متكرر)');
  {
    const stale = ship('22641446', 10, 45, { createdAt: '2022-05-01T10:00:00Z' });
    const r = await lookup(makeWorld({ shipments: [ship('1111111111', 10, 10), stale] }));
    ok('شحنة قديمة اتسلّمت مابتمنعش وماتتلغيش', !r.body.blocked && r.body.cancel.join() === '1111111111'
      && r.body.shipments.some((s) => s.role === 'foreign'), r.body);
    const only = await lookup(makeWorld({ shipments: [stale], trackS1: null, tags: [] }));
    ok('لوحدها مش دليل رفع سابق', only.body.blocked?.code === 'NEVER_UPLOADED', only.body);
    const cur = await lookup(makeWorld({ shipments: [ship('22641446', 10, 45)] }));
    ok('شحنة بعد الأوردر اتسلّمت لسه بتمنع', cur.body.blocked?.code === 'DELIVERED', cur.body);
  }

  console.log('⑪ نفس العنوان = نفس بيانات الشحنة القديمة');
  const addr = (over = {}) => ({ dropOffAddress: { city: { _id: CITY, name: 'Cairo' }, zone: { _id: 'z1', name: 'Z', nameAr: 'ز' },
    district: { _id: 'c1', name: 'Nasr City' }, firstLine: 'مدينة نصر شارع مصطفى النحاس, مدينة نصر- Cairo', ...over } });
  const reuseRun = async (details, over = {}) => {
    const w = makeWorld({ details: { 1111111111: details } });
    const l = await lookup(w);
    const r = await redo(w, { reuseAddress: '1111111111', ...over });
    return { w, l, r, sent: w.created[0]?.dropOffAddress };
  };
  {
    const { l, r, sent, w } = await reuseRun(addr());
    ok('المنطقة القديمة بتتبعت', l.body.addressReuse?.same === true && sent?.districtId === 'c1' && r.body.status === 'success', { a: l.body.addressReuse, sent });
    ok('متسجّل address_reused مش تدخّل يدوي', w.logs[1].extra.address_reused === true && w.logs[1].extra.district_overridden === false, w.logs[1].extra);
  }
  {
    const { sent } = await reuseRun(addr({ district: null }));
    ok('شحنة قديمة على المدينة = zoneId بس', sent?.zoneId === 'z1' && !sent.districtId, sent);
  }
  {
    const { sent } = await reuseRun(addr({ district: null, zone: null }));
    ok('شحنة قديمة على المحافظة = محافظة بس', sent?.city === 'Cairo' && !sent.districtId && !sent.zoneId, sent);
  }
  {
    const { l, r, w } = await reuseRun(addr({ firstLine: 'شارع تاني خالص, مدينة نصر- Cairo' }));
    ok('العنوان اتغيّر: مفيش إعادة استخدام ومفيش إلغاء', l.body.addressReuse?.same === false && !l.body.addressReuse.override
      && r.status === 409 && r.body.code === 'ADDRESS_CHANGED' && !w.terminated.length, r.body);
  }
  {
    const { l } = await reuseRun(addr({ firstLine: 'مدينه نصر  شارع مصطفي النحاس, مدينه نصر- Giza' }));
    ok('فروق الكتابة ومحافظة اتعدّلت بعد الرفع = نفس العنوان', l.body.addressReuse?.same === true, l.body.addressReuse);
  }
  {
    const { l } = await reuseRun(addr({ district: { _id: 'gone' } }));
    ok('منطقة مابقتش متاحة: مفيش نزول درجة صامت', l.body.addressReuse?.same === true && !l.body.addressReuse.override && !!l.body.addressReuse.reason, l.body.addressReuse);
  }
  {
    const w = makeWorld({ details: { 1111111111: addr() } });
    await redo(w, { reuseAddress: '1111111111', override: { forceProvince: true } });
    ok('اختيار الموظف بيغلب القديم', !w.created[0]?.dropOffAddress?.districtId, w.created[0]?.dropOffAddress);
  }

  console.log('⑫ حالة الأوردر بعد إعادة الرفع');
  const stat = (w) => w.mfSet.filter((m) => m.key === 'manual_status' || m.key === 'status_2_r_e').map((m) => `${m.key}=${m.value}`);
  const change = (w) => w.logs.filter((l) => l.tool === 'metafields_change');
  {
    const w = makeWorld({ s1: 'Ready' });
    const r = await redo(w);
    ok('SEND ⇒ Confirmed + Edit', stat(w).join() === 'manual_status=Confirmed + Edit' && r.body.statusReset?.from === 'Ready', stat(w));
    ok('صف metafields_change', change(w).length === 1 && change(w)[0].extra.metafieldKey === 'manual_status' && change(w)[0].valueAfter === 'Confirmed + Edit', change(w));
  }
  {
    const w = makeWorld({ s1: 'Confirmed + Edit' });
    const r = await redo(w);
    ok('الحالة كده أصلًا = مفيش كتابة ولا صف', r.body.status === 'success' && !stat(w).length && !change(w).length, stat(w));
  }
  {
    const exch = cycle({ exchangeLineItems: { edges: [{ node: { quantity: 1, lineItems: [{ id: 'l2', sku: 'SKU-B', name: 'SKU-B', originalUnitPriceSet: { shopMoney: { amount: '1650' } } }] } }] } });
    const w = reWorld({ s2: 'Ready', returns: [exch], shipments: [ship('1111111111', 30, 10)] });
    const r = await redo(w, { jobType: 'exchange' });
    ok('EXCHANGE ⇒ Confirmed + EXCHANGE', r.body.status === 'success' && stat(w).join() === 'status_2_r_e=Confirmed + EXCHANGE', { s: r.body, st: stat(w) });
  }
  {
    const w = reWorld({ s2: 'In-Return' });
    await redo(w, { jobType: 'return' });
    ok('الاسترجاع مابيرجعش', !stat(w).some((x) => x.includes('Confirmed')), stat(w));
  }
  {
    const w = makeWorld({ s1: 'Ready', createResults: [() => jr(400, { success: false, errorCode: 1000, message: 'bad' })] });
    await redo(w);
    ok('الإنشاء فشل = الحالة ما اتلمستش', !stat(w).length, stat(w));
  }

  console.log(`\n${pass} ✅  ${fail} ❌`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
