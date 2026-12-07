export interface AuthFormErrors {
  name?: string;
  email?: string;
  password?: string;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateLoginForm(
  email: string,
  password: string
): AuthFormErrors {
  const errors: AuthFormErrors = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email))) {
    errors.email = 'Masukkan alamat email yang valid.';
  }
  if (!password) {
    errors.password = 'Password wajib diisi.';
  }
  return errors;
}

export function validateRegistrationForm(
  name: string,
  email: string,
  password: string
): AuthFormErrors {
  const errors = validateLoginForm(email, password);
  if (name.trim().length < 2) {
    errors.name = 'Nama wajib diisi, minimal 2 karakter.';
  }
  if (password.length < 8) {
    errors.password = 'Password minimal 8 karakter.';
  }
  return errors;
}
