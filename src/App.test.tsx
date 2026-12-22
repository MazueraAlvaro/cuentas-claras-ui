import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";

// Replaces the Create React App scaffold test, which rendered <App /> with no
// Router (so <Routes> threw) and looked for a "learn react" link this app
// never had. It had been failing since the app was built; the axios parse
// error was hiding the real reason.
test("renders the login route", () => {
  render(
    <MemoryRouter initialEntries={["/login"]}>
      <App />
    </MemoryRouter>
  );

  expect(screen.getByText(/Correo electrónico/i)).toBeInTheDocument();
});
