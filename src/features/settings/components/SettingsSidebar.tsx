import { useContext } from "react";
import AuthContext from "@/contexts/AuthContext";
import { useLocale } from "@/contexts/LocaleContext";
import SettingsNav from "./SettingsNav";
import { isAdminLike } from "@/shared/auth/roles";

function SettingsSidebar() {
  const { user: loggedUser } = useContext(AuthContext);
  const { t } = useLocale();

  return (
    <aside className="flex min-w-0 flex-col gap-4 lg:w-[220px]">
      <SettingsNav
        showOrganization={isAdminLike(loggedUser?.role)}
        ariaLabel={t("settings.admin.navLabel")}
      />
    </aside>
  );
}

export default SettingsSidebar;
