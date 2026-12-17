import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import useSWR from "swr";
import AuthContext from "@/contexts/AuthContext";
import { useLocale } from "@/contexts/LocaleContext";
import type { TranslationParams } from "@/contexts/LocaleContext";
import { notificationsApi } from "@/shared/api/notifications";
import type { Notification } from "@/shared/api/notifications";
import { sellerApi } from "@/features/seller/api";
import { apiQueryKey } from "@/shared/query/queryKeys";
import AssignmentCard from "@/features/seller/components/AssignmentCard";
import type { ComponentProps } from "react";
import {
  normalizeAssignmentList,
  normalizeAssignmentStatus,
} from "@/features/seller/utils/assignment";

const PAGE_SIZE = 20;
// Remounts within this window reuse the last list; mutations through
// apiClient invalidate /api/v1/notifications and /api/v1/assignments.
const LIST_TTL = 15_000;

type Translate = (key: string, params?: TranslationParams) => string;

/** Notification fields are `unknown` at the API boundary; read them as strings. */
const str = (value: unknown): string =>
  value == null ? "" : String(value);

/** Shape of a notification item used by the bell; API values stay `unknown`. */
interface BellNotification extends Notification {
  title?: string | null;
  message?: string | null;
  created_at?: string | number | Date | null;
  read_at?: string | number | Date | null;
}

/** Assignment rows merged from the pending list and assignment notifications. */
type SellerAssignmentInput = ComponentProps<typeof AssignmentCard>["assignment"];

interface BellAssignment {
  id: string | number;
  status?: string;
  accept_deadline_at?: string | number | Date | null;
  deadline?: string | number | Date | null;
  expires_at?: string | number | Date | null;
  responded_at?: string | null;
  accepted_at?: string | null;
  contract?: SellerAssignmentInput["contract"];
  [key: string]: unknown;
}

