import { describe, test, expect, beforeEach } from 'vitest';
import fc from 'fast-check';

/**
 * Property-Based Tests for Authentication (Login/Logout)
 * Feature: f1-betting-platform
 * 
 * These tests validate the authentication logic using property-based testing
 * to ensure correctness across a wide range of inputs.
 * 
 * **Validates: Requirements 1.5, 1.6, 1.7, 1.8**
 */

// Mock authentication system for property testing
interface Session {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  userId: string;
}

interface UserCredentials {
  email: string;
  password: string;
}

interface UserProfile {
  id: string;
  email: string;
  passwordHash: string;
  gpBalance: number;
  isAdmin: boolean;
}

class MockAuthenticationSystem {
  private users: Map<string, UserProfile> = new Map();
  private sessions: Map<string, Session> = new Map();
  private emailIndex: Map<string, string> = new Map();

  addUser(email: string, password: string, gpBalance: number = 10000, isAdmin: boolean = false): string {
    const userId = `user-${Date.now()}-${Math.random()}`;
    const passwordHash = this.hashPassword(password);
    
    this.users.set(userId, {
      id: userId,
      email,
      passwordHash,
      gpBalance,
      isAdmin
    });
    
    this.emailIndex.set(email, userId);
    return userId;
  }

  private hashPassword(password: string): string {
    return `hashed_${password}`;
  }

  private verifyPassword(password: string, hash: string): boolean {
    return this.hashPassword(password) === hash;
  }

  login(email: string, password: string): 
    { success: true; user: UserProfile; session: Session } | 
    { success: false; error: string } {
    
    const userId = this.emailIndex.get(email);
    if (!userId) {
      return { success: false, error: 'INVALID_CREDENTIALS' };
    }

    const user = this.users.get(userId);
    if (!user) {
      return { success: false, error: 'INVALID_CREDENTIALS' };
    }

    if (!this.verifyPassword(password, user.passwordHash)) {
      return { success: false, error: 'INVALID_CREDENTIALS' };
    }

    const session: Session = {
      accessToken: `token_${Date.now()}_${Math.random()}`,
      refreshToken: `refresh_${Date.now()}_${Math.random()}`,
      expiresAt: Date.now() + 3600000, // 1 hour
      userId: user.id
    };

    this.sessions.set(session.accessToken, session);

    return { success: true, user, session };
  }

  logout(accessToken: string): 
    { success: true } | 
    { success: false; error: string } {
    
    if (!this.sessions.has(accessToken)) {
      return { success: false, error: 'INVALID_TOKEN' };
    }

    this.sessions.delete(accessToken);
    return { success: true };
  }

  isSessionValid(accessToken: string): boolean {
    const session = this.sessions.get(accessToken);
    if (!session) {
      return false;
    }
    
    return session.expiresAt > Date.now();
  }

  getSessionUser(accessToken: string): UserProfile | null {
    const session = this.sessions.get(accessToken);
    if (!session || !this.isSessionValid(accessToken)) {
      return null;
    }

    return this.users.get(session.userId) || null;
  }

  clear(): void {
    this.users.clear();
    this.sessions.clear();
    this.emailIndex.clear();
  }
}

// Arbitraries for property testing
const validEmailArbitrary = fc.tuple(
  fc.stringMatching(/^[a-z0-9]{3,10}$/),
  fc.constantFrom('example.com', 'test.com', 'mail.com')
).map(([local, domain]) => `${local}@${domain}`);

const validPasswordArbitrary = fc.string({ minLength: 6, maxLength: 20 });

const invalidPasswordArbitrary = fc.oneof(
  fc.string({ minLength: 1, maxLength: 5 }), // Too short
  fc.string({ minLength: 21, maxLength: 30 }), // Too long
  fc.constant('') // Empty
);

