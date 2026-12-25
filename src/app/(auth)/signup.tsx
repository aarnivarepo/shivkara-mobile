import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api, saveToken, MobileUser } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { COLORS } from '../../lib/constants';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { BrandIcon } from '../../components/BrandIcon';

export default function SignupScreen() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSignup = async () => {
    if (!name || !email || !password) { setError('Please fill in all fields.'); return; }
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<{ token: string; user: MobileUser }>('/auth/register', {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
      await saveToken(data.token);
      await refresh();
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Sign up failed. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <LinearGradient colors={['#1a0533', '#0D0A1E']} style={StyleSheet.absoluteFill} />
      <View style={styles.glow} />

      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

            <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
              <Ionicons name="arrow-back" size={22} color={COLORS.textSecondary} />
            </TouchableOpacity>

            <View style={styles.logoRow}>
              <BrandIcon size={40} />
              <Text style={styles.logoText}>shivkaraai</Text>
            </View>

            <Text style={styles.title}>Create your account</Text>
            <Text style={styles.sub}>Start your free trial — no card required</Text>

            {error ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color={COLORS.error} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <View style={styles.form}>
              <Input label="Full name" value={name} onChangeText={setName} placeholder="Dr. Jane Smith" autoCapitalize="words" />
              <Input label="Work email" value={email} onChangeText={setEmail} placeholder="jane@mypractice.com" keyboardType="email-address" style={{ marginTop: 14 }} />
              <Input label="Password" value={password} onChangeText={setPassword} placeholder="Min. 8 characters" secureTextEntry style={{ marginTop: 14 }} />
            </View>

            <Text style={styles.terms}>
              By creating an account you agree to our{' '}
              <Text style={{ color: COLORS.primaryLight }}>Terms of Service</Text> and{' '}
              <Text style={{ color: COLORS.primaryLight }}>Privacy Policy</Text>.
            </Text>

            <Button title="Create Account" onPress={handleSignup} loading={loading} style={styles.submitBtn} />

            <TouchableOpacity onPress={() => router.push('/(auth)/login')} style={styles.loginRow}>
              <Text style={styles.loginText}>Already have an account? </Text>
              <Text style={styles.loginLink}>Sign in</Text>
            </TouchableOpacity>

          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 40 },
  glow: { position: 'absolute', top: -60, right: -60, width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(147,51,234,0.15)' },
  backBtn: { marginTop: 8, marginBottom: 20, alignSelf: 'flex-start', padding: 4 },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 32 },
  logoText: { color: COLORS.text, fontSize: 20, fontWeight: '700' },
  title: { color: COLORS.text, fontSize: 30, fontWeight: '800', marginBottom: 8 },
  sub: { color: COLORS.textSecondary, fontSize: 15, marginBottom: 28 },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(239,68,68,0.12)', borderRadius: 10, padding: 12, marginBottom: 16, borderWidth: 1, borderColor: 'rgba(239,68,68,0.3)' },
  errorText: { color: COLORS.error, fontSize: 13, flex: 1 },
  form: { gap: 2 },
  terms: { color: COLORS.textMuted, fontSize: 12, lineHeight: 18, marginTop: 16, textAlign: 'center' },
  submitBtn: { marginTop: 20 },
  loginRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 20 },
  loginText: { color: COLORS.textSecondary, fontSize: 14 },
  loginLink: { color: COLORS.primaryLight, fontSize: 14, fontWeight: '600' },
});
