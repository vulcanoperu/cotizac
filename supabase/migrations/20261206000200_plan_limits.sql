-- ════════════════════════════════════════════════════════════════════════
-- Cotiza — Nuevos precios y límites de los planes (pedido del dueño, 2026-12-06)
--
--   Básico       S/ 10 al mes ·  1 usuario  ·    50 clientes,    50 productos,    50 cotizaciones al mes
--   Profesional  S/ 20 al mes ·  2 usuarios ·   200 clientes,   200 productos,   200 cotizaciones al mes
--   Empresarial  S/ 50 al mes · 10 usuarios · 1 000 clientes, 1 000 productos, 1 000 cotizaciones al mes
--
-- El precio anual se mantiene en 10 veces el mensual (2 meses gratis).
-- Solo actualiza filas de `plans`: no borra datos. Si un negocio ya tuviera más
-- registros que el nuevo límite, conserva todo; solo no podrá crear más.
-- ════════════════════════════════════════════════════════════════════════

update public.plans
set monthly_price = 10.00, yearly_price = 100.00,
    max_users = 1, max_clients = 50, max_products = 50, max_quotes_per_month = 50
where code = 'basic';

update public.plans
set monthly_price = 20.00, yearly_price = 200.00,
    max_users = 2, max_clients = 200, max_products = 200, max_quotes_per_month = 200
where code = 'pro';

update public.plans
set monthly_price = 50.00, yearly_price = 500.00,
    max_users = 10, max_clients = 1000, max_products = 1000, max_quotes_per_month = 1000
where code = 'business';
