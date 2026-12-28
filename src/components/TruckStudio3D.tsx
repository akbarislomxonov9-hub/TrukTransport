import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  DoorOpen,
  Lightbulb,
  Pause,
  Play,
} from "lucide-react";
import {
  buildTruckStudio,
  type TruckFinishId,
  type TruckStudioController,
  type TruckViewId,
} from "../truck3d/buildTruckStudio";

const FINISHES: { id: TruckFinishId; label: string; color: string }[] = [
  { id: "terra", label: "Terrakota", color: "#e27657" },
  { id: "cobalt", label: "Kobalt", color: "#2f63ff" },
  { id: "obsidian", label: "Qora", color: "#1c2230" },
  { id: "ivory", label: "Ivori", color: "#f2ebdd" },
];

const VIEWS: { id: TruckViewId; label: string }[] = [
  { id: "hero", label: "Umumiy" },
  { id: "side", label: "Yon" },
  { id: "front", label: "Old" },
  { id: "rear", label: "Orqa" },
  { id: "top", label: "Yuqori" },
];

export function TruckStudio3D() {
  const hostRef = useRef<HTMLDivElement>(null);
  const ctrlRef = useRef<TruckStudioController | null>(null);
  const [finish, setFinish] = useState<TruckFinishId>("terra");
  const [driving, setDriving] = useState(true);
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [lightsOn, setLightsOn] = useState(true);
  const [view, setView] = useState<TruckViewId>("hero");
  const [dockOpen, setDockOpen] = useState(true);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    ctrlRef.current = buildTruckStudio(host);
    return () => {
      ctrlRef.current?.dispose();
      ctrlRef.current = null;
    };
  }, []);

  const pickFinish = (id: TruckFinishId) => {
    setFinish(id);
    ctrlRef.current?.setFinish(id);
  };

  const toggleDriving = () => {
    const next = !driving;
    setDriving(next);
    ctrlRef.current?.setDriving(next);
  };

  const toggleDoors = () => {
    const next = !doorsOpen;
    setDoorsOpen(next);
    ctrlRef.current?.setDoorsOpen(next);
    if (next) {
      setView("rear");
      ctrlRef.current?.focusView("rear");
    }
  };

  const toggleLights = () => {
    const next = !lightsOn;
    setLightsOn(next);
    ctrlRef.current?.setLightsOn(next);
  };

  const pickView = (v: TruckViewId) => {
    setView(v);
    ctrlRef.current?.focusView(v);
  };

  return (
    <section
      id="truck-3d"
      className="tk-studio"
      aria-label="Interaktiv 3D yuk mashinasi modeli"
    >
      {/* Isolated WebGL canvas host */}
      <div ref={hostRef} className="tk-studio-canvas" />

      {/* Minimal top-left title (unobstructed center viewport) */}
      <div className="tk-studio-head">
        <p className="tk-studio-kicker">
          Interaktiv 3D fura · Aylantiring va eshiklarni ochib ko‘ring
        </p>
        <h2 className="tk-studio-title">
          3D Yuk <span>mashinasi</span> studiyasi
        </h2>
      </div>

      {/* Unified collapsible bottom control dock */}
      <div className={`tk-studio-dock-wrap${dockOpen ? "" : " is-collapsed"}`}>
        <button
          type="button"
          className="tk-studio-toggle"
          onClick={() => setDockOpen((v) => !v)}
          aria-expanded={dockOpen}
        >
          {dockOpen ? (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Yashirish</span>
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Boshqaruv</span>
            </>
          )}
        </button>

        <div className="tk-studio-dock" role="toolbar" aria-label="3D fura boshqaruvi">
          <div className="tk-studio-swatches" role="group" aria-label="Rang tanlash">
            {FINISHES.map((f) => (
              <button
                key={f.id}
                type="button"
                title={f.label}
                aria-label={f.label}
                className={`tk-swatch${finish === f.id ? " is-active" : ""}`}
                style={{ backgroundColor: f.color }}
                onClick={() => pickFinish(f.id)}
              />
            ))}
          </div>

          <span className="tk-studio-sep" aria-hidden="true" />

          <div className="tk-studio-group">
            <button
              type="button"
              className={`tk-studio-btn${driving ? " is-active" : ""}`}
              onClick={toggleDriving}
            >
              {driving ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>Yurish</span>
            </button>
            <button
              type="button"
              className={`tk-studio-btn${doorsOpen ? " is-active" : ""}`}
              onClick={toggleDoors}
            >
              <DoorOpen className="w-3.5 h-3.5" />
              <span>Eshiklar</span>
            </button>
            <button
              type="button"
              className={`tk-studio-btn${lightsOn ? " is-active" : ""}`}
              onClick={toggleLights}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>Fara</span>
            </button>
          </div>

          <span className="tk-studio-sep" aria-hidden="true" />

          <div className="tk-studio-group">
            {VIEWS.map((v) => (
              <button
                key={v.id}
                type="button"
                className={`tk-studio-btn${view === v.id ? " is-active" : ""}`}
                onClick={() => pickView(v.id)}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
