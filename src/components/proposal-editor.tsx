"use client";

import { useState } from "react";
import { CURRENCIES } from "@/lib/domain";
import { formatCurrency } from "@/lib/format";
import type { PortfolioItem, ProposalLine } from "@/services/proposals";

type LineRow = { key: number; description: string; quantity: string; unitAmount: string };
type PortfolioRow = { key: number; title: string; url: string; note: string };

/** Quotation lines (with live totals) and portfolio items. Rows are plain form fields, so the parent form submits them. */
export function ProposalEditor({
  initialLines,
  initialPortfolio,
  currency: initialCurrency,
  discountPercent: legacyDiscount,
  disabled,
}: {
  initialLines: ProposalLine[];
  initialPortfolio: PortfolioItem[];
  currency: string;
  /** Only set on quotations created before discounts were removed; kept so their total stays the same. */
  discountPercent: number;
  disabled: boolean;
}) {
  const [currency, setCurrency] = useState(initialCurrency);
  const [nextKey, setNextKey] = useState(1000);
  const [lines, setLines] = useState<LineRow[]>(
    initialLines.length
      ? initialLines.map((line, index) => ({
          key: index,
          description: line.description,
          quantity: String(line.quantity),
          unitAmount: String(line.unitAmount),
        }))
      : [{ key: 0, description: "", quantity: "1", unitAmount: "" }],
  );
  const [portfolio, setPortfolio] = useState<PortfolioRow[]>(
    initialPortfolio.map((item, index) => ({ key: index, ...item })),
  );

  const subtotal = lines.reduce((sum, line) => {
    if (!line.description.trim()) return sum;
    return sum + (Number(line.quantity) || 0) * (Number(line.unitAmount) || 0);
  }, 0);
  const discountPct = Math.min(100, Math.max(0, legacyDiscount || 0));
  const total = subtotal * (1 - discountPct / 100);

  function updateLine(key: number, patch: Partial<LineRow>) {
    setLines((rows) => rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }
  function updatePortfolio(key: number, patch: Partial<PortfolioRow>) {
    setPortfolio((rows) => rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  return (
    <div className="stack" style={{ gap: "1.5rem" }}>
      <section className="stack" style={{ gap: "0.85rem" }} aria-labelledby="quotation-heading">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h3 id="quotation-heading" style={{ margin: 0 }}>Quotation</h3>
          <div className="form-group" style={{ minWidth: "8rem" }}>
            <label htmlFor="currency">Currency</label>
            <select
              id="currency"
              name="currency"
              className="select"
              value={currency}
              onChange={(event) => setCurrency(event.target.value)}
              disabled={disabled}
            >
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>{code}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="quote-lines">
          <div className="quote-row quote-head" aria-hidden="true">
            <span>Item</span>
            <span>Qty</span>
            <span>Unit price</span>
            <span />
          </div>
          {lines.map((line, index) => (
            <div className="quote-row" key={line.key}>
              <input
                className="input"
                name="lineDescription"
                aria-label={`Item ${index + 1} description`}
                placeholder="e.g. Booth design and fabrication"
                maxLength={300}
                value={line.description}
                onChange={(event) => updateLine(line.key, { description: event.target.value })}
                disabled={disabled}
              />
              <input
                className="input"
                name="lineQuantity"
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                aria-label={`Item ${index + 1} quantity`}
                value={line.quantity}
                onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                disabled={disabled}
              />
              <input
                className="input"
                name="lineUnitAmount"
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                aria-label={`Item ${index + 1} unit price`}
                placeholder="0"
                value={line.unitAmount}
                onChange={(event) => updateLine(line.key, { unitAmount: event.target.value })}
                disabled={disabled}
              />
              <button
                type="button"
                className="icon-btn"
                aria-label={`Remove item ${index + 1}`}
                onClick={() => setLines((rows) => (rows.length > 1 ? rows.filter((row) => row.key !== line.key) : rows))}
                disabled={disabled || lines.length === 1}
              >
                ×
              </button>
            </div>
          ))}
        </div>

        {!disabled ? (
          <button
            type="button"
            className="btn btn-ghost"
            style={{ width: "fit-content" }}
            onClick={() => {
              setLines((rows) => [...rows, { key: nextKey, description: "", quantity: "1", unitAmount: "" }]);
              setNextKey((value) => value + 1);
            }}
          >
            + Add item
          </button>
        ) : null}

        <div className="quote-totals">
          {discountPct > 0 ? <input type="hidden" name="discountPercent" value={discountPct} /> : null}
          <dl className="quote-sum">
            <div><dt>Subtotal</dt><dd>{formatCurrency(subtotal, currency)}</dd></div>
            {discountPct > 0 ? (
              <div><dt>Discount ({discountPct}%)</dt><dd>−{formatCurrency(subtotal - total, currency)}</dd></div>
            ) : null}
            <div className="is-total"><dt>Total</dt><dd>{formatCurrency(total, currency)}</dd></div>
          </dl>
        </div>
      </section>

      <section className="stack" style={{ gap: "0.85rem" }} aria-labelledby="portfolio-heading">
        <div>
          <h3 id="portfolio-heading" style={{ margin: 0 }}>Portfolio <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></h3>
          <p className="hint">Past work or references that show the client what will be delivered. Add a link to each.</p>
        </div>
        {portfolio.map((item, index) => (
          <div className="portfolio-row" key={item.key}>
            <input
              className="input"
              name="portfolioTitle"
              aria-label={`Portfolio item ${index + 1} title`}
              placeholder="Title"
              maxLength={120}
              value={item.title}
              onChange={(event) => updatePortfolio(item.key, { title: event.target.value })}
              disabled={disabled}
            />
            <input
              className="input"
              name="portfolioUrl"
              type="url"
              aria-label={`Portfolio item ${index + 1} link`}
              placeholder="https://"
              maxLength={500}
              value={item.url}
              onChange={(event) => updatePortfolio(item.key, { url: event.target.value })}
              disabled={disabled}
            />
            <input
              className="input"
              name="portfolioNote"
              aria-label={`Portfolio item ${index + 1} note`}
              placeholder="What it shows"
              maxLength={500}
              value={item.note}
              onChange={(event) => updatePortfolio(item.key, { note: event.target.value })}
              disabled={disabled}
            />
            <button
              type="button"
              className="icon-btn"
              aria-label={`Remove portfolio item ${index + 1}`}
              onClick={() => setPortfolio((rows) => rows.filter((row) => row.key !== item.key))}
              disabled={disabled}
            >
              ×
            </button>
          </div>
        ))}
        {!disabled ? (
          <button
            type="button"
            className="btn btn-ghost"
            style={{ width: "fit-content" }}
            onClick={() => {
              setPortfolio((rows) => [...rows, { key: nextKey, title: "", url: "", note: "" }]);
              setNextKey((value) => value + 1);
            }}
          >
            + Add portfolio item
          </button>
        ) : null}
      </section>
    </div>
  );
}
