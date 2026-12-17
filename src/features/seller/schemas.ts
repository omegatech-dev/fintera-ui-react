import { z } from "zod";
import { isNumericLikeString } from "@/shared/utils/text";

const idSchema = z.union([z.string(), z.number()]);
const nullableIdSchema = idSchema.nullable();
const numericLikeSchema = z.union([
  z.number(),
  z.string().refine(isNumericLikeString),
]);
const nullableNumericLikeSchema = numericLikeSchema.nullable();
const nullableStringSchema = z.string().nullable();
const timestampSchema = z.string().nullable();

const paginationSchema = z
  .looseObject({
    page: numericLikeSchema.nullable().optional(),
    per_page: numericLikeSchema.nullable().optional(),
    total: numericLikeSchema.nullable().optional(),
    total_pages: numericLikeSchema.nullable().optional(),
  })
  .refine(
    (pagination) =>
      pagination.page !== undefined ||
      pagination.per_page !== undefined ||
      pagination.total !== undefined ||
      pagination.total_pages !== undefined,
    { message: "Expected pagination metadata" }
  );

const nextPaymentSchema = z.looseObject({
  id: idSchema.optional(),
  amount: nullableNumericLikeSchema.optional(),
  due_date: timestampSchema.optional(),
  status: nullableStringSchema.optional(),
  due_time: z.union([z.string(), z.number()]).nullable().optional(),
  time: z.union([z.string(), z.number()]).nullable().optional(),
  payment_type: nullableStringSchema.optional(),
  type: nullableStringSchema.optional(),
  description: nullableStringSchema.optional(),
  label: nullableStringSchema.optional(),
  has_receipt: z.boolean().nullable().optional(),
  late_fee: nullableNumericLikeSchema.optional(),
  moratory_amount: nullableNumericLikeSchema.optional(),
});

const scheduleRowSchema = z.looseObject({
  amount: nullableNumericLikeSchema.optional(),
  due_date: timestampSchema.optional(),
  status: nullableStringSchema.optional(),
  paid_amount: nullableNumericLikeSchema.optional(),
});

const sellerContractSchema = z.looseObject({
  id: idSchema.optional(),
  guid: nullableStringSchema.optional(),
  status: nullableStringSchema.optional(),
  amount: nullableNumericLikeSchema.optional(),
  balance: nullableNumericLikeSchema.optional(),
  applicant_name: nullableStringSchema.optional(),
  project_name: nullableStringSchema.optional(),
  lot_name: nullableStringSchema.optional(),
  created_at: timestampSchema.optional(),
  contract_id: idSchema.optional(),
  financing_type: nullableStringSchema.optional(),
  total_amount: nullableNumericLikeSchema.optional(),
  reserve_amount: nullableNumericLikeSchema.optional(),
  down_payment: nullableNumericLikeSchema.optional(),
  updated_at: timestampSchema.optional(),
  approved_at: timestampSchema.optional(),
  applicant_user_id: nullableIdSchema.optional(),
  applicant_phone: nullableStringSchema.optional(),
  applicant_identity: nullableStringSchema.optional(),
  client_name: nullableStringSchema.optional(),
  client_phone: nullableStringSchema.optional(),
  phone: nullableStringSchema.optional(),
  project_id: nullableIdSchema.optional(),
  project_guid: nullableStringSchema.optional(),
  lot_label: nullableStringSchema.optional(),
  lot_status: nullableStringSchema.optional(),
  payments_in_review: nullableNumericLikeSchema.optional(),
  commission_amount: nullableNumericLikeSchema.optional(),
  commission_paid_at: timestampSchema.optional(),
  seller: nullableStringSchema.optional(),
  next_payment: nextPaymentSchema.nullable().optional(),
  next_payment_id: nullableIdSchema.optional(),
  next_payment_amount: nullableNumericLikeSchema.optional(),
  next_payment_date: timestampSchema.optional(),
  next_payment_type: nullableStringSchema.optional(),
  next_payment_label: nullableStringSchema.optional(),
  payment_schedule: z.array(scheduleRowSchema).nullable().optional(),
});

const contractsListEnvelopeSchema = z.looseObject({
  contracts: z.array(sellerContractSchema).nullable().optional(),
  data: z
    .union([
      z.array(sellerContractSchema).nullable(),
      z.looseObject({
        contracts: z.array(sellerContractSchema).nullable(),
      }),
    ])
    .optional(),
  pagination: paginationSchema.nullable().optional(),
}).refine(
  (response) =>
    response.contracts !== undefined ||
    (Array.isArray(response.data)
      ? true
      : response.data != null && response.data.contracts !== undefined),
  { message: "Expected a contracts list" }
);

