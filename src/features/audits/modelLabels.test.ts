import { describe, it, expect } from "vitest";
import en from "../../locales/en.json";
import es from "../../locales/es.json";
import {
  AUDIT_MODELS,
  formatAuditEvent,
  formatAuditModel,
} from "./modelLabels";

const t = (key: string): string => {
  const translations = {
    "audits.models.Lot": "Lote",
    "audits.models.GeneralSettings": "Configuración general",
    "audits.models.ProjectDrawing": "Plano del proyecto",
    "audits.events.update": "Actualizar",
  };
  return translations[key as keyof typeof translations] || key;
};

const enModels = en.audits.models as Record<string, unknown>;
const esModels = es.audits.models as Record<string, unknown>;
const enPast = en.audits.past as Record<string, unknown>;
const esPast = es.audits.past as Record<string, unknown>;
const enPhrases = en.audits.entityPhrases as Record<string, unknown>;
const esPhrases = es.audits.entityPhrases as Record<string, unknown>;

describe("audit model labels", () => {
  it("includes every model exposed by the audit API", () => {
    expect(AUDIT_MODELS).toEqual(
      expect.arrayContaining([
        "Contract",
        "Lot",
        "User",
        "Project",
        "Payment",
        "ProjectPhoto",
        "LotPhoto",
        "ProjectDrawing",
        "PaymentInstruction",
        "GeneralSettings",
      ])
    );
  });

  it("returns the translated model name when available", () => {
    expect(formatAuditModel("Lot", t)).toBe("Lote");
    expect(formatAuditModel("GeneralSettings", t)).toBe(
      "Configuración general"
    );
  });

  it("has English and Spanish labels for every known model", () => {
    AUDIT_MODELS.forEach((model) => {
      expect(enModels[model]).toBeTruthy();
      expect(esModels[model]).toBeTruthy();
    });
  });

  it("humanizes camelCase model names that have no translation", () => {
    expect(formatAuditModel("SomeNewModel", t)).toBe("Some New Model");
    expect(formatAuditEvent("bulk_update", t)).toBe("Bulk Update");
  });

  it("handles missing values", () => {
    expect(formatAuditModel(null, t)).toBe("");
    expect(formatAuditEvent("", t)).toBe("");
  });

  it("has past-tense action labels for every event", () => {
    Object.keys(en.audits.events).forEach((event) => {
      expect(enPast[event]).toBeTruthy();
      expect(esPast[event]).toBeTruthy();
    });
  });

  it("has an entity phrase for every known model", () => {
    AUDIT_MODELS.forEach((model) => {
      expect(enPhrases[model]).toBeTruthy();
      expect(esPhrases[model]).toBeTruthy();
    });
  });
});

describe("audit event labels", () => {
  it("returns the translated event name when available", () => {
    expect(formatAuditEvent("update", t)).toBe("Actualizar");
  });
});
