import { describe, expect, it } from "vitest";
import {
  contractAssignmentsSchema,
  contractDeleteSchema,
  contractListSchema,
  contractMutationSchema,
  contractResponseSchema,
  contractSchema,
  contractStatsSchema,
  identityDocumentUploadSchema,
  identityDocumentsResponseSchema,
  moratoryUpdateSchema,
  paymentMutationSchema,
  reassignResponseSchema,
} from "./schemas";

const contract = {
  id: 16,
  guid: "contract-guid",
  project_id: 1,
  lot_id: 2,
  status: "approved",
  financing_type: "direct",
  amount: 400000,
  applicant_name: "Milton Perez",
  project_name: "Residencial Costamar",
  lot_name: "Lote 011",
  created_at: "2026-11-01T10:00:00Z",
  balance: -385000,
  payment_term: 12,
  seller: "Ana Seller",
  payment_schedule: [
    {
      id: 1,
      status: "pending",
      payment_type: "installment",
      amount: "3710.50",
      due_date: "2026-12-10",
      has_receipt: false,
      extra_row_field: "kept",
    },
  ],
  extra_contract_field: "kept",
};

describe("contract schemas: valid and extra fields", () => {
  it("accepts a contract list and preserves pagination and extra fields", () => {
    const result = contractListSchema.parse({
      contracts: [contract],
      pagination: {
        page: 1,
        per_page: 20,
        total: 1,
        total_pages: 1,
        extra_pagination: true,
      },
      total: 1,
      extra_top_level: "kept",
    });

    expect(result.contracts).toHaveLength(1);
    expect(result.contracts?.[0]?.id).toBe(16);
    expect(result.contracts?.[0]?.payment_schedule?.[0]?.amount).toBe("3710.50");
    expect(result.contracts?.[0]?.extra_contract_field).toBe("kept");
    expect(result.contracts?.[0]?.payment_schedule?.[0]?.extra_row_field).toBe("kept");
    expect(result.pagination?.total_pages).toBe(1);
    expect(result.pagination?.extra_pagination).toBe(true);
    expect(result.extra_top_level).toBe("kept");
  });

  it("accepts a contract response and keeps extra fields", () => {
    const result = contractResponseSchema.parse({
      contract,
      message: "ok",
      extra_envelope_field: "kept",
    });

    expect(result.contract?.guid).toBe("contract-guid");
    expect(result.contract?.seller).toBe("Ana Seller");
    expect(result.contract?.extra_contract_field).toBe("kept");
    expect(result.extra_envelope_field).toBe("kept");
  });

  it("accepts direct and wrapped stats payloads with extra fields", () => {
    const direct = contractStatsSchema.parse({
      total: 10,
      pending: 2,
      approved: 8,
      extra_stat: "kept",
    });
    const wrapped = contractStatsSchema.parse({
      stats: { total: 10, pending: 2 },
      extra_stat: "kept",
    });

    expect(direct.total).toBe(10);
    expect(direct.pending).toBe(2);
    expect(direct.extra_stat).toBe("kept");
    expect(wrapped.stats).toEqual({ total: 10, pending: 2 });
  });

  it("accepts assignments, reassignment and mutation envelopes", () => {
    const assignment = {
      id: 3,
      user_id: 7,
      full_name: "Ana Seller",
      active: true,
      extra_assignment_field: "kept",
    };

    const assignments = contractAssignmentsSchema.parse({
      assignments: [assignment],
      extra_envelope_field: "kept",
    });
    expect(assignments.assignments?.[0]?.full_name).toBe("Ana Seller");
    expect(assignments.assignments?.[0]?.extra_assignment_field).toBe("kept");

    const reassign = reassignResponseSchema.parse({
      contract: { ...contract },
      assignment,
      extra_envelope_field: "kept",
    });
    expect(reassign.contract?.id).toBe(16);
    expect(reassign.assignment?.user_id).toBe(7);
    expect(reassign.extra_envelope_field).toBe("kept");

    const mutation = contractMutationSchema.parse({
      contract: { ...contract },
      schedule: [
        {
          id: 1,
          status: "pending",
          payment_type: "installment",
          amount: 100,
          due_date: "2026-12-10",
        },
      ],
      audit_id: "audit-1",
      message: "updated",
      extra_envelope_field: "kept",
    });
    expect(mutation.contract?.status).toBe("approved");
    expect(mutation.schedule?.[0]?.amount).toBe(100);
    expect(mutation.audit_id).toBe("audit-1");
    expect(mutation.extra_envelope_field).toBe("kept");
  });

  it("accepts a delete message with extra fields", () => {
    const result = contractDeleteSchema.parse({
      message: "Contract deleted",
      extra_envelope_field: "kept",
    });
    expect(result.message).toBe("Contract deleted");
    expect(result.extra_envelope_field).toBe("kept");
  });

  it("accepts identity document listings, uploads and attachments", () => {
    const listing = identityDocumentsResponseSchema.parse({
      identity_documents: {
        user_id: 7,
        contract_id: 16,
        slots: [
          {
            kind: "dni",
            source: "upload",
            read_only: false,
            document: {
              id: 12,
              original_filename: "dni.png",
              mime_type: "image/png",
              size_bytes: 1024,
              preview_url: "/api/v1/identity_documents/12/preview",
              download_url: "/api/v1/identity_documents/12/content",
              extra_file_field: "kept",
            },
            extra_slot_field: "kept",
          },
          { kind: "rtn", source: "upload", read_only: false, document: null },
        ],
        legacy: [{ kind: null, source: "legacy", read_only: true, document: null }],
        extra_listing_field: "kept",
      },
      extra_envelope_field: "kept",
    });

    expect(listing.identity_documents?.slots?.[0]?.document?.original_filename).toBe("dni.png");
    expect(listing.identity_documents?.slots?.[0]?.extra_slot_field).toBe("kept");
    expect(listing.identity_documents?.extra_listing_field).toBe("kept");

    const upload = identityDocumentUploadSchema.parse({
      identity_document: { id: 12, kind: "dni", extra_file_field: "kept" },
      message: "Documento actualizado",
      extra_envelope_field: "kept",
    });
    expect(upload.identity_document?.id).toBe(12);
    expect(upload.identity_document?.extra_file_field).toBe("kept");
    expect(upload.extra_envelope_field).toBe("kept");
  });

  it("accepts payment mutations and moratory updates with extra fields", () => {
    const approved = paymentMutationSchema.parse({
      payment: {
        id: 5,
        status: "paid",
        paid_amount: "1500",
        interest_amount: 25,
        payment_date: "2026-12-10",
        approved_at: "2026-12-11T10:00:00Z",
        extra_payment_field: "kept",
      },
      contract: { ...contract, balance: "1000" },
      reajusted_payments_count: 2,
      message: "Pago aprobado",
      extra_envelope_field: "kept",
    });
    expect(approved.payment?.status).toBe("paid");
    expect(approved.payment?.paid_amount).toBe("1500");
    expect(approved.payment?.extra_payment_field).toBe("kept");
    expect(approved.contract?.balance).toBe("1000");
    expect(approved.reajusted_payments_count).toBe(2);
    expect(approved.extra_envelope_field).toBe("kept");

    const moratory = moratoryUpdateSchema.parse({
      payment: { id: 5, interest_amount: "10.5", extra_payment_field: "kept" },
      message: "ok",
      extra_envelope_field: "kept",
    });
    expect(moratory.payment?.interest_amount).toBe("10.5");
    expect(moratory.extra_envelope_field).toBe("kept");
  });

  it("validates a contract on its own and keeps nested extras", () => {
    const result = contractSchema.parse({
      ...contract,
      next_payment: {
        id: 1,
        status: "pending",
        payment_type: "installment",
        amount: 100,
        due_date: "2026-12-10",
        extra_next_field: "kept",
      },
      ledger_entries: [
        {
          id: 1,
          entry_type: "payment",
          entry_date: "2026-12-01",
          amount: "100",
          extra_ledger_field: "kept",
        },
      ],
    });

    expect(result.next_payment?.extra_next_field).toBe("kept");
    expect(result.ledger_entries?.[0]?.extra_ledger_field).toBe("kept");
  });
});

