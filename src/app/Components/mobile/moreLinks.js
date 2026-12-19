// The pages that aren't apps (the desktop has them in the profile menu), for the phone menu. Same
// rules as Wrapper's UserProfile: who sees what must stay the same in both.
import { Activity, Briefcase, ClipboardCheck, ClipboardList, Landmark, Megaphone, Settings, Ticket, Users, BadgePercent } from "lucide-react";
import { hasApp } from "./apps";

export function moreLinks(me = {}, business = {}) {
  const staff = me.isDev === true;
  return [
    { label: "My tasks", path: "Tasks", icon: ClipboardList, show: true },
    { label: "Appraisals", path: "Appraisals", icon: ClipboardCheck, show: hasApp(business, "hr") },
    { label: "Recruitment", path: "Recruitment", icon: Briefcase, show: hasApp(business, "hr") },
    { label: "Events", path: "Events", icon: Ticket, show: hasApp(business, "events") && Boolean(me.isAdmin || me.eventManager || me.eventCheckIn || me.isAccountant || me.isCFO) },
    { label: "Settings", path: "Settings", icon: Settings, show: Boolean(me.isAdmin || me.isHRM) },
    { label: "BADE service status", path: "Service-Status", icon: Activity, show: me.isAdmin === true },
    { label: "Ad requests", path: "Bade-Ads", icon: BadgePercent, show: staff },
    { label: "Referral partners", path: "Bade-Referrals", icon: Users, show: staff },
    { label: "BADE collects", path: "Bade-Collects", icon: Landmark, show: staff },
    { label: "Messages to users", path: "Bade-Messages", icon: Megaphone, show: staff },
    { label: "Server health", path: "Bade-Health", icon: Activity, show: staff },
  ].filter((l) => l.show);
}
