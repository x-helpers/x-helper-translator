import {
  DEFAULT_SETTINGS,
  loadSettings,
  updateSettings,
  type ExtensionSettings,
} from "../shared/settings";
import { errorText, toast } from "./dom";

type Listener = (settings: ExtensionSettings) => void;

/** The page's current settings. Every section redraws when they change. */
export const store = {
  settings: DEFAULT_SETTINGS as ExtensionSettings,
  listeners: [] as Listener[],

  subscribe(listener: Listener): void {
    this.listeners.push(listener);
  },

  apply(settings: ExtensionSettings): void {
    this.settings = settings;
    for (const listener of this.listeners) listener(settings);
  },

  async reload(): Promise<void> {
    this.apply(await loadSettings());
  },

  async update(
    change:
      | Partial<ExtensionSettings>
      | ((current: ExtensionSettings) => Partial<ExtensionSettings>)
  ): Promise<void> {
    try {
      this.apply(
        await updateSettings(
          typeof change === "function" ? change : () => change
        )
      );
      toast("Saved");
    } catch (err) {
      toast(`Couldn't save: ${errorText(err)}`);
    }
  },
};
