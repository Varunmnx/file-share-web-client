import apiClient from "./client";
import type { User, Usage, PlanInfo, PlansResponse } from "../types";

export interface CheckoutSessionResponse {
  session_id: string;
  url: string;
}

export interface SubscriptionResponse {
  user_id: string;
  plan?: string;
  status: string;
  stripe_subscription_id?: string | null;
  current_period_end?: number | null;
}

export type { PlanInfo, PlansResponse };

export interface VerifyPaymentResponse {
  verified: boolean;
  user: User;
  usage?: Usage | null;
}

export async function createCheckoutSession(params?: {
  price_id?: string;
  success_url?: string;
  cancel_url?: string;
}): Promise<CheckoutSessionResponse> {
  const res = await apiClient.post<CheckoutSessionResponse>(
    "/billing/checkout",
    params ?? {}
  );
  return res.data;
}

export async function verifyPayment(params: {
  payment_link_id?: string;
  payment_id?: string;
}): Promise<VerifyPaymentResponse> {
  const res = await apiClient.post<VerifyPaymentResponse>(
    "/billing/verify",
    params
  );
  return res.data;
}

export async function getSubscription(): Promise<SubscriptionResponse> {
  const res = await apiClient.get<SubscriptionResponse>("/billing/subscription");
  return res.data;
}

export async function getPlans(): Promise<PlansResponse> {
  const res = await apiClient.get<PlansResponse>("/plans");
  return res.data;
}
