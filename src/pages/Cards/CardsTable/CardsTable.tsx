import React from "react";
import { Table } from "react-bootstrap";
import { CreditCard } from "../../../interfaces/creditCard.interface";
import { currencyFormat } from "../../../utils/currency-format";
import { getDateFormatToDisplay } from "../../../utils/date-format";

interface CardsTableProps {
  cards: CreditCard[];
  onEdit: (card: CreditCard) => void;
  onToggleArchived: (card: CreditCard) => void;
}

const hiddenSince = (archivedAt: string) =>
  getDateFormatToDisplay(new Date(archivedAt), "es-CO", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

// The row buttons that will call onEdit and onToggleArchived are not here yet.
export const CardsTable: React.FC<CardsTableProps> = ({ cards }) => {
  const creditCards = cards.filter((card) => !card.isAccount);
  const accounts = cards.filter((card) => card.isAccount);

  const row = (card: CreditCard) => (
    <tr
      key={card.id}
      className={card.archivedAt ? "table-secondary" : undefined}
    >
      <td>
        {card.name}
        {card.archivedAt && (
          <div className="small text-muted">
            Oculta desde {hiddenSince(card.archivedAt)}
          </div>
        )}
      </td>
      <td>{card.bank}</td>
      <td>·{card.lastDigits}</td>
      {/* An account has no billing cycle, whatever closingDay it carries. */}
      <td>{card.isAccount ? "—" : card.closingDay}</td>
      <td>{card.limit === 0 ? "—" : currencyFormat(card.limit)}</td>
    </tr>
  );

  return (
    <Table striped bordered hover responsive>
      <thead>
        <tr>
          <th>Nombre</th>
          <th>Banco</th>
          <th>Últimos 4</th>
          <th>Corte</th>
          <th>Cupo</th>
        </tr>
      </thead>
      <tbody>
        {creditCards.map(row)}
        {accounts.length > 0 && (
          <tr>
            <th colSpan={5}>CUENTAS</th>
          </tr>
        )}
        {accounts.map(row)}
      </tbody>
    </Table>
  );
};
