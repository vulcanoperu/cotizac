-- ════════════════════════════════════════════════════════════════════════
-- Cotiza — Plan Profesional: 5 usuarios (corrección del dueño, 2026-12-06)
--
--   Básico       S/ 10 al mes ·  1 usuario  ·    50 clientes, productos y cotizaciones al mes
--   Profesional  S/ 20 al mes ·  5 usuarios ·   200 clientes, productos y cotizaciones al mes
--   Empresarial  S/ 50 al mes · 10 usuarios · 1 000 clientes, productos y cotizaciones al mes
--
-- Solo cambia una fila de `plans`. No borra datos.
-- ════════════════════════════════════════════════════════════════════════

update public.plans set max_users = 5 where code = 'pro';
