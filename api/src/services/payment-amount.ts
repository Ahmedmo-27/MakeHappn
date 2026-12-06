import { HttpError } from "@/http";
import { PAYMENT_MODES, type PaymentMode } from "@/lib/domain";

export type PaymentInput = { mode?: string; percent?: number | null; amount?: number | null };

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * How much a settlement or collection covers: everything still pending, a percentage of the
 * full amount, or a specific amount. It can never exceed what is still pending.
 */
export function paymentAmount(input: PaymentInput, total: number, remaining: number) {
  const mode = (input.mode ?? "full") as PaymentMode;
  if (!(PAYMENT_MODES as readonly string[]).includes(mode)) throw new HttpError(400, "Choose full, a percentage, or an amount");
  if (remaining <= 0) throw new HttpError(409, "Nothing is pending on this item");
  let amount: number;
  if (mode === "full") {
    amount = remaining;
  } else if (mode === "percent") {
    const percent = Number(input.percent);
    if (!Number.isFinite(percent) || percent <= 0 || percent > 100) throw new HttpError(400, "Enter a percentage between 1 and 100");
    amount = round((total * percent) / 100);
  } else {
    amount = round(Number(input.amount));
  }
  if (!Number.isFinite(amount) || amount <= 0) throw new HttpError(400, "Enter an amount greater than zero");
  if (amount > remaining + 0.005) throw new HttpError(400, `That is more than the ${remaining} still pending`);
  return round(Math.min(amount, remaining));
}

export function isCleared(total: number, paid: number) {
  return paid >= total - 0.005;
}
