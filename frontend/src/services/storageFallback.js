// LocalStorage Fallback Storage for Standalone / Preview Deployments (e.g. Vercel)
// Allows anyone to register, login, submit complaints, receive officer notifications,
// and update statuses seamlessly even when an external backend is not connected.

const STORAGE_KEYS = {
  USERS: 'smartcitizen_users_db',
  COMPLAINTS: 'smartcitizen_complaints_db',
  NOTIFICATIONS: 'smartcitizen_notifications_db',
};

const DEFAULT_USERS = [
  {
    id: 1,
    name: 'Rajesh Kumar',
    email: 'citizen.demo@smartcitizen.gov',
    phone: '9876543210',
    password: 'Citizen@2026',
    role: 'ROLE_CITIZEN',
  },
  {
    id: 2,
    name: 'Ward Commissioner',
    email: 'admin.civic@smartcitizen.gov',
    phone: '9123456789',
    password: 'Admin@2026',
    role: 'ROLE_ADMIN',
  },
  {
    id: 3,
    name: 'Municipal Officer',
    email: 'officer.demo@smartcitizen.gov',
    phone: '9123456780',
    password: 'Officer@2026',
    role: 'ROLE_OFFICER',
  },
];

const DEFAULT_COMPLAINTS = [
  {
    id: 1,
    complaintId: 'CMP-2026-10021',
    title: 'Deep Potholes on Main Ring Road Near Central Bus Stand',
    category: 'ROADS_AND_POTHOLES',
    description: 'Multiple deep potholes causing traffic congestion and hazard to two-wheelers during night hours.',
    location: 'Sector 4, Main Ring Road, near Bus Stand',
    citizenName: 'Rajesh Kumar',
    citizenEmail: 'citizen.demo@smartcitizen.gov',
    citizenPhone: '9876543210',
    status: 'IN_PROGRESS',
    adminRemark: 'Inspected by Ward Engineer. Road patch-work tender issued, repair scheduled for Wednesday.',
    photo: null,
    createdAt: '2026-10-25T10:30:00Z',
    updatedAt: '2026-10-26T14:15:00Z',
    auditLogs: [
      { id: 1, oldStatus: null, newStatus: 'SUBMITTED', remark: 'Complaint registered via Smart Citizen portal.', actionBy: 'Rajesh Kumar', createdAt: '2026-10-25T10:30:00Z' },
      { id: 2, oldStatus: 'SUBMITTED', newStatus: 'IN_PROGRESS', remark: 'Tender issued for road repair.', actionBy: 'Ward Commissioner', createdAt: '2026-10-26T14:15:00Z' }
    ]
  },
  {
    id: 2,
    complaintId: 'CMP-2026-10045',
    title: 'Contaminated Low-Pressure Water Supply',
    category: 'WATER_SUPPLY',
    description: 'Water received in the morning pipeline is muddy and carries strong odor. Pressure is insufficient.',
    location: 'Block C, Ashoka Nagar',
    citizenName: 'Sneha Patel',
    citizenEmail: 'sneha.patel@example.com',
    citizenPhone: '9123456780',
    status: 'PENDING',
    adminRemark: null,
    photo: null,
    createdAt: '2026-10-26T08:00:00Z',
    updatedAt: '2026-10-26T08:00:00Z',
    auditLogs: [
      { id: 3, oldStatus: null, newStatus: 'PENDING', remark: 'Submitted via citizen portal.', actionBy: 'Sneha Patel', createdAt: '2026-10-26T08:00:00Z' }
    ]
  },
  {
    id: 3,
    complaintId: 'CMP-2026-10078',
    title: 'Frequent Power Outages in Industrial Area',
    category: 'ELECTRICITY',
    description: 'Repeated voltage fluctuations and power cuts during peak hours causing machinery shutdown.',
    location: 'Plot 42, Phase 2 Industrial Estate',
    citizenName: 'Vikram Singh',
    citizenEmail: 'vikram.singh@example.com',
    citizenPhone: '9845012345',
    status: 'RESOLVED',
    adminRemark: 'Substation transformer replaced and load balancing completed.',
    photo: null,
    createdAt: '2026-10-24T16:00:00Z',
    updatedAt: '2026-10-25T18:00:00Z',
    auditLogs: [
      { id: 4, oldStatus: null, newStatus: 'SUBMITTED', remark: 'Complaint submitted.', actionBy: 'Vikram Singh', createdAt: '2026-10-24T16:00:00Z' },
      { id: 5, oldStatus: 'SUBMITTED', newStatus: 'RESOLVED', remark: 'Substation transformer replaced.', actionBy: 'Ward Commissioner', createdAt: '2026-10-25T18:00:00Z' }
    ]
  }
];

