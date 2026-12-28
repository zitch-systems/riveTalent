// src/app/(auth)/sign-in.tsx — Auth front door (handoff §1).
// Segmented Sign in / Create account, email+password (real Supabase auth when
// configured, demo otherwise), social placeholders, footer toggle + trust line.
// A navy hero with the Match Link lockup, then a surface card with the form.
import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck, User } from 'lucide-react-native';
import { Button, Divider, Field, Txt } from '@/components/ui';
import { BrandLockup } from '@/components/BrandMark';
import { Dialog, type DialogData } from '@/components/Dialog';
import { useAuth } from '@/lib/auth';
import { isSupabaseConfigured, supabase, supabaseAnonKey, supabaseUrl } from '@/lib/supabase';
import { signInWithProvider } from '@/lib/oauth';
import { getOAuthAvailability, type OAuthAvailability } from '@/lib/oauth-availability';
import { useLightStatusBarOnFocus } from '@/lib/status-bar';
import { SEED_USER } from '@/lib/seed';
import { darkColors, fonts, palette, radii, shadows, spacing, useTheme } from '@/theme';

type Mode = 'signin' | 'signup';
// Validation messages shown under the field they belong to. Server errors and
// confirmations still use the Dialog.
type FieldErrors = { name?: string; email?: string; password?: string };

