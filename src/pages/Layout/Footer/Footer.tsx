export const Footer: React.FC = () => {
  return (
    <footer className="py-4 bg-light mt-auto">
      <div className="container-fluid px-4">
        <div className="d-flex align-items-center justify-content-between small">
          <div className="text-muted">Copyright &copy; Cuentas Claras {new Date().getFullYear()}</div>
        </div>
      </div>
    </footer>
  );
};
