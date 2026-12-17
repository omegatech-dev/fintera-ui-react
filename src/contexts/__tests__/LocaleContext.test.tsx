
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { LocaleProvider, useLocale } from '../LocaleContext';
import AuthContext from '../AuthContext';
import type { AuthContextValue } from '../AuthContext';
import type { AuthUser } from '../../shared/auth/session';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { MockInstance } from 'vitest';
import { useGeneralSettings } from '../generalSettings';

vi.mock('../generalSettings', () => ({
  useGeneralSettings: vi.fn(),
}));

// Mock AuthContext
const mockAuthValue = (user: Partial<AuthUser> | null): AuthContextValue =>
  ({
    user,
    token: null,
    loading: false,
    error: null,
    impersonating: false,
    setUser: () => {},
    login: async () => ({ success: false }),
    logout: () => {},
    refresh: async () => false,
    impersonate: async () => ({ success: false }),
    stopImpersonating: async () => ({ success: false }),
  }) as unknown as AuthContextValue;

const MockAuthProvider = ({ children, user }: { children?: ReactNode; user: Partial<AuthUser> | null }) => (
  <AuthContext.Provider value={mockAuthValue(user)}>
    {children}
  </AuthContext.Provider>
);

const TestComponent = ({ fallbackKey }: { fallbackKey?: string }) => {
  const { t } = useLocale();
  return (
    <div>
      <div data-testid="simple">{t('common.save')}</div>
      <div data-testid="params">{t('payments.welcomeMessage', { name: 'Alice' })}</div>
      <div data-testid="fallback">{t('non.existent.key')}</div>
      {fallbackKey && <div data-testid="fallback-template">{t(fallbackKey, { name: 'Bob' })}</div>}
    </div>
  );
};

describe('LocaleContext', () => {
  let consoleWarnSpy: MockInstance<typeof console.warn>;

  beforeEach(() => {
    // Suppress console.warn for these tests since we're intentionally testing missing keys
    consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => { });
    window.localStorage.clear();
    vi.mocked(useGeneralSettings).mockReturnValue({
      settings: { default_locale: 'en' },
    } as ReturnType<typeof useGeneralSettings>);
  });

  afterEach(() => {
    consoleWarnSpy.mockRestore();
    cleanup();
  });

  it('provides translations and replaces parameters', async () => {
    render(
      <MockAuthProvider user={{ locale: 'en' }}>
        <LocaleProvider>
          <TestComponent />
        </LocaleProvider>
      </MockAuthProvider>
    );

    // en is loaded lazily, so the dictionary resolves a moment after mount.
    await waitFor(() => expect(screen.getByTestId('simple').textContent).toBe('Save'));
    expect(screen.getByTestId('params').textContent).toBe('Welcome Alice, here you can see your financial summary');
    expect(screen.getByTestId('fallback').textContent).toBe('non.existent.key');
  });

  it('returns key when translation is missing, without parameter replacement', () => {
    render(
      <MockAuthProvider user={{ locale: 'en' }}>
        <LocaleProvider>
          <TestComponent fallbackKey="Template {name}" />
        </LocaleProvider>
      </MockAuthProvider>
    );

    // As per current implementation, if key is missing, it returns the key as is, skipping parameter replacement.
    expect(screen.getByTestId('fallback-template').textContent).toBe('Template {name}');
  });

  it('uses the deployment default locale when the user has not chosen one', async () => {
    render(
      <MockAuthProvider user={null}>
        <LocaleProvider>
          <TestComponent />
        </LocaleProvider>
      </MockAuthProvider>
    );

    // The deployment default here is en, which is loaded lazily.
    await waitFor(() => expect(screen.getByTestId('simple').textContent).toBe('Save'));
  });

  it('keeps an explicit saved locale over the deployment default', () => {
    window.localStorage.setItem('userLocale', 'es');

    render(
      <MockAuthProvider user={null}>
        <LocaleProvider>
          <TestComponent />
        </LocaleProvider>
      </MockAuthProvider>
    );

    expect(screen.getByTestId('simple').textContent).toBe('Guardar');
  });

  it('ignores an inherited Object.prototype key stored as the locale', async () => {
    window.localStorage.setItem('userLocale', 'constructor');

    render(
      <MockAuthProvider user={null}>
        <LocaleProvider>
          <TestComponent />
        </LocaleProvider>
      </MockAuthProvider>
    );

    // Falls back to the deployment default (en), not the Object constructor.
    await waitFor(() => expect(screen.getByTestId('simple').textContent).toBe('Save'));
    expect(window.localStorage.getItem('userLocale')).toBe('constructor');
  });

  it('ignores an unsupported locale coming from the signed-in user', async () => {
    render(
      <MockAuthProvider user={{ locale: 'toString' }}>
        <LocaleProvider>
          <TestComponent />
        </LocaleProvider>
      </MockAuthProvider>
    );

    await waitFor(() => expect(screen.getByTestId('simple').textContent).toBe('Save'));
  });

  it('rejects setLocale with an inherited key', () => {
    const LocaleSetter = () => {
      const { locale, setLocale } = useLocale();
      return (
        <div>
          <div data-testid="locale">{locale}</div>
          <button onClick={() => setLocale('toString')}>bad</button>
        </div>
      );
    };

    render(
      <MockAuthProvider user={null}>
        <LocaleProvider>
          <LocaleSetter />
        </LocaleProvider>
      </MockAuthProvider>
    );

    screen.getByText('bad').click();

    expect(screen.getByTestId('locale').textContent).toBe('en');
    expect(window.localStorage.getItem('userLocale')).toBeNull();
  });

  it('persists an explicit locale selection', async () => {
    const LocaleSetter = () => {
      const { setLocale } = useLocale();
      return <button onClick={() => setLocale('es')}>switch</button>;
    };

    render(
      <MockAuthProvider user={null}>
        <LocaleProvider>
          <LocaleSetter />
        </LocaleProvider>
      </MockAuthProvider>
    );

    screen.getByText('switch').click();

    await waitFor(() =>
      expect(window.localStorage.getItem('userLocale')).toBe('es')
    );
  });
});
