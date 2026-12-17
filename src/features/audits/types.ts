interface AuditActor {
  full_name?: string | null;
  email?: string | null;
}

export interface Audit {
  id?: string | number;
  action?: unknown;
  entity?: unknown;
  entity_id?: string | number | null;
  user?: AuditActor | null;
  details?: unknown;
  created_at?: string | null;
  ip_address?: string | null;
  user_agent?: string | null;
  parsed_changes?: Record<string, unknown> | null;
}

export interface AuditListResponse {
  audits?: Audit[];
  total?: unknown;
  total_count?: unknown;
  pagination?: { total?: unknown; count?: unknown } | null;
  meta?: { pagination?: { total?: unknown; count?: unknown } | null } | null;
}
