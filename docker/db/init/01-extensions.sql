-- Script khoi tao PostgreSQL (chay 1 lan khi volume db con trong)
-- Bat extension unaccent de tim kiem khong dau (tieng Viet).

CREATE EXTENSION IF NOT EXISTS unaccent;

-- unaccent() goc la STABLE nen khong dung duoc trong index.
-- Ham bao immutable duoi day cho phep tao index Gin/btree tren bieu thuc.
CREATE OR REPLACE FUNCTION public.f_unaccent(text)
RETURNS text
LANGUAGE sql
IMMUTABLE PARALLEL SAFE STRICT AS
$func$
  SELECT public.unaccent('public.unaccent', $1)
$func$;

COMMENT ON FUNCTION public.f_unaccent(text) IS 'unaccent() immutable wrapper dung cho index tim kiem khong dau';
