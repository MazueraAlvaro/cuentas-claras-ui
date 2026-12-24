import { Formik, FormikHelpers } from "formik";
import axios from "axios";
import { omit } from "lodash";
import { useEffect, useState } from "react";
import { Col, Form, Row } from "react-bootstrap";
import * as Yup from "yup";
import {
  Expense,
  ExpenseInitialValues,
  ExpenseType,
} from "../../../interfaces/expenses.interface";
import { env } from "../../../config/env";
import { CreditCard } from "../../../interfaces/creditCard.interface";
import {
  FREQUENCY_LABELS,
  Frequency,
  MONTH_LABELS,
  needsAnchorMonth,
} from "../../../interfaces/frequency.enum";

interface ExpenseFormProps {
  expense: Expense | null;
  onSubmit: (values: ExpenseInitialValues) => Promise<boolean>;
}

export const ExpenseForm: React.FC<ExpenseFormProps> = ({
  expense,
  onSubmit,
}) => {
  const handleSubmit = (
    values: ExpenseInitialValues,
    { setSubmitting }: FormikHelpers<ExpenseInitialValues>,
  ) => {
    onSubmit(values).then(() => setSubmitting(false));
  };

  const [expenseTypes, setExpenseTypes] = useState<ExpenseType[]>([]);
  const [creditCards, setCreditCards] = useState<CreditCard[]>([]);

  const getInitialValues = (): ExpenseInitialValues => {
    if (expense) {
      return {
        ...omit(expense, ["id"]),
        expenseType: expense.expenseType.id,
        startAt: expense.startAt ?? "",
        endAt: expense.endAt ?? "",
        // Selects hold "" for "not set"; null would render as a blank option
        // that cannot be told apart from a real choice.
        frequency: expense.frequency ?? "",
        anchorMonth: expense.anchorMonth ?? "",
        projectable: expense.projectable ?? true,
        creditCardId: expense.creditCardId ?? "",
        paymentForCreditCardId: expense.paymentForCreditCardId ?? "",
      };
    }
    return {
      name: "",
      description: "",
      amount: 0,
      isRecurring: false,
      startAt: "",
      endAt: "",
      dueDay: 1,
      expenseType: 0,
      frequency: "",
      anchorMonth: "",
      projectable: true,
      creditCardId: "",
      paymentForCreditCardId: "",
    };
  };

  const expenseFormSchema = Yup.object().shape({
    name: Yup.string().required("Requerido"),
    amount: Yup.number()
      .min(0, "Minimo 0")
      .integer("Debe ser numero entero")
      .required("Requerido"),
    isRecurring: Yup.boolean().required("Requerido"),
    startAt: Yup.date()
      .typeError("Fecha no válida")
      .when(["isRecurring", "frequency"], {
        // A one-time expense is pinned to the month of its startAt, so the API
        // rejects it without one.
        is: (isRecurring: boolean, frequency: string) =>
          isRecurring || frequency === Frequency.ONE_TIME,
        then: (schema) => schema.required("Requerido"),
      }),
    endAt: Yup.date().typeError("Fecha no válida"),
    dueDay: Yup.number()
      .integer("Debe ser un numero entero")
      .min(1, "Minimo 1")
      .max(31, "Maximo 31")
      .when(["isRecurring", "frequency"], {
        is: (isRecurring: boolean, frequency: string) =>
          isRecurring || frequency === Frequency.ONE_TIME,
        then: (schema) => schema.required("Requerido"),
      }),
    frequency: Yup.string().oneOf(
      [...Object.values(Frequency), ""],
      "Periodicidad no válida",
    ),
    anchorMonth: Yup.number()
      .transform((value, original) => (original === "" ? undefined : value))
      .when("frequency", {
        is: (frequency: string) => needsAnchorMonth(frequency as Frequency),
        then: (schema) =>
          schema
            .required("Requerido")
            .integer("Debe ser un numero entero")
            .min(1, "Minimo 1")
            .max(12, "Maximo 12"),
      }),
    projectable: Yup.boolean(),
    creditCardId: Yup.number().transform((value, original) =>
      original === "" ? undefined : value,
    ),
    paymentForCreditCardId: Yup.number().transform((value, original) =>
      original === "" ? undefined : value,
    ),
    expenseType: Yup.number()
      .required("Requerido")
      .min(1, "Seleccione un tipo de gasto"),
    description: Yup.string(),
  });

  useEffect(() => {
    axios
      .get(`${env?.REACT_APP_API_URL}/api/expenses/types`)
      .then(({ data }) => setExpenseTypes(data));
    axios
      .get(
        `${env?.REACT_APP_API_URL}/api/transactions/credit-cards?includeArchived=true`,
      )
      .then(({ data }) => setCreditCards(data))
      .catch(() => setCreditCards([]));
  }, []);

  // A hidden card takes no new charges, but an expense already charged to one
  // keeps it. The saved expense decides, not the current value, so trying
  // another choice does not take away the way back.
  const chargeableCards = creditCards.filter(
    (creditCard) =>
      !creditCard.archivedAt || creditCard.id === expense?.creditCardId,
  );

  const cardOption = (creditCard: CreditCard) => (
    <option key={creditCard.id} value={creditCard.id}>
      {creditCard.name}
      {creditCard.archivedAt ? " (oculta)" : ""}
    </option>
  );

  return (
    <Formik
      onSubmit={handleSubmit}
      initialValues={getInitialValues()}
      validationSchema={expenseFormSchema}
    >
      {({ handleSubmit, handleChange, values, touched, errors }) => (
        <Form noValidate onSubmit={handleSubmit} id="expense-form">
          <Form.Group as={Row} className="mb-3">
            <Form.Label column sm={3}>
              Nombre
            </Form.Label>
            <Col sm={9}>
              <Form.Control
                type="text"
                placeholder="Nombre del gasto"
                value={values.name}
                onChange={handleChange}
                isValid={touched.name && !errors.name}
                isInvalid={!!errors.name}
                name="name"
                autoComplete="off"
              />
              <Form.Control.Feedback type="invalid">
                {errors.name}
              </Form.Control.Feedback>
            </Col>
          </Form.Group>
          <Form.Group as={Row} className="mb-3">
            <Form.Label column sm={3}>
              Monto
            </Form.Label>
            <Col sm={9}>
              <Form.Control
                type="number"
                placeholder="Monto del gasto"
                value={values.amount}
                onChange={handleChange}
                isValid={touched.amount && !errors.amount}
                isInvalid={!!errors.amount}
                name="amount"
              />
              <Form.Control.Feedback type="invalid">
                {errors.amount}
              </Form.Control.Feedback>
            </Col>
          </Form.Group>
          <Form.Group as={Row} className="mb-3">
            <Form.Label column sm={3}>
              Recurrente
            </Form.Label>
            <Col sm={9}>
              <Form.Switch
                className="mt-2"
                placeholder="Recurrente"
                checked={values.isRecurring}
                onChange={handleChange}
                isValid={touched.isRecurring && !errors.isRecurring}
                isInvalid={!!errors.isRecurring}
                name="isRecurring"
                size={1}
              />
              <Form.Control.Feedback type="invalid">
                {errors.isRecurring}
              </Form.Control.Feedback>
            </Col>
          </Form.Group>
          {(values.isRecurring || values.frequency === Frequency.ONE_TIME) && (
            <>
              <Form.Group as={Row} className="mb-3">
                <Form.Label column sm={3}>
                  Inicio
                </Form.Label>
                <Col sm={9}>
                  <Form.Control
                    type="text"
                    placeholder="Fecha inicio"
                    value={values.startAt}
                    onChange={handleChange}
                    isValid={touched.startAt && !errors.startAt}
                    isInvalid={!!errors.startAt}
                    name="startAt"
                  />
                  <Form.Control.Feedback type="invalid">
                    {errors.startAt}
                  </Form.Control.Feedback>
                </Col>
              </Form.Group>
              <Form.Group as={Row} className="mb-3">
                <Form.Label column sm={3}>
                  Fin
                </Form.Label>
                <Col sm={9}>
                  <Form.Control
                    type="text"
                    placeholder="Fecha fin"
                    value={values.endAt}
                    onChange={handleChange}
                    isValid={touched.endAt && !errors.endAt}
                    isInvalid={!!errors.endAt}
                    name="endAt"
                  />
                  <Form.Control.Feedback type="invalid">
                    {errors.endAt}
                  </Form.Control.Feedback>
                </Col>
              </Form.Group>
              <Form.Group as={Row} className="mb-3">
                <Form.Label column sm={3}>
                  Vencimiento
                </Form.Label>
                <Col sm={9}>
                  <Form.Control
                    type="number"
                    placeholder="Dia Vencimiento"
                    value={values.dueDay}
                    onChange={handleChange}
                    isValid={touched.dueDay && !errors.dueDay}
                    isInvalid={!!errors.dueDay}
                    name="dueDay"
                  />
                  <Form.Control.Feedback type="invalid">
                    {errors.dueDay}
                  </Form.Control.Feedback>
                </Col>
              </Form.Group>
            </>
          )}
          <hr className="mt-4" />
          <p className="text-muted small mb-3">Presupuesto</p>
          <Form.Group as={Row} className="mb-3">
            <Form.Label column sm={3}>
              Periodicidad
            </Form.Label>
            <Col sm={9}>
              <Form.Select
                value={values.frequency}
                onChange={handleChange}
                isValid={touched.frequency && !errors.frequency}
                isInvalid={!!errors.frequency}
                name="frequency"
              >
                <option value="">Sin definir</option>
                {Object.values(Frequency).map((frequency) => (
                  <option key={frequency} value={frequency}>
                    {FREQUENCY_LABELS[frequency]}
                  </option>
                ))}
              </Form.Select>
              <Form.Text className="text-muted">
                Define en qué meses se proyecta el gasto.
              </Form.Text>
              <Form.Control.Feedback type="invalid">
                {errors.frequency}
              </Form.Control.Feedback>
            </Col>
          </Form.Group>
          {needsAnchorMonth(values.frequency as Frequency) && (
            <Form.Group as={Row} className="mb-3">
              <Form.Label column sm={3}>
                Mes de referencia
              </Form.Label>
              <Col sm={9}>
                <Form.Select
                  value={values.anchorMonth}
                  onChange={handleChange}
                  isValid={touched.anchorMonth && !errors.anchorMonth}
                  isInvalid={!!errors.anchorMonth}
                  name="anchorMonth"
                >
                  <option value="">Seleccione un mes</option>
                  {MONTH_LABELS.map((label, index) => (
                    <option key={label} value={index + 1}>
                      {label}
                    </option>
                  ))}
                </Form.Select>
                <Form.Text className="text-muted">
                  Un mes en que sí ocurre. El resto del ciclo se calcula desde
                  ahí.
                </Form.Text>
                <Form.Control.Feedback type="invalid">
                  {errors.anchorMonth}
                </Form.Control.Feedback>
              </Col>
            </Form.Group>
          )}
          <Form.Group as={Row} className="mb-3">
            <Form.Label column sm={3}>
              Se carga a
            </Form.Label>
            <Col sm={9}>
              <Form.Select
                value={values.creditCardId}
                onChange={handleChange}
                isValid={touched.creditCardId && !errors.creditCardId}
                isInvalid={!!errors.creditCardId}
                name="creditCardId"
              >
                <option value="">Ninguna (sale de la cuenta)</option>
                {chargeableCards.map(cardOption)}
              </Form.Select>
              <Form.Text className="text-muted">
                Si se paga con tarjeta, no sale de la cuenta ese mes: entra al
                pago de esa tarjeta.
              </Form.Text>
              <Form.Control.Feedback type="invalid">
                {errors.creditCardId}
              </Form.Control.Feedback>
            </Col>
          </Form.Group>
          <Form.Group as={Row} className="mb-3">
            <Form.Label column sm={3}>
              Es el pago de
            </Form.Label>
            <Col sm={9}>
              <Form.Select
                value={values.paymentForCreditCardId}
                onChange={handleChange}
                isValid={
                  touched.paymentForCreditCardId &&
                  !errors.paymentForCreditCardId
                }
                isInvalid={!!errors.paymentForCreditCardId}
                name="paymentForCreditCardId"
              >
                <option value="">No es el pago de una tarjeta</option>
                {/* All of them: a card just hidden still has a last statement
                    to pay. */}
                {creditCards.map(cardOption)}
              </Form.Select>
              <Form.Text className="text-muted">
                Marca el gasto con el que pagas esa tarjeta, para poder ver qué
                lo compone.
              </Form.Text>
              <Form.Control.Feedback type="invalid">
                {errors.paymentForCreditCardId}
              </Form.Control.Feedback>
            </Col>
          </Form.Group>
          <Form.Group as={Row} className="mb-3">
            <Form.Label column sm={3}>
              Proyectar
            </Form.Label>
            <Col sm={9}>
              <Form.Check
                type="switch"
                className="mt-2"
                label="Incluir en la proyección del presupuesto"
                checked={values.projectable}
                onChange={handleChange}
                name="projectable"
              />
              <Form.Text className="text-muted">
                Desactívalo para un gasto que ya no quieres proyectar hacia
                adelante.
              </Form.Text>
            </Col>
          </Form.Group>
          <Form.Group as={Row} className="mb-3">
            <Form.Label column sm={3}>
              Tipo
            </Form.Label>
            <Col sm={9}>
              <Form.Select
                value={values.expenseType}
                onChange={handleChange}
                isValid={touched.expenseType && !errors.expenseType}
                isInvalid={!!errors.expenseType}
                name="expenseType"
              >
                <option value={0}>Seleccione tipo de gasto</option>
                {expenseTypes.map((expense) => (
                  <option key={expense.id} value={expense.id}>
                    {expense.name}
                  </option>
                ))}
              </Form.Select>
              <Form.Control.Feedback type="invalid">
                {errors.expenseType}
              </Form.Control.Feedback>
            </Col>
          </Form.Group>
          <Form.Group as={Row} className="mb-3">
            <Form.Label column sm={3}>
              Descripción
            </Form.Label>
            <Col sm={9}>
              <Form.Control
                as="textarea"
                placeholder="Descripción del gasto"
                value={values.description}
                onChange={handleChange}
                isValid={touched.description && !errors.description}
                isInvalid={!!errors.description}
                name="description"
              />
              <Form.Control.Feedback type="invalid">
                {errors.description}
              </Form.Control.Feedback>
            </Col>
          </Form.Group>
        </Form>
      )}
    </Formik>
  );
};
