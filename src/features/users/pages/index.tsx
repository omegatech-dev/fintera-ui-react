import {
  useState,
  useEffect,
  useContext,
  useCallback,
  useMemo,
  type ChangeEvent,
  type ComponentProps,
} from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { createPortal } from "react-dom";
import debounce from "lodash.debounce";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBan,
  faCheckCircle,
  faEllipsisVertical,
  faEye,
  faPaperPlane,
  faPen,
  faPlus,
  faRightToBracket,
  faTrash,
} from "@fortawesome/free-solid-svg-icons";

import AuthContext from "../../../contexts/AuthContext";
import { useLocale } from "../../../contexts/LocaleContext";
import { useToast } from "../../../contexts/ToastContext";
import { confirmDialog } from "@/shared/ui/ConfirmProvider";
import Button from "@/shared/ui/Button";
import Card from "@/shared/ui/Card";
import Chip from "@/shared/ui/Chip";
import EmptyState from "@/shared/ui/EmptyState";
import ErrorState from "@/shared/ui/ErrorState";
import Input from "@/shared/ui/Input";
import Menu from "@/shared/ui/Menu";
import Pagination from "@/shared/ui/Pagination";
import Skeleton from "@/shared/ui/Skeleton";
import Table from "@/shared/ui/Table";
import { formatDate } from "../../../shared/utils/formatters";
import {
  getAvatarColor,
  getFullImageUrl,
  getInitials,
} from "../../../shared/utils/avatarUtils";
import { resolvePostLoginDestination } from "@/features/auth/postLoginDestination";
import {
  canEditTarget,
  canManageUsers,
  isAdmin,
  isCollaborator,
  normalizeRole,
} from "@/shared/auth/roles";
import { usersApi } from "../api";
import { useUserStats } from "../hooks/useUserStats";
import { useApiQuery } from "@/shared/query/useApiQuery";
import { userListResponseSchema } from "../schemas";
import RightSidebar from "../components/RightSidebar";
import { canImpersonate } from "../utils/impersonation";
import {
  displayUserEmail,
  isHistoricalPlaceholderEmail,
} from "../utils/historicalEmail";
import type { QueryParams, User, UserListResponse, UserStats } from "../types";
import type { TableColumn } from "@/shared/ui/Table";
import { ApiError } from "@/lib/apiClient";

const PER_PAGE = 12;

const ROLE_TONES: Record<string, "violet" | "success" | "info" | "neutral"> = {
  admin: "violet",
  collaborator: "success",
  seller: "info",
  user: "neutral",
};

const isActiveUser = (user: User | null | undefined) => {
  const raw = user?.status ?? user?.is_active;
  if (typeof raw === "boolean") return raw;
  return String(raw || "").toLowerCase() === "active";
};

const getClientCount = (user: User) => {
  const value =
    user?.clients_count ??
    user?.client_count ??
    user?.total_clients ??
    (Array.isArray(user?.clients) ? user.clients.length : null);
  return value === null || value === undefined ? null : value;
};

const getLastAccess = (user: User) =>
  user?.last_sign_in_at ||
  user?.last_login_at ||
  user?.last_access_at ||
  user?.last_seen_at ||
  null;

const readTotal = (data: UserListResponse | unknown) => {
  if (!data) return null;
  const response = data as UserListResponse;
  const pagination = response.pagination || response.meta?.pagination || {};
  const total =
    pagination?.count ?? pagination?.total ?? response.total ?? response.total_count;
  const parsed = Number(total);
  return Number.isFinite(parsed) ? parsed : null;
};

