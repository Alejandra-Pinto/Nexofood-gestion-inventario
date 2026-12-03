-- ============================================================================
-- 015 · Hora del cierre automático de pedidos vencidos (pantalla "Configuración")
-- ----------------------------------------------------------------------------
-- Hora de Colombia (0 a 23) desde la que el sistema anula los pedidos que
-- quedaron abiertos de días anteriores. NULL = cierre automático desactivado.
-- Se puede ejecutar varias veces. En Supabase: SQL Editor -> pegar -> Run.
-- ============================================================================
ALTER TABLE configuracion_negocio
  ADD COLUMN IF NOT EXISTS hora_cierre_automatico SMALLINT DEFAULT 12;

ALTER TABLE configuracion_negocio DROP CONSTRAINT IF EXISTS ck_hora_cierre_automatico;
ALTER TABLE configuracion_negocio
  ADD CONSTRAINT ck_hora_cierre_automatico
  CHECK (hora_cierre_automatico IS NULL OR hora_cierre_automatico BETWEEN 0 AND 23);
