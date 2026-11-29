import { PanelList } from "../../shared/ui/PanelList";
import "./TrainingScreen.css";

/** Main screen of Training: one panel per sub-module. */
export function TrainingScreen() {
  return (
    <div className="training">
      <h1 className="training-title">Trening</h1>
      <PanelList
        panels={[
          { icon: "👤", label: "Profil", to: "/training/profile" },
          { icon: "💪", label: "Ćwiczenia", to: "/training/exercises" },
        ]}
      />
    </div>
  );
}
