
import { useState, useCallback, useEffect } from 'react';

import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';

import {
  doc,
  getDoc,
  setDoc,
} from 'firebase/firestore';

import { auth, db } from '../config/firebase';

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
}

export interface AuthState {
  user: SafeUser | null;
  isLoading: boolean;
  error: string | null;
  isAuthenticated: boolean;
}

export type LoginResult =
  | { success: true; user: SafeUser }
  | { success: false; error: string };

export type RegisterResult =
  | { success: true; user: SafeUser }
  | { success: false; error: string };

export interface AuthHook {
  auth: AuthState;
  login: (email: string, password: string) => Promise<LoginResult>;
  register: (
    name: string,
    email: string,
    password: string
  ) => Promise<RegisterResult>;
  logout: () => Promise<void>;
  clearError: () => void;
}

async function getUserProfile(
  uid: string,
  email: string
): Promise<SafeUser> {
  const userRef = doc(db, 'users', uid);
  const userSnap = await getDoc(userRef);

  if (userSnap.exists()) {
    const data = userSnap.data();

    return {
      id: uid,
      name: data.name ?? email.split('@')[0],
      email,
      role: data.role ?? 'investor',
      createdAt: data.createdAt ?? new Date().toISOString(),
    };
  }

  const newUser: SafeUser = {
    id: uid,
    name: email.split('@')[0],
    email,
    role: 'investor',
    createdAt: new Date().toISOString(),
  };

  await setDoc(userRef, {
    name: newUser.name,
    email: newUser.email,
    role: newUser.role,
    createdAt: newUser.createdAt,
  });

  return newUser;
}

function getAuthError(code: string | undefined): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Email atau kata sandi tidak valid.';

    case 'auth/email-already-in-use':
      return 'Email sudah terdaftar.';

    case 'auth/invalid-email':
      return 'Format email tidak valid.';

    case 'auth/weak-password':
      return 'Kata sandi terlalu lemah.';

    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan. Coba lagi nanti.';

    case 'auth/network-request-failed':
      return 'Koneksi internet bermasalah.';

    case 'permission-denied':
      return 'Akses database ditolak. Periksa aturan keamanan Firestore.';

    case 'unavailable':
      return 'Database sedang tidak tersedia. Coba lagi nanti.';

    case 'deadline-exceeded':
      return 'Koneksi ke database terlalu lama. Periksa internet lalu coba lagi.';

    default:
      return 'Terjadi kesalahan autentikasi.';
  }
}

export function useAuth(): AuthHook {
  const [authState, setAuth] = useState<AuthState>({
    user: null,
    isLoading: true,
    error: null,
    isAuthenticated: false,
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      async (firebaseUser) => {
        if (!firebaseUser) {
          // Ignore an older signed-out event if a new sign-in already started.
          if (auth.currentUser) return;

          setAuth({
            user: null,
            isLoading: false,
            error: null,
            isAuthenticated: false,
          });
          return;
        }

        try {
          const user = await getUserProfile(
            firebaseUser.uid,
            firebaseUser.email ?? ''
          );

          // Profile reads can finish after logout or after another account signs in.
          if (auth.currentUser?.uid !== firebaseUser.uid) return;

          setAuth({
            user,
            isLoading: false,
            error: null,
            isAuthenticated: true,
          });
        } catch (err: unknown) {
          if (auth.currentUser?.uid !== firebaseUser.uid) return;

          const code =
            typeof err === 'object' && err !== null && 'code' in err
              ? String(err.code)
              : undefined;

          setAuth((prev) => ({
            ...prev,
            isLoading: false,
            error: getAuthError(code),
          }));
        }
      }
    );

    return unsubscribe;
  }, []);

  const login = useCallback(
    async (
      email: string,
      password: string
    ): Promise<LoginResult> => {
      setAuth((prev) => ({
        ...prev,
        isLoading: true,
        error: null,
      }));

      try {
        const credential = await signInWithEmailAndPassword(
          auth,
          email.trim().toLowerCase(),
          password
        );

        const user = await getUserProfile(
          credential.user.uid,
          credential.user.email ?? ''
        );

        setAuth({
          user,
          isLoading: false,
          error: null,
          isAuthenticated: true,
        });

        return { success: true, user };
      } catch (err: unknown) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String(err.code)
            : undefined;
        const message = getAuthError(code);

        setAuth({
          user: null,
          isLoading: false,
          error: message,
          isAuthenticated: false,
        });

        return { success: false, error: message };
      }
    },
    []
  );

  const register = useCallback(
    async (
      name: string,
      email: string,
      password: string
    ): Promise<RegisterResult> => {
      setAuth((prev) => ({
        ...prev,
        isLoading: true,
        error: null,
      }));

      try {
        const credential = await createUserWithEmailAndPassword(
          auth,
          email.trim().toLowerCase(),
          password
        );

        const user: SafeUser = {
          id: credential.user.uid,
          name: name.trim(),
          email: credential.user.email ?? email.trim().toLowerCase(),
          role: 'investor',
          createdAt: new Date().toISOString(),
        };

        try {
          await setDoc(doc(db, 'users', user.id), {
            name: user.name,
            email: user.email,
            role: user.role,
            createdAt: user.createdAt,
          });
        } catch (profileError: unknown) {
          // Firebase Auth has already created the account. Sign out so the UI
          // does not treat a failed profile write as a successful registration.
          await signOut(auth);

          const code =
            typeof profileError === 'object' &&
            profileError !== null &&
            'code' in profileError
              ? String(profileError.code)
              : undefined;
          const databaseError = getAuthError(code);
          const message =
            databaseError === 'Terjadi kesalahan autentikasi.'
              ? 'Akun berhasil dibuat, tetapi profil database gagal disimpan. Silakan coba masuk kembali.'
              : `Akun berhasil dibuat, tetapi profil database gagal disimpan. ${databaseError}`;

          setAuth({
            user: null,
            isLoading: false,
            error: message,
            isAuthenticated: false,
          });

          return { success: false, error: message };
        }

        // Mempertahankan perilaku lama:
        // setelah register, pengguna kembali ke halaman login.
        await signOut(auth);

        setAuth({
          user: null,
          isLoading: false,
          error: null,
          isAuthenticated: false,
        });

        return { success: true, user };
      } catch (err: unknown) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String(err.code)
            : undefined;
        const message = getAuthError(code);

        setAuth((prev) => ({
          ...prev,
          isLoading: false,
          error: message,
          isAuthenticated: false,
        }));

        return { success: false, error: message };
      }
    },
    []
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await signOut(auth);
    } catch {
      setAuth((prev) => ({
        ...prev,
        error: 'Gagal logout. Silakan coba lagi.',
      }));
      throw new Error('Logout gagal.');
    }
  }, []);

  const clearError = useCallback(() => {
    setAuth((prev) => ({
      ...prev,
      error: null,
    }));
  }, []);

  return {
    auth: authState,
    login,
    register,
    logout,
    clearError,
  };
}
