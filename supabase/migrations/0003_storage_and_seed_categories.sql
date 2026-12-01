-- ============================================================================
-- H22RG Intelligence — Migration 0003: Storage Buckets, Storage RLS & Core Categories
-- Idempotent creation of public-editorial and private-drafts storage buckets
-- plus the 8 core editorial categories in English, French, and Arabic.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Supabase Storage Buckets
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'public-editorial',
    'public-editorial',
    true,
    10485760,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
  ),
  (
    'private-drafts',
    'private-drafts',
    false,
    10485760,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage Object RLS Policies (idempotent & path-traversal guarded)
DROP POLICY IF EXISTS storage_public_editorial_read ON storage.objects;
CREATE POLICY storage_public_editorial_read ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'public-editorial');

DROP POLICY IF EXISTS storage_public_editorial_write ON storage.objects;
CREATE POLICY storage_public_editorial_write ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'public-editorial'
    AND name NOT LIKE '%..%'
    AND name !~ '^[/\\]'
    AND public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[])
  );

DROP POLICY IF EXISTS storage_public_editorial_delete ON storage.objects;
CREATE POLICY storage_public_editorial_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'public-editorial'
    AND public.has_any_role(ARRAY['owner', 'admin']::public.app_role[])
  );

DROP POLICY IF EXISTS storage_private_drafts_read ON storage.objects;
CREATE POLICY storage_private_drafts_read ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'private-drafts'
    AND (
      owner = auth.uid()
      OR public.has_any_role(ARRAY['owner', 'admin', 'editor', 'reviewer']::public.app_role[])
    )
  );

DROP POLICY IF EXISTS storage_private_drafts_insert ON storage.objects;
CREATE POLICY storage_private_drafts_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'private-drafts'
    AND name NOT LIKE '%..%'
    AND name !~ '^[/\\]'
    AND owner = auth.uid()
    AND public.has_any_role(ARRAY['owner', 'admin', 'editor', 'author']::public.app_role[])
  );

DROP POLICY IF EXISTS storage_private_drafts_delete ON storage.objects;
CREATE POLICY storage_private_drafts_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'private-drafts'
    AND (
      owner = auth.uid()
      OR public.has_any_role(ARRAY['owner', 'admin']::public.app_role[])
    )
  );

-- ----------------------------------------------------------------------------
-- 2. Seed Core 8 Knowledge Categories (Non-destructive ON CONFLICT DO NOTHING)
-- ----------------------------------------------------------------------------
INSERT INTO public.categories (slug, sort_order, is_active)
VALUES
  ('markets-finance', 1, true),
  ('business-entrepreneurship', 2, true),
  ('technology-ai', 3, true),
  ('digital-economy', 4, true),
  ('offline-business', 5, true),
  ('education-careers', 6, true),
  ('global-affairs', 7, true),
  ('guides-resources', 8, true)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.category_translations (category_id, lang, name, description)
SELECT c.id, v.lang::public.app_lang, v.name, v.description
FROM public.categories c
JOIN (
  VALUES
    ('markets-finance', 'en', 'Markets & Finance', 'Financial education, market structure, risk management, and macroeconomic indicators.'),
    ('markets-finance', 'fr', 'Marchés & Finance', 'Éducation financière, structure des marchés, gestion des risques et indicateurs macroéconomiques.'),
    ('markets-finance', 'ar', 'الأسواق والمالية', 'التثقيف المالي، بنية الأسواق، إدارة المخاطر، والمؤشرات الاقتصادية الكلية.'),
    ('business-entrepreneurship', 'en', 'Business & Entrepreneurship', 'Starting and managing enterprises, operational models, and structured case studies.'),
    ('business-entrepreneurship', 'fr', 'Entreprise & Entrepreneuriat', 'Création et gestion d’entreprise, modèles économiques et études de cas structurées.'),
    ('business-entrepreneurship', 'ar', 'الأعمال وريادة الأعمال', 'تأسيس وإدارة الشركات، نماذج الأعمال، ودراسات الحالة العملية.'),
    ('technology-ai', 'en', 'Technology & AI', 'Practical software tools, digital transformation, and foundational cybersecurity awareness.'),
    ('technology-ai', 'fr', 'Technologie & IA', 'Outils logiciels pratiques, transformation numérique et sensibilisation à la cybersécurité.'),
    ('technology-ai', 'ar', 'التكنولوجيا والذكاء الاصطناعي', 'الأدوات البرمجية العملية، التحول الرقمي، والوعي بالأمن السيبراني.'),
    ('digital-economy', 'en', 'Digital Economy & Online Income', 'Freelancing frameworks, digital services, e-commerce operations, and online business fundamentals.'),
    ('digital-economy', 'fr', 'Économie Numérique & Revenus en Ligne', 'Travail indépendant, services numériques, commerce électronique et fondamentaux en ligne.'),
    ('digital-economy', 'ar', 'الاقتصاد الرقمي والدخل عبر الإنترنت', 'العمل الحر، الخدمات الرقمية، التجارة الإلكترونية، وأساسيات المشاريع الرقمية.'),
    ('offline-business', 'en', 'Offline Business', 'Traditional trade models, local and international operational opportunities, and field guides.'),
    ('offline-business', 'fr', 'Commerce Traditionnel', 'Modèles commerciaux traditionnels, opportunités locales et internationales, guides pratiques.'),
    ('offline-business', 'ar', 'الأعمال التقليدية والميدانية', 'نماذج التجارة التقليدية، الفرص المحلية والدولية، والأدلة الميدانية العملية.'),
    ('education-careers', 'en', 'Education & Careers', 'Professional skill development, structured learning pathways, and practical career guidance.'),
    ('education-careers', 'fr', 'Éducation & Carrières', 'Développement des compétences, ressources d’apprentissage et orientation professionnelle.'),
    ('education-careers', 'ar', 'التعليم والمسار المهني', 'تطوير المهارات المهنية، مصادر التعلم المنهجي، والتوجيه الوظيفي العملي.'),
    ('global-affairs', 'en', 'Global Affairs', 'International relations, geopolitics, economic policy shifts, and major global developments.'),
    ('global-affairs', 'fr', 'Affaires Mondiales', 'Relations internationales, géopolitique, politiques économiques et évolutions mondiales majeures.'),
    ('global-affairs', 'ar', 'الشؤون الدولية', 'العلاقات الدولية، الجغرافيا السياسية، السياسات الاقتصادية، والتحولات العالمية الكبرى.'),
    ('guides-resources', 'en', 'Guides & Resources', 'Step-by-step tutorials, research briefings, curated reference tools, and educational handbooks.'),
    ('guides-resources', 'fr', 'Guides & Ressources', 'Tutoriels détaillés, rapports de recherche, outils utiles et manuels de référence.'),
    ('guides-resources', 'ar', 'الأدلة والمراجع', 'شروحات خطوة بخطوة، تقارير بحثية، أدوات مساعدة، ومراجع تعليمية موثوقة.')
) AS v(slug, lang, name, description)
ON c.slug = v.slug
ON CONFLICT (category_id, lang) DO NOTHING;
