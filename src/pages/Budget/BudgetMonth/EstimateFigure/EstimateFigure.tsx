import React from "react";
import { Estimate } from "../../../../interfaces/budget.interface";
import { currencyFormat } from "../../../../utils/currency-format";

interface EstimateFigureProps {
  estimate: Estimate;
}

/**
 * §7.6 of the design: how sure the budget is about a figure.
 *
 * - `declarado`: the figure alone. The owner put that number in; it needs no
 *   apology.
 * - `historico`: the figure, with the min–max band under it in small text.
 * - `plantilla`: the figure, marked "sin histórico" — there were fewer than
 *   three past occurrences, so it is the declared template amount, not a
 *   measurement.
 *
 * `volatile` (coefficient of variation over 0.25) adds a warning beside the
 * band. A wide band on a volatile expense is information, not a defect: it
 * says this number moves.
 *
 * Lives in its own file because four places render an estimate — the three
 * expense blocks and the charges inside a card's payment — and one of them is
 * inside CardPaymentRow, which the month screen imports.
 */
export const EstimateFigure: React.FC<EstimateFigureProps> = ({ estimate }) => (
  <>
    <div className="fw-semibold text-nowrap">
      {currencyFormat(estimate.amount)}
    </div>
    {estimate.basis === "historico" && (
      <div className="text-muted small text-nowrap">
        rango {currencyFormat(estimate.min)} – {currencyFormat(estimate.max)}
      </div>
    )}
    {estimate.basis === "plantilla" && (
      <div className="text-muted small fst-italic text-nowrap">
        sin histórico
      </div>
    )}
    {estimate.volatile && (
      <div className="text-warning small text-nowrap">
        <i className="fas fa-triangle-exclamation me-1"></i>
        puede moverse
      </div>
    )}
  </>
);
