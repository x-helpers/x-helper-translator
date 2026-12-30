import { canSignIn } from "../shared/browser-api";
import { parseBackup, serializeSettings } from "../shared/backup";
import { DriveStore, getToken } from "../shared/google-drive";
import { byId, errorText, setMessage } from "./dom";
import { store } from "./store";

export function initBackup(): void {
  const includeKeys = byId<HTMLInputElement>("includeKeys");
  const driveSave = byId<HTMLButtonElement>("driveSave");
  const driveLoad = byId<HTMLButtonElement>("driveLoad");
  const driveMessage = byId("driveMessage");
  const fileInput = byId<HTMLInputElement>("importFile");
  const fileMessage = byId("fileMessage");

  byId("driveCard").hidden = !canSignIn();

  const restore = async (json: string) => {
    // Check the file first, then merge with whatever is saved at that moment.
    parseBackup(json, store.settings);
    await store.update((current) => parseBackup(json, current));
  };

  const withDrive = async (
    busy: string,
    work: (drive: DriveStore) => Promise<string>
  ) => {
    driveSave.disabled = driveLoad.disabled = true;
    setMessage(driveMessage, busy, "busy");
    try {
      setMessage(driveMessage, await work(new DriveStore(await getToken())));
    } catch (err) {
      setMessage(driveMessage, errorText(err), "error");
    } finally {
      driveSave.disabled = driveLoad.disabled = false;
    }
  };

  driveSave.addEventListener("click", () => {
    void withDrive("Saving to Google Drive…", async (drive) => {
      await drive.save(serializeSettings(store.settings, includeKeys.checked));
      return "Saved to Google Drive.";
    });
  });
  driveLoad.addEventListener("click", () => {
    void withDrive("Reading from Google Drive…", async (drive) => {
      const saved = await drive.load();
      if (!saved) throw new Error("No saved settings were found in your Drive.");
      await restore(saved.json);
      const when = saved.modifiedTime
        ? ` from ${new Date(saved.modifiedTime).toLocaleString()}`
        : "";
      return `Settings${when} restored.`;
    });
  });

  byId("exportBtn").addEventListener("click", () => {
    const blob = new Blob(
      [serializeSettings(store.settings, includeKeys.checked)],
      { type: "application/json" }
    );
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "x-helper-translator-settings.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    setMessage(
      fileMessage,
      includeKeys.checked
        ? "Exported with your API keys. Keep the file private."
        : "Exported without API keys."
    );
  });
  byId("importBtn").addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    void (async () => {
      try {
        await restore(await file.text());
        setMessage(fileMessage, "Settings imported.");
      } catch (err) {
        setMessage(fileMessage, errorText(err), "error");
      } finally {
        fileInput.value = "";
      }
    })();
  });
}
