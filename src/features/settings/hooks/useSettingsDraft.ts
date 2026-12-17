import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useGeneralSettings } from "../../../contexts/generalSettings";
import type { GeneralSettings } from "../../../contexts/generalSettings";

/** A settings value as edited by a form: text inputs yield strings. */
export type SettingValue = string | number | boolean;

type DraftValues = Partial<GeneralSettings>;

const pickFields = <K extends keyof GeneralSettings>(
  settings: GeneralSettings,
  fields: readonly K[]
): Pick<GeneralSettings, K> => {
  const next: Partial<Pick<GeneralSettings, K>> = {};
  for (const field of fields) {
    next[field] = settings[field];
  }
  return next as Pick<GeneralSettings, K>;
};

export const useSettingsDraft = <K extends keyof GeneralSettings>(
  fields: readonly K[]
) => {
  const { settings, loading, update } = useGeneralSettings();
  const fieldKey = fields.join("|");
  const fieldList = useMemo(
    () => fieldKey.split("|") as K[],
    [fieldKey]
  );
  const [draft, setDraft] = useState<DraftValues>(() =>
    pickFields(settings, fieldList)
  );
  const initialized = useRef(false);

  const currentSaved = useMemo(
    () => pickFields(settings, fieldList),
    [settings, fieldList]
  );

  useEffect(() => {
    if (!initialized.current && !loading) {
      setDraft(currentSaved);
      initialized.current = true;
    }
  }, [loading, currentSaved]);

  const dirty = fieldList.some(
    (field) =>
      String(draft[field] ?? "") !== String(currentSaved[field] ?? "")
  );

  const setField = useCallback(
    (field: K, value: SettingValue) => {
      setDraft((previous) => ({ ...previous, [field]: value }));
    },
    []
  );

  const reset = useCallback(() => {
    setDraft(currentSaved);
  }, [currentSaved]);

  const save = useCallback(
    async (partial: Partial<GeneralSettings>) => {
      const next = await update(partial);
      setDraft(pickFields(next, fieldList));
      initialized.current = true;
      return next;
    },
    [update, fieldList]
  );

  return {
    settings,
    loading,
    draft,
    setField,
    reset,
    dirty,
    save,
  };
};
