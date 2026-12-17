import { createContext } from "react";

/** One form's contribution to the shared save bar. */
export interface SettingsSaveBarEntry {
  dirty: boolean;
  saving: boolean;
  discard: () => void;
  submit: () => void | Promise<void>;
}

interface SettingsSaveBarContextValue {
  register: (id: string, entry: SettingsSaveBarEntry) => () => void;
}

const SettingsSaveBarContext = createContext<SettingsSaveBarContextValue | null>(
  null
);

export default SettingsSaveBarContext;
