import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/**
 * Tabla configuracion_negocio (una sola fila, id = 1).
 * synchronize: false -> se crea con backend/database/014_configuracion_negocio.sql
 */
@Entity({ name: 'configuracion_negocio', synchronize: false })
export class ConfiguracionNegocio {
  @PrimaryColumn({ type: 'smallint' })
  id: number;

  @Column({ name: 'nombre_negocio', type: 'varchar', length: 100 })
  nombre_negocio: string;

  @Column({ type: 'varchar', length: 30, nullable: true })
  nit: string | null;

  @Column({ type: 'varchar', length: 150, nullable: true })
  direccion: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  telefono: string | null;

  @Column({ name: 'numero_mesas', type: 'smallint' })
  numero_mesas: number;

  /** Hora de Colombia (0-23) del cierre automático de pedidos vencidos; null = desactivado (script 015) */
  @Column({ name: 'hora_cierre_automatico', type: 'smallint', nullable: true })
  hora_cierre_automatico: number | null;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizado_en: Date;
}
