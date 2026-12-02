-- 019: kaynak kataloğu tohumu — her sınav için soru bankası ve deneme var, öğrenci okur, tekrar çalıştırma kopya üretmez.
\set QUIET on
set client_min_messages = notice;

do $$
declare v_s uuid; n int;
begin
  v_s := tests.create_user('rs-s@test', '{"role":"student","track":"YKS"}');
  perform tests.login(v_s);
  perform tests.ok((select count(*) from public.resources where exam = 'YKS' and type = 'soru bankası') >= 30, 'YKS soru bankaları');
  perform tests.ok((select count(*) from public.resources where exam = 'YKS' and type = 'deneme' and subject = 'Genel') >= 6, 'YKS genel denemeler');
  perform tests.ok((select count(*) from public.resources where exam = 'YKS' and type = 'deneme' and subject <> 'Genel') >= 8, 'YKS branş denemeleri');
  perform tests.ok((select count(*) from public.resources where exam = 'LGS' and type = 'soru bankası') >= 10, 'LGS soru bankaları');
  perform tests.ok((select count(*) from public.resources where exam = 'LGS' and type = 'deneme' and subject = 'Genel') >= 3, 'LGS genel denemeler');
  perform tests.ok(not exists (select 1 from public.resources where url !~ '^https://'), 'every item cites its source page');
  perform tests.logout();
  select count(*) into n from public.resources;
  -- migration run.sh içinde iki kez çalıştı; kopya olmamalı
  perform tests.eq((select count(*)::int from (select exam, subject, type, title from public.resources group by 1,2,3,4 having count(*) > 1) d), 0, 'no duplicates after re-run');
end $$;
