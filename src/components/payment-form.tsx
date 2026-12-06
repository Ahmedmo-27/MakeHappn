"use client";

import { useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { formatMoney } from "@/lib/format";

type Mode = "full" | "percent" | "amount";

/**
 * Records a payment against something with an amount still pending: all of it, a percentage
 * of the total, or a specific amount. Shows what will remain pending before anything is saved.
 */
export function PaymentForm({
  action,
  hidden,
  total,
  remaining,
  currency,
  openLabel,
  question,
  submitLabel,
}: {
  action: (formData: FormData) => void | Promise<void>;
  hidden: Record<string, string>;
  total: number;
  remaining: number;
  currency: string;
  openLabel: string;
  question: string;
  submitLabel: string;
}) {
  const [mode, setMode] = useState<Mode>("full");
  const [percent, setPercent] = useState("");
  const [amount, setAmount] = useState("");

  const entered = mode === "full" ? remaining : mode === "percent" ? (total * Number(percent)) / 100 : Number(amount);
  const pay = Number.isFinite(entered) ? Math.round(entered * 100) / 100 : 0;
  const tooMuch = pay > remaining + 0.005;
  const valid = pay > 0 && !tooMuch && (mode !== "percent" || (Number(percent) > 0 && Number(percent) <= 100));
  const left = Math.max(0, Math.round((remaining - pay) * 100) / 100);

  return (
    <details className="fin-pay">
      <summary className="btn btn-primary">{openLabel}</summary>
      <form action={action} className="fin-pay-form">
        {Object.entries(hidden).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <input type="hidden" name="mode" value={mode} />
        <fieldset className="fin-pay-options">
          <legend>{question}</legend>

          <label className={`fin-pay-option${mode === "full" ? " is-active" : ""}`}>
            <input type="radio" name="payMode" checked={mode === "full"} onChange={() => setMode("full")} />
            <span>Everything still pending <b>{formatMoney(remaining, currency)}</b></span>
          </label>

          <label className={`fin-pay-option${mode === "percent" ? " is-active" : ""}`}>
            <input type="radio" name="payMode" checked={mode === "percent"} onChange={() => setMode("percent")} />
            <span>A percentage of {formatMoney(total, currency)}</span>
          </label>
          {mode === "percent" ? (
            <div className="fin-pay-input">
              <div className="fin-pay-presets">
                {[25, 50, 75].map((preset) => (
                  <button key={preset} type="button" className="tw-chip-link" onClick={() => setPercent(String(preset))}>
                    {preset}%
                  </button>
                ))}
              </div>
              <label className="field">
                <span>Percentage</span>
                <input className="input" name="percent" type="number" inputMode="decimal" min="0.01" max="100" step="any" value={percent} onChange={(event) => setPercent(event.target.value)} required />
              </label>
            </div>
          ) : null}

          <label className={`fin-pay-option${mode === "amount" ? " is-active" : ""}`}>
            <input type="radio" name="payMode" checked={mode === "amount"} onChange={() => setMode("amount")} />
            <span>A specific amount</span>
          </label>
          {mode === "amount" ? (
            <div className="fin-pay-input">
              <label className="field">
                <span>Amount ({currency})</span>
                <input className="input" name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required />
              </label>
            </div>
          ) : null}
        </fieldset>

        <p className={`fin-pay-preview${tooMuch ? " is-error" : ""}`} role="status">
          {tooMuch
            ? `That is more than the ${formatMoney(remaining, currency)} still pending.`
            : valid
              ? `${formatMoney(pay, currency)} now. ${left > 0 ? `${formatMoney(left, currency)} will stay pending.` : "Nothing will stay pending."}`
              : "Enter how much to record."}
        </p>
        <div>
          <SubmitButton variant="primary">{submitLabel}</SubmitButton>
        </div>
      </form>
    </details>
  );
}
