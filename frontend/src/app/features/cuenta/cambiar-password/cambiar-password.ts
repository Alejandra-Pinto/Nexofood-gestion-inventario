/**
 * Componente: CambiarPassword  (ruta /cambiar-contrasena)
 * ------------------------------------------------------------------
 * Cualquier usuario en sesión (Administrador, Cajero o Mesero) cambia
 * su propia contraseña con PATCH /auth/password.
 *
 * Reglas (las mismas que valida el backend):
 *  - se pide la contraseña actual
 *  - la nueva: mínimo 8 caracteres, con al menos una letra y un número
 *  - la nueva debe ser diferente a la actual y coincidir con la confirmación
 */
import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';

/** Al menos una letra y un número */
export const PATRON_PASSWORD = /^(?=.*[A-Za-zÁÉÍÓÚÑáéíóúñ])(?=.*\d).+$/;

function validarPasswords(grupo: AbstractControl): ValidationErrors | null {
  const actual = grupo.get('actual')?.value;
  const nueva = grupo.get('nueva')?.value;
  const confirmar = grupo.get('confirmar')?.value;
  const errores: ValidationErrors = {};
  if (nueva && confirmar && nueva !== confirmar) errores['noCoincide'] = true;
  if (actual && nueva && actual === nueva) errores['igualActual'] = true;
  return Object.keys(errores).length ? errores : null;
}

@Component({
  selector: 'app-cambiar-password',
  imports: [ReactiveFormsModule],
  templateUrl: './cambiar-password.html',
  styleUrl: './cambiar-password.scss',
})
export class CambiarPassword {
  private auth = inject(AuthService);
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);

  protected readonly usuario = this.auth.usuarioActual;
  protected guardando = signal(false);
  protected error = signal<string | null>(null);
  protected exito = signal(false);
  protected mostrar = signal(false);

  protected form = this.fb.nonNullable.group(
    {
      actual: ['', Validators.required],
      nueva: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72), Validators.pattern(PATRON_PASSWORD)]],
      confirmar: ['', Validators.required],
    },
    { validators: validarPasswords },
  );

  protected invalido(campo: 'actual' | 'nueva' | 'confirmar'): boolean {
    const c = this.form.controls[campo];
    return c.invalid && (c.touched || c.dirty);
  }

  protected errorGrupo(clave: 'noCoincide' | 'igualActual'): boolean {
    const tocado = this.form.controls.nueva.touched || this.form.controls.confirmar.touched;
    return !!this.form.errors?.[clave] && tocado;
  }

  guardar(): void {
    if (this.guardando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { actual, nueva } = this.form.getRawValue();
    this.guardando.set(true);
    this.error.set(null);
    this.exito.set(false);
    this.auth.cambiarPassword(actual, nueva).subscribe({
      next: () => {
        this.guardando.set(false);
        this.exito.set(true);
        this.form.reset();
        this.toast.exito('Contraseña actualizada');
      },
      error: (e: HttpErrorResponse) => {
        this.guardando.set(false);
        const msg = e.error?.message;
        this.error.set(
          Array.isArray(msg) ? msg.join('. ') : (msg ?? 'No se pudo cambiar la contraseña. Intenta de nuevo.'),
        );
      },
    });
  }
}
