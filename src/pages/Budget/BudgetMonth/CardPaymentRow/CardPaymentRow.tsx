import React from "react";
import { Accordion, Table } from "react-bootstrap";
import { Link } from "react-router-dom";
import {
  BudgetExpenseLine,
  CardPayment,
} from "../../../../interfaces/budget.interface";
import { currencyFormat } from "../../../../utils/currency-format";
import { EstimateFigure } from "../EstimateFigure";

interface CardPaymentRowProps {
  payment: CardPayment;
  /**
   * The expense line declared as this card's payment — the one the API raises
   * to the declared floor. Null when the card has no payment line at all.
   */
  paidBy: BudgetExpenseLine | null;
  eventKey: string;
}

/**
 * One card's payment, collapsed to name and amount, expanding to the charges
 * it is made of.
 *
 * This is the answer to "pago las tarjetas pero no sé qué estoy pagando", and
 * the reason the month screen exists.
 */
export const CardPaymentRow: React.FC<CardPaymentRowProps> = ({
  payment,
  paidBy,
  eventKey,
}) => {
  const raised = payment.amount > payment.baseline;

  return (
    <Accordion.Item eventKey={eventKey}>
      <Accordion.Header>
        <div className="d-flex flex-grow-1 flex-wrap justify-content-between align-items-center gap-2 pe-3">
          <span>
            <i className="fas fa-credit-card me-2"></i>
            {payment.name}
          </span>
          <span className="fw-semibold text-nowrap">
            {currencyFormat(payment.amount)}
          </span>
        </div>
      </Accordion.Header>
      <Accordion.Body>
        <p className="text-muted small">
          {raised ? (
            <>
              Los cargos ya declarados suman más que el pago estimado, así que
              el pago subió del histórico ({currencyFormat(payment.baseline)}) a{" "}
              {currencyFormat(payment.amount)}.
            </>
          ) : (
            <>
              Es el pago estimado desde el histórico (
              {currencyFormat(payment.baseline)}); los cargos ya declarados no
              lo superan.
            </>
          )}
        </p>

        {paidBy !== null && (
          <p className="small mb-3">
            Sale de la cuenta como{" "}
            {/* A negative id is the line the budget synthesizes for a card with
                declared charges but no expense declared as its payment. It
                points at no real expense, so it must not link anywhere. */}
            {paidBy.id > 0 ? (
              <Link to="/expenses">{paidBy.name}</Link>
            ) : (
              <span className="fst-italic">{paidBy.name}</span>
            )}
          </p>
        )}

        {payment.declared.length === 0 ? (
          <p className="text-muted small mb-0">
            Sin cargos declarados en este pago.
          </p>
        ) : (
          <Table size="sm" className="mb-0 align-middle">
            <tbody>
              {payment.declared.map((charge) => (
                <tr key={charge.id}>
                  <td>{charge.name}</td>
                  <td className="text-end">
                    <EstimateFigure estimate={charge.estimate} />
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Accordion.Body>
    </Accordion.Item>
  );
};