const DEFAULT_NOTIFICATIONS = [
  {
    id: 1,
    complaintId: 'CMP-2026-10045',
    subject: 'Contaminated Low-Pressure Water Supply',
    read: false,
    createdAt: '2026-10-26T08:00:00Z',
  },
  {
    id: 2,
    complaintId: 'CMP-2026-10021',
    subject: 'Deep Potholes on Main Ring Road Near Central Bus Stand',
    read: true,
    createdAt: '2026-10-25T10:30:00Z',
  }
];

export const StorageFallback = {
  getUsers: () => {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.USERS);
      if (!data) {
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(DEFAULT_USERS));
        return DEFAULT_USERS;
      }
      return JSON.parse(data);
    } catch {
      return DEFAULT_USERS;
    }
  },

  saveUser: (user) => {
    const users = StorageFallback.getUsers();
    const newUser = {
      ...user,
      id: Date.now(),
      role: user.role || 'ROLE_CITIZEN',
    };
    users.push(newUser);
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    return newUser;
  },

  getComplaints: () => {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.COMPLAINTS);
      if (!data) {
        localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(DEFAULT_COMPLAINTS));
        return DEFAULT_COMPLAINTS;
      }
      return JSON.parse(data);
    } catch {
      return DEFAULT_COMPLAINTS;
    }
  },

  saveComplaint: (complaintData, currentUser) => {
    const complaints = StorageFallback.getComplaints();
    const randomNum = Math.floor(10000 + Math.random() * 90000);
    const complaintId = `CMP-2026-${randomNum}`;
    const now = new Date().toISOString();

    const newComplaint = {
      id: Date.now(),
      complaintId,
      title: complaintData.title?.trim() || 'Untitled Complaint',
      category: complaintData.category || 'OTHER',
      description: complaintData.description?.trim() || '',
      location: complaintData.location?.trim() || 'Not specified',
      citizenName: currentUser?.name || complaintData.citizenName || 'Citizen',
      citizenEmail: currentUser?.email || complaintData.citizenEmail || '',
      citizenPhone: currentUser?.phone || complaintData.citizenPhone || '',
      status: 'PENDING',
      adminRemark: null,
      photo: complaintData.photo || null,
      createdAt: now,
      updatedAt: now,
      auditLogs: [
        {
          id: Date.now(),
          oldStatus: null,
          newStatus: 'PENDING',
          remark: 'Complaint registered via Smart Citizen portal.',
          actionBy: currentUser?.name || 'Citizen',
          createdAt: now,
        }
      ]
    };

    complaints.unshift(newComplaint);
    localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(complaints));

    // Also generate an officer notification
    StorageFallback.addNotification({
      complaintId: newComplaint.complaintId,
      subject: newComplaint.title,
    });

    return newComplaint;
  },

  updateComplaintStatus: (id, { status, adminRemark }, officerName = 'Officer') => {
    const complaints = StorageFallback.getComplaints();
    const now = new Date().toISOString();
    let updated = null;

    const modified = complaints.map((c) => {
      if (c.complaintId === id || String(c.id) === String(id)) {
        const oldStatus = c.status;
        updated = {
          ...c,
          status,
          adminRemark: adminRemark !== undefined ? adminRemark : c.adminRemark,
          updatedAt: now,
          auditLogs: [
            ...(c.auditLogs || []),
            {
              id: Date.now(),
              oldStatus,
              newStatus: status,
              remark: adminRemark || `Status changed to ${status}`,
              actionBy: officerName,
              createdAt: now,
            }
          ]
        };
        return updated;
      }
      return c;
    });

    localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(modified));
    return updated;
  },

  getNotifications: () => {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
      if (!data) {
        localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(DEFAULT_NOTIFICATIONS));
        return DEFAULT_NOTIFICATIONS;
      }
      return JSON.parse(data);
    } catch {
      return DEFAULT_NOTIFICATIONS;
    }
  },

  addNotification: ({ complaintId, subject }) => {
    const notifs = StorageFallback.getNotifications();
    const newNotif = {
      id: Date.now(),
      complaintId,
      subject,
      read: false,
      createdAt: new Date().toISOString(),
    };
    notifs.unshift(newNotif);
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notifs));
    return newNotif;
  },

  markNotificationRead: (id) => {
    const notifs = StorageFallback.getNotifications();
    const modified = notifs.map((n) => (String(n.id) === String(id) ? { ...n, read: true } : n));
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(modified));
    return { success: true };
  },

  markAllNotificationsRead: () => {
    const notifs = StorageFallback.getNotifications();
    const modified = notifs.map((n) => ({ ...n, read: true }));
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(modified));
    return { success: true };
  },

  generateToken: (user) => {
    try {
      const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
      const payload = btoa(
        JSON.stringify({
          sub: user.email,
          userId: user.id,
          name: user.name,
          role: user.role,
          exp: Math.floor(Date.now() / 1000) + 86400 * 7,
          iat: Math.floor(Date.now() / 1000),
        })
      );
      return `${header}.${payload}.mockSignature_${Date.now()}`;
    } catch {
      return `mock-jwt-token-${Date.now()}`;
    }
  }
};
