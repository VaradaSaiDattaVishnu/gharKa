import {
  Home,
  ShoppingBag,
  MessageCircle,
  UserCircle,
  ChefHat,
  Shield,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export function getNavItems(role: string | undefined, { includeProfile = false } = {}): NavItem[] {
  const items: NavItem[] = [{ href: "/feed", label: "Home", icon: Home }];
  if (role === "SELLER" || role === "ADMIN") {
    items.push({ href: "/sell", label: "My Kitchen", icon: ChefHat });
  }
  items.push(
    { href: "/orders", label: "Orders", icon: ShoppingBag },
    { href: "/chat", label: "Chat", icon: MessageCircle }
  );
  if (role === "ADMIN") {
    items.push({ href: "/admin", label: "Admin", icon: Shield });
  }
  if (includeProfile) {
    items.push({ href: "/profile", label: "Profile", icon: UserCircle });
  }
  return items;
}

export function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}
