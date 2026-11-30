import api from "./client";
import type { Usage, PlansResponse } from "../types";

export async function getUsage(): Promise<Usage> {
  const { data } = await api.get<Usage>("/usage");
  return data;
}

export async function getPlans(): Promise<PlansResponse> {
  const { data } = await api.get<PlansResponse>("/plans");
  return data;
}
