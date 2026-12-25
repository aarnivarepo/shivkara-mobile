import { CalendarDays, MessageSquareText, PhoneCall, Star } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { color, font } from './theme';

export type EngageSection = 'calendar' | 'calls' | 'inbox' | 'reviews';

const actions = [
  { section: 'calls', label: 'Calls', icon: PhoneCall, path: '/calls' },
  { section: 'inbox', label: 'Unified Inbox', icon: MessageSquareText, path: '/inbox' },
  { section: 'reviews', label: 'Reviews', icon: Star, path: '/reputation?tab=reviews' },
] as const;

export function EngageHeader({ section, onOpen }: { section: EngageSection; onOpen: (path: string) => void }) {
  return <View style={styles.wrap}>
    <View style={styles.inner}>
      <View style={styles.headingRow}>
        <View style={styles.headingCopy}>
          <Text accessibilityRole="header" style={styles.title}>Engage</Text>
          <Text style={styles.subtitle}>Calls, conversations and reviews in one place</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Marketing calendar" accessibilityState={{ selected: section === 'calendar' }}
          onPress={() => onOpen('/marketing-calendar')} style={({ pressed }) => [styles.calendarButton, section === 'calendar' && styles.calendarSelected, pressed && styles.pressed]}>
          <CalendarDays size={18} color={color.white} strokeWidth={1.9}/>
          <Text style={[styles.calendarLabel, section === 'calendar' && styles.selectedLabel]}>Calendar</Text>
        </Pressable>
      </View>
      <View style={styles.actions}>
        {actions.map(({ section: target, label, icon: Icon, path }) => {
          const selected = section === target;
          return <Pressable key={target} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }}
            onPress={() => onOpen(path)} style={({ pressed }) => [styles.action, selected && styles.actionSelected, pressed && styles.pressed]}>
            <Icon size={20} color={color.white} strokeWidth={1.9}/>
            <Text numberOfLines={2} style={[styles.actionLabel, selected && styles.selectedLabel]}>{label}</Text>
          </Pressable>;
        })}
      </View>
    </View>
  </View>;
}

export function EngageEntry({ onSignIn }: { onSignIn: () => void }) {
  return <ScrollView style={styles.entry} contentContainerStyle={styles.entryContent}>
    <EngageHeader section="calendar" onOpen={onSignIn}/>
    <View style={styles.entryCard}>
      <CalendarDays size={25} color={color.indigo}/>
      <Text accessibilityRole="header" style={styles.entryTitle}>Marketing calendar</Text>
      <Text style={styles.entryDetail}>Sign in to see your calendar, calls, conversations and reviews.</Text>
      <Pressable accessibilityRole="button" onPress={onSignIn} style={({ pressed }) => [styles.entryButton, pressed && styles.pressed]}>
        <Text style={styles.entryButtonLabel}>Sign in to Engage</Text>
      </Pressable>
    </View>
  </ScrollView>;
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: color.lavender, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 13 },
  inner: { width: '100%', maxWidth: 550, alignSelf: 'center', gap: 12, padding: 14, backgroundColor: '#253247', borderRadius: 22 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headingCopy: { flex: 1, minWidth: 0, gap: 2 },
  title: { color: color.white, fontFamily: font.bold, fontSize: 23, letterSpacing: -.7 },
  subtitle: { color: '#D9E0EC', fontFamily: font.regular, fontSize: 11.5, lineHeight: 16 },
  calendarButton: { flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'center', minHeight: 44, minWidth: 92, paddingHorizontal: 8, borderRadius: 13, borderWidth: 1, borderColor: '#4E6580', backgroundColor: '#354B66' },
  calendarSelected: { backgroundColor: color.indigo, borderColor: color.indigo },
  calendarLabel: { color: color.white, fontFamily: font.semibold, fontSize: 11 },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1, minWidth: 0, minHeight: 66, borderRadius: 15, borderWidth: 1, borderColor: '#4E6580', backgroundColor: '#354B66', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 3, paddingVertical: 6 },
  actionSelected: { backgroundColor: color.indigo, borderColor: color.indigo },
  actionLabel: { color: color.white, fontFamily: font.semibold, fontSize: 11.5, lineHeight: 14, textAlign: 'center' },
  selectedLabel: { color: color.white },
  pressed: { opacity: .72 },
  entry: { flex: 1, backgroundColor: color.lavender },
  entryContent: { paddingBottom: 24 },
  entryCard: { width: '92%', maxWidth: 526, alignSelf: 'center', marginTop: 8, padding: 20, gap: 9, backgroundColor: color.white, borderWidth: 1, borderColor: color.border, borderRadius: 20 },
  entryTitle: { fontFamily: font.bold, color: color.ink, fontSize: 21 },
  entryDetail: { fontFamily: font.regular, color: color.muted, fontSize: 13, lineHeight: 19 },
  entryButton: { minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: color.indigo, marginTop: 7 },
  entryButtonLabel: { fontFamily: font.bold, color: color.white, fontSize: 14 },
});
