import { PanelList } from "../../shared/ui/PanelList";
import "./Tasks.css";

/** Main screen of Tasks: one panel per sub-module. A panel without a screen yet is shown greyed out, not clickable. */
export function TasksScreen() {
  return (
    <div className="tasks">
      <header className="screen-header">
        <h1 className="screen-title">Zadania</h1>
      </header>
      <PanelList
        panels={[
          { icon: "📅", label: "Aktualne zadania", to: "/tasks/current" },
          { icon: "📝", label: "Zadania" },
          { icon: "🔁", label: "Zadania cykliczne", to: "/tasks/recurring" },
        ]}
      />
    </div>
  );
}
