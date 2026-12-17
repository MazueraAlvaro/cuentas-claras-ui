import React from "react";
import { Alert, Button, Card, Col, Container, Form, Row } from "react-bootstrap";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Link, useNavigate } from "react-router-dom";
import { Footer } from "../Layout/Footer";
import { useAuthStore } from "../../stores/auth.store";

const validationSchema = Yup.object({
  email: Yup.string().email("Correo inválido").required("Campo requerido"),
  password: Yup.string().required("Campo requerido"),
});

export const Login: React.FC = () => {
  const login = useAuthStore((state) => state.login);
  const navigate = useNavigate();

  const formik = useFormik({
    initialValues: { email: "", password: "" },
    validationSchema,
    onSubmit: async (values, { setStatus }) => {
      try {
        await login(values.email, values.password);
        navigate("/");
      } catch (error: any) {
        const message =
          error?.response?.status === 401
            ? "Correo o contraseña incorrectos"
            : "Ocurrió un error, intenta de nuevo";
        setStatus(message);
      }
    },
  });

  return (
    <div id="layoutAuthentication">
      <div id="layoutAuthentication_content">
        <main>
          <Container>
            <Row className="justify-content-center">
              <Col xs={12} sm={10} md={8} lg={5} xl={4}>
                <Card className="shadow-lg border-0 rounded-lg mt-5">
                  <Card.Header>
                    <h3 className="text-center font-weight-light my-4">
                      Cuentas Claras
                    </h3>
                  </Card.Header>
                  <Card.Body>
                    {formik.status && (
                      <Alert variant="danger">{formik.status}</Alert>
                    )}
                    <Form onSubmit={formik.handleSubmit}>
                      <Form.Group className="mb-3" controlId="email">
                        <Form.Label>Correo electrónico</Form.Label>
                        <Form.Control
                          type="email"
                          placeholder="correo@ejemplo.com"
                          {...formik.getFieldProps("email")}
                          isInvalid={
                            formik.touched.email && !!formik.errors.email
                          }
                        />
                        <Form.Control.Feedback type="invalid">
                          {formik.errors.email}
                        </Form.Control.Feedback>
                      </Form.Group>
                      <Form.Group className="mb-3" controlId="password">
                        <Form.Label>Contraseña</Form.Label>
                        <Form.Control
                          type="password"
                          placeholder="••••••••"
                          {...formik.getFieldProps("password")}
                          isInvalid={
                            formik.touched.password && !!formik.errors.password
                          }
                        />
                        <Form.Control.Feedback type="invalid">
                          {formik.errors.password}
                        </Form.Control.Feedback>
                      </Form.Group>
                      <div className="d-grid mt-4">
                        <Button
                          variant="primary"
                          type="submit"
                          disabled={formik.isSubmitting}
                        >
                          {formik.isSubmitting ? "Iniciando..." : "Iniciar sesión"}
                        </Button>
                      </div>
                    </Form>
                  </Card.Body>
                  <Card.Footer className="text-center py-3">
                    <span className="text-muted small">
                      ¿No tienes cuenta?{" "}
                      <Link to="/register">Registrarse</Link>
                    </span>
                  </Card.Footer>
                </Card>
              </Col>
            </Row>
          </Container>
        </main>
      </div>
      <div id="layoutAuthentication_footer">
        <Footer />
      </div>
    </div>
  );
};
