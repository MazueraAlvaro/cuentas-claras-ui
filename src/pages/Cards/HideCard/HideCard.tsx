import React, { useRef, useState } from "react";
import { Alert, Button, Modal } from "react-bootstrap";
import { CreditCard } from "../../../interfaces/creditCard.interface";
import { useCardsStore } from "../../../stores/cards.store";

export interface HideWarning {
  card: CreditCard;
  notes: string[];
}

interface HideCardProps {
  warning?: HideWarning;
  show: boolean;
  onHide: () => void;
}

// Warns before hiding; it never stops the owner from doing it.
export const HideCard: React.FC<HideCardProps> = ({
  warning,
  show,
  onHide,
}) => {
  const setArchived = useCardsStore((state) => state.setArchived);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  // Tells a save that answers late that its dialog is no longer there.
  const dismissals = useRef(0);

  const close = () => {
    dismissals.current++;
    setFailure(null);
    onHide();
  };

  const confirm = async (card: CreditCard) => {
    const openedAt = dismissals.current;

    setFailure(null);
    setSaving(true);
    const saved = await setArchived(card.id, true);
    setSaving(false);

    // With the dialog gone, the page is where the outcome has to show.
    if (openedAt !== dismissals.current) return;
    if (saved) {
      close();
    } else {
      setFailure(useCardsStore.getState().error);
      useCardsStore.setState({ error: null });
    }
  };

  return (
    <Modal
      show={show}
      onHide={close}
      aria-labelledby="hide-card-title"
      centered
    >
      <Modal.Header closeButton>
        <Modal.Title id="hide-card-title">
          Ocultar {warning?.card.name}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {warning?.notes.map((note, index) => (
          <Alert key={index} variant="warning">
            {note}
          </Alert>
        ))}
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
          variant="primary"
          disabled={saving}
          onClick={() => warning && confirm(warning.card)}
        >
          Ocultar
        </Button>
      </Modal.Footer>
    </Modal>
  );
};
