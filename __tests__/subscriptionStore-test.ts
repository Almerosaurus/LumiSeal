import {
  FREE_MAX_PDFS_PER_SESSION,
  FREE_MONTHLY_SESSION_LIMIT,
  PRO_MAX_PDFS_PER_SESSION,
} from '@/data/subscriptionPlans';
import {
  canAttachMorePdfs,
  createDefaultFreeSubscription,
  getMaxPdfCount,
  getRemainingFreeSessions,
  isPersonaUnlocked,
  isSubscriptionPro,
  useSubscriptionStore,
} from '@/store/useSubscriptionStore';

describe('useSubscriptionStore & entitlement helpers', () => {
  beforeEach(() => {
    useSubscriptionStore.getState().resetSubscription();
  });

  test('defaults to free tier with expected limits', () => {
    const sub = useSubscriptionStore.getState().subscription;
    expect(sub.tier).toBe('free');
    expect(isSubscriptionPro(sub)).toBe(false);
    expect(getRemainingFreeSessions(2, sub)).toBe(
      FREE_MONTHLY_SESSION_LIMIT - 2
    );
    expect(getRemainingFreeSessions(10, sub)).toBe(0);
    expect(getMaxPdfCount(sub)).toBe(FREE_MAX_PDFS_PER_SESSION);
    expect(canAttachMorePdfs(0, sub)).toBe(true);
    expect(canAttachMorePdfs(1, sub)).toBe(false);
    expect(isPersonaUnlocked('curious', sub)).toBe(true);
    expect(isPersonaUnlocked('socratic', sub)).toBe(false);
    expect(isPersonaUnlocked('supportive', sub)).toBe(false);
    expect(isPersonaUnlocked('exam-prep', sub)).toBe(false);
  });

  test('activates prototype yearly plan and unlocks all Pro perks', () => {
    useSubscriptionStore.getState().bindUser('user-1');
    const invoice = useSubscriptionStore
      .getState()
      .activatePrototypePlan('pro_yearly', 'qris');

    expect(invoice.status).toBe('paid');
    expect(invoice.amountIdr).toBe(249000);
    expect(invoice.paymentMethod).toBe('qris');
    expect(invoice.referenceCode).toMatch(/^LUMI-/);

    const state = useSubscriptionStore.getState();
    expect(isSubscriptionPro(state.subscription)).toBe(true);
    expect(state.subscription.planId).toBe('pro_yearly');
    expect(state.subscription.status).toBe('active');
    expect(state.invoices).toHaveLength(1);

    expect(getRemainingFreeSessions(99, state.subscription)).toBeNull();
    expect(getMaxPdfCount(state.subscription)).toBe(PRO_MAX_PDFS_PER_SESSION);
    expect(canAttachMorePdfs(5, state.subscription)).toBe(true);
    expect(isPersonaUnlocked('socratic', state.subscription)).toBe(true);
    expect(isPersonaUnlocked('exam-prep', state.subscription)).toBe(true);
  });

  test('records failed payment without upgrading tier', () => {
    const invoice = useSubscriptionStore
      .getState()
      .recordFailedAttempt('pro_monthly', 'ewallet_gopay');

    expect(invoice.status).toBe('failed');
    expect(invoice.paidAt).toBeNull();
    const state = useSubscriptionStore.getState();
    expect(isSubscriptionPro(state.subscription)).toBe(false);
    expect(state.invoices).toHaveLength(1);
  });

  test('handles cancellation, reactivation, expiry, and demo reset', () => {
    useSubscriptionStore
      .getState()
      .activatePrototypePlan('pro_monthly', 'card');

    useSubscriptionStore.getState().cancelSubscription();
    let sub = useSubscriptionStore.getState().subscription;
    expect(sub.status).toBe('cancelled');
    expect(sub.cancelAtPeriodEnd).toBe(true);
    expect(isSubscriptionPro(sub)).toBe(true);

    const farFutureMs = Date.now() + 90 * 24 * 60 * 60 * 1000;
    expect(isSubscriptionPro(sub, farFutureMs)).toBe(false);

    useSubscriptionStore.getState().reactivateSubscription();
    sub = useSubscriptionStore.getState().subscription;
    expect(sub.status).toBe('active');
    expect(sub.cancelAtPeriodEnd).toBe(false);

    useSubscriptionStore.getState().resetToFree();
    expect(useSubscriptionStore.getState().subscription).toEqual(
      createDefaultFreeSubscription()
    );
  });

  test('isolates subscription state when binding a different user', () => {
    useSubscriptionStore.getState().bindUser('user-a');
    useSubscriptionStore
      .getState()
      .activatePrototypePlan('pro_monthly', 'qris');
    expect(isSubscriptionPro(useSubscriptionStore.getState().subscription)).toBe(
      true
    );

    useSubscriptionStore.getState().bindUser('user-b');
    const state = useSubscriptionStore.getState();
    expect(state.ownerId).toBe('user-b');
    expect(isSubscriptionPro(state.subscription)).toBe(false);
    expect(state.invoices).toHaveLength(0);
  });
});
