import { describe, expect, it } from "vitest";
import type { ZodType } from "zod";
import {
  acceptAssignmentResponseSchema,
  commissionExceptionsResponseSchema,
  commissionRulesMutationResponseSchema,
  commissionRulesResponseSchema,
  contractsResponseSchema,
  deleteCommissionExceptionResponseSchema,
  evidenceUrlResponseSchema,
  historicalEvidenceUploadResponseSchema,
  historicalImportResponseSchema,
  historicalSaleMutationResponseSchema,
  historicalSaleResponseSchema,
  historicalSalesResponseSchema,
  overrideScoreResponseSchema,
  pendingAssignmentsResponseSchema,
  referralReservationsResponseSchema,
  referralResponseSchema,
  sellersResponseSchema,
  upsertCommissionExceptionResponseSchema,
} from "./schemas";

const asRecord = (value: unknown): Record<string, unknown> =>
  value as Record<string, unknown>;

const expectValidWithExtra = (
  schema: ZodType,
  value: Record<string, unknown>,
  extraKey = "unexpected_extra"
) => {
  const parsed = asRecord(schema.parse({ ...value, [extraKey]: "kept" }));
  expect(parsed[extraKey]).toBe("kept");
  return parsed;
};

const expectInvalid = (schema: ZodType, value: unknown) => {
  expect(schema.safeParse(value).success).toBe(false);
};

const contract = {
  id: 16,
  guid: "contract-1",
  status: "approved",
  amount: 500000,
  balance: 450000,
  applicant_user_id: 7,
  applicant_name: "Milton Perez",
  applicant_phone: "9999-0000",
  applicant_identity: "0801-1990-00001",
  project_name: "Altos del Valle",
  lot_name: "Lote 011",
  created_at: "2026-10-01T10:00:00Z",
  next_payment: {
    id: 42,
    amount: 54583,
    due_date: "2026-12-01T00:00:00Z",
    payment_type: "installment",
    label: "Cuota 1",
    status: "pending",
    has_receipt: false,
    extra_payment_field: "kept",
  },
  payment_schedule: [
    {
      amount: 54583,
      due_date: "2026-12-01T00:00:00Z",
      status: "pending",
      paid_amount: 0,
      extra_schedule_field: "kept",
    },
  ],
};

const referral = {
  period_days: 30,
  visits: 6,
  unique_visitors: 4,
  visits_this_month: 3,
  attributed_reservations: 2,
  reservations_this_month: 1,
  conversion_rate: 50,
  generated_commission: 33000,
  pending_commission: 12000,
  referral_guid: "9f2c1e6a",
  seller_name: "Cristofer",
};

const reservation = {
  id: 10,
  contract_id: 16,
  guid: "contract-1",
  client_name: "Milton Perez",
  applicant_name: "Milton Perez",
  lot_label: "Lote 3",
  project_name: "Mar de Plata",
  amount: 750000,
  origin: "referral",
  status: "approved",
  created_at: "2026-12-01T00:00:00Z",
};

const seller = {
  id: 11,
  full_name: "Cristofer Hernandez",
  address: "Omoa",
  sales_count: 12,
  score: 90,
  score_level: "high",
  clients_count: 5,
};

const assignment = {
  id: 4,
  contract_id: 16,
  seller_id: 11,
  origin: "automatic",
  status: "pending",
  accept_deadline_at: "2026-12-17T00:00:00Z",
  contract: {
    id: 16,
    guid: "contract-1",
    project_name: "Condominios Omega",
    lot_name: "Lote 5",
    applicant_name: "Karla Mejía",
    amount: 300000,
  },
};

const historicalSale = {
  id: 91,
  full_name: "Ana Ramos",
  client_name: "Ana Ramos",
  client_identity: "0801-1990-12345",
  identity: "0801-1990-12345",
  client_phone: "9999-8888",
  phone: "9999-8888",
  client_email: "ana@example.com",
  email: "ana@example.com",
  project_name: "Residencial Los Pinos",
  lot_label: "Lote 12",
  area_m2: 500,
  sale_price: 750000,
  sale_date: "2023-05-15",
  payment_mode: "bank",
  sale_status: "installments",
  installments_paid: 3,
  rate: 6,
  commission_amount: 45000,
  commission_status: "pending",
  evidence_file: "evidence/2026/11/a3f8.png",
  validation_status: "pending",
  client_user_id: 12,
  created_at: "2026-11-01T00:00:00Z",
};

