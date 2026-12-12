import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  FREE_MAX_PDFS_PER_SESSION,
  FREE_MONTHLY_SESSION_LIMIT,
  PRO_MAX_PDFS_PER_SESSION,
  getPlanById,
} from '@/data/subscriptionPlans';
import type {
  LumiPersonaStyle,
  PaymentMethod,
  SubscriptionInvoice,
  SubscriptionPlanId,
  UserSubscription,
} from '@/types';
import { createId } from '@/utils/id';

export function createDefaultFreeSubscription(): UserSubscription {
  return {
    tier: 'free',
    planId: null,
    status: 'active',
    startedAt: null,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    paymentMethod: null,
    lastInvoiceId: null,
  };
}

export function isSubscriptionPro(
  subscription: UserSubscription,
  nowMs: number = Date.now()
): boolean {
  if (subscription.tier !== 'pro') return false;
  if (!subscription.currentPeriodEnd) return true;
  const endMs = Date.parse(subscription.currentPeriodEnd);
  return Number.isFinite(endMs) ? endMs > nowMs : false;
}

export function getRemainingFreeSessions(
  sessionsThisMonth: number,
  subscription: UserSubscription,
  nowMs: number = Date.now()
): number | null {
  if (isSubscriptionPro(subscription, nowMs)) return null;
  return Math.max(0, FREE_MONTHLY_SESSION_LIMIT - sessionsThisMonth);
}

export function getMaxPdfCount(
  subscription: UserSubscription,
  nowMs: number = Date.now()
): number {
  return isSubscriptionPro(subscription, nowMs)
    ? PRO_MAX_PDFS_PER_SESSION
    : FREE_MAX_PDFS_PER_SESSION;
}

export function canAttachMorePdfs(
  currentCount: number,
  subscription: UserSubscription,
  nowMs: number = Date.now()
): boolean {
  return currentCount < getMaxPdfCount(subscription, nowMs);
}

export function isPersonaUnlocked(
  style: LumiPersonaStyle,
  subscription: UserSubscription,
  nowMs: number = Date.now()
): boolean {
  if (style === 'curious') return true;
  return isSubscriptionPro(subscription, nowMs);
}

function buildReferenceCode(nowMs: number): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `LUMI-${y}${m}${day}-${rand}`;
}

export interface SubscriptionState {
  ownerId: string | null;
  subscription: UserSubscription;
  invoices: SubscriptionInvoice[];
  bindUser: (userId: string) => void;
  activatePrototypePlan: (
    planId: SubscriptionPlanId,
    paymentMethod: PaymentMethod
  ) => SubscriptionInvoice;
  recordFailedAttempt: (
    planId: SubscriptionPlanId,
    paymentMethod: PaymentMethod
  ) => SubscriptionInvoice;
  cancelSubscription: () => void;
  reactivateSubscription: () => void;
  resetToFree: () => void;
  resetSubscription: () => void;
}

export const useSubscriptionStore = create<SubscriptionState>()(
  persist(
    (set, get) => ({
      ownerId: null,
      subscription: createDefaultFreeSubscription(),
      invoices: [],

      bindUser: (userId) => {
        const currentOwner = get().ownerId;
        if (currentOwner !== null && currentOwner !== userId) {
          set({
            ownerId: userId,
            subscription: createDefaultFreeSubscription(),
            invoices: [],
          });
          return;
        }
        if (currentOwner === null) {
          set({ ownerId: userId });
        }
      },

      activatePrototypePlan: (planId, paymentMethod) => {
        const nowMs = Date.now();
        const plan = getPlanById(planId);
        const startedAt = new Date(nowMs).toISOString();
        const currentPeriodEnd = new Date(
          nowMs + plan.durationDays * 24 * 60 * 60 * 1000
        ).toISOString();
        const invoice: SubscriptionInvoice = {
          id: createId('inv'),
          planId: plan.id,
          amountIdr: plan.priceIdr,
          currency: 'IDR',
          paymentMethod,
          status: 'paid',
          createdAt: startedAt,
          paidAt: startedAt,
          referenceCode: buildReferenceCode(nowMs),
        };

        set((state) => ({
          subscription: {
            tier: 'pro',
            planId: plan.id,
            status: 'active',
            startedAt,
            currentPeriodEnd,
            cancelAtPeriodEnd: false,
            paymentMethod,
            lastInvoiceId: invoice.id,
          },
          invoices: [invoice, ...state.invoices].slice(0, 20),
        }));

        return invoice;
      },

      recordFailedAttempt: (planId, paymentMethod) => {
        const nowMs = Date.now();
        const plan = getPlanById(planId);
        const invoice: SubscriptionInvoice = {
          id: createId('inv'),
          planId: plan.id,
          amountIdr: plan.priceIdr,
          currency: 'IDR',
          paymentMethod,
          status: 'failed',
          createdAt: new Date(nowMs).toISOString(),
          paidAt: null,
          referenceCode: buildReferenceCode(nowMs),
        };

        set((state) => ({
          invoices: [invoice, ...state.invoices].slice(0, 20),
        }));

        return invoice;
      },

      cancelSubscription: () => {
        set((state) => {
          if (state.subscription.tier !== 'pro') return state;
          return {
            subscription: {
              ...state.subscription,
              status: 'cancelled',
              cancelAtPeriodEnd: true,
            },
          };
        });
      },

      reactivateSubscription: () => {
        set((state) => {
          if (state.subscription.tier !== 'pro') return state;
          return {
            subscription: {
              ...state.subscription,
              status: 'active',
              cancelAtPeriodEnd: false,
            },
          };
        });
      },

      resetToFree: () => {
        set({
          subscription: createDefaultFreeSubscription(),
        });
      },

      resetSubscription: () => {
        set({
          ownerId: null,
          subscription: createDefaultFreeSubscription(),
          invoices: [],
        });
        void useSubscriptionStore.persist.clearStorage();
      },
    }),
    {
      name: 'lumiseal-subscription-v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        ownerId: state.ownerId,
        subscription: state.subscription,
        invoices: state.invoices,
      }),
    }
  )
);
