-- ============================================================================
-- 013 · Configuración del negocio (pantalla "Configuración" del Administrador)
-- ----------------------------------------------------------------------------
-- Una sola fila (id = 1) con los datos del negocio y el número de mesas.
-- Se puede ejecutar varias veces sin problema (IF NOT EXISTS / ON CONFLICT).
-- En Supabase: SQL Editor -> pegar este archivo -> Run.
-- ============================================================================
CREATE TABLE IF NOT EXISTS configuracion_negocio (
    id              SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    nombre_negocio  VARCHAR(100) NOT NULL DEFAULT 'Chori Company',
    nit             VARCHAR(30),
    direccion       VARCHAR(150),
    telefono        VARCHAR(30),
    numero_mesas    SMALLINT NOT NULL DEFAULT 8 CHECK (numero_mesas BETWEEN 1 AND 50),
    actualizado_en  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO configuracion_negocio (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- Las mesas ya no están fijas en 8: el límite real lo pone la configuración (máximo 50)
ALTER TABLE pedidos DROP CONSTRAINT IF EXISTS ck_pedido_mesa;
ALTER TABLE pedidos
  ADD CONSTRAINT ck_pedido_mesa CHECK (numero_mesa IS NULL OR numero_mesa BETWEEN 1 AND 50);
