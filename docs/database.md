# Modelo de datos (Fase 3 — implementado)

**Fuente de verdad:** `supabase/migrations/`. Este documento resume. Diferencias con la propuesta original:
- `profiles.onboarded_at`: marca el fin de la configuración inicial.
- `quotations.client_name` y columnas generadas `search_text` en clientes, productos y cotizaciones: búsqueda sin tildes.
- `invitations` es una lista de correos con `plan_code`, `trial_days` y `expires_at`, sin token (D-12).
- `subscriptions` tiene una fila por empresa.
- `payments` y `admin_audit_log` se crearán con el panel `/admin` (Fase 6).
- Pruebas: `tests/db/*.test.ts` (PGlite).

PostgreSQL (Supabase), multiempresa en una sola base de datos. Todas las tablas comerciales llevan `company_id`; RLS activado en todas las tablas expuestas. Identificadores `uuid` (`gen_random_uuid()`), `created_at`/`updated_at timestamptz`, archivado lógico (`archived_at`). Importes `numeric(14,2)`, precios `numeric(14,4)`, cantidades `numeric(14,3)`.

## Tablas

| Tabla | Campos principales | Notas |
|---|---|---|
| `profiles` | `id` (= auth.users.id), `full_name`, `is_platform_admin` | `is_platform_admin` solo modificable por service role/RPC de admin |
| `companies` | `trade_name`, `legal_name`, `ruc`, `address`, `phone`, `email`, `logo_path`, `bank_info`, `brand_color` | `brand_color text not null default 'violet' check (brand_color in ('violet','blue','green','amber','red','slate'))`; se copia en `quotations.snapshot` al emitir |
| `company_members` | `company_id`, `user_id`, `role` (`owner`/`member`) | PK (company_id, user_id). Base de todas las políticas |
| `company_settings` | `company_id` PK, `default_currency`, `tax_rate numeric(5,2)`, `tax_mode`, `number_prefix`, `validity_days`, `default_terms`, `payment_method`, `default_notes` | Separada para no mezclar con identidad |
| `plans` | `code` (`basic`/`pro`/`business`), `name`, `monthly_price`, `yearly_price`, `max_users`, `max_clients`, `max_products`, `max_quotes_per_month`, `features jsonb`, `is_available` | Editable solo por admin |
| `subscriptions` | `company_id`, `plan_id`, `status` (`trial`/`active`/`expired`/`suspended`/`cancelled`), `current_period_start`, `current_period_end` | Sin políticas de escritura para usuarios |
| `payments` | `company_id`, `subscription_id`, `amount`, `currency`, `method` (`yape`/`transfer`/`mercadopago`), `reference`, `status` (`pending`/`approved`/`rejected`), `approved_by`, `approved_at` | Solo admin aprueba |
| `clients` | `company_id`, `kind`, `name`, `document_number`, `phone`, `email`, `address`, `contact_name`, `notes`, `archived_at` | Índices: (company_id, archived_at, name), trigram en name para búsqueda |
| `products` | `company_id`, `kind`, `name`, `code`, `description`, `unit`, `unit_price`, `currency`, `category_id`, `category`, `archived_at` | Unidades personalizadas = texto libre (sin tabla extra). `category` = ruta legible ("Impresos › Tarjetas") calculada por trigger desde `category_id`; el cliente no puede escribirla |
| `product_categories` | `company_id`, `parent_id`, `name` | Dos niveles (trigger `category_depth`). Nombre único entre hermanas sin mayúsculas ni tildes. Borrar una categoría borra sus subcategorías; los productos quedan con `category_id = null` (`on delete set null (category_id)`). Migración `20261206000400` |
| `quotations` | `company_id`, `client_id`, `number`, `status`, `currency`, `tax_mode`, `tax_rate`, `global_discount_type`, `global_discount_value`, `items_total`, `global_discount`, `subtotal`, `tax`, `total`, `issue_date`, `valid_until`, `terms`, `payment_method`, `notes`, `snapshot jsonb`, `template_version`, `issued_at`, `duplicated_from` | UNIQUE (company_id, number) donde number no es nulo. `number_seq` = correlativo numérico (único por empresa). `archived_at` = archivada (nunca un borrador) |
| `quotation_items` | `quotation_id`, `company_id`, `position`, `product_id`, `name`, `description`, `unit`, `quantity`, `unit_price`, `discount_type`, `discount_value`, `line_gross`, `line_discount`, `line_total` | Copia de nombre y precio: los cambios del catálogo no afectan el histórico |

