-- تصحيح مرة واحدة (بلاغ ORDER-PRINTER-ZONE-REASSIGN-SOURCETOOL-ISSUE §7، قرار أحمد 14-12-2026) —
-- صفوف metafields_change/update القديمة بتاعة bosta_exchange_export (من Bosta-Orders-Upload ومن Bosta-Return-Exchange-Exporter —
-- نفس sourceTool) اللي فيها metafieldKey = 'custom.status_2_r_e' ومن غير newValue/workerTimestamp.
-- الترتيب: ١) انشر Bosta-Orders-Upload v2.34.3 (وExporter v6.1.0 لو هيتشغّل)  ٢) npx wrangler d1 time-travel info ecommoda-dev-logs
--          ٣) (أ)  ٤) (ب)  ٥) (ج) لازم 0.  idempotent (شرط metafieldKey LIKE 'custom.%').

-- (أ) عدّ المرشّحين
SELECT COUNT(*) AS candidates, SUM(value_after IS NULL) AS no_value_after
FROM logs WHERE tool='metafields_change' AND type='update'
  AND json_extract(extra,'$.sourceTool')='bosta_exchange_export' AND json_extract(extra,'$.metafieldKey') LIKE 'custom.%';

-- (ب) التصحيح
UPDATE logs
SET extra = json_set(extra,'$.metafieldKey',replace(json_extract(extra,'$.metafieldKey'),'custom.',''),'$.newValue',value_after,'$.workerTimestamp',timestamp)
WHERE tool='metafields_change' AND type='update'
  AND json_extract(extra,'$.sourceTool')='bosta_exchange_export'
  AND json_extract(extra,'$.metafieldKey') LIKE 'custom.%' AND value_after IS NOT NULL;

-- (ج) تحقق — لازم 0
SELECT COUNT(*) AS still_unfixed FROM logs WHERE tool='metafields_change' AND type='update'
  AND json_extract(extra,'$.sourceTool')='bosta_exchange_export'
  AND (json_extract(extra,'$.metafieldKey') LIKE 'custom.%' OR json_extract(extra,'$.newValue') IS NULL);
