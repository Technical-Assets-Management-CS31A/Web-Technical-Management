import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useLoggedInUser } from "../../../hooks/userHooks";
import type { UserDto } from "../../../@types/types";
import { useSettingsState } from "../../../states/settings-state";
import { SETTINGS_CONTENT as T } from "../../../constants/settingsContent";
import { BookOpen, CircleUserRound, DatabaseZap, Package, Palette, SlidersHorizontal } from "lucide-react";
import { canViewGuide, isAdmin } from "../../../utils/usersData/userData";

export type SettingsTab = "profile" | "businessRules" | "inventory" | "appearance" | "guide" | "dataRetention";

export const TABS: { key: SettingsTab; label: string; description: string; icon: React.ElementType }[] = [
  { key: "profile", label: T.tabs.profile, description: T.tabDescriptions.profile, icon: CircleUserRound },
  { key: "businessRules", label: T.tabs.businessRules, description: T.tabDescriptions.businessRules, icon: SlidersHorizontal },
  { key: "inventory", label: T.tabs.inventory, description: T.tabDescriptions.inventory, icon: Package },
  { key: "appearance", label: T.tabs.appearance, description: T.tabDescriptions.appearance, icon: Palette },
  { key: "guide", label: T.tabs.guide, description: T.tabDescriptions.guide, icon: BookOpen },
  { key: "dataRetention", label: T.tabs.dataRetention, description: T.tabDescriptions.dataRetention, icon: DatabaseZap },
];

export const useSettingsViewModel = () => {
  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");
  const { showEditProfile, setShowEditProfile } = useSettingsState();
  const { data, isLoading, isError, error, refetch } = useQuery(useLoggedInUser());

  const user: UserDto | null = useMemo(() => data ?? null, [data]);
  // The Guide tab shows only for admins and tech staff.
  // Data retention (end-of-project deletion) is admin only.
  const tabs = TABS.filter(
    (t) => (t.key !== "guide" || canViewGuide(user?.role ?? "")) && (t.key !== "dataRetention" || isAdmin(user?.role ?? "")),
  );

  return {
    activeTab,
    setActiveTab,
    showEditProfile,
    setShowEditProfile,
    data,
    isLoading,
    isError,
    error,
    refetch,
    user,
    tabs,
  };
};

export type SettingsViewModel = ReturnType<typeof useSettingsViewModel>;