const timeAgo = (value: unknown, t: Translate) => {
  if (typeof value !== "string" && typeof value !== "number" && !(value instanceof Date)) {
    return "";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const minutes = Math.floor((Date.now() - date.getTime()) / 60000);
  if (minutes < 1) return t("common.justNow");
  if (minutes < 60) return t("common.timeAgo.minutes", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("common.timeAgo.hours", { count: hours });
  const days = Math.floor(hours / 24);
  return t("common.timeAgo.days", { count: days });
};

const isUnread = (item: BellNotification) => !item.read_at;

const notificationType = (item: BellNotification) =>
  String(
    item?.notification_type ||
      item?.type ||
      (item?.data as { type?: unknown } | undefined)?.type ||
      ""
  ).toLowerCase();

const assignmentNotificationId = (item: BellNotification) =>
  (item?.assignment_id ??
    (item?.data as { assignment_id?: string | number } | undefined)?.assignment_id ??
    (item?.assignment as { id?: string | number } | undefined)?.id ??
    null) as string | number | null;

const isAssignmentCreated = (type: string) =>
  type === "assignment_created" ||
  type === "assignment_pending" ||
  type === "assignment";

const isAssignmentExpired = (type: string) =>
  type === "assignment_expired" || type === "assignment_rejected";

function NotificationsBell() {
  const { token, user, loading: authLoading } = useContext(AuthContext);
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<BellNotification[]>([]);
  const [pendingAssignments, setPendingAssignments] = useState<BellAssignment[]>([]);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [loadingMore, setLoadingMore] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [moreError, setMoreError] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | number | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [counts, setCounts] = useState<{ all: number | null; unread: number }>({
    all: null,
    unread: 0,
  });
  const rootRef = useRef<HTMLDivElement>(null);
  const retriedRef = useRef(false);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cancel the pending hydration retry if the bell unmounts first.
  useEffect(
    () => () => {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    },
    []
  );

  const canSeeAssignments = user?.role === "seller";

  const listParams = useMemo<Record<string, string | number>>(() => {
    const params: Record<string, string | number> = { limit: PAGE_SIZE };
    if (filter === "unread") params.status = "unread";
    return params;
  }, [filter]);

  const listKey =
    !authLoading && token
      ? apiQueryKey("/api/v1/notifications", listParams)
      : null;
  const listQuery = useSWR(listKey, () => notificationsApi.list(listParams), {
    dedupingInterval: LIST_TTL,
  });

  const pendingKey =
    !authLoading && token && canSeeAssignments
      ? apiQueryKey("/api/v1/assignments/pending")
      : null;
  const assignmentsQuery = useSWR(
    pendingKey,
    () => sellerApi.listPendingAssignments().catch(() => null),
    { dedupingInterval: LIST_TTL }
  );

  // The list is local state because it also receives optimistic reads and
  // appended pages. Seed it from SWR during render instead of in an effect, so
  // a fetched page is not first committed with the previous list and then
  // replaced by a second render.
  const [syncedList, setSyncedList] = useState<{
    data: typeof listQuery.data;
    filter: typeof filter;
  }>(() => ({ data: listQuery.data, filter }));
  if (syncedList.data !== listQuery.data || syncedList.filter !== filter) {
    setSyncedList({ data: listQuery.data, filter });
    const data = listQuery.data;
    if (data) {
      setItems(data.notifications || []);
      setNextCursor((data.next_cursor ?? null) as string | number | null);
      setHasMore(Boolean(data.has_more));
      setCounts((current) => ({
        all:
          filter === "all" && data.pagination != null
            ? Number((data.pagination as { total?: unknown })?.total) || 0
            : current.all,
        unread: Number(data.unread_count) || 0,
      }));
    }
  }

  const [syncedAssignments, setSyncedAssignments] = useState(assignmentsQuery.data);
  if (syncedAssignments !== assignmentsQuery.data) {
    setSyncedAssignments(assignmentsQuery.data);
    const assignments = assignmentsQuery.data;
    if (assignments !== undefined) {
      setPendingAssignments(
        normalizeAssignmentList(assignments).map((assignment) => ({
          ...assignment,
          id:
            typeof assignment.id === "string" ||
            typeof assignment.id === "number"
              ? assignment.id
              : String(assignment.id),
          status:
            assignment.status === undefined
              ? undefined
              : String(assignment.status),
          contract: assignment.contract ?? undefined,
        }))
      );
    }
  }

  const { mutate: mutateList } = listQuery;
  const listErrorStatus =
    listQuery.error &&
    typeof listQuery.error === "object" &&
    "status" in listQuery.error
      ? (listQuery.error as { status?: unknown }).status
      : undefined;

  useEffect(() => {
    // A request can fire before the API client receives the token on a cold
    // load; retry once shortly after hydration.
    if (listErrorStatus !== 401 || retriedRef.current) return;
    retriedRef.current = true;
    retryTimerRef.current = setTimeout(() => {
      void mutateList();
    }, 700);
  }, [listErrorStatus, mutateList]);

  const loading = Boolean(token) && listQuery.isLoading;
  const error =
    mutationError ?? (listQuery.error ? "notifications.loadError" : null);

  const retry = () => {
    setMutationError(null);
    void mutateList();
  };

  const loadMore = useCallback(async () => {
    if (!token || !hasMore || loadingMore) return;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const params: Record<string, string | number> = { limit: PAGE_SIZE };
      if (filter === "unread") params.status = "unread";
      if (nextCursor != null) params.cursor = nextCursor;
      const data = await notificationsApi.list(params);
      const page = data?.notifications || [];
      setItems((current) => {
        const seen = new Set(current.map((item) => str(item.id)));
        return [
          ...current,
          ...(page as BellNotification[]).filter((item) => !seen.has(str(item.id))),
        ];
      });
      setNextCursor((data?.next_cursor ?? null) as string | number | null);
      setHasMore(Boolean(data?.has_more));
      const unread = Number(data?.unread_count);
      setCounts((current) => ({
        all: current.all,
        unread: Number.isFinite(unread) ? unread : current.unread,
      }));
    } catch {
      setMoreError("notifications.loadMoreError");
    } finally {
      setLoadingMore(false);
    }
  }, [token, hasMore, loadingMore, filter, nextCursor]);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node | null)) setOpen(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);

    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const markAll = async () => {
    try {
      await notificationsApi.markAllAsRead();
      setMutationError(null);
      setCounts((current) => ({ ...current, unread: 0 }));
      if (filter === "unread") {
        void mutateList();
        return;
      }
      const now = new Date().toISOString();
      setItems((current) =>
        current.map((item) => ({ ...item, read_at: item.read_at || now }))
      );
    } catch {
      setMutationError("notifications.markAllError");
    }
  };

  const markOne = async (id: string | number) => {
    const target = items.find((item) => item.id === id);
    try {
      await notificationsApi.markAsRead(id);
      setMutationError(null);
      const now = new Date().toISOString();
      setItems((current) =>
        current.map((item) =>
          item.id === id ? { ...item, read_at: item.read_at || now } : item
        )
      );
      if (target && isUnread(target)) {
        setCounts((current) => ({
          ...current,
          unread: Math.max(0, current.unread - 1),
        }));
      }
    } catch {
      setMutationError("notifications.markOneError");
    }
  };

  const resolveAssignment = (
    id: string | number | undefined,
    status: string
  ) => {
    setPendingAssignments((current) =>
      current.map((item) =>
        String(item.id) === String(id) ? { ...item, status } : item
      )
    );
  };

  const assignmentEntries = useMemo(() => {
    const map = new Map<string, BellAssignment>();
    pendingAssignments.forEach((assignment) => {
      map.set(String(assignment.id), assignment);
    });

    items.forEach((item) => {
      if (!isAssignmentCreated(notificationType(item))) return;
      const id = assignmentNotificationId(item);
      if (!id || map.has(String(id))) {
        return;
      }
      const data = ((item.assignment ?? item.data) ?? {}) as Record<string, unknown>;
      map.set(String(id), {
        ...data,
        id,
        status: String(data.status || item.status || "pending"),
        accept_deadline_at:
          (data.accept_deadline_at as string | number | Date | undefined) ||
          (item.accept_deadline_at as string | number | Date | undefined) ||
          (item.data as { accept_deadline_at?: string | number | Date } | undefined)?.accept_deadline_at,
        assigned_at: item.created_at,
      });
    });

    return [...map.values()].filter((assignment) =>
      ["pending", "accepted", "expired"].includes(
        normalizeAssignmentStatus(assignment.status)
      )
    );
  }, [pendingAssignments, items]);

  const assignmentIds = useMemo(
    () => new Set(assignmentEntries.map((assignment) => String(assignment.id))),
    [assignmentEntries]
  );

  const visibleNotifications = useMemo(
    () =>
      items.filter((item) => {
        if (!isAssignmentCreated(notificationType(item))) return true;
        const id = assignmentNotificationId(item);
        if (id) return !assignmentIds.has(String(id));
        return assignmentEntries.length === 0;
      }),
    [items, assignmentEntries, assignmentIds]
  );

  const unreadCount = counts.unread;
  const visibleItems =
    filter === "unread"
      ? visibleNotifications.filter(isUnread)
      : visibleNotifications;
  const allCount = counts.all ?? 0;

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        aria-label={t("notifications.title")}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="relative flex h-10 w-10 items-center justify-center rounded-control border border-line bg-surface text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink"
      >
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5">
          <path
            d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10.3 21a2 2 0 0 0 3.4 0"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t("notifications.title")}
          className="fixed left-3 right-3 top-14 z-50 w-auto rounded-card border border-line bg-surface shadow-pop sm:absolute sm:left-auto sm:right-0 sm:top-12 sm:w-80 sm:max-w-[calc(100vw-1.5rem)]"
        >
          <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
            <div className="flex items-center gap-2">
              <span className="text-body font-bold text-ink">
                {t("notifications.title")}
              </span>
              {unreadCount > 0 && (
                <span className="rounded-chip bg-danger-soft px-1.5 text-micro font-bold text-danger">
                  {unreadCount}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={markAll}
              disabled={unreadCount === 0}
              className="text-micro font-semibold text-brand disabled:opacity-50"
            >
              {t("notifications.markAllAsRead")}
            </button>
          </div>

          <div className="flex gap-1 border-b border-line px-3 py-2">
            {([
              {
                value: "all",
                label: t("notifications.allWithCount", { count: allCount }),
              },
              {
                value: "unread",
                label: t("notifications.unreadWithCount", { count: unreadCount }),
              },
            ] as const).map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => {
                  if (tab.value === filter) return;
                  setMutationError(null);
                  setMoreError(null);
                  setFilter(tab.value);
                }}
                aria-pressed={filter === tab.value}
                className={`rounded-chip px-2 py-1 text-micro font-bold transition-colors ${
                  filter === tab.value
                    ? "bg-brand-soft text-brand-strong"
                    : "text-ink-3 hover:bg-surface-2"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="max-h-80 overflow-y-auto">
            {loading && (
              <p className="px-3 py-4 text-body text-ink-3">
                {t("notifications.loading")}
              </p>
            )}
            {!loading && error && (
              <div className="px-3 py-4 text-center">
                <p className="text-body text-danger">{t(error)}</p>
                <button
                  type="button"
                  onClick={retry}
                  className="mt-2 text-micro font-semibold text-brand"
                >
                  {t("common.retry")}
                </button>
              </div>
            )}
            {!loading &&
              !error &&
              assignmentEntries.map((assignment) => (
                <AssignmentCard
                  key={`assignment-${assignment.id}`}
                  assignment={assignment}
                  compact
                  onAccepted={() => resolveAssignment(assignment.id ?? undefined, "accepted")}
                />
              ))}
            {!loading &&
              !error &&
              visibleItems.map((item) => {
                const type = notificationType(item);
                if (isAssignmentExpired(type)) {
                  return (
                    <div
                      key={item.id}
                      className="flex gap-2 border-b border-line/60 px-3 py-2.5 last:border-0"
                    >
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-danger" />
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-body font-semibold text-ink">
                          {item.title || t("sellerAssignments.expiredTitle")}
                        </p>
                        <p className="break-words text-micro font-medium text-ink-3">
                          {timeAgo(item.created_at, t)}
                        </p>
                        <p className="mt-1 text-micro font-bold uppercase tracking-wide text-danger">
                          {t("sellerAssignments.expiredBadge")}
                        </p>
                        <p className="text-micro text-ink-3">
                          {item.message || t("sellerAssignments.expiredNote")}
                        </p>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={item.id}
                    className={`flex gap-2 border-b border-line/60 px-3 py-2.5 last:border-0 ${
                      isUnread(item) ? "bg-surface-2/60" : ""
                    }`}
                  >
                    <span
                      className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                        isUnread(item) ? "bg-brand" : "bg-line-strong"
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-body font-semibold text-ink">
                        {item.title}
                      </p>
                      <p className="break-words text-micro text-ink-3">
                        {item.message}
                      </p>
                      <p className="text-micro text-ink-3">
                        {timeAgo(item.created_at, t)}
                      </p>
                    </div>
                    {isUnread(item) && (
                      <button
                        type="button"
                        onClick={() => item.id !== undefined && markOne(item.id)}
                        className="shrink-0 self-start text-micro font-semibold text-brand"
                        aria-label={t("notifications.markOneAria", {
                          title: item.title ?? "",
                        })}
                      >
                        {t("notifications.readShort")}
                      </button>
                    )}
                  </div>
                );
              })}
            {!loading &&
              !error &&
              !loadingMore &&
              hasMore && (
                <div className="border-t border-line/60 px-3 py-2">
                  {moreError && (
                    <p className="mb-1 text-center text-micro text-danger">
                      {t(moreError)}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={loadMore}
                    className="w-full rounded-control py-1 text-micro font-semibold text-brand transition-colors hover:bg-surface-2"
                  >
                    {t("notifications.loadMore")}
                  </button>
                </div>
              )}
            {!loading && !error && loadingMore && (
              <p className="px-3 py-2 text-center text-micro text-ink-3">
                {t("notifications.loadingMore")}
              </p>
            )}
            {!loading &&
              !error &&
              assignmentEntries.length === 0 &&
              visibleItems.length === 0 && (
                <p className="px-3 py-6 text-center text-body text-ink-3">
                  {filter === "unread"
                    ? t("notifications.emptyUnread")
                    : t("notifications.noNotifications")}
                </p>
              )}
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationsBell;