export const contractsResponseSchema = z.union([
  z.array(sellerContractSchema),
  contractsListEnvelopeSchema,
]);
export type SellerContract = z.infer<typeof sellerContractSchema>;
export type SellerContractPagination = z.infer<typeof paginationSchema>;
export type ContractsResponse = z.infer<typeof contractsResponseSchema>;

const referralMetricsSchema = z.looseObject({
  period_days: numericLikeSchema.optional(),
  visits: numericLikeSchema,
  unique_visitors: numericLikeSchema,
  visits_this_month: numericLikeSchema.optional(),
  attributed_reservations: numericLikeSchema,
  reservations_this_month: numericLikeSchema.optional(),
  conversion_rate: numericLikeSchema,
  generated_commission: numericLikeSchema,
  pending_commission: numericLikeSchema,
  referral_guid: z.string().nullable().optional(),
  seller_name: z.string().optional(),
  commission_rate: nullableNumericLikeSchema.optional(),
  slug: z.string().nullable().optional(),
  referral_slug: z.string().nullable().optional(),
  url: z.string().nullable().optional(),
  public_url: z.string().nullable().optional(),
  referral_url: z.string().nullable().optional(),
  link: z.string().nullable().optional(),
  qr_url: z.string().nullable().optional(),
  qr_code_url: z.string().nullable().optional(),
});

export const referralResponseSchema = z.union([
  referralMetricsSchema,
  z.looseObject({ referral: referralMetricsSchema }),
]);

const referralReservationSchema = z
  .looseObject({
    id: idSchema.optional(),
    contract_id: idSchema.optional(),
    guid: z.string().nullable().optional(),
    client_name: nullableStringSchema.optional(),
    applicant_name: nullableStringSchema.optional(),
    customer_name: nullableStringSchema.optional(),
    name: nullableStringSchema.optional(),
    applicant_phone: nullableStringSchema.optional(),
    lot_label: z.union([z.string(), z.number()]).nullable().optional(),
    lot_name: nullableStringSchema.optional(),
    project_name: nullableStringSchema.optional(),
    amount: nullableNumericLikeSchema,
    sale_price: nullableNumericLikeSchema.optional(),
    commission_amount: nullableNumericLikeSchema.optional(),
    origin: nullableStringSchema.optional(),
    status: nullableStringSchema,
    assignment_status: nullableStringSchema.optional(),
    created_at: timestampSchema.optional(),
    date: z.union([z.string(), z.number()]).nullable().optional(),
    reservation_date: z.union([z.string(), z.number()]).nullable().optional(),
    sold_at: z.union([z.string(), z.number()]).nullable().optional(),
  })
  .refine(
    (row) =>
      row.id !== undefined ||
      row.client_name != null ||
      row.applicant_name != null ||
      row.customer_name != null ||
      row.name != null,
    { message: "Expected a referral reservation row" }
  )
  .refine(
    (row) =>
      row.date !== undefined ||
      row.reservation_date !== undefined ||
      row.created_at !== undefined ||
      row.sold_at !== undefined,
    { message: "Expected a referral reservation date" }
  );

const reservationRowsSchema = z.array(referralReservationSchema);

export const referralReservationsResponseSchema = z.union([
  reservationRowsSchema,
  z
    .looseObject({
      reservations: reservationRowsSchema.optional(),
      items: reservationRowsSchema.optional(),
      data: z
        .union([
          reservationRowsSchema,
          z.looseObject({
            reservations: reservationRowsSchema.optional(),
            items: reservationRowsSchema.optional(),
          }),
        ])
        .optional(),
    })
    .refine(
      (response) =>
        response.reservations !== undefined ||
        response.items !== undefined ||
        response.data !== undefined,
      { message: "Expected a reservations list" }
    ),
]);

