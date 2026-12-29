export type AppTheme = 'editorial' | 'kampus' | 'malam';

export type FontPreset = 'fraunces' | 'bricolage' | 'cormorant';

export type NavView =
  | 'dashboard'
  | 'submit'
  | 'tickets'
  | 'map'
  | 'simulator'
  | 'staff'
  | 'reports';

export type TicketCategory =
  | 'Fasilitas'
  | 'Akademik'
  | 'Parkir Kampus'
  | 'Layanan Mahasiswa'
  | 'Kantin'
  | 'Keamanan & IT';

export type TicketPriority = 'Rendah' | 'Sedang' | 'Tinggi' | 'Darurat';

export type TicketStatus = 'Menunggu' | 'Diproses' | 'Selesai' | 'Eskalasi';

export type UserRole = 'student' | 'staff' | 'admin';

export interface TicketComment {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  message: string;
  createdAt: string;
}

export interface Ticket {
  id: string;
  ticketCode: string;
  title: string;
  description: string;
  category: TicketCategory;
  zoneId: string;
  zoneName: string;
  priority: TicketPriority;
  status: TicketStatus;
  reporterLabel: string;
  isAnonymous: boolean;
  isPublic: boolean;
  ownerId: string;
  assignedUnit: string;
  assignedStaffId?: string;
  supportCount: number;
  supportedByMe?: boolean;
  slaHours: number;
  rating?: number;
  keywords: string[];
  comments: TicketComment[];
  createdAt: string;
  updatedAt: string;
}

export interface CampusZone {
  id: string;
  name: string;
  shortName: string;
  code: string;
  description: string;
  categories: TicketCategory[];
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface StaffMember {
  id: string;
  name: string;
  role: string;
  unit: string;
  categories: TicketCategory[];
  capacity: number;
  responseTargetHours: number;
  availability: 'Aktif' | 'Siaga' | 'Sibuk';
}

export interface UserSession {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string | null;
  role: UserRole;
  emailVerified: boolean;
}
