import { CalendarDays, Package, Plus, Settings, type LucideIcon } from 'lucide-react';

export type NavItem = { to: string; label: string; icon: LucideIcon; primary?: boolean };

/** 4 mục (<= 5 theo ràng buộc bottom nav). "Thêm" là nút nổi trên mobile. */
export const NAV_ITEMS: NavItem[] = [
  { to: '/tu-do', label: 'Tủ đồ', icon: Package },
  { to: '/them', label: 'Thêm sản phẩm', icon: Plus, primary: true },
  { to: '/lich-sale', label: 'Lịch sale', icon: CalendarDays },
  { to: '/cai-dat', label: 'Cài đặt', icon: Settings },
];
