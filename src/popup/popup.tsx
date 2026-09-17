import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

function Popup() {
  return (
    <div className="placeholder">
      <p>Fillora — coming soon.</p>
    </div>
  );
}

const root = document.getElementById("root");
if (!root) {
  throw new Error("Popup root element not found");
}

createRoot(root).render(
  <StrictMode>
    <Popup />
  </StrictMode>,
);
