import React from "react";
import { Alert, Button, Card, Col, Container, Form, Row } from "react-bootstrap";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { env } from "../../config/env";
import { Footer } from "../Layout/Footer";

const validationSchema = Yup.object({
  name: Yup.string().required("Campo requerido"),
  email: Yup.string().email("Correo inválido").required("Campo requerido"),
  password: Yup.string()
    .min(6, "Mínimo 6 caracteres")
    .required("Campo requerido"),
  confirmPassword: Yup.string()
    .oneOf([Yup.ref("password")], "Las contraseñas no coinciden")
    .required("Campo requerido"),
});

export const Register: React.FC = () => {
  const navigate = useNavigate();

  const formik = useFormik({
    initialValues: { name: "", email: "", password: "", confirmPassword: "" },
    validationSchema,
    onSubmit: async (values, { setStatus }) => {
      try {
        await axios.post(`${env?.REACT_APP_API_URL}/api/auth/register`, {
          name: values.name,
          email: values.email,
          password: values.password,
        });
        navigate("/login");
      } catch (error: any) {
        const message =
          error?.response?.status === 409
            ? "El correo ya está registrado"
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
                      Crear cuenta
                    </h3>
                  </Card.Header>
                  <Card.Body>
                    {formik.status && (
                      <Alert variant="danger">{formik.status}</Alert>
                    )}
                    <Form onSubmit={formik.handleSubmit}>
                      <Form.Group className="mb-3" controlId="name">
                        <Form.Label>Nombre</Form.Label>
                        <Form.Control
                          type="text"
                          placeholder="Tu nombre"
                          {...formik.getFieldProps("name")}
                          isInvalid={formik.touched.name && !!formik.errors.name}
                        />
                        <Form.Control.Feedback type="invalid">
                          {formik.errors.name}
                        </Form.Control.Feedback>
                      </Form.Group>
                      <Form.Group className="mb-3" controlId="email">
                        <Form.Label>Correo electrónico</Form.Label>
                        <Form.Control
                          type="email"
                          placeholder="correo@ejemplo.com"
                          {...formik.getFieldProps("email")}
                          isInvalid={formik.touched.email && !!formik.errors.email}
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
                      <Form.Group className="mb-3" controlId="confirmPassword">
                        <Form.Label>Confirmar contraseña</Form.Label>
                        <Form.Control
                          type="password"
                          placeholder="••••••••"
                          {...formik.getFieldProps("confirmPassword")}
                          isInvalid={
                            formik.touched.confirmPassword &&
                            !!formik.errors.confirmPassword
                          }
                        />
                        <Form.Control.Feedback type="invalid">
                          {formik.errors.confirmPassword}
                        </Form.Control.Feedback>
                      </Form.Group>
                      <div className="d-grid mt-4">
                        <Button
                          variant="primary"
                          type="submit"
                          disabled={formik.isSubmitting}
                        >
                          {formik.isSubmitting ? "Registrando..." : "Registrarse"}
                        </Button>
                      </div>
                    </Form>
                  </Card.Body>
                  <Card.Footer className="text-center py-3">
                    <span className="text-muted small">
                      ¿Ya tienes cuenta?{" "}
                      <Link to="/login">Iniciar sesión</Link>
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
