import React, { useEffect, useState } from "react";
import { Alert, Button, Card, Form, Spinner } from "react-bootstrap";
import { useCardsStore } from "../../stores/cards.store";
import { CardsTable } from "./CardsTable";
import { UpsertCard } from "./UpsertCard";
import { CreditCard } from "../../interfaces/creditCard.interface";

// Hiding and restoring are not built yet.
const notWired = () => {};

export const Cards: React.FC = () => {
  const cards = useCardsStore((state) => state.cards);
  const error = useCardsStore((state) => state.error);
  const loadCards = useCardsStore((state) => state.loadCards);
  const reset = useCardsStore((state) => state.reset);
  const [showArchived, setShowArchived] = useState(false);
  const [showUpsert, setShowUpsert] = useState(false);
  // Kept after closing so the dialog does not change while it fades out.
  const [editing, setEditing] = useState<CreditCard>();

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
        onToggleArchived={notWired}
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
    </>
  );
};
