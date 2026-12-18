import { getAuthUserId, getSession, getUser, getUserFromClaims } from "../authApi"

describe("auth api", () => {
  const originalConsoleDebug = console.debug

  beforeEach(() => {
    console.debug = jest.fn()
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  afterAll(() => {
    console.debug = originalConsoleDebug
  })

  describe("getUser", () => {
    it("returns normalized user info when user exists", async () => {
      const supabase = {
        auth: {
          getUser: jest.fn().mockResolvedValue({
            data: {
              user: {
                id: "user-1",
                email: "user@example.com",
                user_metadata: {
                  avatar_url: "https://example.com/avatar.png",
                  full_name: "Test User",
                  name: "Test"
                }
              }
            },
            error: null
          })
        }
      }

      const result = await getUser(supabase as never)

      expect(result).toEqual({
        id: "user-1",
        email: "user@example.com",
        avatarUrl: "https://example.com/avatar.png",
        fullName: "Test User",
        displayName: "Test"
      })
    })

    it("returns null for expected auth session errors", async () => {
      const supabase = {
        auth: {
          getUser: jest.fn().mockResolvedValue({
            data: { user: null },
            error: { message: "Auth session missing" }
          })
        }
      }

      const result = await getUser(supabase as never)

      expect(result).toBeNull()
    })

    it("returns null and logs when unexpected errors occur", async () => {
      const supabase = {
        auth: {
          getUser: jest.fn().mockResolvedValue({
            data: { user: null },
            error: { message: "Database unavailable" }
          })
        }
      }

      const result = await getUser(supabase as never)

      expect(result).toBeNull()
      expect(console.debug).toHaveBeenCalled()
    })

    it("returns null when no user is available", async () => {
      const supabase = {
        auth: {
          getUser: jest.fn().mockResolvedValue({
            data: { user: null },
            error: null
          })
        }
      }

      const result = await getUser(supabase as never)

      expect(result).toBeNull()
    })
  })

  describe("getSession", () => {
    it("returns the current session when available", async () => {
      const session = { access_token: "token-1", user: { id: "user-1" } }
      const supabase = {
        auth: {
          getSession: jest.fn().mockResolvedValue({
            data: { session },
            error: null
          })
        }
      }

      const result = await getSession(supabase as never)

      expect(result).toEqual(session)
    })

    it("returns null for expected auth errors", async () => {
      const supabase = {
        auth: {
          getSession: jest.fn().mockResolvedValue({
            data: { session: null },
            error: { message: "session expired" }
          })
        }
      }

      const result = await getSession(supabase as never)

      expect(result).toBeNull()
    })

    it("returns null and logs when getSession throws", async () => {
      const supabase = {
        auth: {
          getSession: jest.fn().mockRejectedValue(new Error("network failed"))
        }
      }

      const result = await getSession(supabase as never)

      expect(result).toBeNull()
      expect(console.debug).toHaveBeenCalled()
    })
  })

  describe("getAuthUserId / getUserFromClaims", () => {
    const claimsClient = (result: unknown) => ({
      auth: { getClaims: jest.fn().mockResolvedValue(result) }
    })

    it("returns the verified subject as the user id", async () => {
      const supabase = claimsClient({ data: { claims: { sub: "user-1" } }, error: null })

      await expect(getAuthUserId(supabase as never)).resolves.toBe("user-1")
    })

    it("returns null when there is no session", async () => {
      await expect(getAuthUserId(claimsClient({ data: null, error: null }) as never)).resolves.toBeNull()
    })

    it("returns null when claims verification reports an error", async () => {
      const supabase = claimsClient({ data: null, error: new Error("invalid jwt") })

      await expect(getAuthUserId(supabase as never)).resolves.toBeNull()
    })

    it("returns null and logs when getClaims throws", async () => {
      const supabase = { auth: { getClaims: jest.fn().mockRejectedValue(new Error("boom")) } }

      await expect(getAuthUserId(supabase as never)).resolves.toBeNull()
      expect(console.debug).toHaveBeenCalled()
    })

    it("builds normalized user info from the claims", async () => {
      const supabase = claimsClient({
        data: {
          claims: {
            sub: "user-1",
            email: "user@example.com",
            user_metadata: { avatar_url: "https://example.com/a.png", full_name: "Test User", name: "Test" },
            app_metadata: { provider: "google" }
          }
        },
        error: null
      })

      await expect(getUserFromClaims(supabase as never)).resolves.toEqual({
        id: "user-1",
        email: "user@example.com",
        avatarUrl: "https://example.com/a.png",
        fullName: "Test User",
        displayName: "Test",
        provider: "google"
      })
    })

    it("tolerates claims without metadata", async () => {
      const supabase = claimsClient({ data: { claims: { sub: "user-1" } }, error: null })

      await expect(getUserFromClaims(supabase as never)).resolves.toEqual({
        id: "user-1",
        email: undefined,
        avatarUrl: undefined,
        fullName: undefined,
        displayName: undefined,
        provider: undefined
      })
    })

    it("returns null user info when there is no session", async () => {
      await expect(getUserFromClaims(claimsClient({ data: null, error: null }) as never)).resolves.toBeNull()
    })
  })
})