const rules = {
  default_rate: 5,
  unassigned_rate: 3,
  payment_rule: "contract_approval",
  acceptance_window_hours: 2,
  seller_rate: 6,
};

const exception = {
  id: 1,
  seller_id: 11,
  seller_name: "Cristofer Hernandez",
  rate: 6,
};

describe("seller response schemas", () => {
  it("validates contract lists and preserves extra fields", () => {
    const parsed = expectValidWithExtra(contractsResponseSchema, {
      contracts: [contract],
      pagination: { page: 1, per_page: 200, total: 1, total_pages: 1 },
    });
    expect(parsed.unexpected_extra).toBe("kept");
    expect(asRecord(asRecord(parsed.contracts)[0]).id).toBe(16);
    expect(() => contractsResponseSchema.parse([contract])).not.toThrow();
    const parsedPayment = asRecord(asRecord(contract).next_payment);
    expect(parsedPayment.extra_payment_field).toBe("kept");
    const parsedSchedule = asRecord(asRecord(asRecord(contract).payment_schedule)[0]);
    expect(parsedSchedule.extra_schedule_field).toBe("kept");

    expectInvalid(contractsResponseSchema, {});
    expectInvalid(contractsResponseSchema, { contracts: "not-a-list" });
    expectInvalid(contractsResponseSchema, { contracts: [contract], pagination: "bad" });
    expectInvalid(contractsResponseSchema, {
      contracts: [{ ...contract, amount: { value: 1 } }],
    });
    expectInvalid(contractsResponseSchema, {
      contracts: [{ ...contract, next_payment: { ...contract.next_payment, amount: { value: 1 } } }],
    });
    expectInvalid(contractsResponseSchema, {
      contracts: [{ ...contract, id: {} }],
    });
    expectInvalid(contractsResponseSchema, {
      contracts: [
        {
          ...contract,
          payment_schedule: [{ ...contract.payment_schedule[0], amount: "not-money" }],
        },
      ],
    });
    expectInvalid(contractsResponseSchema, {
      contracts: [contract],
      pagination: {},
    });
    expectInvalid(contractsResponseSchema, { data: {} });
    expectInvalid(contractsResponseSchema, { data: null });
  });

  it("accepts absent or null optional contract fields and list metadata", () => {
    expect(() => contractsResponseSchema.parse({ contracts: null })).not.toThrow();
    expect(() =>
      contractsResponseSchema.parse({
        contracts: [contract],
        data: null,
        pagination: null,
      })
    ).not.toThrow();
    expect(() =>
      contractsResponseSchema.parse({
        contracts: [
          {
            id: 16,
            status: null,
            amount: null,
            next_payment: {},
            payment_schedule: null,
          },
        ],
        pagination: { page: null, total: null },
      })
    ).not.toThrow();
    expect(() =>
      contractsResponseSchema.parse({
        contracts: [
          {
            ...contract,
            payment_schedule: [{ ...contract.payment_schedule[0], paid_amount: undefined }],
          },
        ],
      })
    ).not.toThrow();
    expect(() => contractsResponseSchema.parse([contract])).not.toThrow();
    expect(() => contractsResponseSchema.parse({ data: [contract] })).not.toThrow();
    expect(() =>
      contractsResponseSchema.parse({ data: { contracts: [contract] } })
    ).not.toThrow();
    expect(() =>
      contractsResponseSchema.parse({ data: { contracts: null } })
    ).not.toThrow();
  });

  it("validates referral metrics and their wrapper", () => {
    const parsed = expectValidWithExtra(referralResponseSchema, referral);
    expect(parsed.visits).toBe(6);
    expect(() => referralResponseSchema.parse({ referral })).not.toThrow();

    expectInvalid(referralResponseSchema, {});
    expectInvalid(referralResponseSchema, { ...referral, visits: "many" });
    expectInvalid(referralResponseSchema, { referral: { visits: 1 } });
    expectInvalid(referralResponseSchema, { referral: "wrong" });
  });

  it("validates referral reservations", () => {
    const parsed = expectValidWithExtra(referralReservationsResponseSchema, {
      reservations: [reservation],
    });
    expect(asRecord(asRecord(parsed.reservations)[0]).client_name).toBe(
      "Milton Perez"
    );
    expect(
      referralReservationsResponseSchema.safeParse([reservation]).success
    ).toBe(true);
    expect(
      referralReservationsResponseSchema.safeParse([]).success
    ).toBe(true);

    expectInvalid(referralReservationsResponseSchema, {});
    expectInvalid(referralReservationsResponseSchema, { reservations: "bad" });
    expectInvalid(referralReservationsResponseSchema, { reservations: [{}] });
    expectInvalid(referralReservationsResponseSchema, {
      reservations: [{ ...reservation, amount: undefined }],
    });
    expectInvalid(referralReservationsResponseSchema, {
      reservations: [{ ...reservation, status: undefined }],
    });
    expectInvalid(referralReservationsResponseSchema, {
      reservations: [
        {
          ...reservation,
          date: undefined,
          reservation_date: undefined,
          created_at: undefined,
          sold_at: undefined,
        },
      ],
    });
    expectInvalid(referralReservationsResponseSchema, {
      reservations: [{ ...reservation, client_name: 42 }],
    });
  });

  it("validates seller option lists", () => {
    const parsed = expectValidWithExtra(sellersResponseSchema, {
      sellers: [seller],
    });
    expect(asRecord(asRecord(parsed.sellers)[0]).sales_count).toBe(12);
    expect(sellersResponseSchema.safeParse([seller]).success).toBe(true);
    expect(
      sellersResponseSchema.safeParse({ users: [seller] }).success
    ).toBe(true);

    expectInvalid(sellersResponseSchema, {});
    expectInvalid(sellersResponseSchema, { sellers: "bad" });
    expectInvalid(sellersResponseSchema, { sellers: [{ full_name: "No id" }] });
    expectInvalid(sellersResponseSchema, { sellers: [{ id: 11 }] });
    expectInvalid(sellersResponseSchema, { sellers: [{}] });
    expectInvalid(sellersResponseSchema, {
      sellers: [{ ...seller, score: "high" }],
    });
  });

  it("validates pending assignments and accept responses", () => {
    const parsed = expectValidWithExtra(pendingAssignmentsResponseSchema, {
      assignments: [assignment],
    });
    expect(asRecord(asRecord(parsed.assignments)[0]).id).toBe(4);
    expect(
      pendingAssignmentsResponseSchema.safeParse([assignment]).success
    ).toBe(true);

    expectInvalid(pendingAssignmentsResponseSchema, {});
    expectInvalid(pendingAssignmentsResponseSchema, { assignments: "bad" });
    expectInvalid(pendingAssignmentsResponseSchema, {
      assignments: [{ ...assignment, id: undefined }],
    });
    expectInvalid(pendingAssignmentsResponseSchema, {
      assignments: [{ ...assignment, contract: "bad" }],
    });
    expectInvalid(pendingAssignmentsResponseSchema, {
      assignments: [{ ...assignment, contract: {} }],
    });
    expectInvalid(pendingAssignmentsResponseSchema, {
      assignments: [{}],
    });

    const accepted = expectValidWithExtra(acceptAssignmentResponseSchema, {
      assignment,
      message: "Asignación aceptada",
    });
    expect(asRecord(accepted.assignment).id).toBe(4);
    expectInvalid(acceptAssignmentResponseSchema, {});
    expectInvalid(acceptAssignmentResponseSchema, { message: "ok" });
    expectInvalid(acceptAssignmentResponseSchema, {
      assignment: "wrong",
    });
    expectInvalid(acceptAssignmentResponseSchema, { status: 200 });
  });

  it("validates score overrides", () => {
    const parsed = expectValidWithExtra(overrideScoreResponseSchema, {
      user: { id: 9, score: 84, score_level: "high" },
      message: "Puntaje actualizado",
    });
    expect(asRecord(parsed.user).score).toBe(84);
    expect(
      overrideScoreResponseSchema.safeParse({ score: 84 }).success
    ).toBe(true);

    expectInvalid(overrideScoreResponseSchema, {});
    expectInvalid(overrideScoreResponseSchema, { user: { id: 9 } });
    expectInvalid(overrideScoreResponseSchema, { user: { score: "high" } });
    expectInvalid(overrideScoreResponseSchema, { score: "high" });
  });

  it("validates historical sale lists", () => {
    const parsed = expectValidWithExtra(historicalSalesResponseSchema, {
      historical_sales: [historicalSale],
      pagination: { page: 1, per_page: 20, total: 1, total_pages: 1 },
    });
    expect(asRecord(asRecord(parsed.historical_sales)[0]).id).toBe(91);
    expect(
      historicalSalesResponseSchema.safeParse([historicalSale]).success
    ).toBe(true);
    expect(
      historicalSalesResponseSchema.safeParse({ pagination: { total: 0 } })
        .success
    ).toBe(true);

    expectInvalid(historicalSalesResponseSchema, {});
    expectInvalid(historicalSalesResponseSchema, { historical_sales: "bad" });
    expectInvalid(historicalSalesResponseSchema, {
      historical_sales: [{ full_name: "No id" }],
    });
    expectInvalid(historicalSalesResponseSchema, {
      historical_sales: [historicalSale],
      pagination: "bad",
    });
    expectInvalid(historicalSalesResponseSchema, {
      historical_sales: [historicalSale],
      pagination: {},
    });
  });

  it("validates historical sale detail, mutation and evidence upload responses", () => {
    const detail = expectValidWithExtra(historicalSaleResponseSchema, {
      historical_sale: historicalSale,
      message: "Venta histórica",
    });
    expect(asRecord(detail.historical_sale).id).toBe(91);
    expect(
      historicalSaleResponseSchema.safeParse({ id: 91 }).success
    ).toBe(false);
    expectInvalid(historicalSaleResponseSchema, {});
    expectInvalid(historicalSaleResponseSchema, { historical_sale: {} });
    expectInvalid(historicalSaleResponseSchema, { historical_sale: "bad" });
    expectInvalid(historicalSaleResponseSchema, {
      ...historicalSale,
      full_name: undefined,
      client_name: undefined,
    });
    expectInvalid(historicalSaleResponseSchema, {
      ...historicalSale,
      sale_price: undefined,
    });
    expectInvalid(historicalSaleResponseSchema, {
      ...historicalSale,
      sale_date: undefined,
    });
    expectInvalid(historicalSaleResponseSchema, {
      ...historicalSale,
      rate: undefined,
    });
    expectInvalid(historicalSaleResponseSchema, {
      ...historicalSale,
      commission_amount: undefined,
    });
    expectInvalid(historicalSaleResponseSchema, {
      ...historicalSale,
      validation_status: undefined,
    });

    expect(historicalSaleMutationResponseSchema.safeParse({}).success).toBe(true);
    expect(
      historicalSaleMutationResponseSchema.safeParse({
        historical_sale: historicalSale,
        message: "ok",
      }).success
    ).toBe(true);
    expectInvalid(historicalSaleMutationResponseSchema, {
      historical_sale: "bad",
    });
    expectInvalid(historicalSaleMutationResponseSchema, { id: true });

    const uploaded = expectValidWithExtra(
      historicalEvidenceUploadResponseSchema,
      { historical_sale: historicalSale, message: "Evidencia subida" }
    );
    expect(asRecord(uploaded.historical_sale).evidence_file).toContain(
      "a3f8"
    );
    expectInvalid(historicalEvidenceUploadResponseSchema, {});
    expectInvalid(historicalEvidenceUploadResponseSchema, {
      historical_sale: { id: 91, evidence_file: 42 },
    });
  });

  it("validates the legacy evidence URL payload", () => {
    expect(
      evidenceUrlResponseSchema.parse({
        evidence_url: "https://cdn.example.com/old.png",
        extra: "kept",
      })
    ).toEqual({
      evidence_url: "https://cdn.example.com/old.png",
      extra: "kept",
    });
    expectInvalid(evidenceUrlResponseSchema, {});
    expectInvalid(evidenceUrlResponseSchema, { evidence_url: 42 });
  });

  it("validates CSV import summaries", () => {
    const parsed = expectValidWithExtra(historicalImportResponseSchema, {
      total: 3,
      valid: 2,
      imported: 2,
      skipped: 1,
      errors: [{ row: 3, reason: "Precio inválido" }],
      skipped_rows: [{ row: 2, reason: "Duplicado", name: "Ana" }],
    });
    expect(parsed.imported).toBe(2);
    expect(
      asRecord(asRecord(parsed.errors)[0]).reason
    ).toBe("Precio inválido");

    expectInvalid(historicalImportResponseSchema, {});
    expectInvalid(historicalImportResponseSchema, {
      total: 3,
      valid: 2,
      imported: 2,
      skipped: 1,
      errors: "bad",
    });
    expectInvalid(historicalImportResponseSchema, {
      total: 3,
      valid: 2,
      imported: "two",
      skipped: 1,
      errors: [],
    });
  });

  it("validates commission rules in read and mutation responses", () => {
    const parsed = expectValidWithExtra(commissionRulesResponseSchema, {
      rules: { ...rules, extra_rule: true },
      message: "ok",
    });
    expect(asRecord(parsed.rules).default_rate).toBe(5);
    expect(commissionRulesResponseSchema.safeParse(rules).success).toBe(true);
    expect(
      commissionRulesResponseSchema.safeParse({ default_rate: 5 }).success
    ).toBe(true);

    expectInvalid(commissionRulesResponseSchema, {});
    expectInvalid(commissionRulesResponseSchema, { rules: {} });
    expectInvalid(commissionRulesResponseSchema, { rules: "bad" });
    expectInvalid(commissionRulesResponseSchema, {
      rules: { ...rules, default_rate: "five" },
    });

    expect(
      commissionRulesMutationResponseSchema.safeParse({}).success
    ).toBe(true);
    expect(
      commissionRulesMutationResponseSchema.safeParse({
        rules,
        message: "Reglas actualizadas",
      }).success
    ).toBe(true);
    expectInvalid(commissionRulesMutationResponseSchema, { rules: "bad" });
  });

  it("validates commission exceptions in read and mutation responses", () => {
    const parsed = expectValidWithExtra(commissionExceptionsResponseSchema, {
      exceptions: [{ ...exception, seller: { id: 11, full_name: "Cristofer" } }],
    });
    expect(asRecord(asRecord(parsed.exceptions)[0]).rate).toBe(6);
    expect(
      commissionExceptionsResponseSchema.safeParse([exception]).success
    ).toBe(true);

    expectInvalid(commissionExceptionsResponseSchema, {});
    expectInvalid(commissionExceptionsResponseSchema, { exceptions: "bad" });
    expectInvalid(commissionExceptionsResponseSchema, {
      exceptions: [{ id: 1, seller_id: 11, seller_name: "Ana" }],
    });
    expectInvalid(commissionExceptionsResponseSchema, {
      exceptions: [{ id: 1, rate: 6 }],
    });
    expectInvalid(commissionExceptionsResponseSchema, {
      exceptions: [{ ...exception, rate: "six" }],
    });

    expect(
      upsertCommissionExceptionResponseSchema.safeParse({}).success
    ).toBe(true);
    expect(
      upsertCommissionExceptionResponseSchema.parse({
        exception,
        message: "Excepción guardada",
        extra: "kept",
      })
    ).toMatchObject({ exception: { id: 1 }, extra: "kept" });
    expectInvalid(upsertCommissionExceptionResponseSchema, {
      exception: "bad",
    });

    expect(
      deleteCommissionExceptionResponseSchema.safeParse({}).success
    ).toBe(true);
    expect(
      deleteCommissionExceptionResponseSchema.parse({
        message: "Excepción eliminada",
        extra: "kept",
      })
    ).toEqual({ message: "Excepción eliminada", extra: "kept" });
    expectInvalid(deleteCommissionExceptionResponseSchema, { message: 42 });
  });
});