const sellerSummarySchema = z
  .looseObject({
    id: idSchema.optional(),
    seller_id: idSchema.optional(),
    user_id: idSchema.optional(),
    full_name: nullableStringSchema.optional(),
    name: nullableStringSchema.optional(),
    seller_name: nullableStringSchema.optional(),
    email: nullableStringSchema.optional(),
    phone: nullableStringSchema.optional(),
    address: nullableStringSchema.optional(),
    zone: nullableStringSchema.optional(),
    sales_count: numericLikeSchema.optional(),
    score: numericLikeSchema.optional(),
    score_level: nullableStringSchema.optional(),
    clients_count: numericLikeSchema.optional(),
  })
  .refine(
    (seller) =>
      seller.id !== undefined ||
      seller.seller_id !== undefined ||
      seller.user_id !== undefined,
    { message: "Expected a seller id" }
  )
  .refine(
    (seller) =>
      seller.full_name != null ||
      seller.name != null ||
      seller.seller_name != null ||
      seller.email != null,
    { message: "Expected a seller display name" }
  );

const sellerRowsSchema = z.array(sellerSummarySchema);

export const sellersResponseSchema = z.union([
  sellerRowsSchema,
  z
    .looseObject({
      sellers: sellerRowsSchema.optional(),
      users: sellerRowsSchema.optional(),
      data: z
        .union([
          sellerRowsSchema,
          z.looseObject({
            sellers: sellerRowsSchema.optional(),
            users: sellerRowsSchema.optional(),
          }),
        ])
        .optional(),
    })
    .refine(
      (response) =>
        response.sellers !== undefined ||
        response.users !== undefined ||
        response.data !== undefined,
      { message: "Expected a sellers list" }
    ),
]);

const assignmentContractSchema = z
  .looseObject({
    id: idSchema.optional(),
    guid: nullableStringSchema.optional(),
    status: nullableStringSchema.optional(),
    financing_type: nullableStringSchema.optional(),
    amount: nullableNumericLikeSchema.optional(),
    reserve_amount: nullableNumericLikeSchema.optional(),
    down_payment: nullableNumericLikeSchema.optional(),
    commission_amount: nullableNumericLikeSchema.optional(),
    created_at: timestampSchema.optional(),
    project_name: nullableStringSchema.optional(),
    lot_name: nullableStringSchema.optional(),
    applicant_name: nullableStringSchema.optional(),
    applicant_phone: nullableStringSchema.optional(),
    applicant_email: nullableStringSchema.optional(),
    applicant_user_id: nullableIdSchema.optional(),
  })
  .refine(
    (contract) =>
      contract.id !== undefined ||
      contract.guid != null ||
      contract.project_name != null ||
      contract.lot_name != null ||
      contract.applicant_name != null,
    { message: "Expected an assignment contract" }
  );

const assignmentSchema = z.looseObject({
  id: idSchema,
  contract_id: idSchema.optional(),
  seller_id: idSchema.optional(),
  origin: nullableStringSchema.optional(),
  status: nullableStringSchema.optional(),
  assigned_at: timestampSchema.optional(),
  accept_deadline_at: z
    .union([z.string(), z.number(), z.date()])
    .nullable()
    .optional(),
  deadline: z.union([z.string(), z.number(), z.date()]).nullable().optional(),
  expires_at: z.union([z.string(), z.number(), z.date()]).nullable().optional(),
  responded_at: z.union([z.string(), z.number()]).nullable().optional(),
  accepted_at: z.union([z.string(), z.number()]).nullable().optional(),
  created_at: z.union([z.string(), z.number()]).nullable().optional(),
  lot_name: nullableStringSchema.optional(),
  project_name: nullableStringSchema.optional(),
  client_name: nullableStringSchema.optional(),
  applicant_name: nullableStringSchema.optional(),
  amount: nullableNumericLikeSchema.optional(),
  sale_amount: nullableNumericLikeSchema.optional(),
  commission_amount: nullableNumericLikeSchema.optional(),
  commission_estimate: nullableNumericLikeSchema.optional(),
  estimated_commission: nullableNumericLikeSchema.optional(),
  contract: assignmentContractSchema.nullable().optional(),
  seller: z
    .looseObject({
      id: idSchema.optional(),
      full_name: nullableStringSchema.optional(),
      name: nullableStringSchema.optional(),
      phone: nullableStringSchema.optional(),
      email: nullableStringSchema.optional(),
      address: nullableStringSchema.optional(),
    })
    .nullable()
    .optional(),
});

const assignmentRowsSchema = z.array(assignmentSchema);

export const pendingAssignmentsResponseSchema = z.union([
  assignmentRowsSchema,
  z
    .looseObject({
      assignments: assignmentRowsSchema.optional(),
      pending_assignments: assignmentRowsSchema.optional(),
      data: z
        .union([
          assignmentRowsSchema,
          z.looseObject({
            assignments: assignmentRowsSchema.optional(),
            pending_assignments: assignmentRowsSchema.optional(),
          }),
        ])
        .optional(),
    })
    .refine(
      (response) =>
        response.assignments !== undefined ||
        response.pending_assignments !== undefined ||
        response.data !== undefined,
      { message: "Expected an assignments list" }
    ),
]);

