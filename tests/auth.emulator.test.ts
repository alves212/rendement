import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { deleteApp, initializeApp } from 'firebase/app'
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
} from 'firebase/auth'

let auth: Auth
let app: ReturnType<typeof initializeApp>
const email = `emulator-${Date.now()}@example.test`
const password = 'correct-horse-battery-staple'

beforeAll(() => {
  app = initializeApp(
    {
      apiKey: 'demo-api-key',
      authDomain: 'demo-rendement.local',
      projectId: 'rendement-auth-test',
      appId: 'demo-app-id',
    },
    'auth-emulator-test',
  )
  auth = getAuth(app)
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
})

afterAll(async () => {
  await signOut(auth)
  await deleteApp(app)
})

describe('Firebase Authentication Emulator', () => {
  it('supports registration, verification request, login and logout', async () => {
    const credential = await createUserWithEmailAndPassword(auth, email, password)
    expect(credential.user.email).toBe(email)
    expect(credential.user.emailVerified).toBe(false)

    await sendEmailVerification(credential.user)
    await signOut(auth)
    const signedIn = await signInWithEmailAndPassword(auth, email, password)
    expect(signedIn.user.uid).toBe(credential.user.uid)
    await signOut(auth)
    expect(auth.currentUser).toBeNull()
  })

  it('supports password recovery and rejects weak credentials', async () => {
    await expect(createUserWithEmailAndPassword(auth, `weak-${Date.now()}@example.test`, 'short')).rejects.toMatchObject({ code: 'auth/weak-password' })
    await expect(sendPasswordResetEmail(auth, email)).resolves.toBeUndefined()
  })
})
