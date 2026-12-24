import React, { useRef, useState } from "react";
import { Alert, Button, Modal } from "react-bootstrap";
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
  const [failure, setFailure] = useState<string | null>(null);
  // Tells a save that answers late that its dialog is no longer there.
  const dismissals = useRef(0);

  const close = () => {
    dismissals.current++;
    setFailure(null);
    onHide();
  };

  const handleOnSubmit = async (values: CardFormValues) => {
    const data = {
      name: values.name.trim(),
      bank: values.bank.trim(),
      franchise: values.franchise.trim(),
      lastDigits: values.lastDigits.trim(),
      limit: Number(values.limit),
      isAccount: values.isAccount,
    };
    const closingDay = Number(values.closingDay);
    const openedAt = dismissals.current;

    setFailure(null);
    setSaving(true);
    const saved = card
      ? // An account's form does not show the closing day, so editing one
        // leaves the stored value alone.
        await updateCard(card.id, {
          ...data,
          ...(!values.isAccount && { closingDay }),
        })
      : // The API requires a closing day even from an account, which has none.
        await createCard({
          ...data,
          closingDay: values.isAccount ? 1 : closingDay,
        });
    setSaving(false);

    // With the dialog gone, the page is where the outcome has to show.
    if (openedAt !== dismissals.current) return;
    if (saved) {
      close();
    } else {
      // Moved in here: behind the backdrop it is easy to miss.
      setFailure(useCardsStore.getState().error);
      useCardsStore.setState({ error: null });
    }
  };

  return (
    <Modal
      show={show}
      onHide={close}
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
        {failure && (
          <Alert variant="danger" className="w-100">
            {failure}
          </Alert>
        )}
        <Button variant="secondary" onClick={close}>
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
