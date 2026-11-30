import { PanelList } from "../../shared/ui/PanelList";

/** Main screen of Training: one panel per sub-module. */
export function TrainingScreen() {
  return (
    <div className="training">
      <header className="screen-header">
        <h1 className="screen-title">Trening</h1>
      </header>
      <PanelList
        panels={[
          { icon: "👤", label: "Profil", to: "/training/profile" },
          { icon: "💪", label: "Ćwiczenia", to: "/training/exercises" },
          { icon: "📝", label: "Plan treningowy", to: "/training/plan" },
        ]}
      />
    </div>
  );
}