function Users() {
  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [historicalFilter, setHistoricalFilter] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [page, setPage] = useState(1);

  const location = useLocation();
  const navigate = useNavigate();
  const { user: currentUser, impersonating, impersonate } =
    useContext(AuthContext);
  const { t } = useLocale();
  const { showToast } = useToast();
  const userStats = useUserStats();
  const searchParams = new URLSearchParams(location.search);
  const myClients = searchParams.get("my_clients") === "1";

  const filters = useMemo<QueryParams>(() => {
    const next: QueryParams = { status: showAll ? "all" : "active" };
    const term = searchTerm.trim();
    if (term) next.search_term = term;
    if (roleFilter) next.role = roleFilter;
    if (historicalFilter) next.historical = "1";
    if (myClients) next.my_clients = "1";
    return next;
  }, [searchTerm, roleFilter, historicalFilter, showAll, myClients]);

  const listParams = useMemo<QueryParams>(
    () => ({
      ...filters,
      page,
      per_page: PER_PAGE,
      sort: "created_at-desc",
    }),
    [filters, page]
  );

  const {
    data: usersData,
    error: usersError,
    isLoading: loading,
    mutate: mutateUsers,
  } = useApiQuery("/api/v1/users", {
    params: listParams,
    schema: userListResponseSchema,
    dedupingInterval: 0,
  });

  const users = useMemo<User[]>(() => {
    if (!usersData) return [];
    const response = usersData as UserListResponse;
    const items = Array.isArray(response)
      ? response
      : response?.users || response?.items || response?.data || [];
    return Array.isArray(items) ? items : [];
  }, [usersData]);

  const total = useMemo(() => {
    if (!usersData) return 0;
    const response = usersData as UserListResponse;
    const pagination = response?.pagination || response?.meta?.pagination || {};
    return Number(pagination?.count ?? pagination?.total ?? response?.total ?? 0) || 0;
  }, [usersData]);

  const totalPages = useMemo(() => {
    if (!usersData) return 1;
    const response = usersData as UserListResponse;
    const pagination = response?.pagination || response?.meta?.pagination || {};
    const count =
      Number(pagination?.count ?? pagination?.total ?? response?.total ?? 0) || 0;
    const pages =
      Number(pagination?.pages ?? pagination?.total_pages) ||
      (count ? Math.ceil(count / PER_PAGE) : 1);
    return Math.max(1, pages);
  }, [usersData]);

  const error = usersError
    ? usersError.message || t("common.error")
    : null;

  const statsData = userStats.data;
  const statsFallbackEnabled = !statsData && !userStats.isLoading;
  const countBaseParams = useMemo<QueryParams>(
    () => ({
      status: showAll ? "all" : "active",
      ...(myClients ? { my_clients: "1" } : {}),
    }),
    [showAll, myClients]
  );
  const countParams = (extra: QueryParams): QueryParams => ({
    ...countBaseParams,
    ...extra,
    page: 1,
    per_page: 1,
  });

  // Fall back to counting the filtered lists if the stats endpoint is
  // unavailable in an older deployment. Each count is an independent,
  // parallel SWR read sharing one deterministic cache key.
  const totalCountQuery = useApiQuery("/api/v1/users", {
    params: countParams({}),
    schema: userListResponseSchema,
    enabled: statsFallbackEnabled,
    dedupingInterval: 0,
  });
  const adminCountQuery = useApiQuery("/api/v1/users", {
    params: countParams({ role: "admin" }),
    schema: userListResponseSchema,
    enabled: statsFallbackEnabled,
    dedupingInterval: 0,
  });
  const collaboratorCountQuery = useApiQuery("/api/v1/users", {
    params: countParams({ role: "collaborator" }),
    schema: userListResponseSchema,
    enabled: statsFallbackEnabled,
    dedupingInterval: 0,
  });
  const sellerCountQuery = useApiQuery("/api/v1/users", {
    params: countParams({ role: "seller" }),
    schema: userListResponseSchema,
    enabled: statsFallbackEnabled,
    dedupingInterval: 0,
  });
  const userCountQuery = useApiQuery("/api/v1/users", {
    params: countParams({ role: "user" }),
    schema: userListResponseSchema,
    enabled: statsFallbackEnabled,
    dedupingInterval: 0,
  });
  const historicalCountQuery = useApiQuery("/api/v1/users", {
    params: countParams({ historical: "1" }),
    schema: userListResponseSchema,
    enabled: statsFallbackEnabled,
    dedupingInterval: 0,
  });

  const counts = useMemo<Record<string, number | null>>(() => {
    if (statsData) {
      const stats = statsData as UserStats;
      return {
        total: Number(stats?.total ?? 0),
        admin: Number(stats?.admin ?? 0),
        collaborator:
          stats?.collaborator == null ? null : Number(stats.collaborator),
        seller: Number(stats?.seller ?? 0),
        user: Number(stats?.user ?? 0),
        historical: Number(stats?.historical ?? 0),
      };
    }
    return {
      total: readTotal(totalCountQuery.data),
      admin: readTotal(adminCountQuery.data),
      collaborator: readTotal(collaboratorCountQuery.data),
      seller: readTotal(sellerCountQuery.data),
      user: readTotal(userCountQuery.data),
      historical: readTotal(historicalCountQuery.data),
    };
  }, [
    statsData,
    totalCountQuery.data,
    adminCountQuery.data,
    collaboratorCountQuery.data,
    sellerCountQuery.data,
    userCountQuery.data,
    historicalCountQuery.data,
  ]);

  const refreshUsers = useCallback(() => {
    void mutateUsers();
    if (!statsFallbackEnabled) return;
    void totalCountQuery.mutate();
    void adminCountQuery.mutate();
    void collaboratorCountQuery.mutate();
    void sellerCountQuery.mutate();
    void userCountQuery.mutate();
    void historicalCountQuery.mutate();
  }, [
    mutateUsers,
    statsFallbackEnabled,
    totalCountQuery,
    adminCountQuery,
    collaboratorCountQuery,
    sellerCountQuery,
    userCountQuery,
    historicalCountQuery,
  ]);

  const commitSearch = useMemo(
    () =>
      debounce((value) => {
        const term = value.trim();
        setSearchTerm(term.length >= 3 ? term : "");
        setPage(1);
      }, 500),
    []
  );

  useEffect(() => () => commitSearch.cancel(), [commitSearch]);

  const handleSearchChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    setSearchInput(value);
    commitSearch(value);
  };

  const handleRoleChange = useCallback((value: string) => {
    if (value === "historical") {
      setHistoricalFilter(true);
      setRoleFilter("");
    } else {
      setHistoricalFilter(false);
      setRoleFilter(value);
    }
    setPage(1);
  }, []);

  const handleStatusToggle = useCallback(() => {
    setShowAll((value) => !value);
    setPage(1);
  }, []);

  const handlePageChange = useCallback((nextPage: number) => {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const openUser = useCallback((user: User) => {
    setSelectedUser(user);
  }, []);

  useEffect(() => {
    if (!selectedUser) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setSelectedUser(null);
    };
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedUser]);

  useEffect(() => {
    if (location.state?.selectedUserId || location.state?.selectedUserName) {
      const userFromState: User = {
          id: location.state.selectedUserId as string | number,
        identity: location.state.selectedUserId,
        full_name: location.state.selectedUserName,
        phone: location.state.selectedUserPhone,
          credit_score: location.state.selectedUserCreditScore as number | null,
        email: "",
        role: "user",
        status: "active",
      };

      if (location.state.selectedUserName) {
        setSearchInput(location.state.selectedUserName);
        setSearchTerm(location.state.selectedUserName);
      }

      setSelectedUser(userFromState);
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  const handleToggleStatus = useCallback(
    async (user: User) => {
      if (!user?.id) return;
      const nextActive = !isActiveUser(user);
      try {
        await usersApi.toggleStatus(user.id);
        showToast(
          t(
            nextActive
              ? "users.statusUpdatedTo_active"
              : "users.statusUpdatedTo_inactive"
          ),
          "success"
        );
        setSelectedUser((current) =>
          current?.id === user.id
            ? {
                ...current,
                status: nextActive ? "active" : "inactive",
                is_active: nextActive,
              }
            : current
        );
        refreshUsers();
      } catch (err) {
        showToast(err instanceof Error ? err.message : t("common.error"), "error");
      }
    },
    [refreshUsers, showToast, t]
  );

  const handleResendConfirmation = useCallback(
    async (user: User) => {
      if (!user?.id) return;
      try {
        await usersApi.resendConfirmation(user.id);
        showToast(t("users.confirmationSent"), "success");
      } catch (err) {
        showToast(err instanceof Error ? err.message : t("common.error"), "error");
      }
    },
    [showToast, t]
  );

  const handleDelete = useCallback(
    async (user: User) => {
      if (!user?.id) return;
      const confirmed = await confirmDialog({
        title: t("users.confirmDelete", { name: user.full_name || user.email }),
        confirmLabel: t("common.delete"),
      });
      if (!confirmed) return;

      try {
        await usersApi.delete(user.id);
        showToast(t("users.deleteSuccess"), "success");
        setSelectedUser((current) =>
          current?.id === user.id ? null : current
        );
        refreshUsers();
      } catch (err) {
        if (
          (err instanceof ApiError && err.status === 409) ||
          (err instanceof Error && err.message.includes("cannot delete user with active contracts"))
        ) {
          showToast(t("users.deleteActiveContractsError"), "error");
        } else {
          showToast(err instanceof Error ? err.message : t("users.deleteError"), "error");
        }
      }
    },
    [refreshUsers, showToast, t]
  );

  const handleImpersonate = useCallback(
    async (user: User) => {
      if (!user?.id) return;
      const confirmed = await confirmDialog({
        title: t("users.impersonateConfirmTitle", {
          name: user.full_name || user.email,
        }),
        description: t("users.impersonateConfirmBody"),
        confirmLabel: t("users.loginAs"),
        tone: "primary",
      });
      if (!confirmed) return;

      const result = await impersonate?.(user.id);
      if (result?.success) {
        showToast(
          t("users.impersonationStarted", {
            name: result.user?.full_name || user.full_name,
          }),
          "success"
        );
        setSelectedUser(null);
        const destination = resolvePostLoginDestination(result.user);
        if (destination.type === "external") {
          window.location.assign(destination.path);
          return;
        }
        navigate(destination.path);
      } else {
        showToast(t("users.impersonationFailed"), "error");
      }
    },
    [impersonate, navigate, showToast, t]
  );

  const buildMenuItems = useCallback(
    (user: User) => {
      const active = isActiveUser(user);
      const canEdit = canEditTarget(currentUser, user);
      const isSelf =
        String(currentUser?.id) === String(user?.id);
      const canToggle =
        canManageUsers(currentUser?.role) &&
        canEdit &&
        !(isCollaborator(currentUser?.role) && isSelf);
      const canDelete =
        isAdmin(currentUser?.role) ||
        (isCollaborator(currentUser?.role) && canEdit && !isSelf);
      return [
        ...(canEdit
          ? [
              {
                label: t("users.editUser"),
                icon: <FontAwesomeIcon icon={faPen} className="w-3.5" />,
                onSelect: () => navigate(`/users/${user.id}/edit`),
              },
            ]
          : []),
        {
          label: t("users.userDetail"),
          icon: <FontAwesomeIcon icon={faEye} className="w-3.5" />,
          onSelect: () => openUser(user),
        },
        ...(canImpersonate(currentUser, user, { impersonating })
          ? [
              {
                label: t("users.loginAs"),
                icon: (
                  <FontAwesomeIcon icon={faRightToBracket} className="w-3.5" />
                ),
                onSelect: () => handleImpersonate(user),
              },
            ]
          : []),
        ...(canToggle
          ? [
              {
                label: active ? t("users.deactivate") : t("users.activate"),
                icon: (
                  <FontAwesomeIcon
                    icon={active ? faBan : faCheckCircle}
                    className="w-3.5"
                  />
                ),
                onSelect: () => handleToggleStatus(user),
              },
            ]
          : []),
        ...(canEdit && !isHistoricalPlaceholderEmail(user)
          ? [
              {
                label: t("users.invite"),
                icon: <FontAwesomeIcon icon={faPaperPlane} className="w-3.5" />,
                onSelect: () => handleResendConfirmation(user),
              },
            ]
          : []),
        ...(canDelete
          ? [
              {
                label: t("common.delete"),
                tone: "danger",
                icon: <FontAwesomeIcon icon={faTrash} className="w-3.5" />,
                onSelect: () => handleDelete(user),
              },
            ]
          : []),
      ] as ComponentProps<typeof Menu>["items"];
    },
    [
      currentUser,
      handleDelete,
      handleImpersonate,
      handleResendConfirmation,
      handleToggleStatus,
      impersonating,
      navigate,
      openUser,
      t,
    ]
  );

  const renderUserCell = useCallback(
    (user: User) => {
      const lastAccess = getLastAccess(user);
      return (
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-micro font-bold text-white ${getAvatarColor(
              user.full_name
            )}`}
          >
            {user.profile_picture_thumb ? (
              <img
                src={getFullImageUrl(user.profile_picture_thumb)}
                alt={user.full_name || ""}
                className="h-full w-full object-cover"
                loading="lazy"
              />
            ) : (
              getInitials(user.full_name)
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="truncate text-body font-semibold text-ink">
                {user.full_name || "—"}
              </p>
              {user.historical_client && (
                <Chip tone="neutral" className="uppercase">
                  {t("users.historical")}
                </Chip>
              )}
            </div>
            <p className="truncate text-micro text-ink-3">
              {displayUserEmail(user, t)}
            </p>
            {lastAccess && (
              <p className="truncate text-micro text-ink-3">
                {t("users.lastAccess")}: {formatDate(lastAccess)}
              </p>
            )}
          </div>
        </div>
      );
    },
    [t]
  );

  const renderRole = useCallback((user: User) => {
    const role = normalizeRole(user.role);
    return (
      <Chip tone={ROLE_TONES[role]}>
        {t(`userFilter.${role === "user" ? "client" : role}`)}
      </Chip>
    );
  }, [t]);

  const renderStatus = useCallback(
    (user: User) => {
      const active = isActiveUser(user);
      return (
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`h-[7px] w-[7px] rounded-full ${
              active ? "bg-brand" : "bg-ink-3"
            }`}
          />
          <span
            className={`text-label font-semibold ${
              active ? "text-brand-strong" : "text-ink-3"
            }`}
          >
            {t(active ? "common.active" : "common.inactive")}
          </span>
        </span>
      );
    },
    [t]
  );

  const renderActions = useCallback(
    (user: User) => (
      <div
        role="presentation"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <Menu
          label={t("common.actions")}
          icon={<FontAwesomeIcon icon={faEllipsisVertical} />}
          items={buildMenuItems(user)}
        />
      </div>
    ),
    [buildMenuItems, t]
  );

  const renderClients = useCallback(
    (user: User) => {
      const role = normalizeRole(user.role);
      const count = getClientCount(user);
      // Only sellers own a client portfolio; other roles render a plain dash so
      // the column never implies an admin or a client has a book of clients.
      if (role !== "seller") {
        return <span className="text-body text-ink-3">—</span>;
      }
      if (count === null) {
        return <span className="text-body text-ink-3">—</span>;
      }
      return (
        <Link
          to={`/users/${user.id}/clients`}
          onClick={(event) => event.stopPropagation()}
          className="text-body font-semibold text-brand hover:underline"
        >
          {count} {t(count === 1 ? "users.clientSingular" : "users.clientPlural")}
        </Link>
      );
    },
    [t]
  );

  const columns = useMemo(
    () => [
      {
        key: "user",
        header: t("users.tableUser"),
        render: renderUserCell,
      },
      {
        key: "role",
        header: t("users.role"),
        render: renderRole,
      },
      {
        key: "clients",
        header: t("users.clientCount"),
        render: renderClients,
      },
      {
        key: "status",
        header: t("common.status"),
        render: renderStatus,
      },
      {
        key: "actions",
        header: "",
        align: "right",
        render: renderActions,
      },
    ] as TableColumn<User>[],
    [renderActions, renderClients, renderRole, renderStatus, renderUserCell, t]
  );

  const roleChips = useMemo(
    () => [
      { value: "", label: t("common.all"), count: counts.total },
      { value: "admin", label: t("users.filterAdmins"), count: counts.admin },
      {
        value: "collaborator",
        label: t("users.filterCollaborators"),
        count: counts.collaborator,
      },
      {
        value: "seller",
        label: t("users.filterSellers"),
        count: counts.seller,
      },
      { value: "user", label: t("users.filterClients"), count: counts.user },
      {
        value: "historical",
        label: t("users.filterHistorical"),
        count: counts.historical,
      },
    ],
    [counts, t]
  );

  const countLabel = (count: number | null, singularKey: string, pluralKey: string) =>
    `${count} ${t(count === 1 ? singularKey : pluralKey)}`;
  // Frame 06 summarizes users, sellers and clients: admins own no portfolio, so
  // counting them adds a number nobody acts on.
  const subtitle =
    counts.total != null
      ? [
          countLabel(counts.total, "users.userSingular", "users.userPlural"),
          countLabel(counts.seller ?? 0, "users.sellerSingular", "users.sellerPlural"),
          countLabel(counts.user ?? 0, "users.clientSingular", "users.clientPlural"),
        ].join(" · ")
      : t("users.manageSystemUsers");

  const hasFilters = Boolean(searchTerm || roleFilter || historicalFilter || showAll);

  const pageVariants: ComponentProps<typeof motion.main>["variants"] = {
    initial: { opacity: 0, y: 10 },
    animate: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.5, ease: "easeOut" },
    },
  };

  return (
    <motion.main
      variants={pageVariants}
      initial="initial"
      animate="animate"
      className="min-h-screen w-full bg-canvas px-6 pb-6 page-shell xl:px-[48px] xl:pb-[48px]"
    >
      <div className="max-w-[1600px] mx-auto space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-page font-bold tracking-tight text-ink">
              {t("users.title")}
            </h1>
            <p className="mt-1 text-body text-ink-3">{subtitle}</p>
          </div>
          <Button onClick={() => navigate("/users/create")}>
            <FontAwesomeIcon icon={faPlus} />
            {t("userFilter.addUser")}
          </Button>
        </div>

        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-80">
              <svg
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM21 21l-4.35-4.35"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
              <Input
                value={searchInput}
                onChange={handleSearchChange}
                placeholder={t("userFilter.searchPlaceholder")}
                aria-label={t("userFilter.searchPlaceholder")}
                className="h-10 pl-9"
              />
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleStatusToggle}
            >
              {showAll ? t("users.showActiveOnly") : t("users.showAll")}
            </Button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {roleChips.map((chip) => {
              const active =
                chip.value === "historical"
                  ? historicalFilter
                  : !historicalFilter && roleFilter === chip.value;
              return (
                <button
                  key={chip.value || "all"}
                  type="button"
                  onClick={() => handleRoleChange(chip.value)}
                  aria-pressed={active}
                  className={`inline-flex h-[30px] items-center gap-1.5 rounded-chip border px-3 text-label font-semibold transition-colors ${
                    active
                      ? "border-brand bg-brand-soft text-brand-strong"
                      : "border-line bg-surface text-ink-2 hover:bg-surface-2"
                  }`}
                >
                  {chip.label}
                  {chip.count != null && (
                    <span
                      className={`rounded-chip px-1.5 text-micro ${
                        active
                          ? "bg-surface text-brand-strong"
                          : "bg-surface-2 text-ink-3"
                      }`}
                    >
                      {chip.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <ErrorState
            title={t("common.error")}
            description={error}
            onRetry={refreshUsers}
          />
        )}

        <Card bodyClassName="p-0">
          {loading ? (
            <div className="p-5">
              <Skeleton rows={6} />
            </div>
          ) : (
            <>
              <Table
                sort={{ field: "", direction: "asc" }}
                onSortChange={() => {}}
                columns={columns}
                rows={users}
                getRowKey={(user: User) => user.id ?? ""}
                onRowClick={openUser}
                empty={
                  <div className="p-5">
                    <EmptyState
                      variant={hasFilters ? "no-results" : "empty"}
                      title={t("users.noUsersFound")}
                      description={
                        hasFilters
                          ? t("common.tryAdjustingFilters")
                          : t("users.manageSystemUsers")
                      }
                      action={
                        !hasFilters && (
                          <Button
                            size="sm"
                            onClick={() => navigate("/users/create")}
                          >
                            <FontAwesomeIcon icon={faPlus} />
                            {t("userFilter.addUser")}
                          </Button>
                        )
                      }
                    />
                  </div>
                }
                mobileCard={(user) => (
                  <div className="rounded-card border border-line bg-surface p-4">
                    <div className="flex items-start justify-between gap-3">
                      {renderUserCell(user)}
                      {renderActions(user)}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {renderRole(user)}
                      {renderStatus(user)}
                      {renderClients(user)}
                    </div>
                  </div>
                )}
              />
              {totalPages > 1 && (
                <div className="px-5 pb-4">
                  <Pagination
                    page={page}
                    pageCount={totalPages}
                    total={total}
                    perPage={PER_PAGE}
                    onPageChange={handlePageChange}
                  />
                </div>
              )}
            </>
          )}
        </Card>
      </div>

      {createPortal(
        <AnimatePresence>
          {selectedUser && (
          <motion.div
            className="fixed inset-0 z-[70] flex justify-end"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(event) => {
              if (event.target === event.currentTarget) setSelectedUser(null);
            }}
          >
            <div
              className="absolute inset-0 bg-ink/30 backdrop-blur-[1px]"
              aria-hidden="true"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={t("users.userDrawerTitle")}
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "tween", duration: 0.24, ease: "easeOut" }}
              className="relative h-full w-[460px] max-w-full border-l border-line bg-surface shadow-pop"
            >
              <RightSidebar
                user={selectedUser}
                onClose={() => setSelectedUser(null)}
                onToggleStatus={handleToggleStatus}
                onResend={handleResendConfirmation}
                onImpersonate={
                  canImpersonate(currentUser, selectedUser, {
                    impersonating,
                  })
                    ? handleImpersonate
                    : undefined
                }
                onDelete={
                  isAdmin(currentUser?.role) ||
                  (isCollaborator(currentUser?.role) &&
                    canEditTarget(currentUser, selectedUser) &&
                    String(currentUser?.id) !== String(selectedUser?.id))
                    ? handleDelete
                    : undefined
                }
              />
            </motion.div>
          </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </motion.main>
  );
}

export default Users;
