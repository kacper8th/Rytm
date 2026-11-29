import { PanelList } from "../../shared/ui/PanelList";
import "./Tasks.css";

/** Main screen of Tasks: one panel per sub-module. A panel without a screen yet is shown greyed out, not clickable. */
export function TasksScreen() {
  return (
    <div className="tasks">
      <h1 className="tasks-title tasks-hub-title">Zadania</h1>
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
