import React, { useEffect } from "react";
import { Accordion, Alert, Card, Col, Row, Spinner, Table } from "react-bootstrap";
import { Link, useParams } from "react-router-dom";
import { useBudgetStore } from "../../../stores/budget.store";
import {
  cashExpenseLines,
  chargedToCardLines,
  paymentMonthOf,
} from "../../../utils/budget.util";
import { currencyFormat } from "../../../utils/currency-format";
import { monthAbbreviationByMonthIndex } from "../../../utils/date-format";
import { CardPaymentRow } from "./CardPaymentRow";
import { EstimateFigure } from "./EstimateFigure";

/**
 * How far a month is from this one, in months. The Dashboard keeps its month
 * in useState with a [-1, 0, +1] selector and takes no parameter, so only
 * those three can be reached from here; a link from any other month would
 * land on a Dashboard showing something else.
 */
const monthsFromNow = (year: number, month: number): number => {
  const today = new Date();
  return year * 12 + month - (today.getFullYear() * 12 + today.getMonth() + 1);
};

export const BudgetMonth: React.FC = () => {
  const { year: yearParam, month: monthParam } = useParams();
  const month = useBudgetStore((state) => state.month);
  const year = useBudgetStore((state) => state.year);
  const loading = useBudgetStore((state) => state.loading);
  const error = useBudgetStore((state) => state.error);
  const loadMonth = useBudgetStore((state) => state.loadMonth);

  const requestedYear = Number(yearParam);
  const requestedMonth = Number(monthParam);

  useEffect(() => {
    loadMonth(requestedYear, requestedMonth);
  }, [requestedYear, requestedMonth, loadMonth]);

  // monthAbbreviationByMonthIndex is typed `string` but returns undefined
  // outside 1..12, and "Presupuesto undefined 2027" reads as a broken app
  // rather than a wrong URL. Same for a year that is not a number.
  const monthName =
    requestedMonth >= 1 && requestedMonth <= 12
      ? monthAbbreviationByMonthIndex(requestedMonth - 1)
      : monthParam;
  const yearName = Number.isFinite(requestedYear) ? requestedYear : yearParam;
  const title = `${monthName} ${yearName}`;

  const loaded =
    month !== null &&
    month.year === requestedYear &&
    month.month === requestedMonth;

  // Only when the year is already in the store — arriving from the year screen
  // puts it there. Loading twelve months just to label this block would cost
  // about a thousand queries, so without it the block says the money leaves
  // later without naming a month it cannot know.
  const paymentOf = (expenseId: number) =>
    year !== null && month !== null && year.year === month.year
      ? paymentMonthOf(year, expenseId, month.month)
      : null;

  return (
    <>
      <h1 className="mt-4">Presupuesto {title}</h1>
      <ol className="breadcrumb mb-4">
        <li className="breadcrumb-item">
          <Link to={`/budget/${requestedYear}`}>Presupuesto {yearName}</Link>
        </li>
        <li className="breadcrumb-item active">{title}</li>
      </ol>

      {error && <Alert variant="danger">{error}</Alert>}

      {loading && !loaded && (
        <div className="text-center py-5">
          <Spinner animation="border" role="status" />
        </div>
      )}

      {loaded && month && (
        <>
          <Card className="mb-4">
            <Card.Body>
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <span>
                  {month.source === "real" ? (
                    <span className="badge bg-secondary">real</span>
                  ) : (
                    <span className="badge bg-info text-dark">proyectado</span>
                  )}
                  <span className="text-muted small ms-2">
                    {month.source === "real"
                      ? "armado con las filas que ya existen de este mes"
                      : "proyectado desde los gastos e ingresos declarados"}
                  </span>
                </span>
                {Math.abs(monthsFromNow(month.year, month.month)) <= 1 && (
                  <Link to="/" className="btn btn-sm btn-outline-primary">
                    Ir a pagar este mes
                    <i className="fas fa-arrow-right ms-2"></i>
                  </Link>
                )}
              </div>

              <Row className="text-center g-3">
                <Col xs={12} md={4}>
                  <div className="text-muted small">Ingresos</div>
                  <div className="h5 m-0">
                    {currencyFormat(month.totalIncomes)}
                  </div>
                </Col>
                <Col xs={12} md={4}>
                  <div className="text-muted small">Salida de caja</div>
                  <div className="h5 m-0">
                    {currencyFormat(month.cashOutflow)}
                  </div>
                </Col>
                <Col xs={12} md={4}>
                  <div className="text-muted small text-uppercase fw-bold">
                    Libre
                  </div>
                  <div
                    className={`h2 m-0 ${
                      month.freeAmount < 0 ? "text-danger" : "text-success"
                    }`}
                  >
                    {currencyFormat(month.freeAmount)}
                  </div>
                </Col>
              </Row>
            </Card.Body>
          </Card>

          <Card className="mb-4">
            <Card.Header>
              <Card.Title as="h2" className="m-0 h6">Ingresos del mes</Card.Title>
            </Card.Header>
            <Card.Body className="p-0">
              {month.incomes.length === 0 ? (
                <p className="text-muted small m-0 p-3">
                  Sin ingresos en este mes.
                </p>
              ) : (
                <Table responsive hover className="mb-0 align-middle">
                  <tbody>
                    {month.incomes.map((line) => (
                      <tr key={line.id}>
                        <td>{line.name}</td>
                        <td className="text-end">
                          <EstimateFigure estimate={line.estimate} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card.Body>
          </Card>

          <Card className="mb-4">
            <Card.Header>
              <Card.Title as="h2" className="m-0 h6">Gastos de caja</Card.Title>
              <span className="text-muted small">
                Lo que sale de la cuenta este mes y no es el pago de una
                tarjeta.
              </span>
            </Card.Header>
            <Card.Body className="p-0">
              {cashExpenseLines(month).length === 0 ? (
                <p className="text-muted small m-0 p-3">
                  Sin gastos de caja en este mes.
                </p>
              ) : (
                <Table responsive hover className="mb-0 align-middle">
                  <tbody>
                    {cashExpenseLines(month).map((line) => (
                      <tr key={line.id}>
                        <td>{line.name}</td>
                        <td className="text-end">
                          <EstimateFigure estimate={line.estimate} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card.Body>
          </Card>

          <Card className="mb-4">
            <Card.Header>
              <Card.Title as="h2" className="m-0 h6">Pagos de tarjeta</Card.Title>
              <span className="text-muted small">
                Despliegue cada tarjeta para ver de qué está hecho su pago.
              </span>
            </Card.Header>
            <Card.Body className={month.cardPayments.length === 0 ? "" : "p-0"}>
              {month.cardPayments.length === 0 ? (
                <p className="text-muted small m-0">
                  Sin pagos de tarjeta en este mes.
                </p>
              ) : (
                <Accordion flush>
                  {month.cardPayments.map((payment) => (
                    <CardPaymentRow
                      key={payment.creditCardId}
                      payment={payment}
                      eventKey={String(payment.creditCardId)}
                      paidBy={
                        month.expenses.find(
                          (line) =>
                            line.paymentForCreditCardId === payment.creditCardId
                        ) ?? null
                      }
                    />
                  ))}
                </Accordion>
              )}
            </Card.Body>
          </Card>

          <Card className="mb-4">
            <Card.Header>
              <Card.Title as="h2" className="m-0 h6">
                Cargado a tarjeta este mes
              </Card.Title>
              <span className="text-muted small">
                No suma a los totales de arriba: es lo que se carga ahora y sale
                después con el pago de la tarjeta.
              </span>
            </Card.Header>
            <Card.Body className="p-0">
              {chargedToCardLines(month).length === 0 ? (
                <p className="text-muted small m-0 p-3">
                  Nada cargado a tarjeta en este mes.
                </p>
              ) : (
                <Table responsive hover className="mb-0 align-middle">
                  <tbody>
                    {chargedToCardLines(month).map((line) => {
                      const payment = paymentOf(line.id);
                      return (
                        <tr key={line.id}>
                          <td>{line.name}</td>
                          <td className="text-muted small">
                            {payment
                              ? `sale en ${monthAbbreviationByMonthIndex(
                                  payment.month - 1
                                )} con el pago ${payment.cardName}`
                              : "sale en un extracto posterior"}
                          </td>
                          <td className="text-end">
                            <EstimateFigure estimate={line.estimate} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
              )}
            </Card.Body>
          </Card>
        </>
      )}
    </>
  );
};
