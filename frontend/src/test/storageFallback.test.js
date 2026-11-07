import { describe, it, expect, beforeEach } from 'vitest';
import { AuthService, ComplaintService, NotificationService } from '../services/api';

describe('StorageFallback integration', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('allows registering a new citizen when API is offline', async () => {
    const uniqueEmail = `ananya_${Date.now()}@example.com`;
    const registration = {
      name: 'Ananya Verma',
      email: uniqueEmail,
      phone: '9811223344',
      password: 'Password@123',
      confirmPassword: 'Password@123',
    };

    const result = await AuthService.register(registration);
    expect(result.token).toBeDefined();
    expect(result.email).toBe(uniqueEmail);
    expect(result.role).toBe('ROLE_CITIZEN');

    // Login with the created account
    const loginResult = await AuthService.login({
      email: uniqueEmail,
      password: 'Password@123',
    });
    expect(loginResult.token).toBeDefined();
    expect(loginResult.name).toBe('Ananya Verma');
  });

  it('allows citizen to submit complaint and officer to see notification', async () => {
    // Log in demo citizen
    await AuthService.login({
      email: 'citizen.demo@smartcitizen.gov',
      password: 'Citizen@2026',
    });

    const complaint = await ComplaintService.create({
      title: 'Broken water pipe on 5th cross',
      category: 'WATER_SUPPLY',
      description: 'Major leak flooding the street since morning.',
      location: '5th Cross, Indiranagar',
    });

    expect(complaint.complaintId).toMatch(/^CMP-2026-/);
    expect(['SUBMITTED', 'PENDING']).toContain(complaint.status);

    // Officer logs in to check notifications
    await AuthService.login({
      email: 'officer.demo@smartcitizen.gov',
      password: 'Officer@2026',
    });

    const notifs = await NotificationService.getAll();
    expect(notifs.notifications.length).toBeGreaterThan(0);
    expect(notifs.notifications[0].title || notifs.notifications[0].subject).toBe('Broken water pipe on 5th cross');

    // Officer updates status
    const updated = await ComplaintService.updateStatus(complaint.complaintId, {
      status: 'RESOLVED',
      adminRemark: 'Repaired by water board team.',
    });
    expect(updated.status).toBe('RESOLVED');
  });
});
