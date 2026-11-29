# Firebase Auth Setup (client)

The `auth=firebase` variant scaffolded:

- `services/firebase/firebase.ts`: initializes the Firebase Web SDK
- `services/api/auth-token.ts`: returns the current user's ID token to `services/api/client.ts`
- `features/auth/use-auth.ts`: `useAuth()`, which suspends until Firebase knows the auth state and then returns `AuthState` (`SignedIn` or `SignedOut`)
- `main.tsx` and `app/routes/__root.tsx`: pass `auth` and `queryClient` into the router context
- `app/routes/_public/`: sign-in and sign-up pages (email and password)
- `app/routes/_authed/`: route guard that redirects to `/sign-in`, plus the onboarding gate
- `.env.example`: the `VITE_FIREBASE_*` keys

## Manual setup

### 1. Create a Web app in your Firebase project

In the Firebase console, open your project, then Project settings, General, Your apps, Add app, Web. Copy the SDK config.

### 2. Enable email and password sign-in

In the Firebase console, open Authentication, Sign-in method, and enable Email/Password.

### 3. Fill in `.env`

```bash
cd apps/{{app_name}}
cp .env.example .env
# Paste the SDK config values into the VITE_FIREBASE_* fields
```

### 4. Mount the profile routes in the API

The client calls `GET /me` and `POST /me`, so type checking fails until the API serves them. Follow "Wire the routes into app.ts" in the API app's `SETUP-AUTH.md`.

### 5. Run

The Firebase Auth package requires Node 24.12 or later.

```bash
pnpm install
pnpm routes:generate
pnpm dev
```

## How it flows in production

- The client signs in with Firebase and gets an ID token (a JWT that lasts about an hour).
- `services/api/client.ts` calls `getApiToken()` and sends `Authorization: Bearer <id-token>` with every API call.
- On a 401, the client forces a token refresh and retries once.
- The `auth=firebase` variant of `hono-api` verifies the token and sets `context.var.userId`.

## Optional: Firebase Auth Emulator

Run the emulator to keep local development away from the production Firebase project:

```bash
firebase emulators:start --only auth
```

In `services/firebase/firebase.ts`, connect to the emulator on the line directly after `getAuth(...)`:

```ts
import { connectAuthEmulator } from "firebase/auth"

if (import.meta.env.VITE_FIREBASE_USE_EMULATOR === "true") {
	connectAuthEmulator(firebaseAuth, "http://127.0.0.1:9099", { disableWarnings: true })
}
```

Then add `VITE_FIREBASE_USE_EMULATOR=true` to `.env` and to `.env.example`. An Android emulator reaches the host machine at `10.0.2.2`. The backend's `SETUP-AUTH.md` covers its half of the emulator setup.
