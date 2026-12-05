import {
  DatabaseBackup,
  Gamepad2,
  Monitor,
  Settings2,
  Volume2,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { ErrorBox, Loading, PageTitle } from "../components/common";
import { useData } from "../lib";
import { GeneralSettings } from "./general-settings";
import { DisplaySettings } from "./display-settings";
import { GameDefaultSettings } from "./game-default-settings";
import { BackupSettings } from "./backup-settings";
import { SoundEffectsSettings } from "./sound-effects-settings";
const sections = [
  {
    id: "system",
    label: "General",
    description: "Workspace & shortcuts",
    icon: Settings2,
  },
  {
    id: "games",
    label: "Game defaults",
    description: "Starting game options",
    icon: Gamepad2,
  },
  {
    id: "display",
    label: "Display",
    description: "Theme & audience screen",
    icon: Monitor,
  },
  {
    id: "sound",
    label: "Sound & Feedback",
    description: "Audio & answer effects",
    icon: Volume2,
  },
  {
    id: "backup",
    label: "Backup & restore",
    description: "Saved recovery copies",
    icon: DatabaseBackup,
  },
];
export function SettingsPage() {
  const [params] = useSearchParams();
  const section = sections.some((s) => s.id === params.get("tab"))
    ? params.get("tab")!
    : "system";
  const { data: settings, error, isLoading } = useData("/settings");
  return (
    <div className="settings-workspace">
      <PageTitle
        title="Settings"
        description="Manage your workspace, games and audience experience."
      />
      <nav className="settings-navigation" aria-label="Settings sections">
        {sections.map(({ id, label, description, icon: Icon }) => {
          const next = new URLSearchParams(params);
          next.set("tab", id);
          return (
            <Link
              key={id}
              to={`?${next}`}
              aria-label={label}
              aria-current={section === id ? "page" : undefined}
            >
              <Icon size={20} />
              <span>
                <strong>{label}</strong>
                <small>{description}</small>
              </span>
            </Link>
          );
        })}
      </nav>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : section === "games" ? (
        <GameDefaultSettings />
      ) : section === "sound" ? (
        <SoundEffectsSettings values={settings?.sound} />
      ) : section === "backup" ? (
        <BackupSettings />
      ) : section === "display" ? (
        <DisplaySettings values={settings?.display ?? {}} />
      ) : (
        <GeneralSettings values={settings?.system ?? {}} />
      )}
    </div>
  );
}
