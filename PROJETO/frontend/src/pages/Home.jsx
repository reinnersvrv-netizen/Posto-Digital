import { Fuel, Menu } from "lucide-react";

export default function Home({ onMenu }) {
  return (
    <div className="welcome-page">
      <button className="icon-btn menu-toggle welcome-menu" onClick={onMenu} aria-label="Abrir menu">
        <Menu size={18} />
      </button>
      <div className="welcome-hero">
        <div className="welcome-mark">
          <Fuel size={52} strokeWidth={2} />
        </div>
        <h1>POSTO</h1>
        <p>INTELIGENTE</p>
      </div>
    </div>
  );
}
