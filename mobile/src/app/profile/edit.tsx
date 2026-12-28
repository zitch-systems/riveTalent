// src/app/profile/edit.tsx — edit name + structured profile (bio, links, work
// experience). Persists to the profiles row (migration_v43 columns).
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { ArrowLeft, Camera, Plus, Trash2 } from 'lucide-react-native';
import { Avatar, Button, Card, Field, IconButton, Txt } from '@/components/ui';
import { useProfile, saveName, fetchDetailsOrThrow, saveDetails, uploadAvatar } from '@/lib/profile';
import { canSaveProfileEdit, type DetailsLoad } from '@/lib/profile-edit';
import { cleanExperience, cleanLinks, normalizeUrl, type ExperienceItem } from '@/lib/profile-details';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useAppStore } from '@/store/app';
import { fonts, spacing, useTheme } from '@/theme';

export default function EditProfile() {
  const { colors } = useTheme();
  const router = useRouter();
  const { profile, loading: profileLoading, found: profileFound, reload } = useProfile();
  const userId = useAppStore((s) => s.userId);

  // Seeded from the real profile once it arrives (useProfile starts with the
  // demo profile); `nameEdited` stops a late load from clobbering typing.
  const [name, setName] = useState('');
  const [nameEdited, setNameEdited] = useState(false);
  const [details, setDetails] = useState<DetailsLoad>('loading');
  const [bio, setBio] = useState('');
  const [github, setGithub] = useState('');
  const [linkedin, setLinkedin] = useState('');
  const [website, setWebsite] = useState('');
  const [exp, setExp] = useState<ExperienceItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile.avatarUrl);
  const [photoBusy, setPhotoBusy] = useState(false);

  useEffect(() => {
    setAvatarUrl(profile.avatarUrl);
  }, [profile.avatarUrl]);

  useEffect(() => {
    if (profileFound && !nameEdited) setName(profile.name);
  }, [profileFound, profile.name, nameEdited]);

  useEffect(() => {
    if (!isSupabaseConfigured || !userId) return;
    let active = true;
    setDetails('loading');
    fetchDetailsOrThrow(userId)
      .then((d) => {
        if (!active) return;
        setBio(d.bio);
        setGithub(d.links.github ?? '');
        setLinkedin(d.links.linkedin ?? '');
        setWebsite(d.links.website ?? '');
        setExp(d.experience);
        setDetails('ready');
      })
      .catch(() => active && setDetails('error'));
    return () => {
      active = false;
    };
  }, [userId]);

  const saveAllowed = canSaveProfileEdit({ profileLoading, profileFound, details });

  const updateExp = (i: number, patch: Partial<ExperienceItem>) => setExp((arr) => arr.map((e, idx) => (idx === i ? { ...e, ...patch } : e)));
  const addExp = () => setExp((arr) => [...arr, { title: '', company: '', period: '' }]);
  const removeExp = (i: number) => setExp((arr) => arr.filter((_, idx) => idx !== i));

  async function changePhoto() {
    if (!isSupabaseConfigured || !userId) {
      Alert.alert('Demo mode', 'Connect Supabase to upload a photo.');
      return;
    }
    const res = await DocumentPicker.getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true });
    if (res.canceled) return;
    try {
      setPhotoBusy(true);
      const url = await uploadAvatar(userId, res.assets[0]);
      setAvatarUrl(url);
      reload();
    } catch (e: any) {
      Alert.alert('Upload failed', e?.message ?? 'Please try again.');
    } finally {
      setPhotoBusy(false);
    }
  }

  async function save() {
    if (!isSupabaseConfigured || !userId) {
      Alert.alert('Demo mode', 'Connect Supabase to edit your profile.');
      return;
    }
    if (!saveAllowed) {
      Alert.alert("Profile still loading", "We couldn't load your full profile yet, so saving now could erase it. Go back and try again.");
      return;
    }
    try {
      setBusy(true);
      await saveName(userId, name.trim());
      await saveDetails(userId, {
        bio: bio.trim(),
        links: cleanLinks({ github: normalizeUrl(github), linkedin: normalizeUrl(linkedin), website: normalizeUrl(website) }),
        experience: cleanExperience(exp),
      });
      reload();
      router.back();
    } catch (e: any) {
      Alert.alert("Couldn't save", e?.message ?? 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bgApp }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingHorizontal: spacing.screenX, paddingTop: spacing[2] }}>
        <IconButton accessibilityLabel="Go back" onPress={() => router.back()}>
          <ArrowLeft size={18} color={colors.fg1} />
        </IconButton>
        <Txt variant="h2">Edit profile</Txt>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: spacing.screenX, paddingTop: spacing[5], gap: spacing[5], paddingBottom: spacing[12] }}
      >
        <View style={{ alignItems: 'center', gap: spacing[3] }}>
          <Avatar initial={(name || profile.email || 'U').trim().charAt(0).toUpperCase()} size={84} uri={avatarUrl} />
          <Button
            label={avatarUrl ? 'Change photo' : 'Add photo'}
            variant="ghost"
            full={false}
            loading={photoBusy}
            icon={<Camera size={16} color={colors.fg2} />}
            onPress={changePhoto}
          />
        </View>

        <Field
          label="Full name"
          placeholder="Your name"
          value={name}
          onChangeText={(t) => {
            setNameEdited(true);
            setName(t);
          }}
          autoCapitalize="words"
        />

        <View style={{ gap: 7 }}>
          <Txt variant="label" color={colors.fg2}>
            About you
          </Txt>
          <Card style={{ padding: spacing[4] }}>
            <TextInput
              value={bio}
              onChangeText={setBio}
              accessibilityLabel="About you"
              placeholder="A short professional bio — who you are and what you do."
              placeholderTextColor={colors.fg4}
              multiline
              maxLength={600}
              textAlignVertical="top"
              style={{ minHeight: 90, fontFamily: fonts.body, fontSize: 15, color: colors.fg1, lineHeight: 22 }}
            />
          </Card>
        </View>

        <View style={{ gap: spacing[3] }}>
          <Txt variant="eyebrow" color={colors.fg4}>
            Links
          </Txt>
          <Field label="GitHub" placeholder="github.com/you" value={github} onChangeText={setGithub} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
          <Field label="LinkedIn" placeholder="linkedin.com/in/you" value={linkedin} onChangeText={setLinkedin} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
          <Field label="Website" placeholder="your-site.com" value={website} onChangeText={setWebsite} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
        </View>

        <View style={{ gap: spacing[3] }}>
          <Txt variant="eyebrow" color={colors.fg4}>
            Work experience
          </Txt>
          {exp.map((e, i) => (
            <Card key={i} style={{ padding: spacing[4], gap: spacing[3] }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Txt variant="cardTitle" color={colors.fg2}>
                  Role {i + 1}
                </Txt>
                <Pressable onPress={() => removeExp(i)} accessibilityRole="button" accessibilityLabel={`Remove role ${i + 1}`} hitSlop={8}>
                  <Trash2 size={16} color={colors.dangerText} />
                </Pressable>
              </View>
              <Field placeholder="Title (e.g. Senior Frontend Engineer)" value={e.title} onChangeText={(t) => updateExp(i, { title: t })} />
              <Field placeholder="Company" value={e.company} onChangeText={(t) => updateExp(i, { company: t })} />
              <Field placeholder="Period (e.g. 2022 – present)" value={e.period} onChangeText={(t) => updateExp(i, { period: t })} autoCapitalize="none" />
            </Card>
          ))}
          <Button label="Add experience" variant="ghost" full={false} icon={<Plus size={16} color={colors.fg2} />} onPress={addExp} />
        </View>

        <Button label="Save changes" onPress={save} loading={busy} disabled={!saveAllowed} />
      </ScrollView>
    </SafeAreaView>
  );
}
