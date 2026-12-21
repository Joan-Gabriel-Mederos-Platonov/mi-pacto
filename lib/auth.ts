import type { AuthError } from '@supabase/supabase-js'

export const invalidLink =
  'El enlace no es válido o ha caducado. Solicita uno nuevo desde «Olvidé mi contraseña».'
export const existingAccount =
  'Este correo ya está registrado. Inicia sesión o usa «Olvidé mi contraseña».'
export const connectionError = 'No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo.'
export const minLength = 6

export function passwordError(password: string, confirmation: FormDataEntryValue | null) {
  if (password.length < minLength) return `Usa al menos ${minLength} caracteres para la contraseña.`
  if (password !== confirmation) return 'Las contraseñas no coinciden.'
  return ''
}

export function authError({ code, status, message }: AuthError) {
  switch (code) {
    case 'invalid_credentials':
      return 'El correo o la contraseña son incorrectos.'
    case 'email_not_confirmed':
      return 'Confirma tu correo antes de iniciar sesión. Revisa también la carpeta de spam.'
    case 'email_exists':
    case 'user_already_exists':
      return existingAccount
    case 'email_address_invalid':
      return 'Introduce un correo electrónico válido.'
    case 'over_email_send_rate_limit':
      return 'Se ha alcanzado el límite de correos. Espera antes de solicitar otro enlace.'
    case 'over_request_rate_limit':
      return 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.'
    case 'weak_password':
      return 'Elige una contraseña más segura. Prueba con más caracteres, números y símbolos.'
    case 'same_password':
      return 'La nueva contraseña debe ser diferente de la anterior.'
    case 'signup_disabled':
      return 'El registro de cuentas está desactivado.'
    case 'session_expired':
    case 'session_not_found':
    case 'otp_expired':
    case 'bad_jwt':
      return invalidLink
  }
  if (status === 429) return 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.'
  if (/already registered/i.test(message)) return existingAccount
  if (status === 0) return connectionError
  return 'No se pudo completar la solicitud. Inténtalo de nuevo.'
}
