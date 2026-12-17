import { useContext, useEffect, useRef } from "react";
import SettingsSaveBarContext from "../components/settingsSaveBarContext";

export interface SaveBarRegistration {
  dirty: boolean;
  saving: boolean;
  onDiscard: () => void;
  onSubmit: () => void | Promise<void>;
}

export const useSettingsSaveBarRegistration = (
  id: string,
  { dirty, saving, onDiscard, onSubmit }: SaveBarRegistration
) => {
  const context = useContext(SettingsSaveBarContext);
  const actionsRef = useRef({ onDiscard, onSubmit });
  actionsRef.current = { onDiscard, onSubmit };

  useEffect(() => {
    if (!context) return undefined;
    return context.register(id, {
      dirty,
      saving,
      discard: () => actionsRef.current.onDiscard(),
      submit: () => actionsRef.current.onSubmit(),
    });
  }, [context, id, dirty, saving]);

  return Boolean(context);
};
