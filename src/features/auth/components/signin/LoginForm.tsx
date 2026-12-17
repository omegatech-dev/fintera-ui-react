
import type { Dispatch, FormEvent, SetStateAction } from "react";
import { useLocale } from "../../../../contexts/LocaleContext";
import Banner from "@/shared/ui/Banner";
import Button from "@/shared/ui/Button";
import Field from "@/shared/ui/Field";
import Input from "@/shared/ui/Input";

export interface SignInFormProps {
  email: string;
  setEmail: Dispatch<SetStateAction<string>>;
  password: string;
  setPassword: Dispatch<SetStateAction<string>>;
  errors: { email: string; password: string };
  handleSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  loading: boolean;
  apiError: string | null;
  setModalOpen: Dispatch<SetStateAction<boolean>>;
}

function LoginForm({
  email,
  setEmail,
  password,
  setPassword,
  errors,
  handleSubmit,
  loading,
  apiError,
  setModalOpen,
}: SignInFormProps) {
  const { t } = useLocale();
  return (
    <div className="w-full">
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {apiError && <Banner tone="danger">{apiError}</Banner>}

        <Field label={t("auth.email")} error={errors.email}>
          <Input
            type="email"
            name="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t("auth.email")}
            invalid={!!errors.email}
            disabled={loading}
          />
        </Field>

        <Field label={t("auth.password")} error={errors.password}>
          <Input
            type="password"
            name="current-password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            invalid={!!errors.password}
            disabled={loading}
          />
        </Field>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="text-label font-bold text-brand transition-colors hover:text-brand-strong hover:underline"
        >
          {t("auth.forgotPassword")}
        </button>

        <Button
          type="submit"
          className="h-[46px] w-full text-body-lg font-bold"
          loading={loading}
        >
          {t("auth.signIn")}
        </Button>

        <p className="text-center text-micro font-medium text-ink-3">
          {t("auth.needHelp")}
        </p>
      </form>
    </div>
  );
}

export default LoginForm;