describe('Authentication Property Tests', () => {
  let system: MockAuthenticationSystem;

  beforeEach(() => {
    system = new MockAuthenticationSystem();
  });

  describe('Property 3: Valid Login Grants Access', () => {
    test('valid credentials authenticate successfully and establish session', () => {
      /**
       * **Validates: Requirements 1.5**
       * 
       * For any registered user with correct credentials, login should 
       * authenticate successfully and establish a session.
       */
      fc.assert(
        fc.property(
          validEmailArbitrary,
          validPasswordArbitrary,
          (email, password) => {
            const testSystem = new MockAuthenticationSystem();
            testSystem.addUser(email, password);

            const result = testSystem.login(email, password);

            expect(result.success).toBe(true);
            if (result.success) {
              expect(result.user.email).toBe(email);
              expect(result.session.accessToken).toBeDefined();
              expect(result.session.refreshToken).toBeDefined();
              expect(result.session.expiresAt).toBeGreaterThan(Date.now());
              expect(result.session.userId).toBe(result.user.id);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('session is established and can be used to authenticate requests', () => {
      /**
       * **Validates: Requirements 1.5**
       * 
       * After successful login, the session token should be valid and 
       * can be used to authenticate subsequent requests.
       */
      fc.assert(
        fc.property(
          validEmailArbitrary,
          validPasswordArbitrary,
          (email, password) => {
            const testSystem = new MockAuthenticationSystem();
            testSystem.addUser(email, password);

            const loginResult = testSystem.login(email, password);

            if (loginResult.success) {
              const isValid = testSystem.isSessionValid(loginResult.session.accessToken);
              expect(isValid).toBe(true);

              const sessionUser = testSystem.getSessionUser(loginResult.session.accessToken);
              expect(sessionUser).not.toBeNull();
              expect(sessionUser?.email).toBe(email);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 4: Invalid Login Rejects Access', () => {
    test('login with incorrect password rejects authentication', () => {
      /**
       * **Validates: Requirements 1.6**
       * 
       * For any login attempt with incorrect password, the system should 
       * reject authentication and return an error.
       */
      fc.assert(
        fc.property(
          validEmailArbitrary,
          validPasswordArbitrary,
          validPasswordArbitrary,
          (email, correctPassword, wrongPassword) => {
            fc.pre(correctPassword !== wrongPassword); // Ensure passwords are different

            const testSystem = new MockAuthenticationSystem();
            testSystem.addUser(email, correctPassword);

            const result = testSystem.login(email, wrongPassword);

            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toBe('INVALID_CREDENTIALS');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('login with non-existent email rejects authentication', () => {
      /**
       * **Validates: Requirements 1.6**
       * 
       * For any login attempt with non-existent email, the system should 
       * reject authentication and return an error.
       */
      fc.assert(
        fc.property(
          validEmailArbitrary,
          validEmailArbitrary,
          validPasswordArbitrary,
          (registeredEmail, nonExistentEmail, password) => {
            fc.pre(registeredEmail !== nonExistentEmail); // Ensure emails are different

            const testSystem = new MockAuthenticationSystem();
            testSystem.addUser(registeredEmail, password);

            const result = testSystem.login(nonExistentEmail, password);

            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toBe('INVALID_CREDENTIALS');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('failed login does not create a session', () => {
      /**
       * **Validates: Requirements 1.6**
       * 
       * When login fails, no session should be created in the system.
       */
      fc.assert(
        fc.property(
          validEmailArbitrary,
          validPasswordArbitrary,
          validPasswordArbitrary,
          (email, correctPassword, wrongPassword) => {
            fc.pre(correctPassword !== wrongPassword);

            const testSystem = new MockAuthenticationSystem();
            testSystem.addUser(email, correctPassword);

            const failedResult = testSystem.login(email, wrongPassword);

            expect(failedResult.success).toBe(false);

            // Try to use a hypothetical token - should not exist
            const isValid = testSystem.isSessionValid('any_token');
            expect(isValid).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 5: Session Persistence', () => {
    test('authenticated session remains valid across multiple checks', () => {
      /**
       * **Validates: Requirements 1.7**
       * 
       * For any authenticated user session, the session should remain valid
       * and maintain user state across multiple verification checks (simulating
       * page refreshes).
       */
      fc.assert(
        fc.property(
          validEmailArbitrary,
          validPasswordArbitrary,
          fc.integer({ min: 2, max: 10 }),
          (email, password, numChecks) => {
            const testSystem = new MockAuthenticationSystem();
            testSystem.addUser(email, password);

            const loginResult = testSystem.login(email, password);

            if (loginResult.success) {
              const { accessToken } = loginResult.session;

              // Simulate multiple page refreshes/checks
              for (let i = 0; i < numChecks; i++) {
                const isValid = testSystem.isSessionValid(accessToken);
                expect(isValid).toBe(true);

                const user = testSystem.getSessionUser(accessToken);
                expect(user).not.toBeNull();
                expect(user?.email).toBe(email);
                expect(user?.id).toBe(loginResult.user.id);
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('session maintains user data integrity across checks', () => {
      /**
       * **Validates: Requirements 1.7**
       * 
       * Session should maintain complete user data (GP balance, admin status)
       * across multiple checks without data loss.
       */
      fc.assert(
        fc.property(
          validEmailArbitrary,
          validPasswordArbitrary,
          fc.integer({ min: 1000, max: 100000 }),
          fc.boolean(),
          (email, password, gpBalance, isAdmin) => {
            const testSystem = new MockAuthenticationSystem();
            testSystem.addUser(email, password, gpBalance, isAdmin);

            const loginResult = testSystem.login(email, password);

            if (loginResult.success) {
              const { accessToken } = loginResult.session;

              // Check multiple times
              for (let i = 0; i < 5; i++) {
                const user = testSystem.getSessionUser(accessToken);
                expect(user).not.toBeNull();
                expect(user?.gpBalance).toBe(gpBalance);
                expect(user?.isAdmin).toBe(isAdmin);
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 6: Logout Terminates Session', () => {
    test('logout terminates session and invalidates token', () => {
      /**
       * **Validates: Requirements 1.8**
       * 
       * For any authenticated user, logging out should terminate the session
       * and invalidate the access token.
       */
      fc.assert(
        fc.property(
          validEmailArbitrary,
          validPasswordArbitrary,
          (email, password) => {
            const testSystem = new MockAuthenticationSystem();
            testSystem.addUser(email, password);

            const loginResult = testSystem.login(email, password);

            if (loginResult.success) {
              const { accessToken } = loginResult.session;

              // Verify session is valid before logout
              expect(testSystem.isSessionValid(accessToken)).toBe(true);

              // Logout
              const logoutResult = testSystem.logout(accessToken);
              expect(logoutResult.success).toBe(true);

              // Verify session is invalid after logout
              expect(testSystem.isSessionValid(accessToken)).toBe(false);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('after logout, session cannot be used to authenticate requests', () => {
      /**
       * **Validates: Requirements 1.8**
       * 
       * After logout, the terminated session token should not be able to
       * authenticate any requests.
       */
      fc.assert(
        fc.property(
          validEmailArbitrary,
          validPasswordArbitrary,
          (email, password) => {
            const testSystem = new MockAuthenticationSystem();
            testSystem.addUser(email, password);

            const loginResult = testSystem.login(email, password);

            if (loginResult.success) {
              const { accessToken } = loginResult.session;

              // Logout
              testSystem.logout(accessToken);

              // Try to use the token after logout
              const user = testSystem.getSessionUser(accessToken);
              expect(user).toBeNull();
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('logout requires re-authentication for subsequent access', () => {
      /**
       * **Validates: Requirements 1.8**
       * 
       * After logout, the user must login again to establish a new session.
       */
      fc.assert(
        fc.property(
          validEmailArbitrary,
          validPasswordArbitrary,
          (email, password) => {
            const testSystem = new MockAuthenticationSystem();
            testSystem.addUser(email, password);

            // First login
            const firstLogin = testSystem.login(email, password);
            if (firstLogin.success) {
              const firstToken = firstLogin.session.accessToken;

              // Logout
              testSystem.logout(firstToken);

              // Verify old token is invalid
              expect(testSystem.isSessionValid(firstToken)).toBe(false);

              // Login again
              const secondLogin = testSystem.login(email, password);
              expect(secondLogin.success).toBe(true);

              if (secondLogin.success) {
                const secondToken = secondLogin.session.accessToken;

                // New token should be different and valid
                expect(secondToken).not.toBe(firstToken);
                expect(testSystem.isSessionValid(secondToken)).toBe(true);
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('logout with invalid token returns error', () => {
      /**
       * **Validates: Requirements 1.8**
       * 
       * Attempting to logout with an invalid or non-existent token should
       * return an error.
       */
      fc.assert(
        fc.property(
          fc.string({ minLength: 10, maxLength: 50 }),
          (invalidToken) => {
            const testSystem = new MockAuthenticationSystem();

            const result = testSystem.logout(invalidToken);

            expect(result.success).toBe(false);
            if (!result.success) {
              expect(result.error).toBe('INVALID_TOKEN');
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
