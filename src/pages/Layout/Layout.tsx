import React, { useState } from "react";
import { TopNav } from "./TopNav";
import { SideNav } from "./SideNav";
import { Footer } from "./Footer";
import { Outlet } from "react-router-dom";

export const Layout: React.FC = () => {
  const [toggled, setToggled] = useState(false);

  const handleToggle = () => setToggled((prev) => !prev);
  const handleClose = () => setToggled(false);

  return (
    <div className={toggled ? "sb-sidenav-toggled" : ""}>
      <TopNav onToggle={handleToggle} />
      <div id="layoutSidenav">
        <SideNav onLinkClick={handleClose} />
        <div id="layoutSidenav_content" onClick={toggled ? handleClose : undefined}>
          <main>
            <div className="container-fluid px-4">
              <Outlet />
            </div>
          </main>
          <Footer />
        </div>
      </div>
    </div>
  );
};
