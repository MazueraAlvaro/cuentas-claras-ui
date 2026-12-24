import React from "react";
import { Routes, Route } from "react-router-dom";
import "./App.css";
import { Dashboard } from "./pages/Dashboard";
import { Layout } from "./pages/Layout";
import { Expenses } from "./pages/Expenses";
import { Incomes } from "./pages/Incomes";
import { Accumulated } from "./pages/Accumulated";
import { Transactions } from "./pages/Transactions";
import { BudgetYear } from "./pages/Budget/BudgetYear";
import { BudgetMonth } from "./pages/Budget/BudgetMonth";
import { Settings } from "./pages/Settings";
import { Cards } from "./pages/Cards";
import { Login } from "./pages/Login";
import { Register } from "./pages/Register";
import { ProtectedRoute } from "./components/ProtectedRoute/ProtectedRoute";

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="/expenses" element={<Expenses />} />
          <Route path="/incomes" element={<Incomes />} />
          <Route path="/accumulated" element={<Accumulated />} />
          <Route path="/transactions" element={<Transactions />} />
          <Route path="/budget" element={<BudgetYear />} />
          <Route path="/budget/:year" element={<BudgetYear />} />
          <Route path="/budget/:year/:month" element={<BudgetMonth />} />
          <Route path="/tarjetas" element={<Cards />} />
          <Route path="/ajustes" element={<Settings />} />
        </Route>
      </Route>
    </Routes>
  );
}

export default App;
