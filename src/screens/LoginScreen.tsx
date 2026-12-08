
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Image,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  sendPasswordResetEmail,
} from 'firebase/auth';

import type { AuthHook } from '../auth/useAuth';
import { auth } from '../config/firebase';

const LOGO = require('../../assets/Logo.png');
const DUMMY_IMG = require('../../assets/dummy.png');

interface ErrorBannerProps {
  message: string;
  onDismiss: () => void;
}

function SecureBadge(): React.ReactElement {
  return (
    <View className="flex-row items-center gap-1 px-3 py-1 rounded-full bg-surface-container-low">
      <View className="w-2.5 h-2.5 rounded-full border border-outline" />
      <Text className="text-label-mono-sm text-outline uppercase tracking-widest">
        Secure Login
      </Text>
    </View>
  );
}

function ErrorBanner({
  message,
  onDismiss,
}: ErrorBannerProps): React.ReactElement {
  return (
    <View className="flex-row items-start gap-2 px-4 py-3 rounded-xl bg-error-container">
      <View className="mt-0.5">
        <View className="w-2 h-2 rounded-full bg-on-error-container" />
      </View>

      <Text className="flex-1 text-body-default text-on-error-container leading-5">
        {message}
      </Text>

      <TouchableOpacity
        onPress={onDismiss}
        hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
      >
        <Text className="text-headline-sm text-on-error-container">
          ✕
        </Text>
      </TouchableOpacity>
    </View>
  );
}

interface FormInputProps {
  label: string;
  value: string;
  onChangeText: (val: string) => void;
  placeholder: string;
  secureTextEntry?: boolean;
  keyboardType?: React.ComponentProps<typeof TextInput>['keyboardType'];
  autoCapitalize?: React.ComponentProps<typeof TextInput>['autoCapitalize'];
  autoComplete?: React.ComponentProps<typeof TextInput>['autoComplete'];
  rightSlot?: React.ReactNode;
  hasError?: boolean;
}

function FormInput({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  keyboardType,
  autoCapitalize,
  autoComplete,
  rightSlot,
  hasError,
}: FormInputProps): React.ReactElement {
  return (
    <View className="gap-1">
      <Text className="text-headline-sm text-on-surface">
        {label}
      </Text>

      <View
        className={`flex-row items-center rounded-xl bg-surface-container-lowest border ${
          hasError ? 'border-error' : 'border-transparent'
        }`}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#88929b"
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType ?? 'default'}
          autoCapitalize={autoCapitalize ?? 'none'}
          autoComplete={autoComplete}
          autoCorrect={false}
          className="flex-1 h-12 px-4 text-body-default text-on-surface"
          style={{ fontFamily: undefined }}
        />

        {rightSlot}
      </View>
    </View>
  );
}

export interface LoginScreenProps {
  authHook: AuthHook;
  onNavigate: (screen: string) => void;
}

