import { useState, useContext } from "react";
import type { UserId } from "../../types";
import { usersApi } from "../../api";
import { useLocation, useNavigate } from "react-router-dom";
import AuthContext from "../../../../contexts/AuthContext";
import { useLocale } from "../../../../contexts/LocaleContext";
import {
  normalizeSellerList,
  sellerName,
} from "@/features/seller/utils/assignment";
import Field from "@/shared/ui/Field";
import Select from "@/shared/ui/Select";
import { isAdminLike, isCollaborator } from "@/shared/auth/roles";
import { useSellerOptions } from "../../hooks/useSellerOptions";
import UserForm from "../../components/UserForm";

const COLLABORATOR_ROLES = ["user", "seller", "collaborator"];

function CreateUser() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user: creator } = useContext(AuthContext);
  const { t } = useLocale();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // The seller clients page sends its seller so the new client joins that
  // portfolio instead of the admin's.
  const contextSellerId = location.state?.sellerId;
  const fromClients = location.state?.from === "clients";
  const [sellerChoice, setSellerChoice] = useState(
    contextSellerId ? String(contextSellerId) : ""
  );

  // Only sellers own a client book, so an admin creating a client from the
  // unfiltered client list must say which seller will own it.
  const needsSeller =
    fromClients && !contextSellerId && isAdminLike(creator?.role);

  const sellersQuery = useSellerOptions(needsSeller);
  const sellers = normalizeSellerList(sellersQuery.data);

  const effectiveSellerId = contextSellerId || (needsSeller ? sellerChoice : "");

  const handleSubmit = async (formData: Record<string, string>, imageFile: File | null) => {
    setError(null);
    const safeRole = isAdminLike(creator?.role)
      ? isCollaborator(creator?.role) &&
        !COLLABORATOR_ROLES.includes(String(formData.role))
        ? "user"
        : formData.role
      : "user";
    if (needsSeller && safeRole === "user" && !sellerChoice) {
      setError(t("users.clients.sellerRequired"));
      return;
    }
    setSubmitting(true);
    try {
      // Map to PascalCase for the backend validator (omit Password if empty - backend generates)
      const payload: Record<string, unknown> = {
        FullName: formData.full_name,
        Email: formData.email,
        Phone: formData.phone,
        Identity: String(formData.identity ?? "").replace(/\D/g, ""),
        RTN: String(formData.rtn ?? "").replace(/\D/g, ""),
        Address: formData.address,
        Role: safeRole,
        CreatedBy: creator?.id,
      };
      if (effectiveSellerId && safeRole === "user") {
        payload.seller_id = Number(effectiveSellerId);
      }
      if (formData.password !== "") {
        payload.Password = formData.password;
      }

      const successBody = (await usersApi.create(payload)) as { id?: UserId; user?: { id?: UserId }; data?: { id?: UserId } } | null;
      const newUserId =
        successBody?.id || successBody?.user?.id || successBody?.data?.id;

      if (imageFile && newUserId) {
        const formDataImage = new FormData();
        formDataImage.append("image", imageFile);
        try {
          await usersApi.uploadPicture(newUserId, formDataImage);
        } catch (imgErr) {
          console.error("Failed to upload profile picture", imgErr);
          // Don't throw error here to allow user creation to succeed
        }
      }

      if (effectiveSellerId && safeRole === "user") {
        navigate(`/users/${effectiveSellerId}/clients`);
      } else if (newUserId) {
        navigate(`/settings/user/${newUserId}`);
      } else {
        navigate("/users");
      }
    } catch (err) {
      const msg =
        err instanceof Error && "errors" in err && Array.isArray(err.errors)
          ? (err.errors as unknown[]).map(String).join(", ")
          : err instanceof Error ? err.message : t("users.errorCreatingUser");
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen w-full bg-canvas px-6 pb-6 page-shell xl:px-[48px] xl:pb-[48px]">
      <div className="mx-auto max-w-4xl space-y-4">
        <header>
          <h1 className="text-page font-bold tracking-tight text-ink">
            {t("users.createUserTitle")}
          </h1>
          <p className="mt-1 text-body text-ink-3">
            {t("users.subtitle") || "Fill in the details to create a new user"}
          </p>
        </header>

        {needsSeller && (
          <div className="rounded-card border border-line bg-surface p-4">
            <Field
              label={t("users.clients.newSeller")}
              hint={t("users.clients.sellerRequiredHint")}
              required
            >
              <Select
                value={sellerChoice}
                onChange={(event) => setSellerChoice(event.target.value)}
              >
                <option value="">{t("users.clients.chooseSeller")}</option>
                {sellers.map((seller) => (
                  <option key={String(seller.id)} value={String(seller.id)}>
                    {String(sellerName(seller))}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        )}

        <UserForm
          onSubmit={handleSubmit}
          error={error ?? undefined}
          submitting={submitting}
          creatorRole={creator?.role}
          creatorName={creator?.full_name ?? undefined}
        />
      </div>
    </main>
  );
}

export default CreateUser;