export const acceptAssignmentResponseSchema = z
  .looseObject({
    assignment: assignmentSchema.optional(),
    status: z.string().optional(),
    message: z.string().optional(),
  })
  .refine(
    (response) =>
      response.assignment !== undefined || response.status !== undefined,
    { message: "Expected an accepted assignment or status" }
  );

const scoreUserSchema = z.looseObject({
  id: idSchema.optional(),
  score: numericLikeSchema,
  score_level: nullableStringSchema.optional(),
  score_override: nullableNumericLikeSchema.optional(),
  score_override_reason: nullableStringSchema.optional(),
  full_name: nullableStringSchema.optional(),
  email: nullableStringSchema.optional(),
});

export const overrideScoreResponseSchema = z.union([
  z.looseObject({
    user: scoreUserSchema,
    message: z.string().optional(),
  }),
  z.looseObject({
    seller: scoreUserSchema,
    message: z.string().optional(),
  }),
  z.looseObject({
    score: numericLikeSchema,
    message: z.string().optional(),
  }),
]);

const historicalSaleSchema = z
  .looseObject({
    id: idSchema,
    guid: idSchema.optional(),
    client_name: nullableStringSchema.optional(),
    full_name: nullableStringSchema.optional(),
    client_identity: nullableStringSchema.optional(),
    identity: nullableStringSchema.optional(),
    client_phone: nullableStringSchema.optional(),
    phone: nullableStringSchema.optional(),
    client_email: nullableStringSchema.optional(),
    email: nullableStringSchema.optional(),
    project_name: nullableStringSchema.optional(),
    lot_label: nullableStringSchema.optional(),
    area_m2: nullableNumericLikeSchema.optional(),
    sale_price: nullableNumericLikeSchema,
    sale_date: timestampSchema,
    payment_mode: nullableStringSchema.optional(),
    sale_status: nullableStringSchema.optional(),
    installments_paid: nullableNumericLikeSchema.optional(),
    rate: nullableNumericLikeSchema,
    commission_amount: nullableNumericLikeSchema,
    commission_status: nullableStringSchema.optional(),
    commission_origin: nullableStringSchema.optional(),
    commission_accrual_date: timestampSchema.optional(),
    evidence_file: nullableStringSchema.optional(),
    is_historical: z.boolean().optional(),
    validation_status: nullableStringSchema,
    rejection_reason: nullableStringSchema.optional(),
    client_user_id: nullableIdSchema.optional(),
    seller_id: nullableIdSchema.optional(),
    created_by: nullableIdSchema.optional(),
    creator_name: nullableStringSchema.optional(),
    validated_by: nullableIdSchema.optional(),
    validated_by_name: nullableStringSchema.optional(),
    validated_at: timestampSchema.optional(),
    created_at: timestampSchema.optional(),
    updated_at: timestampSchema.optional(),
  })
  .refine(
    (sale) => sale.full_name != null || sale.client_name != null,
    { message: "Expected a historical sale client name" }
  );

const historicalSaleRowsSchema = z.array(historicalSaleSchema);

export const historicalSaleResponseSchema = z.union([
  z.looseObject({
    historical_sale: historicalSaleSchema,
    message: z.string().optional(),
  }),
  historicalSaleSchema,
]);

export const historicalSalesResponseSchema = z.union([
  historicalSaleRowsSchema,
  z
    .looseObject({
      historical_sales: historicalSaleRowsSchema.optional(),
      sales: historicalSaleRowsSchema.optional(),
      data: z
        .union([
          historicalSaleRowsSchema,
          z.looseObject({
            historical_sales: historicalSaleRowsSchema.optional(),
            sales: historicalSaleRowsSchema.optional(),
          }),
        ])
        .optional(),
      pagination: paginationSchema.optional(),
    })
    .refine(
      (response) =>
        response.historical_sales !== undefined ||
        response.sales !== undefined ||
        response.data !== undefined ||
        response.pagination !== undefined,
      { message: "Expected a historical sales list" }
    ),
]);

export const historicalSaleMutationResponseSchema = z.looseObject({
  historical_sale: historicalSaleSchema.optional(),
  id: idSchema.optional(),
  message: z.string().optional(),
});