function Segmented({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  const { colors, isDark } = useTheme();
  const seg = (m: Mode, label: string) => {
    const active = mode === m;
    return (
      <Pressable
        onPress={() => onChange(m)}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        style={[
          { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
          active && { backgroundColor: isDark ? colors.surface3 : colors.bgCard, ...shadows.xs },
        ]}
      >
        <Txt style={{ fontFamily: fonts.displaySemibold, fontSize: 14, color: active ? colors.fg1 : colors.fg3 }}>
          {label}
        </Txt>
      </Pressable>
    );
  };
  return (
    <View
      accessibilityRole="tablist"
      style={{ flexDirection: 'row', gap: 4, padding: 4, borderRadius: radii.md, backgroundColor: colors.bgSection }}
    >
      {seg('signin', 'Sign in')}
      {seg('signup', 'Create account')}
    </View>
  );
}

export default function SignIn() {
  useLightStatusBarOnFocus();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { configured, enterDemo } = useAuth();

  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  // Only pre-fill the demo email in demo mode; real builds start empty.
  const [email, setEmail] = useState(isSupabaseConfigured ? '' : SEED_USER.email);
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<DialogData | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [providers, setProviders] = useState<OAuthAvailability>(
    configured ? { google: true, linkedin_oidc: false } : { google: true, linkedin_oidc: true },
  );
  const [heroSize, setHeroSize] = useState({ width: 0, height: 0 });

  const isSignup = mode === 'signup';

  // Messages from the other mode no longer apply.
  const switchMode = (next: Mode) => {
    setMode(next);
    setErrors({});
  };
  const clearError = (field: keyof FieldErrors) => setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));

  useEffect(() => {
    if (!configured) return;
    let active = true;
    getOAuthAvailability(supabaseUrl, supabaseAnonKey).then((next) => {
      if (active) setProviders(next);
    });
    return () => {
      active = false;
    };
  }, [configured]);

  async function submit() {
    // No backend wired → demo straight into the app (handoff behavior).
    if (!configured) {
      enterDemo();
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    // Same checks as before, reported at each field instead of in a dialog.
    const next: FieldErrors = {};
    if (isSignup && !name.trim()) next.name = 'Enter your full name to create an account.';
    if (!normalizedEmail) next.email = 'Enter your email address.';
    if (!password) next.password = isSignup ? 'Create a password of at least 8 characters.' : 'Enter your password.';
    else if (isSignup && password.length < 8) next.password = 'Use at least 8 characters.';
    setErrors(next);
    if (next.name || next.email || next.password) return;
    setBusy(true);
    try {
      if (isSignup) {
        const { data, error } = await supabase.auth.signUp({ email: normalizedEmail, password, options: { data: { name: name.trim(), full_name: name.trim() } } });
        if (error) throw error;
        if (!data.session) {
          setDialog({
            title: 'Confirm your email',
            message: 'We sent you a verification link. Confirm it, then sign in.',
            tone: 'success',
          });
          setMode('signin');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
        if (error) throw error;
      }
      // On success the auth listener flips `authed` and (auth)/_layout redirects.
    } catch (e: any) {
      setDialog({ title: 'Sign-in failed', message: e?.message ?? 'Please try again.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  }

  async function social(provider: 'google' | 'linkedin') {
    // No backend wired → demo straight in.
    if (!configured) return enterDemo();
    try {
      setBusy(true);
      await signInWithProvider(provider === 'google' ? 'google' : 'linkedin_oidc');
      // On success the auth listener flips `authed` and (auth)/_layout redirects.
    } catch (e: any) {
      setDialog({ title: 'Sign-in failed', message: e?.message ?? 'Could not complete social sign-in.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  }

  // Android: render the form WITHOUT KeyboardAvoidingView. RN's KAV stays
  // mounted and re-renders the whole subtree on every keyboard show/hide event
  // even when behavior is undefined — and under SDK 56's New Architecture that
  // re-render at keyboard-show time blurs the focused input, so the keyboard
  // closed the instant it opened. Native softwareKeyboardLayoutMode:"pan"
  // (app.json) keeps the field visible on Android instead. iOS keeps KAV.
  const Wrap: any = Platform.OS === 'ios' ? KeyboardAvoidingView : React.Fragment;
  const wrapProps: any = Platform.OS === 'ios' ? { style: { flex: 1 }, behavior: 'padding' } : {};

  return (
    // Deep-navy base so the hero reads as a full-bleed band with the white
    // card sliding up over it (§5.1).
    <View style={{ flex: 1, backgroundColor: palette.navyDeep }}>
      <Wrap {...wrapProps}>
        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ flexGrow: 1 }}
        >
          {/* Navy hero: gradient, a soft blue glow, the brand lockup, headline. */}
          <View
            onLayout={(event) => {
              const { width, height } = event.nativeEvent.layout;
              setHeroSize((current) => (current.width === width && current.height === height ? current : { width, height }));
            }}
            style={{
              overflow: 'hidden',
              backgroundColor: palette.navyDeep,
              paddingTop: insets.top + spacing[8],
              paddingHorizontal: spacing.authX,
              paddingBottom: spacing[10],
            }}
          >
            {heroSize.width > 0 && heroSize.height > 0 ? <Svg style={StyleSheet.absoluteFill} width={heroSize.width} height={heroSize.height}>
              <Defs>
                <LinearGradient id="heroBg" x1="0" y1="0" x2="0.7" y2="1">
                  <Stop offset="0" stopColor={palette.navy} />
                  <Stop offset="1" stopColor={palette.navyDeep} />
                </LinearGradient>
                <RadialGradient id="heroGlow" cx="0.85" cy="0.1" r="0.7">
                  <Stop offset="0" stopColor={palette.brand600} stopOpacity={0.3} />
                  <Stop offset="1" stopColor={palette.brand600} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Rect width={heroSize.width} height={heroSize.height} fill="url(#heroBg)" />
              <Rect width={heroSize.width} height={heroSize.height} fill="url(#heroGlow)" />
            </Svg> : null}

            <BrandLockup size={20} tone="onDark" />
            <Txt
              accessibilityRole="header"
              style={{ fontFamily: fonts.displayExtrabold, fontSize: 28, lineHeight: 34, letterSpacing: -0.7, color: palette.white, marginTop: spacing[8] }}
            >
              The world&apos;s remote jobs,{'\n'}
              <Txt style={{ fontFamily: fonts.displayExtrabold, fontSize: 28, lineHeight: 34, letterSpacing: -0.7, color: palette.brand300 }}>in your pocket.</Txt>
            </Txt>
            <Txt style={{ fontSize: 15, lineHeight: 22, color: darkColors.fg2, marginTop: spacing[3] }}>
              Remote jobs from employer boards and trusted feeds, in one place.
            </Txt>
          </View>

          {/* White card sliding up from the bottom. */}
          <View
            style={{
              marginTop: 'auto',
              backgroundColor: colors.bgCard,
              borderTopLeftRadius: radii.xl,
              borderTopRightRadius: radii.xl,
              paddingHorizontal: spacing.authX,
              paddingTop: spacing[6],
              paddingBottom: insets.bottom + spacing[6],
            }}
          >
            <Segmented mode={mode} onChange={switchMode} />

            <View style={{ marginTop: spacing[5], gap: spacing[4] }}>
              {isSignup ? (
                <Field
                  label="Full name"
                  placeholder="Ada Obi"
                  autoCapitalize="words"
                  value={name}
                  onChangeText={(text) => {
                    setName(text);
                    clearError('name');
                  }}
                  error={errors.name}
                  leading={<User size={16} color={colors.fg4} />}
                />
              ) : null}
              <Field
                label="Email"
                placeholder="you@email.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  clearError('email');
                }}
                error={errors.email}
                leading={<Mail size={16} color={colors.fg4} />}
              />
              <Field
                label="Password"
                // Plain words: a row of dots reads like a saved password.
                placeholder={isSignup ? 'Create a password' : 'Your password'}
                secureTextEntry={!show}
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  clearError('password');
                }}
                error={errors.password}
                leading={<Lock size={16} color={colors.fg4} />}
                trailing={
                  <Pressable
                    hitSlop={12}
                    onPress={() => setShow((s) => !s)}
                    accessibilityRole="button"
                    accessibilityLabel={show ? 'Hide password' : 'Show password'}
                  >
                    {show ? <EyeOff size={18} color={colors.fg4} /> : <Eye size={18} color={colors.fg4} />}
                  </Pressable>
                }
              />
              {!isSignup ? (
                <Pressable
                  style={{ alignSelf: 'flex-end', minHeight: 36, justifyContent: 'center', marginTop: -spacing[1] }}
                  hitSlop={6}
                  accessibilityRole="link"
                  onPress={() => router.push('/(auth)/forgot-password')}
                >
                  <Txt style={{ fontFamily: fonts.displaySemibold, fontSize: 13.5, color: colors.brandStrong }}>Forgot password?</Txt>
                </Pressable>
              ) : null}

              <Button
                label={isSignup ? 'Create account' : 'Sign in'}
                onPress={submit}
                loading={busy}
                icon={<ArrowRight size={18} color={palette.white} />}
              />
            </View>

            {providers.google || providers.linkedin_oidc ? <>
            {/* divider */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3], marginVertical: spacing[5] }}>
              <Divider style={{ flex: 1 }} />
              <Txt variant="eyebrow" color={colors.fg4}>
                Or continue with
              </Txt>
              <Divider style={{ flex: 1 }} />
            </View>

            {/* social */}
            <View style={{ flexDirection: 'row', gap: spacing[3] }}>
              {providers.google ? <SocialButton label="Google" tile="#fff" tileBorder mark="G" markColor="#4285f4" onPress={() => social('google')} /> : null}
              {providers.linkedin_oidc ? <SocialButton label="LinkedIn" tile="#0a66c2" mark="in" markColor="#fff" onPress={() => social('linkedin')} /> : null}
            </View>
            </> : null}

            {/* footer toggle + trust line */}
            <View style={{ marginTop: spacing[6], alignItems: 'center', gap: spacing[3] }}>
              <Pressable
                onPress={() => switchMode(isSignup ? 'signin' : 'signup')}
                accessibilityRole="button"
                style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing[2] }}
              >
                <Txt center color={colors.fg3} style={{ fontSize: 14 }}>
                  {isSignup ? 'Already have an account? ' : 'New to RiveTalent AI? '}
                  <Txt style={{ fontFamily: fonts.displaySemibold, fontSize: 14, color: colors.brandStrong }}>
                    {isSignup ? 'Sign in' : 'Create account'}
                  </Txt>
                </Txt>
              </Pressable>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={14} color={colors.fg4} />
                <Txt variant="meta" color={colors.fg4}>
                  Free to browse · Secure checkout by Paystack
                </Txt>
              </View>
            </View>
          </View>
        </ScrollView>
      </Wrap>

      <Dialog data={dialog} onClose={() => setDialog(null)} />
    </View>
  );
}

function SocialButton({
  label,
  tile,
  tileBorder,
  mark,
  markColor,
  onPress,
}: {
  label: string;
  tile: string;
  tileBorder?: boolean;
  mark: string;
  markColor: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Continue with ${label}`}
      style={({ pressed }) => [
        {
          flex: 1,
          height: 48,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing[2],
          borderRadius: radii.md,
          backgroundColor: pressed ? colors.bgSection : colors.bgCard,
          borderWidth: 1,
          borderColor: colors.border2,
        },
        shadows.xs,
      ]}
    >
      <View
        style={{
          width: 21,
          height: 21,
          borderRadius: 6,
          backgroundColor: tile,
          borderWidth: tileBorder ? 1 : 0,
          borderColor: colors.border2,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Txt style={{ fontFamily: fonts.displayExtrabold, fontSize: 11, color: markColor }}>{mark}</Txt>
      </View>
      <Txt style={{ fontFamily: fonts.displaySemibold, fontSize: 14, color: colors.fg1 }}>{label}</Txt>
    </Pressable>
  );
}
