-- Imagen opcional de cada ítem (URL https). Ejecutar también en Supabase.
ALTER TABLE item_inventario ADD COLUMN IF NOT EXISTS imagen_url VARCHAR(500);