### Tablas auxiliares justificadas

| Tabla | Por qué |
|---|---|
| `quotation_counters` (`company_id` PK, `next_number`) | Numeración segura con `UPDATE … RETURNING` dentro de la transacción (bloqueo de fila), sin `count(*)` |
| `quotation_status_history` (`quotation_id`, `status`, `changed_by`, `changed_at`) | Historial de estados |
| `usage_counters` (`company_id`, `period` date (1.er día del mes en Lima), `quotes_issued`) | Consumo mensual que **no** se restaura al archivar/eliminar |
| `invitations` (`email`, `token_hash`, `company_id` nullable, `expires_at`, `used_at`, `created_by`) | Registro solo por invitación en la beta |
| `admin_audit_log` (`actor_id`, `action`, `target_table`, `target_id`, `payload jsonb`, `created_at`) | Auditoría de acciones sensibles |

## Integridad entre empresas

Claves foráneas compuestas para impedir relaciones cruzadas:

```sql
alter table clients add unique (id, company_id);
alter table quotations add constraint quotations_client_same_company
  foreign key (client_id, company_id) references clients (id, company_id);
-- igual para quotation_items → quotations y quotation_items → products
```

## Estados de cotización

`draft` → (emitir) `issued` → `sent` → `accepted` | `rejected` | `expired`. Un borrador no tiene número ni consume plan. Una emitida solo cambia por RPC: `update_issued_quotation` (conserva el número, recalcula, renueva `snapshot`, vuelve a `issued`, historial `edited`) y `delete_quotation` (ajusta `quotation_counters.next_number` al correlativo más alto que quede + 1; no devuelve cupo). Migración `20261206000500` (roadmap D-21). Desde `20261206000600` (D-23): `delete_quotation` solo acepta borradores y emitidas nunca enviadas (`private.quotation_is_deletable`); las demás se archivan con `set_quotation_archived` (`archived_at`). Una archivada no se modifica (trigger `quotations_archive_rules`) hasta restaurarla. Desde `20261206000700` (D-25): `quotation_counters.start_number` = número inicial elegido en Configuración (`set_quotation_start_number`, nunca menor que la emitida más alta + 1); `delete_quotation` no baja la numeración por debajo de él; `get_quotation_numbering` devuelve próximo, inicial y mínimo.

## RPC críticas (SECURITY DEFINER, `set search_path = ''`, `revoke execute from public`)

- `issue_quotation(payload jsonb) returns quotations` — en **una** transacción: verifica membresía, suscripción vigente y límite mensual (`usage_counters`, período en `America/Lima`), recalcula importes con `numeric` (mismas reglas que `money.ts`), toma el número de `quotation_counters` con bloqueo de fila, guarda cabecera + ítems + `snapshot` + historial + consumo. Si algo falla, nada queda guardado.
- `save_quotation_draft(payload jsonb)` — recalcula y guarda borrador (sin número, sin consumo).
- `change_quotation_status(id, status)` — valida transición y registra historial.
- `duplicate_quotation(id)` — crea un borrador nuevo.
- `dashboard_summary(period)` — agregados en PostgreSQL, separados por moneda.
- Admin: `admin_register_payment`, `admin_approve_payment`, `admin_set_subscription`, `admin_update_plan`, `admin_create_invitation` (cada una escribe en `admin_audit_log`).

Los límites de clientes/productos se validan con triggers `BEFORE INSERT` (no solo en el frontend).

## Datos iniciales

Los 3 planes se insertan en la migración inicial; sus precios y límites vigentes los fija `20261206000200_plan_limits.sql` (roadmap D-18). No hay datos de demostración: se eliminaron con la conexión a Supabase.
