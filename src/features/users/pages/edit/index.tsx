import { useState, useEffect, useContext, useCallback } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate, useParams } from "react-router-dom";
import { usersApi } from "../../api";
import { userResponseSchema } from "../../schemas";
import type { User } from "../../types";
import AuthContext from "../../../../contexts/AuthContext";
import { useLocale } from "../../../../contexts/LocaleContext";
import UserForm, { formatCedula, formatRTN } from "../../components/UserForm";
import RightSidebar from "../../components/RightSidebar";
import Button from "@/shared/ui/Button";
import ErrorState from "@/shared/ui/ErrorState";
import Skeleton from "@/shared/ui/Skeleton";
import { useApiQuery } from "@/shared/query/useApiQuery";
import { formatDate } from "../../../../shared/utils/formatters";
import {
  canEditTarget,
  isAdmin,
  isCollaborator,
} from "@/shared/auth/roles";

const toInitialValues = (user: User) => ({
  full_name: user.full_name || "",
  phone: user.phone || "",
  email: user.email || "",
  identity: formatCedula(String(user.identity || "")),
  rtn: formatRTN(String(user.rtn || "")),
  address: user.address || "",
  role: user.role || "user",
});

const getLastAccess = (user: User | null | undefined) =>
  user?.last_sign_in_at ||
  user?.last_login_at ||
  user?.last_access_at ||
  user?.last_seen_at ||
  null;

function EditUser() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user: currentUser } = useContext(AuthContext);
  const { t } = useLocale();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  const {
    data: userData,
    error: userError,
    isLoading: loading,
    mutate: mutateUser,
  } = useApiQuery(id ? `/api/v1/users/${id}` : null, {
    schema: userResponseSchema,
  });

  const user = (userData && "user" in userData ? userData.user : userData) as
    | User
    | null
    | undefined;
  const error = userError ? userError.message || t("common.error") : null;
  const fetchUser = useCallback(() => {
    void mutateUser();
  }, [mutateUser]);

  useEffect(() => {
    if (!showProfile) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setShowProfile(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [showProfile]);

  const handleSubmit = async (formData: Record<string, string>, imageFile: File | null) => {
    setSubmitError(null);
    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        full_name: formData.full_name,
        phone: formData.phone,
        email: formData.email,
        identity: String(formData.identity ?? "").replace(/\D/g, ""),
        rtn: String(formData.rtn ?? "").replace(/\D/g, ""),
        address: formData.address,
        role: isAdmin(currentUser?.role) ? formData.role : (user?.role ?? "user"),
      };
      if (canSetPassword && formData.password !== "") {
        payload.password = formData.password;
        payload.password_confirmation = formData.password_confirmation;
      }

      await usersApi.update(id as string, payload);

      if (imageFile) {
        const imageData = new FormData();
        imageData.append("image", imageFile);
        try {
          await usersApi.uploadPicture(id as string, imageData);
        } catch (imgErr) {
          console.error("Failed to upload profile picture", imgErr);
        }
      }

      navigate("/users");
    } catch (err) {
      const message = err instanceof Error && "errors" in err && Array.isArray(err.errors)
        ? (err.errors as unknown[]).map(String).join(", ")
        : err instanceof Error ? err.message : t("users.errorUpdatingUser");
      setSubmitError(message);
    } finally {
      setSubmitting(false);
    }
  };

  const role = String(user?.role || "user").toLowerCase();
  const roleLabel = t(`userFilter.${role === "user" ? "client" : role}`);
  const accessDenied = Boolean(user) && !canEditTarget(currentUser, user ?? null);
  const canSetPassword =
    !isCollaborator(currentUser?.role) ||
    String(currentUser?.id) === String(user?.id);
  const lastAccess = getLastAccess(user);
  const meta = user
    ? lastAccess
      ? t("users.profileSummary", {
          role: roleLabel,
          date: user.created_at ? formatDate(user.created_at) : "—",
          lastAccess: formatDate(lastAccess),
        })
      : t("users.profileSummaryNoAccess", {
          role: roleLabel,
          date: user.created_at ? formatDate(user.created_at) : "—",
        })
    : t("users.editUserSubtitle");

  return (
    <main className="min-h-screen w-full bg-canvas px-6 pb-6 page-shell xl:px-[48px] xl:pb-[48px]">
      <div className="mx-auto max-w-[1200px] space-y-4">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <nav className="mb-1 flex items-center gap-1.5 text-label text-ink-3">
              <Link to="/users" className="hover:text-ink">
                {t("users.title")}
              </Link>
              <span aria-hidden="true">/</span>
              <span className="truncate">
                {user?.full_name || user?.email || "—"}
              </span>
            </nav>
            <h1 className="text-page font-bold tracking-tight text-ink">
              {t("users.editUser")}
            </h1>
            <p className="mt-1 text-body text-ink-3">{meta}</p>
          </div>
          {user && (
            <Button
              variant="secondary"
              onClick={() => setShowProfile(true)}
            >
              {t("users.viewProfile")}
            </Button>
          )}
        </header>

        {loading ? (
          <Skeleton rows={8} />
        ) : error ? (
          <ErrorState
            title={t("common.error")}
            description={error}
            onRetry={fetchUser}
          />
        ) : accessDenied ? (
          <div className="rounded-card border border-line bg-surface p-6 text-center">
            <h2 className="text-title font-bold text-ink">
              {t("errors.forbiddenTitle")}
            </h2>
            <p className="mt-2 text-body text-ink-3">
              {t("users.adminReadOnly")}
            </p>
            <Link
              to="/users"
              className="mt-4 inline-flex h-10 items-center justify-center rounded-control bg-brand px-4 text-label font-bold text-white transition-colors hover:bg-brand-strong"
            >
              {t("users.backToUsers")}
            </Link>
          </div>
        ) : (
          <UserForm
            mode="edit"
            user={user ?? undefined}
            initialValues={toInitialValues(user || {})}
            onSubmit={handleSubmit}
            error={submitError ?? undefined}
            submitting={submitting}
            creatorRole={currentUser?.role}
            creatorName={String(user && "created_by" in user ? (user as { created_by?: unknown }).created_by ?? "" : "")}
            canSetPassword={canSetPassword}
          />
        )}
      </div>

      {showProfile &&
        user &&
        createPortal(
          <div
            role="presentation"
            className="fixed inset-0 z-[70] flex justify-end bg-black/30"
            onClick={(event) => {
              if (event.target === event.currentTarget) setShowProfile(false);
            }}
          >
            <div className="h-full w-[460px] max-w-full border-l border-line bg-surface shadow-pop">
              <RightSidebar
                user={user ?? undefined}
                onClose={() => setShowProfile(false)}
                showActions={false}
              />
            </div>
          </div>,
          document.body
        )}
    </main>
  );
}

export default EditUser;
