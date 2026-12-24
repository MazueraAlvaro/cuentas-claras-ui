import React from "react";
import { Formik, FormikHelpers } from "formik";
import { Col, Form, Row } from "react-bootstrap";
import * as Yup from "yup";
import { CreditCard } from "../../../interfaces/creditCard.interface";

// An emptied number input holds "".
export interface CardFormValues {
  name: string;
  bank: string;
  franchise: string;
  lastDigits: string;
  limit: number | "";
  closingDay: number | "";
  isAccount: boolean;
}

interface CardFormProps {
  card?: CreditCard;
  onSubmit: (values: CardFormValues) => Promise<void>;
}

const wholeNumber = () =>
  Yup.number().integer("Debe ser un número entero").required("Requerido");

const requiredText = () => Yup.string().trim().required("Requerido");

// The API takes empty text, but a card nobody can tell apart is useless. The
// franchise is left optional: a savings account has none.
const cardFormSchema = Yup.object().shape({
  name: requiredText(),
  bank: requiredText(),
  lastDigits: requiredText(),
  limit: wholeNumber().min(0, "Mínimo 0"),
  // Hidden for an account, so whatever was typed there must not block it.
  closingDay: Yup.mixed().when("isAccount", {
    is: false,
    then: () => wholeNumber().min(1, "Mínimo 1").max(31, "Máximo 31"),
  }),
});

const textFields = [
  { name: "name", label: "Nombre" },
  { name: "bank", label: "Banco" },
  { name: "franchise", label: "Franquicia" },
  { name: "lastDigits", label: "Últimos 4" },
] as const;

export const CardForm: React.FC<CardFormProps> = ({ card, onSubmit }) => {
  const handleSubmit = (
    values: CardFormValues,
    { setSubmitting }: FormikHelpers<CardFormValues>
  ) => {
    onSubmit(values).then(() => setSubmitting(false));
  };

  const initialValues: CardFormValues = {
    name: card?.name ?? "",
    bank: card?.bank ?? "",
    franchise: card?.franchise ?? "",
    lastDigits: card?.lastDigits ?? "",
    limit: card?.limit ?? 0,
    closingDay: card?.closingDay ?? "",
    isAccount: card?.isAccount ?? false,
  };

  return (
    <Formik
      onSubmit={handleSubmit}
      initialValues={initialValues}
      validationSchema={cardFormSchema}
    >
      {({ handleSubmit, handleChange, values, errors }) => (
        <Form noValidate onSubmit={handleSubmit} id="card-form">
          <Form.Group as={Row} className="mb-3">
            <Col sm={{ span: 9, offset: 3 }}>
              <Form.Check
                type="checkbox"
                id="card-isAccount"
                label="Es una cuenta"
                name="isAccount"
                checked={values.isAccount}
                onChange={handleChange}
              />
            </Col>
          </Form.Group>
          {textFields.map(({ name, label }) => (
            <Form.Group
              as={Row}
              className="mb-3"
              controlId={`card-${name}`}
              key={name}
            >
              <Form.Label column sm={3}>
                {label}
              </Form.Label>
              <Col sm={9}>
                <Form.Control
                  type="text"
                  name={name}
                  value={values[name]}
                  onChange={handleChange}
                  autoComplete="off"
                  isInvalid={!!errors[name]}
                />
                <Form.Control.Feedback type="invalid">
                  {errors[name]}
                </Form.Control.Feedback>
              </Col>
            </Form.Group>
          ))}
          <Form.Group as={Row} className="mb-3" controlId="card-limit">
            <Form.Label column sm={3}>
              Cupo
            </Form.Label>
            <Col sm={9}>
              <Form.Control
                type="number"
                name="limit"
                value={values.limit}
                onChange={handleChange}
                isInvalid={!!errors.limit}
              />
              <Form.Control.Feedback type="invalid">
                {errors.limit}
              </Form.Control.Feedback>
            </Col>
          </Form.Group>
          {!values.isAccount && (
            <Form.Group as={Row} className="mb-3" controlId="card-closingDay">
              <Form.Label column sm={3}>
                Día de corte
              </Form.Label>
              <Col sm={9}>
                <Form.Control
                  type="number"
                  name="closingDay"
                  value={values.closingDay}
                  onChange={handleChange}
                  isInvalid={!!errors.closingDay}
                />
                <Form.Control.Feedback type="invalid">
                  {errors.closingDay}
                </Form.Control.Feedback>
              </Col>
            </Form.Group>
          )}
        </Form>
      )}
    </Formik>
  );
};
