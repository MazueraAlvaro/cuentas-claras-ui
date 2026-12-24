import React, { useEffect, useState } from "react";
import { Alert, Button, Card, Form, Spinner } from "react-bootstrap";
import axios from "axios";
import { env } from "../../config/env";
import { useCardsStore } from "../../stores/cards.store";
import { CardsTable } from "./CardsTable";
import { UpsertCard } from "./UpsertCard";
import { HideCard, HideWarning } from "./HideCard";
import { CreditCard } from "../../interfaces/creditCard.interface";
import { BudgetMonth } from "../../interfaces/budget.interface";
import { Expense } from "../../interfaces/expenses.interface";
import { Frequency } from "../../interfaces/frequency.enum";
import { currencyFormat } from "../../utils/currency-format";
import { getDateFormatToApi } from "../../utils/date-format";

// Hiding a card does not stop an expense that pays it: only ending it, or
// taking it out of the projection, does.
const keepsProjecting = (expense: Expense, today: Date) =>
  expense.projectable !== false &&
  expense.frequency !== Frequency.ONE_TIME &&
  (!expense.endAt || expense.endAt.slice(0, 7) > getDateFormatToApi(today));

// What hiding the card would leave behind. A check that could not be made is
// reported too: silence would read as "there is nothing".
const findWarning = async (card: CreditCard): Promise<HideWarning> => {
  const today = new Date();
  const [budget, expenses] = await Promise.allSettled([
    axios.get<BudgetMonth>(
      `${env?.REACT_APP_API_URL}/api/budget/${today.getFullYear()}/${
        today.getMonth() + 1
      }`
    ),
    axios.get<Expense[]>(`${env?.REACT_APP_API_URL}/api/expenses`),
  ]);
  const notes: string[] = [];
  // A 200 can still carry something else, such as a proxy's error page.
  const payments =
    budget.status === "fulfilled"
      ? budget.value.data?.cardPayments
      : undefined;
  const declared =
    expenses.status === "fulfilled" ? expenses.value.data : undefined;

  if (!Array.isArray(payments)) {
    notes.push("No se pudo comprobar si tiene un pago declarado este mes.");
  } else {
    const payment = payments.find((p) => p.creditCardId === card.id);
    if (payment && payment.amount > 0) {
      notes.push(
        `Todavía tiene un pago declarado este mes por ${currencyFormat(
          payment.amount
        )}. Esconderla no lo cancela.`
      );
    }
  }

  if (!Array.isArray(declared)) {
    notes.push("No se pudo comprobar si hay un gasto que la paga.");
  } else {
    declared
      .filter(
        (expense) =>
          expense.paymentForCreditCardId === card.id &&
          keepsProjecting(expense, today)
      )
      .forEach((expense) =>
        notes.push(
          `«${expense.name}» se seguirá proyectando cada mes. Si ya no vas a pagarla, dale de baja en Gastos.`
        )
      );
  }

  return { card, notes };
};

export const Cards: React.FC = () => {
  const cards = useCardsStore((state) => state.cards);
  const error = useCardsStore((state) => state.error);
  const loadCards = useCardsStore((state) => state.loadCards);
  const reset = useCardsStore((state) => state.reset);
  const setArchived = useCardsStore((state) => state.setArchived);
  const [showArchived, setShowArchived] = useState(false);
  const [showUpsert, setShowUpsert] = useState(false);
  // Kept after closing so the dialog does not change while it fades out.
  const [editing, setEditing] = useState<CreditCard>();

  const [checking, setChecking] = useState(false);
  const [warning, setWarning] = useState<HideWarning>();
  const [showWarning, setShowWarning] = useState(false);

  const toggleArchived = async (card: CreditCard) => {
    if (card.archivedAt) {
      setArchived(card.id, false);
      return;
    }

    setChecking(true);
    let found: HideWarning;
    try {
      found = await findWarning(card);
    } finally {
      setChecking(false);
    }

    if (found.notes.length === 0) {
      setArchived(card.id, true);
      return;
    }
    useCardsStore.setState({ error: null });
    setWarning(found);
    setShowWarning(true);
  };

  const openUpsert = (card?: CreditCard) => {
    // Whatever failed before has nothing to do with what is about to be saved.
    useCardsStore.setState({ error: null });
    setEditing(card);
    setShowUpsert(true);
  };

  useEffect(() => {
    loadCards(showArchived);
  }, [loadCards, showArchived]);

  // The next visit starts with the box unchecked, so it must not inherit a list.
  useEffect(() => reset, [reset]);

  const content = () => {
    if (cards === null) {
      return error ? (
        <Button
          variant="outline-primary"
          onClick={() => loadCards(showArchived)}
        >
          Reintentar
        </Button>
      ) : (
        <Spinner animation="border" role="status" />
      );
    }

    // After a failed reload the store still holds the previous filter's list.
    const shown = showArchived
      ? cards
      : cards.filter((card) => !card.archivedAt);

    return shown.length === 0 ? (
      <p className="text-muted">No hay tarjetas ni cuentas para mostrar.</p>
    ) : (
      <CardsTable
        cards={shown}
        onEdit={openUpsert}
        onToggleArchived={toggleArchived}
        toggleDisabled={checking}
      />
    );
  };

  return (
    <>
      <h1 className="mt-4">Tarjetas</h1>
      <ol className="breadcrumb mb-4">
        <li className="breadcrumb-item active">Tarjetas</li>
      </ol>

      {error && <Alert variant="danger">{error}</Alert>}

      <Card className="mb-4">
        <Card.Header className="d-flex justify-content-between">
          <Card.Title className="m-0">
            <i className="fas fa-credit-card me-1"></i>
            Tarjetas
          </Card.Title>
          {/* Clearing the error before the first answer would hide the retry. */}
          <Button
            variant="success"
            size="sm"
            disabled={cards === null}
            onClick={() => openUpsert()}
          >
            <i className="fas fa-plus me-1"></i>
            Nueva
          </Button>
        </Card.Header>
        <Card.Body>
          {content()}
          <Form.Check
            type="checkbox"
            id="show-archived-cards"
            label="Ver también las ocultas"
            checked={showArchived}
            onChange={(event) => setShowArchived(event.target.checked)}
          />
        </Card.Body>
      </Card>
      <UpsertCard
        card={editing}
        show={showUpsert}
        onHide={() => setShowUpsert(false)}
      />
      <HideCard
        warning={warning}
        show={showWarning}
        onHide={() => setShowWarning(false)}
      />
    </>
  );
};
