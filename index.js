// ══════════════════════════════════════════════════════════════
// EcomModa — Bosta-Orders-Upload (v2.0.0)
// skills: worker-builder v4.6.1 · html-builder v7.2.0 · constants v6.5.0 (§1 API Version بس) ·
//         bosta-api-helper v5.0.0 (§REUPLOAD على v7.1.0) · shopify-graphql-helper v3.4.0 (§1B ترقية 2026-10 بس) ·
//         order-lifecycle v1.19.0 — 28-12-2026
// v2.44.0 (31-12-2026) — إعادة الرفع بترجّع حالة الأوردر بعد ما الشحنة الجديدة تتعمل (طلب أحمد):
//   SEND ⇒ `custom.manual_status = Confirmed + Edit` · EXCHANGE ⇒ `custom.status_2_r_e = Confirmed + EXCHANGE`.
//   الاسترجاع زي ما هو. §REUPLOAD::statusReset.
// v2.43.0 (31-12-2026) — إعادة الرفع: لو العنوان على شوبيفاي هو نفس `firstLine` الشحنة القديمة،
//   `reupload_lookup` بيرجّع `addressReuse.override` (نفس محافظة/مدينة/منطقة ودرجة القديمة، مقروءة من
//   `GET` للبوليصة) و`reupload` بيطبّقها لما الواجهة تبعت `reuseAddress`. اختيار الموظف اليدوي بيغلب.
//   كل شحنة بقى معاها `address`. §REUPLOAD::sameAddress.
// v2.42.1 (30-12-2026 · `#72334`) — إعادة الرفع: شحنة اتعملت **قبل الأوردر نفسه** (نفس الـ `businessReference`
//   من ترقيم قديم) مش بتاعته — `role: 'foreign'`: مابتمنعش، مابتتلغيش، ومش دليل رفع سابق. §REUPLOAD::foreign.
// v2.42.0 (28-12-2026) — worker-builder v4.6.1: `getAccessToken` بـ retry + backoff (`OAUTH_MAX_ATTEMPTS = 3` · ⑯ ②)
//   · `shopifyGQL` بتلتقط `extensions.cost` (⑮) و`diag` بيعرض `throttleStatus` و`actualQueryCost` كسطرين ℹ️
//   · `check-log-values.mjs` → v3.2 (+ تعبير `logRow` بحرفه في `dynamicTypes`). صفر تغيير في منطق الرفع.
// v2.41.0 (27-12-2026) — ترقية Shopify Admin API `2026-01` → `2026-10` (`API_VERSION`). صفر تغيير منطق:
//   كل وثائق GraphQL (٢٣) اتفحصت على 2026-10 (probe) — PASS، وفلاتر `metafields.custom.*` (zone ·
//   manual_status · status_2_r_e · courier — الأربعة filterable) اتجرّبت قراءة حية. 🟡 `orderUpdate` بـ
//   `shippingAddress` (`syncShopifyProvince`) بيعيد حساب الضرايب على 2026-10 — المتجر من غير ضرايب
//   (taxesIncluded=false · آخر ٢٠ أوردر totalTax=0 بلا taxLines · 27-12-2026) فمفيش أثر النهارده.
// v2.40.0 (27-12-2026) — `diag`: سطر «تطبيق شوبيفاي» (اسم الـ Custom App والـ Client ID) وسطر «API version»
//   (المطلوب ↔ اللي شوبيفاي ردّت بيه فعلًا من الهيدر `X-Shopify-API-Version`). `API_VERSION` نفسه ما اتغيّرش.
// v2.39.0 (23-12-2026) — `reupload_lookup` بيرجّع `contents` لكل شحنة (عدد القطع ووصف المنتجات المرفوعة
//   فعلًا، من `GET` للبوليصة — للعرض بس) و`row.itemsDescription` للشحن العادي (نفس وصف الـ payload).
// v2.38.0 (23-12-2026) — تاب «إعادة رفع»: `reupload_lookup` (قراءة) و`reupload` (إلغاء الشحنة القديمة ثم
//   رفع الجديدة). الإلغاء في آخر لحظة قبل أول طلب إنشاء (`env.__beforeCreate` جوّه `createDelivery`)،
//   ومسموح بس في حالات 10 · 11 · 20. قفل `reupload_locks` على الأوردر. §REUPLOAD.
// v2.34.3 (14-12-2026) — شكل صف `metafields_change` موحَّد (بلاغ ORDER-PRINTER-ZONE-REASSIGN-SOURCETOOL-ISSUE §7):
//   `extra.metafieldKey = 'status_2_r_e'` (كان `custom.status_2_r_e`) + `newValue` + `workerTimestamp` في المكانين
//   (`upload_re` و`confirm_upload` بالإكسيل). `sourceTool = 'bosta_exchange_export'` و`source` ما اتغيّروش.
//   القديم: `fix-bosta-exchange-export-mfshape.sql`. صفر تغيير تشغيلي.
// ⚠️ اللي اتراجع بندًا بندًا في v2.7.0: `worker-builder` 5A ④ (حالات النتيجة)
//    و⑭ (`type` بالأثر الخارجي) و`html-builder` Step 3C. الباقي متوارث.
// ⚠️ وv2.8.1: `worker-builder` Step 7-ج بس (الحارس الديناميكي لقيم اللوج —
//    الطبقة ٥) — `LOG_REGISTRY` مبني من `log-values.json` بعد تحديثه بكل
//    قيم `type` الفعلية (كان فيه ٥ بس مسجّلة من ١٧ مستخدمة فعليًا في الكود؛
//    الـ ١٢ الباقية فاتت `check-log-values.mjs` لأنها بتتبعت بصيغة
//    shorthand `type,` مش `type: '...'`، والتحقق الساكن عمره ما شافها).
//
// v2.0.0 — **الدمج**: الأداة بقت بترفع كل شحنات بوسطة، مش الشحن العادي فقط.
// `Bosta-Return-Exchange-Exporter` v6.0.0 اتنقلت هنا بالكامل (MERGE-BRIEF.md).
//
// تلات أوضاع في Worker واحد:
//   s1        → شحنة عادية   (type 10) — كانت الأداة دي
//   return    → استرجاع CRP  (type 25) — كانت الأداة التانية
//   exchange  → استبدال      (type 30) — كانت الأداة التانية
//
// 🔴 أخطر أربع نقاط في الدمج — الأربعة دول السبب إن البلوكات فضلت **منفصلة**
//    بدل ما تتدمج في دالة واحدة بـ if:
//
// ① `Math.abs` على الـ `cod`: صح في s1 (السالب = العميل دفع زيادة)، **كارثة**
//    في R/E (السالب = بوسطة بتدفع للعميل عند الباب). الدالتين
//    `buildDeliveryPayload` و`buildRePayload` ما بيشاركوش سطر حساب الفلوس، و
//    `resolveCod` بتعيش في §RE-UPLOAD لوحدها. من ٤ أوردرات R/E مقيسة ٣ سالبين.
// ② اتجاه العنوان بيتقلب: 10 و30 → `dropOffAddress` · 25 → `pickupAddress`.
//    الغلط فيه بيرجّع **500 بلا `errorCode`**، مش 400 واضح.
// ③ `uniqueBusinessReference` قاعدتين: s1 → `12345` · R/E → `#12345-R{n}`.
//    الفرادة عند بوسطة على الحساب كله وعبر كل الأنواع — نفس القيمة = 400/11000.
// ④ فلترين ومكنتين حالة — مش استعلام واحد مدموج. كل وضع ليه استعلامه.
//
// 🔴 التغييرات اللي طلبها أحمد مع الدمج (13-09-2026):
// - `custom.bosta_tracking_number` **اتوقف**. بدله ميتافيلدين جداد اتعملوا على
//   المتجر: `custom.bosta_tracking_number_s1` (الشحنة العادية) و
//   `custom.bosta_tracking_number_s2` (الاسترجاع/الاستبدال). الاتنين
//   `number_integer` وعليهم **Unique values only**. القديم لسه **بيتقرا** في
//   حارس الرفع المكرر عشان الـ ٣٥٦ شحنة اللي اترفعت قبل كده — لكن مابيتكتبش.
//   ✅ وده بيقفل ق-٥ المؤجَّل: رقم تتبع الـ S2 بقى له ميتافيلد فعلًا.
// - التاج بقى حسب النوع: `Bosta_Uploaded_S1` · `Bosta_Uploaded_S2`.
// - 🔴 في R/E **مابنكتبش** `custom.courier = Bosta` — بنتحقق إنه **بالفعل**
//   Bosta قبل الشحنة. شحنة استرجاع على أوردر كوريره حاجة تانية معناها إننا
//   بنسحب من عند مندوب مش بتاعنا. الكتابة بتخص s1 لوحدها (هي اللي بتختار
//   الكوريَر أصلًا).
//
// ⚠️ قيمة `tool` في D1 فضلت **مقسومة** (اختيار «أ» في MERGE-BRIEF §٥) — قرار
//    أحمد: يتأجّل لحد ما التجربة تكتمل. s1 → `bosta_orders_upload` ·
//    R/E → `bosta_exchange_export`. صفر هجرة، والـ ٥٦٦ صف التاريخية ما اتيتّمتش،
//    وتاب السجل بيقرا **الاتنين** فالموظف بيشوف تاريخ متصل. تغييرها بعدين =
//    سطر واحد + `ecommoda-tool-rename`.
//
// ⚠️ تصدير Excel **اتساب** (قرار أحمد، MERGE-BRIEF §٦ بند ٢) كخطة بديلة:
//    عقد بوسطة يتغيّر · المفتاح مش متاح · أوردر الـ API رافضه.
//
// 🔴 مسار `upload_re` **ما اشتغلش حي ولا مرة** لحد 13-09 (صفر صف في D1).
//    الدمج مايتحسبش تشغيل حي — أول شحنة استرجاع حقيقية تتعمل **مراقَبة**.
//
// v2.0.1 (13-09-2026) — **الرفع مابيحركش حالة الأوردر.**
// أول شحنة استبدال حية طلّعت إن `upload_re` بيكتب `status_2_r_e → Ready`
// و`custom.printing_time_s2` على طول بعد الشحنة. الاتنين اتشالوا بقرار أحمد.
// السبب هو **نفس قاعدة الشحن العادي** اللي الأداة دي ماشية عليها من أول يوم:
// الانتقال بيحصل عند **الطباعة** مش عند الرفع، وتقديم الحالة من هنا بيكسر
// بوابة الطباعة. و`printing_time_s2` **وقت طباعة** — كتابته وقت الرفع بتخلي
// أي تقرير مبني عليه يقول إن البوليصة اتطبعت وهي ما اتطبعتش.
// اللي بيتكتب بعد الشحنة بقى: رقم التتبع والتاج. فقط. زي S1 بالحرف.
// ⚠️ مسار الإكسيل (`confirm_upload`) **ما اتغيّرش** — هناك الشحنة بتتعمل من
//    داشبورد بوسطة بالإيد، فتحديث الحالة خطوة يدوية منفصلة بمودال وchecklist،
//    مش أثر جانبي للرفع.
//
// v2.3.0 (15-09-2026) — **الاسترجاع بيحرّك الحالة وقت الرفع.**
// طلب أحمد: رفع شحنة استرجاع ناجحة بيكتب `custom.status_2_r_e = In-Return`.
// 🔴 **السبب (أحمد 15-09-2026): أوردر الاسترجاع مالوش بوليصة بتتطبع** — بوسطة
// بتروح تجيب المرتجع من عند العميل على طول. يعني **مفيش حدث طباعة** بعد الرفع
// يحمل النقلة، والرفع هو **آخر خطوة عندنا** في المسار ده. قاعدة v2.0.1
// («النقلة عند الطباعة») مبنية على وجود طباعة — فهي **مالهاش محل** هنا،
// وتطبيقها كان معناه إن الحالة ماتتحركش أبدًا والأوردر يفضل `Confirmed + RETURN`
// للأبد ما لم يتدخّل حد بإيده.
// ده **استثناء معلن** عن قاعدة v2.0.1 فوق، **للاسترجاع لوحده**:
//   · الاستبدال زي ما هو — فيه طرد **خارج** للعميل، فالبوليصة بتتطبع ونقلة
//     `Ready` لسه بتحصل عند الطباعة.
//   · `printing_time_s2` **لسه مابيتكتبش** في أي وضع — وفي الاسترجاع ده مش
//     تأجيل لحد الطباعة، **مفيش طباعة** أصلًا.
// الكتابة جوّه **نفس** نداء `metafieldsSet` بتاع رقم التتبع (نداء واحد بيعدّي
// كله أو يقع كله)، والسجل بيقرا من `r.s2Written` — حقيقة مؤكَّدة من شوبيفاي،
// مش نيّة. ومعاها رجع صف `metafields_change` لكل نقلة حصلت فعلًا (KPIs زمن
// الدورة بتتقرا من هناك فقط).
// ⚠️ **النتيجة اللي لازم تتوقعها:** أوردر الاسترجاع **بيخرج من القايمة** بعد
//    الرفع والتحديث — فلتر الترشيح بيقرا `Confirmed + RETURN`. ده عكس الشحن
//    العادي والاستبدال، واللي بيحمي من الرفع المكرر فيهم (التاج · رقم التتبع ·
//    حارس `uniqueBusinessReference`) لسه شغّال هنا زي ما هو.
// ⚠️ وأي تقرير بيعدّ «مرتجعات مستنية» بـ`status_2_r_e = Confirmed + RETURN`
//    هيشوف العدد بيقلّ بعد الرفع — معنى العدّاد اتغيّر، مش عطل.
//
// v2.4.0 (15-09-2026) — **المطابقة المحلية أسبق · والفحص مابيتسجّلش.**
// ① 🔴 «المحافظة مشكوك فيها» بقت بتتعلن **فقط لما مفيش أي مطابقة جوّه المحافظة
//    المحسومة من الجدول**. قبل كده الكاشف كان بيلفّ على الكتالوج كله **دايمًا**،
//    فاسم متكرر بين محافظتين كان بيوقف صف سليم: «السادات» مدينة حقيقية في
//    **المنوفية وفي البحيرة** (مدينتين مختلفتين فعلًا)، وأوردر `#54863`
//    (المنوفية · مدينة السادات) أخد 🟠 على اقتراح البحيرة — والأسوأ إن اقتراح
//    «ضغطة واحدة تظبّط المدينة» كان **بينقل الشحنة للمحافظة الغلط**.
//    والمطابقة المحلية كانت موجودة أصلًا (زون `ElSadat` جوّه المنوفية) بس
//    الشك كان بيلغي درجة الزون كمان، فالصف ينزل للمحافظة بدل مدينة محددة.
//    ⚠️ الكاشف **زي ما هو** لما مفيش مطابقة محلية — دي الحالة اللي اتكتب
//    عشانها (العبور تحت القاهرة · شبين الكوم على الغربية · دمياط الجديدة).
// ② `fetch_candidates` بقى **مابيكتبش صف `type: 'scan'`** (طلب أحمد). كان
//    بيتكتب صف مع كل فتحة شاشة وكل تبديل وضع وكل «تحديث» — قراءة مالهاش أي
//    أثر بتغرّق صفوف الرفع الحقيقية. الصفوف التاريخية ما اتمسحتش.
//
// v2.14.0 (28-09-2026) — **«🔍 مرشّح تلقائي» (المرساة) اتلغى نهائيًا** (طلب
// أحمد). `findAddressAnchor` ومعاها `addressAnchor`/`districtFromAnchor`/
// `anchorHit`/`anchorApplied` وكل التسجيل المرتبط بيهم في D1 (`address_anchor`
// · `anchor_applied` · `anchor_hit`) اتشالوا بالكامل من الكود — كأن الميزة
// دي ماكانتش موجودة. الصف اللي كان بياخد مرساة بيفضل دلوقتي على `mode:
// 'province'` زي أي صف مالوش مطابقة منطقة، وبيحتاج تأكيد يدوي عادي.
// 🔴 السبب: قياس حي على أوردر `#56584` كشف عطل هيكلي مش في المرساة نفسها —
//    العنوان فيه «منوف» (اسم مدينة حقيقي داخل المنوفية) بس اسم المنطقة عند
//    بوسطة «مدينة منوف» كامل، فالمطابقة المحلية فشلت من الأصل. ولأن
//    `cityDoubt` بيلغي المرساة، والصف كان أصلًا واقع في `cityDoubt` بسبب
//    كلمة عامة («البحري» في «المسجد البحري» طابقت منطقة حقيقية اسمها «بحري»
//    في الإسكندرية)، المرساة ماكانتش هتوصل للحل الصح أصلًا هنا. القرار: صفوف
//    زي دي تتراجع يدويًا زي أي «محافظة فقط»، مش تترفع على تخمين كلمة واحدة.
// ⚠️ صفوف D1 التاريخية فيها `address_anchor`/`anchor_hit`/`anchor_applied`
//    فضلت زي ما هي (جوّه `extra` JSON، بلا migration) — القيم دي بقت مفاتيح
//    مهجورة من v2.14.0.
//
// v2.7.0 (17-09-2026) — **الملحوظة الإعلامية اتفصلت عن التحذير الناقص**
// (طلب أحمد، على حالة حقيقية: `#54618` اترفع صح بالكامل — شحنة · رقم تتبع ·
// `status_2_r_e = In-Return` · تاج — وظهر **«⚠ تم جزئيًا»** لأن مستحق العميل
// 2,700 اتقص عند حد بوسطة 2,000).
// 🔴 السبب كان سطر واحد: `row.status = row.warnings.length ? 'warning' : 'success'`
//    و`warnings` كانت **قايمة واحدة** بتلمّ نوعين مختلفين تمامًا:
//      · حاجة **ناقصة** — الشحنة موجودة بفلوس وحاجة بعدها ما تمّتش
//        (مفيش رقم تتبع · الكتابة على شوبيفاي فشلت · الميتافيلد اتسقّط)
//      · **ملحوظة** على عملية تمّت بالكامل — قص المبلغ عند حد بوسطة ·
//        الموظف غيّر المحافظة بإيده · بوسطة رفضت الدرجة فنزلنا درجة
// 🔴 القايمة بقت اتنين: `row.warnings` (بتحدد الحالة) و`row.advisories`
//    (مابتغيّرش اللون خالص). الحالة زي ما هي: `warnings.length ? 'warning'`.
// ⚠️ **ومفيش معلومة اتشالت** — الملحوظة بتتعرض في نافذة النتيجة بسطر أزرق
//    ℹ️، وبتفتح التفاصيل لوحدها، وليها عمود في تصدير النتيجة، وبتتكتب في
//    `notes` وفي `extra.advisories` في D1.
// 🔴 **والسبب إن ده يستاهل تعديل أصلًا:** «تم جزئيًا» في الأداة دي معناها
//    **شحنة موجودة بفلوس وحاجة ناقصة — متعيدش الرفع**. أصفر على صف سليم
//    بيعلّم الموظف يعدّي على الأصفر، ولما يحصل ناقص **فعلًا** مفيش إشارة
//    (نفس مرض `already` — `worker-builder` 5A ④).
// ⚠️ **وأثر على القياس:** أي تقرير بيعدّ `extra.warnings` على إنه «صفوف محتاجة
//    مراجعة» كان بيعدّ القص والتعديل اليدوي معاها. الصفوف القديمة زي ما هي —
//    فيها `warnings` بالخلط، ومن v2.7.0 القايمتين منفصلتين.
//
// v2.8.0 (17-09-2026) — 🔤 **الاسم العربي بيترجع جنب الإنجليزي** (طلب أحمد).
// الصف بقى فيه `cityNameAr` · `districtNameAr` · `zoneNameAr` جنب الإنجليزية،
// والواجهة بتعرض العربي في عمودي «محافظة بوسطة» و«المنطقة».
// 🔴 **المصدر كتالوج بوسطة نفسه، مفيش ترجمة عندنا** — `getAllDistricts` بيرجّع
//    لكل مستوى حقلين (`name` · `otherName`/`nameAr`)، والأداة كانت بتقرا
//    الإنجليزي بس وبترمي العربي. جدول المحافظات المقفول (§3.5) إنجليزي بس
//    فاسم المحافظة العربي بيتقرا من **المدينة اللي الجدول وصل لها** في الكتالوج.
// 🔴 **والـ payload ما اتغيّرش ولا حرف**: `buildAddressObject` لسه بتبعت
//    `city: plan.cityName` الإنجليزي و`districtId`/`districtName` الإنجليزي —
//    بوسطة **مش فاهمة** الاسم العربي، و`districtName` عربي على العقد غير
//    الموثّق بيرجّع 400 · `3002` على عنوان سليم ١٠٠٪. العربي **للعرض وبس**،
//    والاختبار `tests/bilingual-names.test.cjs` ⑥ بيتأكد إن مفيش حرف عربي
//    بيدخل الـ payload.
// ⚠️ والحقل بيرجع **سلسلة فاضية** لو الكتالوج مالوش اسم عربي للمستوى ده —
//    الواجهة بترجع للإنجليزي وقتها بدل ما تسيب الخانة فاضية.
//
// العقد المرجعي الكامل: SPEC.md في نفس الريبو.
// ══════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════
// §CONSTANTS
// ══════════════════════════════════════════════════════════════
// 🔴 قيمتين `tool` في Worker واحد — استثناء معلن، مش سهو. الأداة واحدة للموظف
//    والسجل بيفضل بيفرّق بين **عمليتين مختلفتين بطبيعتهم** (مكنتين حالة
//    مختلفتين، وفلترين مختلفين). القرار ده مؤقت لحد ما التجربة تكتمل
//    (MERGE-BRIEF §٥، اختيار «أ») — تغييره سطر واحد + `ecommoda-tool-rename`.
//    ⚠️ لازم يتسجّل كاستثناء في `ecommoda-constants` §7.
const TOOL_NAME      = 'bosta_orders_upload';    // s1 — الشحن العادي
const TOOL_NAME_RE   = 'bosta_exchange_export';  // الاسترجاع/الاستبدال — القيمة التاريخية، ٥٦٦ صف من 05-05-2026
// تاب السجل بيقرا الاتنين — من غير ده الدمج بيقطع تاريخ الموظف نُصّين.
const LOG_TOOLS      = [TOOL_NAME, TOOL_NAME_RE];
const WORKER_VERSION = '2.44.0';
const API_VERSION    = '2026-10';

// ─── §CONSTANTS::jobs ───
// الوضع هو اللي بيحدد: استعلام شوبيفاي · نوع شحنة بوسطة · اتجاه العنوان ·
// معاملة الـ cod · شكل المرجع الفريد · الميتافيلد اللي بيتكتب · التاج · نوع
// صف السجل. مفيش حاجة من دول بتتشارك بين s1 و R/E.
const JOB_S1       = 's1';
const JOB_RETURN   = 'return';
const JOB_EXCHANGE = 'exchange';
const RE_JOBS      = new Set([JOB_RETURN, JOB_EXCHANGE]);
const ALL_JOBS     = new Set([JOB_S1, JOB_RETURN, JOB_EXCHANGE]);

// ─── §CONSTANTS::bosta ───
const BOSTA_BASE        = 'https://app.bosta.co/api/v2';
const BOSTA_LOCATION_ID = 'GeZMkbD7o';                          // كلية البنات - مصر الجديدة
const BOSTA_COUNTRY_ID  = '60e4482c7cb7d4bc4849c4d5';           // مصر
// `ecommoda-constants` §3.2 — من SDK بوسطة نفسها. الفلترة على الكود مش النص.
const BOSTA_TYPE_BY_JOB = { [JOB_S1]: 10, [JOB_RETURN]: 25, [JOB_EXCHANGE]: 30 };
const FLEX_AMOUNT       = 100;                                  // SPEC §٤.٢ — على أوردرات s1 فقط
const ALLOW_OPEN_PKG    = true;                                 // قرار تشغيلي — EGP 7/شحنة، متتشالش
// 🔴 حدّين **في اتجاهين متعاكسين**. `COD_MAX` موثّق في api.yaml؛
//    `COD_REFUND_MIN` **مقيس حيًا**: ‎-2700 رجّع 400 · errorCode "3008" ·
//    "The Refund COD amount should be less than or equal -2000 EGP"،
//    **ومفيش شحنة اتعملت**.
const COD_MAX           = 30000;
const COD_REFUND_MIN    = -2000;
// 🔴 `goodsInfo.amount` محبوسة بين `100` و`50000` — **والحد ده مش موثّق في الـ
//    spec خالص** (`bosta-api-helper` 8.4 · مقيس حيًا 14-09-2026: `amount: 1`
//    بيرجّع 400 · `errorCode 41591`). ورسالة بوسطة بتتكلم عن «قيمة الطرد» مش
//    عن حد أدنى، فمن غير حارس عندنا الموظف بيقرا رفض مبهم على أوردر سليم.
//    ⚠️ الحد بيتطبّق **وقت الإنشاء فقط** — `PUT` بيقبل `1` (8d ④). الأداة دي
//    مابتعملش `PUT`، لكن لو اتضاف مسار تعديل يومًا الحارس **يتكرر** هناك، مش يتورّث.
const GOODS_MIN         = 100;
const GOODS_MAX         = 50000;

// ─── §CONSTANTS::shopify ───
// القيم الحرفية — فرق حرف واحد = صفر صف من غير أي خطأ (ecommoda-order-lifecycle)
const S1_CONFIRMED      = 'Confirmed';
const S1_CONFIRMED_EDIT = 'Confirmed + Edit';
const ZONE_VALUE        = 'Other_Regions';
const START_DATE        = '2026-08-01';                         // بتوقيت المتجر (القاهرة)
// مكنة حالة S2 — منفصلة تمامًا عن S1 (`ecommoda-order-lifecycle` Rule 15)
const S2_STATUS_BY_JOB  = { [JOB_RETURN]: 'Confirmed + RETURN', [JOB_EXCHANGE]: 'Confirmed + EXCHANGE' };
const S2_NEXT_BY_JOB    = { [JOB_RETURN]: 'In-Return',          [JOB_EXCHANGE]: 'Ready' };
// 🔴 الحالة اللي **الرفع المباشر** (`upload_re`) بيكتبها — استثناء معلن عن
//    قاعدة «الرفع مابيحركش الحالة» (v2.3.0 · طلب أحمد 15-09-2026)، و**للاسترجاع
//    لوحده**. السبب مادي مش تفضيل: **مفيش بوليصة بتتطبع لأوردر استرجاع** —
//    بوسطة بتروح تجيب المرتجع من العميل، فمفيش حدث طباعة يحمل النقلة والرفع
//    هو آخر خطوة عندنا. الاستبدال لسه على القاعدة (فيه طرد خارج والبوليصة
//    بتتطبع): نقلة `Ready` بتحصل عند الطباعة.
//    ⚠️ `printing_time_s2` **لسه مابيتكتبش** في التلات أوضاع — في الاستبدال
//    والشحن لأنه وقت طباعة حقيقي مايتكتبش قبلها، وفي الاسترجاع لأن **مفيش
//    طباعة** من أصله.
//    ⚠️ **والنتيجة اللي لازم تتوقعها**: الأوردر **بيخرج من القايمة** بعد الرفع
//    والتحديث (فلتر الترشيح بيقرا `Confirmed + RETURN`) — عكس الاستبدال والشحن
//    العادي اللي الصف بيفضل فيهم ومعاه بادج «🔁 مرفوع».
const S2_UPLOAD_STATUS_BY_JOB = { [JOB_RETURN]: 'In-Return', [JOB_EXCHANGE]: null };
const COURIER_VALUE     = 'Bosta';

// 🔴 التاج بيتقسم بالنوع. تاج واحد للاتنين معناه إن حارس الرفع المكرر بتاع s1
//    بيتلغي أول ما الأوردر يتعمل له استرجاع — والعكس.
const UPLOAD_TAG_BY_JOB = {
  [JOB_S1]:       'Bosta_Uploaded_S1',
  [JOB_RETURN]:   'Bosta_Uploaded_S2',
  [JOB_EXCHANGE]: 'Bosta_Uploaded_S2',
};

// 🔴 الميتافيلدات. النوع `number_integer` **مش نص** — `metafieldsSet` بيطلب
//    تطابق النوع بالحرف مع التعريف الحي، واختلافه بيسقّط **النداء كله** بما
//    فيه أي ميتافيلد تاني في نفس النداء. الأداة بتتحقق `/^\d+$/` قبل الكتابة.
const MF_COURIER      = { key: 'courier',                  type: 'single_line_text_field' };
const MF_TRACKING_S1  = { key: 'bosta_tracking_number_s1', type: 'number_integer' };
const MF_TRACKING_S2  = { key: 'bosta_tracking_number_s2', type: 'number_integer' };
const MF_TRACKING_BY_JOB = {
  [JOB_S1]:       MF_TRACKING_S1,
  [JOB_RETURN]:   MF_TRACKING_S2,
  [JOB_EXCHANGE]: MF_TRACKING_S2,
};
// ⚠️ الميتافيلد القديم — **مابيتكتبش خلاص** (v2.0.0). لسه بيتقرا في حارس الرفع
//    المكرر عشان الـ ٣٥٦ شحنة اللي اترفعت عليه قبل الدمج؛ بدونه كل أوردر قديم
//    هيبان «مش مرفوع». مفيش migration — التاج `Bosta_Uploaded_S1` كان بيتكتب
//    معاه من أول يوم فهو الحارس التاني.
const MF_TRACKING_LEGACY = { key: 'bosta_tracking_number', type: 'number_integer' };
const MF_S2_STATUS       = { key: 'status_2_r_e',     type: 'single_line_text_field' };
const MF_PRINTING_S2     = { key: 'printing_time_s2', type: 'date_time' };

// ─── §CONSTANTS::logTypes ───
// ⚠️ `ecommoda-constants` §7 — القيم دي لازم تتسجّل هناك. `worker-builder`
//    القاعدة ٧ بتقول التسجيل **قبل** أول `writeLog` مش بعده.
// 🔴 الفصل بين «الرفع فشل» و«الكتابة الرجعية فشلت» مش تجميلي في أي نوع:
//    الأولى = مفيش شحنة، فإعادة المحاولة آمنة. التانية = الشحنة **موجودة فعلًا
//    عند بوسطة ومعاها رقم تتبع**، وإعادة الرفع بتشتري شحنة تانية بفلوس حقيقية.
const LOG_TYPE_BY_JOB = {
  [JOB_S1]:       'uploaded',
  [JOB_RETURN]:   'upload_re_return',
  [JOB_EXCHANGE]: 'upload_re_exchange',
};
const UPLOAD_FAILED_BY_JOB = {
  [JOB_S1]:       'upload_failed',
  [JOB_RETURN]:   're_upload_failed',
  [JOB_EXCHANGE]: 're_upload_failed',
};
const WRITE_FAILED_BY_JOB = {
  [JOB_S1]:       'shopify_write_failed',
  [JOB_RETURN]:   're_shopify_write_failed',
  [JOB_EXCHANGE]: 're_shopify_write_failed',
};
const CYCLE_BLOCK_TYPE = 'cycle_block';
// 🔴 الإلغاء بقى شامل s1 كمان (v2.10.0) — لسه بمصدر واحد لكل الأنواع
// (`§BOSTA::terminateDelivery`)، بس قيمة `type` لازم تتفرّق زي باقي خرائط
// النوع فوق: `re_cancelled` القديمة فضلت زي ما هي (كانت مسجّلة كبند مفتوح
// قبل ما s1 تتضاف)، و`s1_cancelled` جديدة تحت `tool = bosta_orders_upload`.
const CANCEL_TYPE_BY_JOB = {
  [JOB_S1]:       's1_cancelled',
  [JOB_RETURN]:   're_cancelled',
  [JOB_EXCHANGE]: 're_cancelled',
};
// 🔴 مسح العلامات (v2.11.0) — أكشن منفصل عن الإلغاء نفسه، مش خطوة تلقائية
// بعده. بتشيل التاج والميتافيلد اللي بيحددوا «الأوردر ده مرفوع خلاص»؛
// مقصود يتستخدم **بعد** التأكد إن الشحنة القديمة اتلغت أو مش موجودة أصلًا —
// مسحها من غير كده بيسيب الباب مفتوح لرفع مكرر بفلوس (حارس الرفع المكرر
// بيقرا التاج ورقم التتبع، مش وجود الشحنة عند بوسطة).
const CLEAR_TYPE_BY_JOB = {
  [JOB_S1]:       's1_marks_cleared',
  [JOB_RETURN]:   're_marks_cleared',
  [JOB_EXCHANGE]: 're_marks_cleared',
};
const EXPORT_TYPES     = ['export_return', 'export_exchange'];

// ─── §CONSTANTS::cycles ───
// `ecommoda-order-lifecycle` Rule 15 / state-machines.md §2.4 — دورات
// CANCELED/DECLINED بتتشال **قبل** الترتيب: الـ `closedAt` بتاعهم `null`،
// والـ null بيتقرا «لسه مفتوحة» في فحص التداخل، فسيبانهم بيفبرك تداخل وهمي.
const RETURNS_PAGE_SIZE         = 10;
const IGNORED_RETURN_STATUSES   = ['CANCELED', 'DECLINED'];
const ORDER_LINE_ITEMS_PAGE_SIZE = 25;
const DISCOVERY_PAGE_SIZE       = 100;
const DISCOVERY_MAX_PAGES       = 10;
const DETAILS_BATCH_SIZE        = 25;
// ⚠️ اتنزّل من 50 في v5.5.0: `EXCHANGE_WITHOUT_ITEMS` بقى كود حاجب، فالحارس
//    مابقاش استعلام scalars فقط — بقى بيقرا نفس مصدري القطع الخارجة.
const CYCLE_GUARD_BATCH_SIZE    = 20;

// ─── §CONSTANTS::batch ───
const MAX_BATCH   = 25;   // أقصى عدد أوردرات في نداء upload واحد
const UPLOAD_CONC = 3;    // توازي متحفّظ — حدود استهلاك بوسطة غير موثّقة (SPEC §٦.٣)

// ─── §CONSTANTS::queryCost ───
// 🔴 حجم الصفحة محكوم بسقف تكلفة الاستعلام عند شوبيفاي (1000 نقطة)، مش بالسقف
//    الاسمي 250. تكلفة الصفحة ≈ ORDERS_PAGE × (LINE_ITEMS + 12) + 2، والقيم دي
//    بتدّي ≈925 نقطة. رفع ORDERS_PAGE لـ250 بيدّي عشرات الآلاف من النقاط
//    والاستعلام بيترفض بـ MAX_COST_EXCEEDED — يعني صفر أوردر، مش أبطأ شوية.
const ORDERS_PAGE   = 25;
const LINE_ITEMS    = 25;
const MAX_PAGES     = 80;   // سقف أمان = 2000 أوردر؛ التجاوز بيترجع كتحذير مش بصمت

// ─── §CONSTANTS::provinces ───
// 🔴 مصدره ecommoda-constants §3.5 حرفيًا. ممنوع أي مطابقة نصية تقريبية على
//    اسم المحافظة كخطة بديلة — province مش في الجدول = خطأ صريح يتعرض.
//    (فروق الإملاء بين المنصتين متوثّقة صف بصف — Beheira/Behira · Qalyubia/El Kalioubia …)
const PROVINCE_TABLE = [
  { province: 'Cairo',          code: 'C',   cityId: 'FceDyHXwpSYYF9zGW', cityName: 'Cairo' },
  { province: 'Alexandria',     code: 'ALX', cityId: 'Jrb6X6ucjiYgMP4T7', cityName: 'Alexandria' },
  { province: 'Giza',           code: 'GZ',  cityId: '0064Qb0OgcA',       cityName: 'Giza' },
  { province: 'Qalyubia',       code: 'KB',  cityId: 'yp3atroeTwnyiBNKE', cityName: 'El Kalioubia' },
  { province: 'Port Said',      code: 'PTS', cityId: 'skFtf6ZmKo8kBEBDK', cityName: 'Port Said' },
  { province: 'Suez',           code: 'SUZ', cityId: 'PickurJ5uJZ9rDTHW', cityName: 'Suez' },
  { province: 'Dakahlia',       code: 'DK',  cityId: 'RrDhS8YYsXAwZ9Zfo', cityName: 'Dakahlia' },
  { province: 'Al Sharqia',     code: 'SHR', cityId: '6ExcoGbpYHnggP8JD', cityName: 'Sharqia' },
  { province: 'Monufia',        code: 'MNF', cityId: 'ruBSjGBDX9wpRa3cc', cityName: 'Monufia' },
  { province: 'Gharbia',        code: 'GH',  cityId: 'K3RwC677J8kJytdZD', cityName: 'Gharbia' },
  { province: 'Beheira',        code: 'BH',  cityId: 'g3GchTSmCgR2JynsJ', cityName: 'Behira' },
  { province: 'Ismailia',       code: 'IS',  cityId: 'PJqNriLtFtx2cfkKP', cityName: 'Ismailia' },
  { province: 'Kafr el-Sheikh', code: 'KFS', cityId: 'ByP7rFCjL6XzF6j4S', cityName: 'Kafr Alsheikh' },
  { province: 'Damietta',       code: 'DT',  cityId: 'qoZvYcZ8Cqji4pGp5', cityName: 'Damietta' },
  { province: 'Aswan',          code: 'ASN', cityId: 'kLvZ5JY6LJPL5chzN', cityName: 'Aswan' },
  { province: 'Luxor',          code: 'LX',  cityId: 'wgYEdH2WMzxGE2Ztp', cityName: 'Luxor' },
  { province: 'Red Sea',        code: 'BA',  cityId: 'r5TscLCNSjR2GimxQ', cityName: 'Red Sea' },
  { province: 'Beni Suef',      code: 'BNS', cityId: 'LzbbvTzZ7D2CgE2PL', cityName: 'Bani Suif' },
  { province: 'Faiyum',         code: 'FYM', cityId: 'BW5MiNxEirB7tuz2y', cityName: 'Fayoum' },
  { province: 'Minya',          code: 'MN',  cityId: 'si6eLnKjXqTFTMBj9', cityName: 'Menya' },
  { province: 'Asyut',          code: 'AST', cityId: '7mDPAohM3ArSZmWTm', cityName: 'Assuit' },
  { province: 'Sohag',          code: 'SHG', cityId: 'n3EENg2adhuR9xBZK', cityName: 'Sohag' },
  { province: 'Qena',           code: 'KN',  cityId: 'vfTHTes3uGjAszgtg', cityName: 'Qena' },
  { province: 'North Sinai',    code: 'SIN', cityId: 'ZuCaDAVQlPT',       cityName: 'North Sinai' },
  { province: 'South Sinai',    code: 'JS',  cityId: 'nG_c44vHQht',       cityName: 'South Sinai' },
  { province: 'Matrouh',        code: 'MT',  cityId: 'KBpGiRZJMIx',       cityName: 'Matrouh' },
  { province: 'New Valley',     code: 'WAD', cityId: 'w4yDVHVJWqa4HpbzA', cityName: 'New Valley' },
  // حالتان خاصتان — محافظات شوبيفاي اتلغت إداريًا 2011، وبوسطة ماشية على 28 مدينة.
  // مفيش city منفصل عندها — دول zones جوه city تانية (ecommoda-constants §3.5).
  { province: '6th of October', code: 'SU',  cityId: '0064Qb0OgcA',       cityName: 'Giza',
    zoneOnly: { en: '6 October', ar: '٦ اكتوبر' } },
  { province: 'Helwan',         code: 'HU',  cityId: 'FceDyHXwpSYYF9zGW', cityName: 'Cairo',
    zoneOnly: { en: 'Helwan',    ar: 'حلوان' } },
];
// مدينة بوسطة مالهاش مقابل في شوبيفاي — تتطابق كمدينة منفصلة لو نص العنوان ذكرها
const NORTH_COAST = { cityId: '2hGtNLfRgqGrJjnW9', cityName: 'North Coast',
                      hints: ['الساحل الشمالي', 'north coast', 'الساحل الشمالى'] };

const PROVINCE_BY_NAME = new Map(PROVINCE_TABLE.map(r => [r.province.toLowerCase(), r]));
const PROVINCE_BY_CODE = new Map(PROVINCE_TABLE.map(r => [r.code.toUpperCase(), r]));

// ══════════════════════════════════════════════════════════════
// §CORS — Option B (الأداة بتكتب على شوبيفاي وبتنشئ شحنات بفلوس حقيقية)
// ══════════════════════════════════════════════════════════════
const ALLOWED_ORIGINS = [
  'https://ecommoda-dev.github.io',
];
function getCORS(request) {
  const origin  = request.headers.get('Origin') || '';
  const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin':  allowed,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Vary': 'Origin',
  };
}

// ══════════════════════════════════════════════════════════════
// §HELPERS
// ══════════════════════════════════════════════════════════════
function json(data, status = 200, request = null) {
  const headers = { 'Content-Type': 'application/json' };
  Object.assign(headers, request ? getCORS(request) : { 'Access-Control-Allow-Origin': '*' });
  return new Response(JSON.stringify(data), { status, headers });
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

// ─── §HELPERS::assertEnv ───
// متغير ناقص لازم يوقف العملية برسالة باسمه — مش يفشل بصمت جوه نداء.
const ENV_REQUIRED = {
  shopify: ['SHOP_DOMAIN', 'CLIENT_ID', 'CLIENT_SECRET'],
  bosta:   ['BOSTA_API_KEY'],
};
function assertEnv(env, ...groups) {
  const missing = [];
  for (const g of groups) {
    for (const key of (ENV_REQUIRED[g] || [])) {
      if (env[key] === undefined || env[key] === null || String(env[key]).trim() === '') missing.push(key);
    }
  }
  if (!env.DB) missing.push('DB (D1 binding)');
  if (missing.length) {
    throw new Error(
      `متغيرات ناقصة في الـ Worker: ${missing.join('، ')} — ضِفها من ` +
      `Dashboard → Settings → Variables ثم Promote النسخة. (شغّل ?action=diag)`
    );
  }
}

// ─── §HELPERS::time — `Africa/Cairo` يتحسب، مايتكتبش ثابت ───
// نسخة **حرفية** من `ecommoda-constants` §13 — ونفس البلوك بالظبط في
// `Bosta-Orders-Upload.html` بتاع `Delivery-COD-Operations-Center` (الواجهة
// مش عايشة في الريبو ده من v3.0.0 — راجع «مسائل مفتوحة» في `CLAUDE.md`).
// الإزاحة ١٨٠ دقيقة صيفًا و١٢٠ شتاءً، ومصر بتوقف التوقيت الصيفي 29-10-2026 —
// فأي ثابت مكتوب بالإيد بيغلط من غير ما الأداة تشتكي.
const CAIRO_TZ = 'Africa/Cairo';
const _cairoFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: CAIRO_TZ, hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
});
function cairoParts(d) {
  const o = {};
  for (const p of _cairoFmt.formatToParts(d)) if (p.type !== 'literal') o[p.type] = p.value;
  if (o.hour === '24') o.hour = '00';
  return o;
}
function cairoOffsetMinutes(d) {
  const p = cairoParts(d);
  return Math.round((Date.UTC(+p.year, +p.month - 1, +p.day,
                              +p.hour, +p.minute, +p.second) - d.getTime()) / 60000);
}
// حدود يوم تقويمي بالقاهرة → UTC. الإزاحة بتتقاس عند **ظهر** اليوم: أي تحويل
// توقيت بيحصل فجرًا، فالظهر بيدّي إزاحة اليوم الصحيحة.
function cairoDayBoundsUTC(dateStr) {
  const offMin = cairoOffsetMinutes(new Date(`${dateStr}T12:00:00.000Z`));
  return {
    start: new Date(Date.parse(`${dateStr}T00:00:00.000Z`) - offMin * 60000).toISOString(),
    end:   new Date(Date.parse(`${dateStr}T23:59:59.999Z`) - offMin * 60000).toISOString(),
  };
}

// ─── §HELPERS::clampInt ───
// أي رقم جاي من الـ query string بيعدّي من هنا. `parseInt` لوحدها بترجّع NaN
// على مدخل مش رقم، وNaN بيعدّي Math.min/Math.max من غير ما يتغيّر.
function clampInt(raw, fallback, min, max) {
  const n = parseInt(raw, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(n, min), max);
}

// ─── §HELPERS::secretFingerprint ───
async function secretFingerprint(secret) {
  if (!secret) return null;
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return [...new Uint8Array(buf)].slice(0, 4).map(b => b.toString(16).padStart(2, '0')).join('');
}

// ─── §HELPERS::normPhone ───
// مفتاح **مقارنة** فقط — مش القيمة اللي بتتبعت. بيرجّع الأرقام المجرّدة عشان
// "01009619555" و"+201033337575" مايتحسبوش رقمين مختلفين فنبعت نفس الرقم في
// `phone` و`secondPhone`.
const normPhone = p => String(p || '').replace(/\D/g, '').replace(/^20/, '').replace(/^0/, '');

// ─── §HELPERS::wirePhone ───
// 🔴 دي القيمة اللي **بتتبعت فعلًا**. المتجر فيه **تلات** أشكال مقيسة:
//    `01…` · `+201…` · و`+20 12 71043044` **بمسافات** (`#53849`, 10-09-2026).
//    تمرير الحقل الخام كان بيحط نص فيه مسافات في `receiver.phone`.
//    الناتج دايمًا الشكل المحلي `01…`.
//    (`shopify-graphql-helper` §2.1 — الحقول الإلزامية لأي رفع شحن.)
const wirePhone = p => { const d = normPhone(p); return d ? '0' + d : ''; };

// ─── §HELPERS::text ───
const cleanText = v => String(v ?? '').trim();

function chunks(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

// ─── §HELPERS::nowToSecond ───
// بتقص للثانية الكاملة عشان القيمة اللي تتكتب دلوقتي وتتقرا بعدين تتقارن
// بالتساوي حتى لو شوبيفاي رمت الكسور من `date_time`.
function nowToSecond() {
  return new Date(Math.floor(Date.now() / 1000) * 1000).toISOString();
}

function isShopifyCostError(err) {
  return /cost|exceeds the single query max cost limit|maximum cost/i.test(err?.message || String(err));
}

// ─── §HELPERS::job ───
// الوضع بييجي من العميل — قايمة **مقفولة**، وأي قيمة بره القايمة بتوقف النداء
// برسالة، مش بترجع لـ s1 في صمت (رجوع صامت هنا معناه شحنة بالنوع الغلط).
function getJob(raw, { allow = ALL_JOBS } = {}) {
  const jt = cleanText(raw) || JOB_S1;
  if (!allow.has(jt)) {
    const err = new Error(`نوع العملية غير صحيح (${jt || '—'}) — استخدم s1 أو return أو exchange`);
    err.status = 400;
    throw err;
  }
  const isRE = RE_JOBS.has(jt);
  return {
    jobType:        jt,
    isRE,
    bostaType:      BOSTA_TYPE_BY_JOB[jt],
    tool:           isRE ? TOOL_NAME_RE : TOOL_NAME,
    tag:            UPLOAD_TAG_BY_JOB[jt],
    trackingMf:     MF_TRACKING_BY_JOB[jt],
    uploadedType:   LOG_TYPE_BY_JOB[jt],
    uploadFailType: UPLOAD_FAILED_BY_JOB[jt],
    writeFailType:  WRITE_FAILED_BY_JOB[jt],
    expectedStatus: isRE ? S2_STATUS_BY_JOB[jt] : null,
    nextStatus:     isRE ? S2_NEXT_BY_JOB[jt]   : null,
    // 🔴 الحالة اللي بتتكتب **وقت الرفع** — استرجاع فقط، والباقي `null`.
    //    مصدر واحد: الكتابة والسجل وصف `metafields_change` كلهم بيقروا منه،
    //    فمستحيل تتكتب الحالة من غير ما السجل يشوفها (أو العكس).
    uploadStatus:   isRE ? (S2_UPLOAD_STATUS_BY_JOB[jt] || null) : null,
    exportType:     jt === JOB_EXCHANGE ? 'export_exchange' : jt === JOB_RETURN ? 'export_return' : null,
    confirmType:    jt === JOB_EXCHANGE ? 'confirm_exchange' : jt === JOB_RETURN ? 'confirm_return' : null,
    label:          jt === JOB_RETURN ? 'استرجاع' : jt === JOB_EXCHANGE ? 'استبدال' : 'شحن',
  };
}

// ─── §HELPERS::normText ───
// تطبيع نص عربي/إنجليزي للمطابقة: تشكيل، ألف/ياء/تاء مربوطة، ترقيم، مسافات.
function normText(s) {
  return String(s || '')
    .replace(/[ً-ْٰـ]/g, '')   // تشكيل + تطويل
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[ؤئ]/g, 'ء')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .toLowerCase();
}

// ══════════════════════════════════════════════════════════════
// §SHARED — copy verbatim — never modify
// ══════════════════════════════════════════════════════════════

/**
 * Verify employee and return display_name if correct.
 */
async function verifyEmployee(db, username, pin) {
  const row = await db.prepare(
    'SELECT display_name, is_active FROM employees WHERE username = ? AND pin = ?'
  ).bind(username, pin).first();

  if (!row) return null;

  if (!row.is_active) {
    throw new Error('الحساب موقوف — تواصل مع المسؤول');
  }

  db.prepare('UPDATE employees SET last_login = ? WHERE username = ?')
    .bind(new Date().toISOString(), username)
    .run()
    .catch(() => {});

  return row.display_name;
}

async function checkEmployee(db, username) {
  const row = await db.prepare(
    'SELECT is_active, pin FROM employees WHERE username = ?'
  ).bind(username).first();

  if (!row) return { exists: false, hasPin: false, isActive: false };
  return {
    exists:   true,
    hasPin:   !!row.pin,
    isActive: !!row.is_active,
  };
}

async function registerPin(db, username, pin) {
  const row = await db.prepare(
    'SELECT pin, is_active FROM employees WHERE username = ?'
  ).bind(username).first();

  if (!row)           throw new Error('اسم المستخدم غير موجود');
  if (!row.is_active) throw new Error('الحساب موقوف — تواصل مع المسؤول');
  if (row.pin)        throw new Error('هذا المستخدم مسجّل بالفعل — تواصل مع المسؤول لإعادة الضبط');

  await db.prepare('UPDATE employees SET pin = ? WHERE username = ?')
    .bind(pin, username)
    .run();

  return true;
}

// ════════════════════════════════════════════════════════════
// §LOG-REG — الحارس الديناميكي لقيم اللوج (الطبقة ٥)
// ════════════════════════════════════════════════════════════
// من `log-values.json` جنب الملف ده — بيتحدّث معاه في نفس الـ commit.
// مفتاحه الزوج (tool, type) مش `type` لوحده: الأداة دي بتكتب تحت تلات
// أسماء `tool` (نفسها · `bosta_exchange_export` التاريخية · السجل المشترك
// `metafields_change`)، وقيمة صح تحت `tool` غلط بتولّد تنبيه كاذب.
// ⛔ مفيش رفض كتابة أبدًا هنا — قيمة مش مسجّلة بتتكتب عادي + تعليم
// `extra._unregistered = true` + تنبيه في `log_value_alerts` بعد الكتابة.
const LOG_REGISTRY = {
  [TOOL_NAME]: new Set([
    'login', 'logout', 'uploaded', 'upload_failed', 'shopify_write_failed', 'skipped',
    's1_cancelled', 's1_marks_cleared',
  ]),
  [TOOL_NAME_RE]: new Set([
    'login', 'logout', 'cycle_block', 're_cancelled', 're_marks_cleared',
    'upload_re_return', 'upload_re_exchange', 're_upload_failed', 're_shopify_write_failed',
    'export_return', 'export_exchange', 'confirm_return', 'confirm_exchange',
  ]),
  metafields_change: new Set(['update']),
};

const isRegisteredLogValue = (tool, type) => !!LOG_REGISTRY[tool]?.has(type);

// UPSERT على (source_tool, tool, type) — صف واحد لكل قيمة، hits بيعدّ.
// الحدث الكامل مش بيضيع: الصف الأصلي موجود في logs وعليه _unregistered،
// والجدول ده فهرس مش سجل تاني — عشان كده dedupe مش صف لكل حدث.
const LOG_ALERT_SQL = `
  INSERT INTO log_value_alerts
    (source_tool, tool, type, first_seen, last_seen, hits,
     worker_version, sample_order_name, sample_employee, sample_notes)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(source_tool, tool, type) DO UPDATE SET
    last_seen         = excluded.last_seen,
    hits              = log_value_alerts.hits + excluded.hits,
    worker_version    = excluded.worker_version,
    sample_order_name = excluded.sample_order_name,
    sample_employee   = excluded.sample_employee,
    sample_notes      = excluded.sample_notes,
    status            = CASE WHEN log_value_alerts.status = 'ignored'
                             THEN 'ignored' ELSE 'open' END
`;

// فشل التنبيه ممنوع يأثر على أي حاجة — try/catch صامت. بتجمّع التكرار
// جوّه نفس الدفعة في صف واحد (hits) قبل ما تكتب.
async function noteUnregisteredLogValues(db, entries) {
  const byPair = new Map();
  for (const e of entries) {
    const key = `${e.tool}\u0000${e.type}`;
    const acc = byPair.get(key);
    if (acc) { acc.hits++; continue; }
    byPair.set(key, { entry: e, hits: 1 });
  }
  const now = new Date().toISOString();
  for (const { entry, hits } of byPair.values()) {
    try {
      await db.prepare(LOG_ALERT_SQL).bind(
        TOOL_NAME, entry.tool ?? '(بدون tool)', entry.type ?? '(بدون type)',
        now, now, hits, WORKER_VERSION ?? null,
        entry.orderName ?? null, entry.employee ?? null,
        entry.notes ? String(entry.notes).slice(0, 200) : null,
      ).run();
    } catch (e) { /* متعمّد: التنبيه فهرس، وفشله أهون من تعطيل الأداة */ }
  }
}

// ⚠️ `writeLog` أصلها من §SHARED — الحارس ده الاستثناء الوحيد المتعمّد على
// «copy verbatim» (`worker-builder` Step 7-ج بيتطلب الحقن هنا بالحرف).
async function writeLog(db, entry) {
  const unregistered = !isRegisteredLogValue(entry.tool, entry.type);
  const extra = withViaExtra(db, unregistered
    ? { ...(entry.extra || {}), _unregistered: true }
    : entry.extra);

  await db.prepare(`
    INSERT INTO logs
      (timestamp, tool, type, employee, order_id, order_name,
       sku, product_title, delta, value_before, value_after, notes, extra)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    entry.timestamp    ?? new Date().toISOString(),
    entry.tool,
    entry.type,
    entry.employee     ?? null,
    entry.orderId      ?? null,
    entry.orderName    ?? null,
    entry.sku          ?? null,
    entry.productTitle ?? null,
    entry.delta        ?? null,
    entry.valueBefore  ?? null,
    entry.valueAfter   ?? null,
    entry.notes        ?? null,
    extra ? JSON.stringify(extra) : null
  ).run();

  if (unregistered) await noteUnregisteredLogValues(db, [entry]);
}

// إضافة خاصة بالأداة دي (مش من §SHARED) — بتلمّ صفوف بشكل `writeLog` في نداء
// `batch()` واحد. الرفع بيكتب صف لكل أوردر، و٢٥ نداء منفصل على D1 جوّه نفس
// الطلب بيقرّب من سقف الـ subrequests بتاع Cloudflare.
// 🔴 تنبيه القيم الغير مسجّلة (Step 7-ج) بيتبعت **مرة واحدة بعد اللوب كله**
//    بقايمة الصفوف المعلّمة عبر كل الـ chunks — مش جوّه اللوب، ومش تنبيه لكل صف.
async function writeLogsBatch(db, entries) {
  if (!Array.isArray(entries) || !entries.length) return;
  const unregisteredEntries = [];
  for (const group of chunks(entries, 40)) {
    await db.batch(group.map((entry) => {
      const unregistered = !isRegisteredLogValue(entry.tool, entry.type);
      if (unregistered) unregisteredEntries.push(entry);
      const extra = withViaExtra(db, unregistered
        ? { ...(entry.extra || {}), _unregistered: true }
        : entry.extra);
      return db.prepare(`
        INSERT INTO logs
          (timestamp, tool, type, employee, order_id, order_name,
           sku, product_title, delta, value_before, value_after, notes, extra)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        entry.timestamp    ?? new Date().toISOString(),
        entry.tool,
        entry.type,
        entry.employee     ?? null,
        entry.orderId      ?? null,
        entry.orderName    ?? null,
        entry.sku          ?? null,
        entry.productTitle ?? null,
        entry.delta        ?? null,
        entry.valueBefore  ?? null,
        entry.valueAfter   ?? null,
        entry.notes        ?? null,
        extra ? JSON.stringify(extra) : null,
      );
    }));
  }
  if (unregisteredEntries.length) await noteUnregisteredLogValues(db, unregisteredEntries);
}

const LOG_EXPORT_MAX = 2000;   // سقف التصدير — بيرجع للواجهة كـ `cap`

function buildLogFilterSQL(select, {
  tool      = null,  tools     = null,
  employee  = null, employees = null,
  type      = null, types     = null,
  search    = null,
  dateFrom  = null, dateTo    = null,
} = {}) {
  let sql = `${select} FROM logs WHERE type NOT IN ('login','logout')`;
  const b = [];

  // 🔴 الأداة بتكتب تحت **قيمتين** `tool` (الدمج — اختيار «أ» في MERGE-BRIEF §٥)،
  //    فتاب السجل لازم يقرا الاتنين. فلتر على قيمة واحدة هنا كان معناه إن
  //    الموظف يشوف نص تاريخه فقط، والنص التاني يبان كأنه ما حصلش.
  const tls  = Array.isArray(tools) && tools.length ? tools : (tool ? [tool] : []);
  const emps = Array.isArray(employees) && employees.length ? employees : (employee ? [employee] : []);
  const typs = Array.isArray(types)     && types.length     ? types     : (type     ? [type]     : []);

  if (tls.length) {
    sql += ` AND tool IN (${tls.map(() => '?').join(',')})`; b.push(...tls);
  }
  if (emps.length) {
    sql += ` AND employee IN (${emps.map(() => '?').join(',')})`; b.push(...emps);
  }
  if (typs.length) {
    sql += ` AND type IN (${typs.map(() => '?').join(',')})`; b.push(...typs);
  }
  if (search) {
    sql += ' AND (order_name LIKE ? OR notes LIKE ?)';
    b.push(`%${search}%`, `%${search}%`);
  }
  // 🔴 الفلتر بيتحوّل لحدود UTC بتاعة **اليوم التقويمي بالقاهرة**، مش
  //    `substr(timestamp,1,10)`. الصفوف متخزّنة UTC، والموظف بيفكّر بتوقيت
  //    القاهرة: رفع الساعة ١:٣٠ بالقاهرة متسجّل ٢٢:٣٠ أو ٢٣:٣٠ UTC **اليوم
  //    اللي فات**، فالمقارنة النصّية كانت بتشيله من فلتر «اليوم» — والصف ده هو
  //    الأثر الوحيد على إن الشحنة اتعملت.
  if (dateFrom) { sql += ' AND timestamp >= ?'; b.push(cairoDayBoundsUTC(dateFrom).start); }
  if (dateTo)   { sql += ' AND timestamp <= ?'; b.push(cairoDayBoundsUTC(dateTo).end); }

  return { sql, b };
}

// ⚠️ قائمة **مقفولة** — القيمة جاية من العميل وبتتلزق في نص SQL مباشرةً
//    (ORDER BY مابيقبلش bind). أي قيمة بره القايمة بترجع للافتراضي بدون خطأ.
// ⚠️ المفاتيح لازم تطابق `data-sort-key` في الواجهة **حرفيًا** — مفتاح مش في
//    القايمة بيرجع للافتراضي في صمت، فالعمود يبان إنه اترتّب وهو مااترتّبش.
// 🔴 `Map` مش object literal: البحث في object بيمشي على سلسلة الـ prototype،
//    فـ`sortBy=constructor` كان بيرجّع دالة `Object` وتتلزق في نص SQL →
//    خطأ من D1 و500 — بالظبط عكس «بترجع للافتراضي بدون خطأ» المكتوب فوق.
//    نفس الكلام على `toString` · `valueOf` · `__proto__` · `hasOwnProperty`.
const LOG_SORT_COLUMNS = new Map([
  ['date', 'timestamp'], ['time', 'timestamp'], ['employee', 'employee'],
  ['orderName', 'order_name'], ['type', 'type'],
  ['result', `json_extract(extra, '$.result')`],
]);

function orderByClause(sortBy, sortDir) {
  const col = LOG_SORT_COLUMNS.get(String(sortBy || '')) || 'timestamp';
  const dir = String(sortDir || '').toLowerCase() === 'asc' ? 'ASC' : 'DESC';
  // 🔴 كاسر تعادل إلزامي: من غيره صفوف نفس القيمة بترتيب عشوائي بين الصفحات،
  //    والصف الواحد ممكن يظهر في صفحتين **أو مايظهرش خالص**.
  return col === 'timestamp' ? ` ORDER BY timestamp ${dir}`
                             : ` ORDER BY ${col} ${dir}, timestamp DESC`;
}

async function getLogs(db, { limit = 100, offset = 0, sortBy = null, sortDir = null, ...filters } = {}) {
  const { sql, b } = buildLogFilterSQL('SELECT *', filters);
  const q = sql + orderByClause(sortBy, sortDir) + ' LIMIT ? OFFSET ?';
  return (await db.prepare(q)
    .bind(...b, Math.min(limit, 100), Math.max(offset, 0)).all()).results;
}

async function getLogsCount(db, filters = {}) {
  const { sql, b } = buildLogFilterSQL('SELECT COUNT(*) as total', filters);
  const row = await db.prepare(sql).bind(...b).first();
  return row?.total ?? 0;
}

async function getLogsExport(db, filters = {}) {
  const { sql, b } = buildLogFilterSQL('SELECT *', filters);
  // ⚠️ التصدير والعدّ **بيتجاهلوا الترتيب عن قصد** — العدّ مالوش ترتيب،
  //    والتصدير بياخد ترتيب السيرفر الافتراضي. تمرير sortBy/sortDir ليهم بيفتح
  //    باب اختلاف مصدر الباراميترات بين النداءات = تصدير مش مطابق للشاشة.
  const q = sql + ' ORDER BY timestamp DESC LIMIT ?';
  return (await db.prepare(q).bind(...b, LOG_EXPORT_MAX).all()).results;
}

function logParamsFrom(url, tools) {
  const csv = (k) => (url.searchParams.get(k) || '')
    .split(',').map(s => s.trim()).filter(Boolean);
  const employees = csv('employees'), types = csv('types');
  return {
    tools: Array.isArray(tools) ? tools : [tools],
    employees: employees.length ? employees : null,
    employee:  url.searchParams.get('employee') || null,
    types:     types.length ? types : null,
    type:      url.searchParams.get('type')     || null,
    search:    url.searchParams.get('search')   || null,
    dateFrom:  url.searchParams.get('dateFrom') || null,
    dateTo:    url.searchParams.get('dateTo')   || null,
  };
}

// ─── §SHARED::findExportDuplicateStats — مسار الإكسيل ───
// مفتاح التكرار = اسم الأوردر + **اسم الدورة** (v5.3.0 — قرار أحمد). المفتاح
// بالاسم لوحده كان بيقفل أوردر بدورة تانية **شرعية** كـ«مكرر»، فـ`allowRepeat`
// بقى بيتستخدم روتيني والحماية فقدت معناها.
//
// ⚠️ الصفوف القديمة (قبل v5.3.0، مالهاش `cycleName` في `extra`) لا بتتلغي ولا
// بتتحسب على عماها: بتتطابق مع الدورة الحالية **فقط** لو `timestamp >=
// cycle.createdAt` — تصدير حصل قبل ما الدورة توجد مستحيل يكون تصدير ليها.
// مفيش migration.
async function findExportDuplicateStats(db, orders) {
  const byName = new Map();
  for (const order of orders || []) {
    const name = cleanText(order?.name);
    if (!name || byName.has(name)) continue;
    byName.set(name, {
      name,
      cycleName: cleanText(order?.cycleName) || null,
      cycleCreatedAt: cleanText(order?.cycleCreatedAt) || null,
    });
  }
  if (!byName.size) return {};

  const out = {};
  const exportTypePlaceholders = EXPORT_TYPES.map(() => '?').join(',');

  // ٢٠ أوردر لكل استعلام بتخلي عدد الباراميترات تحت سقف D1 بمسافة مريحة
  // (على الأكثر 20 × 3 + 1 + EXPORT_TYPES).
  for (const group of chunks([...byName.values()], 20)) {
    const clauses = [];
    const params = [];

    for (const order of group) {
      if (order.cycleName && order.cycleCreatedAt) {
        clauses.push(`(order_name = ? AND (
          json_extract(extra, '$.cycleName') = ?
          OR (json_extract(extra, '$.cycleName') IS NULL AND timestamp >= ?)
        ))`);
        params.push(order.name, order.cycleName, order.cycleCreatedAt);
      } else {
        // مفيش هوية دورة في الـ payload — نرجع لسلوك ما قبل v5.3.0 بدل ما
        // نقول «ما اتصدّرش قبل كده» في صمت.
        clauses.push('(order_name = ?)');
        params.push(order.name);
      }
    }

    const sql = `
      SELECT order_name, COUNT(*) AS export_count, MAX(timestamp) AS last_export_at
      FROM logs
      WHERE tool = ?
        AND type IN (${exportTypePlaceholders})
        AND (${clauses.join(' OR ')})
      GROUP BY order_name
      ORDER BY last_export_at DESC
    `;

    // ⚠️ `TOOL_NAME_RE` مش `TOOL_NAME` — صفوف التصدير التاريخية (٨٠ صف
    //    `export_exchange`) كلها تحت القيمة دي، وقراءتها من القيمة التانية كانت
    //    هتقول «مفيش تكرار» على أوردر اتصدّر امبارح.
    const rows = (await db.prepare(sql).bind(TOOL_NAME_RE, ...EXPORT_TYPES, ...params).all()).results || [];
    for (const row of rows) {
      if (!row.order_name) continue;
      out[row.order_name] = {
        orderName: row.order_name,
        cycleName: byName.get(row.order_name)?.cycleName || null,
        exportCount: Number(row.export_count || 0),
        lastExportAt: row.last_export_at || null,
      };
    }
  }

  return out;
}

// ─── §SHARED::AUTH_APPS ───
// قايمة بيضاء مقفولة — appId جاي من العميل وجدول logs مشترك بين كل أدوات الستاك.
// ⚠️ الأداة التانية لسه شغّالة بالتوازي أثناء التصفية (MERGE-BRIEF §٨)، فالـ
//    `appId` بتاعها لازم يفضل مقبول — وإلا صفوف الدخول بتاعتها تروح تحت اسم
//    الأداة دي وتاريخ الدخول يتلغبط في نص التصفية.
const AUTH_APPS = new Set([TOOL_NAME, TOOL_NAME_RE]);
function resolveAuthTool(appId) { return AUTH_APPS.has(appId) ? appId : TOOL_NAME; }

// ══════════════════════════════════════════════════════════════
// §SHOPIFY
// ══════════════════════════════════════════════════════════════
// ─── §SHOPIFY::getAccessToken — retry + backoff (worker-builder Step 5A ⑯ ②) ───
// ⚠️ التوكن مشترك بين كل Workers الستاك (نفس الـ Custom App) — ومعاه نفس ميزانية
//    تكلفة GraphQL. فشل OAuth عابر هنا كان بيتحوّل فورًا لفشل كامل في الهب اللي
//    بيحمّل أكتر من Worker بالتوازي. نفس انضباط `shopifyGQL`: ٣ محاولات، تصاعدي.
const OAUTH_MAX_ATTEMPTS = 3;

async function getAccessToken(env) {
  let lastErr = null;
  for (let attempt = 1; attempt <= OAUTH_MAX_ATTEMPTS; attempt++) {
    try {
      const resp = await fetch(
        `https://${env.SHOP_DOMAIN}/admin/oauth/access_token`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            client_id:     env.CLIENT_ID,
            client_secret: env.CLIENT_SECRET,
            grant_type:    'client_credentials',
          }),
        }
      );
      if (!resp.ok) {
        const retriable = resp.status === 429 || resp.status >= 500;
        lastErr = new Error(`OAuth failed: ${resp.status}`);
        if (retriable && attempt < OAUTH_MAX_ATTEMPTS) { await sleep(700 * attempt); continue; }
        throw lastErr;
      }
      const data = await resp.json();
      if (!data.access_token) throw new Error('No access_token in response');
      return data.access_token;
    } catch (e) {
      lastErr = e;
      if (attempt < OAUTH_MAX_ATTEMPTS) { await sleep(400 * attempt); continue; }
      throw lastErr;
    }
  }
  throw lastErr || new Error('OAuth: فشل غير معروف');
}

// ─── §SHOPIFY::shopifyGQL — العقد الإلزامي، منسوخة كما هي ───
// أي فشل بيترمي. مفيش رد بيعدّي وهو فاشل:
//   ① فشل شبكة  ② HTTP status  ③ رد مش JSON  ④ data.errors  ⑤ data فاضية
// ④ هو الخطير: ميوتيشن مترفوضة على مستوى الحقل بترجّع {"errors":[…],"data":null}
// والـ userErrors بتبقى [] لأن مفيش payload أصلاً — كود بيفحص userErrors فقط بيقرا ده نجاح.
// ⚠️ تكلفة الاستعلام — الرصيد المتبقي (`throttleStatus`) و«النداء ده كلّف كام»
//    (`actualQueryCost`) رقمان مختلفان، و`diag` بيعرض الاتنين (worker-builder Step 5A ⑮).
//    للقياس بس — صفر اعتماد من الواجهة عليهم. `costLog` اختياري.
let _lastThrottle = null, _lastQueryCost = null;

async function shopifyGQL(env, token, query, variables = {}, opName = 'shopify', costLog = null) {
  const MAX_ATTEMPTS = 3;
  let lastErr = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    let resp, text;
    try {
      resp = await fetch(`https://${env.SHOP_DOMAIN}/admin/api/${API_VERSION}/graphql.json`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': token },
        body:    JSON.stringify({ query, variables }),
      });
      text = await resp.text();
    } catch (e) {
      lastErr = new Error(`${opName}: فشل الاتصال بشوبيفاي — ${e.message}`);
      if (attempt < MAX_ATTEMPTS) { await sleep(400 * attempt); continue; }
      throw lastErr;
    }

    if (!resp.ok) {
      const retriable = resp.status === 429 || resp.status >= 500;
      lastErr = new Error(`${opName}: شوبيفاي ردّت HTTP ${resp.status} — ${text.slice(0, 180)}`);
      if (retriable && attempt < MAX_ATTEMPTS) { await sleep(700 * attempt); continue; }
      throw lastErr;
    }

    let data;
    try { data = JSON.parse(text); }
    catch { throw new Error(`${opName}: رد شوبيفاي مش JSON صالح — ${text.slice(0, 180)}`); }

    if (Array.isArray(data.errors) && data.errors.length) {
      const codes = data.errors.map(e => e?.extensions?.code).filter(Boolean);
      lastErr = new Error(
        `${opName}: ${data.errors.map(e => e.message).join(' | ')}` +
        (codes.length ? ` [${codes.join(',')}]` : '')
      );
      if (codes.includes('THROTTLED') && attempt < MAX_ATTEMPTS) {
        await sleep(1200 * attempt); continue;
      }
      throw lastErr;
    }

    if (!data.data) throw new Error(`${opName}: رد شوبيفاي بدون data — ${text.slice(0, 180)}`);
    // الإصدار اللي شوبيفاي نفّذت بيه فعلًا — بيختلف عن المطلوب لما المطلوب دعمه يخلص (fall forward).
    data.apiVersionServed = resp.headers?.get?.('X-Shopify-API-Version') || null;
    if (data.extensions?.cost) {
      const c = data.extensions.cost;
      if (c.throttleStatus) _lastThrottle = c.throttleStatus;
      _lastQueryCost = { op: opName, requested: c.requestedQueryCost ?? null, actual: c.actualQueryCost ?? null };
      if (costLog) costLog.push({ op: opName, requested: c.requestedQueryCost ?? null, actual: c.actualQueryCost ?? null });
    }
    return data;
  }
  throw lastErr || new Error(`${opName}: فشل غير معروف`);
}

// ─── §SHOPIFY::orderFields ───
const ORDER_FIELDS = `
  id
  legacyResourceId
  name
  createdAt
  note
  phone
  tags
  displayFinancialStatus
  displayFulfillmentStatus
  totalOutstandingSet      { presentmentMoney { amount currencyCode } }
  currentSubtotalPriceSet  { presentmentMoney { amount currencyCode } }
  shippingAddress { name firstName lastName phone company address1 address2 city province provinceCode countryCodeV2 zip }
  mfStatus:   metafield(namespace: "custom", key: "manual_status")         { value }
  mfZone:     metafield(namespace: "custom", key: "zone")                  { value }
  mfCourier:  metafield(namespace: "custom", key: "courier")                  { value }
  mfTrackS1:  metafield(namespace: "custom", key: "bosta_tracking_number_s1") { value }
  # ⚠️ الميتافيلد القديم — مابيتكتبش من v2.0.0، لكن لسه بيتقرا: الـ ٣٥٦ شحنة اللي
  #    اترفعت قبل الدمج رقمها عايش هنا، وبدون قراءته كلها هتبان «مش مرفوعة».
  mfTrackOld: metafield(namespace: "custom", key: "bosta_tracking_number")    { value }
  lineItems(first: ${LINE_ITEMS}) {
    nodes { currentQuantity sku title variantTitle }
  }
`;

// ─── §SHOPIFY::previousTrackingS1 ───
// 🔴 الجديد **الأول**، والقديم fallback. الترتيب ده مقصود: أوردر اترفع تاني بعد
//    الدمج بيبقى عنده الاتنين، والقيمة الصح هي الجديدة. عكس الترتيب كان بيعرض
//    رقم شحنة قديمة ملغية على أوردر شحنته الحالية شغّالة.
function previousTrackingS1(order) {
  return cleanText(order?.mfTrackS1?.value) || cleanText(order?.mfTrackOld?.value) || null;
}

// ─── §SHOPIFY::buildOrdersQuery ───
// 🔴 القيم حرفية: Other_Regions بـ _ ، و "Confirmed + Edit" بمسافات حوالين الـ +
//    و metafields. بنقطة مش نقطتين — النقطتين بتتحوّل بصمت لبحث نصي كامل.
function ordersQueryString() {
  return `metafields.custom.zone:'${ZONE_VALUE}' AND created_at:>=${START_DATE} ` +
         `AND (metafields.custom.manual_status:'${S1_CONFIRMED}' ` +
         `OR metafields.custom.manual_status:'${S1_CONFIRMED_EDIT}')`;
}
function ordersQuerySingle(status) {
  return `metafields.custom.zone:'${ZONE_VALUE}' AND created_at:>=${START_DATE} ` +
         `AND metafields.custom.manual_status:'${status}'`;
}

// ─── §SHOPIFY::fetchEligibleOrders ───
// الترقيم تسلسلي — أقصى صفحة 250، مفيش جلب متوازي.
async function fetchEligibleOrders(env, token) {
  const QUERY = `
    query EligibleOrders($cursor: String, $q: String!) {
      orders(first: ${ORDERS_PAGE}, after: $cursor, query: $q, sortKey: CREATED_AT, reverse: true) {
        pageInfo { hasNextPage endCursor }
        nodes { ${ORDER_FIELDS} }
      }
    }
  `;
  const q = ordersQueryString();
  const out = [];
  let cursor = null, hasNext = true, pages = 0;

  while (hasNext && pages < MAX_PAGES) {
    const data = await shopifyGQL(env, token, QUERY, { cursor, q }, 'fetchEligibleOrders');
    const conn = data.data?.orders;
    if (!conn) throw new Error('fetchEligibleOrders: شوبيفاي ردّت من غير orders');
    out.push(...(conn.nodes || []));
    hasNext = !!conn.pageInfo?.hasNextPage;
    cursor  = conn.pageInfo?.endCursor || null;
    pages++;
  }
  // الوصول للسقف مش حالة طبيعية — بيترجع للواجهة كتحذير بدل ما القايمة تبان كاملة وهي ناقصة
  return { orders: out, truncated: hasNext, pages };
}

// ─── §SHOPIFY::fetchOrdersByGid ───
async function fetchOrdersByGid(env, token, gids) {
  if (!gids.length) return [];
  const QUERY = `query OrdersByGid($ids: [ID!]!) { nodes(ids: $ids) { ... on Order { ${ORDER_FIELDS} } } }`;
  const out = [];
  for (let i = 0; i < gids.length; i += ORDERS_PAGE) {
    const data = await shopifyGQL(env, token, QUERY, { ids: gids.slice(i, i + ORDERS_PAGE) }, 'fetchOrdersByGid');
    out.push(...(data.data?.nodes || []).filter(Boolean));
  }
  return out;
}

// ─── §SHOPIFY::filterGuard ───
// حارس وقت التشغيل بدل اختبار يدوي مرة واحدة (SPEC §٣.٤).
// 'Confirmed + Edit' فيه مسافة و + مع بعض، والاتنين اتأكدوا منفصلين فقط.
// لو a + b !== combined فالفلتر مش متسق — الواجهة بتعرض بانر أحمر وبتفضل شغالة.
async function filterGuard(env, token) {
  const Q = `query CountOrders($q: String!) { ordersCount(query: $q, limit: 10000) { count precision } }`;
  try {
    const [c, a, b] = await Promise.all([
      shopifyGQL(env, token, Q, { q: ordersQueryString() },              'guardCombined'),
      shopifyGQL(env, token, Q, { q: ordersQuerySingle(S1_CONFIRMED) },  'guardConfirmed'),
      shopifyGQL(env, token, Q, { q: ordersQuerySingle(S1_CONFIRMED_EDIT) }, 'guardConfirmedEdit'),
    ]);
    const combined = c.data?.ordersCount?.count ?? null;
    const only     = a.data?.ordersCount?.count ?? null;
    const edit     = b.data?.ordersCount?.count ?? null;
    if (combined == null || only == null || edit == null) {
      return { checked: false, reason: 'ordersCount رجّع قيمة فاضية' };
    }
    return { checked: true, consistent: (only + edit) === combined, combined, confirmed: only, confirmedEdit: edit };
  } catch (e) {
    // الحارس استشاري — فشله مايوقفش الأداة، لكن بيتعرض
    return { checked: false, reason: e.message };
  }
}

// ─── §SHOPIFY::clearUploadMarks ───
// مسح التاج والميتافيلد — مشترك بين `clear_upload_marks` وإعادة الرفع (v2.38.0).
async function clearUploadMarksOnShopify(env, token, gid, job) {
  let tagCleared = false, tagError = null;
  try {
    const MUT_TAG = `
      mutation RemoveTag($id: ID!, $tags: [String!]!) {
        tagsRemove(id: $id, tags: $tags) { node { id } userErrors { field message } }
      }
    `;
    const tagData = await shopifyGQL(env, token, MUT_TAG, { id: gid, tags: [job.tag] }, 'tagsRemove');
    const tagRes  = tagData.data?.tagsRemove;
    const tagErrs = tagRes?.userErrors || [];
    if (tagErrs.length) throw new Error(tagErrs.map(e => e.message).join(' | '));
    if (!tagRes?.node?.id) throw new Error('شوبيفاي ما أكدتش مسح التاج');
    tagCleared = true;
  } catch (e) { tagError = e.message; }

  // ⚠️ ميوتيشن منفصلة عمدًا عن أي `metafieldsSet` — مسح ممنوع يتحط
  // `value: ''` جوّه نداء بيكتب قيم حقيقية (`shopify-graphql-helper`
  // Step 6): بند مرفوض واحد بيسقّط النداء كله.
  let mfCleared = false, mfError = null;
  try {
    const MUT_MF = `
      mutation DeleteMf($metafields: [MetafieldIdentifierInput!]!) {
        metafieldsDelete(metafields: $metafields) {
          deletedMetafields { key namespace ownerId }
          userErrors { field message }
        }
      }
    `;
    const mfData = await shopifyGQL(env, token, MUT_MF, {
      metafields: [{ ownerId: gid, namespace: 'custom', key: job.trackingMf.key }],
    }, 'metafieldsDelete');
    const mfRes  = mfData.data?.metafieldsDelete;
    const mfErrs = mfRes?.userErrors || [];
    if (mfErrs.length) throw new Error(mfErrs.map(e => e.message).join(' | '));
    const deleted = mfRes?.deletedMetafields || [];
    const confirmed = deleted.some(d => d.key === job.trackingMf.key && d.ownerId === gid);
    if (!confirmed) throw new Error(`شوبيفاي ما أكدتش مسح custom.${job.trackingMf.key}`);
    mfCleared = true;
  } catch (e) { mfError = e.message; }
  return { tagCleared, tagError, mfCleared, mfError };
}

// ─── §SHOPIFY::writeBackToShopify ───
// بعد كل نجاح رفع فقط — الشحنة **موجودة عند بوسطة** لما الدالة دي بتتنده، فأي
// فشل هنا `warning` مش `error` (اللي بينده بيتعامل مع الرمي).
//
// 🔴 الميتافيلد نوعه `number_integer` — `metafieldsSet` بيطلب تطابق النوع بالحرف
//    مع التعريف الحي، واختلافه بيسقّط **النداء كله** بما فيه أي ميتافيلد تاني في
//    نفس النداء. عشان كده بنتحقق `/^\d+$/` قبل الكتابة وبنسقّط الحقل لوحده.
//
// 🔴 الفرق بين النوعين (طلب أحمد، v2.0.0):
//    s1   → `custom.courier = Bosta` + `custom.bosta_tracking_number_s1` + تاج S1
//    R/E  → `custom.bosta_tracking_number_s2` + تاج S2 **فقط**. الكوريَر
//           **بيتتحقق منه** في حارس الدورات قبل الشحنة، ومابيتكتبش: شحنة استرجاع
//           بتسحب من عند العميل، فكتابة الكوريَر هنا معناها إننا بنعيّن مندوب
//           على أوردر مش بتاعنا بدل ما نتأكد إنه بتاعنا أصلًا.
// 🔴 **والاسترجاع بيكتب كمان `custom.status_2_r_e = In-Return`** (v2.3.0 · طلب
//    أحمد). بيتحط في **نفس** النداء بتاع رقم التتبع عن قصد: `metafieldsSet`
//    نداء واحد بيعدّي كله أو يقع كله، فمستحيل يطلع أوردر حالته اتحركت ورقم
//    تتبعه مش مكتوب — أو العكس، وهو اللي بيخلي الموظف يدوّر على شحنة مش
//    موجودة أو يعيد رفع شحنة موجودة بفلوس.
//    ⚠️ الاستبدال **مستثنى** (`job.uploadStatus === null`) — نقلته `Ready`
//    بتحصل عند الطباعة، وتقديمها من هنا بيكسر بوابة الطباعة.
async function writeBackToShopify(env, token, order, trackingNumber, actions, job) {
  const warnings = [];
  const tn = String(trackingNumber ?? '').trim();
  const numericTracking = /^\d+$/.test(tn);
  const trackMf = job.trackingMf;

  const metafields = [];
  if (!job.isRE) {
    metafields.push({
      ownerId: order.id, namespace: 'custom', key: MF_COURIER.key,
      type: MF_COURIER.type, value: COURIER_VALUE,
    });
  }
  if (numericTracking) {
    metafields.push({
      ownerId: order.id, namespace: 'custom', key: trackMf.key,
      type: trackMf.type, value: tn,     // metafieldsSet بياخد value نص دايمًا
    });
  } else {
    warnings.push(`رقم التتبع "${tn}" مش أرقام فقط — الميتافيلد نوعه ${trackMf.type} فما اتكتبش`);
  }
  // 🔴 حالة S2 — استرجاع فقط. `single_line_text_field` بقيمة من **قايمة
  //    الاختيارات** بتاعة التعريف الحي (`In-Return` حرفيًا) — حرف زيادة =
  //    رفض من شوبيفاي بيسقّط النداء كله بما فيه رقم التتبع.
  if (job.uploadStatus) {
    metafields.push({
      ownerId: order.id, namespace: 'custom', key: MF_S2_STATUS.key,
      type: MF_S2_STATUS.type, value: job.uploadStatus,
    });
  }

  if (metafields.length) {
    const MUT_MF = `
      mutation SetMf($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) {
          metafields { key value namespace owner { ... on Order { id } } }
          userErrors { field message }
        }
      }
    `;
    const mfData = await shopifyGQL(env, token, MUT_MF, { metafields }, 'metafieldsSet');
    const mfRes  = mfData.data?.metafieldsSet;
    const mfErrs = mfRes?.userErrors || [];
    if (mfErrs.length) throw new Error('metafieldsSet: ' + mfErrs.map(e => e.message).join(' | '));

    // ③ تأكيد الـ payload — `userErrors:[]` معناها «مفيش اعتراض» مش «اتنفّذت»
    const written = mfRes?.metafields || [];
    const byKey   = new Map(written.map(m => [m.key, m]));

    if (!job.isRE) {
      const courierOk = byKey.get(MF_COURIER.key)?.value === COURIER_VALUE
                     && byKey.get(MF_COURIER.key)?.owner?.id === order.id;
      if (!courierOk) throw new Error('metafieldsSet: شوبيفاي ما أكدتش كتابة custom.courier');
      actions.push(`كتابة custom.courier = ${COURIER_VALUE}`);
    }

    if (numericTracking) {
      if (byKey.get(trackMf.key)?.value !== tn) {
        throw new Error(`metafieldsSet: شوبيفاي ما أكدتش كتابة custom.${trackMf.key}`);
      }
      actions.push(`كتابة custom.${trackMf.key} = ${tn}`);
    }

    // ⚠️ نفس قاعدة ③: `userErrors:[]` معناها «مفيش اعتراض» مش «اتنفّذت». ومن
    //    غير التأكيد ده السجل بيكتب `valueAfter = In-Return` على نقلة ما حصلتش.
    if (job.uploadStatus) {
      if (byKey.get(MF_S2_STATUS.key)?.value !== job.uploadStatus) {
        throw new Error(`metafieldsSet: شوبيفاي ما أكدتش كتابة custom.${MF_S2_STATUS.key}`);
      }
      actions.push(`تحديث الحالة custom.${MF_S2_STATUS.key} = ${job.uploadStatus}`);
    }
  }

  // التاج — `tagsAdd` بيمنع التكرار تلقائيًا، والتاجات حساسة لحالة الحروف
  const MUT_TAG = `
    mutation AddTag($id: ID!, $tags: [String!]!) {
      tagsAdd(id: $id, tags: $tags) { node { id } userErrors { field message } }
    }
  `;
  const tagData = await shopifyGQL(env, token, MUT_TAG, { id: order.id, tags: [job.tag] }, 'tagsAdd');
  const tagRes  = tagData.data?.tagsAdd;
  const tagErrs = tagRes?.userErrors || [];
  if (tagErrs.length) throw new Error('tagsAdd: ' + tagErrs.map(e => e.message).join(' | '));
  if (!tagRes?.node?.id) throw new Error('tagsAdd: شوبيفاي ما أكدتش إضافة التاج');
  actions.push(`إضافة التاج ${job.tag}`);

  return warnings;
}

// ─── §SHOPIFY::syncShopifyProvince ───
// 🔴 (v2.20.0 · طلب أحمد 13-10-2026) لما الموظف يغيّر **محافظة بوسطة** يدويًا
//    (`row.cityOverridden`) وبعد ما الشحنة تتعمل، محافظة عنوان الشحن على
//    الأوردر في شوبيفاي بتتعدّل لنفس المحافظة — **تلقائي بلا تأكيد**، والتعديل
//    على المحافظة **فقط** (مش `city` ولا العنوان).
// 🔴 مقابلة المحافظة = نفس المحافظة بالظبط من `PROVINCE_TABLE` (cityId → province)،
//    ومعاها **تحقّق من قايمة شوبيفاي الحية** قبل الكتابة (`deliveryProfiles` ←
//    محافظات مصر في مناطق الشحن). كود مش في القايمة = **مفيش كتابة** + ملحوظة.
//    ⚠️ ولو القايمة نفسها ماجتش (صلاحية `read_shipping` ناقصة مثلًا) برضه مفيش
//    كتابة — التحقق شرط مش تحسين.
// 🔴 الدالة **مابترميش أبدًا**: الشحنة موجودة بفلوس لما بتتنده، والفشل هنا
//    `advisory` مش `warning` (الشحنة والتتبع والتاج سليمين، ومفيش إعادة رفع).
// ⚠️ `MailingAddressInput` مالوش `province` بالاسم — بيتبعت `provinceCode` بس،
//    **ومعاه باقي العنوان كامل** عشان orderUpdate مايفضّيش حقول مش مبعوتة.
let SHOPIFY_PROVINCES_CACHE = { at: 0, byCode: null };
const SHOPIFY_PROVINCES_TTL_MS = 6 * 60 * 60 * 1000;

async function getShopifyProvinces(env, token, countryCode = 'EG') {
  const now = Date.now();
  if (SHOPIFY_PROVINCES_CACHE.byCode && now - SHOPIFY_PROVINCES_CACHE.at < SHOPIFY_PROVINCES_TTL_MS) {
    return SHOPIFY_PROVINCES_CACHE.byCode;
  }
  const Q = `
    query ShopProvinces {
      deliveryProfiles(first: 10) {
        nodes { profileLocationGroups { locationGroupZones(first: 50) { nodes { zone {
          countries { code { countryCode } provinces { name code } }
        } } } } }
      }
    }`;
  const d = await shopifyGQL(env, token, Q, {}, 'deliveryProfiles');
  const byCode = new Map();
  for (const prof of d.data?.deliveryProfiles?.nodes || []) {
    for (const g of prof.profileLocationGroups || []) {
      for (const zn of g.locationGroupZones?.nodes || []) {
        for (const c of zn.zone?.countries || []) {
          if (c.code?.countryCode !== countryCode) continue;
          for (const pr of c.provinces || []) {
            if (pr?.code) byCode.set(String(pr.code).toUpperCase(), pr.name);
          }
        }
      }
    }
  }
  if (!byCode.size) throw new Error('قايمة محافظات شوبيفاي رجعت فاضية');
  SHOPIFY_PROVINCES_CACHE = { at: now, byCode };
  return byCode;
}

// المحافظة المقابلة لمدينة بوسطة — صف `zoneOnly` (٦ أكتوبر/حلوان) **مابيتختارش**:
// دول نفس cityId بتاع الجيزة/القاهرة، والمقابلة «نفس المحافظة بالظبط» = الجيزة/القاهرة.
function shopifyProvinceForCityId(cityId) {
  return PROVINCE_TABLE.find(r => r.cityId === cityId && !r.zoneOnly) || null;
}

// بترجّع { status, from, to, note } — status: synced · same · skipped · failed
async function syncShopifyProvince(env, token, order, targetCityId) {
  const sa = order?.shippingAddress;
  const target = shopifyProvinceForCityId(targetCityId);
  if (!target) {
    return { status: 'skipped', note: 'محافظة بوسطة دي ملهاش مقابل في شوبيفاي — محافظة الأوردر على شوبيفاي ما اتعدّلتش' };
  }
  if (!sa) {
    return { status: 'skipped', note: 'الأوردر مالوش عنوان شحن على شوبيفاي — ما اتعدّلتش المحافظة' };
  }
  const fromCode = String(sa.provinceCode || '').toUpperCase();
  const from = sa.province || fromCode || null;
  if (fromCode === target.code) return { status: 'same', from, to: target.province };

  try {
    const live = await getShopifyProvinces(env, token, sa.countryCodeV2 || 'EG');
    if (!live.has(target.code.toUpperCase())) {
      return { status: 'skipped', from, to: target.province,
               note: `محافظة ${target.province} (${target.code}) مش في قايمة محافظات شوبيفاي — محافظة الأوردر على شوبيفاي ما اتعدّلتش` };
    }
    const MUT = `
      mutation SetProvince($input: OrderInput!) {
        orderUpdate(input: $input) {
          order { id shippingAddress { province provinceCode } }
          userErrors { field message }
        }
      }`;
    const input = {
      id: order.id,
      shippingAddress: {
        firstName: sa.firstName ?? null, lastName: sa.lastName ?? null,
        phone: sa.phone ?? null, company: sa.company ?? null,
        address1: sa.address1 ?? null, address2: sa.address2 ?? null,
        city: sa.city ?? null, zip: sa.zip ?? null,
        countryCode: sa.countryCodeV2 || 'EG',
        provinceCode: target.code,
      },
    };
    const d = await shopifyGQL(env, token, MUT, { input }, 'orderUpdate');
    const res = d.data?.orderUpdate;
    const errs = res?.userErrors || [];
    if (errs.length) throw new Error('orderUpdate: ' + errs.map(e => e.message).join(' | '));
    // ③ تأكيد الـ payload — `userErrors:[]` مش معناها «اتنفّذت»
    if (String(res?.order?.shippingAddress?.provinceCode || '').toUpperCase() !== target.code.toUpperCase()) {
      throw new Error('orderUpdate: شوبيفاي ما أكدتش تعديل المحافظة');
    }
    return { status: 'synced', from, to: target.province, code: target.code, fromCode };
  } catch (e) {
    return { status: 'failed', from, to: target.province, note: e.message };
  }
}

// ─── §SHOPIFY::syncCustomerAddressProvince ───
// 🔴 (v2.21.0 · طلب أحمد 13-10-2026) بعد ما محافظة عنوان الأوردر اتعدّلت، نفس
//    التعديل بيتعمل على **العنوان بتاع الأوردر ده بس** في سجل عناوين العميل
//    (المحافظة بس). العميل ممكن عنده أكتر من عنوان — الباقي **ما بيتلمسش**.
// 🔴 تحديد العنوان (بالترتيب، وأول مرحلة تحسم):
//    ① تطابق عنوان الأوردر القديم (address1 + address2 + city) بعد التطبيع —
//       لو أكتر من واحد، اللي محافظته = محافظة الأوردر القديمة؛ ولو لسه أكتر من
//       واحد = غموض = **مفيش كتابة**.
//    ② مفيش تطابق نصي + العميل عنده **عنوان واحد بس** ومحافظته = محافظة الأوردر
//       القديمة (حالة الموظف اللي عدّل نص العنوان على الأوردر بعد إنشائه).
//    ③ غير كده (أكتر من عنوان ومفيش تطابق) = **مفيش كتابة** + ملحوظة.
//    ⚠️ المرحلة ② تخمين ضيّق مقصود — بتشتغل بس لما مفيش بديل في السجل أصلًا.
// 🔴 الدالة **مابترميش**، والفشل `advisory` مش `warning` (الشحنة سليمة).
// ⚠️ بتتطلب `read_customers` + `write_customers` على تطبيق الـ Worker — غيابهم
//    = failed بملحوظة مش عطل في الرفع.
function normAddrPart(s) {
  return String(s || '').toLowerCase().replace(/[ً-ٟـ]/g, '').replace(/\s+/g, ' ').trim();
}
// بترجّع { address, tier } أو { address: null, reason }
function pickCustomerAddress(addresses, sa) {
  const list = (addresses || []).filter(Boolean);
  const fromCode = String(sa?.provinceCode || '').toUpperCase();
  const key = a => [normAddrPart(a.address1), normAddrPart(a.address2), normAddrPart(a.city)].join('|');
  const want = key(sa || {});
  let hits = want === '||' ? [] : list.filter(a => key(a) === want);
  if (hits.length > 1) hits = hits.filter(a => String(a.provinceCode || '').toUpperCase() === fromCode);
  if (hits.length === 1) return { address: hits[0], tier: 'match' };
  if (hits.length > 1) return { address: null, reason: 'أكتر من عنوان في سجل العميل بنفس النص' };
  if (list.length === 1 && String(list[0].provinceCode || '').toUpperCase() === fromCode) {
    return { address: list[0], tier: 'sole' };
  }
  return { address: null, reason: list.length
    ? 'مفيش عنوان في سجل العميل بيطابق عنوان الأوردر'
    : 'العميل مالوش عناوين في السجل' };
}

async function syncCustomerAddressProvince(env, token, order, sa, targetCode, targetName) {
  try {
    const Q = `
      query OrderCustomerAddresses($id: ID!) {
        order(id: $id) { customer { id addressesV2(first: 50) { nodes {
          id firstName lastName phone company address1 address2 city province provinceCode countryCodeV2 zip
        } } } }
      }`;
    const d = await shopifyGQL(env, token, Q, { id: order.id }, 'orderCustomerAddresses');
    const cust = d.data?.order?.customer;
    if (!cust?.id) return { status: 'skipped', note: 'الأوردر مالوش عميل مسجّل — سجل العناوين ما اتعدّلش' };
    const pick = pickCustomerAddress(cust.addressesV2?.nodes, sa);
    if (!pick.address) return { status: 'skipped', note: `${pick.reason} — سجل عناوين العميل ما اتعدّلش` };
    const a = pick.address;
    if (String(a.provinceCode || '').toUpperCase() === targetCode.toUpperCase()) {
      return { status: 'same', tier: pick.tier };
    }
    const MUT = `
      mutation SetCustAddrProvince($customerId: ID!, $addressId: ID!, $address: MailingAddressInput!) {
        customerAddressUpdate(customerId: $customerId, addressId: $addressId, address: $address) {
          address { id provinceCode }
          userErrors { field message }
        }
      }`;
    // باقي حقول العنوان بتتبعت بقيمها الحالية — التعديل على provinceCode بس
    const address = {
      firstName: a.firstName ?? null, lastName: a.lastName ?? null,
      phone: a.phone ?? null, company: a.company ?? null,
      address1: a.address1 ?? null, address2: a.address2 ?? null,
      city: a.city ?? null, zip: a.zip ?? null,
      countryCode: a.countryCodeV2 || sa?.countryCodeV2 || 'EG',
      provinceCode: targetCode,
    };
    const m = await shopifyGQL(env, token, MUT, { customerId: cust.id, addressId: a.id, address }, 'customerAddressUpdate');
    const res = m.data?.customerAddressUpdate;
    const errs = res?.userErrors || [];
    if (errs.length) throw new Error('customerAddressUpdate: ' + errs.map(e => e.message).join(' | '));
    if (String(res?.address?.provinceCode || '').toUpperCase() !== targetCode.toUpperCase()) {
      throw new Error('customerAddressUpdate: شوبيفاي ما أكدتش تعديل المحافظة');
    }
    return { status: 'synced', tier: pick.tier, to: targetName };
  } catch (e) {
    return { status: 'failed', note: e.message };
  }
}

// بيتنده بعد نجاح الشحنة في التلات أوضاع — الشرط الوحيد: الموظف غيّر المحافظة يدويًا.
async function syncProvinceAfterUpload(env, token, order, row, targetCityId) {
  if (!row.cityOverridden) return;
  const sa = order?.shippingAddress ? { ...order.shippingAddress } : null;   // العنوان **قبل** التعديل
  const r = await syncShopifyProvince(env, token, order, targetCityId);
  row.provinceSync = r.status;
  if (r.status === 'synced') {
    row.actions.push(`تعديل محافظة عنوان الشحن على شوبيفاي: ${r.from || '—'} ← ${r.to}`);
    row.advisories.push(`محافظة الأوردر على شوبيفاي اتعدّلت من ${r.from || '—'} إلى ${r.to}`);
    // نفس التعديل على عنوان الأوردر ده في سجل عناوين العميل (ومن غير ما نلمس باقي عناوينه)
    const c = await syncCustomerAddressProvince(env, token, order, sa, r.code, r.to);
    row.customerAddressSync = c.status;
    if (c.status === 'synced') {
      row.actions.push(`تعديل محافظة العنوان في سجل عناوين العميل: ${r.from || '—'} ← ${r.to}`);
      row.advisories.push(`محافظة العنوان في سجل عناوين العميل اتعدّلت إلى ${r.to}`);
    } else if (c.status === 'skipped' || c.status === 'failed') {
      row.advisories.push(`⚠️ ${c.status === 'failed' ? 'تعذّر تعديل عنوان العميل في السجل: ' : ''}${c.note}`
        + ' — الشحنة وعنوان الأوردر سليمين (عدّل سجل العميل يدويًا لو لازم)');
    }
  } else if (r.status === 'skipped' || r.status === 'failed') {
    row.advisories.push(`⚠️ ${r.status === 'failed' ? 'تعذّر تعديل محافظة الأوردر على شوبيفاي: ' : ''}${r.note}`
      + ' — الشحنة نفسها اترفعت سليمة (عدّلها يدويًا لو لازم)');
  }
}

// ══════════════════════════════════════════════════════════════
// §SHOPIFY-RE — الاسترجاع/الاستبدال (S2)
// كان في `Bosta-Return-Exchange-Exporter` v6.0.0، واتنقل كما هو في الدمج.
// ⚠️ البلوك ده **مايتدمجش** مع بلوك S1 فوقه: مكنة الحالة تانية، الاستعلام تاني،
//    وحساب الفلوس تاني (MERGE-BRIEF §٤).
// ══════════════════════════════════════════════════════════════

// ─── §SHOPIFY-RE::returnCycles ───
// `ecommoda-order-lifecycle` Rule 15 ② — الدورة اللي بتسافر **دلوقتي** هي أحدث
// دورة **مفتوحة**. ممنوع `.some()`/`.flatMap()` على `returns[]` كلها: ده بيجاوب
// «هل ده حصل على الأوردر ده قبل كده؟» — سؤال تاني، وهو الغلط هنا.
// 🔴 ده كان **الباج الأساسي لحد v5.2.0**، مقيس على `#51656`: تلات دورات طلّعت
//    `Return #Items = 3` و`Goods Value = 6300` بدل قطعة واحدة و`1750` — يعني
//    قطع رجعت المخزن خلاص اتشحنت تاني في ملف بوسطة.
function sortedReturnCycles(order) {
  return (order?.returns?.edges || [])
    .map((edge) => edge?.node)
    .filter(Boolean)
    .filter((cycle) => !IGNORED_RETURN_STATUSES.includes(cycle.status))
    .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
}

// state-machines.md §2.4 — دورة اتفتحت واللي قبلها لسه مفتوحة.
// `closedAt === null` على دورة أقدم بتتقرا ∞ (لسه مفتوحة)، وعشان كده
// CANCELED/DECLINED بتتشال قبل ما ده يشتغل.
function hasHistoricalOverlap(cycles) {
  return cycles.some((cycle, i) => i > 0 && (
    cycles[i - 1].closedAt === null ||
    String(cycle.createdAt || '') < String(cycles[i - 1].closedAt || '')
  ));
}

// ─── §SHOPIFY-RE::outgoingItems ───
// اللي بيخرج فعليًا من المخزن على الاستبدال.
//
// ⚠️ `return.exchangeLineItems` هو المصدر الصح فقط **مش الكامل**. مقيس حيًا على
// `#53531` و`#53701` (09-09-2026): لما قطعة الاستبدال اللي شوبيفاي عملتها
// تتشال بتعديل أوردر وتتحط واحدة بالإيد — وده روتين لما المقاس/اللون يتغيّر بعد
// حجز الاستبدال — الـ connection بتفضى **نهائيًا**. وشوبيفاي في الـ Admin لسه
// بتطبع «Exchange item for return #X» على السطر المشال، يعني الشاشة والـ API
// بيتناقضوا. النتيجة كانت صف استبدال من غير وصف ولا عدد قطع، و`Goods Value`
// بيرجع لسعر القطعة **الراجعة** (`#53701`: 2600 بدل 2400 — غلط في الفلوس).
//
// مصدر الاسترداد، متحقَّق منه على ٢٥ أوردر بدورة مفتوحة: سطر
// `currentQuantity > 0 && unfulfilledQuantity > 0` هو بالظبط القطعة المستنية
// تتشحن. فاضي على كل استرجاع صافي، وبيطابق `exchangeLineItems` واحد بواحد على
// استبدال سليم، وهو المكان الوحيد اللي القطعة المضافة بالإيد بتبان فيه.
//
// 🔴 الدورة تفضل **الأساس** والاسترداد **fallback مش merge** — الدمج بيعدّ
// القطعة مرتين على استبدال سليم. والاسترداد بيشتغل على الاستبدال فقط: على
// الاسترجاع السطر غير المشحون غالبًا قطعة من الأوردر الأصلي ما اتشحنتش، و
// `TYPE_MISMATCH` بتاع Rule 8 لازم يفضل بيقرا الدورة لوحدها.
function itemsFromCycle(cycle) {
  return (cycle?.exchangeLineItems?.edges || [])
    .flatMap((edge) => {
      const qty = edge?.node?.quantity || 1;
      return (edge?.node?.lineItems || []).map((li) => ({
        id: li?.id || null,
        label: cleanText(li?.sku) || cleanText(li?.name) || null,
        qty,
        unitPrice: parseFloat(li?.originalUnitPriceSet?.shopMoney?.amount || 0) || 0,
        imageUrl: cleanText(li?.image?.url) || null,
      }));
    })
    .filter((row) => !!row.label);
}

function itemsFromUnfulfilledLines(order) {
  return (order?.lineItems?.edges || [])
    .map((edge) => edge?.node)
    .filter(Boolean)
    // `currentQuantity > 0` بتشيل السطر اللي التعديل شاله، و`unfulfilledQuantity
    // > 0` بتشيل اللي اتسلّم خلاص. الاتنين مطلوبين: السطر المشال بيحتفظ بـ
    // `quantity` الأصلية، والاتنين دول فقط هما اللي بينزلوا صفر.
    .filter((node) => (node.currentQuantity || 0) > 0 && (node.unfulfilledQuantity || 0) > 0)
    .map((node) => ({
      id: node.id || null,
      label: cleanText(node.sku) || cleanText(node.name) || null,
      qty: node.unfulfilledQuantity,
      unitPrice: parseFloat(node.originalUnitPriceSet?.shopMoney?.amount || 0) || 0,
      imageUrl: cleanText(node.image?.url) || null,
    }))
    .filter((row) => !!row.label);
}

function resolveOutgoingItems(order, cycle, jobType) {
  const fromCycle = itemsFromCycle(cycle);
  if (jobType !== JOB_EXCHANGE) {
    return fromCycle.length ? { items: fromCycle, source: 'cycle' } : { items: [], source: 'none' };
  }

  // 🔴 v2.27.0 (#65434): الدورة أساس **+** أي سطر لسه ما اتشحنش ومش من قطع
  // الدورة (بمعرّف السطر). قبل كده الدورة لو فيها قطعة واحدة كانت بتخفي أي قطعة
  // اتضافت بتعديل أوردر بعد فتح الاستبدال.
  const extra = unlistedUnfulfilledItems(order, fromCycle);
  if (fromCycle.length) {
    return extra.length
      ? { items: [...fromCycle, ...extra], source: 'cycle_plus_order', added: extra }
      : { items: fromCycle, source: 'cycle' };
  }
  if (extra.length) return { items: extra, source: 'order_unfulfilled', added: extra };
  return { items: [], source: 'none' };
}

// 🟡 قطع الاستبدال اللي في الأوردر ومش في الدورة (#65434) — بترجّع الصفوف الناقصة.
// لما CS تضيف قطعة بـ«تعديل أوردر» بعد فتح الاستبدال، القطعة بتبقى سطر عادي لسه
// ما اتشحنش، ومش جوّه `exchangeLineItems`.
// 🔴 منع التكرار **بمعرّف السطر** (`id`) — القطعة الموجودة في الدورة والأوردر مع
// بعض ماتتعدّش مرتين (ده سبب قاعدة «مش merge» القديمة). نفس منهج
// `Orders-Packing-Checker` (`classifyOrderItems`). ومعرّف السطر مقيس حيًا على
// #65434: `exchangeLineItems.lineItems[].id` = id سطر الأوردر.
// ⚠️ fallback بالـ label والكمية بس لو المعرّف غايب (استعلام قديم/اختبار) — مش
// الطريق الأساسي: سطرين مختلفين بنفس الـ SKU مش لازم يتدمجوا لو معرّفاتهم موجودة.
function unlistedUnfulfilledItems(order, cycleItems) {
  const cycle = cycleItems || [];
  const cycleIds = new Set(cycle.map((row) => row.id).filter(Boolean));
  const idMode = cycle.length > 0 && cycle.every((row) => row.id);
  const listed = new Map();
  for (const row of cycle) listed.set(row.label, (listed.get(row.label) || 0) + (row.qty || 1));

  const missing = [];
  for (const row of itemsFromUnfulfilledLines(order)) {
    if (idMode && row.id) {
      if (!cycleIds.has(row.id)) missing.push(row);
      continue;
    }
    const have = listed.get(row.label) || 0;
    const extra = row.qty - have;
    if (have) listed.set(row.label, Math.max(0, have - row.qty));
    if (extra > 0) missing.push({ ...row, qty: extra });
  }
  return missing;
}

// ─── §SHOPIFY-RE::analyzeReturnCycles ───
// Rule 13 / Rule 14 — كل كود شايل: إيه الغلط، القيمة الغلط، والإجراء اللي
// بيحلّها. الأكواد الحاجبة بتوقف الصف؛ الباقي تحذير: بيحرّك صفر صف وبيغيّر
// صفر رقم (flag it, never move it).
function analyzeReturnCycles(order, jobType) {
  const cycles = sortedReturnCycles(order);
  const openCycles = cycles.filter((cycle) => cycle.status !== 'CLOSED');
  const truncated = !!order?.returns?.pageInfo?.hasNextPage;
  const current = openCycles.length ? openCycles[openCycles.length - 1] : null;
  const warnings = [];

  let blockReason = null;
  if (truncated) {
    blockReason = {
      code: 'CYCLES_TRUNCATED',
      value: `> ${RETURNS_PAGE_SIZE} دورة`,
      action: `الأوردر فيه أكتر من ${RETURNS_PAGE_SIZE} دورة إرجاع — مش قادرين نحدد الدورة المفتوحة بثقة. راجعه يدوي في شوبيفاي.`,
    };
  } else if (!openCycles.length) {
    blockReason = {
      code: 'NO_OPEN_CYCLE',
      value: cleanText(order?.s2Status?.value),
      action: 'الـ S2 بيقول فيه طلب استرجاع/استبدال لكن مفيش ولا دورة مفتوحة في شوبيفاي — خدمة العملاء تفتح الدورة أو تصلّح الـ S2.',
    };
  } else if (openCycles.length > 1) {
    blockReason = {
      code: 'CYCLE_OVERLAP_OPEN',
      value: openCycles.map((cycle) => cycle.name).join(' · '),
      action: 'أكتر من دورة مفتوحة في نفس الوقت — مش قادرين نعرف أنهي دورة اللي هتتشحن. خدمة العملاء تقفل الزيادة في شوبيفاي (قاعدة: دورة مفتوحة واحدة فقط).',
    };
  }

  if (!blockReason && hasHistoricalOverlap(cycles)) {
    warnings.push({
      code: 'CYCLE_OVERLAP',
      value: cycles.map((cycle) => cycle.name).join(' · '),
      action: 'دورة اتفتحت قبل ما اللي قبلها تقفل — اتحلّت دلوقتي، لكن تستاهل مراجعة من خدمة العملاء.',
    });
  }

  if (cycles.length > 1) {
    warnings.push({
      code: 'MULTI_CYCLE',
      value: `${cycles.length} دورات`,
      action: 'دورات متتابعة — قانونية. الرفع بيتم من الدورة المفتوحة فقط، والدورات المقفولة مش داخلة.',
    });
  }

  // Rule 8 فاضل متثبّت على **الدورة**: استرجاع-ولا-استبدال بيتجاوب من
  // `exchangeLineItems`، ومصدر الاسترداد بتاع v5.5.0 ممنوع يعيد تصنيف أوردر.
  const outgoing = resolveOutgoingItems(order, current, jobType);

  if (current) {
    const exchangeCount = (current.exchangeLineItems?.edges || []).length;
    if (jobType === JOB_RETURN && exchangeCount > 0) {
      warnings.push({
        code: 'TYPE_MISMATCH',
        value: `S2 = ${cleanText(order?.s2Status?.value)} · الدورة فيها قطع استبدال`,
        action: 'الـ S2 بيقول استرجاع لكن الدورة المفتوحة فيها قطع استبدال — راجع نوع العملية قبل الرفع على بوسطة.',
      });
    }

    if (jobType === JOB_EXCHANGE && (outgoing.source === 'order_unfulfilled' || outgoing.source === 'cycle_plus_order')) {
      const fromOrder = outgoing.added || outgoing.items;
      warnings.push({
        code: 'EXCHANGE_ITEMS_RECOVERED',
        value: fromOrder.map((row) => `${row.label} x${row.qty}`).join(' | '),
        action: outgoing.source === 'cycle_plus_order'
          ? 'القطع دي في الأوردر ومش في قطع الاستبدال في شوبيفاي (غالبًا اتضافت بتعديل أوردر بعد فتح الاستبدال) — اتضافت لقطع الشحنة. راجع الوصف قبل الرفع، وخدمة العملاء تظبّط الاستبدال في شوبيفاي.'
          : 'الدورة المفتوحة مالهاش قطع استبدال في شوبيفاي — القطع الخارجة اتقروا من سطور الأوردر اللي لسه ما اتشحنتش (غالبًا اتعدّلت بالإيد بعد فتح الاستبدال). راجع الوصف قبل الرفع، وخدمة العملاء تظبّط الاستبدال في شوبيفاي.',
      });
    }

    // 🔴 حاجب (كان تحذير لحد v5.5.0) — قرار أحمد 09-09-2026. صف بوسطة من غير
    // ولا قطعة خارجة مش شحنة أصلًا: المندوب بيستلم بلا وصف ولا عدد، و
    // `Goods Value` بيتسلّف من القطعة الراجعة.
    if (jobType === JOB_EXCHANGE && !outgoing.items.length && !blockReason) {
      blockReason = {
        code: 'EXCHANGE_WITHOUT_ITEMS',
        value: `S2 = ${cleanText(order?.s2Status?.value)} · مفيش ولا قطعة خارجة`,
        action: 'الـ S2 بيقول استبدال لكن مفيش قطع استبدال في الدورة ولا سطر لسه ما اتشحنش في الأوردر — مش عارفين هيتشحن للعميل إيه. خدمة العملاء تضيف قطعة الاستبدال في شوبيفاي أو تصلّح الـ S2.',
      };
    }
  }

  return {
    current,
    outgoing,
    info: {
      totalCycles: cycles.length,
      openCycles: openCycles.length,
      currentCycleName: current?.name || null,
      truncated,
      blocked: !!blockReason,
      blockReason,
      warnings,
      outgoingSource: outgoing.source,
    },
  };
}

// ─── §SHOPIFY-RE::discoveryAndDetails ───
// استعلام واحد للنوعين: الاسترجاع لسه محتاج `exchangeLineItems` عشان
// `TYPE_MISMATCH` (Rule 8)، والاستبدال لسه محتاج `returnLineItems` للقطع الراجعة.
function buildReDetailsQuery() {
  return `
    query FetchReDetails($ids: [ID!]!) {
      nodes(ids: $ids) {
        ... on Order {
          id
          legacyResourceId
          name
          phone
          note
          createdAt
          tags
          displayFinancialStatus
          displayFulfillmentStatus
          totalOutstandingSet { shopMoney { amount currencyCode } }
          shippingAddress {
            name firstName lastName phone company
            address1 address2 city province provinceCode countryCodeV2 zip
          }
          customer { firstName lastName email phone }
          s2Status:  metafield(namespace: "custom", key: "status_2_r_e")             { value }
          courier:   metafield(namespace: "custom", key: "courier")                  { value }
          mfTrackS2: metafield(namespace: "custom", key: "bosta_tracking_number_s2") { value }
          # مصدر استرداد القطع الخارجة — §SHOPIFY-RE::outgoingItems
          lineItems(first: ${ORDER_LINE_ITEMS_PAGE_SIZE}) {
            edges {
              node {
                id sku name currentQuantity unfulfilledQuantity
                originalUnitPriceSet { shopMoney { amount } }
                image { url }
              }
            }
          }
          returns(first: ${RETURNS_PAGE_SIZE}) {
            pageInfo { hasNextPage }
            edges {
              node {
                name status createdAt closedAt
                returnLineItems(first: 25) {
                  edges {
                    node {
                      quantity
                      ... on ReturnLineItem {
                        fulfillmentLineItem {
                          lineItem { sku name variantTitle variant { selectedOptions { name value } } originalUnitPriceSet { shopMoney { amount } } image { url } }
                        }
                      }
                    }
                  }
                }
                exchangeLineItems(first: 25) {
                  edges {
                    node {
                      quantity
                      lineItems { id sku name originalUnitPriceSet { shopMoney { amount } } image { url } }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  `;
}

// 🔴 `metafields.custom.KEY:"value"` بنقطة واحدة. النقطتين بتتحوّل بصمت لبحث
//    نصي كامل على المتجر كله.
function reCandidateQuery(expectedStatus) {
  return `metafields.custom.status_2_r_e:${JSON.stringify(String(expectedStatus))} `
       + `AND metafields.custom.courier:${COURIER_VALUE}`;
}

async function fetchReDiscovery(env, token, job) {
  const candidates = [];
  let cursor = null, hasNextPage = true, page = 0;
  const search = reCandidateQuery(job.expectedStatus);

  const query = `
    query FetchReCandidateIds($search: String!, $cursor: String) {
      orders(first: ${DISCOVERY_PAGE_SIZE}, after: $cursor, query: $search, sortKey: CREATED_AT, reverse: true) {
        pageInfo { hasNextPage endCursor }
        edges {
          node {
            id name
            s2Status: metafield(namespace: "custom", key: "status_2_r_e") { value }
            courier:  metafield(namespace: "custom", key: "courier")      { value }
          }
        }
      }
    }
  `;

  while (hasNextPage && page < DISCOVERY_MAX_PAGES) {
    page += 1;
    const data = await shopifyGQL(env, token, query, { search, cursor }, 'fetchReDiscovery');
    const conn = data?.data?.orders;
    if (!conn?.edges) throw new Error('fetchReDiscovery: شوبيفاي ردّت من غير orders');

    for (const edge of conn.edges) {
      const order = edge.node;
      const directStatus = cleanText(order?.s2Status?.value);
      const courier = cleanText(order?.courier?.value);
      // 🔴 إعادة الفحص على القيمة نفسها مقصودة — فلتر `metafields.custom.…`
      //    ممكن يوسّع النتيجة، والقيمة اللي بترجع هي الحقيقة.
      if (directStatus === job.expectedStatus && courier.toLowerCase() === COURIER_VALUE.toLowerCase()) {
        candidates.push({ id: order.id, name: order.name });
      }
    }
    hasNextPage = !!conn.pageInfo?.hasNextPage;
    cursor = conn.pageInfo?.endCursor || null;
  }

  return {
    candidates,
    pageInfo: {
      pagesFetched: page,
      stoppedByLimit: hasNextPage && page >= DISCOVERY_MAX_PAGES,
      searchQuery: search,
      pageSize: DISCOVERY_PAGE_SIZE,
      maxPages: DISCOVERY_MAX_PAGES,
    },
  };
}

// سقف تكلفة الاستعلام عند شوبيفاي بيترفض الدفعة كلها؛ التقسيم نُصّين وإعادة
// المحاولة بترجّع الصفوف بدل ما الشاشة تفضى.
async function fetchNodesWithCostFallback(env, token, query, ids, opName = 'fetchNodes') {
  if (!ids.length) return [];
  try {
    const data = await shopifyGQL(env, token, query, { ids }, opName);
    return (data?.data?.nodes || []).filter(Boolean);
  } catch (err) {
    if (!isShopifyCostError(err) || ids.length === 1) throw err;
    const mid = Math.ceil(ids.length / 2);
    const left  = await fetchNodesWithCostFallback(env, token, query, ids.slice(0, mid), opName);
    const right = await fetchNodesWithCostFallback(env, token, query, ids.slice(mid), opName);
    return [...left, ...right];
  }
}

// ─── §SHOPIFY-RE::assertCyclesConfirmable ───
// `ecommoda-order-lifecycle` Rule 15 ① — «reject + log، مش سماح صامت».
// 🔴 الحارس ده واقف قدام **الشحنة** مش قدام الميتافيلد، وبيتعاد على القراءة
//    الكاملة قبل أول نداء لبوسطة. مودال الواجهة مش البوابة الوحيدة.
async function findBlockedCycleOrders(env, token, orders, jobType) {
  const query = `
    query FetchReCycleGuard($ids: [ID!]!) {
      nodes(ids: $ids) {
        ... on Order {
          id name
          s2Status: metafield(namespace: "custom", key: "status_2_r_e") { value }
          courier:  metafield(namespace: "custom", key: "courier")      { value }
          # الأسعار **مش** بتتجاب هنا عن قصد: الحارس بيسأل «فيه حاجة خارجة؟»
          # مش «بتساوي كام». نتيجة resolveOutgoingItems بتتقرا بـ .length وتترمي.
          lineItems(first: ${ORDER_LINE_ITEMS_PAGE_SIZE}) {
            edges { node { id sku name currentQuantity unfulfilledQuantity } }
          }
          returns(first: ${RETURNS_PAGE_SIZE}) {
            pageInfo { hasNextPage }
            edges {
              node {
                name status createdAt closedAt
                exchangeLineItems(first: 25) { edges { node { quantity lineItems { id sku name } } } }
              }
            }
          }
        }
      }
    }
  `;

  const blocked = [];
  const seen = new Set();

  for (const group of chunks(orders.map((o) => o.id), CYCLE_GUARD_BATCH_SIZE)) {
    for (const order of await fetchNodesWithCostFallback(env, token, query, group, 'cycleGuard')) {
      seen.add(order.id);
      const { info } = analyzeReturnCycles(order, jobType);
      if (info.blocked) {
        blocked.push({
          id: order.id, name: order.name,
          s2Status: cleanText(order?.s2Status?.value) || null,
          code: info.blockReason.code, value: info.blockReason.value, action: info.blockReason.action,
        });
        continue;
      }
      // 🔴 طلب أحمد مع الدمج: في R/E **مابنكتبش** `custom.courier` — بنتأكد إنه
      //    Bosta بالفعل. الفلتر بيعمل ده وقت الفحص، والحارس بيعيده وقت الرفع:
      //    كوريَر اتغيّر بين الاتنين معناه إننا هنبعت مندوب بوسطة يسحب قطعة
      //    مركبة على مندوب تاني.
      const courier = cleanText(order?.courier?.value);
      if (courier.toLowerCase() !== COURIER_VALUE.toLowerCase()) {
        blocked.push({
          id: order.id, name: order.name,
          s2Status: cleanText(order?.s2Status?.value) || null,
          code: 'COURIER_NOT_BOSTA',
          value: courier || '(فاضي)',
          action: `الكوريَر على الأوردر ده مش ${COURIER_VALUE} — الرفع اتوقف. الأداة دي مابتكتبش `
                + `custom.courier على الاسترجاع/الاستبدال، فلازم يكون متظبّط صح قبل الرفع.`,
        });
      }
    }
  }

  // أوردر شوبيفاي ما رجّعتهوش **مش** بيتعامل كأنه تمام — `worker-builder`
  // Step 5A ④: «ما قدرناش نتأكد» عمرها ما تبقى «نجاح».
  for (const order of orders) {
    if (seen.has(order.id)) continue;
    blocked.push({
      id: order.id, name: order.name, s2Status: order.s2Status || null,
      code: 'ORDER_NOT_READABLE', value: order.id,
      action: 'شوبيفاي ما رجّعتش الأوردر ده وقت فحص الدورات — ما قدرناش نتأكد، فاتمنع التحديث. جرّب تاني أو راجعه يدوي.',
    });
  }

  return blocked;
}

// Rule 15 ① / Rule 10 — «reject + log». صف لكل أوردر مرفوض، بيتكتب **قبل** ما
// الـ 409 يرجع. فشل D1 مابيلغيش الرفض، لكن لازم يبان: `logged: false` مش صمت.
async function logCycleBlocks(db, blocked, job, employee, { action = 'الرفع' } = {}) {
  if (!blocked.length) return { logged: true, logError: null };
  const now = new Date().toISOString();
  try {
    await writeLogsBatch(db, blocked.map((row) => ({
      timestamp: now,
      tool: job.tool,
      type: CYCLE_BLOCK_TYPE,
      employee,
      orderId: row.id,
      orderName: row.name,
      // الكتابة اللي **ما حصلتش** — before و after نفس القيمة عن قصد: مفيش حاجة اتحركت.
      valueBefore: row.s2Status || job.expectedStatus,
      valueAfter:  row.s2Status || job.expectedStatus,
      // ⚠️ الحالة التالية بتتكتب **فقط لو فيه نقلة اتمنعت فعلًا**: مسار
      //    الإكسيل (`job.nextStatus`) دايمًا، والرفع **فقط لما الوضع بيحرّك
      //    حالة أصلًا** (الاسترجاع من v2.3.0 → `In-Return`). في الشحن العادي
      //    والاستبدال بتفضل `null`: كتابة «اتمنع التحديث إلى Ready» على وقفة
      //    رفع بتخلي اللي بيقرا السجل يفتكر إن فيه نقلة اتمنعت وهي أصلًا
      //    مابتحصلش في الرفع.
      notes: `اتمنع ${action} — ${row.code}: ${row.value}`,
      extra: {
        jobType: job.jobType,
        expectedStatus: job.expectedStatus,
        blockedAction: action,
        blockedNextStatus: action === 'الرفع' ? (job.uploadStatus || null) : job.nextStatus,
        code: row.code, value: row.value, action: row.action,
      },
    })));
    return { logged: true, logError: null };
  } catch (e) {
    return { logged: false, logError: e.message };
  }
}

// ─── §SHOPIFY-RE::writeAndVerifyS2 ───
// كل أوردر بيكتب ميتافيلدين: `custom.status_2_r_e` و`custom.printing_time_s2`.
// ١٢ أوردر في الدفعة = ٢٤ ميتافيلد — سقف `metafieldsSet` هو ٢٥.
async function setS2Status(env, token, orders, newValue, printingTimeS2) {
  const updated = [];
  const mutation = `
    mutation SetS2AndPrintingTime($metafields: [MetafieldsSetInput!]!) {
      metafieldsSet(metafields: $metafields) {
        metafields { id namespace key value owner { ... on Order { id name } } }
        userErrors { field message code }
      }
    }
  `;
  for (const group of chunks(orders, 12)) {
    const variables = {
      metafields: group.flatMap((order) => ([
        { ownerId: order.id, namespace: 'custom', key: MF_S2_STATUS.key,   type: MF_S2_STATUS.type,   value: newValue },
        { ownerId: order.id, namespace: 'custom', key: MF_PRINTING_S2.key, type: MF_PRINTING_S2.type, value: printingTimeS2 },
      ])),
    };
    const data = await shopifyGQL(env, token, mutation, variables, 'setS2Status');
    const result = data?.data?.metafieldsSet;
    if (result?.userErrors?.length) {
      throw new Error('metafieldsSet: ' + result.userErrors
        .map(e => `${e.field?.join('.') || 'field'}: ${e.message}`).join(' | '));
    }
    updated.push(...(result?.metafields || []));
  }
  return updated;
}

// ③ التحقق — `userErrors:[]` معناها «مفيش اعتراض» مش «اتنفّذت».
async function verifyS2Status(env, token, orders, expectedValue, expectedPrintingTimeS2) {
  const query = `
    query VerifyS2AndPrintingTime($ids: [ID!]!) {
      nodes(ids: $ids) {
        ... on Order {
          id name
          s2Status:      metafield(namespace: "custom", key: "status_2_r_e")     { value }
          printingTimeS2: metafield(namespace: "custom", key: "printing_time_s2") { value }
        }
      }
    }
  `;
  const mismatches = [];
  const expectedPrintingMs = Date.parse(expectedPrintingTimeS2);

  for (const group of chunks(orders, 100)) {
    const data = await shopifyGQL(env, token, query, { ids: group.map(o => o.id) }, 'verifyS2Status');
    for (const node of (data?.data?.nodes || [])) {
      if (!node?.id) continue;
      const value = cleanText(node?.s2Status?.value);
      const printingTimeS2 = cleanText(node?.printingTimeS2?.value);
      const actualPrintingMs = Date.parse(printingTimeS2);
      const printingTimeMatches =
        Number.isFinite(expectedPrintingMs) &&
        Number.isFinite(actualPrintingMs) &&
        actualPrintingMs === expectedPrintingMs;
      if (value !== expectedValue || !printingTimeMatches) {
        mismatches.push({ id: node.id, name: node.name, value, printingTimeS2 });
      }
    }
  }
  return mismatches;
}

// ══════════════════════════════════════════════════════════════
// §BOSTA
// ══════════════════════════════════════════════════════════════
// ⚠️ Authorization = مفتاح خام بدون "Bearer" — الـ Bearer بيدّي 401 من غير رسالة واضحة.
function bostaHeaders(env) {
  return { 'Authorization': env.BOSTA_API_KEY, 'Content-Type': 'application/json' };
}

// ─── §BOSTA::catalog ───
// كتالوج المدن ثابت نسبيًا → يتكاش. بيفضّل KV لو الـ binding موجود،
// وإلا بيستخدم Cache API (مفيش binding مطلوب). نداء لكل أوردر ممنوع.
const CATALOG_TTL_SECONDS = 24 * 3600;
const CATALOG_CACHE_URL   = 'https://bosta-orders-upload.internal/catalog/districts-v1';
let   catalogMemo = null;   // كاش في ذاكرة الـ isolate — بيموت مع الـ isolate

async function readCatalogCache(env) {
  if (catalogMemo && (Date.now() - catalogMemo.at) < CATALOG_TTL_SECONDS * 1000) return catalogMemo.value;
  try {
    if (env.CATALOG_KV) {
      const raw = await env.CATALOG_KV.get('bosta_districts_v1', 'json');
      if (raw) { catalogMemo = { at: Date.now(), value: raw }; return raw; }
    } else {
      const hit = await caches.default.match(CATALOG_CACHE_URL);
      if (hit) { const v = await hit.json(); catalogMemo = { at: Date.now(), value: v }; return v; }
    }
  } catch { /* الكاش مش مصدر حقيقة — الفشل هنا بيعيد الجلب فقط */ }
  return null;
}

async function writeCatalogCache(env, value) {
  catalogMemo = { at: Date.now(), value };
  try {
    if (env.CATALOG_KV) {
      await env.CATALOG_KV.put('bosta_districts_v1', JSON.stringify(value), { expirationTtl: CATALOG_TTL_SECONDS });
    } else {
      await caches.default.put(CATALOG_CACHE_URL, new Response(JSON.stringify(value), {
        headers: { 'Content-Type': 'application/json', 'Cache-Control': `max-age=${CATALOG_TTL_SECONDS}` },
      }));
    }
  } catch { /* نفس السبب */ }
}

// ─── §BOSTA::normalizeCatalog ───
// شكل الرد مش موثّق بدقة، فالتطبيع بيتعامل مع أكتر من شكل بدل ما يفترض واحد.
function normalizeCatalog(raw) {
  const cities = Array.isArray(raw?.data) ? raw.data
               : Array.isArray(raw?.cities) ? raw.cities
               : Array.isArray(raw) ? raw : [];
  const out = [];
  for (const c of cities) {
    const cityId   = c?._id || c?.cityId || c?.id || null;
    const cityName = c?.name || c?.cityName || '';
    const cityAr   = c?.nameAr || c?.otherName || c?.cityOtherName || '';
    const rawDistricts = Array.isArray(c?.districts) ? c.districts
                       : Array.isArray(c?.zones) ? c.zones.flatMap(z => (z?.districts || []).map(d => ({ ...d, zoneId: z?._id || z?.zoneId, zoneName: z?.name, zoneOtherName: z?.otherName || z?.nameAr })))
                       : [];
    const districts = [];
    for (const d of rawDistricts) {
      const id = d?._id || d?.districtId || d?.id || null;
      if (!id) continue;
      districts.push({
        id,
        name:   d?.districtName || d?.name || '',
        nameAr: d?.districtOtherName || d?.otherName || d?.nameAr || '',
        // 🔴 `zoneId` هو **مفتاح درجة الزون** في الرفع (`bosta-api-helper` 8.10.4).
        //    قبل v2.1.0 كان الاسم فقط بيتخزّن، فدرجة الزون كانت مستحيلة أصلًا —
        //    والأوردر اللي مالوش مطابقة منطقة كان بينزل للمحافظة على طول وياخد
        //    **هب افتراضي** بدل هب الزون (مقيس بمقارنة بوليصتين — 8.10.2).
        zoneId: d?.zoneId || d?.zone?._id || null,
        zone:   d?.zoneName || d?.zone?.name || '',
        zoneAr: d?.zoneOtherName || d?.zone?.otherName || '',
        dropOff: d?.dropOffAvailability,
        // 🟡 موثّق في الكتالوج 14-09-2026 · **أثره ما اتجربش حيًا** (السؤال ٩ في
        //    قايمة التجارب المفتوحة). الأداة بتبعت `SMALL` دايمًا فهو مالوش أثر
        //    دلوقتي — بيتخزّن عشان أي أداة بتبعت `Light/Heavy Bulky` تلاقيه.
        bulkyBlocked: d?.notAllowedBulkyOrders === true,
      });
    }
    // 🟡 `dropOffAvailability` موجود على مستوى **المدينة** كمان مش المنطقة فقط
    //    (`bosta-api-helper` 8.6) — فحص أرخص بيقفل حالات كاملة قبل اللفّ على
    //    مناطق المدينة (الجيزة لوحدها ٣٣١ منطقة).
    if (cityId) out.push({ cityId, cityName, cityAr, cityDropOff: c?.dropOffAvailability, districts });
  }
  return { fetchedAt: new Date().toISOString(), cities: out };
}

// ─── §BOSTA::getCatalog ───
// 🆕 v2.28.0 — الكتالوج بيرجع ومعاه `aliases` (قاموس مرادفات العنوان). الكتالوج
//    نفسه متكاش في ذاكرة الـ isolate، فالـ aliases بتتكتب عليه **مع كل نداء**
//    (مش بتتورّث من الكاش) — وده بيخلّي كل مسارات `resolveAddress` (القراءة ·
//    الرفع · R/E) تقرا نفس القاموس من غير ما أي دالة تاخد وسيط جديد.
async function getCatalog(env, opts = {}) {
  const cat = await getCatalogRaw(env, opts);
  const { aliases, error } = await loadAddressAliases(env);
  cat.aliases = aliases;
  cat.aliasesError = error || null;
  const zr = await loadZoneRules(env);
  cat.zoneRules = zr.rules;
  cat.zoneRulesError = zr.error || null;
  return cat;
}

async function getCatalogRaw(env, { force = false } = {}) {
  if (!force) {
    const cached = await readCatalogCache(env);
    if (cached) return cached;
  }
  const url = `${BOSTA_BASE}/cities/getAllDistricts?countryId=${BOSTA_COUNTRY_ID}`;
  let resp, text;
  try {
    resp = await fetch(url, { headers: bostaHeaders(env) });
    text = await resp.text();
  } catch (e) {
    // ❌ ممنوع catch(_){} — الفشل هنا لازم يبان، مش يتحوّل لـ"مفيش مناطق"
    throw new Error(`كتالوج بوسطة: فشل الاتصال — ${e.message}`);
  }
  if (!resp.ok) throw new Error(`كتالوج بوسطة: HTTP ${resp.status} — ${text.slice(0, 180)}`);
  let raw;
  try { raw = JSON.parse(text); }
  catch { throw new Error(`كتالوج بوسطة: رد مش JSON — ${text.slice(0, 180)}`); }

  const cat = normalizeCatalog(raw);
  if (!cat.cities.length) throw new Error('كتالوج بوسطة: الرد مفيهوش أي مدينة — شكل الرد اتغيّر');
  await writeCatalogCache(env, cat);
  return cat;
}

// ─── §BOSTA::availableDistricts ───
// 🔴 القاعدة **طبقتين مش واحدة** (`bosta-api-helper` 8.11، v4.0.0):
//      المطابقة والإرسال → المنطقة المقفولة **متتبعتش أبدًا**  → `list`
//      واجهة الموظف      → **تتعرض ومعلّمة إنها مقفولة**       → `blocked`
//    `dropOffAvailability === false` معناها بوسطة **مش بتسلّم هناك أصلًا** — دي
//    خارج التغطية، مش «مش متاحة دلوقتي». الإخفاء الصامت (اللي كان هنا لحد
//    v2.0.1) بيخلّي الموظف يشوف ٧ مناطق بدل ٩ ويضغط «ارفع على المحافظة فقط» وهو
//    فاكرها مسار احتياطي سليم — والشحنة بتتشحن بفلوس وترجع بعد أيام بـ
//    *outside Bosta's delivery coverage area*. المسار الصح إن الأوردر
//    **مايترفعش** ويتحوّل لخدمة العملاء (عنوان بديل · كوريَر تاني · إلغاء).
// ⚠️ لو الحقل غايب من الكتالوج كله، الفلترة هتفضّي القايمة — والحالة دي بتتبلّغ
//    في diag وفي رد get_orders بدل ما تتحول لـ"مفيش مطابقة" صامتة.
function availableDistricts(city) {
  if (!city) return { list: [], blocked: [], fieldMissing: false };
  const withField = city.districts.filter(d => d.dropOff !== undefined);
  const fieldMissing = city.districts.length > 0 && withField.length === 0;
  const list    = fieldMissing ? [] : city.districts.filter(d => d.dropOff === true);
  const blocked = fieldMissing ? [] : city.districts.filter(d => d.dropOff === false);
  return { list, blocked, fieldMissing };
}

// ─── §BOSTA::containsName — v2.16.0 (29-09-2026 · طلب أحمد) ───
// 🔴 المطابقة على **حدود كلمة** مش احتواء حرفي. `includes` لوحده كان بيطابق
//    «قليوب» جوّه «القليوبيه» (اسم المحافظة نفسها)، فأوردر العبور (#57158) كان
//    بياخد منطقة قليوب وعنوانه مفيهوش الكلمة أصلًا.
// ✅ السوابق المسموحة **تلاتة بس**: «ال» (هرم/الهرم — طلب أحمد) و«و» و«وال»
//    (واو العطف الملزوقة: «كفر سعد وشربين» — من غيرها «وشربين» بتختفي والحالة
//    الغامضة بتتحوّل لحسم على منطقة واحدة، وده أسوأ من الغموض؛ اتمسكت في
//    اختبار «كفر سعد/شربين»). ممنوع أي سابقة تانية (ب/ل/ف…) — دي بتفتح نفس
//    الباب: أي حرف + اسم بقى «كلمة».
// ⚠️ الثمن المعروف: عنوان بلا مسافات («مدينةنصر») مابيطابقش تلقائيًا وبينزل
//    لدرجة أقل أو لتأكيد يدوي. `normText` بتحوّل أي رمز لمسافة فالتلقيم آمن.
// الاسم الباقي بعد شيل «ال» لازم يكون ≥٣ حروف، وإلا «الي/الا» بتلقّط ضوضاء.
const NAME_PREFIXES = ['', 'ال', 'و', 'وال'];
function containsName(textN, n) {
  if (!textN || !n) return false;
  const hay = ' ' + textN + ' ';
  const bare = n.startsWith('ال') && n.length - 2 >= 3 ? n.slice(2) : n;
  for (const pre of NAME_PREFIXES) {
    if (hay.includes(' ' + pre + bare + ' ')) return true;
  }
  return bare !== n && hay.includes(' ' + n + ' ');
}

// ─── §BOSTA::ensureNormalized ───
// الأسماء المطبَّعة بتتحسب مرة واحدة على الكتالوج بدل مرة لكل أوردر. الكتالوج
// بييجي أحيانًا من كاش قديم اتكتب قبل الحقول دي — فالتعبئة كسولة، مش مفترضة.
function ensureNormalized(catalog) {
  if (!catalog || catalog._normalized) return catalog;
  for (const c of catalog.cities) {
    c.cityNameN = normText(c.cityName);
    c.cityArN   = normText(c.cityAr);
    for (const d of c.districts) {
      d.nameN   = normText(d.name);
      d.nameArN = normText(d.nameAr);
      // 🔴 «عامّة» = اسم المنطقة هو اسم المدينة/المحافظة نفسها. العميل بيكتب اسم
      //    محافظته في العنوان كعادة، فالمطابقة دي بتحمل معلومة شبه صفرية —
      //    وهي اللي كانت بتكسب بالطول وتبعت الشحنة لفرع غلط (#53834 · #53818).
      d.generic = (!!d.nameN   && (d.nameN   === c.cityNameN || d.nameN   === c.cityArN))
               || (!!d.nameArN && (d.nameArN === c.cityNameN || d.nameArN === c.cityArN));
    }
    c.zoneIndex = buildZoneIndex(c);
  }
  catalog._normalized = true;
  return catalog;
}

// ─── §BOSTA::buildZoneIndex ───
// فهرس الزونات لكل مدينة. الزون هو المستوى فوق المنطقة (مدينة ← زون ← منطقة)،
// وهو **الاسم اللي العميل بيكتبه فعلًا** لما اسم المنطقة تسمية إدارية مركّبة:
//   العنوان: "العبور الحي الخامس بلوك ١٦٠٢٧"
//   المناطق: "المنطقة 01 (العبور)" · "دار مصر - العبور" · "احياء العبور الجديده"
//   الزون  : "العبور"  ← ده اللي بيطابق
// متحقَّق حيًا 07-09-2026: تغطية الزون ١٠٠٪ (القاهرة 590/590 · القليوبية 207/207).
function buildZoneIndex(city) {
  const byKey = new Map();
  for (const d of city.districts) {
    if (d.dropOff !== true) continue;          // نفس فلتر availableDistricts
    const en = (d.zone || '').trim(), ar = (d.zoneAr || '').trim();
    if (!en && !ar) continue;
    const key = normText(en) + '|' + normText(ar);
    let z = byKey.get(key);
    if (!z) {
      // 🔴 `zoneId` هو اللي بيترفع فعلًا (8.10.4) — الاسم للعرض فقط. زون من غير
      //    `id` **مايترفعش** عليه (بيفضل اقتراح واجهة)، عشان مانخمّنش مفتاح.
      z = { zone: en, zoneAr: ar, zoneId: d.zoneId || null,
            nameN: normText(en), nameArN: normText(ar), count: 0 };
      // زون اسمه اسم المدينة نفسها = معلومة شبه صفرية، زي المنطقة العامّة
      z.generic = (!!z.nameN   && (z.nameN   === city.cityNameN || z.nameN   === city.cityArN))
               || (!!z.nameArN && (z.nameArN === city.cityNameN || z.nameArN === city.cityArN));
      byKey.set(key, z);
    }
    if (!z.zoneId && d.zoneId) z.zoneId = d.zoneId;
    z.count++;
  }
  return [...byKey.values()];
}

// ─── §BOSTA::matchZonesIn ───
// نفس ترجيح المناطق بالظبط — الفرق إن النتيجة **زون مش منطقة**، يعني بتحسم
// المدينة ومابتحسمش المنطقة. الزون فيه مناطق كتير، فاختيار واحدة منها تخمين.
function matchZonesIn(city, fields) {
  const best = new Map();
  for (const f of fields) {
    const ftext = f.textN;
    if (!ftext) continue;
    for (const z of (city.zoneIndex || [])) {
      for (const n of [z.nameN, z.nameArN]) {
        if (!n || n.length < 3 || !containsName(ftext, n)) continue;
        const hit = {
          zone: z.zone, zoneAr: z.zoneAr, zoneId: z.zoneId || null, count: z.count,
          tier: f.tier, field: f.key, fieldLabel: f.label,
          matched: n, matchedText: n === z.nameArN ? z.zoneAr : z.zone,
          exact: (f.rawN ?? ftext) === n || (f.exactAlt || []).includes(n), generic: !!z.generic,
        };
        const key = z.nameN + '|' + z.nameArN;
        const prev = best.get(key);
        if (!prev || betterHit(hit, prev) < 0) best.set(key, hit);
        break;
      }
    }
  }
  return [...best.values()].sort(betterHit);
}

// ─── §BOSTA::addressAliases — v2.28.0 (طلب أحمد 07-12-2026) ───
// قاموس مرادفات يدوي: «فليمنج = فليمينج». العميل بيكتب الاسم بصيغة والكتالوج
// عنده صيغة تانية (فليمينج)، والمحرك بيدوّر على الاسم الحرفي فبيقول «مفيش مطابقة».
// 🔴 **القاعدة اتجاهين** (مساواة مش استبدال): لو العنوان فيه أي طرف، بنضيف الطرف
//    التاني لنص الخانة **قبل** المطابقة. الإضافة (مش الاستبدال) هي اللي بتخلّي
//    القاموس شغّال سواء الكتالوج بيكتب الصيغة دي أو دي — والمحرك نفسه
//    (`containsName` · الترجيح · `dominates`) ما اتلمسش، فالقاموس **بيوسّع المدخل
//    بس** وكل حرّاس التغطية والغموض والمدينة المشكوك فيها شغّالين عليه عادي.
// 🔴 **المطابقة الناتجة تعتبر «تطابق كامل» لو الخانة كلها = أحد الطرفين** (`exactAlt`)،
//    وإلا الإضافة كانت هتخلّي «فليمنج» لوحدها جزئية بعد ما كانت كاملة.
// ⚠️ تمريرة واحدة، مفيش سلاسل (أ=ب · ب=ج لا تعني أ=ج) — التعدية كانت هتفتح باب
//    مطابقات لم يكتبها حد.
// ⚠️ التخزين في D1 (جدول `address_aliases` بيتعمل أول استخدام) — مشترك بين هبّ
//    الشحن والمخزن لأن الـ Worker واحد.
const ALIAS_MIN_LEN = 3, ALIAS_MAX_LEN = 60, ALIAS_MAX_RULES = 500, ALIAS_TTL_MS = 30000;
let aliasMemo = null;      // { at, value } — بيتمسح مع أي كتابة
let aliasTableReady = false;

async function ensureAliasTable(db) {
  if (aliasTableReady) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS address_aliases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    term TEXT NOT NULL,
    alias TEXT NOT NULL,
    term_n TEXT NOT NULL,
    alias_n TEXT NOT NULL,
    created_by TEXT,
    created_at TEXT NOT NULL
  )`).run();
  aliasTableReady = true;
}

// بترجّع { aliases: [{id, term, alias, termN, aliasN, createdBy, createdAt}], error }.
// ❌ الفشل مابيوقّفش الرفع (القاموس تحسين مطابقة مش شرط أمان) — بس **بيتبلّغ**
//    في `error` عشان الشاشة تقوله بدل ما المطابقة تضعف في صمت.
async function loadAddressAliases(env, { fresh = false } = {}) {
  if (!env || !env.DB) return { aliases: [], error: null };
  if (!fresh && aliasMemo && Date.now() - aliasMemo.at < ALIAS_TTL_MS) return aliasMemo.value;
  try {
    await ensureAliasTable(env.DB);
    const { results } = await env.DB.prepare(
      'SELECT id, term, alias, term_n, alias_n, created_by, created_at FROM address_aliases ORDER BY id'
    ).all();
    const value = { aliases: (results || []).map(r => ({
      id: r.id, term: r.term, alias: r.alias, termN: r.term_n, aliasN: r.alias_n,
      createdBy: r.created_by || '', createdAt: r.created_at,
    })), error: null };
    aliasMemo = { at: Date.now(), value };
    return value;
  } catch (e) {
    console.error('address_aliases:', e);
    return { aliases: [], error: String(e.message || e) };
  }
}

// 🔴 v2.35.0 (#71907) — المرادف بيتحط **مكان** الكلمة مش في آخر النص. «سيدي عبدالرحمن» مع
//    «عبدالرحمن = عبد الرحمن» كانت بتطلع «سيدي عبدالرحمن … عبد الرحمن»، فاسم الكتالوج
//    «سيدي عبد الرحمن» عمره ما يتلاقي. بنفس سوابق `containsName`.
function replaceName(textN, from, to) {
  const strip = x => x.startsWith('ال') && x.length - 2 >= 3 ? x.slice(2) : x;
  const bare = strip(from);
  let hay = ' ' + textN + ' ';
  for (const pre of NAME_PREFIXES) {
    hay = hay.split(' ' + pre + bare + ' ').join(' ' + pre + (pre.endsWith('ال') ? strip(to) : to) + ' ');
  }
  return hay.trim();
}

// توسيع نص خانة واحدة. بيرجّع { textN, exactAlt }.
// النص = الأصلي + نسخة لكل مرادف مطبَّق، مفصولين بـ«|» عشان مفيش اسم يتكوّن عبر الحد.
function applyAliasesToText(rawN, aliases) {
  if (!rawN || !aliases || !aliases.length) return { textN: rawN, exactAlt: [] };
  const add = [], exactAlt = [];
  for (const r of aliases) {
    for (const [a, b] of [[r.termN, r.aliasN], [r.aliasN, r.termN]]) {
      if (!a || !b) continue;
      if (rawN === a) exactAlt.push(b);
      if (containsName(rawN, a) && !containsName(rawN, b)) {
        const variant = replaceName(rawN, a, b);
        if (variant !== rawN && !add.includes(variant)) { add.push(variant); exactAlt.push(variant); }
      }
    }
  }
  return { textN: [rawN, ...add].join(' | '), exactAlt };
}

// ─── §BOSTA::zoneRules — v2.29.0 (طلب أحمد 07-12-2026) ───
// قواعد «كلمة في العنوان ← مدينة بوسطة (زون)» — «السيوف = المنتزه» · «الورديان = مينا البصل».
// 🔴 **قرار بشري صريح، مش تخمين محرك:** القاعدة بتتكتب يدوي وبتتربط بالمحافظة (`cityId`)
//    فالكلمة نفسها ممكن تبقى في محافظتين بمعنيين («السادات») من غير ما تتلخبط.
// 🔴 **شغّالة كملاذ أخير بس:** لو المحرك لقى مطابقة منطقة (أو زون محلي)، القاعدة
//    بتتجاهل نفسها. وأول ما تشتغل بتقفل `findCrossCity` — الاقتراح بتاعه على محافظة
//    تانية بيبقى ضوضاء قدام دليل محلي صريح (نفس مبدأ v2.4.0).
// 🔴 **النتيجة رفع بدرجة الزون** (`mode: 'zone'`) بنفس سلّم النزول الموجود، والزون بيتبعت
//    بالـ `zoneId` ومتحقَّق إنه موجود ومفتوح للتسليم في كتالوج بوسطة الحي — قاعدة
//    لزون اتشال/اتقفل **ما بتشتغلش** (وبتتعلّم `stale` في `get_zone_rules`).
// ⚠️ كلمتين لزونين مختلفين في نفس العنوان = **تعارض** → مفيش تطبيق، والصف يستنى الموظف.
// ⚠️ مطابقة الكلمة بنفس `containsName` (حدود كلمة + ال/و/وال) على نص الخانات بعد المرادفات.
const ZR_MIN_LEN = 3, ZR_MAX_LEN = 60, ZR_MAX_RULES = 500;
let zoneRuleMemo = null;
let zoneRuleTableReady = false;

async function ensureZoneRuleTable(db) {
  if (zoneRuleTableReady) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS address_zone_rules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    term TEXT NOT NULL,
    term_n TEXT NOT NULL,
    city_id TEXT NOT NULL,
    city_name TEXT,
    zone_id TEXT NOT NULL,
    zone_name TEXT,
    created_by TEXT,
    created_at TEXT NOT NULL
  )`).run();
  // v2.29.1: الاسم العربي بيتخزّن مع القاعدة. ALTER مش idempotent في SQLite — الخطأ «duplicate column» متوقّع ومتجاهَل.
  for (const col of ['city_name_ar', 'zone_name_ar']) {
    try { await db.prepare(`ALTER TABLE address_zone_rules ADD COLUMN ${col} TEXT`).run(); }
    catch (e) { if (!/duplicate column/i.test(String(e && e.message))) throw e; }
  }
  zoneRuleTableReady = true;
}

// نفس عقد `loadAddressAliases`: الفشل مابيوقّفش الرفع، بيتبلّغ في `error`.
async function loadZoneRules(env, { fresh = false } = {}) {
  if (!env || !env.DB) return { rules: [], error: null };
  if (!fresh && zoneRuleMemo && Date.now() - zoneRuleMemo.at < ALIAS_TTL_MS) return zoneRuleMemo.value;
  try {
    await ensureZoneRuleTable(env.DB);
    const { results } = await env.DB.prepare(
      'SELECT id, term, term_n, city_id, city_name, city_name_ar, zone_id, zone_name, zone_name_ar, created_by, created_at FROM address_zone_rules ORDER BY id'
    ).all();
    const value = { rules: (results || []).map(r => ({
      id: r.id, term: r.term, termN: r.term_n, cityId: r.city_id, cityName: r.city_name || '', cityNameAr: r.city_name_ar || '',
      zoneId: r.zone_id, zoneName: r.zone_name || '', zoneNameAr: r.zone_name_ar || '',
      createdBy: r.created_by || '', createdAt: r.created_at,
    })), error: null };
    zoneRuleMemo = { at: Date.now(), value };
    return value;
  } catch (e) {
    console.error('address_zone_rules:', e);
    return { rules: [], error: String(e.message || e) };
  }
}

// بترجّع null (مفيش قاعدة اشتغلت) | { zone, rule } | { conflict: [terms] }
function applyZoneRules(city, fields, rules) {
  if (!city || !rules || !rules.length) return null;
  const hits = [];
  for (const r of rules) {
    if (r.cityId !== city.cityId || !r.termN) continue;
    if (!fields.some(f => containsName(f.textN, r.termN))) continue;
    const z = (city.zoneIndex || []).find(x => x.zoneId && x.zoneId === r.zoneId);
    if (!z) continue;                                   // قاعدة قديمة/مقفولة — ما تشتغلش
    hits.push({ rule: r, zone: z });
  }
  if (!hits.length) return null;
  const ids = new Set(hits.map(h => h.zone.zoneId));
  if (ids.size > 1) return { conflict: hits.map(h => h.rule.term) };
  return hits[0];
}

function zoneRulePlan(city, hit) {
  const z = hit.zone;
  const entry = {
    kind: 'zone', cityId: city.cityId, cityName: city.cityName, cityNameAr: city.cityAr || '',
    zone: z.zone, zoneAr: z.zoneAr, zoneId: z.zoneId, districtCount: z.count,
    matchedText: hit.rule.term, fieldLabel: 'قاعدة',
  };
  return {
    mode: 'zone', ambiguous: false,
    zoneId: z.zoneId, zoneName: z.zone, zoneNameAr: z.zoneAr, zoneDistrictCount: z.count,
    localZones: [entry], crossCity: [], cityDoubt: false,
    zoneRule: { id: hit.rule.id, term: hit.rule.term, zoneId: z.zoneId },
  };
}

// ─── §BOSTA::addressFields ───
// خانات العنوان **منفصلة ومرتّبة بالأخصّية** — مش نص واحد ملزوق.
// 🔴 اللزق كان بيلغي المعلومة اللي بتحسم المطابقة: `city` = "سيدي سالم" أخصّ
//    بمراحل من ذكر "كفر الشيخ" وسط `address1`. من غير الترتيب ده الترجيح
//    بيرجع للطول، والطول بيكسب للمحافظة على المركز.
// 🆕 v2.31.0 (طلب أحمد · #69913) — «4 ش 60سيدي بشر قبلي» ← «4 ش 60 سيدي بشر قبلي».
//    العميل بيلزّق رقم الشارع/العقار في أول اسم المنطقة، و`containsName` بيدوّر على
//    حدود كلمة فالمنطقة ما بتتلقاش. الفصل **على جانب العنوان بس** وبين رقم وحرف
//    **عربي** بس (مش لاتيني: «B1» و«10th» أسماء كتالوج) — الكتالوج ما اتلمسش،
//    والنص اللي بيروح لبوسطة (`firstLine`) ما بيتغيّرش.
function splitDigitsFromArabic(s) {
  return String(s || '')
    .replace(/([0-9٠-٩])([\u0621-\u064A\u0671-\u06D3])/g, '$1 $2')
    .replace(/([\u0621-\u064A\u0671-\u06D3])([0-9٠-٩])/g, '$1 $2');
}

function addressFields(sa, aliases) {
  // ⚠️ `textN` بتتحسب هنا مرة واحدة عن قصد — `findCrossCity` بيلف على ٢٨ مدينة،
  //    وتطبيع النص جوّه اللفة كان بيتكرر ٢٨ مرة لكل أوردر بلا داعي.
  return [
    { key: 'city',     label: 'مدينة شوبيفاي', text: sa.city     || '' },
    { key: 'address1', label: 'العنوان',        text: sa.address1 || '' },
    { key: 'address2', label: 'العنوان ٢',      text: sa.address2 || '' },
  ].filter(f => f.text).map((f, i) => {
    const rawN = normText(splitDigitsFromArabic(f.text));
    // 🆕 v2.28.0: مرادفات يدوية — `rawN` بيفضل النص الأصلي (للتطابق الكامل)
    const { textN, exactAlt } = applyAliasesToText(rawN, aliases);
    return { ...f, tier: i, rawN, textN, exactAlt };
  });
}

// ─── §BOSTA::rankHits ───
// ترتيب الأولوية (الأقوى أولًا) — كل بند اتكتب لأنه صحّح حالة حقيقية:
//   ① غير عامّة تغلب العامّة  — "مصر الجديدة" تغلب "القاهرة"
//   ② الخانة الأخصّ تغلب      — `city` تغلب `address1` تغلب `address2`
//   ③ التطابق الكامل يغلب الجزئي داخل نفس الخانة
//   ④ الأطول يغلب **فقط لو الأقصر جوّه الأطول** — "مدينة نصر" تغلب "نصر"
// ⚠️ الطول لوحده **مش** فاصل: "المنصورة" و"اجا" في نفس العنوان مطابقتين
//    منفصلتين، والأطول فيهم مش الأصح. الحالة دي بترجع **غامضة** عمدًا —
//    ضغطة زيادة من الموظف أرخص من شحنة في فرع غلط.
const HIT_KEY = h => [h.generic ? 1 : 0, h.tier, h.exact ? 0 : 1];

function betterHit(a, b) {
  const ka = HIT_KEY(a), kb = HIT_KEY(b);
  for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i] - kb[i];
  return b.matched.length - a.matched.length;   // الأطول أولًا داخل نفس الطبقة
}
// b مهزومة حسمًا قدام a؟ (مش مجرد أقل ترتيبًا — لازم فرق في طبقة، أو احتواء)
function dominates(a, b) {
  const ka = HIT_KEY(a), kb = HIT_KEY(b);
  for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) {
    // 🔴 فرق الخانة (tier) بيحسم **بس** لو مرشح الخانة الأدنى جزء من مرشح
    //    الأعلى أو نفس المنطقة. منطقتين مختلفتين تمامًا في خانتين (#57280:
    //    city=«طنطا» و address1=«مركز قطور») = غموض معلَن مش حسم صامت.
    //    فرق العامّة (i=0) والتطابق التام (i=2) لسه بيحسموا زي ما هم.
    if (i === 1 && a.id !== b.id && a.tier < b.tier
        && !a.matched.includes(b.matched) && !b.matched.includes(a.matched)
        && !a.generic && !b.generic) return false;
    return ka[i] < kb[i];
  }
  // الأقصر **جوّه** الأطول = احتواء. الشرط على الطول مقصود: اسمين متطابقين
  // لمنطقتين مختلفتين غموض حقيقي، مش حسم عشوائي لأول واحدة في الترتيب.
  return a.matched.length > b.matched.length && a.matched.includes(b.matched);
}

// ─── §BOSTA::compoundParts — v2.36.0 (طلب أحمد 23-12-2026 · #71899) ───
// اسم منطقة مركّب «المقطم - الهضبه الوسطي» العميل بيكتبه بأي ترتيب («الهضبه الوسطي المقطم»).
// ⚠️ لازم **كل** الأجزاء في **نفس الخانة**، وكل جزء ≥٣ حروف. التقسيم على شرطة جنبها مسافة بس
//    (فـ«6-October» مابيتقسمش). الأجزاء من الاسم الخام لأن `normText` بتشيل الشرطة.
function compoundParts(rawName) {
  const parts = String(rawName || '').split(/\s+-\s*|\s*-\s+/).map(normText);
  return parts.length > 1 && parts.every(x => x.length >= 3) ? parts : null;
}

// ─── §BOSTA::matchDistrictsIn ───
// مطابقة مناطق مدينة واحدة على خانات العنوان. بترجّع كل الإصابات مرتّبة.
// ⚠️ `sourceList` بيسمح بمطابقة **المقفولة** بنفس الترجيح بالظبط (8.11) — من
//    غير ده كنا هنحتاج نسخة تانية من المنطق، ونسختين بيفترقوا = قرار مدينة
//    مختلف في شاشتين (نفس سبب قاعدة «محرك واحد» في 8.6a).
function matchDistrictsIn(city, fields, zoneOnly, sourceList) {
  const { list, fieldMissing } = availableDistricts(city);
  const source = sourceList || list;
  if (!source.length || !fields.length) return { hits: [], fieldMissing };

  let pool = source;
  if (zoneOnly) {
    const zEn = normText(zoneOnly.en), zAr = normText(zoneOnly.ar);
    pool = list.filter(d => {
      const dz = normText(d.zone), dza = normText(d.zoneAr);
      return (zEn && (dz === zEn || dza === zEn)) || (zAr && (dz === zAr || dza === zAr));
    });
  }

  const best = new Map();   // districtId → أحسن إصابة ليها
  for (const f of fields) {
    const ftext = f.textN;
    if (!ftext) continue;
    for (const d of pool) {
      for (const [n, rawName] of [[d.nameN, d.name], [d.nameArN, d.nameAr]]) {
        if (!n || n.length < 3) continue;
        if (!containsName(ftext, n)) {
          const parts = compoundParts(rawName);
          // كل جزء لازم يبقى في نفس نسخة النص (النسخ مفصولة بـ«|» — مرادفات v2.35.0)
          if (!parts || !ftext.split(' | ').some(t => parts.every(x => containsName(t, x)))) continue;
        }
        const isAr = n === d.nameArN;
        const hit = {
          id: d.id, name: d.name, nameAr: d.nameAr, zone: d.zone,
          // 🔴 مضافة (عمود «مدينة بوسطة» الجديد في الجدول) — الزون كان موجود
          //    جوّه `d` من `availableDistricts` أصلًا وبيتشال هنا؛ إعادة نقله
          //    مش حساب جديد، والمطابقة والـ payload ما اتغيّروش حرف.
          zoneAr: d.zoneAr, zoneId: d.zoneId || null,
          tier: f.tier, field: f.key, fieldLabel: f.label,
          matched: n, matchedText: isAr ? d.nameAr : d.name,
          exact: (f.rawN ?? ftext) === n || (f.exactAlt || []).includes(n), generic: !!d.generic,
        };
        const prev = best.get(d.id);
        if (!prev || betterHit(hit, prev) < 0) best.set(d.id, hit);
        break;
      }
    }
  }
  return { hits: [...best.values()].sort(betterHit), fieldMissing };
}

// ─── §BOSTA::matchDistrict ───
// بترجّع المرشحين المتنافسين: واحد = حسم · أكتر من واحد = غموض معلَن.
function matchDistrict(city, fields, zoneOnly, sourceList) {
  const { hits, fieldMissing } = matchDistrictsIn(city, fields, zoneOnly, sourceList);
  if (!hits.length) return { matches: [], fieldMissing };
  const top = hits[0];
  const matches = hits.filter(h => h === top || !dominates(top, h));
  return { matches, fieldMissing };
}

// ─── §BOSTA::findCrossCity ───
// 🟠 كاشف «المدينة مشكوك فيها» — بيشتغل **فقط** لما مفيش مطابقة جوّه المدينة
//    المحسوبة من الجدول. بيدوّر على اسم المنطقة في كتالوج بوسطة كله.
//
// ليه أصلًا: تصنيف بوسطة مش التقسيم الإداري (العبور إداريًا القليوبية وعند
// بوسطة تحت القاهرة)، وكمان العميل بيغلط في اختيار المحافظة (شبين الكوم على
// الغربية · دمياط الجديدة على القاهرة). الحالتين بيدّوا نفس العرض، والنتيجة
// **مش** «منطقة ناقصة» — دي **مدينة غلط**، يعني فرع وتسعيرة غلط.
//
// 🔴 اقتراح فقط — **ممنوع** التطبيق التلقائي. أسماء المناطق بتتكرر بين
//    المحافظات، وتحويل مدينة الشحنة تلقائيًا على مطابقة نصية = نفس الفخ اللي
//    جدول المحافظات المقفول اتكتب عشان يمنعه.
const CROSS_MIN_LEN      = 4;   // أقصر من كده بيلقّط ضوضاء
const CROSS_MAX_HITS     = 8;
const CROSS_MAX_PER_CITY = 3;   // ٨ اقتراحات كلها من مدينة واحدة ضوضاء مش مساعدة

function findCrossCity(catalog, fields, skipCityId) {
  const out = [];
  for (const c of catalog.cities) {
    if (c.cityId === skipCityId) continue;

    // ① مطابقة منطقة — بتحسم المدينة **والمنطقة** مع بعض
    const { hits } = matchDistrictsIn(c, fields, null);
    let taken = 0;
    for (const h of hits) {
      if (h.matched.length < CROSS_MIN_LEN || h.generic) continue;
      if (++taken > CROSS_MAX_PER_CITY) break;
      out.push({
        kind: 'district',
        // 🔤 الاسم العربي بيترجع جنب الإنجليزي **مش بدله** — الواجهة بتعرض
        //    العربي والـ payload بيبعت الإنجليزي (`districtId` فعليًا)، فالاتنين
        //    لازم يفضلوا موجودين في نفس الصف.
        cityId: c.cityId, cityName: c.cityName, cityNameAr: c.cityAr || '',
        districtId: h.id, districtName: h.name, districtNameAr: h.nameAr,
        // v2.37.0: `zoneId` — زرار «(مدينة) فقط» في جدول الواجهة على اقتراح منطقة
        zone: h.zone, zoneAr: h.zoneAr || '', zoneId: h.zoneId || null,
        matchedText: h.matchedText, fieldLabel: h.fieldLabel,
        _rank: [h.tier, h.exact ? 0 : 1, -h.matched.length],
      });
    }

    // ② مطابقة زون — بتحسم **المدينة فقط**. دي اللي بتلقط العبور: اسم المنطقة
    //    عند بوسطة "المنطقة 01 (العبور)" ومحدش بيكتبها، لكن الزون "العبور"
    //    هو نفسه اللي العميل كاتبه.
    let takenZ = 0;
    for (const z of matchZonesIn(c, fields)) {
      if (z.matched.length < CROSS_MIN_LEN || z.generic) continue;
      // الزون اللي مناطقه اتلقطت فوق مايتكررش كاقتراح منفصل
      if (out.some(o => o.cityId === c.cityId && normText(o.zone || '') === normText(z.zone))) continue;
      if (++takenZ > CROSS_MAX_PER_CITY) break;
      out.push({
        kind: 'zone',
        cityId: c.cityId, cityName: c.cityName, cityNameAr: c.cityAr || '',
        zone: z.zone, zoneAr: z.zoneAr, zoneId: z.zoneId || null, districtCount: z.count,
        matchedText: z.matchedText, fieldLabel: z.fieldLabel,
        // الزون بيترتّب جنب المناطق بنفس المفتاح — مافيش أفضلية لنوع على التاني،
        // الأخصّية هي اللي بتحكم
        _rank: [z.tier, z.exact ? 0 : 1, -z.matched.length],
      });
    }
  }
  out.sort((a, b) => {
    for (let i = 0; i < 3; i++) if (a._rank[i] !== b._rank[i]) return a._rank[i] - b._rank[i];
    return 0;
  });
  return out.slice(0, CROSS_MAX_HITS).map(({ _rank, ...rest }) => rest);
}

// ─── §BOSTA::findLocalZones ───
// نفس الفكرة فقط **جوّه المدينة الصح**: العنوان مطابقش أي منطقة، لكن مطابق زون.
// المدينة هنا مش غلط — الفايدة إن الموظف يفتح النافذة ويلاقي القايمة مقصورة
// على مناطق الزون ده (٧ مناطق بدل ٥٩٠) بدل ما يدوّر.
function findLocalZones(city, fields) {
  // 🔴 المدينة ممكن تبقى `null` لو cityId بتاع الجدول مش في الكتالوج الحي.
  //    من غير الحارس ده الدالة بترمي، والاستثناء بيطلع من `get_orders` /
  //    `fetch_candidates` **كله** — أوردر واحد بيوقّع القايمة كلها.
  if (!city) return [];
  return matchZonesIn(city, fields)
    .filter(z => z.matched.length >= CROSS_MIN_LEN && !z.generic)
    .slice(0, CROSS_MAX_PER_CITY)
    .map(z => ({
      kind: 'zone', cityId: city.cityId, cityName: city.cityName, cityNameAr: city.cityAr || '',
      zone: z.zone, zoneAr: z.zoneAr, zoneId: z.zoneId || null, districtCount: z.count,
      matchedText: z.matchedText, fieldLabel: z.fieldLabel,
    }));
}

// ─── §BOSTA::resolveAddress ───
// خوارزمية اختيار شكل العنوان لكل أوردر (SPEC §٥.٤):
//   province → cityId حتميًا من الجدول المقفول (ممنوع مطابقة نصية بديلة)
//   مطابقة منطقة واحدة  → الشكل (أ): { city, districtId, firstLine }        · موثّق
//   محافظة خاصة بلا مطابقة → الشكل (ب): { city, cityId, districtName, … }   · موثّق
//   زون واحد بلا مطابقة منطقة → الشكل (د): { zoneId, firstLine }            · غير موثّق
//   أكتر من مطابقة أو مفيش → الشكل (ج): { city, firstLine }                 · غير موثّق
//   طابق منطقة **مقفولة للتسليم** → وقف الصف، مفيش رفع أصلًا (8.11)
// 🔴 السلّم **منطقة ← زون ← محافظة** (8.5) — والعقد بيتغيّر مع الدرجة:
//    المنطقة على العقد الموثّق (②) · الزون والمحافظة على غير الموثّق (①).
//    `zoneId` على ② بيرجّع 400، و`districtName` على ① بيرجّع 400 `3002`.
function resolveAddress(order, catalog) {
  ensureNormalized(catalog);
  const sa = order.shippingAddress || {};
  const provinceRaw = sa.province || '';
  const codeRaw     = sa.provinceCode || '';

  let row = PROVINCE_BY_CODE.get(String(codeRaw).toUpperCase())
         || PROVINCE_BY_NAME.get(String(provinceRaw).toLowerCase())
         || null;

  const fields = addressFields(sa, catalog.aliases);

  // North Coast — مدينة بوسطة مالهاش مقابل في شوبيفاي
  const normAddr = fields.map(f => f.textN).join(' ');
  const isNorthCoast = NORTH_COAST.hints.some(h => normAddr.includes(normText(h)));
  if (isNorthCoast && (row?.province === 'Matrouh' || row?.province === 'Alexandria')) {
    row = { province: row.province, code: row.code, cityId: NORTH_COAST.cityId, cityName: NORTH_COAST.cityName };
  }

  if (!row) {
    return {
      ok: false,
      error: `المحافظة "${provinceRaw || codeRaw || '—'}" مش في جدول ecommoda-constants §3.5 — ` +
             `تتسجّل هناك الأول، ممنوع التخمين`,
    };
  }

  const city = catalog.cities.find(c => c.cityId === row.cityId) || null;
  if (!city) {
    // جدول المحافظات مقفول وحتمي، فالحالة دي معناها **كتالوج بوسطة اتغيّر**.
    // بتتقال بالاسم بدل ما تتدهور لـ«مفيش مطابقة منطقة» صامتة — اللي كانت
    // هتشحن على المدينة الغلط. (اتمسكت في `tests/re-payload.test.cjs` ⑨.)
    return {
      ok: false,
      error: `محافظة بوسطة "${row.cityName}" (${row.cityId}) مش موجودة في الكتالوج الحي — `
           + 'كتالوج بوسطة اتغيّر. راجع الجدول في ecommoda-constants §3.5.',
    };
  }
  const { matches, fieldMissing } = matchDistrict(city, fields, row.zoneOnly);

  const base = {
    // v2.36.0 — مدن مكتوبة في العنوان، بتتعرض كأزرار مع «احتمالات متعددة» بس
    addressZones: matches.length > 1 ? findLocalZones(city, fields) : [],
    ok: true,
    province: row.province,
    cityId: row.cityId,
    cityName: row.cityName,
    // 🔤 اسم المحافظة بالعربي من كتالوج بوسطة نفسه (`otherName`) — **مش ترجمة
    //    عندنا**. جدول المحافظات المقفول (§3.5) إنجليزي بس، والاسم العربي
    //    موجود في الكتالوج الحي، فبيتقرا من المدينة اللي الجدول وصل لها.
    //    ⚠️ بيترجع **جنب** `cityName` مش بدله: العرض بيقرا العربي والـ payload
    //    بيبعت `city: plan.cityName` الإنجليزي — ده هو اللي بوسطة بتفهمه.
    cityNameAr: city.cityAr || '',
    catalogWarning: fieldMissing ? 'dropOffAvailability غايب من كتالوج بوسطة — المطابقة اتعطّلت' : null,
    candidates: matches.map(m => ({
      id: m.id, name: m.name, nameAr: m.nameAr, zone: m.zone,
      // v2.35.0 — لاختيار «المدينة فقط» من الجدول (الواجهة بتبعت `zoneId` والـ Worker بيتحقق منه)
      zoneAr: m.zoneAr || '', zoneId: m.zoneId || null,
      matchedText: m.matchedText, fieldLabel: m.fieldLabel,
    })),
    crossCity: [],
    localZones: [],
    blockedDistricts: [],
  };

  if (matches.length === 1) {
    // 🔴 **`districtZoneId`/`districtZoneName`/`districtZoneNameAr`** — مش
    //    `zoneId`/`zoneName`. دول للعرض بس (عمود «مدينة بوسطة» في الجدول):
    //    الزون اللي المنطقة المطابقة تابعة له في الكتالوج. `plan.zoneId`/
    //    `zoneName` اسم محجوز لدرجة الرفع بالزون (`mode: 'zone'`) وسلّم
    //    النزول (`fallbackZoneId` بيقرا `planUsed.zoneId`) — استخدامه هنا كان
    //    هيخلّي أي صف منطقة عادي يبان وكأنه ليه زون احتياطي للنزول عليه.
    return { ...base, mode: 'district', districtId: matches[0].id,
             districtName: matches[0].name, districtNameAr: matches[0].nameAr || '',
             districtZoneId: matches[0].zoneId || null, districtZoneName: matches[0].zone || '',
             districtZoneNameAr: matches[0].zoneAr || '' };
  }
  if (matches.length === 0 && row.zoneOnly) {
    // §٥.٥ — محافظة اتلغت إداريًا، بتتبعت كزون جوه مدينة تانية
    return { ...base, mode: 'zoneName', districtName: row.zoneOnly.en,
             districtNameAr: row.zoneOnly.ar || '' };
  }
  if (matches.length === 0) {
    // 🔴 قبل أي نزول درجة: هل العنوان طابق منطقة **مقفولة للتسليم**؟
    //    (`bosta-api-helper` 8.5 خطوة ٠ · 8.11). لو أيوه، ده **مش** نقص مطابقة —
    //    ده عنوان **برّه تغطية بوسطة**، والنزول للمحافظة بيشتري شحنة هترجع.
    //    الصف بيتوقف باسم المنطقة صريح عشان الموظف يحوّله لخدمة العملاء.
    const { blocked } = availableDistricts(city);
    if (blocked.length) {
      const { matches: blockedHits } = matchDistrict(city, fields, row.zoneOnly, blocked);
      if (blockedHits.length) {
        return {
          ...base,
          mode: 'coverageBlocked',
          ambiguous: false,
          blockedDistricts: blockedHits.map(m => ({
            id: m.id, name: m.name, nameAr: m.nameAr, zone: m.zone,
            matchedText: m.matchedText, fieldLabel: m.fieldLabel,
          })),
        };
      }
    }

    // مفيش مطابقة منطقة جوّه المدينة. بندوّر على:
    //   ① زون جوّه **نفس** المدينة — المدينة صح، والزون بيقصّر القايمة للموظف
    //   ② منطقة أو زون في **مدينة تانية** — دي حالة «المدينة مشكوك فيها»
    const localZones = findLocalZones(city, fields);
    // 🆕 v2.29.0 — قاعدة «كلمة ← مدينة بوسطة» (ملاذ أخير): بس لو مفيش زون محلي.
    let zoneRuleConflict = null;
    if (!localZones.length) {
      const zr = applyZoneRules(city, fields, catalog.zoneRules);
      if (zr && zr.zone) return { ...base, ...zoneRulePlan(city, zr) };
      if (zr && zr.conflict) zoneRuleConflict = zr.conflict;
    }
    // 🔴 **المطابقة المحلية أسبق — والبحث برّه المحافظة مابيحصلش أصلًا لما تكون
    //    موجودة** (v2.4.0 · قرار أحمد 15-09-2026). الأسماء بتتكرر بين المحافظات:
    //    «السادات» مدينة حقيقية في **المنوفية وفي البحيرة** (مدينتين مختلفتين
    //    فعلًا)، فأوردر المنوفية اللي عنوانه طابق مدينة السادات **جوّه
    //    المنوفية** كان بياخد 🟠 على اقتراح البحيرة ويتوقف عن الرفع — واقتراح
    //    الضغطة الواحدة كان **بينقله للمحافظة الغلط** (#54863، مقيس 15-09-2026).
    //    المحافظة محسومة من الجدول المقفول، فمطابقة جوّاها **دليل مؤكِّد** لها:
    //    مطابقة نفس الاسم في محافظة تانية بقت ضوضاء، مش شك.
    //    ⚠️ الكاشف **لسه شغّال زي ما هو** لما مفيش أي مطابقة محلية — دي الحالة
    //    اللي اتكتب عشانها (العبور تحت القاهرة · شبين الكوم على الغربية ·
    //    دمياط الجديدة على القاهرة) وهي متغطّاة في `tests/zone-cross-city` و
    //    `tests/address-matching`.
    const crossCity = localZones.length ? [] : findCrossCity(catalog, fields, row.cityId);
    // 🟠 الشك في المدينة بيتعلن **فقط** لما فيه اقتراح في مدينة تانية.
    //    زون جوّه نفس المدينة مش شك — دي مساعدة في اختيار المنطقة.
    const cityDoubt = crossCity.length > 0;

    // 🔴 درجة الزون — السلّم **منطقة ← زون ← محافظة** (`bosta-api-helper` 8.5
    //    درجة ٤ · 8.10). مثبتة بالقياس مش نظرية: شحنتان نفس المحافظة ونفس
    //    اليوم ونفس الراسل، الفرق الوحيد الزون → `G-02 · OCTOBER HUB` مقابل
    //    `G-08 · NEW OCTOBER HUB`. «المحافظة فقط» **مش** بلا فرز — بتاخد **هب
    //    افتراضي**، فالفرق هو «هب محدد ضد هب افتراضي»، وتحويلة زيادة على
    //    العنوان اللي زونه بعيد عن الافتراضي.
    // ⚠️ الشرط الإلزامي: **زون واحد بالظبط** — أكتر من زون = غموض، والاختيار
    //    بينهم تخمين. الحالة دي بتفضل `province` والاقتراحات بتتعرض في النافذة.
    // 🔴 وكان فيه شرط تاني **«مفيش شك في المدينة»** (الزون بيحسم المدينة 8.10.1،
    //    فرفعه فوق شك قايم بيثبّت المدينة المشكوك فيها بدل ما الموظف يراجعها).
    //    الشرط ده بقى **مستحيل يتكسر** من v2.4.0 وماعادش مكتوب: `cityDoubt` بقى
    //    مشروط بإن `localZones` فاضية، والسطر ده أصلًا بيطلب زون محلي واحد —
    //    فالحالتين مايتقابلوش. ⚠️ **ولو حد رجّع البحث برّه المحافظة فوق مطابقة
    //    محلية، الشرط ده لازم يرجع معاه** وإلا الزون بيثبّت مدينة مشكوك فيها.
    const zoneTier = (localZones.length === 1 && localZones[0].zoneId)
      ? localZones[0] : null;
    if (zoneTier) {
      return {
        ...base, mode: 'zone', ambiguous: false,
        zoneId: zoneTier.zoneId, zoneName: zoneTier.zone, zoneNameAr: zoneTier.zoneAr,
        zoneDistrictCount: zoneTier.districtCount,
        localZones, crossCity, cityDoubt,
      };
    }

    // 🔴 «🔍 مرشّح تلقائي» (المرساة) اتلغى نهائيًا v2.14.0 — الصف اللي ماله
    //    مطابقة منطقة (وماله زون محلي واحد) بيوقع هنا على طول على `province`،
    //    بلا أي محاولة تخمين من كلمة واحدة.
    return {
      ...base, mode: 'province', ambiguous: false,
      localZones, crossCity, cityDoubt,
      ...(zoneRuleConflict ? { zoneRuleConflict } : {}),
    };
  }
  // ❓ أكتر من مطابقة — **مفيش مرساة هنا عن قصد**: المرشحين متثبّتين أول
  //    القايمة، وبحث جاهز بيخفيهم بنفس القاعدة اللي فوق.

  // 🎯 (قرار أحمد 26-09-2026 — **اتلغى بادجه المستقل بقرار أحمد 27-09-2026**)
  //    **احتمالين بالظبط**، وواحد منهم بس اسمه == اسم الزون (المدينة) اللي
  //    الاتنين تابعين له — زي منطقة «بلقاس» جوّه مدينة بوسطة «بلقاس» نفسها
  //    (#55191). بوسطة بتسمّي منطقة «مركز المدينة» بنفس اسم المدينة نفسها
  //    كتير، فتكرار الاسم ده إشارة إن المطابقة دي صدفة تسمية مش عنوان العميل
  //    — والاحتمال **التاني** غير المكرر هو الأقرب للعنوان الحقيقي. بيترفع
  //    عليه تلقائيًا بلا مراجعة يدوية، **وبقى بيرجع بنفس شكل مطابقة واحدة
  //    بالظبط** (`mode: 'district'` بلا أي علم تمييز) — قرار أحمد إن الحالة
  //    دي تتعرض «مطابقة مؤكَّدة» زي أي مطابقة كاملة، مش حالة وسطى ليها بادج
  //    وتحذير مستقلين. الاستبعاد نفسه (تفضيل الاحتمال غير المكرر) فضل زي ما
  //    هو — اللي اتشال هو **التمييز** بس.
  //    ⛔ **العدد لازم يبقى ٢ بالظبط.** ٣ احتمالات فأكتر بتفضل `ambiguous`
  //    زي ما هي — نفس القاعدة تبقى تخمين أضعف مع مرشحين تلاتة فأكتر (مين
  //    المكرر ومين الصح مش واضح زي حالة الاتنين بالظبط)، فالمراجعة اليدوية
  //    (`rowNeedsManualAddressConfirm` في الواجهة) لازم تفضل شغّالة.
  //    ⚠️ ولو الاتنين مشتركين الاسم مع الزون (أو ولا واحد فيهم)، الحسم مش
  //    واضح والقاعدة **ما بتطبّقش** — بيفضلوا `ambiguous` زي أي وقت تاني.
  if (matches.length === 2) {
    const sameZone = matches.map(m => {
      const n = normText(m.name), zn = normText(m.zone);
      const na = normText(m.nameAr || ''), zna = normText(m.zoneAr || '');
      return (!!n && !!zn && n === zn) || (!!na && !!zna && na === zna);
    });
    if (sameZone[0] !== sameZone[1]) {
      const pick = matches[sameZone[0] ? 1 : 0];
      return {
        ...base, mode: 'district', ambiguous: false,
        districtId: pick.id, districtName: pick.name, districtNameAr: pick.nameAr || '',
        districtZoneId: pick.zoneId || null, districtZoneName: pick.zone || '',
        districtZoneNameAr: pick.zoneAr || '',
      };
    }
  }
  // 🆕 v2.29.0 — غموض كل مرشحينه جوّه **نفس** الزون وفيه قاعدة ليه: الزون محسوم.
  {
    const zr = applyZoneRules(city, fields, catalog.zoneRules);
    if (zr && zr.zone && matches.every(m => m.zoneId && m.zoneId === zr.zone.zoneId))
      return { ...base, ...zoneRulePlan(city, zr) };
  }
  // 🆕 v2.30.0 (09-12-2026 · طلب أحمد · #69796) — **كل المرشحين في نفس الزون
  //    (= «المدينة» في العرض)** → الرفع بالزون تلقائيًا (`mode: 'zone'`،
  //    «المدينة فقط»). الغموض بين مناطق جوّه زون واحد مابيغيّرش الفرع ولا
  //    التسعيرة (الزون هو اللي بيحدد الهب)، فمفيش داعي لمراجعة يدوية. ⚠️ لازم
  //    كل المرشحين يكون ليهم `zoneId` ونفس القيمة — مرشح من غير زون أو بزون
  //    تاني = غموض حقيقي ويفضل `ambiguous`. وبيتحقق إن الزون في فهرس المدينة
  //    (نفس شرط `applyZoneRules`) عشان الـ payload بيبعت `zoneId` وبس.
  {
    const zid = matches[0].zoneId;
    if (zid && matches.every(m => m.zoneId === zid)) {
      const z = (city.zoneIndex || []).find(x => x.zoneId === zid);
      if (z) {
        const entry = {
          kind: 'zone', cityId: city.cityId, cityName: city.cityName, cityNameAr: city.cityAr || '',
          zone: z.zone, zoneAr: z.zoneAr, zoneId: z.zoneId, districtCount: z.count,
          matchedText: matches.map(m => m.matchedText).filter(Boolean).join(' · '),
          fieldLabel: 'مناطق متطابقة في نفس الزون',
        };
        return {
          ...base, mode: 'zone', ambiguous: false,
          zoneId: z.zoneId, zoneName: z.zone, zoneNameAr: z.zoneAr,
          zoneDistrictCount: z.count,
          localZones: [entry], crossCity: [], cityDoubt: false,
          sameZoneAmbiguity: true,
        };
      }
    }
  }
  return { ...base, mode: 'province', ambiguous: true };
}

// ─── §BOSTA::buildAddressObject ───
// 🔴 شكل العنوان **بيتغيّر بالدرجة، والعقد بيتغيّر معاه** (`bosta-api-helper`
//    8.5 · 8.10.4). الدالة دي هي المصدر الوحيد للشكل ده في الأداة كلها — الشحن
//    العادي والاسترجاع والاستبدال بيقروا منها، عشان مايبقاش فيه تلات نسخ
//    بتفترق (نفس سبب قاعدة «محرك واحد» في 8.6a: المدينة بتحدد **الفرع
//    والتسعيرة**، فنسختين بتفترقوا = شحنتين لنفس العنوان على مدينتين).
//
//   الدرجة      | العقد            | الحقول
//   ────────────┼──────────────────┼─────────────────────────────────────────
//   district    | ② موثّق          | city + districtId
//   zoneName    | ② موثّق          | city + cityId + districtName (اسم زون — 8.10.3)
//   zone        | ① غير موثّق      | zoneId **لوحده**
//   province    | ① غير موثّق      | city بالاسم فقط
//
// 🔴 ممنوع الخلط: `zoneId` على ② بيرجّع 400
//    (`must contain at least one of [districtId, districtName]`)، و`districtName`
//    على ① بيرجّع 400 `Zone Not Found` · 3002 حتى لو الاسم زون صحيح ١٠٠٪.
// ⚠️ على درجة الزون **مابنبعتش `city`** — بوسطة بتستنتج المدينة من الزون
//    (مقيس: `zoneId` لوحده بنص عنوان محايد رجّع المدينة صح — 8.10.1)، وبعتها
//    جنبه مالوش أثر (T2 وT3 نتيجتهم متطابقة). الأبسط إنه مايتبعتش.
function buildAddressObject(plan, mode, firstLine) {
  // 🔴 الحقل الصح `city` — مش `cityName`. الڤاليديتور مش شايف `cityName` أصلًا
  //    وبيتجاهله بصمت، فأي نسخ حرفي من داشبورد بوسطة بيقع في الفخ ده (8.2).
  if (mode === 'zone')     return { zoneId: plan.zoneId, firstLine };
  if (mode === 'district') return { city: plan.cityName, districtId: plan.districtId, firstLine };
  if (mode === 'zoneName') return { city: plan.cityName, cityId: plan.cityId,
                                    districtName: plan.districtName, firstLine };
  return { city: plan.cityName, firstLine };
}

// ─── §BOSTA::resolveZoneOverride ───
// 🔴 الزون المختار يدويًا بيتحقّق **زي المنطقة بالظبط**: لازم يكون موجود في
//    مدينة الرفع ومن مناطق متاحة للتسليم. مش لاقيينه = **وقف الصف**، مش رجوع
//    صامت لدرجة تانية — الموظف اختار صراحةً، والرفع على حاجة تانية من غير ما
//    يعرف = شحنة بفلوس على عنوان مش اللي وافق عليه.
// ⚠️ والبحث على `zoneId` مش على الاسم: الاسم بيتكرر بين المدن، والـ id هو
//    اللي بيترفع فعلًا (`bosta-api-helper` 8.10.4).
function resolveZoneOverride(catalog, cityId, zoneId) {
  const city = catalog.cities.find(c => c.cityId === cityId);
  const { list } = availableDistricts(city);
  const hit = list.find(d => d.zoneId && d.zoneId === zoneId);
  if (!hit) return null;
  return { zoneId: hit.zoneId, zoneName: hit.zone || hit.zoneAr || '' };
}

// ─── §BOSTA::addressDegree ───
// درجة العنوان اللي اتبعت فعلًا — بتتسجّل في D1 جنب `contract_used`.
// 🔴 `contract_used` **لوحده بقى ناقص** (8.10.4): الزون والمحافظة الاتنين
//    بيروحوا على العقد غير الموثّق، فالعمود مش بيفرّق بينهم. من غير الدرجة
//    مفيش طريقة نقيس بعدين نسبة كل درجة — وده قياس مطلوب في أول أسبوع تشغيل.
// ⚠️ الوصف اللي الموظف بيقراه في «الإجراءات» لازم يقول **الدرجة** مش العقد:
//    الزون والمحافظة الاتنين على نفس العقد، فوصفهم بالعقد بيخلي الاتنين
//    «بالمحافظة» — والموظف مش هيعرف إن الشحنة دي اتفرزت على هب الزون.
const DEGREE_LABEL = { district: 'بالمنطقة', zone: 'بالزون', province: 'بالمحافظة' };

function addressDegree(mode) {
  if (mode === 'district' || mode === 'zoneName') return 'district';
  if (mode === 'zone') return 'zone';
  return 'province';
}

// ─── §BOSTA::nextAddressDegree ───
// 🔴 النزول درجة بيحصل **لما اللي فوقه يفشل فقط** (8.5 خطوة ٦) — ومصدره
//    `errorCode` بوسطة، مش تخمين. النزول بيرجّع الدرجة الجاية أو `null`:
//      district/zoneName + `3003` (District Not Found) → زون لو فيه، وإلا محافظة
//      zone + `3002`/`3000` (Zone Not Found / عنوان ناقص) → محافظة
//    ⚠️ `errorCode` **نص مش رقم** — المقارنة بالرقم معناها إن الرجوع ده عمره
//       ما هيشتغل، وشحنة كان ممكن تعدّي بتتحسب فشل.
// 🔴 `zoneId` بيتبعت **من برّه** عن قصد، مابيتقراش من الخطة هنا: لما الموظف
//    يعدّل المدينة يدويًا، الزونات المحسوبة بتبقى بتاعة المدينة **الأصلية** —
//    والنزول عليها بيبعت الشحنة على المدينة اللي الموظف رفضها، في صمت. القرار
//    ده بتاع اللي شايف التعديل، مش بتاع الدالة دي.
function nextAddressDegree(mode, errorCode, zoneId) {
  const code = errorCode == null ? null : String(errorCode);
  if ((mode === 'district' || mode === 'zoneName') && code === '3003') {
    return zoneId ? 'zone' : 'province';
  }
  if (mode === 'zone' && (code === '3002' || code === '3000')) return 'province';
  return null;
}

// ─── §BOSTA::s1Description ───
// 🔴 مصدر واحد لوصف المنتجات: اللي بيتبعت لبوسطة = اللي المعاينة في تاب «إعادة رفع» بتعرضه.
function s1Description(lines) {
  return lines
    .map(li => `${li.sku || li.title || '-'} / ${li.variantTitle || '-'} x${li.currentQuantity}`)
    .join(' + ').slice(0, 900);
}

// ─── §BOSTA::buildDeliveryPayload ───
function buildDeliveryPayload(order, plan, mode) {
  const sa = order.shippingAddress || {};
  const orderNumber = String(order.name || '').replace(/^#/, '');

  const fullName  = (sa.name || `${sa.firstName || ''} ${sa.lastName || ''}`).trim();
  const parts     = fullName.split(/\s+/).filter(Boolean);
  const firstName = sa.firstName || parts[0] || '';
  const lastName  = sa.lastName  || parts.slice(1).join(' ');

  const phone   = wirePhone(sa.phone);
  const second  = wirePhone(order.phone);
  const sendSecond = second && normPhone(second) !== normPhone(phone);

  // 🔴 السالب هنا معناه **العميل دفع زيادة**، يعني مفيش حاجة تتحصّل → `0`.
  //    لحد v2.0.1 كان السطر ده `Math.abs`، وده كان **بيناقض تعليقه نفسه**:
  //    `-200` كانت بتتحوّل لـ«حصّل منه 200» — تحصيل من عميل دافع زيادة أصلًا.
  //    ✅ **مؤكَّد من أحمد 14-09-2026: السالب مستحيل هنا، و`0` وارد.** يعني لو
  //    قيمة سالبة ظهرت أصلًا فهي **بيانات غلط** — والحارس بيمنعها من تتحوّل
  //    لتحصيل بدل ما يعكسها. و`cod: 0` عدّى عند بوسطة فمحتاجش معالجة خاصة.
  //    ⚠️ وبوسطة **بتقبل `cod` سالب على `type 10`** (مقيس 14-09-2026: `-500`
  //    عدّى 200، و`3008` بيمسك تحت `-2000`) — يعني مفيش أي حاجة عندها بتمسك
  //    الحالة دي، والحارس الوحيد هو السطر ده. (`bosta-api-helper` 8d ④.)
  //    **وممنوع نسخ السطر ده لأي مسار استرجاع أو استبدال** — هناك السالب
  //    بيتبعت بإشارته (`§RE-UPLOAD::resolveCod`) وهو **الوضع الطبيعي**.
  const cod = Math.max(0, Number(order.totalOutstandingSet?.presentmentMoney?.amount || 0));
  const goods = Math.abs(Number(order.currentSubtotalPriceSet?.presentmentMoney?.amount || 0));

  const lines = (order.lineItems?.nodes || []).filter(li => (li.currentQuantity || 0) > 0);
  const itemsCount = lines.reduce((s, li) => s + (li.currentQuantity || 0), 0);
  const description = s1Description(lines);

  const firstLine = [
    [sa.address1, sa.address2].filter(Boolean).join(' - '),
    `${sa.city || ''}- ${sa.province || ''}`,
  ].filter(Boolean).join(', ').trim();

  // 🔴 الحقل الصح `city` — مش `cityName`. الڤاليديتور مش شايف cityName أصلاً
  //    وبيتجاهله بصمت، فأي نسخ حرفي من داشبورد بوسطة بيقع في الفخ ده.
  const dropOffAddress = buildAddressObject(plan, mode, firstLine);

  const receiver = { firstName, phone };              // الإلزامي الموثّق
  if (lastName)   receiver.lastName  = lastName;
  if (fullName)   receiver.fullName  = fullName;      // اختياري — يتبعت **مع** firstName مش بدلها
  if (sendSecond) receiver.secondPhone = second;      // بيقلّل فشل التوصيل (~3% من الأوردرات)

  const payload = {
    type: BOSTA_TYPE_BY_JOB[JOB_S1],
    cod,
    // قيمة البضاعة — مش الفلوس المحصّلة. محروسة بين GOODS_MIN وGOODS_MAX فوق.
    // ⚠️ وليها **تكلفة مباشرة**: بوسطة بتحسب `pricing.insuranceFee` تلقائيًا =
    //    **`clamp(1% , 10 , 50)`** — مش ١٪ مجردة (`bosta-api-helper` 8.9،
    //    اتصحّحت في v5.0.0: القياس القديم 2600 → 26 صادف إنه جوه المدى فالحدين
    //    ما بانوش. المقيس: 100 → 10 · 4500 → 45 · 49000 → 50).
    // 🔴 و`shipmentFees` **شامل التأمين أصلًا** مش زايد عليه — أي حساب تكلفة
    //    بيجمع `shipmentFees + insuranceFee` بيعدّ التأمين مرتين.
    goodsInfo: { amount: goods },
    receiver,
    dropOffAddress,
    specs: {
      packageType: 'Parcel',                          // 🔴 "Small" مش قيمة موثّقة في أي حقل
      size: 'SMALL',                                  // 🔴 حقل منفصل، بالكابيتال
      packageDetails: { itemsCount, description },
    },
    businessLocationId: BOSTA_LOCATION_ID,
    businessReference:       '#' + orderNumber,       // 🔴 بالهاش — من غيره كل أدوات EcomModa مش هتلاقي الشحنة
    // 🔴 القيمة دي **محجوزة لأداة رفع S1 دي بالذات** (`bosta-api-helper` 8.3،
    //    مقيس حيًا 10-09-2026). الفرادة عند بوسطة على **الحساب كله وعبر كل
    //    أنواع الشحنات**، و`terminate` بيحررها. يعني أي أداة تانية ترفع شحنة
    //    على نفس الأوردر (استرجاع/استبدال) لازم قيمة مختلفة وإلا `400 · 11000`.
    //    أداة الاسترجاع/الاستبدال بتبعت `#12345-R{n}` / `#12345-EX{n}`.
    uniqueBusinessReference: orderNumber,
    allowToOpenPackage: ALLOW_OPEN_PKG,
    flexShippingInfo: { isOrderEligible: true, amountToBeCollected: FLEX_AMOUNT },
  };
  if (order.note) payload.notes = String(order.note).slice(0, 500);   // الاسم الرسمي `notes`
  return payload;
}

// ─── §BOSTA::validateOrder ───
// اللي بيمنع الرفع أصلاً — بيتعرض للموظف قبل ما يضغط، مش بعد الفشل.
function validateOrder(order, plan, override) {
  const problems = [];
  const sa = order.shippingAddress || {};
  if (!plan.ok) { problems.push(plan.error); return problems; }
  if (!wirePhone(sa.phone) || normPhone(sa.phone).length < 8) problems.push('رقم تليفون الشحن ناقص أو غير صالح');
  const fullName = (sa.name || `${sa.firstName || ''} ${sa.lastName || ''}`).trim();
  if (!fullName) problems.push('اسم المستلم فاضي — firstName إلزامي عند بوسطة');
  const firstLineLen = [sa.address1, sa.address2, sa.city, sa.province].filter(Boolean).join(' ').length;
  if (firstLineLen <= 5) problems.push('العنوان أقصر من الحد الأدنى (أكتر من ٥ حروف)');
  const cod = Math.max(0, Number(order.totalOutstandingSet?.presentmentMoney?.amount || 0));
  if (cod > COD_MAX) problems.push(`قيمة التحصيل ${cod.toLocaleString('en-US')} أعلى من الحد الموثّق ${COD_MAX.toLocaleString('en-US')}`);
  problems.push(...goodsProblems(Math.abs(Number(order.currentSubtotalPriceSet?.presentmentMoney?.amount || 0))));
  problems.push(...coverageProblems(plan, override));
  return problems;
}

// ─── §BOSTA::goodsProblems ───
// 🔴 حارس `goodsInfo.amount` — لازم **قبل** النداء، مش اكتشاف الحد من رد بوسطة.
//    خارج المدى بيرجّع `400 · errorCode 41591` برسالة بتتكلم عن «قيمة الطرد»
//    مش عن حد أدنى، فالموظف بيقرا رفض مبهم على أوردر سليم تمامًا.
//    (`bosta-api-helper` 8.4 · 8.9 — الحد **مش موثّق في الـ spec خالص**.)
function goodsProblems(goods) {
  const v = Number(goods) || 0;
  if (v < GOODS_MIN) {
    return [`قيمة البضاعة ${v.toLocaleString('en-US')} أقل من الحد الأدنى عند بوسطة `
          + `(${GOODS_MIN}) — الشحنة هتترفض بـ errorCode 41591. راجع الأوردر أو ارفعه يدويًا.`];
  }
  if (v > GOODS_MAX) {
    return [`قيمة البضاعة ${v.toLocaleString('en-US')} أعلى من الحد الأقصى عند بوسطة `
          + `(${GOODS_MAX.toLocaleString('en-US')}) — الشحنة هتترفض بـ errorCode 41591.`];
  }
  return [];
}

// ─── §BOSTA::coverageProblems ───
// 🔴 العنوان طابق منطقة **مقفولة للتسليم** = برّه تغطية بوسطة (8.11). الوقف هنا
//    مش تشدّد: النزول لمسار المحافظة بيشتري شحنة بفلوس ترجع بعد أيام بـ
//    *outside Bosta's delivery coverage area*. المسار الصح تحويل لخدمة العملاء.
//
// 🔴 **استثناءات: منطقة اختارها الموظف بإيده** (`override.districtId`) —
//    الوقف قايم على إن **المطابقة التلقائية** وصلت لمنطقة مقفولة؛ الموظف اللي
//    فتح النافذة وحدد منطقة تانية بدّل نتيجة المطابقة دي بالكامل، والـ payload
//    بيبعت `districtId` بتاعه هو. والمنطقة المختارة بتتحقق بعد كده من
//    `availableDistricts` — اللي **مابترجّعش المقفولة أصلًا** — فمفيش طريق
//    لمنطقة مقفولة تعدّي من هنا: اختيارها بيوقف الصف برسالة صريحة.
//    ⚠️ **و`forceZone`/`forceProvince` كانوا ممنوعين هنا لحد v2.19.3** — دول
//    بيغيّروا **درجة** العنوان مش العنوان نفسه، وبوسطة ممكن تفضل بتوصّل على نص
//    العنوان اللي طابق المنطقة المقفولة (نفس الشحنة اللي بترجع). قرار أحمد
//    22-09-2026: البديل ده مش ممنوع — الموظف قدّام تأكيد صريح في الواجهة
//    (`coverageBlocksDegree`) قبل ما الاختيار ده يوصل هنا، فمفيش داعي لمنع
//    تاني سيرفر-سايد فوق التأكيد اللي الموظف اداه بإيده.
function coverageProblems(plan, override) {
  if (!plan.ok || plan.mode !== 'coverageBlocked') return [];
  if (override?.districtId || override?.forceZone || override?.forceProvince) return [];
  const names = (plan.blockedDistricts || []).map(d => d.name || d.nameAr).filter(Boolean);
  return [`العنوان طابق منطقة بوسطة **مش بتسلّم فيها** (${names.join(' · ') || '—'}) — `
        + `العنوان خارج التغطية. الرفع على المحافظة مش بديل: الشحنة هتتشحن وترجع. `
        + `حوّل الأوردر لخدمة العملاء (عنوان بديل · كوريَر تاني · إلغاء).`];
}

// ─── §BOSTA::createDelivery ───
// النجاح = res.ok && body.success — **ممنوع** التحقق بـ === 201.
// التوثيق بيقول 200 والتجربة الحية رجّعت 201؛ التحقق برقم صريح معناه شحنة
// اترفعت فعلًا واتحسبت فشل، والموظف يعيد الرفع → شحنة مكررة بفلوس حقيقية.
async function createDelivery(env, payload, documented) {
  // 🔴 إعادة الرفع (v2.38.0 · §REUPLOAD::cancelHook): إلغاء الشحنة القديمة في آخر لحظة —
  //    بعد كل تحقق وتجهيز الصور وقبل أول طلب إنشاء. الخطأ منه بيطلع قبل أي `fetch`.
  if (env.__beforeCreate) await env.__beforeCreate();
  const url = documented ? `${BOSTA_BASE}/deliveries?apiVersion=1` : `${BOSTA_BASE}/deliveries`;
  let resp, text;
  try {
    resp = await fetch(url, { method: 'POST', headers: bostaHeaders(env), body: JSON.stringify(payload) });
    text = await resp.text();
  } catch (e) {
    throw new Error(`بوسطة: فشل الاتصال — ${e.message}`);
  }
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { /* الرد مش JSON — بيتعرض كنص خام تحت */ }

  if (resp.ok && body?.success) {
    const d = body.data && typeof body.data === 'object' ? body.data : body;
    return {
      ok: true,
      status: resp.status,
      trackingNumber: d?.trackingNumber != null ? String(d.trackingNumber) : null,
      bostaId: d?._id || d?.id || null,
      raw: d,
    };
  }
  return {
    ok: false,
    status: resp.status,
    errorCode: body?.errorCode != null ? String(body.errorCode) : null,   // 🔴 نص مش رقم
    message: body?.message || body?.error || text.slice(0, 300) || `HTTP ${resp.status}`,
  };
}

// ─── §BOSTA::openPackageImages ───
// 🔴 `400 · errorCode 2150` — «Product images are required when
//    allowToOpenPackage is enabled». ظهرت 04-10-2026 و11-10-2026 (#59704) من غير
//    أي تعديل عندنا، فالقاعدة عند بوسطة بتشتغل وتقف لوحدها (`bosta-api-helper` 8.13).
//    العلاج: رفع صورة المنتج (signed-url ← PUT ← `deliveryImages`) وإعادة الإرسال
//    **مرة واحدة**، ومن غير رفع استباقي (٣ نداءات زيادة لكل أوردر والقاعدة مطفية).
//    ⛔ **ممنوع التحويل الصامت لـ `allowToOpenPackage:false`** — قرار أحمد
//    04-10-2026: العميل مش هيقدر يفتح الطرد، وده قرار تشغيلي مش قرار كود.
//    ⚠️ بوسطة مابتتحققش إن الصورة اترفعت (path وهمي بيتقبل 201)، فالـ `path`
//    مايتبعتش إلا بعد ما الـ `PUT` يرجع 2xx.
const OPEN_PKG_IMAGE_TYPE = 'ALLOW_TO_OPEN_THE_PACKAGE';

// 🔴 صورة لكل منتج في الأوردر (مش أول منتج بس) — الداشبورد بيبعت كل الصور في مدخل واحد.
// 🔴 v2.32.0 (قرار أحمد 10-12-2026): **مفيش سقف** على صور الطرد الخارج (`deliveryImages`) —
//    الشحن العادي والاستبدال. الداشبورد نفسه بيقبل ٧+ صور على Package Info من غير حد ظاهر.
//    ⚠️ حد الـ API غير مقيس؛ لو بوسطة رفضت عدد كبير الرسالة هتظهر على الصف بدل قص صامت.
// ⛔ صور **الراجع** (CRP + راجع الاستبدال) حالة تانية: حد بوسطة الحقيقي على
//    `extraData.businessProofOfReturnedPackages` **٣ صور** (500 · «exceeds the allowed length» ·
//    مقيس 10-12-2026 على #69718). مفيش قص — الصور الزيادة بتتدمج في collage (v2.33.0 ·
//    `§BOSTA::proofCollage` تحت).

async function fetchProductImageUrls(env, token, orderGid) {
  const data = await shopifyGQL(env, token,
    `query OrderImages($id: ID!) { node(id: $id) { ... on Order {
       lineItems(first: 20) { nodes { currentQuantity image { url } } } } } }`,
    { id: orderGid }, 'fetchProductImageUrls');
  const nodes = data?.data?.node?.lineItems?.nodes || [];
  const active = nodes.filter(n => (n.currentQuantity || 0) > 0 && n.image?.url);
  const pool = active.length ? active : nodes.filter(n => n.image?.url);
  return [...new Set(pool.map(n => n.image.url))];   // v2.32.0: من غير سقف (الشحن العادي)
}

async function uploadOpenPackageImage(env, imageUrl) {
  const img = await fetch(imageUrl);
  if (!img.ok) throw new Error(`تنزيل صورة المنتج من شوبيفاي فشل (HTTP ${img.status})`);
  const bytes = await img.arrayBuffer();
  const ctype = img.headers?.get?.('content-type') || 'image/png';

  const sResp = await fetch(`${BOSTA_BASE}/deliveries/delivery-images/signed-url`, {
    method: 'POST', headers: bostaHeaders(env), body: JSON.stringify({ type: OPEN_PKG_IMAGE_TYPE }),
  });
  const sBody = await sResp.json().catch(() => null);
  const signedUrl = sBody?.data?.signedUrl, path = sBody?.data?.path;
  if (!sResp.ok || !signedUrl || !path) throw new Error(`بوسطة ما رجّعتش رابط رفع الصورة (HTTP ${sResp.status})`);

  // الرابط الموقّع على الـ host بس — من غير Authorization
  const put = await fetch(signedUrl, { method: 'PUT', headers: { 'Content-Type': ctype }, body: bytes });
  if (!put.ok) throw new Error(`رفع الصورة لبوسطة فشل (HTTP ${put.status})`);
  return path;
}

// ─── §BOSTA::returnProofImages (v2.24.0) ───
// 🔴 صورة الـ Return (type 25) مكانها **`extraData.businessProofOfReturnedPackages`**
//    مش `deliveryImages`. مقيس حيًا 22-10-2026 بالتقاط طلب الداشبورد (من غير إنشاء):
//      GET  /deliveries/signedUrl            ← data.signedUrl (GCS: bosta-files/default/<businessId>/<ts>.png)
//      PUT  <signedUrl>                      ← الملف نفسه
//      POST /deliveries  {type:25, …, extraData:{businessProofOfReturnedPackages:[{imageUrl:"<businessId>/<ts>.png"}]}}
//    والداشبورد **مابيبعتش** `deliveryImages` ولا `allowToOpenPackage` على الـ Return.
//    `deliveryImages` بتتعرض في الداشبورد تحت «New shipment details» (صورة الطرد الخارج
//    من المخزن)، و`businessProofOfReturnedPackages` تحت «Returned shipment details» —
//    وده اللي الموظف عايزه على CRP (أوردر 6275546855 vs 8060246611).
//    `imageUrl` = مسار الملف بعد `bosta-files/default/` (مش الرابط الكامل).
const RETURN_PROOF_GCS_PREFIX = '/bosta-files/default/';
// 🔴 `GET /deliveries/signedUrl` بيطلب `?type=` (400 · errorCode 777 · "type is required" —
//    مقيس 22-10-2026 على #57833). القيمة **اتقاسّت من الداشبورد نفسه** 24-10-2026 (فورمي
//    Return وExchange): `type=businessProofOfReturnedPackages` — الاسم نفس اسم الحقل اللي
//    الصورة بتتبعت فيه. (`return_prf` اللي اتخمّن في v2.24.2 اشتغل برضه، بس مش اللي الداشبورد
//    بيستخدمه.) الباراميتر الوحيد، ومرة لكل صورة.
const RETURN_PROOF_SIGNED_URL_TYPE = 'businessProofOfReturnedPackages';

async function uploadReturnProofImage(env, imageUrl) {
  const img = await fetch(imageUrl);
  if (!img.ok) throw new Error(`تنزيل صورة المنتج من شوبيفاي فشل (HTTP ${img.status})`);
  const bytes = await img.arrayBuffer();
  const ctype = img.headers?.get?.('content-type') || 'image/png';
  return uploadProofBytes(env, bytes, ctype);
}

// رفع ملف جاهز (صورة أصلية أو collage مبني عندنا) كصورة راجع: signedUrl ← PUT ← مفتاح الملف.
async function uploadProofBytes(env, bytes, ctype) {
  const sResp = await fetch(`${BOSTA_BASE}/deliveries/signedUrl?type=${RETURN_PROOF_SIGNED_URL_TYPE}`, { method: 'GET', headers: bostaHeaders(env) });
  const sBody = await sResp.json().catch(() => null);
  const signedUrl = sBody?.data?.signedUrl;
  if (!sResp.ok || !signedUrl) {
    // 🔴 جسم الرد من بوسطة ضروري للتشخيص: 400 من غير سبب مايتصلحش (الـ endpoint مقيس
    //    من الداشبورد وممكن يكون محتاج query params مش عارفينها).
    const why = [sBody?.errorCode != null ? `errorCode ${sBody.errorCode}` : '', sBody?.message || sBody?.error || '']
      .filter(Boolean).join(' · ').slice(0, 300);
    throw new Error(`بوسطة ما رجّعتش رابط رفع صورة الراجع (HTTP ${sResp.status}${why ? ` — ${why}` : ''})`);
  }

  let key = null;
  try {
    const p = new URL(signedUrl).pathname;
    if (p.startsWith(RETURN_PROOF_GCS_PREFIX)) key = decodeURIComponent(p.slice(RETURN_PROOF_GCS_PREFIX.length));
  } catch { /* بيتعامل معاه تحت */ }
  if (!key) throw new Error('شكل رابط رفع صورة الراجع من بوسطة اتغيّر — مسار الملف مش واضح');

  // الرابط الموقّع على الـ host بس — من غير Authorization. لو التوقيع شامل Content-Type
  // مختلف (403) نعيد من غير الهيدر مرة واحدة.
  let put = await fetch(signedUrl, { method: 'PUT', headers: { 'Content-Type': ctype }, body: bytes });
  if (put.status === 403) put = await fetch(signedUrl, { method: 'PUT', body: bytes });
  if (!put.ok) throw new Error(`رفع الصورة لبوسطة فشل (HTTP ${put.status})`);
  return key;
}

// ─── §BOSTA::proofCollage (v2.33.0 · طلب أحمد · #69718) ───
// 🔴 بوسطة بتقبل **٣ صور بالكتير** في `businessProofOfReturnedPackages` (الداشبورد بيمنع الرابعة،
//    والـ API بيرجّع 500 «exceeds the allowed length»). بدل القص: لو الصور المميزة > ٣ بتتوزّع
//    بالتساوي على ٣ خانات، **الأغلى سعرًا في الخانات المنفردة** والأرخص بتتدمج في صورة واحدة
//    (٤ قطع = ١+١+٢ · ٥ = ١+٢+٢ · ٦ = ٢+٢+٢). ≤٣ صور = مفيش تغيير خالص.
//    الدمج بـ Images binding (`env.IMAGES`): قماش أبيض ١٠٠٠×١٠٠٠ ← `draw` لكل منتج في خليته
//    (`fit: pad` على أبيض) ← PNG. المنتجات **فوق بعض** لما اتنين (طلب أحمد)، وشبكة ٢ أعمدة
//    لحد ٤ و٣ أعمدة بعدها، والصف الأخير متوسّط. اتجرّب على Worker تجريبي بصور #69718 الحقيقية
//    (٢٤٠KB · ٦٥٠ms). ⚠️ شحنة حقيقية بالـ collage لسه ما اتعملتش — أول أوردر بعد النشر هو الاختبار.
//    ⛔ مفيش قص احتياطي لـ٣ (قرار أحمد — مؤجَّل). 🔴 v2.34.0: لو الـ binding غايب أو الدمج/رفعه
//    فشل = الصف بيتوقف **قبل** إنشاء الشحنة (`proofBlockedResult`)، مش «اتبعتت ٢ من ٣» زي v2.33.0.
const PROOF_SLOTS = 3;
const PROOF_TILE_SIZE = 1000;
// خط `.text()` (Roboto Bold لاتيني) — اتجرّب على Worker التجربة 10-12-2026.
const PROOF_FONT_URL = 'https://fonts.gstatic.com/s/roboto/v30/KFOlCnqEu92Fr1MmWUlfBBc4.woff2';
const PROOF_SHRINK_WIDTH = 800;   // نسخة مصغّرة من CDN شوبيفاي بدل الأصل (الدمج مش محتاج أكتر)
// PNG أبيض ١×١ — الـ `draw` بياخد مقاس الصورة الأساسية، فبنمدّه للقماش (fit: squeeze).
const WHITE_PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC';

// rows = قطع الدورة الراجعة. بترجّع قايمة «مصادر»: نص (رابط صورة أصلية) أو `{ collage: [روابط] }`.
function planProofSources(rows) {
  const byUrl = new Map();   // نفس الصورة لأكتر من قطعة = مرة واحدة بأعلى سعر
  (rows || []).forEach((r, i) => {
    const url = r?.imageUrl;
    if (!url) return;
    const price = parseFloat(r.unitPrice) || 0;
    const cur = byUrl.get(url);
    if (cur) { cur.price = Math.max(cur.price, price); if (r.size && !cur.sizes.includes(r.size)) cur.sizes.push(r.size); }
    else byUrl.set(url, { url, price, i, sizes: r.size ? [r.size] : [] });
  });
  const items = [...byUrl.values()].sort((a, b) => b.price - a.price || a.i - b.i);
  const n = items.length;
  // 🏷️ المقاس بيتكتب على كل صورة راجعة لها مقاس، حتى لو صورة واحدة.
  //    مصدره صفوف الدورة. `sources.labels` = { رابط الصورة ← «Size: 43» }.
  const labels = {};
  for (const x of items) if (x.sizes.length) labels[x.url] = `Size: ${x.sizes.join(', ')}`;
  const done = (arr) => { arr.labels = labels; return arr; };
  if (n <= PROOF_SLOTS) return done(items.map((x) => x.url));
  const base = Math.floor(n / PROOF_SLOTS), rem = n % PROOF_SLOTS;
  const sources = [];
  let at = 0;
  for (let slot = 0; slot < PROOF_SLOTS; slot++) {
    const size = base + (slot >= PROOF_SLOTS - rem ? 1 : 0);   // الخانات الصغيرة الأول = الأغلى
    const group = items.slice(at, at + size).map((x) => x.url);
    sources.push(group.length === 1 ? group[0] : { collage: group });
    at += size;
  }
  return done(sources);
}

// خلايا الـ collage (مربعة). اتنين = عمود واحد فوق بعض · لحد ٤ = ٢ أعمدة · بعدها ٣ أعمدة.
function proofTileCells(n, size = PROOF_TILE_SIZE) {
  const cols = n <= 2 ? 1 : n <= 4 ? 2 : 3;
  const rows = Math.ceil(n / cols);
  const cell = Math.floor(size / Math.max(cols, rows));
  const top0 = (size - rows * cell) / 2;
  const cells = [];
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / cols), c = i % cols;
    const inRow = r === rows - 1 ? n - r * cols : cols;
    const left0 = (size - inRow * cell) / 2;
    cells.push({ left: Math.round(left0 + c * cell), top: Math.round(top0 + r * cell), w: cell, h: cell });
  }
  return cells;
}

function shrinkShopifyImageUrl(raw) {
  try {
    const u = new URL(raw);
    if (u.hostname === 'cdn.shopify.com' && !u.searchParams.has('width')) u.searchParams.set('width', String(PROOF_SHRINK_WIDTH));
    return u.toString();
  } catch { return raw; }
}

// labels (اختياري، بنفس ترتيب urls): نص بيتكتب في ركن الخلية السفلي. 🔴 النصوص في **مرحلة
// تانية منفصلة** على الصورة الجاهزة — رسم الصور والنص في سلسلة واحدة باظ الـ collage على Worker
// التجربة (حذاء متقصوص ونص ضخم)، والمرحلتين منفصلين اتجرّبوا سليمين.
async function buildProofCollage(env, urls, labels = []) {
  if (!env?.IMAGES) throw new Error('دمج الصور مش شغّال — الـ binding IMAGES مش متفعّل على الـ Worker');
  const cells = proofTileCells(urls.length);
  const files = await Promise.all(urls.map(async (u) => {
    const r = await fetch(shrinkShopifyImageUrl(u));
    if (!r.ok) throw new Error(`تنزيل صورة المنتج من شوبيفاي فشل (HTTP ${r.status})`);
    return r.arrayBuffer();
  }));
  const white = Uint8Array.from(atob(WHITE_PNG_B64), (ch) => ch.charCodeAt(0));
  let chain = env.IMAGES.input(new Response(white).body)
    .transform({ width: PROOF_TILE_SIZE, height: PROOF_TILE_SIZE, fit: 'squeeze' });
  files.forEach((bytes, i) => {
    const c = cells[i];
    chain = chain.draw(
      env.IMAGES.input(new Response(bytes).body).transform({ width: c.w, height: c.h, fit: 'pad', background: '#ffffff' }),
      { left: c.left, top: c.top });
  });
  const base = await (await chain.output({ format: 'image/png' })).response().arrayBuffer();
  const items = cells.map((c, i) => ({ c, label: String(labels[i] || '').trim().slice(0, 24) })).filter((x) => x.label);
  if (!items.length) return { bytes: base, ctype: 'image/png' };
  let t = env.IMAGES.input(new Response(base).body);
  for (const { c, label } of items) {
    const size = Math.max(24, Math.min(56, Math.round(c.w * 0.06)));
    t = t.draw(
      env.IMAGES.text(label, { font: { url: PROOF_FONT_URL }, color: '#111827', size }),
      { left: c.left + Math.round(c.w * 0.05), bottom: PROOF_TILE_SIZE - (c.top + c.h) + Math.round(c.h * 0.04) });
  }
  const out = await t.output({ format: 'image/png' });
  return { bytes: await out.response().arrayBuffer(), ctype: 'image/png' };
}

// ─── §BOSTA::returnProof (v2.25.0 · وسّعناه للاستبدال v2.26.0) ───
// صورة الراجع بتترفع **قبل** الإنشاء وبتتبعت في `extraData.businessProofOfReturnedPackages`
// — زي الداشبورد بالظبط على **Return وExchange الاتنين** (مقيس 24-10-2026). فشل صورة
// واحدة مابيوقفش الباقي، وفشلهم كلهم = الشحنة بتتعمل من غير صورة بملحوظة (`imageNote`).
//    🔴 v2.34.0 (قرار أحمد 10-12-2026): لو الخطة فيها **collage** وأي صورة منها فشلت (الـ binding
//    غايب · الدمج · الرفع) = `blocked` — الصف بيتوقف **قبل** إنشاء الشحنة (مفيش فلوس بتتصرف
//    وإعادة المحاولة آمنة). كتابة المقاس بس لو فشلت على صورة منفردة = الصورة الأصلية بدون كلمة
//    + ملحوظة (`captionErr`) — مش وقف.
async function uploadProofKeys(env, sources) {
  const keys = [];
  const labels = sources.labels || {};
  const hasCollage = sources.some((s) => typeof s !== 'string');
  let lastErr = null, captionErr = null;
  for (const src of sources) {
    try {
      if (typeof src === 'string') {
        if (labels[src]) {
          let c = null;
          try { c = await buildProofCollage(env, [src], [labels[src]]); }
          catch (e) { captionErr = e; if (hasCollage) throw e; }   // فشل رسم المقاس = الأصلية + ملحوظة
          if (c) {
            try { keys.push(await uploadProofBytes(env, c.bytes, c.ctype)); continue; }
            catch (e) { if (hasCollage) throw e; }   // فشل **رفع** (مش رسم): الأصلية من غير ملحوظة «المقاس ما اتكتبش»
          }
        }
        keys.push(await uploadReturnProofImage(env, src));
        continue;
      }
      const c = await buildProofCollage(env, src.collage, src.collage.map((u) => labels[u] || ''));
      keys.push(await uploadProofBytes(env, c.bytes, c.ctype));
    } catch (e) {
      lastErr = e;
      if (hasCollage) return { keys, lastErr, captionErr, blocked: true };
    }
  }
  return { keys, lastErr, captionErr, blocked: false };
}
const withProofKeys = (payload, keys) => keys.length
  ? { ...payload, extraData: { ...(payload.extraData || {}),
      businessProofOfReturnedPackages: keys.map((imageUrl) => ({ imageUrl })) } }
  : payload;
const proofItemCount = (sources) => sources.reduce((n, s) => n + (typeof s === 'string' ? 1 : s.collage.length), 0);
// الحالة اللي بتتسجّل في `extra.proof_image` والملحوظة (advisory — الصف أخضر):
//   proof = كل صورة لوحدها · collage = فيه دمج · partial = بعض الخانات فشلت · none = ولا صورة
const proofBlockedResult = (lastErr) => ({
  ok: false, status: 0, errorCode: null, proofBlocked: true,
  message: `الشحنة ما اتعملتش — دمج/رفع صور الراجع فشل (${lastErr?.message || '—'}). `
    + 'مفيش شحنة اتعملت ومفيش فلوس اتصرفت وإعادة الرفع آمنة بعد حل المشكلة. لو المشكلة فضلت بلّغ عن الأوردر ده.',
});
function proofOutcome(keys, sources, lastErr, captionErr = null) {
  const capNote = captionErr ? ` — والمقاس ما اتكتبش على الصورة (${captionErr.message || '—'})` : '';
  if (!keys.length) {
    return { state: 'none', note: sources.length
      ? `الشحنة اتعملت من غير صورة الراجع — رفع الصورة لبوسطة فشل (${lastErr?.message || '—'})`
      : 'الشحنة اتعملت من غير صورة الراجع — مفيش صورة لقطع الدورة على شوبيفاي' };
  }
  if (keys.length < sources.length) {
    return { state: 'partial', note: `اتبعتت ${keys.length} من ${sources.length} صور الراجع بس — رفع الباقي فشل (${lastErr?.message || '—'})${capNote}` };
  }
  if (sources.some((s) => typeof s !== 'string')) {
    return { state: 'collage', note: `${proofItemCount(sources)} قطع راجعة بصور مختلفة — اتبعتت ${sources.length} صور (حد بوسطة ٣): الأغلى سعرًا لوحدها والباقي مدموج في صورة واحدة${capNote}` };
  }
  return { state: 'proof', note: captionErr ? `المقاس ما اتكتبش على صور الراجع (${captionErr.message || '—'}) — اتبعتت الصور الأصلية` : null };
}

// ─── §BOSTA::createReturnDelivery (v2.25.0) ───
// 🔴 CRP (type 25): من غير `allowToOpenPackage` (§BUILD::buildRePayload) — من غير الفلاج بوسطة
//    **مابترفضش** (مقيس 24-10-2026: الفلاج `false` أو الغايب = 201 والصورة تحت «Returned
//    shipment details» بس)، فالمسار القديم «ارفض بـ 2150 ثم ارفع» مابقاش بيشتغل لوحده — لازم
//    الرفع الاستباقي وإلا الشحنة تتعمل من غير أي صورة.
//    ⚠️ مفيش صورة (أو الرفع فشل) = الشحنة **بتتعمل من غير صورة** بملحوظة `imageNote`
//    (قرار أحمد 24-10-2026) — بوسطة مابتطلبهاش من غير الفلاج.
//    🛟 لو بوسطة رجّعت `2150` برضه (غيّرت السلوك): إعادة أخيرة بالاتنين
//    (`deliveryImages` كمان) وعلامة `imageFallback` — الصورة وقتها هتظهر في المكانين.
async function createReturnDelivery(env, payload, documented, imageUrls, proofSources) {
  // `proofSources` = خطة الصور (نصوص + collage) من `planProofSources`؛ من غيرها كل رابط لوحده.
  const sources = Array.isArray(proofSources) ? proofSources : imageUrls;
  const { keys, lastErr, captionErr, blocked } = await uploadProofKeys(env, sources);
  if (blocked) return proofBlockedResult(lastErr);   // 🛑 قبل أي نداء إنشاء
  const body = withProofKeys(payload, keys);
  const outcome = proofOutcome(keys, sources, lastErr, captionErr);

  const res = await createDelivery(env, body, documented);
  if (res.ok) return { ...res, ...(outcome.note ? { imageNote: outcome.note } : {}), proofState: outcome.state };
  if (res.errorCode !== '2150') return res;

  // 🛟 بوسطة طلبت `deliveryImages` رغم غياب الفلاج.
  if (!imageUrls.length) {
    return { ...res, imageError: 'مفيش صورة لقطع الدورة على شوبيفاي — ضيف صورة للمنتج الراجع' };
  }
  const paths = [];
  let lastErr2 = lastErr;
  for (const u of imageUrls) {
    try { paths.push(await uploadOpenPackageImage(env, u)); } catch (e) { lastErr2 = e; }
  }
  if (!paths.length) return { ...res, imageError: lastErr2?.message || 'رفع الصور فشل' };
  const r3 = await createDelivery(env, {
    ...body, deliveryImages: [{ type: OPEN_PKG_IMAGE_TYPE, images: paths }],
  }, documented);
  return r3.ok ? { ...r3, imageFallback: 'deliveryImages' } : r3;
}

// بديل `createDelivery` في كل مسارات الرفع: نفس النتيجة، ومعاها إعادة محاولة
// واحدة بالصورة لو الرد `2150`. أي فشل في مسار الصورة بيرجّع رد الـ 2150 الأصلي.
// 🔴 `cycleImages` (مصفوفة، حتى لو فاضية) = مسار R/E: الصور من قطع الدورة بس ومفيش
//    رجوع لصور الأوردر العامة — صورة غلط عند المندوب أسوأ من فشل واضح. `undefined`
//    = الشحن العادي (كل قطع الأوردر الحالية).
// 🔴 type 25 (CRP) مسار تاني خالص: `createReturnDelivery` (رفع استباقي من غير الفلاج).
// 🔴 type 30 (الاستبدال · v2.26.0): الفلاج `true` زي ما هو (قرار 13-09) — فـ`deliveryImages`
//    (صور القطع **الخارجة**، تحت «New shipment details») بتتبعت على 2150 زي الأول، و
//    `proofImages` (صور القطع **الراجعة**) بتترفع **قبل** الإنشاء في
//    `extraData.businessProofOfReturnedPackages` وبتتبعت في الطلبين (تحت «Returned shipment
//    details»). مقيس 24-10-2026 (EX-A/EX-B): `deliveryImages` لوحدها = الصورة تحت New بس،
//    ومعاها proof = المكانين، كل واحدة في مكانها الصح.
async function createDeliveryWithImages(env, token, order, payload, documented, cycleImages, proofImages) {
  if (payload.type === BOSTA_TYPE_BY_JOB[JOB_RETURN]) {
    return createReturnDelivery(env, payload, documented, Array.isArray(cycleImages) ? cycleImages : [], proofImages);
  }

  let body = payload;
  let outcome = null;
  if (payload.type === BOSTA_TYPE_BY_JOB[JOB_EXCHANGE] && Array.isArray(proofImages)) {
    const { keys, lastErr, captionErr, blocked } = await uploadProofKeys(env, proofImages);
    if (blocked) return proofBlockedResult(lastErr);   // 🛑 قبل أي نداء إنشاء
    body = withProofKeys(payload, keys);
    outcome = proofOutcome(keys, proofImages, lastErr, captionErr);
  }
  const tag = (r) => (outcome && r.ok
    ? { ...r, ...(outcome.note ? { imageNote: outcome.note } : {}), proofState: outcome.state } : r);

  const res = await createDelivery(env, body, documented);
  if (res.ok || res.errorCode !== '2150') return tag(res);
  try {
    const imageUrls = Array.isArray(cycleImages)
      ? cycleImages
      : await fetchProductImageUrls(env, token, order.id);
    if (!imageUrls.length) {
      return { ...res, imageError: Array.isArray(cycleImages)
        ? 'مفيش صورة لقطع الدورة على شوبيفاي — ضيف صورة للمنتج الراجع'
        : 'مفيش صورة لأي منتج في الأوردر على شوبيفاي' };
    }

    // صورة فاشلة مابتوقفش الباقي — المهم يوصل لبوسطة صورة واحدة على الأقل
    const paths = [];
    let lastErr = null;
    for (const u of imageUrls) {
      try { paths.push(await uploadOpenPackageImage(env, u)); } catch (e) { lastErr = e; }
    }
    if (!paths.length) throw lastErr || new Error('رفع الصور فشل');
    return tag(await createDelivery(env, {
      ...body, deliveryImages: [{ type: OPEN_PKG_IMAGE_TYPE, images: paths }],
    }, documented));
  } catch (e) {
    return { ...res, imageError: e.message };
  }
}

// ─── §BOSTA::terminateDelivery ───
// الرجوع الوحيد. 🔴 بالـ `trackingNumber` — مسار الـ `_id` بيرجّع 404.
// بعد نجاحه الشحنة **بتختفي** (أي GET بعدها بيرجّع "400 Delivery not found.")،
// و`uniqueBusinessReference` **بيتحرّر** — فإعادة الرفع بعد التصحيح بتعدّي.
// الإقران ده (إلغاء ← إعادة رفع) هو سبب وجود الـ endpoint بدل زيارة الداشبورد.
async function terminateDelivery(env, trackingNumber) {
  const tn = cleanText(trackingNumber);
  if (!tn) return { ok: false, status: 0, message: 'رقم التتبع فاضي' };
  let resp, text;
  try {
    resp = await fetch(`${BOSTA_BASE}/deliveries/business/${encodeURIComponent(tn)}/terminate`, {
      method: 'DELETE', headers: bostaHeaders(env),
    });
    text = await resp.text();
  } catch (e) {
    return { ok: false, status: 0, message: `فشل الاتصال ببوسطة — ${e.message}` };
  }
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { /* نص خام تحت */ }
  if (resp.ok) return { ok: true, status: resp.status, alreadyGone: false };
  const errorCode = body?.errorCode != null ? String(body.errorCode) : null;
  // 🔴 الإلغاء المكرر **مميَّز عن الفشل** (`bosta-api-helper` 8.7 · مقيس
  //    14-09-2026 على ٦ شحنات): `terminate` تاني مرة بيرجّع **404** بينما
  //    `GET`/`PUT` على نفس الشحنة بيرجّعوا **400** — كلهم بـ`errorCode 1066`.
  //    فالـ 404 هنا = «اتلغت خلاص»، وعرضه كـ«فشل الإلغاء» بيبعت الموظف
  //    لداشبورد بوسطة يدوّر على شحنة **مش موجودة أصلًا**.
  //    ⚠️ التحقق من الإلغاء = **الاختفاء نفسه**، مش قراءة حالة نهائية — مفيش
  //    `state` زي `48 Terminated` تقدر تقراه، الشحنة بتتشال من النتايج.
  if (resp.status === 404 && errorCode === '1066') {
    return { ok: true, status: resp.status, alreadyGone: true };
  }
  return {
    ok: false,
    status: resp.status,
    errorCode,
    message: body?.message || body?.error || text.slice(0, 200) || `HTTP ${resp.status}`,
  };
}

// ─── §BOSTA::humanizeBostaError ───
// ⚠️ الرسالة بتختلف بالوضع في حالتين بالذات — ومش تجميل:
//    `11000` في s1 معناه «الأوردر ده مرفوع قبل كده»، وفي R/E معناه «الدورة دي
//    ليها شحنة شغّالة» **والحل مختلف** (زرار الإلغاء بيحرّر المرجع). و`3008`
//    مالوش معنى أصلًا في s1 (مفيش استرداد هناك).
function humanizeBostaError(res, job = null) {
  if (res.proofBlocked) return res.message;   // 🛑 v2.34.0: الصف اتوقف قبل الإنشاء (فشل collage)
  const code = res.errorCode;
  const isRE = !!job?.isRE;
  if (code === '11000') {
    return isRE
      ? 'بوسطة رافضة: الدورة دي مرفوعة عندها بالفعل ومعاها شحنة شغّالة '
        + '(uniqueBusinessReference مكرر). لو الشحنة القديمة غلط، ألغيها الأول بزرار «إلغاء الشحنة» وبعدين ارفع تاني.'
      : 'بوسطة رافضة: رقم الأوردر ده مرفوع عندها قبل كده (uniqueBusinessReference مكرر)';
  }
  if (code === '2150')  return 'بوسطة رافضة: لازم صورة للمنتج لأن «فتح الطرد» مفعّل — '
    + `الأداة حاولت ترفع صورة المنتج من شوبيفاي ${res.imageError ? `وما نفعش (${res.imageError})` : 'وما نفعش'}. `
    + 'أضف صورة للمنتج على شوبيفاي أو ارفع الأوردر يدويًا. (الأداة مابتقفلش فتح الطرد من نفسها.)';
  if (code === '3003')  return 'بوسطة رافضة: المنطقة غير موجودة عندها (District Not Found)';
  if (code === '3002')  return 'بوسطة رافضة: الزون غير موجود عندها (Zone Not Found)';
  if (code === '3000')  return 'بوسطة رافضة: بيانات العنوان ناقصة — لازم درجة عنوان (منطقة أو مدينة أو محافظة) مع نص العنوان';
  if (code === '3009')  return 'بوسطة رافضة: العنوان من غير مفتاح درجة — لازم city أو zoneId أو districtId';
  if (code === '3007')  return `بوسطة رافضة: أقصى مبلغ تحصيل ${COD_MAX.toLocaleString('en-US')} جنيه`;
  if (code === '3008')  return `بوسطة رافضة: أقصى مبلغ استرداد عند الباب ${COD_REFUND_MIN} جنيه`;
  // 🔴 الحد `100`–`50000` **مش موثّق في الـ spec**، ورسالة بوسطة بتتكلم عن «قيمة
  //    الطرد» من غير ما تقول إن فيه حد أصلًا — فالترجمة دي هي اللي بتخلي الموظف
  //    يفهم إن ده حد مش عطل. (`bosta-api-helper` 8.4 · مقيس 14-09-2026.)
  if (code === '41591') return `بوسطة رافضة: قيمة البضاعة لازم تكون بين ${GOODS_MIN} و${GOODS_MAX.toLocaleString('en-US')} جنيه`;
  // 🔴 الشحنة مش موجودة — يا إما اتلغت خلاص يا إما رقم التتبع غلط. الفرق مهم:
  //    بعد `terminate` ناجح الشحنة **بتختفي** ومفيش حالة نهائية تتقرا (8.7).
  if (code === '1066')  return 'بوسطة مش لاقية الشحنة — يا إما اتلغت خلاص يا إما رقم التتبع غلط';
  if (code === '1028')  return 'بوسطة رافضة: مفتاح الـ API غير صالح — راجع BOSTA_API_KEY';
  // 🔴 مش كل فشل من بوسطة معاه `errorCode`. شكل العنوان الغلط بيرجّع
  //    **500 بلا كود خالص** (مقيس 10-09-2026 على عقد الاسترجاع). أي
  //    `humanizeBostaError` بيفترض وجود كود بيطلّع رسالة فاضية على الحالة دي.
  // 🔴 الـ 403 من بوسطة معناه **حقل برّه الـ whitelist**، والنداء كله بيتلغي
  //    مش جزء منه (`bosta-api-helper` 8d ①). الأداة دي مابتعملش `PUT` دلوقتي،
  //    والفرع موجود عشان أي حقل جديد يتضاف لجسم الإنشاء ميرجعش رسالة خام.
  if (res.status === 403) {
    return `بوسطة رفضت النداء كله (403): ${res.message} — فيه حقل مش مسموح بتعديله. `
         + 'مفيش أي جزء من الطلب اتنفّذ.';
  }
  // 🔴 حد صور الراجع (٣) — الـ collage المفروض يمنعه؛ لو ظهر يبقى بوسطة غيّرت الحد أو الدمج اتخطّى.
  if (res.status >= 500 && /businessProofOfReturnedPackages/.test(res.message || '') && /exceeds the allowed length/i.test(res.message || '')) {
    return 'بوسطة رافضة: عدد صور المنتج الراجع أكتر من الحد المسموح (٣ صور) — مفيش شحنة اتعملت وإعادة الرفع آمنة. '
         + 'الأداة المفروض تدمج الصور الزيادة تلقائيًا، فلو ده ظهر بلّغ عن الأوردر ده.';
  }
  if (res.status >= 500) {
    return `بوسطة ردّت بخطأ داخلي (HTTP ${res.status}): ${res.message} — `
         + (isRE ? 'غالبًا شكل العنوان غلط للنوع ده. ' : '')
         + 'بلّغ عن الأوردر ده بدل ما تعيد المحاولة.';
  }
  return `بوسطة رافضة (HTTP ${res.status}${code ? ` · كود ${code}` : ''}): ${res.message}`;
}

// ══════════════════════════════════════════════════════════════
// §UPLOAD — منطق الأداة
// ══════════════════════════════════════════════════════════════

// الوضع الوحيد اللي §UPLOAD بيخدمه — بيتحسب مرة عشان مايتبنيش في كل صف.
const S1_JOB = getJob(JOB_S1);


// ─── §UPLOAD::buildRow ───
// صف واحد للواجهة — بيانات العرض + خطة العنوان + حالة الرفع السابق.
function buildRow(order, catalog) {
  const sa = order.shippingAddress || {};
  const plan = resolveAddress(order, catalog);
  // 🔴 قايمتين عن قصد: `all` بتحكم **هل الصف يترفع**، و`problems` هي اللي
  //    بتتعرض. الفرق بينهم بند واحد — رسالة «خارج التغطية».
  //    السبب: الجدول بيقول نفس المعلومة **تلات مرات تانية** (بادج «حالة
  //    العنوان» · اسم المنطقة المقفولة في عمود المنطقة · حالة الرفع «موقوف»)،
  //    والجملة الطويلة جنبهم كانت بتاكل خلية العميل من غير ما تضيف حاجة.
  //    ⚠️ الشرح الكامل مش ضايع — عايش في الـ tooltip بتاع بادج الحالة، وفي
  //    رسالة الخطأ وقت الرفع (`§BOSTA::coverageProblems`) لو حد حاول يرفع.
  const all = validateOrder(order, plan);
  const covered = coverageProblems(plan);
  const problems = all.filter(p => !covered.includes(p));

  const trackingBefore = previousTrackingS1(order);
  const tags = Array.isArray(order.tags) ? order.tags : [];
  const hasTag = tags.includes(UPLOAD_TAG_BY_JOB[JOB_S1]);

  const lines = (order.lineItems?.nodes || []).filter(li => (li.currentQuantity || 0) > 0);

  return {
    orderId:     String(order.legacyResourceId || String(order.id).split('/').pop()),
    orderGid:    order.id,
    orderNumber: order.name,
    createdAt:   order.createdAt,
    customer:    (sa.name || `${sa.firstName || ''} ${sa.lastName || ''}`).trim(),
    phone:       sa.phone || '',
    secondPhone: (order.phone && normPhone(order.phone) !== normPhone(sa.phone)) ? order.phone : '',
    province:    sa.province || '',
    provinceCode: sa.provinceCode || '',
    addressCity: sa.city || '',
    address1:    sa.address1 || '',
    address2:    sa.address2 || '',
    s1:          order.mfStatus?.value || '',
    courier:     order.mfCourier?.value || '',
    // نفس حساب `§BOSTA::buildDeliveryPayload` بالحرف — الرقم المعروض لازم يبقى
    // الرقم اللي هيتبعت، وإلا الموظف بيوافق على حاجة وبتترفع حاجة تانية.
    cod:         Math.max(0, Number(order.totalOutstandingSet?.presentmentMoney?.amount || 0)),
    goodsValue:  Math.abs(Number(order.currentSubtotalPriceSet?.presentmentMoney?.amount || 0)),
    itemsCount:  lines.reduce((s, li) => s + (li.currentQuantity || 0), 0),
    itemsDescription: s1Description(lines),
    note:        order.note || '',
    // حالة الرفع السابق — الصف بيفضل ظاهر ومعاه تنبيه، مش بيتشال
    alreadyUploaded: !!(trackingBefore || hasTag),
    previousTracking: trackingBefore,
    hasUploadTag: hasTag,
    // خطة العنوان
    addressOk:   plan.ok,
    addressError: plan.ok ? null : plan.error,
    cityName:    plan.ok ? plan.cityName : '',
    // 🔤 الأسماء العربية جاية من **كتالوج بوسطة** (`otherName` لكل مستوى) —
    //    مفيش أي ترجمة عندنا. بتترجع **جنب** الإنجليزية مش بدلها: الواجهة
    //    بتعرض العربي في عمودي «محافظة بوسطة» و«المنطقة»، والـ payload بيبعت
    //    الإنجليزي (أو الـ id) لبوسطة. خلطهم = شحنة على اسم بوسطة مش فاهماه.
    cityNameAr:  plan.ok ? (plan.cityNameAr || '') : '',
    cityId:      plan.ok ? plan.cityId : '',
    mode:        plan.ok ? plan.mode : 'blocked',
    districtId:  plan.ok ? (plan.districtId || null) : null,
    districtName: plan.ok ? (plan.districtName || null) : null,
    districtNameAr: plan.ok ? (plan.districtNameAr || '') : '',
    ambiguous:   plan.ok ? !!plan.ambiguous : false,
    candidates:  plan.ok ? (plan.candidates || []) : [],
    // 🟠 المدينة مشكوك فيها — العنوان طابق منطقة في **مدينة تانية** غير اللي
    //    الجدول وصل لها. اقتراح للموظف، مش قرار: ممنوع التطبيق التلقائي.
    cityDoubt:   plan.ok ? !!plan.cityDoubt : false,
    crossCity:   plan.ok ? (plan.crossCity || []) : [],
    // زون جوّه نفس المدينة — المدينة صح، والزون بيقصّر قايمة الاختيار
    localZones:  plan.ok ? (plan.localZones || []) : [],
    addressZones: plan.ok ? (plan.addressZones || []) : [],
    // 🔴 درجة الزون — الصف ده هيترفع بـ`zoneId` مش بالمحافظة (8.5 درجة ٤)
    zoneId:      plan.ok ? (plan.zoneId || null) : null,
    zoneName:    plan.ok ? (plan.zoneName || null) : null,
    zoneNameAr:  plan.ok ? (plan.zoneNameAr || '') : '',
    zoneDistrictCount: plan.ok ? (plan.zoneDistrictCount || 0) : 0,
    // 🆕 v2.29.0 — الزون جاي من قاعدة يدوية (`{id, term, zoneId}`) · أو تعارض كلمتين
    zoneRule:    plan.ok ? (plan.zoneRule || null) : null,
    zoneRuleConflict: plan.ok ? (plan.zoneRuleConflict || null) : null,
    // 🔴 زون المنطقة **المطابقة** (`mode: 'district'`) — للعرض بس (عمود
    //    «مدينة بوسطة»). مش `zoneId`/`zoneName` فوق: دول درجة الرفع الفعلية،
    //    وده مجرد معلومة عن المنطقة اللي `districtId` بيشاور عليها.
    districtZoneId:     plan.ok ? (plan.districtZoneId || null) : null,
    districtZoneName:   plan.ok ? (plan.districtZoneName || null) : null,
    districtZoneNameAr: plan.ok ? (plan.districtZoneNameAr || '') : '',
    // 🔴 العنوان طابق منطقة **مقفولة للتسليم** — برّه تغطية بوسطة (8.11).
    //    بتترجع بالاسم عشان الموظف يشوف السبب، مش «مفيش مطابقة» صامتة.
    blockedDistricts: plan.ok ? (plan.blockedDistricts || []) : [],
    catalogWarning: plan.ok ? plan.catalogWarning : null,
    problems,
    // 🔴 بيتحسب من القايمة **الكاملة** — شيل الرسالة من العرض مايشيلش المنع
    uploadable:  all.length === 0,
    // 🔴 الصف موقوف **بسبب التغطية وفقط** — يعني اختيار منطقة يدويًا بيحرّره.
    //    بيتحسب هنا مش في الواجهة عن قصد: الواجهة ماتعرفش أنهي رسالة من `all`
    //    بتاعة التغطية وأنهي بتاعة التليفون أو قيمة البضاعة، وأي محاولة تخمّن
    //    ده من `problems` معناها نسخة تانية من `validateOrder` عايشة في
    //    الفرونت إند وبتفترق عنها بصمت.
    //    ⚠️ ومعناها **مش** «الصف قابل للرفع»: القرار اليدوي هو اللي بيحرّره،
    //    والحارس الحقيقي في `§BOSTA::coverageProblems` وقت الرفع نفسه.
    coverageOnly: !problems.length && plan.ok && plan.mode === 'coverageBlocked',
  };
}

// ─── §UPLOAD::uploadOne ───
// النتيجة تلات حالات مش اتنين: success · warning · error.
// warning = الشحنة اترفعت فعلًا على بوسطة فقط فيه حاجة بعدها ما تمّتش —
// لازم يبان بحالته الحقيقية عشان محدش يعيد الرفع ويعمل شحنة مكررة.
async function uploadOne(env, token, order, catalog, override) {
  const actions = [];
  const row = {
    orderId:     String(order.legacyResourceId || String(order.id).split('/').pop()),
    orderNumber: order.name,
    status:      'error',
    actions,
    trackingNumber: null,
    bostaId: null,
    contractUsed: null,
    addressDegree: null,     // district · zone · province — 🔴 `contract_used` لوحده مش بيفرّق (8.10.4)
    districtSent: null,
    zoneSent: null,
    citySent: null,
    cityAuto: null,          // المدينة اللي المطابقة التلقائية وصلت لها
    cityOverridden: false,   // الموظف غيّر المدينة يدويًا؟
    // ─── قياس التدخّل اليدوي على العنوان (v2.5.0) ───
    // 🔴 `district_sent` **لوحده مش بيفرّق** بين منطقة جت من المطابقة التلقائية
    //    ومنطقة الموظف اختارها بإيده — يعني مفيش طريقة نعرف بيها كام صف
    //    المطابقة فشلت فيه فعلًا. من غير الأربع حقول دي، أي قرار عن تحسين
    //    المطابقة بيتاخد على تقدير مش على رقم.
    districtOverridden: false,  // الموظف اختار المنطقة بإيده؟
    degreeForced: null,         // 'zone' · 'province' — تثبيت يدوي على درجة أقل
    error: null,
    warnings: [],
    // ─── ℹ️ ملحوظات إعلامية — منفصلة عن `warnings` عن قصد (v2.7.0) ───
    // 🔴 `warnings` = **حاجة ناقصة**: الشحنة موجودة عند بوسطة بفلوس وحاجة بعدها
    //    ما تمّتش، والصف بياخد «⚠ تم جزئيًا» عشان الموظف يتدخّل.
    //    `advisories` = العملية **تمّت بالكامل** وفيه معلومة تستاهل تتقال
    //    (المبلغ اتقص عند حد بوسطة · المدينة اتعدّلت يدويًا · العنوان نزل درجة).
    //    الاتنين كانوا في قايمة واحدة، والشرط `warnings.length ? 'warning'`
    //    كان بيدّي **أصفر على صف سليم اتعمل فيه كل حاجة** — والأصفر الكذّاب
    //    بيعلّم الموظف يعدّي على الأصفر الحقيقي (نفس مرض `already` في
    //    `worker-builder` 5A ④). القاعدة الفاصلة: **فيه حاجة محتاجة تدخّل؟**
    //    أيوه = `warnings` · لأ = `advisories`.
    advisories: [],
    logged: true,
  };

  const plan = resolveAddress(order, catalog);
  // 🔴 الـ `override` بيتبعت للڤاليديشن **قبل** ما يتطبّق تحت، وده مقصود:
  //    حارس التغطية الوحيد اللي بيتأثر بيه (`coverageProblems`) لازم يعرف إن
  //    الموظف بدّل المنطقة، وإلا الصف بيترفض هنا ويرجع قبل ما الكود يوصل أصلًا
  //    للسطور اللي بتقرا `override` — يعني اختيار يدوي سليم بيتبلع في صمت.
  const problems = validateOrder(order, plan, override);
  if (problems.length) {
    row.status = 'error';
    row.error  = problems.join(' · ');
    return row;
  }

  // ─── تعديل الموظف اليدوي — بيغلب المطابقة التلقائية ───
  // 🔴 التعديل ممكن يشمل **المدينة** كمان مش المنطقة فقط. تصنيف بوسطة مش
  //    التقسيم الإداري (العبور إداريًا القليوبية وعند بوسطة تحت القاهرة)،
  //    وكمان العميل بيغلط في اختيار المحافظة. من غير ده الحالة دي مالهاش حل
  //    يدوي أصلًا — الشحنة بتروح فرع غلط، وده مش fallback محايد زي المنطقة
  //    الناقصة: المدينة بتحدد الفرع والتسعيرة.
  // ⚠️ التعديل بيتكتب في `planUsed` نفسه عن قصد — كل اللي بعده (بناء الـ
  //    payload · `row.citySent` · **ورجوع 3003 لمسار المحافظة**) بيقرا منه،
  //    فالرجوع بيفضل ماسك المدينة المعدّلة. لو اتكتب في متغير جنبي، الرجوع
  //    كان هيبعت المدينة الأصلية الغلط في صمت.
  let mode = plan.mode;
  let planUsed = { ...plan };

  const ovCityId = override?.cityId || null;
  if (ovCityId && ovCityId !== plan.cityId) {
    const ovCity = catalog.cities.find(c => c.cityId === ovCityId);
    if (!ovCity) {
      row.status = 'error';
      row.error  = `المحافظة المختارة يدويًا (${ovCityId}) مش موجودة في كتالوج بوسطة — ` +
                   `الرفع اتوقف بدل ما يتبعت على المحافظة الأصلية`;
      return row;
    }
    planUsed.cityId   = ovCity.cityId;
    planUsed.cityName = ovCity.cityName;
    row.cityOverridden = true;
  }

  if (override?.districtId) {
    const city = catalog.cities.find(c => c.cityId === planUsed.cityId);
    const { list } = availableDistricts(city);
    const d = list.find(x => x.id === override.districtId);
    // 🔴 مش لاقيينها = **وقف**، مش رجوع صامت للمطابقة التلقائية. الموظف اختار
    //    منطقة صراحةً؛ الرفع على حاجة تانية من غير ما يعرف = شحنة بفلوس على
    //    عنوان مش اللي وافق عليه.
    if (!d) {
      row.status = 'error';
      row.error  = `المنطقة المختارة يدويًا مش موجودة (أو مش متاحة للتسليم) في ` +
                   `محافظة ${planUsed.cityName} عند بوسطة — الرفع اتوقف. افتح النافذة واختر من الأول.`;
      return row;
    }
    mode = 'district';
    planUsed.districtId = d.id;
    planUsed.districtName = d.name;
    row.districtOverridden = true;
  } else if (override?.forceZone) {
    // 🔴 «ارفع على الزون فقط» — درجة وسيطة **يختارها الموظف**، مش تلقائية فقط.
    //    الفايدة مقيسة: هب وكود فرز محددين بدل الهب الافتراضي للمحافظة
    //    (`bosta-api-helper` 8.10.2). الحالة دي بتحصل لما المطابقة التلقائية
    //    مش واثقة من المنطقة، لكن الموظف عارف الزون.
    const z = resolveZoneOverride(catalog, planUsed.cityId, override.zoneId);
    if (!z) {
      row.status = 'error';
      row.error  = `المدينة المختارة يدويًا مش موجودة (أو كل مناطقها مقفولة للتسليم) في ` +
                   `محافظة ${planUsed.cityName} عند بوسطة — الرفع اتوقف. افتح النافذة واختر من الأول.`;
      return row;
    }
    mode = 'zone';
    planUsed.zoneId   = z.zoneId;
    planUsed.zoneName = z.zoneName;
    row.degreeForced  = 'zone';
  } else if (override?.forceProvince || row.cityOverridden) {
    // مدينة متعدّلة من غير منطقة = رفع على مستوى المدينة الجديدة (أفضل بكتير
    // من المدينة الغلط، وبيدخل مسار العناوين غير الواضحة عند بوسطة عادي)
    mode = 'province';
    // ⚠️ التثبيت الصريح بس هو اللي يتسجّل — المدينة المعدّلة من غير منطقة
    //    مسجّلة في `city_overridden` أصلًا، وخلطهم بيخلّي العدّ مضاعف.
    row.degreeForced = override?.forceProvince ? 'province' : null;
  }

  // 🔴 الزون اللي ينفع ننزل عليه لو المنطقة اترفضت. **بيتصفّر لو الموظف عدّل
  //    المدينة** — الزونات المحسوبة ساعتها بتاعة المدينة الأصلية، والنزول
  //    عليها بيرجّع الشحنة للمدينة اللي الموظف رفضها من غير ما حد يشوف.
  const fallbackZoneId = row.cityOverridden
    ? null
    : (planUsed.zoneId || planUsed.localZones?.[0]?.zoneId || null);

  const applyDegree = (m) => {
    const doc = m === 'district' || m === 'zoneName';
    row.contractUsed   = doc ? 'documented' : 'undocumented';
    row.addressDegree  = addressDegree(m);
    row.districtSent   = (m === 'district' || m === 'zoneName') ? planUsed.districtName : null;
    row.zoneSent       = m === 'zone' ? (planUsed.zoneName || null) : null;
    row.zoneRule       = (m === 'zone' && planUsed.zoneRule && planUsed.zoneRule.zoneId === planUsed.zoneId) ? planUsed.zoneRule.term : null;
    return doc;
  };

  let documented = applyDegree(mode);
  let payload = buildDeliveryPayload(order, planUsed, mode);
  let res = await createDeliveryWithImages(env, token, order, payload, documented);
  row.citySent     = planUsed.cityName;
  row.cityAuto     = plan.cityName;

  // 🔴 سلّم النزول **منطقة ← زون ← محافظة** (`bosta-api-helper` 8.5) — خطوة
  //    واحدة لكل رفض، ومصدرها `errorCode` بوسطة مش تخمين. الحلقة محدودة
  //    بطبيعتها (كل درجة بتنزل للي تحتها وفقط) فمفيش دوران.
  while (!res.ok) {
    const next = nextAddressDegree(mode, res.errorCode, fallbackZoneId);
    if (!next) break;
    // ℹ️ **ملحوظة مش تحذير** (v2.7.0): الشحنة اتعملت كاملة — بوسطة رفضت الدرجة
    //    الأعلى وإحنا نزلنا درجة **بقرارنا**، ومفيش حاجة ناقصة ولا تدخّل مطلوب.
    //    والدرجة اللي اتبعتت فعلًا ظاهرة في عمودي «العقد» و«المنطقة المبعوتة».
    row.advisories.push(next === 'zone'
      ? `بوسطة رفضت المنطقة "${row.districtSent}" — اترفعت على زون "${planUsed.localZones?.[0]?.zone || '—'}" بدلها`
      : `بوسطة رفضت ${row.districtSent ? `المنطقة "${row.districtSent}"` : `الزون "${row.zoneSent}"`} — اترفعت على مستوى المحافظة بدلها`);
    mode = next;
    if (next === 'zone') {
      planUsed.zoneId   = fallbackZoneId;
      planUsed.zoneName = planUsed.zoneName || planUsed.localZones?.[0]?.zone || '';
    }
    documented = applyDegree(mode);
    payload = buildDeliveryPayload(order, planUsed, mode);
    res = await createDeliveryWithImages(env, token, order, payload, documented);
  }

  if (!res.ok) {
    row.status = 'error';
    row.error  = humanizeBostaError(res);
    return row;
  }

  actions.push(`رفع الشحنة على بوسطة (${DEGREE_LABEL[row.addressDegree] || 'بالمحافظة'})`);
  row.trackingNumber = res.trackingNumber;
  row.bostaId        = res.bostaId;

  if (!res.trackingNumber) {
    row.status = 'warning';
    row.warnings.push('بوسطة قبلت الشحنة فقط ما رجّعتش رقم تتبع — الكتابة على شوبيفاي اتوقفت');
    return row;
  }

  // الرفع نجح فعلًا — أي فشل بعد كده warning مش error
  try {
    const w = await writeBackToShopify(env, token, order, res.trackingNumber, actions, S1_JOB);
    row.warnings.push(...w);
    // 🔴 الحالة بتتقرا من `warnings` **لوحدها** (v2.7.0) — `advisories`
    //    مابتغيّرش اللون: الصف اللي كل حاجة فيه تمّت بيفضل أخضر ومعاه ملحوظته.
    row.status = row.warnings.length ? 'warning' : 'success';
  } catch (e) {
    row.status = 'warning';
    row.warnings.push(`الشحنة اترفعت (${res.trackingNumber}) لكن الكتابة على شوبيفاي فشلت: ${e.message}`);
    row.shopifyWriteFailed = true;
  }
  await syncProvinceAfterUpload(env, token, order, row, planUsed.cityId);
  return row;
}

// ─── §UPLOAD::logRow ───
async function logRow(env, row, employee, job = S1_JOB) {
  // ⚠️ الترتيب مقصود: `skipped` قبل `error`، و«الكتابة الرجعية فشلت» منفصلة عن
  //    «الرفع فشل» عمدًا — الأولى معناها الشحنة **موجودة فعلًا** عند بوسطة
  //    والأوردر لسه مش عارف بيها؛ خلطهم بيخلي أي إعادة محاولة تعمل شحنة مكررة.
  const type = row.skipped                     ? 'skipped'
             : row.shopifyWriteFailed          ? job.writeFailType
             : row.status === 'error'          ? (row.trackingNumber ? job.writeFailType : job.uploadFailType)
             :                                   job.uploadedType;
  try {
    await writeLog(env.DB, {
      tool: job.tool,
      type,
      employee,
      orderId:   row.orderId,
      orderName: row.orderNumber,
      // نص السجل بياخد الاتنين — التفرقة عايشة في `extra`, والصف المكتوب
      // لازم يفضل مقروء لوحده من غير ما حد يفتح الـ JSON.
      notes:     reupNotePrefix(row) + (row.error || [...row.warnings, ...(row.advisories || [])].join(' · ')
                 || `رقم التتبع ${row.trackingNumber || '—'}`),
      extra: {
        jobType:         job.jobType,
        result:          row.status,
        contract_used:   row.contractUsed,
        // 🔴 `contract_used` **لوحده بقى ناقص** (`bosta-api-helper` 8.10.4):
        //    الزون والمحافظة الاتنين على العقد غير الموثّق، فالعمود مش بيفرّق
        //    بينهم. من غير الدرجة مفيش طريقة نقيس نسبة كل درجة بعدين — وده
        //    قياس مطلوب في أول أسبوع تشغيل.
        address_degree:  row.addressDegree,
        tracking_number: row.trackingNumber,
        bosta_id:        row.bostaId,
        district_sent:   row.districtSent,
        zone_sent:       row.zoneSent || null,
        zone_rule:       row.zoneRule || null,   // v2.29.0 — الزون جاي من قاعدة يدوية
        city_sent:       row.citySent,
        // تدخّل المدينة يتسجّل عشان نقيس تكراره — الحالات اللي بتتكرر هي
        // المرشحة تتحوّل لصف في جدول المحافظات بدل تدخّل يدوي كل مرة
        city_auto:       row.cityAuto,
        city_overridden: !!row.cityOverridden,
        province_sync:   row.provinceSync || null,   // synced · same · skipped · failed (v2.20.0)
        customer_address_sync: row.customerAddressSync || null,   // synced · same · skipped · failed (v2.21.0)
        // 🔴 نفس السبب بالظبط، على مستوى **المنطقة**: من غير العلم ده
        //    `district_sent` مابيفرّقش بين مطابقة نجحت وموظف صلّحها بإيده،
        //    فنسبة نجاح المطابقة **مش قابلة للقراءة من السجل** (v2.5.0).
        district_overridden: !!row.districtOverridden,
        degree_forced:   row.degreeForced,
        status_reset:    row.statusReset || undefined,   // v2.44.0
        address_reused:  row.addressReused || null,   // v2.43.0 — نفس عنوان الشحنة القديمة
        actions:         row.actions,
        // 🔴 قايمتين منفصلتين في السجل كمان (v2.7.0): `warnings` = حاجة ناقصة
        //    محتاجة تدخّل · `advisories` = ملحوظة على عملية تمّت. أي تقرير
        //    بيعدّ «الصفوف اللي محتاجة مراجعة» بيقرا `warnings` — قبل كده كان
        //    بيعدّ القص والتعديل اليدوي معاها.
        warnings:        row.warnings,
        advisories:      row.advisories || [],
        reupload:        row.reupload || undefined,   // v2.38.0 — { replaced, orphaned, unknownState }
      },
    });
  } catch (e) {
    row.logged = false;   // العملية حصلت — لكن مفيش سجل. الواجهة بتحذّر.
  }
}

// ─── §UPLOAD::runBatch ───
// توازي متحفّظ — حدود استهلاك بوسطة مش موثّقة في أي مصدر رسمي.
async function runBatch(items, worker, concurrency) {
  const out = new Array(items.length);
  let idx = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const i = idx++;
      if (i >= items.length) return;
      out[i] = await worker(items[i], i);
    }
  });
  await Promise.all(runners);
  return out;
}

// ══════════════════════════════════════════════════════════════
// §RE-UPLOAD — منطق الاسترجاع/الاستبدال
// 🔴 البلوك ده **مايتدمجش** مع §UPLOAD فوقه. الفرق مش في if واحدة —
//    اتجاه العنوان، إشارة الفلوس، المرجع الفريد، ومحتوى الطرد كلهم مختلفين،
//    والخلط بينهم بيطلّع شحنة بفلوس في الاتجاه الغلط (MERGE-BRIEF §٤).
// ══════════════════════════════════════════════════════════════

// ─── §RE-UPLOAD::returnItems ───
// اللي بيرجع فعليًا. صورة المرآة لـ §SHOPIFY-RE::outgoingItems، وبنفس الحماية:
// بيتحسب سيرفر-سايد من الدورة المفتوحة **الواحدة**، فالواجهة عمرها ما بتشوف
// `returns[]` ومش قادرة تعيد تجميعها بطريقة ما قبل v5.2.0 (Rule 15 ②).
// بيغذّي `returnSpecs` في **النوعين** — مقيس حيًا: بوسطة بتخزّن الطرد الراجع
// تحت `returnSpecs` في 25 و30 على السواء.
// 🏷️ المقاس اللي بيتكتب على صور الراجع (v2.34.0 · اتصلّح v2.34.2).
//    ① **المصدر الأكيد:** `variant.selectedOptions` — الـ option اللي اسمه فيه `size` أو `مقاس`
//       (على المتجر: `Shoe size` أو `size`) — نفس مصدر Orders-Packing-Checker. من غير option مقاس
//       (مثلًا option لون بس) = `null`، مابنخمّنش.
//    ② **fallback** لما `selectedOptions` مش موجودة (variant اتمسح · استعلام قديم): آخر جزء من
//       `variantTitle` («Navy / 42») وبعده آخر جزء بعد « - » في `name` — **بشرط** يبان مقاس (رقم
//       أو XS…XXXL)، فلون زي «Black» عمره ما يتكتب «Size: Black».
//    الكسور (½ ⅓ …) بتتحوّل لأرقام ASCII (`44.½` ← `44.5` · `41.⅓` ← `41 1/3`) — الخط مالوش
//    ضمان لرموزها. لاتيني بسيط بس غير كده `null` والصورة بتتبعت من غير كلمة.
const SIZE_OPTION_RE = /size|مقاس/i;
const SIZE_FRACTIONS = [[/\.?\s*½/g, '.5'], [/\.?\s*¼/g, '.25'], [/\.?\s*¾/g, '.75'], [/\.?\s*⅓/g, ' 1/3'], [/\.?\s*⅔/g, ' 2/3']];
const SIZE_LOOKS_LIKE_RE = /^(?:\d{1,3}(?:\.\d{1,2}| \d\/\d)?|(?:[2-5]?XL|XXS|XS|S|M|L))$/i;
function normalizeSizeText(raw) {
  let v = String(cleanText(raw) || '');
  for (const [re, to] of SIZE_FRACTIONS) v = v.replace(re, to);
  v = v.replace(/\s+/g, ' ').trim();
  return /^[\x20-\x7E]{1,12}$/.test(v) ? v : null;
}
function itemSize(li) {
  const opts = li?.variant?.selectedOptions;
  if (Array.isArray(opts) && opts.length) {
    const o = opts.find((x) => SIZE_OPTION_RE.test(String(x?.name || '')) && cleanText(x?.value));
    return o ? normalizeSizeText(o.value) : null;
  }
  const vt = cleanText(li?.variantTitle);
  let v = vt && vt.toLowerCase() !== 'default title' ? vt : null;
  if (!v) { const m = String(cleanText(li?.name) || '').match(/ - ([^-]+)$/); v = m ? m[1] : null; }
  if (!v) return null;
  const size = normalizeSizeText(v.split('/').pop());
  return size && SIZE_LOOKS_LIKE_RE.test(size) ? size : null;
}

function resolveReturnItems(cycle) {
  return (cycle?.returnLineItems?.edges || [])
    .map((edge) => {
      const li  = edge?.node?.fulfillmentLineItem?.lineItem;
      const qty = edge?.node?.quantity || 1;
      if (!li) return null;
      return {
        label: cleanText(li.sku) || cleanText(li.name) || null,
        size: itemSize(li),
        qty,
        unitPrice: parseFloat(li.originalUnitPriceSet?.shopMoney?.amount || 0) || 0,
        imageUrl: cleanText(li.image?.url) || null,
      };
    })
    .filter((row) => row && row.label);
}

// ⚠️ ملاحظة الأوردر بتتلمّ في سطر واحد. حقل `notes` عند بوسطة نص واحد والمندوب
//    بيقراه؛ سطر جديد خام بيكسّر الصف.
//    ⚠️ والـ `note` ملاحظات **داخلية** لخدمة العملاء — الكلام ده بيوصل للمندوب.
function flattenNote(note) {
  const text = cleanText(note).replace(/\s*\n+\s*/g, ' / ').replace(/\s{2,}/g, ' ').trim();
  return text ? text.slice(0, 500) : null;
}

function describeItems(rows) {
  return rows.map((r) => `${r.label} x${r.qty}`).join(' | ').slice(0, 900) || null;
}
function countItems(rows) {
  return rows.reduce((sum, r) => sum + (r.qty || 1), 0);
}
function valueItems(rows) {
  return rows.reduce((sum, r) => sum + (parseFloat(r.unitPrice) || 0) * (r.qty || 1), 0);
}

// ─── §RE-UPLOAD::uniqueRef ───
// 🔴 مقيس حيًا 10-09-2026 — ده **بيناقض** اللي كان مكتوب في `bosta-api-helper`
//    8.3 و`ecommoda-constants` §3.3، فاقرا الجدول مش النص القديم:
//
//   نفس الـ uref والشحنة الأصلية عايشة  → 400 · errorCode "11000"
//   نفس الـ uref بعد terminate           → 201  (الإلغاء **بيحرّر** القيمة)
//   نفس businessReference بـ uref مختلف  → 201  (ده اللي الإكسيل كان بيعمله)
//   نفس الـ uref على **نوع شحنة تاني**   → 400 · "11000" (الفرادة على الحساب كله)
//
// فالحارس حقيقي، وهو بالظبط الحارس اللي عايزينه: بيمنع شحنة تانية بفلوس لدورة
// ليها شحنة، وبيسمح بإعادة رفع مصححة بعد إلغاء الغلط.
//
// `businessReference` بيفضل `order.name` بالحرف — كل سكانرات الستاك بتدوّر بيه —
// والفرادة لكل دورة عايشة في الحقل المخفي ده. **`#12345` لوحده ممنوع هنا**:
// ده بالظبط اللي شحنة s1 بتبعته، فهيصطدم بيها.
function buildUniqueRef(order, jobType) {
  const cycleName = cleanText(order?.currentCycle?.name);
  const n = cycleName.match(/-R(\d+)$/i)?.[1] || null;
  if (!n) {
    return {
      ok: false,
      code: 'CYCLE_NAME_UNPARSEABLE',
      value: cycleName || '—',
      // Rule 13/14 — مفيش رجوع صامت. رقم متخمّن معناه إن نفس الدورة تترفع
      // مرتين تحت مرجعين مختلفين، والاتنين بفلوس.
      action: 'اسم الدورة في شوبيفاي مش على الشكل المتوقع (#12345-R1) — مش قادرين نبني مرجع فريد '
            + 'للشحنة، والرفع اتوقف بدل ما نخمّن رقم ونسمح برفع مكرر بفلوس. راجع الدورة في شوبيفاي.',
    };
  }
  return { ok: true, uref: `${cleanText(order.name)}${jobType === JOB_EXCHANGE ? '-EX' : '-R'}${n}` };
}

// ─── §RE-UPLOAD::reopenedCycleRef ───
// 🔴 دورة اتفتحت تاني بنفس الرقم (R1 → شوبيفاي ما عملتش R2): المرجع الفريد
//    `#12345-EX1` لسه محجوز عند بوسطة على شحنة الدورة القديمة (حتى لو حالتها
//    Returned — الفرادة بتتحرر بـ`terminate` بس)، فالرفع بيرجع `400 · 11000`.
//    (طلب أحمد 01-10-2026 · `#54549`: استبدال تاني على نفس الأوردر.)
//    الحل: لاحقة عدّادية — `#12345-EX1-2` ثم `-3`… بدل ما الأوردر يفضل متعطّل.
//    ⛔ **مش بديل لحارس 11000 العام**: الحارس ده هو اللي بيمنع شحنة تانية بفلوس
//    لنفس الدورة (ضغطتين · إعادة رفع). فاللاحقة **مشروطة بدليل رفع سابق على
//    الأوردر نفسه** (تاج `Bosta_Uploaded_S2` أو ميتافيلد `_s2`) — الموظف شافه
//    في نافذة «مرفوعة قبل كده» ووافق. من غير الدليل ده 11000 بيفضل خطأ.
//    ⚠️ سقف المحاولات عشان حلقة مفتوحة على نداءات بتكلّف ما تبقاش ممكنة.
const MAX_REOPEN_SUFFIX = 5;
function hasPriorS2Upload(order, job) {
  const tags = Array.isArray(order?.tags) ? order.tags : [];
  return !!(cleanText(order?.mfTrackS2?.value) || tags.includes(job.tag));
}
function nextReopenedUref(baseUref, attempt) {
  // attempt=2 → `${base}-2` · الأولى (بلا لاحقة) هي الـbase نفسه
  return `${baseUref}-${attempt}`;
}

// ─── §RE-UPLOAD::resolveCod ───
// 🔴 §UPLOAD فوق بيلف القيمة دي في `Math.abs`. ده **صح هناك** (السالب في s1
//    معناه العميل دفع زيادة) و**كارثة هنا**: بيحوّل «رجّعله ٢٠٠٠» لـ«حصّل منه
//    ٢٠٠٠». الإشارة حمّالة معنى — من ٤ أوردرات R/E مقيسة **٣ سالبين**.
//    ❌ ممنوع نسخ سطر الـ cod من §UPLOAD::buildDeliveryPayload لهنا. ❌
function resolveCod(order) {
  const raw = parseFloat(order?.totalOutstandingSet?.shopMoney?.amount || 0) || 0;
  const cod = Math.max(raw, COD_REFUND_MIN);
  return {
    cod,
    raw,
    // بوسطة بترفض أي حاجة تحت -2000 (400 · errorCode "3008")، فالقص إلزامي —
    // فقط **معلَن**، مش صامت. الباقي بيتسوّى مكتبيًا، والموظف لازم يشوف الرقم.
    // (`#53517`: مستحق 2700 · الملف كان بيكتب 2000 والفرق مايبانش لحد.)
    clipped: raw < COD_REFUND_MIN,
    remainder: raw < COD_REFUND_MIN ? Math.abs(raw - COD_REFUND_MIN) : 0,
  };
}

// ─── §RE-UPLOAD::cycleImageUrls ───
// 🔴 صور الطرد في `2150` لازم تبقى صور **قطع الدورة اللي بتتشحن** مش أي سطر في
//    الأوردر: `#57833` (دورة R3 استرجاع) اتبعتت بصورة Columbia — القطعة اللي العميل
//    **محتفظ بيها** — لأن `fetchProductImageUrls` كان بيقرا `currentQuantity > 0`
//    على الأوردر كله، والقطع الراجعة `currentQuantity = 0`.
//    استرجاع ← القطع الراجعة · استبدال ← القطع الخارجة (نفس مصدر `goodsValue`)
//    وfallback للراجعة لو الخارجة مالهاش صور. ⛔ ومفيش رجوع لصور الأوردر العامة.
const pickImageUrls = (rows) => [...new Set((rows || []).map((r) => r?.imageUrl).filter(Boolean))];
// 🔴 v2.32.0: من غير سقف. صور الراجع بتتخطّط للإرسال في `planProofSources` (collage لو > ٣).
function cycleImageUrls(returns, outgoing, jobType) {
  if (jobType === JOB_EXCHANGE) {
    const out = pickImageUrls(outgoing);
    if (out.length) return out;
  }
  return pickImageUrls(returns);
}

// ─── §RE-UPLOAD::buildPayloadParts ───
// كل اللي الـ payload محتاجه من الدورة في مكان واحد، عشان التحقق تحت وبنّاء
// الـ payload مايختلفوش عليه أبدًا.
function buildPayloadParts(order, jobType) {
  const cycle    = order?.currentCycle || null;
  const returns  = resolveReturnItems(cycle);
  const outgoing = Array.isArray(order?.outgoingItems) ? order.outgoingItems : [];
  const money    = resolveCod(order);

  // قيمة البضاعة = اللي **بيسافر**. على الاستبدال ده الطرد الخارج؛ على
  // الاسترجاع القطع الراجعة.
  // ⚠️ وعليها تكلفة مباشرة: تأمين تلقائي **`clamp(1% , 10 , 50)`** — و
  //    `shipmentFees` شامله أصلًا، متجمعوش عليه تاني (`bosta-api-helper` 8.9).
  // 🔴 محروسة بين GOODS_MIN وGOODS_MAX في `validateReOrder` — والقيمة هنا
  //    متحسبة من سعر القطع مش من subtotal الأوردر، فالنزول تحت ١٠٠ وارد جدًا.
  const goodsValue = outgoing.length ? valueItems(outgoing) : valueItems(returns);

  return {
    ...money,
    returnItems: returns,
    // 🔴 صور الدورة نفسها — مش صور الأوردر كله (#57833). §BOSTA::openPackageImages
    imageUrls: cycleImageUrls(returns, outgoing, jobType),
    // 🖼️ صور القطع **الراجعة** دايمًا (حتى في الاستبدال) — بتتبعت في businessProofOfReturnedPackages
    //    (v2.26.0). v2.33.0: خطة مصادر (نص = صورة أصلية · `{collage}` = دمج) بحد بوسطة ٣.
    proofSources: planProofSources(returns),
    returnCount: countItems(returns),
    returnDescription: describeItems(returns),
    outgoingCount: countItems(outgoing),
    outgoingDescription: describeItems(outgoing),
    goodsValue: Math.round(goodsValue * 100) / 100,
  };
}

// ─── §RE-UPLOAD::buildRePayload ───
// 🔴 **الاتجاه بيتقلب حسب النوع.** مقيس حيًا 10-09-2026:
//
//              CRP (25)                    Exchange (30)
//   العميل     pickupAddress               dropOffAddress
//   المخزن     dropOffAddress (تلقائي)      pickupAddress (تلقائي)
//
// بوسطة بتملا ناحية المخزن لوحدها من `businessLocationId`. بعت عنوان العميل في
// `dropOffAddress` على CRP بيرجّع HTTP 500
// ("Cannot read properties of undefined (reading 'city')") — **مش 400 نضيف**.
function buildRePayload(order, plan, mode, jobType, parts) {
  const sa = order.shippingAddress || {};

  const fullName  = cleanText(sa.name) || `${cleanText(sa.firstName)} ${cleanText(sa.lastName)}`.trim();
  const nameParts = fullName.split(/\s+/).filter(Boolean);
  const firstName = cleanText(sa.firstName) || nameParts[0] || '';
  const lastName  = cleanText(sa.lastName)  || nameParts.slice(1).join(' ');

  // 🔴 `wirePhone` مش `normPhone` — الأخيرة مفتاح **مقارنة** فقط. المتجر فيه
  //    تلات أشكال مقيسة، منها `+20 12 71043044` **بمسافات** (`#53849`).
  const phone  = wirePhone(sa.phone);
  const second = wirePhone(order?.customer?.phone || order?.phone);
  const sendSecond = second && normPhone(second) !== normPhone(phone);

  const firstLine = [
    [sa.address1, sa.address2].filter(Boolean).join(' - '),
    `${cleanText(sa.city)}- ${cleanText(sa.province)}`,
  ].filter(Boolean).join(', ').trim();

  // 🔴 الحقل `city` — **مش `cityName`**. الڤاليديتور مش شايف `cityName` أصلًا
  //    وبيتجاهله بصمت، فأي نسخ حرفي من داشبورد بوسطة بيقع في الفخ ده.
  const address = buildAddressObject(plan, mode, firstLine);

  const receiver = { firstName, phone };            // الإلزامي الموثّق
  if (lastName)   receiver.lastName    = lastName;
  if (fullName)   receiver.fullName    = fullName;  // اختياري — **مع** firstName مش بدلها
  if (sendSecond) receiver.secondPhone = second;

  const payload = {
    type: BOSTA_TYPE_BY_JOB[jobType],
    cod: parts.cod,                                  // 🔴 بإشارتها — §RE-UPLOAD::resolveCod
    goodsInfo: { amount: parts.goodsValue },         // ⚠️ تأمين تلقائي clamp(1%,10,50) — 8.9
    receiver,
    // الطرد الراجع — موجود في **النوعين**.
    returnSpecs: {
      packageType: 'Parcel',
      size: 'SMALL',
      packageDetails: { itemsCount: parts.returnCount, description: parts.returnDescription },
    },
    businessLocationId: BOSTA_LOCATION_ID,
    businessReference: cleanText(order.name),        // ق-١ — بالحرف، بالهاش
    uniqueBusinessReference: parts.uref,             // ق-٢ — لكل دورة، مخفي عن أي بحث
  };

  // 🔴 CRP (25) **من غير** `allowToOpenPackage` — زي الداشبورد بالظبط (v2.25.0 · مقيس
  //    24-10-2026 على ٤ شحنات تجريبية). بوسطة بتفرض صورة في `deliveryImages` لما الفلاج
  //    `true` (رفض `2150` لو الصورة في `businessProofOfReturnedPackages` بس)، و`deliveryImages`
  //    بتتعرض تحت «New shipment details» — يعني الفلاج `true` + صورة الراجع في المكان
  //    الصح **مستحيلين مع بعض**. الغياب = `false` عند بوسطة (اتسجّل `false` في الـ GET).
  //    الاستبدال (30) والشحن العادي (10) فلاجهم `true` زي ما هو (قرار 13-09-2026).
  if (jobType !== JOB_RETURN) payload.allowToOpenPackage = ALLOW_OPEN_PKG;

  if (jobType === JOB_EXCHANGE) {
    payload.dropOffAddress = address;
    // الطرد الخارج. `analyzeReturnCycles` بترفض استبدال من غير حاجة خارجة
    // (`EXCHANGE_WITHOUT_ITEMS`)، فده عمره ما بيبقى فاضي.
    payload.specs = {
      packageType: 'Parcel',
      size: 'SMALL',
      packageDetails: { itemsCount: parts.outgoingCount, description: parts.outgoingDescription },
    };
  } else {
    payload.pickupAddress = address;
    // مفيش `specs` على CRP — مفيش حاجة خارجة من المخزن. متحقَّق: مقبول (201).
  }

  // ⚠️ `flexShippingInfo` **مابيتبعتش** هنا عن قصد (بعكس s1). بوسطة بتحطها
  //    لوحدها وبتعلّمها `status: "Not Applicable"` على شحنات R/E، فبعتها
  //    مابيغيّرش حاجة.
  const notes = flattenNote(order.note);
  if (notes) payload.notes = notes;                  // `notes` الاسم الرسمي؛ `deliveryNotes` مش موجود
  return payload;
}

// ─── §RE-UPLOAD::validateReOrder ───
// `worker-builder` ⑩① — كل فحص رخيص بيشتغل **قبل** النداء اللي مافيش رجوع منه.
// إنشاء الشحنة بيكلّف فلوس حقيقية؛ رفض بعده بيسيب شحنة مدفوعة محدش طلبها.
function validateReOrder(order, plan, parts, jobType, override) {
  const problems = [];
  const sa = order.shippingAddress || {};

  if (!plan.ok) { problems.push(plan.error); return problems; }

  if (!wirePhone(sa.phone) || normPhone(sa.phone).length < 8) {
    problems.push('رقم تليفون الشحن ناقص أو غير صالح');
  }
  const fullName = cleanText(sa.name) || `${cleanText(sa.firstName)} ${cleanText(sa.lastName)}`.trim();
  if (!fullName) problems.push('اسم المستلم فاضي — firstName إلزامي عند بوسطة');

  const firstLineLen = [sa.address1, sa.address2, sa.city, sa.province].filter(Boolean).join(' ').length;
  if (firstLineLen <= 5) problems.push('العنوان أقصر من الحد الأدنى (أكتر من ٥ حروف)');

  if (parts.cod > COD_MAX) {
    problems.push(`قيمة التحصيل ${parts.cod.toLocaleString('en-US')} أعلى من الحد الموثّق ${COD_MAX.toLocaleString('en-US')}`);
  }
  // 🔴 نفس حارس `§BOSTA::goodsProblems` — والحالة هنا **أقرب بكتير**: قيمة
  //    البضاعة في R/E متحسبة من سعر القطع اللي بتسافر (مش subtotal الأوردر)،
  //    فقطعة راجعة بـ٨٠ جنيه بتدّي `amount: 80` وبوسطة بترفض بـ41591.
  problems.push(...goodsProblems(parts.goodsValue));
  problems.push(...coverageProblems(plan, override));

  // شحنة من غير طرد على أي من الناحيتين مش شحنة. ناحية الاستبدال متمنوعة فوق
  // (`EXCHANGE_WITHOUT_ITEMS`)؛ ده بيمسك ناحية الاسترجاع، اللي مفيش حاجة تانية بتفحصها.
  if (!parts.returnCount) {
    problems.push('مفيش ولا قطعة راجعة في الدورة المفتوحة — الشحنة مالهاش محتوى، الرفع اتوقف');
  }
  if (jobType === JOB_EXCHANGE && !parts.outgoingCount) {
    problems.push('مفيش ولا قطعة خارجة على الاستبدال — الرفع اتوقف');
  }
  return problems;
}

// ─── §RE-UPLOAD::uploadOneRE ───
// أربع حالات مش اتنين — `worker-builder` Step 5A ④.
// 🔴 `warning` هنا معناها **الشحنة موجودة عند بوسطة ومعاها رقم تتبع** وحاجة
//    بعدها ما تمّتش. ممنوع تتعرض كفشل: إعادة الرفع بتشتري شحنة تانية بفلوس.
async function uploadOneRE(env, token, order, catalog, job, override) {
  const actions = [];
  const row = {
    orderId: cleanText(order.id),
    orderGid: cleanText(order.id),
    orderNumber: cleanText(order.name),
    status: 'error',
    actions,
    trackingNumber: null,
    bostaId: null,
    uref: null,
    contractUsed: null,
    addressDegree: null,
    citySent: null,
    cityAuto: null,
    districtSent: null,
    zoneSent: null,
    cityOverridden: false,
    // ─── قياس التدخّل اليدوي على العنوان — نفس §UPLOAD بالحرف (v2.5.0) ───
    districtOverridden: false,
    degreeForced: null,
    codSent: null,
    codClipped: false,
    codRemainder: 0,
    // 🔴 اتكتبت حالة S2 فعلًا؟ (استرجاع فقط). السجل بيقرا منه: `valueAfter`
    //    وصف `metafields_change` الاتنين بيتبنوا عليه، فصف بيقول «اتحركت»
    //    وهي ما اتحركتش **مستحيل** — ده بالظبط الصف اللي بيدّي KPIs زمن
    //    الدورة تاريخ اتحرك فيه حاجة على الورق فقط.
    s2Written: false,
    warnings: [],
    // ─── ℹ️ ملحوظات إعلامية — منفصلة عن `warnings` عن قصد (v2.7.0) ───
    // 🔴 `warnings` = **حاجة ناقصة**: الشحنة موجودة عند بوسطة بفلوس وحاجة بعدها
    //    ما تمّتش، والصف بياخد «⚠ تم جزئيًا» عشان الموظف يتدخّل.
    //    `advisories` = العملية **تمّت بالكامل** وفيه معلومة تستاهل تتقال
    //    (المبلغ اتقص عند حد بوسطة · المدينة اتعدّلت يدويًا · العنوان نزل درجة).
    //    الاتنين كانوا في قايمة واحدة، والشرط `warnings.length ? 'warning'`
    //    كان بيدّي **أصفر على صف سليم اتعمل فيه كل حاجة** — والأصفر الكذّاب
    //    بيعلّم الموظف يعدّي على الأصفر الحقيقي (نفس مرض `already` في
    //    `worker-builder` 5A ④). القاعدة الفاصلة: **فيه حاجة محتاجة تدخّل؟**
    //    أيوه = `warnings` · لأ = `advisories`.
    advisories: [],
    error: null,
    logged: true,
  };

  const plan  = resolveAddress(order, catalog);
  const parts = buildPayloadParts(order, job.jobType);

  // 🔴 الـ `override` بيتبعت هنا للسبب اللي في `§UPLOAD::uploadOne` بالظبط:
  //    حارس التغطية بيقف **قبل** السطور اللي بتقرا التعديل اليدوي تحت.
  const problems = validateReOrder(order, plan, parts, job.jobType, override);
  if (problems.length) { row.error = problems.join(' · '); return row; }

  const ref = buildUniqueRef(order, job.jobType);
  if (!ref.ok) { row.error = `${ref.code}: ${ref.action}`; return row; }
  row.uref = ref.uref;

  // ─── تعديل الموظف اليدوي — بيغلب المطابقة التلقائية ───
  // 🔴 ممكن يغيّر **المدينة** مش المنطقة فقط: تصنيف بوسطة مش التقسيم الإداري،
  //    والعميل بيغلط في اختيار المحافظة. من غيره الصفوف دي مالهاش حل يدوي —
  //    والمدينة الغلط مش fallback محايد زي المنطقة الناقصة، هي بتحدد الفرع
  //    والتسعيرة.
  // ⚠️ التعديل بيتكتب في `planUsed` نفسه عن قصد: الـ payload وحقول الصف
  //    **ورجوع 3003** كلهم بيقروا منه، فالرجوع بيفضل ماسك المدينة المصححة.
  //    متغير جنبي كان هيبعت الغلط تاني في صمت.
  let mode = plan.mode;
  const planUsed = { ...plan };

  const ovCityId = override?.cityId || null;
  if (ovCityId && ovCityId !== plan.cityId) {
    const ovCity = catalog.cities.find((c) => c.cityId === ovCityId);
    if (!ovCity) {
      row.error = `المحافظة المختارة يدويًا (${ovCityId}) مش موجودة في كتالوج بوسطة — `
                + 'الرفع اتوقف بدل ما يتبعت على المحافظة الأصلية';
      return row;
    }
    planUsed.cityId   = ovCity.cityId;
    planUsed.cityName = ovCity.cityName;
    row.cityOverridden = true;
  }

  if (override?.districtId) {
    const city = catalog.cities.find((c) => c.cityId === planUsed.cityId);
    const { list } = availableDistricts(city);
    const d = list.find((x) => x.id === override.districtId);
    // 🔴 مش لاقيينها = **وقف**، مش رجوع صامت للمطابقة التلقائية. الموظف اختار
    //    منطقة صراحةً؛ الشحن على حاجة تانية من غير ما يعرف = شحنة بفلوس على
    //    عنوان مش اللي وافق عليه.
    if (!d) {
      row.error = `المنطقة المختارة يدويًا مش موجودة (أو مش متاحة للتسليم) في `
                + `محافظة ${planUsed.cityName} عند بوسطة — الرفع اتوقف. افتح النافذة واختر من الأول.`;
      return row;
    }
    mode = 'district';
    planUsed.districtId   = d.id;
    planUsed.districtName = d.name;
    row.districtOverridden = true;
  } else if (override?.forceZone) {
    // 🔴 نفس حارس §UPLOAD بالحرف — الوقف مش الرجوع الصامت.
    const z = resolveZoneOverride(catalog, planUsed.cityId, override.zoneId);
    if (!z) {
      row.error = `المدينة المختارة يدويًا مش موجودة (أو كل مناطقها مقفولة للتسليم) في `
                + `محافظة ${planUsed.cityName} عند بوسطة — الرفع اتوقف. افتح النافذة واختر من الأول.`;
      return row;
    }
    mode = 'zone';
    planUsed.zoneId   = z.zoneId;
    planUsed.zoneName = z.zoneName;
    row.degreeForced  = 'zone';
  } else if (override?.forceProvince || row.cityOverridden) {
    mode = 'province';
    row.degreeForced = override?.forceProvince ? 'province' : null;
  }

  const parts2 = { ...parts, uref: ref.uref };

  // 🔴 نفس قاعدة §UPLOAD: الزون الاحتياطي **بيتصفّر لو المدينة اتعدّلت يدويًا**،
  //    لأنه محسوب على المدينة الأصلية اللي الموظف رفضها.
  const fallbackZoneId = row.cityOverridden
    ? null
    : (planUsed.zoneId || planUsed.localZones?.[0]?.zoneId || null);

  const applyDegree = (m) => {
    const doc = m === 'district' || m === 'zoneName';
    row.contractUsed  = doc ? 'documented' : 'undocumented';
    row.addressDegree = addressDegree(m);
    row.districtSent  = (m === 'district' || m === 'zoneName') ? planUsed.districtName : null;
    row.zoneSent      = m === 'zone' ? (planUsed.zoneName || null) : null;
    row.zoneRule      = (m === 'zone' && planUsed.zoneRule && planUsed.zoneRule.zoneId === planUsed.zoneId) ? planUsed.zoneRule.term : null;
    return doc;
  };

  // 🔴 إنشاء الشحنة + إعادة محاولة المرجع الفريد المحجوز (§RE-UPLOAD::reopenedCycleRef).
  //    بيقرا `parts2.uref` الحالي ويبنيه من جديد في كل محاولة، فالنزول درجة
  //    (تحت) بيفضل ماسك آخر مرجع اتقبل بدل ما يرجّع الأصلي المحجوز.
  const baseUref = ref.uref;
  let urefAttempt = 1;
  const createWithRef = async (m, doc) => {
    let pl = buildRePayload(order, planUsed, m, job.jobType, parts2);
    let r = await createDeliveryWithImages(env, token, order, pl, doc, parts2.imageUrls, parts2.proofSources);
    while (!r.ok && String(r.errorCode) === '11000'
           && hasPriorS2Upload(order, job) && urefAttempt < MAX_REOPEN_SUFFIX) {
      urefAttempt += 1;
      parts2.uref = nextReopenedUref(baseUref, urefAttempt);
      row.uref = parts2.uref;
      pl = buildRePayload(order, planUsed, m, job.jobType, parts2);
      r = await createDeliveryWithImages(env, token, order, pl, doc, parts2.imageUrls, parts2.proofSources);
    }
    return r;
  };

  let documented = applyDegree(mode);
  let res;
  try {
    res = await createWithRef(mode, documented);
  } catch (e) {
    row.error = e.message;
    return row;
  }

  row.citySent     = planUsed.cityName;
  row.cityAuto     = plan.cityName;
  row.codSent      = parts.cod;
  row.codClipped   = parts.clipped;
  row.codRemainder = parts.remainder;

  // 🔴 سلّم النزول **منطقة ← زون ← محافظة** — نفس منطق §UPLOAD بالظبط، ومن
  //    **نفس** الدالة (`nextAddressDegree`). الشكل هو اللي بيختلف بين الوضعين
  //    (الاتجاه بيتقلب في R/E)، مش ترتيب الدرجات.
  while (!res.ok) {
    const next = nextAddressDegree(mode, res.errorCode, fallbackZoneId);
    if (!next) break;
    // ℹ️ **ملحوظة مش تحذير** (v2.7.0): الشحنة اتعملت كاملة — بوسطة رفضت الدرجة
    //    الأعلى وإحنا نزلنا درجة **بقرارنا**، ومفيش حاجة ناقصة ولا تدخّل مطلوب.
    //    والدرجة اللي اتبعتت فعلًا ظاهرة في عمودي «العقد» و«المنطقة المبعوتة».
    row.advisories.push(next === 'zone'
      ? `بوسطة رفضت المنطقة "${row.districtSent}" — اترفعت على زون "${planUsed.localZones?.[0]?.zone || '—'}" بدلها`
      : `بوسطة رفضت ${row.districtSent ? `المنطقة "${row.districtSent}"` : `الزون "${row.zoneSent}"`} — اترفعت على مستوى المحافظة بدلها`);
    mode = next;
    if (next === 'zone') {
      planUsed.zoneId   = fallbackZoneId;
      planUsed.zoneName = planUsed.zoneName || planUsed.localZones?.[0]?.zone || '';
    }
    documented = applyDegree(mode);
    try {
      res = await createWithRef(mode, documented);
    } catch (e) {
      row.error = e.message;
      return row;
    }
  }

  if (!res.ok) { row.error = humanizeBostaError(res, job); return row; }

  // ℹ️ ملحوظة مش تحذير: الشحنة اتعملت كاملة بمرجع فريد بلاحقة — الموظف لازم
  //    يعرف ليه المرجع مش `#12345-EX1` (بيبان في السجل وعمود الملحوظة).
  if (urefAttempt > 1) {
    row.advisories.push(
      `الدورة ${cleanText(order.cycleName) || ''} اتفتحت تاني بعد شحنة سابقة — `
      + `المرجع الفريد اتغيّر لـ ${row.uref} (الأصلي ${baseUref} محجوز عند بوسطة على الشحنة القديمة)`);
  }

  actions.push(`رفع شحنة ${job.label} على بوسطة (${DEGREE_LABEL[row.addressDegree] || 'بالمحافظة'})`);
  row.trackingNumber = res.trackingNumber;
  row.bostaId        = res.bostaId;

  // 🖼️ صورة الراجع (CRP v2.25.0 · الاستبدال v2.26.0) — ملحوظة على عملية تمّت، مش نقص: الشحنة
  //    موجودة كاملة. `proofImage` بيتكتب في D1 (`extra.proof_image`) عشان نقيس كام شحنة راحت
  //    بدون صورة راجع وكام احتاجت الاحتياطي (`both` في الاسترجاع بس).
  row.proofImage = res.imageFallback ? 'both' : (res.proofState || (res.imageNote ? 'none' : 'proof'));
  if (res.imageNote) row.advisories.push(res.imageNote);
  if (res.imageFallback) {
    row.advisories.push('بوسطة طلبت صورة في deliveryImages كمان — الصورة ظاهرة تحت New shipment details وReturned shipment details');
  }

  // ✂ القص **معلَن ومقصود** — حد بوسطة (`errorCode 3008`)، والشحنة اتعملت
  //    بالمبلغ المقصوص بنجاح. ملحوظة للتسوية المكتبية، مش نقص في العملية.
  if (parts.clipped) {
    row.advisories.push(
      `العميل ليه ${Math.abs(parts.raw).toLocaleString('en-US')} — بوسطة هترجّع `
      + `${Math.abs(COD_REFUND_MIN).toLocaleString('en-US')} فقط (حد بوسطة)، والباقي `
      + `${parts.remainder.toLocaleString('en-US')} يتسوّى مكتبيًا`,
    );
  }
  // ✎ توثيق لفعل **الموظف نفسه** — مش حاجة ما تمّتش.
  if (row.cityOverridden) {
    row.advisories.push(`المحافظة اتغيّرت يدويًا من ${row.cityAuto} إلى ${row.citySent}`);
  }

  // 🔴 من هنا ورايح الشحنة **موجودة وبتكلّف فلوس**. أي حاجة بعدها warning،
  //    عمرها ما تبقى error (`worker-builder` ⑩②).
  if (!res.trackingNumber) {
    row.status = 'warning';
    row.warnings.push('بوسطة قبلت الشحنة فقط ما رجّعتش رقم تتبع — دوّر عليها على الداشبورد برقم الأوردر قبل أي إعادة رفع');
    return row;
  }

  // رقم تتبع S2 بقى ليه ميتافيلد من v2.0.0 (`custom.bosta_tracking_number_s2`)
  // + تاج `Bosta_Uploaded_S2`. 🔴 `custom.courier` **مابيتكتبش** هنا — اتتحقّق
  // منه في حارس الدورات قبل الشحنة.
  try {
    const w = await writeBackToShopify(env, token, order, res.trackingNumber, actions, job);
    row.warnings.push(...w);
    // الدالة بترمي على أي كتابة ما اتأكدتش، فالوصول هنا معناه إن الحالة
    // (لو الوضع بيكتبها أصلًا) **اتكتبت واتأكدت** من شوبيفاي.
    row.s2Written = !!job.uploadStatus;
  } catch (e) {
    row.warnings.push(
      `الشحنة اترفعت (${res.trackingNumber}) لكن كتابة رقم التتبع/التاج${job.uploadStatus ? '/الحالة' : ''} على شوبيفاي فشلت: ${e.message} — `
      + '**متعيدش الرفع**، ده بيعمل شحنة تانية بفلوس.',
    );
    row.shopifyWriteFailed = true;
  }

  // 🔴 محافظة الأوردر على شوبيفاي (v2.20.0) — تلقائي لو الموظف غيّر محافظة بوسطة
  await syncProvinceAfterUpload(env, token, order, row, planUsed.cityId);

  // 🔴 نفس قاعدة §UPLOAD: `advisories` **مش** بتلوّن الصف (v2.7.0). صف اتعملت
  //    فيه الشحنة والكتابة والتاج والحالة — وكل اللي عليه إن المبلغ اتقص عند
  //    حد بوسطة — **نجاح**، والملحوظة بتتعرض جنبه.
  row.status = row.warnings.length ? 'warning' : 'success';
  return row;
}

// ─── §RE-UPLOAD::buildReLogRow ───
// صف السجل لرفع R/E — مشترك بين `upload_re` وإعادة الرفع (v2.38.0).
const reupNotePrefix = (r) => (r.reupload
  ? (r.reupload.replaced.length ? `إعادة رفع (بدل ${r.reupload.replaced.join(' · ')}) · ` : 'إعادة رفع · ')
  : '');

function buildReLogRow(r, order, job, employee, now) {
  const type = r.status === 'error' ? job.uploadFailType
             : r.shopifyWriteFailed ? job.writeFailType
             : job.uploadedType;
  return {
    timestamp: now,
    tool: job.tool,
    type,
    employee,
    orderId: order.id,
    orderName: order.name,
    // 🔴 `valueAfter` بيتقرا من **`r.s2Written`** مش من `job.uploadStatus`:
    //    الأول حقيقة مؤكَّدة من شوبيفاي، والتاني نيّة. الصف اللي شحنته
    //    نجحت وكتابته فشلت بيفضل `before == after` — وده الصح، الحالة
    //    فعلًا مكانها. وفي الاستبدال (`uploadStatus = null`) القيمتين
    //    بيفضلوا متساويين دايمًا: مفيش نقلة بتحصل في الرفع أصلًا.
    valueBefore: order.s2Status || job.expectedStatus,
    valueAfter:  r.s2Written ? job.uploadStatus : r.statusReset?.to || (order.s2Status || job.expectedStatus),
    notes: reupNotePrefix(r) + (r.status === 'error'
      ? `فشل رفع ${job.label} على بوسطة — ${r.error}`
      : (() => {
          const notes = [...(r.warnings || []), ...(r.advisories || [])];
          return `رفع ${job.label} على بوسطة · تتبع ${r.trackingNumber || '—'}`
               + (notes.length ? ` · ${notes.join(' · ')}` : '');
        })()),
    extra: {
      jobType: job.jobType,
      result: r.status,
      // نقلة الحالة كأثر خارجي منفصل عن الشحنة — القياس بيفرّق بين
      // «الشحنة اتعملت» و«الأوردر اتحرك».
      s2_status_written: !!r.s2Written,
      s2_status_after: r.s2Written ? job.uploadStatus : null,
      status_reset: r.statusReset || undefined,   // v2.44.0
      tracking_number: r.trackingNumber,
      bosta_id: r.bostaId,
      uniqueBusinessReference: r.uref,
      businessReference: order.name,
      contract_used: r.contractUsed,
      // 🔴 الزون والمحافظة على نفس العقد — الدرجة هي اللي بتفرّق (8.10.4)
      address_degree: r.addressDegree,
      city_sent: r.citySent,
      city_auto: r.cityAuto,
      // القياس اللي بيقول أنهي مدن تستاهل صف في جدول المحافظات بدل
      // تدخّل يدوي كل مرة.
      city_overridden: !!r.cityOverridden,
      province_sync: r.provinceSync || null,
      customer_address_sync: r.customerAddressSync || null,
      // 🖼️ الاسترجاع والاستبدال: `proof` (صورة الراجع اتبعتت) · `both` (احتياطي 2150 على CRP) · `none` (من غير صورة راجع)
      proof_image: r.proofImage || null,
      // نفس حقول §UPLOAD::logRow بالحرف — الوضعين بيتقروا مع بعض
      district_overridden: !!r.districtOverridden,
      degree_forced: r.degreeForced,
      address_reused: r.addressReused || null,
      district_sent: r.districtSent,
      zone_sent: r.zoneSent || null,
      zone_rule: r.zoneRule || null,
      codSent: r.codSent,
      codClipped: r.codClipped,
      codRemainder: r.codRemainder,
      cycleName: order.cycleName || null,
      actions: r.actions,
      // 🔴 نفس تقسيم §UPLOAD::logRow (v2.7.0) — `warnings` محتاجة
      //    تدخّل، و`advisories` ملحوظة على عملية تمّت (القص · تعديل
      //    المدينة · نزول الدرجة).
      warnings: r.warnings,
      advisories: r.advisories || [],
      error: r.error,
      reupload: r.reupload || undefined,   // v2.38.0
    },
  };
}

// ─── §RE-UPLOAD::buildS2ChangeRow ───
// صف `metafields_change` — بس لما الحالة **اتغيّرت** فعلًا (إعادة رفع استرجاع
// من `In-Return` بتكتب نفس القيمة، فمفيش نقلة تتسجّل).
function buildS2ChangeRow(r, order, job, employee, now) {
  if (!r.s2Written) return null;
  const before = order.s2Status || job.expectedStatus;
  if (before === job.uploadStatus) return null;
  return {
    timestamp: now, tool: 'metafields_change', type: 'update', employee,
    orderId: order.id, orderName: order.name,
    valueBefore: before,
    valueAfter: job.uploadStatus,
    notes: `status_2_r_e: ${before} → ${job.uploadStatus} (via ${job.tool} · ${job.uploadedType})`,
    extra: {
      // v2.34.3 (14-12-2026): `metafieldKey` بدون `custom.` + `newValue` + `workerTimestamp` — نفس شكل `order_status`
      // (Rule 9 · order-lifecycle v1.18.0). قبل كده كان `custom.status_2_r_e` ومن غير `newValue`.
      metafieldKey: 'status_2_r_e', newValue: job.uploadStatus, workerTimestamp: new Date().toISOString(),
      sourceTool: job.tool,
      jobType: job.jobType, source: 'upload_re',
      tracking_number: r.trackingNumber,
    },
  };
}

// ─── §RE-UPLOAD::runUploadBatch ───
// توازي متحفّظ — بوسطة مابتنشرش حدود استهلاك في أي مصدر رسمي، فالرقم بيتقاس
// مش بيتخمّن.
// ⚠️ النتايج بترجع بترتيب **المدخل** مهما كان ترتيب الانتهاء — الواجهة بتقرن
//    الصفوف بالفهرس (`worker-builder` ⑬).
async function runUploadBatchRE(env, token, orders, catalog, job, overrides) {
  const out = new Array(orders.length);
  let cursor = 0;

  async function worker() {
    while (cursor < orders.length) {
      const i = cursor++;
      const order = orders[i];
      try {
        out[i] = await uploadOneRE(env, token, order, catalog, job, overrides[cleanText(order.id)] || null);
      } catch (e) {
        out[i] = {
          orderId: cleanText(order.id), orderNumber: cleanText(order.name),
          status: 'error', actions: [], warnings: [], advisories: [],
          trackingNumber: null, error: `خطأ غير متوقع: ${e.message}`, logged: true,
        };
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(UPLOAD_CONC, orders.length) }, worker));
  return out;
}

// ─── §RE-UPLOAD::buildReRow ───
// صف واحد للواجهة — **نفس شكل** `§UPLOAD::buildRow` عشان الجدول وفلاتره ونافذة
// المنطقة يبقوا كود واحد للتلات أوضاع، وزيادة عليه حقول R/E.
function buildReRow(order, catalog, job, cycleAnalysis) {
  const sa = order.shippingAddress || {};
  const { current, outgoing, info } = cycleAnalysis;
  const enriched = { ...order, currentCycle: current, outgoingItems: outgoing.items };
  const parts = buildPayloadParts(enriched, job.jobType);

  let plan;
  if (!catalog) {
    // 🔴 الكتالوج مش متحمّل ≠ «مفيش مطابقة منطقة». الرسالة لازم تقول السبب
    //    الحقيقي، وإلا الموظف بيفتح النافذة يدوّر على منطقة والقايمة فاضية
    //    وهو فاكر إن العنوان هو المشكلة.
    plan = { ok: false, error: 'كتالوج بوسطة مش متحمّل — مسار الرفع المباشر مقفول. تصدير الإكسيل شغّال عادي.' };
  } else {
    // عزل لكل أوردر: خطة بترمي لازم تكلّف **الصف ده** خطته، مش الدفعة كلها.
    try { plan = resolveAddress(order, catalog); }
    catch (e) { plan = { ok: false, error: `فشل حساب خطة العنوان: ${e.message}` }; }
  }

  // 🔴 نفس قاعدة `§UPLOAD::buildRow`: `all` بتحكم المنع، و`problems` هي اللي
  //    بتتعرض — والفرق بينهم رسالة «خارج التغطية» اللي الجدول بيقولها تلات
  //    مرات تانية أصلًا (بادج الحالة · عمود المنطقة · حالة الرفع).
  const all = info.blocked
    ? [`${info.blockReason.code}: ${info.blockReason.action}`]
    : validateReOrder(enriched, plan, parts, job.jobType);

  const ref = buildUniqueRef(enriched, job.jobType);
  if (!ref.ok && !all.length) all.push(`${ref.code}: ${ref.action}`);

  const covered = coverageProblems(plan);
  const problems = all.filter(p => !covered.includes(p));

  const tags = Array.isArray(order.tags) ? order.tags : [];
  const prevTracking = cleanText(order?.mfTrackS2?.value) || null;
  const hasTag = tags.includes(job.tag);

  return {
    jobType:     job.jobType,
    orderId:     String(order.legacyResourceId || String(order.id).split('/').pop()),
    orderGid:    order.id,
    orderNumber: order.name,
    createdAt:   order.createdAt,
    customer:    (sa.name || `${sa.firstName || ''} ${sa.lastName || ''}`).trim(),
    phone:       sa.phone || '',
    secondPhone: (order.customer?.phone && normPhone(order.customer.phone) !== normPhone(sa.phone))
                   ? order.customer.phone : '',
    province:    sa.province || '',
    provinceCode: sa.provinceCode || '',
    addressCity: sa.city || '',
    address1:    sa.address1 || '',
    address2:    sa.address2 || '',
    s2:          cleanText(order?.s2Status?.value),
    courier:     cleanText(order?.courier?.value),
    // 🔴 بإشارتها. الجدول بيعرض «استرداد» لما تكون سالبة — الموظف لازم يشوف
    //    الاتجاه قبل ما يضغط.
    cod:         parts.cod,
    codRaw:      parts.raw,
    codClipped:  parts.clipped,
    codRemainder: parts.remainder,
    goodsValue:  parts.goodsValue,
    itemsCount:  job.jobType === JOB_EXCHANGE ? parts.outgoingCount : parts.returnCount,
    note:        order.note || '',
    // R/E — الدورة والقطع
    cycleName:      info.currentCycleName,
    cycleCreatedAt: current?.createdAt || null,
    cycleInfo:      info,
    returnItems:      parts.returnItems,
    returnCount:      parts.returnCount,
    returnDescription: parts.returnDescription,
    outgoingItems:    outgoing.items,
    outgoingSource:   outgoing.source,
    outgoingCount:    parts.outgoingCount,
    outgoingDescription: parts.outgoingDescription,
    uref:        ref.ok ? ref.uref : null,
    // حالة الرفع السابق — الصف بيفضل ظاهر ومعاه تنبيه، مش بيتشال
    alreadyUploaded: !!(prevTracking || hasTag),
    previousTracking: prevTracking,
    hasUploadTag: hasTag,
    // خطة العنوان — نفس المفاتيح بالظبط بتاعة s1
    addressOk:    plan.ok,
    addressError: plan.ok ? null : plan.error,
    cityName:     plan.ok ? plan.cityName : '',
    // 🔤 نفس `§UPLOAD::buildRow` بالحرف — الجدول واحد للتلات أوضاع
    cityNameAr:   plan.ok ? (plan.cityNameAr || '') : '',
    cityId:       plan.ok ? plan.cityId : '',
    mode:         plan.ok ? plan.mode : 'blocked',
    districtId:   plan.ok ? (plan.districtId || null) : null,
    districtName: plan.ok ? (plan.districtName || null) : null,
    districtNameAr: plan.ok ? (plan.districtNameAr || '') : '',
    ambiguous:    plan.ok ? !!plan.ambiguous : false,
    candidates:   plan.ok ? (plan.candidates || []) : [],
    cityDoubt:    plan.ok ? !!plan.cityDoubt : false,
    crossCity:    plan.ok ? (plan.crossCity || []) : [],
    localZones:   plan.ok ? (plan.localZones || []) : [],
    addressZones: plan.ok ? (plan.addressZones || []) : [],
    zoneId:       plan.ok ? (plan.zoneId || null) : null,
    zoneName:     plan.ok ? (plan.zoneName || null) : null,
    zoneNameAr:   plan.ok ? (plan.zoneNameAr || '') : '',
    zoneDistrictCount: plan.ok ? (plan.zoneDistrictCount || 0) : 0,
    zoneRule:    plan.ok ? (plan.zoneRule || null) : null,
    zoneRuleConflict: plan.ok ? (plan.zoneRuleConflict || null) : null,
    // 🔴 نفس `§UPLOAD::buildRow` بالحرف — زون المنطقة المطابقة، للعرض بس
    districtZoneId:     plan.ok ? (plan.districtZoneId || null) : null,
    districtZoneName:   plan.ok ? (plan.districtZoneName || null) : null,
    districtZoneNameAr: plan.ok ? (plan.districtZoneNameAr || '') : '',
    blockedDistricts:  plan.ok ? (plan.blockedDistricts || []) : [],
    catalogWarning: plan.ok ? plan.catalogWarning : null,
    problems,
    // 🔴 من القايمة **الكاملة** — شيل الرسالة من العرض مايشيلش المنع
    uploadable:  all.length === 0,
    // 🔴 نفس `§UPLOAD::buildRow` بالحرف — موقوف بسبب التغطية وفقط، يعني اختيار
    //    منطقة يدويًا بيحرّره. ⚠️ وحارس الدورات **مش** بيتحرّر بالتعديل اليدوي:
    //    صف `info.blocked` بيدخل في `problems` فبيطفّي العلم ده تلقائيًا.
    coverageOnly: !problems.length && plan.ok && plan.mode === 'coverageBlocked',
  };
}

// ─── §RE-UPLOAD::fetchReRows ───
async function fetchReRows(env, token, job, catalog) {
  const discovery = await fetchReDiscovery(env, token, job);
  const ids = discovery.candidates.map(o => o.id);
  const rows = [];
  let fallbackPossible = false, blockedCount = 0, warnedCount = 0;

  for (const group of chunks(ids, DETAILS_BATCH_SIZE)) {
    const details = await fetchNodesWithCostFallback(env, token, buildReDetailsQuery(), group, 'fetchReDetails');
    if (details.length !== group.length) fallbackPossible = true;

    for (const order of details) {
      // إعادة الفحص على القيم نفسها — فلتر الميتافيلد ممكن يوسّع النتيجة.
      if (cleanText(order?.s2Status?.value) !== job.expectedStatus) continue;
      if (cleanText(order?.courier?.value).toLowerCase() !== COURIER_VALUE.toLowerCase()) continue;

      const analysis = analyzeReturnCycles(order, job.jobType);
      if (analysis.info.blocked) blockedCount += 1;
      else if (analysis.info.warnings.length) warnedCount += 1;

      // 🔴 `returns` و`lineItems` **مش** بيرجعوا للواجهة عن قصد: الصفحة بتاخد
      //    الدورة المفتوحة الواحدة والقطع المحسوبة، فالتجميع الغلط بتاع ما قبل
      //    v5.2.0 بقى **مستحيل** من الفرونت إند (Rule 15 ②).
      rows.push(buildReRow(order, catalog, job, analysis));
    }
  }

  return {
    rows,
    pageInfo: {
      ...discovery.pageInfo,
      discoveryCount: discovery.candidates.length,
      detailBatchSize: DETAILS_BATCH_SIZE,
      detailsFetched: rows.length,
      detailsFallbackPossible: fallbackPossible,
      blockedByCycles: blockedCount,
      warnedByCycles: warnedCount,
    },
  };
}

// ─── §RE-UPLOAD::normalizeOrderPayload ───
// الواجهة بتبعت IDs وأسماء فقط؛ العنوان والفلوس ومحتوى الدورة كلهم بيتقروا من
// شوبيفاي **وقت الرفع**، مش من شاشة ممكن تكون بقالها دقايق.
function normalizeOrderPayload(orders) {
  if (!Array.isArray(orders)) return [];
  const seen = new Set();
  const out = [];
  for (const o of orders) {
    const id = cleanText(o?.id || o?.orderGid);
    const name = cleanText(o?.name || o?.orderNumber);
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    out.push({
      id, name,
      s2Status: cleanText(o?.s2Status || o?.s2),
      courier:  cleanText(o?.courier),
      // الدورة المفتوحة اللي الصف ده بتاعها — نص مفتاح فحص تكرار الإكسيل (v5.3.0)
      cycleName:      cleanText(o?.cycleName) || null,
      cycleCreatedAt: cleanText(o?.cycleCreatedAt) || null,
    });
  }
  return out;
}

// ─── §AUTH::secrets (v2.23.0) ───
const AUTH_SECRETS = [
  { envKey: 'WORKER_SECRET',           via: 'delivery_cod_ops' },
  { envKey: 'WORKER_SECRET_WAREHOUSE', via: 'warehouse_ops' },
];
function authSecrets(env) {
  return AUTH_SECRETS
    .map(a => ({ ...a, value: typeof env[a.envKey] === 'string' ? env[a.envKey].trim() : '' }))
    .filter(a => a.value !== '');
}
// مقارنة بزمن ثابت — بترجّع اسم الهب أو null.
function matchAuthSecret(authHeader, secrets) {
  if (!authHeader) return null;
  let hit = null;
  for (const sec of secrets) {
    const expected = `Bearer ${sec.value}`;
    let diff = expected.length ^ authHeader.length;
    for (let i = 0; i < expected.length; i++)
      diff |= expected.charCodeAt(i) ^ (authHeader.charCodeAt(i) || 0);
    if (diff === 0 && !hit) hit = sec.via;
  }
  return hit;
}
// غلاف D1 لكل طلب: نفس `prepare`/`batch` + علامة `__via` بيقراها `writeLog`.
function withVia(db, via) {
  return { prepare: (sql) => db.prepare(sql), batch: (stmts) => db.batch(stmts), __via: via };
}
function withViaExtra(db, extra) {
  const via = db && db.__via;
  return via ? { ...(extra || {}), via } : extra;
}

// ══════════════════════════════════════════════════════════════
// §REUPLOAD — إعادة رفع أوردر: إلغاء الشحنة القديمة ثم رفع الجديدة (v2.38.0)
//
// 🔴 القاعدة الحاكمة: **كل شك = منع**. الإلغاء بيحصل بعد كل تحقق وتجهيز صور
//    الشحنة الجديدة وقبل أول طلب إنشاء مباشرةً (`env.__beforeCreate`)، وأي حاجة
//    مش مفهومة (شكل رد · حالة · نوع) بتوقف الأمر كله قبل الإلغاء.
// ══════════════════════════════════════════════════════════════

// ─── §REUPLOAD::states ───
// من `state.code` بس — `state.value` بيقول Delivered للـ 46 كمان.
const BOSTA_STATE_LABEL = {
  10: 'Pickup requested', 11: 'Waiting for route', 20: 'Route Assigned',
  21: 'Picked up from business', 22: 'Picking up from consignee', 23: 'Picked up from consignee',
  24: 'Received at warehouse', 25: 'Fulfilled', 30: 'In transit between Hubs', 40: 'Picking up',
  41: 'Picked up', 45: 'Delivered', 46: 'Returned to business', 47: 'Exception', 48: 'Terminated',
  49: 'Canceled', 60: 'Returned to stock', 100: 'Lost', 101: 'Damaged', 102: 'Investigation',
  103: 'Awaiting your action', 104: 'Archived', 105: 'On hold',
};
// 🔴 الإلغاء مسموح **بس** قبل ما المندوب يستلم. أي حالة تانية — حتى المجهولة — «ماشية» = منع.
const REUP_CANCELLABLE_STATES = new Set([10, 11, 20]);
const REUP_DONE_STATES = new Set([45, 46]);
const REUP_GONE_STATES = new Set([48, 49]);
// الحالات المسموح إعادة الرفع منها (موافقة أحمد)
const REUP_S1_ALLOWED = new Set([S1_CONFIRMED, S1_CONFIRMED_EDIT, 'Ready']);
const REUP_S2_TARGET = {
  'Confirmed + RETURN':   JOB_RETURN,
  'In-Return':            JOB_RETURN,
  'Confirmed + EXCHANGE': JOB_EXCHANGE,
  'Ready':                JOB_EXCHANGE,
};
const REUP_LOCK_TTL_MS = 120000;
// §REUPLOAD::foreign — هامش أمان لفرق الساعات بين بوسطة وشوبيفاي
const REUP_FOREIGN_MARGIN_MS = 24 * 60 * 60 * 1000;
const REUP_JOB_LABEL = { [JOB_S1]: 'شحن عادي', [JOB_RETURN]: 'استرجاع', [JOB_EXCHANGE]: 'استبدال', '?': 'نوع غير معروف' };

// ─── §REUPLOAD::input ───
const reupLatinDigits = (s) => String(s ?? '')
  .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
  .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06F0));

function parseReupQuery(method, value) {
  const v = reupLatinDigits(cleanText(value)).replace(/^#/, '').replace(/\s+/g, '');
  if (method === 'awb') {
    if (!/^\d{8,13}$/.test(v)) return { error: 'رقم البوليصة لازم يكون أرقام بس (من ٨ لـ ١٣ رقم)' };
    return { method: 'awb', value: v };
  }
  if (method === 'order') {
    if (!/^\d{1,7}$/.test(v)) return { error: 'رقم الأوردر لازم يكون أرقام بس (لحد ٧ أرقام)' };
    return { method: 'order', value: v };
  }
  return { error: 'طريقة البحث لازم تكون awb أو order' };
}

const reupRefNum = (ref) => reupLatinDigits(cleanText(ref)).replace(/^#/, '');

// ─── §REUPLOAD::bostaSearch ───
// 🔴 فشل البحث **يرمي** — «مفيش شحنات» هنا معناها «ارفع من غير إلغاء»، فأي شكل رد
//    مش معروف لازم يبقى خطأ مش قايمة فاضية.
async function reupBostaSearch(env, body) {
  let resp, text;
  try {
    resp = await fetch(`${BOSTA_BASE}/deliveries/search`, {
      method: 'POST', headers: bostaHeaders(env), body: JSON.stringify(body),
    });
    text = await resp.text();
  } catch (e) {
    throw new Error(`بوسطة: فشل الاتصال أثناء البحث — ${e.message}`);
  }
  if (!resp.ok) throw new Error(`بوسطة رجّعت HTTP ${resp.status} على البحث: ${String(text).slice(0, 180)}`);
  let data;
  try { data = JSON.parse(text); }
  catch { throw new Error(`رد بحث بوسطة مش JSON صالح: ${String(text).slice(0, 180)}`); }
  if (data?.success === false) throw new Error(`بوسطة رفضت البحث: ${data?.message || 'بلا سبب'}`);
  const list = Array.isArray(data?.data?.deliveries) ? data.data.deliveries
    : Array.isArray(data?.data) ? data.data
    : Array.isArray(data?.deliveries) ? data.deliveries
    : data?.trackingNumber ? [data] : null;
  if (!list) throw new Error('بوسطة رجّعت شكل رد غير معروف في البحث — العملية اتوقفت');
  return list;
}

// ─── §REUPLOAD::shipment ───
// الفلترة على `type.code`. النوع `20` (RTO) نفس الشحنة بعد ما بوسطة قررت ترجّعها —
// أصلها في `oldType`. أي نوع مش مفهوم = `'?'`: يمنع، وعمره ما يتلغي.
function reupShipmentJob(d) {
  const code = Number(d?.type?.code);
  // ⚠️ `type` ممكن يرجع نص (`Bosta-Orders-Returned-Scanner` بيقرا `d.type?.value || d.type`)
  const text = cleanText(d?.type?.value || (typeof d?.type === 'string' ? d.type : '')).replace(/_/g, ' ').toLowerCase();
  if (code === 10 || (!code && text === 'send')) return JOB_S1;
  if (code === 25 || (!code && text === 'customer return pickup')) return JOB_RETURN;
  if (code === 30 || (!code && text === 'exchange')) return JOB_EXCHANGE;
  if (code === 20 || (!code && (text === 'return to origin' || text === 'rto'))) {
    const old = cleanText(d?.oldType || d?.type_before).toUpperCase();
    if (old === 'SEND') return JOB_S1;
    if (old === 'EXCHANGE') return JOB_EXCHANGE;
    const uref = cleanText(d?.uniqueBusinessReference);
    if (/-EX\d/i.test(uref)) return JOB_EXCHANGE;
    if (/-R\d/i.test(uref)) return JOB_RETURN;
  }
  return '?';
}

// ─── §REUPLOAD::contents — إيه اللي اترفع فعلًا في الشحنة ───
// الشحن العادي: `specs` (الخارج) · الاسترجاع: `returnSpecs` (الراجع) · الاستبدال: الاتنين.
// 🔴 على الاسترجاع بوسطة بتملا `specs` بقيمة افتراضية من عندها (`itemsCount:1` بلا وصف) — بتتهمل.
function reupPackage(specs, dir) {
  const count = Number(specs?.packageDetails?.itemsCount);
  const description = cleanText(specs?.packageDetails?.description);
  if (!description && !(count > 0)) return null;
  return { dir, count: count > 0 ? count : null, description: description || null };
}
function reupContents(d, job) {
  const out = reupPackage(d?.specs, 'out');
  const back = reupPackage(d?.returnSpecs, 'back');
  if (job === JOB_S1) return out ? [out] : [];
  if (job === JOB_RETURN) return back ? [back] : [];
  return [out, back].filter(Boolean);
}

// `POST /deliveries/search` مش مضمون يرجّع تفاصيل الطرد — `GET` للبوليصة هو المصدر
// (نفس نمط `Bosta-Order-Lookup`). **للعرض بس**: فشله مابيمنعش ولا بيغيّر أي قرار.
const REUP_MAX_DETAIL_FETCH = 5;
const REUP_DETAIL_TIMEOUT_MS = 8000;
async function reupBostaGet(env, tn) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), REUP_DETAIL_TIMEOUT_MS);
  try {
    const resp = await fetch(`${BOSTA_BASE}/deliveries/business/${encodeURIComponent(tn)}`,
      { headers: bostaHeaders(env), signal: ctl.signal });
    const text = await resp.text();
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const raw = JSON.parse(text);
    if (raw?.success === false) throw new Error(cleanText(raw?.message) || 'بوسطة رفضت القراءة');
    return (raw?.data && typeof raw.data === 'object' && !Array.isArray(raw.data)) ? raw.data : raw;
  } finally { clearTimeout(timer); }
}
async function reupAttachDetails(env, shipments) {
  await Promise.all(shipments.slice(0, REUP_MAX_DETAIL_FETCH).map(async (s) => {
    if (s.detailsRead) return;
    s.detailsRead = true;
    try {
      const full = await reupBostaGet(env, s.trackingNumber);
      const contents = reupContents(full, s.jobType);
      if (contents.length) s.contents = contents;
      s.address = reupAddress(full, s.jobType) || s.address;
    } catch (e) {
      s.contentsError = e.name === 'AbortError' ? 'بوسطة اتأخرت في الرد' : e.message;
    }
  }));
}
async function reupAttachContents(env, shipments) {
  await reupAttachDetails(env, (shipments || [])
    .filter((s) => !s.detailsRead && s.role !== 'gone' && (!s.contents.length || s.contents.some((c) => !c.description))));
}

function reupShipment(d) {
  const stateCode = Number(d?.state?.code);
  const typeCode = Number(d?.type?.code) || null;
  let cls = REUP_GONE_STATES.has(stateCode) ? 'gone'
    : REUP_CANCELLABLE_STATES.has(stateCode) ? 'cancellable'
    : REUP_DONE_STATES.has(stateCode) ? 'done' : 'inflight';
  const typeText = cleanText(d?.type?.value || (typeof d?.type === 'string' ? d.type : '')).replace(/_/g, ' ').toLowerCase();
  if ((typeCode === 20 || typeText === 'return to origin' || typeText === 'rto') && cls === 'cancellable') cls = 'inflight';
  return {
    trackingNumber: cleanText(d?.trackingNumber),
    jobType: reupShipmentJob(d),
    typeCode,
    typeLabel: cleanText(d?.type?.value || (typeof d?.type === 'string' ? d.type : '')) || null,
    stateCode: Number.isFinite(stateCode) ? stateCode : null,
    stateLabel: BOSTA_STATE_LABEL[stateCode] || cleanText(d?.state?.value) || '—',
    createdAt: d?.createdAt || d?.creationTimestamp || null,
    cod: d?.cod ?? null,
    uref: cleanText(d?.uniqueBusinessReference) || null,
    businessReference: cleanText(d?.businessReference) || null,
    cls,
    contents: reupContents(d, reupShipmentJob(d)),
    address: reupAddress(d, reupShipmentJob(d)),
  };
}

// ─── §REUPLOAD::shopify ───
async function reupFindOrderGid(env, token, name) {
  const data = await shopifyGQL(env, token,
    `query ReupFindOrder($q: String!) { orders(first: 5, query: $q) { nodes { id name } } }`,
    { q: `name:${name}` }, 'reupFindOrder');
  // 🔴 بحث الاسم ممكن يرجّع أوردر **مقارب** — المطابقة التامة بس
  const hit = (data.data?.orders?.nodes || []).find((o) => cleanText(o?.name) === name);
  return hit?.id || null;
}

async function reupReadOrder(env, token, gid) {
  const data = await shopifyGQL(env, token, `
    query ReupOrder($ids: [ID!]!) {
      nodes(ids: $ids) {
        ... on Order {
          ${ORDER_FIELDS}
          cancelledAt
          s2Status:  metafield(namespace: "custom", key: "status_2_r_e")             { value }
          mfTrackS2: metafield(namespace: "custom", key: "bosta_tracking_number_s2") { value }
        }
      }
    }`, { ids: [gid] }, 'reupReadOrder');
  return (data.data?.nodes || []).find(Boolean) || null;
}

// ─── §REUPLOAD::sameAddress (v2.43.0) ───
// العنوان المتخزّن على الشحنة القديمة: الاسترجاع (25) بيشيل عنوان العميل في `pickupAddress`.
function reupAddress(d, job) {
  const a = job === JOB_RETURN ? d?.pickupAddress : d?.dropOffAddress;
  if (!a?.city?._id) return null;
  return {
    cityId: a.city._id, cityName: cleanText(a.city.name), cityNameAr: cleanText(a.city.nameAr),
    zoneId: a.zone?._id || null, zoneName: cleanText(a.zone?.name), zoneNameAr: cleanText(a.zone?.nameAr),
    districtId: a.district?._id || null, districtName: cleanText(a.district?.name), districtNameAr: cleanText(a.district?.nameAr),
    firstLine: cleanText(a.firstLine),
  };
}

// 🔴 `firstLine` = «address1 - address2, city- province» (نفس بناء الـ payload). المحافظة بتتقارن
//    لوحدها: الأداة بتعدّل محافظة شوبيفاي بعد الرفع لما الموظف يغيّر محافظة بوسطة، وده مش تغيير عنوان.
function reupSameAddressText(sa, old) {
  const i = old.firstLine.lastIndexOf('- ');
  if (i < 0) return false;
  const base = normText([sa?.address1, sa?.address2, sa?.city].filter(Boolean).join(' '));
  if (!base || base !== normText(old.firstLine.slice(0, i))) return false;
  const row = PROVINCE_BY_CODE.get(String(sa?.provinceCode || '').toUpperCase())
    || PROVINCE_BY_NAME.get(String(sa?.province || '').toLowerCase());
  return normText(old.firstLine.slice(i + 2)) === normText(sa?.province) || row?.cityId === old.cityId;
}

// نفس العنوان ⇒ نفس محافظة ومدينة ومنطقة ودرجة الشحنة القديمة، بشكل `override` اللي مسار الرفع
// بيتحقق منه أصلًا. 🔴 الاختيار القديم مابقاش متاح = مفيش إعادة استخدام (مش نزول درجة صامت).
function reupAddressReuse(order, catalog, shipment, plan) {
  const old = shipment.address;
  const out = { trackingNumber: shipment.trackingNumber, same: null, override: null, reason: null };
  if (!old?.firstLine) { out.reason = 'معرفناش نقرا عنوان الشحنة القديمة من بوسطة'; return out; }
  out.same = reupSameAddressText(order.shippingAddress, old);
  if (!out.same) return out;
  if (!plan?.ok) { out.reason = 'المحافظة على شوبيفاي مش معروفة'; return out; }
  const city = catalog.cities.find((c) => c.cityId === old.cityId);
  if (!city) { out.reason = 'محافظة الشحنة القديمة مش موجودة في كتالوج بوسطة'; return out; }
  const base = { cityId: city.cityId, cityName: city.cityName, cityNameAr: city.cityAr || '' };
  if (old.districtId) {
    const d = availableDistricts(city).list.find((x) => x.id === old.districtId);
    if (!d) { out.reason = 'منطقة الشحنة القديمة مابقتش متاحة للتسليم'; return out; }
    out.override = { ...base, districtId: d.id, districtName: d.name, districtNameAr: d.nameAr || '',
      districtZoneName: d.zone || '', districtZoneNameAr: d.zoneAr || '' };
    return out;
  }
  if (plan.mode === 'coverageBlocked') { out.reason = 'العنوان خارج تغطية بوسطة'; return out; }
  if (old.zoneId) {
    const z = resolveZoneOverride(catalog, city.cityId, old.zoneId);
    if (!z) { out.reason = 'مدينة الشحنة القديمة مابقتش متاحة للتسليم'; return out; }
    out.override = { ...base, forceZone: true, zoneId: z.zoneId, zoneName: z.zoneName,
      zoneNameAr: old.zoneNameAr };
    return out;
  }
  out.override = { ...base, forceProvince: true };
  return out;
}

// ─── §REUPLOAD::history ───
// دليل رفع سابق من سجل الأداة — بيفضل بعد مسح التاج/الميتافيلد (رفع جديد فشل بعد الإلغاء).
const REUP_HISTORY_TYPES = [
  'uploaded', 'shopify_write_failed', 's1_cancelled', 's1_marks_cleared',
  'upload_re_return', 'upload_re_exchange', 're_shopify_write_failed', 're_cancelled', 're_marks_cleared',
];
async function reupHistoryCount(db, job, orderName) {
  const marks = REUP_HISTORY_TYPES.map(() => '?').join(', ');
  const res = await db.prepare(
    `SELECT COUNT(*) AS n FROM logs WHERE tool = ? AND order_name = ? AND type IN (${marks})`)
    .bind(job.tool, orderName, ...REUP_HISTORY_TYPES).first();
  return Number(res?.n || 0);
}

// ─── §REUPLOAD::lookup ───
// قراءة فقط (شوبيفاي · بوسطة · D1) — مفيش ولا كتابة. `reupload` بيعيده كامل
// قبل أي فعل، فالقرار مابيتاخدش من نسخة الشاشة.
async function reupLookup(env, token, catalog, query, { address = false } = {}) {
  let orderNum = query.value;
  let scanned = null;

  if (query.method === 'awb') {
    scanned = query.value;
    const hit = await reupBostaSearch(env, { trackingNumbers: [scanned], limit: 5 });
    const d = hit.find((x) => cleanText(x?.trackingNumber) === scanned);
    if (!d) {
      return { ok: false, code: 'AWB_NOT_FOUND',
        error: `البوليصة ${scanned} مش موجودة عند بوسطة — ممكن تكون اتلغت (الشحنة الملغية بتختفي). ابحث برقم الأوردر.` };
    }
    const ref = reupRefNum(d.businessReference);
    if (!/^\d{1,7}$/.test(ref)) {
      return { ok: false, code: 'AWB_NO_ORDER',
        error: `البوليصة ${scanned} مالهاش رقم أوردر مقروء (المرجع: "${d.businessReference || '—'}") — ابحث برقم الأوردر.` };
    }
    orderNum = ref;
  }

  const name = `#${orderNum}`;
  const gid = await reupFindOrderGid(env, token, name);
  if (!gid) return { ok: false, code: 'ORDER_NOT_FOUND', error: `مفيش أوردر ${name} على شوبيفاي` };
  const order = await reupReadOrder(env, token, gid);
  if (!order) return { ok: false, code: 'ORDER_NOT_READABLE', error: `معرفناش نقرا الأوردر ${name} من شوبيفاي` };

  const trackS1 = previousTrackingS1(order);
  const trackS2 = cleanText(order?.mfTrackS2?.value) || null;

  // ─── كل شحنات الأوردر على بوسطة ───
  // 🔴 الرد بيتفلتر على المرجع **عندنا** — لو بوسطة تجاهلت الفلتر ورجّعت شحنات
  //    أوردرات تانية، مستحيل تدخل قايمة الإلغاء.
  const seen = new Map();
  const byRef = await reupBostaSearch(env, { businessReference: `${name},${orderNum}`, limit: 50 });
  for (const d of byRef) {
    if (reupRefNum(d?.businessReference) !== orderNum) continue;
    const s = reupShipment(d);
    if (s.trackingNumber) seen.set(s.trackingNumber, s);
  }
  const extraTns = [...new Set([trackS1, trackS2, scanned].filter((t) => t && /^\d+$/.test(t) && !seen.has(t)))];
  const warnings = [];
  if (extraTns.length) {
    const byTn = await reupBostaSearch(env, { trackingNumbers: extraTns, limit: extraTns.length });
    for (const d of byTn) {
      const s = reupShipment(d);
      if (!extraTns.includes(s.trackingNumber)) continue;
      const ref = reupRefNum(d?.businessReference);
      if (ref && ref !== orderNum) {
        warnings.push(`رقم التتبع ${s.trackingNumber} المكتوب على الأوردر مربوط عند بوسطة بأوردر تاني (${d.businessReference}) — اتساب زي ما هو`);
        continue;
      }
      seen.set(s.trackingNumber, s);
    }
  }
  const shipments = [...seen.values()]
    .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));

  const s1 = cleanText(order.mfStatus?.value);
  const s2 = cleanText(order.s2Status?.value);
  const courier = cleanText(order.mfCourier?.value);
  const zone = cleanText(order.mfZone?.value);
  const jobType = (s2 && REUP_S2_TARGET[s2]) ? REUP_S2_TARGET[s2]
    : REUP_S1_ALLOWED.has(s1) ? JOB_S1 : null;

  const out = {
    ok: true,
    query: { method: query.method, value: query.value },
    orderName: order.name,
    order: {
      id: String(order.legacyResourceId || String(order.id).split('/').pop()), gid: order.id,
      createdAt: order.createdAt, s1, s2, zone, courier,
      customer: cleanText(order.shippingAddress?.name), phone: cleanText(order.shippingAddress?.phone),
      cancelledAt: order.cancelledAt || null, trackingS1: trackS1, trackingS2: trackS2,
    },
    jobType, jobLabel: jobType ? REUP_JOB_LABEL[jobType] : null,
    scanned, shipments, cancel: [], blocked: null, warnings, shopifyTracking: null, row: null,
    addressReuse: null,
  };
  const block = (code, message) => { if (!out.blocked) out.blocked = { code, message }; };

  if (order.cancelledAt) block('ORDER_CANCELLED', `الأوردر ${order.name} ملغي على شوبيفاي — مفيش إعادة رفع`);

  if (!jobType) {
    block('STATUS_NOT_ALLOWED',
      `حالة الأوردر (STATUS: ${s1 || '—'} · [S-2]: ${s2 || '—'}) مش من الحالات اللي ينفع تتعاد — ` +
      'المسموح: شحن عادي Confirmed / Confirmed + Edit / Ready · استرجاع Confirmed + RETURN / In-Return · ' +
      'استبدال Confirmed + EXCHANGE / Ready');
    out.shipments.forEach((s) => { s.role = 'other'; });
    return { ...out, _raw: { order, reOrder: null, analysis: null } };
  }

  const job = getJob(jobType);
  const family = jobType === JOB_S1 ? new Set([JOB_S1]) : RE_JOBS;
  out.shopifyTracking = jobType === JOB_S1 ? trackS1 : trackS2;

  // ─── R/E: الدورة المفتوحة من نفس قراءة الرفع ───
  let reOrder = null, analysis = null, cycleStart = null, cycleNum = 0;
  if (jobType !== JOB_S1) {
    const [details] = await fetchNodesWithCostFallback(env, token, buildReDetailsQuery(), [gid], 'reupReDetails');
    if (!details) return { ok: false, code: 'ORDER_NOT_READABLE', error: `معرفناش نقرا دورة ${name} من شوبيفاي` };
    analysis = analyzeReturnCycles(details, jobType);
    reOrder = { ...details, currentCycle: analysis.current, outgoingItems: analysis.outgoing.items,
      cycleName: analysis.info.currentCycleName };
    cycleStart = Date.parse(analysis.current?.createdAt) || null;
    cycleNum = Number(cleanText(analysis.current?.name).match(/-R(\d+)$/i)?.[1] || 0);
    if (analysis.info.blocked) {
      block(analysis.info.blockReason.code, analysis.info.blockReason.action);
    }
    if (courier.toLowerCase() !== COURIER_VALUE.toLowerCase()) {
      block('COURIER_NOT_BOSTA', `الكوريَر على الأوردر "${courier || '(فاضي)'}" مش ${COURIER_VALUE} — إعادة رفع الاسترجاع/الاستبدال متمنوعة`);
    }
    if (s2 === 'In-Return' && (analysis.current?.exchangeLineItems?.edges || []).length) {
      block('TYPE_MISMATCH', 'الدورة المفتوحة فيها قطع استبدال والـ [S-2] بيقول In-Return — ده رجوع قديم بعد استبدال، مش استرجاع يترفع. راجع مع خدمة العملاء.');
    }
    analysis.info.warnings.forEach((w) => warnings.push(`${w.code}: ${w.action}`));
  } else {
    if (courier && courier.toLowerCase() !== COURIER_VALUE.toLowerCase()) {
      warnings.push(`الكوريَر الحالي على الأوردر "${courier}" — الرفع هيغيّره لـ ${COURIER_VALUE}`);
    }
    if (zone && zone !== ZONE_VALUE) {
      warnings.push(`الزون الحالي "${zone}" مش ${ZONE_VALUE} — راجع إن الأوردر فعلًا رايح مع بوسطة`);
    }
  }

  // ─── تصنيف كل شحنة ───
  const orderCreated = Date.parse(order.createdAt) || null;
  for (const s of out.shipments) {
    // 🔴 §REUPLOAD::foreign — شحنة أقدم من الأوردر مستحيل تكون بتاعته (`#72334`: شحنة قديمة اتسلّمت
    //    بنفس الرقم). من غير تاريخ مقروء من الناحيتين = السلوك القديم (منع).
    const shipCreated = Date.parse(s.createdAt) || null;
    if (orderCreated && shipCreated && shipCreated < orderCreated - REUP_FOREIGN_MARGIN_MS) {
      s.role = 'foreign';
      warnings.push(`الشحنة ${s.trackingNumber} أقدم من الأوردر نفسه (رقم متكرر من أوردر قديم) — اتسابت زي ما هي`);
      continue;
    }
    const inFamily = family.has(s.jobType) || s.jobType === '?';
    if (!inFamily) { s.role = 'other'; continue; }
    if (s.cls === 'gone') { s.role = 'gone'; continue; }
    if (s.cls === 'cancellable') {
      if (s.jobType === '?') {
        s.role = 'block';
        block('UNKNOWN_TYPE', `الشحنة ${s.trackingNumber} نوعها مش معروف — راجع داشبورد بوسطة قبل إعادة الرفع`);
        continue;
      }
      s.role = 'cancel';
      continue;
    }
    // شحنة خلصت من دورة أقدم من الدورة المفتوحة = تاريخ، مش مانع
    const created = Date.parse(s.createdAt) || null;
    // الأقدم = اتعملت قبل الدورة المفتوحة، أو مرجعها لدورة برقم أصغر (`-R1` والمفتوحة R2)
    const urefNum = Number(cleanText(s.uref).match(/-(?:R|EX)(\d+)/i)?.[1] || 0);
    const older = (cycleStart && created && created < cycleStart) || (urefNum && cycleNum && urefNum < cycleNum);
    if (s.cls === 'done' && jobType !== JOB_S1 && older) {
      s.role = 'history';
      continue;
    }
    s.role = 'block';
    if (s.cls === 'done') {
      block(s.stateCode === 45 ? 'DELIVERED' : 'RETURNED_TO_BUSINESS',
        s.stateCode === 45
          ? `الشحنة ${s.trackingNumber} اتسلّمت للعميل — مفيش إعادة رفع`
          : `الشحنة ${s.trackingNumber} رجعت للمخزن — إعادة الإرسال مش متاحة من هنا`);
    } else {
      block('IN_PROGRESS',
        `الشحنة ${s.trackingNumber} (${s.stateLabel}) المندوب استلمها أو ماشية — ممنوع تتلغي أو تتعاد. تواصل مع بوسطة لو محتاج.`);
    }
  }
  out.cancel = out.shipments.filter((s) => s.role === 'cancel').map((s) => s.trackingNumber);

  if (scanned) {
    const sc = out.shipments.find((s) => s.trackingNumber === scanned);
    if (sc && sc.role === 'foreign') {
      block('SCANNED_OTHER', `البوليصة ${scanned} أقدم من الأوردر ${order.name} — مش بتاعته. ابحث برقم الأوردر.`);
    } else if (sc && sc.role === 'other') {
      block('SCANNED_OTHER',
        `البوليصة ${scanned} لشحنة ${REUP_JOB_LABEL[sc.jobType]} — ومش هي الشحنة اللي الأوردر مستني رفعها دلوقتي (${job.isRE ? REUP_JOB_LABEL[jobType] : 'شحن عادي'}). راجع رقم الأوردر أو ابحث بيه.`);
    } else if (sc && sc.role === 'history') {
      warnings.push(`البوليصة ${scanned} لدورة قديمة خلصت — اللي هيترفع هو الدورة المفتوحة دلوقتي`);
    }
  }

  // ─── دليل رفع سابق ───
  const tags = Array.isArray(order.tags) ? order.tags : [];
  const hasMarks = jobType === JOB_S1
    ? !!(trackS1 || tags.includes(job.tag))
    : !!(trackS2 || tags.includes(job.tag));
  const evidence = out.shipments.some((s) => s.role !== 'other' && s.role !== 'foreign')
    || hasMarks
    || (await reupHistoryCount(env.DB, job, order.name)) > 0;
  if (!evidence) {
    block('NEVER_UPLOADED',
      `الأوردر ${order.name} ما اترفعش على بوسطة قبل كده (${REUP_JOB_LABEL[jobType]}) — ارفعه من تاب «جاهز للرفع»`);
  }

  // ─── بيانات الشحنة الجديدة (نفس صف الجدول) ───
  if (catalog) {
    out.row = jobType === JOB_S1
      ? buildRow(order, catalog)
      : buildReRow(reOrder, catalog, job, analysis);
  }

  // ─── عنوان الشحنة القديمة (v2.43.0) ───
  // الأحدث في قايمة الإلغاء هي المرجع. العرض بيقرا كمان شحنات «مانعة».
  if (address) {
    await reupAttachDetails(env, out.shipments.filter((s) => s.role === 'cancel' || s.role === 'block'));
    const old = out.shipments.find((s) => s.role === 'cancel');
    if (catalog && old && !out.blocked) {
      const source = jobType === JOB_S1 ? order : reOrder;
      out.addressReuse = reupAddressReuse(source, catalog, old, resolveAddress(source, catalog));
    }
  }

  return { ...out, _raw: { order, reOrder, analysis } };
}

// ─── §REUPLOAD::lock ───
// قفل على الأوردر وقت إعادة الرفع — ضغطتين أو موظفين مايعملوش شحنتين.
async function reupAcquireLock(db, orderGid, employee) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS reupload_locks (
    order_id TEXT PRIMARY KEY, employee TEXT, expires_at INTEGER NOT NULL
  )`).run();
  const now = Date.now();
  await db.prepare('DELETE FROM reupload_locks WHERE order_id = ? AND expires_at < ?').bind(orderGid, now).run();
  const res = await db.prepare('INSERT OR IGNORE INTO reupload_locks (order_id, employee, expires_at) VALUES (?, ?, ?)')
    .bind(orderGid, employee, now + REUP_LOCK_TTL_MS).run();
  return res?.meta?.changes === 1;
}
async function reupReleaseLock(db, orderGid) {
  try { await db.prepare('DELETE FROM reupload_locks WHERE order_id = ?').bind(orderGid).run(); }
  catch (e) { /* القفل ليه TTL — بيفك لوحده */ }
}

// ─── §REUPLOAD::cancelHook ───
// بيتنده من `createDelivery` قبل أول طلب إنشاء بس. أي إلغاء ما تمّش = رمي خطأ =
// مفيش إنشاء. والنتيجة بتتحفظ عشان لو `createDelivery` اتنده تاني (2150 · نزول
// الدرجة · مرجع جديد) مايحصلش إلغاء تاني.
function reupCancelHook(env, tns, onCancel) {
  const state = { attempted: false, passed: false, cancelled: [], gone: [], error: null };
  const hook = async () => {
    if (state.passed) return;
    if (state.error) throw state.error;
    state.attempted = true;
    for (const tn of tns) {
      const res = await terminateDelivery(env, tn);
      if (!res.ok || res.alreadyGone) {
        if (res.ok) state.gone.push(tn);
        state.error = new Error(res.ok
          ? `الشحنة ${tn} اتلغت من مكان تاني في نفس اللحظة — ما اتعملتش شحنة جديدة. ابحث عن الأوردر تاني وأكد.`
          : `فشل إلغاء الشحنة ${tn}: ${res.message} — ما اتعملتش أي شحنة جديدة`);
        await onCancel(tn, res);
        throw state.error;
      }
      state.cancelled.push(tn);
      await onCancel(tn, res);
    }
    state.passed = true;
  };
  return { hook, state };
}

// ─── §REUPLOAD::run ───
async function reupRun(env, token, catalog, body) {
  const employee = cleanText(body.employee);
  const orderName = cleanText(body.orderName);
  const orderNum = reupRefNum(orderName);
  if (!employee) return { status: 400, json: { ok: false, error: 'employee مطلوب' } };
  if (!/^\d{1,7}$/.test(orderNum)) return { status: 400, json: { ok: false, error: 'orderName مطلوب' } };
  const job = getJob(body.jobType, { allow: ALL_JOBS });
  if (!Array.isArray(body.expectedCancel)) return { status: 400, json: { ok: false, error: 'expectedCancel مطلوب' } };

  const gid = await reupFindOrderGid(env, token, `#${orderNum}`);
  if (!gid) return { status: 404, json: { ok: false, error: `مفيش أوردر #${orderNum} على شوبيفاي` } };

  if (!(await reupAcquireLock(env.DB, gid, employee))) {
    return { status: 409, json: { ok: false, code: 'LOCKED',
      error: 'فيه إعادة رفع شغّالة على نفس الأوردر دلوقتي — استنى دقيقة وابحث تاني' } };
  }
  try {
    // `reuseAddress` = بوليصة الشحنة اللي الموظف شاف إن عنوانها هيتاخد زي ما هو
    const reuseAddress = cleanText(body.reuseAddress);
    const look = await reupLookup(env, token, catalog, { method: 'order', value: orderNum },
      { address: !!reuseAddress });
    if (!look.ok) return { status: 409, json: { ok: false, code: look.code, error: look.error } };
    if (look.blocked) return { status: 409, json: { ok: false, code: look.blocked.code, error: look.blocked.message } };
    if (look.jobType !== job.jobType) {
      return { status: 409, json: { ok: false, code: 'STATE_CHANGED', error: 'حالة الأوردر اتغيّرت — ابحث تاني وراجع قبل التأكيد' } };
    }
    const expected = body.expectedCancel.map(cleanText).filter(Boolean).sort();
    const actual = [...look.cancel].sort();
    if (JSON.stringify(expected) !== JSON.stringify(actual)) {
      return { status: 409, json: { ok: false, code: 'SHIPMENTS_CHANGED', error: 'شحنات الأوردر على بوسطة اتغيّرت — ابحث تاني وراجع قبل التأكيد' } };
    }
    if ((look.shopifyTracking || null) !== (cleanText(body.expectedTracking) || null)) {
      return { status: 409, json: { ok: false, code: 'TRACKING_CHANGED', error: 'رقم التتبع على الأوردر اتغيّر (حد تاني رفعه؟) — ابحث تاني' } };
    }
    let override = body.override || null;
    let reused = false;
    if (!override && reuseAddress) {
      const r = look.addressReuse;
      if (!r?.override || r.trackingNumber !== reuseAddress) {
        return { status: 409, json: { ok: false, code: 'ADDRESS_CHANGED',
          error: 'عنوان الأوردر أو الشحنة القديمة اتغيّر (أو معرفناش نقراه) — ابحث تاني وراجع العنوان' } };
      }
      override = r.override;
      reused = true;
    }
    return { status: 200, json: await reupExecute(env, token, catalog, job, employee, look, override, reused) };
  } finally {
    await reupReleaseLock(env.DB, gid);
  }
}

// ─── §REUPLOAD::statusReset (v2.44.0) ───
// الشحنة الجديدة محتاجة تتطبع وتتغلّف من الأول، فالأوردر بيرجع لحالة «مؤكَّد». الاسترجاع مالوش طباعة.
const REUP_STATUS_RESET = {
  [JOB_S1]:       { key: 'manual_status', to: S1_CONFIRMED_EDIT, field: 'mfStatus' },
  [JOB_EXCHANGE]: { key: MF_S2_STATUS.key, to: S2_STATUS_BY_JOB[JOB_EXCHANGE], field: 's2Status' },
};

// بترجّع `{ key, from, to }` لو الحالة اتغيّرت فعلًا، و`null` لو هي كده أصلًا.
async function reupWriteStatus(env, token, order, jobType) {
  const rule = REUP_STATUS_RESET[jobType];
  if (!rule) return null;
  const from = cleanText(order[rule.field]?.value);
  if (from === rule.to) return null;
  const data = await shopifyGQL(env, token, `
    mutation ReupSetStatus($metafields: [MetafieldsSetInput!]!) {
      metafieldsSet(metafields: $metafields) {
        metafields { key value owner { ... on Order { id } } }
        userErrors { field message }
      }
    }`, { metafields: [{ ownerId: order.id, namespace: 'custom', key: rule.key,
      type: 'single_line_text_field', value: rule.to }] }, 'reupSetStatus');
  const res = data.data?.metafieldsSet;
  if (res?.userErrors?.length) throw new Error(res.userErrors.map((e) => e.message).join(' | '));
  const written = res?.metafields?.find((m) => m.key === rule.key);
  if (written?.value !== rule.to || written?.owner?.id !== order.id) throw new Error('شوبيفاي ما أكدتش كتابة الحالة');
  return { key: rule.key, from, to: rule.to };
}

async function reupExecute(env, token, catalog, job, employee, look, override, reused = false) {
  const { order, reOrder } = look._raw;
  // شحنة دورة أقدم لسه ماسكة المرجع الفريد = نفس حالة «الدورة اتفتحت تاني»
  // (§RE-UPLOAD::reopenedCycleRef) — حتى لو علامة الرفع اتمسحت من محاولة سابقة.
  const target = !job.isRE ? order
    : look.shipments.some((s) => s.role === 'history')
      ? { ...reOrder, tags: [...(reOrder.tags || []), job.tag] }
      : reOrder;
  const orderName = order.name;
  const logOrderId = job.isRE ? order.id : String(order.legacyResourceId || String(order.id).split('/').pop());
  let logged = true, logError = null;
  const safe = async (fn) => {
    try { await fn(); } catch (e) { logged = false; logError = e.message; }
  };
  const logCancel = (tn, res) => safe(() => writeLog(env.DB, {
    tool: job.tool, type: CANCEL_TYPE_BY_JOB[job.jobType], employee, orderId: logOrderId, orderName,
    notes: res.ok
      ? (res.alreadyGone ? `إعادة رفع — الشحنة ${tn} كانت ملغية خلاص` : `إعادة رفع — إلغاء الشحنة ${tn}`)
      : `إعادة رفع — فشل إلغاء الشحنة ${tn}: ${res.message}`,
    extra: { jobType: job.jobType, trackingNumber: tn, reupload: true,
      result: res.ok ? (res.alreadyGone ? 'already' : 'success') : 'error',
      status: res.status, errorCode: res.errorCode || null, message: res.message || null },
  }));

  const { hook, state } = reupCancelHook(env, look.cancel, logCancel);
  const rEnv = { ...env, __beforeCreate: hook };

  let row;
  try {
    row = job.isRE
      ? await uploadOneRE(rEnv, token, target, catalog, job, override)
      : await uploadOne(rEnv, token, target, catalog, override);
  } catch (e) {
    row = { orderId: logOrderId, orderNumber: orderName, status: 'error', error: e.message,
      actions: [], warnings: [], advisories: [], trackingNumber: null, logged: true };
  }
  row.warnings = row.warnings || [];
  row.advisories = row.advisories || [];
  row.actions = row.actions || [];
  // اختيار منسوخ من الشحنة القديمة مش «تدخّل يدوي» — مايتعدّش في قياس المطابقة
  if (reused) {
    row.addressReused = true;
    row.districtOverridden = false;
    row.degreeForced = null;
  }

  let orphaned = false, unknownState = false;

  // 🔴 طلب الإنشاء اتبعت وما رجعش رقم تتبع — الشحنة ممكن تكون اتعملت فعلًا (انقطاع
  //    بعد الإرسال). نتأكد من بوسطة قبل ما نقول «الأوردر من غير شحنة».
  if (state.passed && !row.trackingNumber) {
    try {
      const known = new Set(look.shipments.map((s) => s.trackingNumber));
      const list = await reupBostaSearch(env, { businessReference: `${orderName},${reupRefNum(orderName)}`, limit: 50 });
      const fresh = list.filter((d) => reupRefNum(d?.businessReference) === reupRefNum(orderName))
        .map(reupShipment)
        .filter((s) => s.jobType === job.jobType && s.cls !== 'gone' && s.trackingNumber && !known.has(s.trackingNumber));
      if (fresh.length === 1) {
        const tn = fresh[0].trackingNumber;
        row.trackingNumber = tn;
        row.status = 'warning';
        row.warnings.push(`رد بوسطة فشل لكن الشحنة ${tn} اتعملت فعلًا — **متعيدش الرفع**. السبب الأصلي: ${row.error || '—'}`);
        row.error = null;
        try {
          row.warnings.push(...await writeBackToShopify(env, token, target, tn, row.actions, job));
          row.s2Written = !!job.uploadStatus;
        } catch (e) {
          row.warnings.push(`كتابة رقم التتبع على شوبيفاي فشلت: ${e.message}`);
          row.shopifyWriteFailed = true;
        }
      } else if (fresh.length > 1) {
        unknownState = true;
      } else if (state.cancelled.length && row.status === 'error') {
        orphaned = true;
      }
    } catch (e) {
      unknownState = true;
      row.warnings.push(`معرفناش نتأكد من بوسطة: ${e.message}`);
    }
  } else if (state.attempted && !state.passed && state.cancelled.length) {
    // فشل الإلغاء في النص — لو مفيش شحنة تانية شغّالة، الأوردر بقى من غير شحنة
    const left = look.cancel.filter((t) => !state.cancelled.includes(t) && !state.gone.includes(t));
    if (!left.length) orphaned = true;
    else row.warnings.push(`لسه فيه شحنة شغّالة على بوسطة: ${left.join(' · ')}`);
  }

  if (unknownState) {
    // ⚠️ `row.status` بيفضل زي ما هو: لو اتقلب warning هيتسجّل «uploaded» وهو مش مؤكد.
    row.warnings.push('حالة الشحنة الجديدة على بوسطة مش مؤكدة — راجع داشبورد بوسطة برقم الأوردر **قبل** أي محاولة تانية');
  }

  // الأوردر من غير شحنة → نشيل علامة الرفع عشان إعادة المحاولة تبقى واضحة
  if (orphaned) {
    const c = await clearUploadMarksOnShopify(env, token, order.id, job);
    if (!c.tagCleared || !c.mfCleared) {
      row.warnings.push(`مسح علامة الرفع ما اكتملش (التاج ${c.tagCleared ? '✓' : `✗ ${c.tagError}`} · رقم التتبع ${c.mfCleared ? '✓' : `✗ ${c.mfError}`})`);
    }
    await safe(() => writeLog(env.DB, {
      tool: job.tool, type: CLEAR_TYPE_BY_JOB[job.jobType], employee, orderId: logOrderId, orderName,
      notes: `إعادة رفع — الشحنة القديمة اتلغت والجديدة ما اتعملتش: مسح علامة رفع ${job.label}`,
      extra: { jobType: job.jobType, tag: job.tag, trackingKey: job.trackingMf.key, reupload: true,
        orphaned: true, ...c },
    }));
  }

  // ─── حالة الأوردر (v2.44.0) — بس لما الشحنة الجديدة **مؤكَّدة** ───
  let statusReset = null;
  const rule = REUP_STATUS_RESET[job.jobType];
  if (rule && row.trackingNumber && !unknownState) {
    const manual = `حدّث custom.${rule.key} = ${rule.to} يدويًا`;
    if (row.shopifyWriteFailed) {
      row.status = 'warning';
      row.warnings.push(`حالة الأوردر ما اتغيّرتش لأن كتابة رقم التتبع فشلت — ${manual}`);
    } else {
      try {
        statusReset = await reupWriteStatus(env, token, order, job.jobType);
        if (statusReset) {
          row.statusReset = statusReset;
          row.actions.push(`تحديث الحالة custom.${statusReset.key} = ${statusReset.to}`);
        }
      } catch (e) {
        row.status = 'warning';
        row.warnings.push(`الشحنة اترفعت لكن تحديث حالة الأوردر فشل: ${e.message} — ${manual}`);
      }
    }
  }

  // ─── سجل الرفع نفسه — بنفس شكل الجدول ───
  const reupMeta = { replaced: state.cancelled.slice(), orphaned, unknownState };
  row.reupload = reupMeta;
  if (job.isRE) {
    const now = nowToSecond();
    const logOrder = { id: order.id, name: orderName, s2Status: cleanText(order.s2Status?.value), cycleName: reOrder.cycleName };
    await safe(() => writeLogsBatch(env.DB, [buildReLogRow(row, logOrder, job, employee, now)]));
    const change = buildS2ChangeRow(row, logOrder, job, employee, now);
    if (change) await safe(() => writeLogsBatch(env.DB, [change]));
  } else {
    await logRow(env, row, employee, job);
    if (row.logged === false) logged = false;
  }

  if (statusReset) {
    await safe(() => writeLogsBatch(env.DB, [{
      timestamp: nowToSecond(), tool: 'metafields_change', type: 'update', employee,
      orderId: logOrderId, orderName,
      valueBefore: statusReset.from, valueAfter: statusReset.to,
      notes: `${statusReset.key}: ${statusReset.from || '—'} → ${statusReset.to} (via ${job.tool} · reupload)`,
      extra: { sourceTool: job.tool, metafieldKey: statusReset.key, newValue: statusReset.to,
        workerTimestamp: new Date().toISOString(), jobType: job.jobType, source: 'reupload',
        tracking_number: row.trackingNumber },
    }]));
  }

  return {
    ok: true, version: WORKER_VERSION, jobType: job.jobType, orderName,
    status: row.status, row, cancelled: state.cancelled, orphaned, unknownState, logged, logError, statusReset,
  };
}

// ══════════════════════════════════════════════════════════════
// §HANDLER
// ══════════════════════════════════════════════════════════════
export default {
  async fetch(request, env, ctx) {
    // ALWAYS first: CORS preflight
    if (request.method === 'OPTIONS')
      return new Response(null, { status: 204, headers: getCORS(request) });

    const url    = new URL(request.url);
    const action = url.searchParams.get('action') || '';

    // ALWAYS second: WORKER_SECRET
    // 🔴 السر الناقص (أو اللي اتضاف من غير Promote) بيخلّي القالب ينتج القيمة
    //    الحرفية `"Bearer undefined"` — وأي طلب بالهيدر ده **بيعدّي**. يعني
    //    غياب السر كان بيشيل الحماية بدل ما يشدّدها.
    // ⚠️ `diag` و`get_config` بيعدّوا **من الاتنين** (الحارس وفحص الـ auth) لما
    //    السر يكون غايب — دول مسار التشخيص، ومن غير الاستثناء ده الرسالة بتقول
    //    «شغّل ?action=diag» وهي حاجباه، وفحص السر جوّه `diag` بيبقى كود ميت.
    //    والكشف محدود بحالة «Worker مالوش سر أصلًا» — وهي الحالة اللي كانت
    //    بتفتح كل الـ endpoints قبل الحارس ده.
    const DIAG_ACTIONS = new Set(['diag', 'get_config']);
    // 🔴 سرّين مقبولين (v2.23.0 · طلب أحمد 22-10-2026) — الأداة في هبّين:
    //    `WORKER_SECRET` = مجموعة `delivery_cod_ops` · `WORKER_SECRET_WAREHOUSE` = مجموعة `warehouse_ops`.
    //    التاني اختياري (غيابه = السلوك القديم)، وسر فاضي مابيتحسبش (نفس حارس `"Bearer undefined"`).
    const secrets = authSecrets(env);
    const secretMissing = !secrets.length;

    if (secretMissing && !DIAG_ACTIONS.has(action))
      return new Response(JSON.stringify({
        error: 'WORKER_SECRET مش مضبوط على الـ Worker — ضِفه من Settings → Variables '
             + 'وبعدين Deployments → Promote version. (شغّل ?action=diag)',
      }), { status: 500, headers: getCORS(request) });

    if (!secretMissing) {
      const via = matchAuthSecret(request.headers.get('Authorization'), secrets);
      if (!via)
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401, headers: getCORS(request),
        });
      // كل كتابة في D1 بتعدّي من writeLog/writeLogsBatch وبتقرا `db.__via` — غلاف لكل طلب (مش متغيّر عام).
      env = { ...env, DB: withVia(env.DB, via) };
    }

    try {

      // ─── §AUTH ────────────────────────────────────────────────────
      if (action === 'check_employee') {
        const username = url.searchParams.get('username');
        if (!username) return json({ ok: false, error: 'username مطلوب' }, 400, request);
        const result = await checkEmployee(env.DB, username);
        return json({ ok: true, ...result }, 200, request);
      }

      if (action === 'register_pin') {
        if (request.method !== 'POST') return json({ error: 'POST required' }, 405, request);
        const { username, pin } = await request.json().catch(() => ({}));
        if (!username || !pin) return json({ ok: false, error: 'username و pin مطلوبان' }, 400, request);
        await registerPin(env.DB, username, pin);
        return json({ ok: true }, 200, request);
      }

      if (action === 'verify_employee') {
        if (request.method !== 'POST') return json({ error: 'POST required' }, 405, request);
        const { username, pin, appId } = await request.json().catch(() => ({}));
        if (!username || !pin) return json({ ok: false, error: 'username و pin مطلوبان' }, 400, request);

        const displayName = await verifyEmployee(env.DB, username, pin);
        if (!displayName) return json({ ok: false, error: 'PIN خطأ أو المستخدم غير موجود' }, 401, request);

        // الدخول نفسه نجح فعلاً — فشل D1 بعد كده يرجع logged:false مش 500
        let logged = true;
        try {
          await writeLog(env.DB, {
            tool: resolveAuthTool(appId), type: 'login', employee: username,
            notes: `دخول: ${displayName}`,
          });
        } catch (e) { logged = false; }
        return json({ ok: true, displayName, logged }, 200, request);
      }

      if (action === 'log_logout') {
        const username = url.searchParams.get('username');
        const appId    = url.searchParams.get('appId');
        let logged = true;
        if (username) {
          try {
            await writeLog(env.DB, {
              tool: resolveAuthTool(appId), type: 'logout', employee: username,
              notes: `خروج: ${username.replace(/_/g, ' ')}`,
            });
          } catch (e) { logged = false; }
        }
        return json({ ok: true, logged }, 200, request);
      }

      if (action === 'get_employees') {
        const { results } = await env.DB.prepare(
          'SELECT username, display_name FROM employees WHERE is_active = 1 ORDER BY display_name'
        ).all();
        return json({ ok: true, employees: results }, 200, request);
      }
      // ──────────────────────────────────────────────────────────────

      // ─── §UPLOAD-ENDPOINTS ────────────────────────────────────────
      if (action === 'get_config') {
        return json({ ok: true, version: WORKER_VERSION, tool: TOOL_NAME }, 200, request);
      }

      if (action === 'diag') {
        const checks = [];
        const envKeys = Object.keys(env).map(k => {
          const v = env[k];
          return `${k}(${typeof v === 'string' ? v.length : typeof v})`;
        }).sort().join(' · ');
        checks.push({ ok: true, label: 'متغيرات الـ Worker', detail: envKeys });
        checks.push({
          ok: !!env.WORKER_SECRET,
          label: 'WORKER_SECRET',
          detail: env.WORKER_SECRET
            ? `مضبوط (${env.WORKER_SECRET.length} حرف) · بصمة ${await secretFingerprint(env.WORKER_SECRET)}`
            : 'ناقص',
        });
        checks.push({
          ok: true,
          label: 'WORKER_SECRET_WAREHOUSE (هب المخزن)',
          detail: (typeof env.WORKER_SECRET_WAREHOUSE === 'string' && env.WORKER_SECRET_WAREHOUSE.trim())
            ? `مضبوط (${env.WORKER_SECRET_WAREHOUSE.trim().length} حرف) · بصمة ${await secretFingerprint(env.WORKER_SECRET_WAREHOUSE.trim())}`
            : 'مش مضبوط — هب المخزن هيرجّع 401 (اختياري لهب الشحن)',
        });
        checks.push({ ok: !!env.SHOP_DOMAIN, label: 'SHOP_DOMAIN', detail: env.SHOP_DOMAIN || 'ناقص — من [vars] في wrangler.toml' });
        checks.push({ ok: !!env.BOSTA_API_KEY, label: 'BOSTA_API_KEY', detail: env.BOSTA_API_KEY ? `مضبوط (${env.BOSTA_API_KEY.length} حرف)` : 'ناقص' });

        // D1
        try {
          const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM employees').first();
          checks.push({ ok: true, label: 'D1 (DB)', detail: `متصل · ${r?.n ?? 0} موظف` });
        } catch (e) { checks.push({ ok: false, label: 'D1 (DB)', detail: e.message }); }

        // شوبيفاي + الصلاحيات
        try {
          const token = await getAccessToken(env);
          const d = await shopifyGQL(env, token,
            `{ currentAppInstallation { accessScopes { handle } } }`, {}, 'diagScopes');
          const scopes = (d.data?.currentAppInstallation?.accessScopes || []).map(s => s.handle);
          checks.push({ ok: true, label: 'شوبيفاي OAuth', detail: 'نجح' });
          const served = d.apiVersionServed;
          checks.push({
            ok: served === API_VERSION,
            label: 'شوبيفاي API version',
            detail: !served
              ? `المطلوب ${API_VERSION} · شوبيفاي ما رجّعتش الهيدر X-Shopify-API-Version`
              : served === API_VERSION
                ? `المطلوب ${API_VERSION} · الفعلي ${served}`
                : `المطلوب ${API_VERSION} · الفعلي ${served} — الأداة شغّالة على إصدار غير المكتوب في الكود`,
          });
          // استعلام منفصل بـ try لوحده: فشل معرفة الاسم مايوقّعش فحص الصلاحيات.
          try {
            const a = await shopifyGQL(env, token,
              `{ currentAppInstallation { app { title apiKey } } }`, {}, 'diagApp');
            const app = a.data?.currentAppInstallation?.app;
            checks.push({
              ok: !!app?.title,
              label: 'تطبيق شوبيفاي (Custom App)',
              detail: app?.title ? `${app.title} · Client ID ${app.apiKey}` : 'شوبيفاي ما رجّعتش اسم التطبيق',
            });
          } catch (e) { checks.push({ ok: false, label: 'تطبيق شوبيفاي (Custom App)', detail: e.message }); }
          checks.push({
            ok: scopes.includes('write_orders'),
            label: 'صلاحية write_orders',
            detail: scopes.includes('write_orders') ? 'موجودة' : `ناقصة! الصلاحيات: ${scopes.join(', ') || '—'}`,
          });
          // 🔴 غياب `read_all_orders` **مابيرجّعش خطأ** — بيرجّع صفر نتيجة على أي
          //    أوردر أقدم من ٦٠ يوم. الأداة دي بتفلتر من START_DATE، فأول ما
          //    التاريخ ده يعدّي الـ ٦٠ يوم الأوردرات القديمة بتختفي من القايمة
          //    في صمت والموظف بيفتكرها اترفعت. الفحص هنا هو الإشارة الوحيدة.
          checks.push({
            ok: scopes.includes('read_all_orders'),
            label: 'صلاحية read_all_orders',
            detail: scopes.includes('read_all_orders')
              ? 'موجودة — الأوردرات الأقدم من ٦٠ يوم بتظهر'
              : 'ناقصة! أي أوردر أقدم من ٦٠ يوم هيرجع **صفر نتيجة بدون خطأ** — مش رسالة صلاحية',
          });
          checks.push({ ok: true, label: 'صلاحيات التطبيق (معلومة)', detail: scopes.join(', ') || '—' });

          // أنواع الميتافيلدات الحية — التطابق الحرفي شرط لنجاح metafieldsSet
          const md = await shopifyGQL(env, token, `
            query { metafieldDefinitions(first: 50, ownerType: ORDER, namespace: "custom") {
              nodes { key type { name } } } }`, {}, 'diagMfDefs');
          const defs = new Map((md.data?.metafieldDefinitions?.nodes || []).map(n => [n.key, n.type?.name]));
          for (const mf of [MF_COURIER, MF_TRACKING_S1, MF_TRACKING_S2, MF_S2_STATUS, MF_PRINTING_S2]) {
            const live = defs.get(mf.key) || null;
            checks.push({
              ok: live === mf.type,
              label: `نوع custom.${mf.key}`,
              detail: live ? `الحي: ${live} · المتوقع: ${mf.type}` : 'التعريف مش موجود على المتجر',
            });
          }
        } catch (e) { checks.push({ ok: false, label: 'شوبيفاي', detail: e.message }); }

        // بوسطة — الكتالوج
        try {
          const cat = await getCatalog(env, { force: url.searchParams.get('refresh') === '1' });
          const totalD = cat.cities.reduce((s, c) => s + c.districts.length, 0);
          const availD = cat.cities.reduce((s, c) => s + availableDistricts(c).list.length, 0);
          const blockedD = cat.cities.reduce((s, c) => s + availableDistricts(c).blocked.length, 0);
          const missing = cat.cities.filter(c => availableDistricts(c).fieldMissing).length;
          checks.push({
            ok: availD > 0,
            label: 'كتالوج بوسطة',
            detail: `${cat.cities.length} مدينة · ${totalD} منطقة · ${availD} متاحة للتسليم` +
                    (missing ? ` · ⚠️ ${missing} مدينة من غير dropOffAvailability` : ''),
          });
          // 🔴 العدد ده هو إجابة السؤال ٤ في «تجارب حية مفتوحة» بتاعة
          //    `bosta-api-helper` Step 9 — والمقيس لحد دلوقتي جنوب سيناء فقط
          //    (٢ من ٩). القراءة نضيفة ومفيهاش أي أثر، فمكانها الفحص الذاتي.
          //    المناطق دي **بتتعرض للموظف معلّمة** ومابتتبعتش لبوسطة (8.11).
          checks.push({
            ok: true,
            label: 'مناطق مقفولة للتسليم',
            detail: `${blockedD} منطقة dropOffAvailability=false من ${totalD} — `
                  + 'بتتعرض في نافذة الاختيار معلّمة، ومابتتبعتش لبوسطة. '
                  + 'العنوان اللي بيطابق واحدة منها **بيوقف الصف** بدل ما ينزل للمحافظة.',
          });
        } catch (e) { checks.push({ ok: false, label: 'كتالوج بوسطة', detail: e.message }); }

        // تغطية الزون — الفرق بين «مفيش زون في الكتالوج» و«المنطقة دي بلا زون»
        // لازم يبان. من غير الفحص ده، عمود زون فاضي في النافذة بيبقى غامض.
        try {
          const cat = await getCatalog(env);
          let withZone = 0, withZoneId = 0, totalD = 0;
          const zones = new Set();
          for (const c of cat.cities) {
            for (const d of availableDistricts(c).list) {
              totalD++;
              const z = d.zone || d.zoneAr;
              if (z) { withZone++; zones.add(`${c.cityName}/${z}`); }
              if (d.zoneId) withZoneId++;
            }
          }
          const sample = [...zones].slice(0, 4).join(' · ');
          checks.push({
            ok: withZone > 0,
            label: 'تغطية الزون في الكتالوج',
            detail: withZone
              ? `${withZone} من ${totalD} منطقة ليها زون · ${zones.size} زون مختلف` +
                (sample ? ` · عيّنة: ${sample}` : '')
              : `صفر — الكتالوج مابيرجّعش zoneName. الزون هيبان فاضي في نافذة الاختيار، ` +
                `وده معناه إن الحقل مش موجود مش إن المناطق بلا زون.`,
          });
          // 🔴 الاسم **مش** كفاية لدرجة الزون — اللي بيترفع هو `zoneId` (8.10.4).
          //    لو الكتالوج راجع بأسماء زون من غير ids، درجة الزون بتتعطّل بالكامل
          //    والأوردرات بتنزل للمحافظة **في صمت**. الفحص ده هو الإشارة الوحيدة.
          checks.push({
            ok: withZoneId > 0 || withZone === 0,
            label: 'zoneId في الكتالوج (درجة الزون)',
            detail: withZoneId
              ? `${withZoneId} من ${totalD} منطقة معاها zoneId — درجة الزون شغّالة`
              : `صفر zoneId رغم إن ${withZone} منطقة ليها اسم زون — **درجة الزون متعطّلة**، `
                + `وكل أوردر مالوش مطابقة منطقة هينزل للمحافظة وياخد هب افتراضي.`,
          });
        } catch { /* الكتالوج فشل فوق وبيتعرض هناك */ }

        // 🔴 قايمة محافظات شوبيفاي (v2.20.0) — شرط مزامنة محافظة الأوردر بعد تغيير
        //    محافظة بوسطة يدويًا. من غيرها المزامنة بتتخطّى بملحوظة على كل أوردر.
        try {
          const token = await getAccessToken(env);
          const live = await getShopifyProvinces(env, token);
          const need = PROVINCE_TABLE.filter(r => !r.zoneOnly);
          const missing = need.filter(r => !live.has(r.code.toUpperCase()));
          checks.push({
            ok: missing.length === 0,
            label: 'محافظات شوبيفاي ↔ جدول المحافظات',
            detail: missing.length ? `مش في قايمة شوبيفاي: ${missing.map(m => `${m.province} (${m.code})`).join(', ')}`
                                   : `${live.size} محافظة في شوبيفاي — كل محافظات الجدول موجودة`,
          });
        } catch (e) {
          checks.push({ ok: false, label: 'محافظات شوبيفاي ↔ جدول المحافظات',
            detail: `تعذّر قراءة القايمة (${e.message}) — مزامنة محافظة الأوردر على شوبيفاي هتتخطّى. غالبًا صلاحية read_shipping ناقصة` });
        }

        // جدول المحافظات مقابل الكتالوج
        try {
          const cat = await getCatalog(env);
          const missing = PROVINCE_TABLE.filter(r => !cat.cities.some(c => c.cityId === r.cityId));
          checks.push({
            ok: missing.length === 0,
            label: 'جدول المحافظات ↔ كتالوج بوسطة',
            detail: missing.length ? `cityId مش موجود عند بوسطة: ${missing.map(m => m.province).join(', ')}`
                                   : `${PROVINCE_TABLE.length} محافظة كلها متطابقة`,
          });
        } catch { /* الكتالوج فشل فوق وبيتعرض هناك */ }

        // ─── الاسترجاع/الاستبدال (v2.0.0) ───
        // 🔴 مسار `upload_re` **ما اشتغلش حي ولا مرة** لحد 13-09-2026. الفحص
        //    هنا بيقول إن الفلتر شغّال وبيرجّع عدد — مش إنه اتجرّب.
        try {
          const token = await getAccessToken(env);
          const Q = `query CountS2($q: String!) { ordersCount(query: $q, limit: 10000) { count precision } }`;
          for (const jt of [JOB_RETURN, JOB_EXCHANGE]) {
            const j = getJob(jt);
            const d = await shopifyGQL(env, token, Q, { q: reCandidateQuery(j.expectedStatus) }, `diagS2_${jt}`);
            const n = d.data?.ordersCount?.count;
            checks.push({
              ok: n != null,
              label: `فلتر ${j.label} (S2)`,
              detail: n != null
                ? `${n} أوردر · ${j.expectedStatus} + courier:${COURIER_VALUE} → ${j.nextStatus}`
                : 'ordersCount رجّع قيمة فاضية',
            });
          }
        } catch (e) { checks.push({ ok: false, label: 'فلاتر S2', detail: e.message }); }

        // قيم `tool` اللي الأداة بتكتب تحتها — الدمج ساب **قيمتين** عن قصد،
        // والفحص ده هو اللي بيخلي ده مكتوب بدل ما يتكشف من صف سجل غريب.
        checks.push({
          ok: true, label: 'قيم tool في D1',
          detail: `s1 → ${TOOL_NAME} · استرجاع/استبدال → ${TOOL_NAME_RE} · `
                + `تاب السجل بيقرا الاتنين (MERGE-BRIEF §٥ اختيار «أ»، مؤقت)`,
        });

        checks.push({
          ok: !!env.IMAGES, label: 'Images binding (دمج صور الراجع)',
          detail: env.IMAGES ? 'مفعّل'
            : 'ناقص — [images] binding = "IMAGES" في wrangler.toml؛ من غيره أوردر الراجع اللي فيه +٣ صور بيتوقف قبل الإنشاء، والمقاس مابيتكتبش على الصور',
        });
        // تكلفة شوبيفاي — بندين منفصلين (worker-builder Step 5A ⑮): الرصيد المتبقي ≠ تكلفة النداء.
        // سطور معلومة من غير `ok` (ℹ️) — آخر نداء شوبيفاي في الفحص ده نفسه.
        checks.push({
          label: 'شوبيفاي throttleStatus (الرصيد)',
          detail: _lastThrottle
            ? `${_lastThrottle.currentlyAvailable ?? '—'} من ${_lastThrottle.maximumAvailable ?? '—'} · استرجاع ${_lastThrottle.restoreRate ?? '—'}/ث`
            : 'مفيش قراءة — شوبيفاي ما رجّعتش extensions.cost',
        });
        checks.push({
          label: 'شوبيفاي actualQueryCost (آخر نداء)',
          detail: _lastQueryCost
            ? `${_lastQueryCost.op}: فعلي ${_lastQueryCost.actual ?? '—'} · مطلوب ${_lastQueryCost.requested ?? '—'}`
            : 'مفيش قراءة — شوبيفاي ما رجّعتش extensions.cost',
        });
        checks.push({ ok: true, label: 'الـ Origin', detail: request.headers.get('Origin') || '—' });
        checks.push({ ok: true, label: 'نسخة الـ Worker', detail: WORKER_VERSION });

        return json({ ok: true, version: WORKER_VERSION, checks }, 200, request);
      }

      if (action === 'get_districts') {
        assertEnv(env, 'bosta');
        const cityId = url.searchParams.get('cityId') || '';
        const cat = await getCatalog(env, { force: url.searchParams.get('refresh') === '1' });
        // من غير cityId = قايمة المدن — بتغذّي منتقي المدينة جوّه نافذة الاختيار،
        // اللي هو الحل اليدوي الوحيد لحالة «المدينة مشكوك فيها»
        if (!cityId) {
          return json({
            ok: true,
            cities: cat.cities.map(c => ({
              cityId: c.cityId, cityName: c.cityName, cityAr: c.cityAr || '',
              districtCount: availableDistricts(c).list.length,
              // ⚠️ عدد المناطق المقفولة **مش بيترجع** عن قصد (v2.1.1، بطلب أحمد):
              //    الرقم مالوش أثر على أي قرار — اللي بيفرق هو إن **المنطقة دي
              //    بالذات** مقفولة، وده باين عليها في قايمة مناطق المدينة نفسها.
              //    (المقفولة نفسها لسه بترجع كاملة في `blockedDistricts` تحت.)
            })).sort((a, b) => a.cityName.localeCompare(b.cityName)),
          }, 200, request);
        }
        const city = cat.cities.find(c => c.cityId === cityId);
        const { list, blocked, fieldMissing } = availableDistricts(city);
        const shape = d => ({ id: d.id, name: d.name, nameAr: d.nameAr,
                              zone: d.zone, zoneAr: d.zoneAr, zoneId: d.zoneId || null,
                              bulkyBlocked: !!d.bulkyBlocked });
        return json({
          ok: true, cityId, cityName: city?.cityName || '', cityAr: city?.cityAr || '',
          fieldMissing,
          // 🔴 المدينة نفسها ممكن تكون مقفولة للتسليم — الحقل موجود على مستوى
          //    المدينة كمان مش المنطقة فقط (`bosta-api-helper` 8.6).
          cityDropOff: city?.cityDropOff,
          // الزون بيترجع بالاسمين **ومعاه `zoneId`** — الاسم للعرض، والـ id هو
          // اللي بيترفع فعلًا في درجة الزون (8.10.4).
          districts: list.map(shape),
          // 🔴 المقفولة بتترجع **معلّمة، مش متشالة** (8.11). الإخفاء الصامت
          //    بيخلّي الموظف يشوف قايمة ناقصة ويفتكر إن العنوان محتاج «محافظة
          //    فقط»، وهو أصلًا **برّه تغطية بوسطة** والشحنة هترجع بعد أيام.
          blockedDistricts: blocked.map(shape),
        }, 200, request);
      }

      if (action === 'get_orders') {
        assertEnv(env, 'shopify', 'bosta');
        const token = await getAccessToken(env);
        const [fetched, catalog, guard] = await Promise.all([
          fetchEligibleOrders(env, token),
          getCatalog(env, { force: url.searchParams.get('refresh') === '1' }),
          filterGuard(env, token),
        ]);
        const rows = fetched.orders.map(o => buildRow(o, catalog));
        return json({
          ok: true,
          version: WORKER_VERSION,
          fetchedAt: new Date().toISOString(),
          query: ordersQueryString(),
          filterGuard: guard,
          catalogFetchedAt: catalog.fetchedAt,
          truncated: fetched.truncated,
          pages: fetched.pages,
          rows,
        }, 200, request);
      }

      if (action === 'upload') {
        if (request.method !== 'POST') return json({ error: 'POST required' }, 405, request);
        assertEnv(env, 'shopify', 'bosta');
        const body = await request.json().catch(() => ({}));
        const employee = body.employee || null;
        const items = Array.isArray(body.items) ? body.items : [];
        if (!items.length)  return json({ ok: false, error: 'مفيش أوردرات محددة' }, 400, request);
        if (items.length > MAX_BATCH)
          return json({ ok: false, error: `أقصى عدد في الدفعة ${MAX_BATCH} أوردر — قسّم الرفع` }, 400, request);

        const token   = await getAccessToken(env);
        const catalog = await getCatalog(env);
        const gids    = items.map(i => `gid://shopify/Order/${String(i.orderId).replace(/\D/g, '')}`);
        const orders  = await fetchOrdersByGid(env, token, gids);
        const byGid   = new Map(orders.map(o => [o.id, o]));

        const results = await runBatch(items, async (item) => {
          const gid = `gid://shopify/Order/${String(item.orderId).replace(/\D/g, '')}`;
          const order = byGid.get(gid);
          if (!order) {
            const row = { orderId: String(item.orderId), orderNumber: item.orderNumber || '—',
                          status: 'error', actions: [], warnings: [], advisories: [], trackingNumber: null,
                          error: 'الأوردر مش موجود على شوبيفاي (اتحذف أو الـ ID غلط)', logged: true };
            await logRow(env, row, employee);
            return row;
          }

          // 🔴 الرفع المكرر: تحذير + تأكيد صريح من الموظف، والمنع الفعلي عند بوسطة
          //    عبر uniqueBusinessReference. المنع الكامل من عندنا بيقفل حالات
          //    حقيقية (شحنة اتلغت عند بوسطة والأوردر لسه شايل رقم قديم).
          const prevTracking = previousTrackingS1(order);
          const hasTag = (order.tags || []).includes(UPLOAD_TAG_BY_JOB[JOB_S1]);
          if ((prevTracking || hasTag) && !item.allowDuplicate) {
            const row = {
              orderId: String(order.legacyResourceId), orderNumber: order.name,
              status: 'skipped', skipped: true, actions: [], warnings: [], advisories: [], trackingNumber: null,
              error: `الأوردر مرفوع قبل كده${prevTracking ? ` (رقم تتبع ${prevTracking})` : ''} — ` +
                     `محتاج تأكيد صريح قبل إعادة الرفع`,
              logged: true,
            };
            await logRow(env, row, employee);
            return row;
          }

          let row;
          try {
            row = await uploadOne(env, token, order, catalog, item);
          } catch (e) {
            row = { orderId: String(order.legacyResourceId), orderNumber: order.name,
                    status: 'error', actions: [], warnings: [], advisories: [], trackingNumber: null,
                    error: e.message, logged: true };
          }
          await logRow(env, row, employee);
          return row;
        }, UPLOAD_CONC);

        // تلات حالات + اتخطّى (SPEC §٦.٢) — "نجح/فشل" لوحدهم بيخفوا الحالة التالتة
        const summary = {
          success: results.filter(r => r.status === 'success').length,
          warning: results.filter(r => r.status === 'warning').length,
          error:   results.filter(r => r.status === 'error').length,
          skipped: results.filter(r => r.status === 'skipped').length,
        };
        return json({ ok: true, version: WORKER_VERSION, summary, results }, 200, request);
      }
      // ──────────────────────────────────────────────────────────────

      // ─── §RE-ENDPOINTS — الاسترجاع/الاستبدال ──────────────────────
      // 🔴 الأربعة دول اتنقلوا من `Bosta-Return-Exchange-Exporter` v6.0.0.
      //    `upload_re` **بينشئ شحنات حقيقية بفلوس**.

      if (action === 'fetch_candidates') {
        if (request.method !== 'POST') return json({ error: 'POST required' }, 405, request);
        assertEnv(env, 'shopify');
        const body = await request.json().catch(() => ({}));
        const job  = getJob(body.jobType, { allow: RE_JOBS });
        const token = await getAccessToken(env);

        // ⚠️ الكتالوج best-effort: بوسطة مش شغّالة **مايوقفش** مسار الإكسيل.
        //    الفشل بيترجع بدل ما يترمي، والصفوف بتوصل من غير خطة عنوان وزرار
        //    الرفع المباشر بيتقفل مع السبب. `addressPlan: null` في صمت كان
        //    هيتقرا «مفيش مطابقة منطقة» وده معنى تاني خالص.
        let catalog = null, catalogError = null;
        try { catalog = await getCatalog(env, { force: url.searchParams.get('refresh') === '1' }); }
        catch (e) { catalogError = e.message; }

        const result = await fetchReRows(env, token, job, catalog);

        // 🔴 **الفحص مابيتسجّلش** (v2.4.0 · طلب أحمد 15-09-2026). كان بيتكتب صف
        //    `type: 'scan'` مع **كل** نداء — وده بيحصل على كل فتحة للشاشة وكل
        //    تبديل وضع وكل «تحديث»، يعني عشرات الصفوف اليومية لقراءة **مالهاش
        //    أي أثر** (مفيش كتابة على شوبيفاي ولا شحنة عند بوسطة). النتيجة إن
        //    صفوف الرفع الحقيقية بتغرق وسطها، والرفع هو اللي السجل موجود عشانه.
        //    ⚠️ الصفوف التاريخية بتاعة `scan` **ما اتمسحتش** من D1، وقيمة
        //    `scan` لسه في فلتر نوع العملية في الواجهة عشان تفضل قابلة للقراءة.
        //    ووضع الشحن العادي (`get_orders`) ماكانش بيسجّل فحص من الأصل —
        //    فده بيوحّد السلوك بين التلات أوضاع.

        return json({
          ok: true,
          version: WORKER_VERSION,
          jobType: job.jobType,
          expectedStatus: job.expectedStatus,
          nextStatus: job.nextStatus,
          fetchedAt: new Date().toISOString(),
          query: result.pageInfo.searchQuery,
          catalogLoaded: !!catalog,
          catalogError,
          catalogFetchedAt: catalog?.fetchedAt || null,
          truncated: result.pageInfo.stoppedByLimit,
          pages: result.pageInfo.pagesFetched,
          pageInfo: result.pageInfo,
          rows: result.rows,
        }, 200, request);
      }

      // 🔴 بينشئ شحنات **حقيقية ومدفوعة**. ترتيب الأفعال مثبّت بـ
      //    `worker-builder` ⑩: كل فحص رخيص الأول، النداء اللي مافيش رجوع منه
      //    بعده، وكل حاجة بعده **تحذير مش خطأ**.
      if (action === 'upload_re') {
        if (request.method !== 'POST') return json({ error: 'POST required' }, 405, request);
        assertEnv(env, 'shopify', 'bosta');
        const body = await request.json().catch(() => ({}));
        const job  = getJob(body.jobType, { allow: RE_JOBS });
        const employee = cleanText(body.employee) || null;
        const orders = normalizeOrderPayload(body.orders || body.items);
        const overrides = body.overrides && typeof body.overrides === 'object' ? body.overrides : {};

        if (!employee)     return json({ ok: false, error: 'employee مطلوب' }, 400, request);
        if (!orders.length) return json({ ok: false, error: 'مفيش أوردرات محددة' }, 400, request);
        // ② من سلسلة السقوف التلاتة — حارس لصق وسقف الـ subrequests بتاع
        //    Cloudflare، **مش** حجم الـ chunk بتاع الصفحة ولا سقف تكلفة الاستعلام.
        if (orders.length > MAX_BATCH) {
          return json({ ok: false, error: `أقصى عدد في الدفعة ${MAX_BATCH} أوردر — قسّم الرفع` }, 400, request);
        }

        const token = await getAccessToken(env);

        // ① دورة مفتوحة واحدة، **متقرية من شوبيفاي** مش متصدّقة من الصفحة —
        //    والكوريَر بيتتأكد هنا كمان (طلب أحمد: بنتحقق مش بنكتب).
        //    الحارس ده كان قدام ميتافيلد؛ دلوقتي قدام شحنة مدفوعة.
        const blockedCycles = await findBlockedCycleOrders(env, token, orders, job.jobType);
        if (blockedCycles.length) {
          const { logged, logError } = await logCycleBlocks(env.DB, blockedCycles, job, employee);
          return json({
            ok: false, code: 'CYCLE_BLOCKED',
            error: 'فيه أوردرات حالتها مش واضحة (دورات الاسترجاع أو الكوريَر) — اتمنع الرفع على بوسطة لحد ما تتصلّح في شوبيفاي',
            blocked: blockedCycles, logged, logError,
          }, 409, request);
        }

        // ② إعادة قراءة الصفوف كاملة من شوبيفاي.
        const catalog = await getCatalog(env);
        const fresh = await fetchNodesWithCostFallback(
          env, token, buildReDetailsQuery(), orders.map((o) => o.id), 'uploadReDetails');
        const byId = new Map();
        const lateBlocks = [];
        for (const order of fresh) {
          const { current, outgoing, info } = analyzeReturnCycles(order, job.jobType);
          // الحارس فوق اشتغل على استعلام تاني أرخص. إعادة الفحص على القراءة
          // الكاملة بتقفل الشباك بين الاتنين: دورة اتغيّرت في الثواني دي كانت
          // هتتشحن برضه. رخيص هنا لأن التحليل ده بيتحسب على أي حال.
          if (info.blocked) {
            lateBlocks.push({
              id: order.id, name: order.name,
              s2Status: cleanText(order?.s2Status?.value) || null,
              code: info.blockReason.code, value: info.blockReason.value, action: info.blockReason.action,
            });
            continue;
          }
          byId.set(order.id, { ...order, currentCycle: current, outgoingItems: outgoing.items });
        }
        if (lateBlocks.length) {
          const { logged, logError } = await logCycleBlocks(env.DB, lateBlocks, job, employee);
          return json({
            ok: false, code: 'CYCLE_BLOCKED',
            error: 'حالة الدورات اتغيّرت بين الفحص والرفع — الرفع اتوقف قبل أي شحنة',
            blocked: lateBlocks, logged, logError,
          }, 409, request);
        }

        const missing = orders.filter((o) => !byId.has(o.id));
        if (missing.length) {
          // `worker-builder` Step 5A ④ — «ما قدرناش نقراه» عمرها ما تبقى «تمام».
          return json({
            ok: false, code: 'ORDER_NOT_READABLE',
            error: 'شوبيفاي ما رجّعتش كل الأوردرات وقت الرفع — الرفع اتوقف كله بدل ما يتم على جزء',
            missing: missing.map((o) => o.name),
          }, 409, request);
        }

        // ③ الجزء اللي مافيش رجوع منه.
        const ordered = orders.map((o) => byId.get(o.id));
        const results = await runUploadBatchRE(env, token, ordered, catalog, job, overrides);

        // ④ 🔴 **الحالة بتتحرّك في الاسترجاع لوحده** (v2.3.0 · طلب أحمد
        //    15-09-2026): `status_2_r_e → In-Return`. الاستبدال والشحن العادي
        //    **لسه** مابيحركوش الحالة — نقلة `Ready` بتحصل عند **الطباعة**،
        //    وتقديمها من هنا بيكسر بوابة الطباعة.
        //    🔴 والكتابة نفسها **مش هنا** — عايشة في `writeBackToShopify` جوّه
        //    نفس نداء رقم التتبع، صف بصف. كتابة مجمّعة بعد الدفعة كانت هتحرّك
        //    حالة أوردر **شحنته فشلت** في نفس الدفعة، أو تسيب أوردر ناجح بحالة
        //    قديمة لو الكتابة المجمّعة وقعت. `r.s2Written` هو الأثر الوحيد
        //    المعتمد إن النقلة حصلت فعلًا.
        //    ⚠️ `printing_time_s2` **لسه مابيتكتبش** — ده وقت طباعة، وكتابته
        //    وقت الرفع بتخلي أي تقرير مبني عليه يقول إن البوليصة اتطبعت وهي لأ.
        //    ⚠️ `setS2Status`/`verifyS2Status` **لسه موجودين لمسار الإكسيل**
        //    (`confirm_upload`) — هناك الشحنة بتتعمل من الداشبورد بالإيد،
        //    فالتحديث خطوة يدوية منفصلة بمودال وchecklist.
        // ⏱️ ختم زمني واحد لكل صفوف الدفعة — عشان يبانوا عملية واحدة في السجل.
        const now = nowToSecond();

        // ⑤ السجل. `type` بيتقسم **بالأثر الخارجي** (`worker-builder` ⑭) —
        //    عشان كده رفع فاشل وكتابة رجعية فاشلة قيمتين مختلفتين: واحدة آمنة
        //    لإعادة المحاولة والتانية لأ.
        const logRows = results.map((r, i) => buildReLogRow(r, orders[i], job, employee, now));

        // ⑥ تاريخ الحالة عبر الأدوات. KPIs زمن الدورة بتتقرا من
        //    `tool = 'metafields_change'` **فقط**، فنقلة مش مكتوبة هناك = نقلة
        //    مش موجودة في أي تقرير. الصف بيتكتب للصفوف اللي `s2Written` فيها
        //    فقط — اللي اتأكدت من شوبيفاي فعلًا.
        //    ⚠️ لحد v2.2.0 كان مسار الإكسيل (`confirm_upload`) هو **المصدر
        //    الوحيد** للصفوف دي، لأن الرفع ماكانش بيحرّك حالة أصلًا. بقى
        //    مصدرين من v2.3.0 — والاتنين بيكتبوا نفس الشكل بالظبط.
        const mfChangeRows = results.flatMap((r, i) => {
          const row = buildS2ChangeRow(r, orders[i], job, employee, now);
          return row ? [row] : [];
        });

        let logged = true, logError = null;
        try {
          await writeLogsBatch(env.DB, logRows);
          await writeLogsBatch(env.DB, mfChangeRows);
        } catch (e) {
          // Step 5A ⑦ — فشل D1 مابيلغيش الشحنات، لكن ممنوع يبقى صامت.
          logged = false; logError = e.message;
        }

        const summary = {
          success: results.filter(r => r.status === 'success').length,
          warning: results.filter(r => r.status === 'warning').length,
          error:   results.filter(r => r.status === 'error').length,
          skipped: 0,
        };
        return json({
          ok: true, version: WORKER_VERSION, jobType: job.jobType,
          // ⚠️ عقد الترتيب: `results[i]` بتاع `orders[i]` من الطلب، مهما كان
          //    ترتيب انتهاء الرفع.
          results, summary, counts: summary, logged, logError,
        }, 200, request);
      }

      // ─── §REUPLOAD-ENDPOINTS — تاب «إعادة رفع» (v2.38.0) ──────────
      if (action === 'reupload_lookup') {
        if (request.method !== 'POST') return json({ error: 'POST required' }, 405, request);
        assertEnv(env, 'shopify', 'bosta');
        const body = await request.json().catch(() => ({}));
        const q = parseReupQuery(cleanText(body.method), body.value);
        if (q.error) return json({ ok: false, error: q.error }, 400, request);
        const token = await getAccessToken(env);
        const catalog = await getCatalog(env);
        const { _raw, ...data } = await reupLookup(env, token, catalog, q, { address: true });
        if (data.ok) await reupAttachContents(env, data.shipments);
        return json({ version: WORKER_VERSION, ...data }, 200, request);
      }

      // 🔴 بيلغي شحنة وبينشئ غيرها بفلوس
      if (action === 'reupload') {
        if (request.method !== 'POST') return json({ error: 'POST required' }, 405, request);
        assertEnv(env, 'shopify', 'bosta');
        const body = await request.json().catch(() => ({}));
        const token = await getAccessToken(env);
        const catalog = await getCatalog(env);
        // 🔴 بين الإلغاء والإنشاء ممنوع التوقف: لو الصفحة اتقفلت أو الشبكة قطعت، التنفيذ
        //    بيكمّل (`waitUntil`) بدل ما يسيب أوردر شحنته اتلغت والجديدة ما اتعملتش.
        const run = reupRun(env, token, catalog, body);
        ctx?.waitUntil?.(run.catch(() => {}));
        const out = await run;
        return json(out.json, out.status, request);
      }

      // 🔴 الإلغاء بقى شامل الأنواع التلاتة (v2.10.0) — كان مقصور على R/E
      //    (`allow: RE_JOBS`)، وده كان بيسيب شحنة s1 مكررة/غلط من غير طريق
      //    غير داشبورد بوسطة اليدوي. الإلغاء **بيحرّر** `uniqueBusinessReference`
      //    فإعادة الرفع بعد التصحيح بتعدّي — الإقران ده هو سبب وجود الـ endpoint
      //    بدل زيارة الداشبورد، وهو نفسه سبب s1 محتاجاه زي R/E بالظبط.
      if (action === 'cancel_re') {
        if (request.method !== 'POST') return json({ error: 'POST required' }, 405, request);
        assertEnv(env, 'bosta');
        const body = await request.json().catch(() => ({}));
        const employee       = cleanText(body.employee);
        const trackingNumber = cleanText(body.trackingNumber);
        const orderId  = cleanText(body.orderId)   || null;
        const orderName = cleanText(body.orderName) || null;
        const reason   = cleanText(body.reason)    || null;
        const job = getJob(body.jobType, { allow: ALL_JOBS });

        if (!employee)       return json({ ok: false, error: 'employee مطلوب' }, 400, request);
        if (!trackingNumber) return json({ ok: false, error: 'trackingNumber مطلوب' }, 400, request);

        const res = await terminateDelivery(env, trackingNumber);

        let logged = true, logError = null;
        try {
          await writeLog(env.DB, {
            tool: job.tool, type: CANCEL_TYPE_BY_JOB[job.jobType], employee, orderId, orderName,
            notes: res.ok
              ? (res.alreadyGone
                  ? `الشحنة ${trackingNumber} كانت ملغية عند بوسطة خلاص${reason ? ` — ${reason}` : ''}`
                  : `إلغاء شحنة بوسطة ${trackingNumber}${reason ? ` — ${reason}` : ''}`)
              : `فشل إلغاء شحنة بوسطة ${trackingNumber} — ${res.message}`,
            extra: {
              jobType: job.jobType, trackingNumber,
              // `already` = العملية المطلوبة محصّلها تمّ، لكن مش دلوقتي
              // (`ecommoda-constants` §12) — مش نجاح جديد ومش فشل.
              result: res.ok ? (res.alreadyGone ? 'already' : 'success') : 'error',
              status: res.status,
              errorCode: res.errorCode || null, message: res.message || null, reason,
            },
          });
        } catch (e) { logged = false; logError = e.message; }

        if (!res.ok) {
          return json({ ok: false, error: `فشل الإلغاء: ${res.message}`, status: res.status, logged, logError }, 502, request);
        }
        return json({
          ok: true, trackingNumber,
          // 🔴 الإلغاء المكرر **نجاح**، مش فشل (8.7). من غير التفرقة دي الموظف
          //    بيقرا «فشل الإلغاء» على شحنة اتلغت فعلًا، ويروح داشبورد بوسطة
          //    يدوّر على حاجة مش موجودة.
          alreadyGone: !!res.alreadyGone,
          // 🔴 حالة الأوردر على شوبيفاي (`manual_status`/`status_2_r_e`) **مابترجعش**
          //    هنا عن قصد — نفس المنطق في التلات أوضاع. إرجاعها قرار تاني غير
          //    إلغاء شحنة، وتخمين اللي الموظف قصده بيعيد كتابة حالة حية.
          //    وكمان رقم التتبع في الميتافيلد (`_s1`/`_s2`) والتاج (`Bosta_Uploaded_S1`/
          //    `_S2`) بيفضلوا زي ما هم — امسحهم بالإيد لو الشحنة مش هتترفع تاني.
          note: (res.alreadyGone
            ? 'الشحنة دي كانت ملغية عند بوسطة خلاص — مفيش حاجة اتعملت دلوقتي. '
            : 'الشحنة اتلغت عند بوسطة. ')
            + 'حالة الأوردر على شوبيفاي ما اتغيّرتش — غيّرها يدويًا لو محتاج.',
          logged, logError,
        }, 200, request);
      }

      // 🔴 أكشن منفصل عن الإلغاء (v2.11.0 · طلب أحمد) — الإلغاء بيلغي الشحنة
      // عند بوسطة بس، وده اللي بيمسح **علامة الرفع على شوبيفاي** (التاج +
      // الميتافيلد) اللي حارس الرفع المكرر بيقرا منها. مقصود يتستخدم **بعد**
      // التأكد إن الشحنة القديمة اتلغت أو مش موجودة أصلًا — مسحها من غير كده
      // بيسيب الباب مفتوح لرفع مكرر بفلوس، فالتأكيد على الواجهة (`confirm()`)
      // بيقول كده صراحةً. مفيش نداء لبوسطة هنا خالص.
      if (action === 'clear_upload_marks') {
        if (request.method !== 'POST') return json({ error: 'POST required' }, 405, request);
        assertEnv(env, 'shopify');
        const body = await request.json().catch(() => ({}));
        const employee  = cleanText(body.employee);
        const orderId   = cleanText(body.orderId);
        const orderName = cleanText(body.orderName) || null;
        const reason    = cleanText(body.reason) || null;
        const job = getJob(body.jobType, { allow: ALL_JOBS });

        if (!employee) return json({ ok: false, error: 'employee مطلوب' }, 400, request);
        if (!orderId)  return json({ ok: false, error: 'orderId مطلوب' }, 400, request);

        // 🔴 `orderId` رقمي جاي من `legacyResourceId` بتاع صف الأداة نفسها —
        // مش بحث بالاسم (`shopify-graphql-helper` §3.1 مابينطبقش هنا: مفيش
        // `orders(query:)` في النداء ده خالص)، فبناء الـ GID مباشرة آمن.
        const gid = orderId.startsWith('gid://') ? orderId : `gid://shopify/Order/${orderId}`;
        const token = await getAccessToken(env);

        const { tagCleared, tagError, mfCleared, mfError } = await clearUploadMarksOnShopify(env, token, gid, job);

        let logged = true, logError = null;
        try {
          await writeLog(env.DB, {
            tool: job.tool, type: CLEAR_TYPE_BY_JOB[job.jobType], employee, orderId, orderName,
            notes: `مسح علامة رفع ${job.label} — التاج ${job.tag} ${tagCleared ? '✓' : `✗ (${tagError})`}`
                 + ` · custom.${job.trackingMf.key} ${mfCleared ? '✓' : `✗ (${mfError})`}`
                 + (reason ? ` — ${reason}` : ''),
            extra: {
              jobType: job.jobType, tag: job.tag, trackingKey: job.trackingMf.key,
              tagCleared, mfCleared, tagError, mfError,
            },
          });
        } catch (e) { logged = false; logError = e.message; }

        if (!tagCleared && !mfCleared) {
          return json({
            ok: false,
            error: `فشل مسح العلامتين — التاج: ${tagError} · الميتافيلد: ${mfError}`,
            tagCleared, mfCleared, logged, logError,
          }, 502, request);
        }
        return json({
          ok: true, tagCleared, mfCleared, tagError, mfError,
          note: (tagCleared && mfCleared)
            ? 'اتمسح التاج والميتافيلد — الأوردر بقى قابل لرفع جديد من غير تحذير تكرار.'
            : `اتمسح جزء بس (${tagCleared ? 'التاج ✓ · الميتافيلد ✗' : 'الميتافيلد ✓ · التاج ✗'}) — راجع التفاصيل قبل إعادة الرفع.`,
          logged, logError,
        }, 200, request);
      }

      // ─── §EXCEL-ENDPOINTS — الخطة البديلة (اتسابت بقرار أحمد) ──────
      // ⚠️ الإكسيل **مش** طريق ميت: عقد بوسطة ممكن يتغيّر، والمفتاح ممكن ما
      //    يكونش متاح، والـ API ممكن يرفض أوردر معيّن. الصفوف اللي بتتكتب من
      //    هنا لسه بتتقرا في فحص التكرار.
      if (action === 'check_export_duplicates') {
        if (request.method !== 'POST') return json({ error: 'POST required' }, 405, request);
        const body = await request.json().catch(() => ({}));
        getJob(body.jobType, { allow: RE_JOBS });
        const orders = normalizeOrderPayload(body.orders);
        if (!orders.length) return json({ ok: false, error: 'مفيش أوردرات لفحص التكرار' }, 400, request);
        const duplicates = await findExportDuplicateStats(env.DB, orders);
        return json({ ok: true, count: Object.keys(duplicates).length, duplicates }, 200, request);
      }

      if (action === 'record_export') {
        if (request.method !== 'POST') return json({ error: 'POST required' }, 405, request);
        const body = await request.json().catch(() => ({}));
        const job = getJob(body.jobType, { allow: RE_JOBS });
        const employee = cleanText(body.employee);
        const orders = normalizeOrderPayload(body.orders);
        const allowRepeat = !!body.allowRepeat;

        if (!employee)      return json({ ok: false, error: 'employee مطلوب' }, 400, request);
        if (!orders.length) return json({ ok: false, error: 'مفيش أوردرات للتسجيل' }, 400, request);

        const duplicateMap = await findExportDuplicateStats(env.DB, orders);
        const blocked = Object.keys(duplicateMap);
        if (blocked.length && !allowRepeat) {
          return json({
            ok: false, code: 'DUPLICATES_FOUND',
            error: 'فيه أوردرات نفس دورتها اتصدّرت Excel قبل كده — راجع نافذة التكرار واسمح بالتصدير لو عايز تكمل',
            duplicates: duplicateMap,
          }, 409, request);
        }

        const now = new Date().toISOString();
        await writeLogsBatch(env.DB, orders.map((order) => ({
          timestamp: now, tool: job.tool, type: job.exportType, employee,
          orderId: order.id, orderName: order.name,
          valueBefore: order.s2Status || job.expectedStatus,
          valueAfter:  order.s2Status || job.expectedStatus,
          notes: `${allowRepeat && duplicateMap[order.name] ? 'تصدير مكرر مسموح' : 'تصدير'} ملف بوسطة — ${job.label}`,
          extra: {
            jobType: job.jobType, expectedStatus: job.expectedStatus, courier: order.courier || COURIER_VALUE,
            // نص مفتاح التكرار — بيتقرا في كل تصدير لاحق للأوردر ده (v5.3.0).
            cycleName: order.cycleName, cycleCreatedAt: order.cycleCreatedAt,
            duplicateBeforeExport: !!duplicateMap[order.name],
            exportHistoryBefore: duplicateMap[order.name] || null,
          },
        })));

        return json({ ok: true, count: orders.length, duplicatesAllowed: allowRepeat, duplicateCount: blocked.length }, 200, request);
      }

      // تحديث S2 بعد تصدير الإكسيل ورفعه يدويًا على داشبورد بوسطة.
      // ⚠️ المسار ده مالوش رقم تتبع — الشحنة اتعملت من الداشبورد، فمفيش
      //    `custom.bosta_tracking_number_s2` ولا تاج. ده الفرق الحقيقي بينه
      //    وبين `upload_re`، ومكتوب هنا عشان محدش يفتكرهم نفس الحاجة.
      if (action === 'confirm_upload') {
        if (request.method !== 'POST') return json({ error: 'POST required' }, 405, request);
        assertEnv(env, 'shopify');
        const body = await request.json().catch(() => ({}));
        const job = getJob(body.jobType, { allow: RE_JOBS });
        const employee = cleanText(body.employee);
        const orders = normalizeOrderPayload(body.orders);
        // checklist من مودال التأكيد — **للتوثيق فقط**، البوابة الحقيقية هي زرار
        // الواجهة. (⚠️ ده مابينطبقش على حارس الدورات تحت — ده سيرفر-سايد فعلًا.)
        const checklist = body.checklist && typeof body.checklist === 'object' ? body.checklist : null;
        const checklistNote = checklist
          ? ` | Checklist: بوسطة=${checklist.bostaUploaded ? '✓' : '✗'}${job.jobType === JOB_EXCHANGE ? `, فواتير=${checklist.invoicesSent ? '✓' : '✗'}` : ''}`
          : '';

        if (!employee)      return json({ ok: false, error: 'employee مطلوب' }, 400, request);
        if (!orders.length) return json({ ok: false, error: 'مفيش أوردرات للتأكيد' }, 400, request);

        const token = await getAccessToken(env);

        const blockedCycles = await findBlockedCycleOrders(env, token, orders, job.jobType);
        if (blockedCycles.length) {
          const { logged, logError } = await logCycleBlocks(env.DB, blockedCycles, job, employee,
            { action: `تحديث الحالة إلى ${job.nextStatus}` });
          return json({
            ok: false, code: 'CYCLE_BLOCKED',
            error: 'فيه أوردرات حالتها مش واضحة — اتمنع تحديث الحالة لحد ما تتصلّح في شوبيفاي',
            blocked: blockedCycles, logged, logError,
          }, 409, request);
        }

        const now = nowToSecond();
        await setS2Status(env, token, orders, job.nextStatus, now);
        const mismatches = await verifyS2Status(env, token, orders, job.nextStatus, now);
        if (mismatches.length) {
          return json({
            ok: false, code: 'VERIFY_FAILED',
            error: 'التحديث اتنفّذ لكن التحقق المباشر رجّع قيم غير متوقعة لبعض الأوردرات',
            mismatches,
          }, 500, request);
        }

        await writeLogsBatch(env.DB, orders.map((order) => ({
          timestamp: now, tool: job.tool, type: job.confirmType, employee,
          orderId: order.id, orderName: order.name,
          valueBefore: order.s2Status || job.expectedStatus,
          valueAfter: job.nextStatus,
          notes: (job.jobType === JOB_RETURN
            ? 'تأكيد رفع بوسطة وتحديث S2 إلى In-Return — استرجاع'
            : 'تأكيد رفع بوسطة + إرسال فواتير للمخزن، وتحديث S2 إلى Ready — استبدال') + checklistNote,
          extra: {
            jobType: job.jobType, expectedStatus: job.expectedStatus, nextStatus: job.nextStatus,
            courier: order.courier || COURIER_VALUE, source: 'excel', checklist,
          },
        })));

        // تاريخ الحالة عبر الأدوات — مطلوب عشان KPIs زمن الدورة (بتتقرا من
        // `metafields_change` فقط) تشوف النقلة دي.
        await writeLogsBatch(env.DB, orders.map((order) => ({
          timestamp: now, tool: 'metafields_change', type: 'update', employee,
          orderId: order.id, orderName: order.name,
          valueBefore: order.s2Status || job.expectedStatus,
          valueAfter: job.nextStatus,
          notes: `status_2_r_e: ${order.s2Status || job.expectedStatus} → ${job.nextStatus} (via ${job.tool})`,
          extra: { metafieldKey: 'status_2_r_e', newValue: job.nextStatus, workerTimestamp: new Date().toISOString(),
                   sourceTool: job.tool, jobType: job.jobType },   // v2.34.3 — الشكل الموحّد (Rule 9)
        })));

        return json({ ok: true, count: orders.length, updatedTo: job.nextStatus }, 200, request);
      }
      // ──────────────────────────────────────────────────────────────

      // ─── §ADDRESS-ALIASES (v2.28.0) ───────────────────────────────
      // قاموس مرادفات العنوان — الاتنين (get/add/delete) على نفس الـ Worker فالهبّين
      // (الشحن والمخزن) بيشوفوا نفس القاموس. بيأثر على **المطابقة بس** (شوف
      // §BOSTA::addressAliases) — مفيش أي نداء لبوسطة أو شوبيفاي هنا.
      if (action === 'get_aliases') {
        const { aliases, error } = await loadAddressAliases(env, { fresh: true });
        return json({ ok: !error, error, max: ALIAS_MAX_RULES,
          aliases: aliases.map(a => ({ id: a.id, term: a.term, alias: a.alias,
                                       createdBy: a.createdBy, createdAt: a.createdAt })) }, error ? 500 : 200, request);
      }

      if (action === 'add_alias') {
        if (request.method !== 'POST') return json({ error: 'POST required' }, 405, request);
        const body = await request.json().catch(() => ({}));
        const term = String(body.term || '').trim(), alias = String(body.alias || '').trim();
        const termN = normText(term), aliasN = normText(alias);
        const bad = (m) => json({ ok: false, error: m }, 400, request);
        if (!termN || !aliasN) return bad('الكلمتين مطلوبين');
        if (termN.length < ALIAS_MIN_LEN || aliasN.length < ALIAS_MIN_LEN)
          return bad(`كل كلمة لازم تبقى ${ALIAS_MIN_LEN} حروف على الأقل`);
        if (term.length > ALIAS_MAX_LEN || alias.length > ALIAS_MAX_LEN)
          return bad(`أقصى طول للكلمة ${ALIAS_MAX_LEN} حرف`);
        if (termN === aliasN) return bad('الكلمتين متطابقتين بعد التطبيع — مفيش فايدة من القاعدة دي');
        const cur = await loadAddressAliases(env, { fresh: true });
        if (cur.error) return json({ ok: false, error: cur.error }, 500, request);
        if (cur.aliases.length >= ALIAS_MAX_RULES) return bad(`وصلت الحد الأقصى (${ALIAS_MAX_RULES} قاعدة)`);
        if (cur.aliases.some(a => (a.termN === termN && a.aliasN === aliasN) || (a.termN === aliasN && a.aliasN === termN)))
          return bad('القاعدة دي موجودة قبل كده');
        await env.DB.prepare(
          'INSERT INTO address_aliases (term, alias, term_n, alias_n, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)'
        ).bind(term, alias, termN, aliasN, String(body.employee || '').slice(0, 80) || null, new Date().toISOString()).run();
        aliasMemo = null;
        const after = await loadAddressAliases(env, { fresh: true });
        return json({ ok: true, aliases: after.aliases.map(a => ({ id: a.id, term: a.term, alias: a.alias,
                     createdBy: a.createdBy, createdAt: a.createdAt })) }, 200, request);
      }

      if (action === 'delete_alias') {
        if (request.method !== 'POST') return json({ error: 'POST required' }, 405, request);
        const body = await request.json().catch(() => ({}));
        const id = Number(body.id);
        if (!Number.isInteger(id) || id <= 0) return json({ ok: false, error: 'id غير صالح' }, 400, request);
        await ensureAliasTable(env.DB);
        await env.DB.prepare('DELETE FROM address_aliases WHERE id = ?').bind(id).run();
        aliasMemo = null;
        const after = await loadAddressAliases(env, { fresh: true });
        return json({ ok: true, aliases: after.aliases.map(a => ({ id: a.id, term: a.term, alias: a.alias,
                     createdBy: a.createdBy, createdAt: a.createdAt })) }, 200, request);
      }
      // ──────────────────────────────────────────────────────────────

      // ─── §ZONE-RULES (v2.29.0) ───────────────────────────────────
      // قواعد «كلمة ← مدينة بوسطة (زون)» — شوف §BOSTA::zoneRules.
      const zrOut = (a) => ({ id: a.id, term: a.term, cityId: a.cityId, cityName: a.cityName,
        cityNameAr: a.cityNameAr || '', zoneNameAr: a.zoneNameAr || '',
        zoneId: a.zoneId, zoneName: a.zoneName, createdBy: a.createdBy, createdAt: a.createdAt, stale: !!a.stale });
      const zrList = async () => {
        const { rules, error } = await loadZoneRules(env, { fresh: true });
        let cat = null;
        try { cat = await getCatalogRaw(env); ensureNormalized(cat); } catch (_) { /* stale مجهول */ }
        return { error, list: rules.map(r => {
          const c = cat && cat.cities.find(x => x.cityId === r.cityId);
          const ok = !!(c && (c.zoneIndex || []).some(z => z.zoneId === r.zoneId));
          // الاسم العربي: المخزّن أولًا، وللقواعد القديمة (قبل v2.29.1) بيتكمّل من الكتالوج الحي
          const zz = ok ? c.zoneIndex.find(z => z.zoneId === r.zoneId) : null;
          return zrOut({ ...r, cityNameAr: r.cityNameAr || (c && c.cityAr) || '',
            zoneNameAr: r.zoneNameAr || (zz && zz.zoneAr) || '', stale: cat ? !ok : false });
        }) };
      };
      if (action === 'get_zone_rules') {
        const { error, list } = await zrList();
        return json({ ok: !error, error, max: ZR_MAX_RULES, rules: list }, error ? 500 : 200, request);
      }
      if (action === 'add_zone_rule') {
        if (request.method !== 'POST') return json({ error: 'POST required' }, 405, request);
        const body = await request.json().catch(() => ({}));
        const term = String(body.term || '').trim(), termN = normText(term);
        const cityId = String(body.cityId || ''), zoneId = String(body.zoneId || '');
        const bad = (m) => json({ ok: false, error: m }, 400, request);
        if (!termN) return bad('الكلمة مطلوبة');
        if (termN.length < ZR_MIN_LEN) return bad(`الكلمة لازم تبقى ${ZR_MIN_LEN} حروف على الأقل`);
        if (term.length > ZR_MAX_LEN) return bad(`أقصى طول للكلمة ${ZR_MAX_LEN} حرف`);
        if (!cityId || !zoneId) return bad('المحافظة والمدينة مطلوبين');
        const cat = await getCatalogRaw(env); ensureNormalized(cat);
        const city = cat.cities.find(c => c.cityId === cityId);
        if (!city) return bad('المحافظة مش موجودة في كتالوج بوسطة');
        const z = (city.zoneIndex || []).find(x => x.zoneId === zoneId);
        if (!z) return bad('المدينة دي مش تابعة للمحافظة المختارة (أو كل مناطقها مقفولة للتسليم)');
        const cur = await loadZoneRules(env, { fresh: true });
        if (cur.error) return json({ ok: false, error: cur.error }, 500, request);
        if (cur.rules.length >= ZR_MAX_RULES) return bad(`وصلت الحد الأقصى (${ZR_MAX_RULES} قاعدة)`);
        if (cur.rules.some(r => r.termN === termN && r.cityId === cityId))
          return bad('فيه قاعدة بنفس الكلمة في نفس المحافظة — احذفها الأول لو عايز تغيّرها');
        await env.DB.prepare(
          'INSERT INTO address_zone_rules (term, term_n, city_id, city_name, city_name_ar, zone_id, zone_name, zone_name_ar, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        ).bind(term, termN, cityId, city.cityName, city.cityAr || '', zoneId, z.zone || z.zoneAr || '', z.zoneAr || '',
               String(body.employee || '').slice(0, 80) || null, new Date().toISOString()).run();
        zoneRuleMemo = null;
        const { list } = await zrList();
        return json({ ok: true, rules: list }, 200, request);
      }
      if (action === 'delete_zone_rule') {
        if (request.method !== 'POST') return json({ error: 'POST required' }, 405, request);
        const body = await request.json().catch(() => ({}));
        const id = Number(body.id);
        if (!Number.isInteger(id) || id <= 0) return json({ ok: false, error: 'id غير صالح' }, 400, request);
        await ensureZoneRuleTable(env.DB);
        await env.DB.prepare('DELETE FROM address_zone_rules WHERE id = ?').bind(id).run();
        zoneRuleMemo = null;
        const { list } = await zrList();
        return json({ ok: true, rules: list }, 200, request);
      }
      // ──────────────────────────────────────────────────────────────

      // ─── §LOG-ENDPOINTS ───────────────────────────────────────────
      if (action === 'get_logs') {
        const p      = logParamsFrom(url, LOG_TOOLS);
        // 🔴 `parseInt('abc')` = NaN، والـ NaN بيعدّي Math.min/Math.max زي ما هو
        //    ويوصل لـ D1 كـ bind فيرجّع خطأ غامض. البند ده رجع أكتر من مرة في
        //    الستاك — الحراسة بـ Number.isFinite مش اختيارية.
        const entries = await getLogs(env.DB, {
          ...p,
          limit:   clampInt(url.searchParams.get('limit'),  100, 1, 100),
          offset:  clampInt(url.searchParams.get('offset'),   0, 0, Number.MAX_SAFE_INTEGER),
          sortBy:  url.searchParams.get('sortBy')  || null,
          sortDir: url.searchParams.get('sortDir') || null,
        });
        return json({ ok: true, entries }, 200, request);
      }

      if (action === 'get_logs_count') {
        const total = await getLogsCount(env.DB, logParamsFrom(url, LOG_TOOLS));
        return json({ ok: true, total }, 200, request);
      }

      if (action === 'get_logs_export') {
        const p = logParamsFrom(url, LOG_TOOLS);
        const [entries, total] = await Promise.all([
          getLogsExport(env.DB, p),
          getLogsCount(env.DB, p),
        ]);
        return json({ ok: true, entries, cap: LOG_EXPORT_MAX, total,
                      truncated: total > LOG_EXPORT_MAX }, 200, request);
      }
      // ──────────────────────────────────────────────────────────────

      return json({ error: 'Unknown action' }, 404, request);
    } catch (err) {
      console.error(err);
      // ⚠️ `getJob` و`assertEnv` بيعلّموا الخطأ بـ `status` — 400 على مدخل غلط
      //    و500 على إعداد ناقص. من غير السطر ده كل الاتنين كانوا بيرجعوا 500،
      //    والواجهة مش قادرة تفرّق بين «الموظف بعت قيمة غلط» و«الـ Worker مكسور».
      const status = Number.isInteger(err?.status) ? err.status : 500;
      return json({ error: err.message }, status, request);
    }
  },
};