export default function LoginScreen({
  authHook,
  onNavigate,
}: LoginScreenProps): React.ReactElement {
  const { auth: authState, login, clearError } = authHook;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [isResetting, setIsResetting] = useState(false);

  const [scaleAnim] = useState(() => new Animated.Value(1));

  function animatePress(): void {
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 0.97,
        duration: 80,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 80,
        useNativeDriver: true,
      }),
    ]).start();
  }

  function validateEmail(val: string): boolean {
    if (!val.trim()) {
      setEmailError('Email wajib diisi.');
      return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(val.trim())) {
      setEmailError('Format email tidak valid.');
      return false;
    }

    setEmailError('');
    return true;
  }

  function validatePassword(val: string): boolean {
    if (!val) {
      setPasswordError('Kata sandi wajib diisi.');
      return false;
    }

    if (val.length < 6) {
      setPasswordError('Kata sandi minimal 6 karakter.');
      return false;
    }

    setPasswordError('');
    return true;
  }

  async function handleSubmit(): Promise<void> {
    const emailOk = validateEmail(email);
    const passwordOk = validatePassword(password);

    if (!emailOk || !passwordOk || authState.isLoading) {
      return;
    }

    animatePress();

    const result = await login(
      email.trim().toLowerCase(),
      password
    );

    if (result.success) {
      setEmailError('');
      setPasswordError('');
    }
  }

  async function handleForgotPassword(): Promise<void> {
    if (!validateEmail(email)) {
      return;
    }

    setIsResetting(true);
    clearError();

    try {
      await sendPasswordResetEmail(
        auth,
        email.trim().toLowerCase()
      );

      setEmailError('');
    } catch (err: any) {
      const message =
        err.code === 'auth/user-not-found'
          ? 'Akun dengan email tersebut tidak ditemukan.'
          : err.code === 'auth/invalid-email'
          ? 'Format email tidak valid.'
          : 'Gagal mengirim email reset password. Coba lagi.';

      setEmailError(message);
    } finally {
      setIsResetting(false);
    }
  }

  function goToRegister(): void {
    clearError();
    setEmailError('');
    setPasswordError('');
    onNavigate('register');
  }

  return (
    <SafeAreaView
      className="flex-1 bg-surface"
      edges={['top', 'bottom']}
    >
      <StatusBar style="light" />

      <View className="flex-row items-center justify-between px-margin h-14">
        <View className="flex-row items-center gap-2">
          <Image
            source={LOGO}
            className="w-7 h-7 rounded-full"
            resizeMode="contain"
          />

          <Text className="text-headline-sm text-on-surface tracking-tight font-semibold">
            OTRUM
          </Text>
        </View>

        <SecureBadge />
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          className="flex-1"
          contentContainerClassName="flex-grow justify-center px-margin pb-8"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="items-center gap-2 pt-4 mb-6">
            <View className="relative w-16 h-16 items-center justify-center mb-1">
              <View
                className="absolute w-12 h-12 rounded-full bg-primary-container opacity-30"
                style={{ transform: [{ scale: 1.4 }] }}
              />

              <Image
                source={LOGO}
                className="w-12 h-12 rounded-full"
                resizeMode="contain"
              />
            </View>

            <Text className="text-headline-lg text-on-surface tracking-tight font-semibold text-center">
              Selamat Datang Kembali
            </Text>

            <Text className="text-body-default text-on-surface-variant text-center max-w-xs">
              Masuk untuk mengakses analisis fundamental IDX
            </Text>
          </View>

          <View className="bg-surface-container rounded-2xl p-space-lg gap-4 shadow-md">
            <FormInput
              label="Email Anda"
              value={email}
              onChangeText={(val) => {
                setEmail(val);

                if (emailError) {
                  setEmailError('');
                }

                if (authState.error) {
                  clearError();
                }
              }}
              placeholder="nama@email.com"
              keyboardType="email-address"
              autoComplete="email"
              autoCapitalize="none"
              hasError={!!emailError}
              rightSlot={null}
            />

            {!!emailError && (
              <Text className="text-body-compact text-error -mt-2">
                {emailError}
              </Text>
            )}

            <FormInput
              label="Kata Sandi"
              value={password}
              onChangeText={(val) => {
                setPassword(val);

                if (passwordError) {
                  validatePassword(val);
                }

                if (authState.error) {
                  clearError();
                }
              }}
              placeholder="••••••••"
              secureTextEntry={!showPassword}
              autoComplete="current-password"
              hasError={!!passwordError}
              rightSlot={
                <TouchableOpacity
                  onPress={() => setShowPassword((v) => !v)}
                  className="px-3 py-2"
                  hitSlop={{
                    top: 8,
                    right: 8,
                    bottom: 8,
                    left: 8,
                  }}
                  accessibilityLabel={
                    showPassword
                      ? 'Sembunyikan kata sandi'
                      : 'Tampilkan kata sandi'
                  }
                >
                  <Image
                    source={DUMMY_IMG}
                    className="w-5 h-5"
                    resizeMode="contain"
                    style={{
                      opacity: showPassword ? 1 : 0.4,
                    }}
                  />
                </TouchableOpacity>
              }
            />

            {!!passwordError && (
              <Text className="text-body-compact text-error -mt-2">
                {passwordError}
              </Text>
            )}

            <View className="flex-row items-center justify-between">
              <TouchableOpacity
                onPress={() => setRememberMe((v) => !v)}
                className="flex-row items-center gap-2"
                activeOpacity={0.7}
              >
                <View
                  className={`w-4 h-4 rounded border items-center justify-center ${
                    rememberMe
                      ? 'bg-primary-container border-primary-container'
                      : 'bg-surface-container-lowest border-outline'
                  }`}
                >
                  {rememberMe && (
                    <Text className="text-on-primary text-[10px] leading-none">
                      ✓
                    </Text>
                  )}
                </View>

                <Text className="text-body-compact text-on-surface">
                  Ingat Saya
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={handleForgotPassword}
                disabled={isResetting}
              >
                <Text className="text-body-compact text-primary">
                  {isResetting ? 'Mengirim...' : 'Lupa Sandi?'}
                </Text>
              </TouchableOpacity>
            </View>

            {!!authState.error && (
              <ErrorBanner
                message={authState.error}
                onDismiss={clearError}
              />
            )}

            <Animated.View
              style={{ transform: [{ scale: scaleAnim }] }}
            >
              <TouchableOpacity
                onPress={handleSubmit}
                disabled={authState.isLoading}
                activeOpacity={0.85}
                className={`h-12 rounded-xl flex-row items-center justify-center gap-2 shadow-sm ${
                  authState.isLoading
                    ? 'bg-primary-container/60'
                    : 'bg-primary-container'
                }`}
              >
                {authState.isLoading ? (
                  <ActivityIndicator
                    color="#00344d"
                    size="small"
                  />
                ) : (
                  <>
                    <Text className="text-headline-sm text-on-primary font-semibold">
                      Masuk
                    </Text>

                    <Text className="text-on-primary text-body-default">
                      →
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </Animated.View>
          </View>

          <View className="flex-row items-center justify-center gap-1 mt-4">
            <Text className="text-body-compact text-on-surface-variant">
              Belum punya akun?
            </Text>

            <TouchableOpacity
              onPress={goToRegister}
              activeOpacity={0.7}
            >
              <Text className="text-body-compact text-primary underline underline-offset-2">
                Daftar sekarang
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <View className="flex-row items-center justify-center gap-2 px-margin py-3 bg-surface/90">
        <View className="w-3 h-3 rounded-full border border-outline items-center justify-center">
          <View className="w-1.5 h-1.5 rounded-full bg-outline" />
        </View>

        <Text className="text-label-mono-sm text-outline uppercase tracking-widest">
          Terdaftar &amp; Diawasi OJK • 256-Bit SSL
        </Text>
      </View>
    </SafeAreaView>
  );
}
