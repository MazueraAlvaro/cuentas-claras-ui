import React from "react";
import { Card } from "react-bootstrap";
import { BudgetYear } from "../../../../interfaces/budget.interface";
import { irregularExpenses } from "../../../../utils/budget.util";
import { currencyFormat } from "../../../../utils/currency-format";
import { monthAbbreviationByMonthIndex } from "../../../../utils/date-format";

interface UpcomingIrregularsProps {
  year: BudgetYear;
}

// The answer to "what is going to land on me this year". Renders nothing when
// there is nothing coming — an empty box would read as an answer.
export const UpcomingIrregulars: React.FC<UpcomingIrregularsProps> = ({
  year,
}) => {
  const upcoming = irregularExpenses(year);
  if (upcoming.length === 0) return null;

  return (
    <Card className="mb-4 border-warning">
      <Card.Header>
        <Card.Title className="m-0 h6">
          <i className="fas fa-triangle-exclamation me-2"></i>
          Lo que viene este año y no es de todos los meses
        </Card.Title>
      </Card.Header>
      <Card.Body className="py-2">
        {upcoming.map((item) => (
          <div
            key={`${item.id}-${item.chargeMonth}`}
            className="d-flex flex-wrap justify-content-between align-items-center gap-2 py-2 border-bottom"
          >
            {/* One text node, not a nested <strong>: the charge month and the
                month the money leaves read as one fact, and a reader looking
                for "Sep → Oct" should find exactly one element saying it. */}
            <span className="text-nowrap font-monospace small fw-semibold">
              {monthAbbreviationByMonthIndex(item.chargeMonth - 1)}
              {item.paymentMonth !== null
                ? ` → ${monthAbbreviationByMonthIndex(item.paymentMonth - 1)}`
                : ""}
            </span>
            <span className="flex-grow-1">{item.name}</span>
            <span className="text-nowrap fw-semibold">
              {currencyFormat(item.amount)}
            </span>
            <span className="text-nowrap text-muted small">
              {/* Three cases, not two: a card charge whose payment falls
                  outside this year has no payment month to name, but it is
                  still a card charge and must not read "de la cuenta". */}
              {item.cardName === null
                ? "de la cuenta"
                : item.paymentMonth !== null
                ? `pago ${item.cardName}`
                : `pago ${item.cardName}, en un extracto posterior`}
            </span>
          </div>
        ))}
        <p className="text-muted small mt-2 mb-0">
          La primera fecha es el cargo; la segunda, el mes en que el dinero sale
          de la cuenta con el pago de la tarjeta.
        </p>
      </Card.Body>
    </Card>
  );
};
