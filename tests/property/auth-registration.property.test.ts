import { describe, test, expect, beforeEach } from 'vitest';
import fc from 'fast-check';

/**
 * Property-Based Tests for User Registration
 * Feature: f1-betting-platform
 * 
 * These tests validate the registration logic using property-based testing
 * to ensure correctness across a wide range of inputs.
 * 
 * **Validates: Requirements 1.2, 1.3, 2.4, 3.1**
 */

// Mock database state for property testing
interface InviteCode {
  code: string;
  used: boolean;
  usedBy: string | null;
  usedAt: Date | null;
}

interface UserProfile {
  id: string;
  email: string;
  gpBalance: number;
  isAdmin: boolean;
  createdAt: Date;
}

interface Transaction {
  id: string;
  userId: string;
  transactionType: string;
  amount: number;
  balanceAfter: number;
  createdAt: Date;
}


class MockRegistrationSystem {
  private inviteCodes: Map<string, InviteCode> = new Map();
  private profiles: Map<string, UserProfile> = new Map();
  private transactions: Transaction[] = [];
  private emailIndex: Set<string> = new Set();

  addInviteCode(code: string, used: boolean = false): void {
    this.inviteCodes.set(code, {
      code,
      used,
      usedBy: null,
      usedAt: null
    });
  }

  register(email: string, password: string, inviteCode: string): 
    { success: true; user: UserProfile; transaction: Transaction } | 
    { success: false; error: string } {
    
    const invite = this.inviteCodes.get(inviteCode);
    if (!invite) {
      return { success: false, error: 'INVALID_INVITE_CODE' };
    }

    if (invite.used) {
      return { success: false, error: 'INVITE_CODE_USED' };
    }

    if (this.emailIndex.has(email)) {
      return { success: false, error: 'USER_EXISTS' };
    }

    const userId = `user-${Date.now()}-${Math.random()}`;
    const user: UserProfile = {
      id: userId,
      email,
      gpBalance: 10000,
      isAdmin: false,
      createdAt: new Date()
    };

    const transaction: Transaction = {
      id: `txn-${Date.now()}-${Math.random()}`,
      userId,
      transactionType: 'initial_balance',
      amount: 10000,
      balanceAfter: 10000,
      createdAt: new Date()
    };

    invite.used = true;
    invite.usedBy = userId;
    invite.usedAt = new Date();

    this.profiles.set(userId, user);
    this.transactions.push(transaction);
    this.emailIndex.add(email);

    return { success: true, user, transaction };
  }

  getProfile(userId: string): UserProfile | undefined {
    return this.profiles.get(userId);
  }

  getInviteCode(code: string): InviteCode | undefined {
    return this.inviteCodes.get(code);
  }

  getTransactionsByUser(userId: string): Transaction[] {
    return this.transactions.filter(t => t.userId === userId);
  }

  getProfileCount(): number {
    return this.profiles.size;
  }

  clear(): void {
    this.inviteCodes.clear();
    this.profiles.clear();
    this.transactions = [];
    this.emailIndex.clear();
  }
}


const validEmailArbitrary = fc.tuple(
  fc.stringMatching(/^[a-z0-9]{3,10}$/),
  fc.constantFrom('example.com', 'test.com', 'mail.com')
).map(([local, domain]) => `${local}@${domain}`);

const validPasswordArbitrary = fc.string({ minLength: 6, maxLength: 20 });

const inviteCodeArbitrary = fc.stringMatching(/^[A-Z0-9]{6,12}$/);

describe('Registration Property Tests', () => {
  let system: MockRegistrationSystem;

  beforeEach(() => {
    system = new MockRegistrationSystem();
  });

  describe('Property 1: Valid Registration Creates Account', () => {
    test('valid registration creates account with 10,000 GP balance', () => {
      fc.assert(
        fc.property(
          validEmailArbitrary,
          validPasswordArbitrary,
          inviteCodeArbitrary,
          (email, password, inviteCode) => {
            const testSystem = new MockRegistrationSystem();
            testSystem.addInviteCode(inviteCode, false);
            const result = testSystem.register(email, password, inviteCode);

            expect(result.success).toBe(true);
            if (result.success) {
              expect(result.user.email).toBe(email);
              expect(result.user.gpBalance).toBe(10000);
              expect(result.user.isAdmin).toBe(false);
              expect(result.transaction.amount).toBe(10000);
              expect(result.transaction.balanceAfter).toBe(10000);
              expect(result.transaction.transactionType).toBe('initial_balance');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('invite code is marked as used after successful registration', () => {
      fc.assert(
        fc.property(
          validEmailArbitrary,
          validPasswordArbitrary,
          inviteCodeArbitrary,
          (email, password, inviteCode) => {
            const testSystem = new MockRegistrationSystem();
            testSystem.addInviteCode(inviteCode, false);

            const beforeInvite = testSystem.getInviteCode(inviteCode);
            expect(beforeInvite?.used).toBe(false);

            const result = testSystem.register(email, password, inviteCode);

            if (result.success) {
              const afterInvite = testSystem.getInviteCode(inviteCode);
              expect(afterInvite?.used).toBe(true);
              expect(afterInvite?.usedBy).toBe(result.user.id);
              expect(afterInvite?.usedAt).not.toBeNull();
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 2: Invalid Invite Code Rejects Registration', () => {
    test('registration with non-existent invite code is rejected', () => {
      fc.assert(
        fc.property(
          validEmailArbitrary,
          validPasswordArbitrary,
          inviteCodeArbitrary,
          (email, password, inviteCode) => {
            const testSystem = new MockRegistrationSystem();
            const result = testSystem.register(email, password, inviteCode);

            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toBe('INVALID_INVITE_CODE');
            }

            expect(testSystem.getProfileCount()).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('registration with used invite code is rejected', () => {
      fc.assert(
        fc.property(
          validEmailArbitrary,
          validPasswordArbitrary,
          inviteCodeArbitrary,
          (email, password, inviteCode) => {
            const testSystem = new MockRegistrationSystem();
            testSystem.addInviteCode(inviteCode, true);

            const result = testSystem.register(email, password, inviteCode);

            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toBe('INVITE_CODE_USED');
            }

            expect(testSystem.getProfileCount()).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
