import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { COLORS } from '../../lib/constants';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';

const STEPS = ['Practice', 'Services', 'Connect'];
const SERVICES = ['General Dentistry', 'Orthodontics', 'Cosmetic', 'Implants', 'Pediatric', 'Oral Surgery', 'Periodontics', 'Endodontics'];
const TONES = [
  { key: 'friendly', label: 'Friendly', icon: 'happy-outline' },
  { key: 'professional', label: 'Professional', icon: 'briefcase-outline' },
  { key: 'educational', label: 'Educational', icon: 'school-outline' },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [step, setStep] = useState(0);
  const [practiceName, setPracticeName] = useState('');
  const [timezone, setTimezone] = useState('America/Los_Angeles');
  const [tone, setTone] = useState('friendly');
  const [services, setServices] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const toggleService = (s: string) =>
    setServices((prev) => prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]);

  const handleNext = async () => {
    if (step === 0 && !practiceName.trim()) { setError('Enter your practice name.'); return; }
    if (step === 1 && services.length === 0) { setError('Select at least one service.'); return; }
    setError('');
    if (step < STEPS.length - 1) { setStep((s) => s + 1); return; }
    // Final step — save
    setLoading(true);
    try {
      await api.post('/onboarding', { practiceName: practiceName.trim(), timezone, tone, services });
      await refresh();
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Setup failed. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <LinearGradient colors={['#1a0533', '#0D0A1E']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

          {/* Progress */}
          <View style={styles.progressRow}>
            {STEPS.map((s, i) => (
              <View key={s} style={styles.progressItem}>
                <View style={[styles.progressDot, i <= step && styles.progressDotActive]}>
                  {i < step ? <Ionicons name="checkmark" size={12} color="#fff" /> : <Text style={styles.progressNum}>{i + 1}</Text>}
                </View>
                <Text style={[styles.progressLabel, i <= step && styles.progressLabelActive]}>{s}</Text>
              </View>
            ))}
          </View>

          {/* Step 0 — Practice Info */}
          {step === 0 && (
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>Tell us about your practice</Text>
              <Text style={styles.stepSub}>This helps us personalize your content</Text>
              <Input label="Practice name" value={practiceName} onChangeText={setPracticeName} placeholder="Bright Smiles Dental" autoCapitalize="words" style={{ marginBottom: 16 }} />
              <Text style={styles.fieldLabel}>AI tone for captions</Text>
              <View style={styles.toneRow}>
                {TONES.map((t) => (
                  <TouchableOpacity key={t.key} onPress={() => setTone(t.key)} style={[styles.toneBtn, tone === t.key && styles.toneBtnActive]}>
                    <Ionicons name={t.icon as any} size={18} color={tone === t.key ? '#fff' : COLORS.textMuted} />
                    <Text style={[styles.toneBtnText, tone === t.key && styles.toneBtnTextActive]}>{t.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Step 1 — Services */}
          {step === 1 && (
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>What services do you offer?</Text>
              <Text style={styles.stepSub}>Select all that apply</Text>
              <View style={styles.servicesGrid}>
                {SERVICES.map((s) => (
                  <TouchableOpacity key={s} onPress={() => toggleService(s)} style={[styles.serviceChip, services.includes(s) && styles.serviceChipActive]}>
                    {services.includes(s) && <Ionicons name="checkmark-circle" size={14} color="#fff" style={{ marginRight: 4 }} />}
                    <Text style={[styles.serviceChipText, services.includes(s) && styles.serviceChipTextActive]}>{s}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Step 2 — Connect */}
          {step === 2 && (
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>Connect your accounts</Text>
              <Text style={styles.stepSub}>You can skip this and connect later in Settings</Text>
              {[
                { icon: 'logo-facebook', label: 'Facebook Page', color: '#1877F2' },
                { icon: 'logo-instagram', label: 'Instagram', color: '#E1306C' },
                { icon: 'logo-google', label: 'Google Business', color: '#4285F4' },
              ].map((p) => (
                <TouchableOpacity key={p.label} style={styles.connectCard}>
                  <Ionicons name={p.icon as any} size={24} color={p.color} />
                  <Text style={styles.connectLabel}>{p.label}</Text>
                  <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} style={{ marginLeft: 'auto' }} />
                </TouchableOpacity>
              ))}
            </View>
          )}

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <Button
            title={step < STEPS.length - 1 ? 'Continue' : 'Finish Setup'}
            onPress={handleNext}
            loading={loading}
            style={styles.nextBtn}
          />
          {step > 0 && (
            <Button title="Back" variant="ghost" onPress={() => { setStep((s) => s - 1); setError(''); }} style={styles.backBtn} />
          )}
          {step === 2 && (
            <Button title="Skip for now" variant="ghost" onPress={() => { api.post('/onboarding', { practiceName: practiceName || 'My Practice', timezone, tone, services }).then(() => refresh()); }} />
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 40, paddingTop: 24 },
  progressRow: { flexDirection: 'row', justifyContent: 'center', gap: 24, marginBottom: 40 },
  progressItem: { alignItems: 'center', gap: 6 },
  progressDot: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface },
  progressDotActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  progressNum: { color: COLORS.textMuted, fontSize: 12, fontWeight: '600' },
  progressLabel: { color: COLORS.textMuted, fontSize: 11 },
  progressLabelActive: { color: COLORS.text },
  stepContent: { flex: 1 },
  stepTitle: { color: COLORS.text, fontSize: 26, fontWeight: '800', marginBottom: 8 },
  stepSub: { color: COLORS.textSecondary, fontSize: 14, marginBottom: 24, lineHeight: 20 },
  fieldLabel: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '500', marginBottom: 10 },
  toneRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  toneBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface },
  toneBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  toneBtnText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
  toneBtnTextActive: { color: '#fff' },
  servicesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  serviceChip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface },
  serviceChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  serviceChipText: { color: COLORS.textSecondary, fontSize: 13 },
  serviceChipTextActive: { color: '#fff', fontWeight: '600' },
  connectCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: COLORS.surface, borderRadius: 12, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: COLORS.border },
  connectLabel: { color: COLORS.text, fontSize: 15, fontWeight: '600' },
  errorText: { color: COLORS.error, fontSize: 13, marginBottom: 12 },
  nextBtn: { marginTop: 24 },
  backBtn: { marginTop: 8 },
});
