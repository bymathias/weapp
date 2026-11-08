-- Material vendor SKU: the vendor part number of each material, which is the
-- key a WeCPQ quote line SKU maps to (quote SKU -> materials.vendor_sku ->
-- material_code; no match = non-stocked line kept as text on the SO).
-- Additive/incremental — run against an existing database, does not drop
-- or recreate any table. schema.sql already has this column (NOT NULL
-- UNIQUE) for fresh installs; this file is for applying the same change to
-- a live DB (SQLite cannot add a NOT NULL column without a default, so the
-- uniqueness is enforced by the index below instead).

ALTER TABLE materials ADD COLUMN vendor_sku TEXT;

-- Backfill the existing seeded materials so demo data stays consistent with
-- seed.sql without a full reseed.
UPDATE materials SET vendor_sku = 'FG-100F' WHERE material_code = 'MAT-0001';
UPDATE materials SET vendor_sku = 'C9300-24T' WHERE material_code = 'MAT-0002';
UPDATE materials SET vendor_sku = 'PA-440' WHERE material_code = 'MAT-0003';
UPDATE materials SET vendor_sku = 'CP-QS1590' WHERE material_code = 'MAT-0004';
UPDATE materials SET vendor_sku = 'CS-FAL-XDR' WHERE material_code = 'MAT-0005';
UPDATE materials SET vendor_sku = 'M365-E5-ANN' WHERE material_code = 'MAT-0006';
UPDATE materials SET vendor_sku = 'VBR-ENT-PLUS' WHERE material_code = 'MAT-0007';
UPDATE materials SET vendor_sku = 'ZIA-BIZ-ANN' WHERE material_code = 'MAT-0008';
UPDATE materials SET vendor_sku = 'MX85-HW' WHERE material_code = 'MAT-0009';
UPDATE materials SET vendor_sku = 'FAZ-200G' WHERE material_code = 'MAT-0010';
UPDATE materials SET vendor_sku = 'PA-850' WHERE material_code = 'MAT-0011';
UPDATE materials SET vendor_sku = 'CP-HARM-EP' WHERE material_code = 'MAT-0012';
UPDATE materials SET vendor_sku = 'CS-FAL-COMPLETE' WHERE material_code = 'MAT-0013';
UPDATE materials SET vendor_sku = 'MDE-P2' WHERE material_code = 'MAT-0014';
UPDATE materials SET vendor_sku = 'VONE-SKT' WHERE material_code = 'MAT-0015';
UPDATE materials SET vendor_sku = 'ZPA-BIZ-ANN' WHERE material_code = 'MAT-0016';
UPDATE materials SET vendor_sku = 'FS-448E-FPOE' WHERE material_code = 'MAT-0017';
UPDATE materials SET vendor_sku = 'FCT-EMS-EP' WHERE material_code = 'MAT-0018';
UPDATE materials SET vendor_sku = 'FML-200F' WHERE material_code = 'MAT-0019';
UPDATE materials SET vendor_sku = 'ISE-BASE-LIC' WHERE material_code = 'MAT-0020';
UPDATE materials SET vendor_sku = 'UMB-DNS-ANN' WHERE material_code = 'MAT-0021';
UPDATE materials SET vendor_sku = 'DUO-MFA-ANN' WHERE material_code = 'MAT-0022';
UPDATE materials SET vendor_sku = 'PRISMA-ACC-ANN' WHERE material_code = 'MAT-0023';
UPDATE materials SET vendor_sku = 'CORTEX-XDR-PRO' WHERE material_code = 'MAT-0024';
UPDATE materials SET vendor_sku = 'GP-SUB-ANN' WHERE material_code = 'MAT-0025';
UPDATE materials SET vendor_sku = 'CP-CG-NETSEC' WHERE material_code = 'MAT-0026';
UPDATE materials SET vendor_sku = 'CP-HARM-EMAIL' WHERE material_code = 'MAT-0027';
UPDATE materials SET vendor_sku = 'CP-MAESTRO-ORCH' WHERE material_code = 'MAT-0028';
UPDATE materials SET vendor_sku = 'CS-FAL-PREV' WHERE material_code = 'MAT-0029';
UPDATE materials SET vendor_sku = 'CS-FAL-ITP' WHERE material_code = 'MAT-0030';
UPDATE materials SET vendor_sku = 'CS-FAL-CLOUD' WHERE material_code = 'MAT-0031';
UPDATE materials SET vendor_sku = 'SENTINEL-GB' WHERE material_code = 'MAT-0032';
UPDATE materials SET vendor_sku = 'ENTRA-P2' WHERE material_code = 'MAT-0033';
UPDATE materials SET vendor_sku = 'INTUNE-USR' WHERE material_code = 'MAT-0034';
UPDATE materials SET vendor_sku = 'VBO-M365' WHERE material_code = 'MAT-0035';
UPDATE materials SET vendor_sku = 'VRO-SKT' WHERE material_code = 'MAT-0036';
UPDATE materials SET vendor_sku = 'VCDP-VM' WHERE material_code = 'MAT-0037';
UPDATE materials SET vendor_sku = 'ZDX-ANN' WHERE material_code = 'MAT-0038';
UPDATE materials SET vendor_sku = 'ZCP-WKLD' WHERE material_code = 'MAT-0039';
UPDATE materials SET vendor_sku = 'ZDEC-ANN' WHERE material_code = 'MAT-0040';

CREATE UNIQUE INDEX IF NOT EXISTS idx_materials_vendor_sku ON materials(vendor_sku);

-- Near-twin descriptions aligned with the WeCPQ quote wording so the mapped
-- quote line and material read the same.
UPDATE materials SET description = 'CrowdStrike Falcon Insight XDR (annual, per endpoint)' WHERE material_code = 'MAT-0005';
UPDATE materials SET description = 'CrowdStrike Falcon Complete (per endpoint, annual)' WHERE material_code = 'MAT-0013';
UPDATE materials SET description = 'Microsoft Defender for Endpoint P2' WHERE material_code = 'MAT-0014';
