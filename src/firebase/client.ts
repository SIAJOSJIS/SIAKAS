import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { Ticket, TicketComment, TicketStatus, UserRole } from '../types';

export const ADMIN_EMAIL = 'fadiladisaputro123@gmail.com';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission denied on test/connection still confirms server reachability
    return true;
  }
}

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return signOut(auth);
}

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  email: string
): Promise<UserRole> {
  const isBootstrappedAdmin = email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
  const role: UserRole = isBootstrappedAdmin ? 'admin' : 'student';

  try {
    const profileRef = doc(db, 'users', uid);
    await setDoc(
      profileRef,
      {
        uid,
        displayName: (displayName || 'Mahasiswa').slice(0, 100),
        role: isBootstrappedAdmin ? 'student' : 'student',
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    // Non-fatal if profile already exists with admin role or update rules reject role change
    console.warn('Profile sync skipped:', err instanceof Error ? err.message : String(err));
  }

  try {
    if (email) {
      await setDoc(
        doc(db, 'users', uid, 'private', 'info'),
        {
          email: email.slice(0, 160),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (err) {
    console.warn('Private info sync skipped:', err instanceof Error ? err.message : String(err));
  }

  return role;
}

function mapDocToTicket(id: string, data: Record<string, unknown>): Ticket {
  return {
    id,
    ticketCode: String(data.ticketCode ?? 'SK-0000-0000'),
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    category: (data.category as Ticket['category']) ?? 'Fasilitas',
    zoneId: String(data.zoneId ?? 'gedung-rektorat'),
    zoneName: String(data.zoneName ?? 'Gedung Rektorat & Layanan'),
    priority: (data.priority as Ticket['priority']) ?? 'Sedang',
    status: (data.status as Ticket['status']) ?? 'Menunggu',
    reporterLabel: String(data.reporterLabel ?? 'Anonim'),
    isAnonymous: Boolean(data.isAnonymous),
    isPublic: data.isPublic !== false,
    ownerId: String(data.ownerId ?? 'unknown'),
    assignedUnit: String(data.assignedUnit ?? 'Unit Sarpras'),
    assignedStaffId: data.assignedStaffId ? String(data.assignedStaffId) : undefined,
    supportCount: Number(data.supportCount ?? 1),
    slaHours: Number(data.slaHours ?? 48),
    rating: typeof data.rating === 'number' ? data.rating : undefined,
    keywords: Array.isArray(data.keywords) ? data.keywords.map(String).slice(0, 10) : [],
    comments: [],
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export function subscribePublicTickets(
  onData: (tickets: Ticket[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'tickets';
  const q = query(
    collection(db, path),
    where('isPublic', '==', true),
    orderBy('createdAt', 'desc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => mapDocToTicket(d.id, d.data() as Record<string, unknown>));
      onData(items);
    },
    (error) => {
      console.warn('Ticket snapshot warning:', error.message);
      onError(error);
    }
  );
}

export async function createCloudTicket(
  ticket: Omit<Ticket, 'id' | 'comments' | 'createdAt' | 'updatedAt' | 'supportedByMe'>
): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk dengan akun Google terlebih dahulu untuk menyimpan ke cloud.');
  }
  const ticketId = `tk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `tickets/${ticketId}`;
  try {
    const batch = writeBatch(db);
    const ticketRef = doc(db, 'tickets', ticketId);
    const payload: Record<string, unknown> = {
      ticketCode: ticket.ticketCode.slice(0, 24),
      title: ticket.title.slice(0, 140),
      description: ticket.description.slice(0, 2000),
      category: ticket.category,
      zoneId: ticket.zoneId.slice(0, 40),
      zoneName: ticket.zoneName.slice(0, 100),
      priority: ticket.priority,
      status: 'Menunggu',
      reporterLabel: ticket.reporterLabel.slice(0, 80),
      isAnonymous: ticket.isAnonymous,
      isPublic: true,
      ownerId: user.uid,
      assignedUnit: ticket.assignedUnit.slice(0, 80),
      supportCount: 1,
      slaHours: Math.max(1, Math.min(720, Math.round(ticket.slaHours))),
      keywords: ticket.keywords.slice(0, 10).map((k) => k.slice(0, 40)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (ticket.assignedStaffId) {
      payload.assignedStaffId = ticket.assignedStaffId.slice(0, 80);
    }
    batch.set(ticketRef, payload);
    batch.set(doc(db, 'tickets', ticketId, 'supports', user.uid), {
      userId: user.uid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return ticketId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleCloudSupport(
  ticket: Ticket,
  currentlySupported: boolean
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `tickets/${ticket.id}`;
  try {
    const batch = writeBatch(db);
    const ticketRef = doc(db, 'tickets', ticket.id);
    const supportRef = doc(db, 'tickets', ticket.id, 'supports', user.uid);
    const nextCount = currentlySupported
      ? Math.max(0, ticket.supportCount - 1)
      : ticket.supportCount + 1;

    if (currentlySupported) {
      batch.delete(supportRef);
    } else {
      batch.set(supportRef, {
        userId: user.uid,
        createdAt: serverTimestamp(),
      });
    }
    batch.update(ticketRef, {
      supportCount: nextCount,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudTicketStatus(
  ticketId: string,
  status: TicketStatus,
  assignedUnit?: string,
  assignedStaffId?: string
): Promise<void> {
  const path = `tickets/${ticketId}`;
  try {
    const updates: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (assignedUnit) updates.assignedUnit = assignedUnit.slice(0, 80);
    if (assignedStaffId) updates.assignedStaffId = assignedStaffId.slice(0, 80);
    await setDoc(doc(db, 'tickets', ticketId), updates, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchTicketComments(ticketId: string): Promise<TicketComment[]> {
  const path = `tickets/${ticketId}/comments`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        authorId: String(data.authorId ?? ''),
        authorName: String(data.authorName ?? 'Pengguna'),
        authorRole: (data.authorRole as UserRole) ?? 'student',
        message: String(data.message ?? ''),
        createdAt: toIso(data.createdAt),
      };
    });
  } catch {
    return [];
  }
}

export async function addCloudComment(
  ticketId: string,
  authorName: string,
  authorRole: UserRole,
  message: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const commentId = `cm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `tickets/${ticketId}/comments/${commentId}`;
  try {
    await setDoc(doc(db, 'tickets', ticketId, 'comments', commentId), {
      authorId: user.uid,
      authorName: authorName.slice(0, 80),
      authorRole: authorRole === 'admin' ? 'admin' : 'student',
      message: message.slice(0, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
