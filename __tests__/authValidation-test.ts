import {
  normalizeEmail,
  validateLoginForm,
  validateRegistrationForm,
} from '@/utils/auth';

describe('auth form validation', () => {
  test('normalizes email and accepts valid login input', () => {
    expect(normalizeEmail('  USER@Example.COM ')).toBe('user@example.com');
    expect(validateLoginForm('user@example.com', 'secret')).toEqual({});
  });

  test('rejects malformed email and empty password', () => {
    expect(validateLoginForm('not-an-email', '')).toEqual({
      email: 'Masukkan alamat email yang valid.',
      password: 'Password wajib diisi.',
    });
  });

  test('requires a name and a password of at least eight characters', () => {
    expect(validateRegistrationForm('A', 'user@example.com', 'short')).toEqual({
      name: 'Nama wajib diisi, minimal 2 karakter.',
      password: 'Password minimal 8 karakter.',
    });
  });
});
