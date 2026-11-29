import { PanelList } from "../../shared/ui/PanelList";
import "./Habits.css";

/** Main screen of Habits: one panel per sub-module. See documentation: Modules/Habits. */
export function HabitsScreen() {
  return (
    <div className="habits">
      <header className="screen-header">
        <h1 className="screen-title">Nawyki</h1>
      </header>
      <PanelList
        panels={[
          { icon: "🎯", label: "Cele", to: "/habits/goals" },
          { icon: "🚫", label: "Limity", to: "/habits/limits" },
          { icon: "⏱️", label: "Liczniki", to: "/habits/counters" },
          { icon: "📊", label: "Statystyki", to: "/habits/statistics" },
          { icon: "⚙️", label: "Ustawienia", to: "/habits/settings" },
        ]}
      />
    </div>
  );
}
