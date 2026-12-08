-- ════════════════════════════════════════════════════════════════════════
-- Cotiza — Storage: logotipos (bucket PRIVADO)
--
-- Ruta: {company_id}/{uuid}.{png|jpg}. Cada logotipo subido es un archivo nuevo
-- y nunca se reemplaza ni se borra desde el cliente: las cotizaciones emitidas
-- guardan la ruta del logotipo vigente al emitir (copia histórica).
-- ════════════════════════════════════════════════════════════════════════

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', false, 1048576, array['image/png', 'image/jpeg'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy logos_read_members on storage.objects
  for select to authenticated
  using (bucket_id = 'logos' and (select private.is_member_text((storage.foldername(name))[1])));

create policy logos_upload_members on storage.objects
  for insert to authenticated
  with check (bucket_id = 'logos' and (select private.is_member_text((storage.foldername(name))[1])));

-- Sin políticas de UPDATE ni DELETE: los logotipos son inmutables desde el cliente.
