import { MODULES } from "../../app/modules";
import { ComingSoon } from "../../shared/ui/ComingSoon";
import { PanelList } from "../../shared/ui/PanelList";

/** "Więcej" — modules that are not in the phone's bottom bar. */
export function MoreScreen() {
  const modules = MODULES.filter((m) => !m.inBottomBar);

  if (modules.length === 0) {
    return <ComingSoon icon="☰" title="Więcej" text="Tu pojawią się kolejne moduły." />;
  }

  return (
    <div className="more">
      <header className="screen-header">
        <h1 className="screen-title">Więcej</h1>
      </header>
      <PanelList panels={modules.map((m) => ({ icon: m.icon, label: m.label, to: m.path }))} />
    </div>
  );
}