export const historicalEvidenceUploadResponseSchema = z.looseObject({
  historical_sale: historicalSaleSchema,
  message: z.string().optional(),
});

export const evidenceUrlResponseSchema = z.looseObject({
  evidence_url: z.string(),
});

const historicalImportRowErrorSchema = z.looseObject({
  row: numericLikeSchema.optional(),
  reason: z.string().optional(),
});

const historicalImportSkipSchema = z.looseObject({
  row: numericLikeSchema.optional(),
  reason: z.string().optional(),
  name: z.string().optional(),
});

export const historicalImportResponseSchema = z.looseObject({
  total: numericLikeSchema,
  valid: numericLikeSchema,
  imported: numericLikeSchema,
  skipped: numericLikeSchema,
  errors: z.array(historicalImportRowErrorSchema),
  skipped_rows: z.array(historicalImportSkipSchema).optional(),
});

const commissionRulesSchema = z
  .looseObject({
    default_rate: numericLikeSchema.optional(),
    defaultRate: numericLikeSchema.optional(),
    commission_rate: numericLikeSchema.optional(),
    rate: numericLikeSchema.optional(),
    seller_rate: nullableNumericLikeSchema.optional(),
    unassigned_rate: numericLikeSchema.optional(),
    unassignedRate: numericLikeSchema.optional(),
    no_seller_rate: numericLikeSchema.optional(),
    payment_rule: z.string().optional(),
    paymentRule: z.string().optional(),
    acceptance_window_hours: numericLikeSchema.optional(),
    acceptance_window: numericLikeSchema.optional(),
    assignment_window_hours: numericLikeSchema.optional(),
    acceptanceWindowHours: numericLikeSchema.optional(),
  })
  .refine(
    (rules) =>
      rules.default_rate !== undefined ||
      rules.defaultRate !== undefined ||
      rules.commission_rate !== undefined ||
      rules.rate !== undefined,
    { message: "Commission rules are missing the default rate" }
  );

export const commissionRulesResponseSchema = z.union([
  z.looseObject({
    rules: commissionRulesSchema,
    message: z.string().optional(),
  }),
  commissionRulesSchema,
]);

export const commissionRulesMutationResponseSchema = z.looseObject({
  rules: commissionRulesSchema.optional(),
  message: z.string().optional(),
});

const commissionExceptionSchema = z
  .looseObject({
    id: idSchema.optional(),
    seller_id: idSchema.optional(),
    user_id: idSchema.optional(),
    seller_name: nullableStringSchema.optional(),
    name: nullableStringSchema.optional(),
    rate: numericLikeSchema.optional(),
    commission_rate: numericLikeSchema.optional(),
    percentage: numericLikeSchema.optional(),
    seller: z
      .looseObject({
        id: idSchema.optional(),
        full_name: nullableStringSchema.optional(),
        name: nullableStringSchema.optional(),
      })
      .nullable()
      .optional(),
  })
  .refine(
    (exception) =>
      exception.seller_id !== undefined ||
      exception.user_id !== undefined ||
      exception.seller !== undefined ||
      exception.seller_name != null ||
      exception.name != null,
    { message: "Expected a commission exception seller" }
  )
  .refine(
    (exception) =>
      exception.rate !== undefined ||
      exception.commission_rate !== undefined ||
      exception.percentage !== undefined,
    { message: "Expected a commission exception rate" }
  );

const commissionExceptionRowsSchema = z.array(commissionExceptionSchema);

export const commissionExceptionsResponseSchema = z.union([
  commissionExceptionRowsSchema,
  z
    .looseObject({
      exceptions: commissionExceptionRowsSchema.optional(),
      commission_exceptions: commissionExceptionRowsSchema.optional(),
      data: z
        .union([
          commissionExceptionRowsSchema,
          z.looseObject({
            exceptions: commissionExceptionRowsSchema.optional(),
            commission_exceptions: commissionExceptionRowsSchema.optional(),
          }),
        ])
        .optional(),
    })
    .refine(
      (response) =>
        response.exceptions !== undefined ||
        response.commission_exceptions !== undefined ||
        response.data !== undefined,
      { message: "Expected a commission exceptions list" }
    ),
]);

export const upsertCommissionExceptionResponseSchema = z.looseObject({
  exception: commissionExceptionSchema.optional(),
  message: z.string().optional(),
});

export const deleteCommissionExceptionResponseSchema = z.looseObject({
  message: z.string().optional(),
});

export type CommissionRulesResponse = z.infer<
  typeof commissionRulesResponseSchema
>;