describe("contract schemas: invalid payloads", () => {
  it("rejects malformed contract list fields", () => {
    expect(contractListSchema.safeParse({}).success).toBe(false);
    expect(contractListSchema.safeParse({ contracts: "not-an-array" }).success).toBe(false);
    expect(contractListSchema.safeParse({ contracts: [{ id: {} }] }).success).toBe(false);
    expect(contractListSchema.safeParse({ contracts: [{ status: 42 }] }).success).toBe(false);
    expect(contractListSchema.safeParse({ pagination: { total_pages: "many" } }).success).toBe(false);
    expect(contractListSchema.safeParse({ total: "many" }).success).toBe(false);
  });

  it("rejects malformed contract detail fields", () => {
    expect(contractSchema.safeParse({}).success).toBe(false);
    expect(contractSchema.safeParse({ ...contract, project_id: undefined }).success).toBe(false);
    expect(contractSchema.safeParse({ ...contract, status: undefined }).success).toBe(false);
    expect(
      contractSchema.safeParse({ ...contract, payment_schedule: [{ id: 1 }] }).success
    ).toBe(false);
    expect(contractResponseSchema.safeParse({}).success).toBe(false);
    expect(contractResponseSchema.safeParse({ contract: {} }).success).toBe(false);
    expect(contractResponseSchema.safeParse({ contract: "not-an-object" }).success).toBe(false);
    expect(
      contractResponseSchema.safeParse({ contract: { payment_schedule: "not-an-array" } }).success
    ).toBe(false);
    expect(
      contractSchema.safeParse({ payment_schedule: [{ amount: { value: 1 } }] }).success
    ).toBe(false);
    expect(contractSchema.safeParse({ ledger_entries: [{ running_balance: "NaN" }] }).success).toBe(
      false
    );
  });

  it("rejects malformed stats and assignment fields", () => {
    expect(contractStatsSchema.safeParse({}).success).toBe(false);
    expect(contractStatsSchema.safeParse({ stats: {} }).success).toBe(false);
    expect(contractStatsSchema.safeParse({ pending: 1 }).success).toBe(true);
    expect(contractStatsSchema.safeParse({ pending: "many" }).success).toBe(false);
    expect(contractStatsSchema.safeParse({ stats: "not-an-object" }).success).toBe(false);
    expect(contractStatsSchema.safeParse([]).success).toBe(false);
    expect(contractAssignmentsSchema.safeParse({}).success).toBe(false);
    expect(contractAssignmentsSchema.safeParse({ assignments: [{}] }).success).toBe(false);
    expect(contractAssignmentsSchema.safeParse({ assignments: {} }).success).toBe(false);
    expect(
      contractAssignmentsSchema.safeParse({ assignments: [{ active: "yes" }] }).success
    ).toBe(false);
    expect(reassignResponseSchema.safeParse({}).success).toBe(false);
    expect(reassignResponseSchema.safeParse({ assignment: 7 }).success).toBe(false);
  });

  it("rejects malformed mutation and delete envelopes", () => {
    expect(contractMutationSchema.safeParse({}).success).toBe(false);
    expect(contractDeleteSchema.safeParse({}).success).toBe(false);
    expect(contractMutationSchema.safeParse({ contract: [] }).success).toBe(false);
    expect(contractMutationSchema.safeParse({ schedule: "not-an-array" }).success).toBe(false);
    expect(contractDeleteSchema.safeParse({ message: 42 }).success).toBe(false);
    expect(contractDeleteSchema.safeParse([]).success).toBe(false);
  });

  it("rejects malformed identity document payloads", () => {
    expect(identityDocumentsResponseSchema.safeParse({}).success).toBe(false);
    expect(identityDocumentUploadSchema.safeParse({}).success).toBe(false);
    expect(identityDocumentsResponseSchema.safeParse({ identity_documents: "nope" }).success).toBe(
      false
    );
    expect(
      identityDocumentsResponseSchema.safeParse({
        identity_documents: { slots: "not-an-array" },
      }).success
    ).toBe(false);
    expect(
      identityDocumentsResponseSchema.safeParse({
        identity_documents: { slots: [{ document: { id: {} } }] },
      }).success
    ).toBe(false);
    expect(identityDocumentUploadSchema.safeParse({ identity_document: 12 }).success).toBe(false);
  });

  it("rejects malformed payment and moratory payloads", () => {
    expect(paymentMutationSchema.safeParse({}).success).toBe(false);
    expect(paymentMutationSchema.safeParse({ payment: [] }).success).toBe(false);
    expect(paymentMutationSchema.safeParse({ payment: { id: 5 } }).success).toBe(false);
    expect(
      paymentMutationSchema.safeParse({ payment: { paid_amount: { value: 1 } } }).success
    ).toBe(false);
    expect(paymentMutationSchema.safeParse({ contract: "nope" }).success).toBe(false);
    expect(paymentMutationSchema.safeParse({ reajusted_payments_count: "two" }).success).toBe(
      false
    );
    expect(moratoryUpdateSchema.safeParse({}).success).toBe(false);
    expect(moratoryUpdateSchema.safeParse({ payment: {} }).success).toBe(false);
    expect(moratoryUpdateSchema.safeParse({ payment: { interest_amount: {} } }).success).toBe(false);
    expect(moratoryUpdateSchema.safeParse({ payment: "nope" }).success).toBe(false);
  });
});
