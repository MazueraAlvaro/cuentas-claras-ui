import React, { useState } from "react";
import { Button, Modal } from "react-bootstrap";
import { CardForm, CardFormValues } from "../CardForm";
import { CreditCard } from "../../../interfaces/creditCard.interface";
import { useCardsStore } from "../../../stores/cards.store";

interface UpsertCardProps {
  card?: CreditCard;
  show: boolean;
  onHide: () => void;
}

export const UpsertCard: React.FC<UpsertCardProps> = ({
  card,
  show,
  onHide,
}) => {
  const createCard = useCardsStore((state) => state.createCard);
  const updateCard = useCardsStore((state) => state.updateCard);
  // A second click while the first save is on its way would create two cards.
  const [saving, setSaving] = useState(false);

  const handleOnSubmit = async (values: CardFormValues) => {
    const { closingDay, limit, ...rest } = values;
    const data = { ...rest, limit: Number(limit) };

    setSaving(true);
    const saved = card
      ? // An account's form does not show the closing day, so editing one
        // leaves the stored value alone.
        await updateCard(card.id, {
          ...data,
          ...(!values.isAccount && { closingDay: Number(closingDay) }),
        })
      : // The API requires a closing day even from an account, which has none.
        await createCard({
          ...data,
          closingDay: values.isAccount ? 1 : Number(closingDay),
        });
    setSaving(false);

    if (saved) onHide();
  };

  return (
    <Modal
      show={show}
      onHide={onHide}
      backdrop="static"
      keyboard={false}
      aria-labelledby="upsert-card-title"
      centered
    >
      <Modal.Header closeButton>
        <Modal.Title id="upsert-card-title">
          {card ? "Actualizar" : "Crear"} tarjeta o cuenta
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <CardForm card={card} onSubmit={handleOnSubmit} />
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onHide}>
          Cancelar
        </Button>
        <Button
          form="card-form"
          type="submit"
          variant="primary"
          disabled={saving}
        >
          Guardar
        </Button>
      </Modal.Footer>
    </Modal>
  );
};
