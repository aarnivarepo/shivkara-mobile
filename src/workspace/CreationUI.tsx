import { ArrowLeft, CalendarDays, FileText, Layers3, Megaphone, MessageSquare, Mail, Images } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { color, font, tones } from './theme';

export type CreationKind = 'social' | 'messages' | 'email' | 'seo';

const names: Record<CreationKind, string> = {
  social: 'social post', messages: 'message', email: 'email', seo: 'SEO & blog',
};
const icons = { social: Images, messages: MessageSquare, email: Mail, seo: FileText } as const;

export function CreationHeader({ kind, stage, back, edit, plan = false }: { kind: CreationKind; stage: 1 | 2 | 3; back: () => void; edit?: boolean; plan?: boolean }) {
  const Icon = icons[kind];
  const stageName = stage === 1 ? 'Details' : stage === 2 ? 'Options' : 'Review';
  return <View style={styles.headerWrap}>
    <View style={styles.brandRow}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} style={styles.back}><ArrowLeft size={21} color={color.night}/><Text style={styles.backText}>Create</Text></Pressable>
      <Text style={styles.brand}>Shivkara AI</Text><View style={styles.brandSpacer}/>
    </View>
    <View style={styles.headingRow}>
      <View style={styles.kindIcon}><Icon size={24} color={color.night}/></View>
      <View style={styles.headingCopy}><Text accessibilityRole="header" style={styles.title}>{plan ? 'Plan' : edit ? 'Edit' : 'Create'} {plan ? kind === 'social' ? 'social posts' : kind === 'seo' ? 'SEO & blog' : kind : names[kind]}</Text>
        <Text style={styles.subtitle}>{stage} of 3 · {stageName}</Text></View>
    </View>
    <View accessibilityRole="progressbar" accessibilityLabel={`Step ${stage} of 3`} style={styles.progress}>{[1, 2, 3].map(index =>
      <View key={index} style={[styles.progressPart, index <= stage && styles.progressActive]}/>)}</View>
  </View>;
}

export function CreationDetails({ topic, campaign, occasion, references }: { topic: ReactNode; campaign: ReactNode; occasion: ReactNode; references: ReactNode }) {
  return <View style={styles.detailsCard}>
    <CreationField title="Topic / description" icon={<FileText size={19} color={color.night}/>} content={topic}/>
    <CreationField title="Campaign type" icon={<Megaphone size={19} color={color.night}/>} content={campaign}/>
    <CreationField title="Occasion" icon={<CalendarDays size={19} color={color.night}/>} content={occasion}/>
    <CreationField title="References" icon={<Layers3 size={19} color={color.night}/>} content={references}/>
  </View>;
}

function CreationField({ title, icon, content }: { title: string; icon: ReactNode; content: ReactNode }) {
  return <View style={styles.field}>
    <View style={styles.fieldHeader}>{icon}<Text style={styles.fieldTitle}>{title}</Text></View>
    <View style={styles.fieldBody}>{content}</View>
  </View>;
}

export function CreationSummary({ topic, campaign, occasion, references }: { topic?: string; campaign?: string; occasion?: string; references?: string }) {
  const values = [['Topic', topic], ['Campaign type', campaign], ['Occasion', occasion], ['References', references]] as const;
  return <View style={styles.summary}><Text style={styles.summaryTitle}>Shared details</Text>
    {values.map(([label, value]) => <View key={label} style={styles.summaryRow}><Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue} numberOfLines={2}>{value?.trim() || 'Let AI choose'}</Text></View>)}
  </View>;
}

export function CreationOptions({ title, children }: { title: string; children: ReactNode }) {
  return <View style={styles.optionsCard}><Text accessibilityRole="header" style={styles.optionsTitle}>{title}</Text>{children}</View>;
}

export function CreationInput(props: TextInputProps) {
  return <TextInput {...props} placeholderTextColor={color.muted} style={[styles.input, props.style]}/>;
}

export function CreationChips<T extends string>({ options, value, change }: { options: readonly { id: T; label: string }[]; value: T; change: (value: T) => void }) {
  return <View style={styles.chips}>{options.map(option => <Pressable key={option.id} accessibilityRole="button"
    accessibilityState={{ selected: value === option.id }} onPress={() => change(option.id)}
    style={[styles.chip, value === option.id && styles.chipSelected]}><Text style={[styles.chipText, value === option.id && styles.chipTextSelected]}>
      {value === option.id ? '✓  ' : ''}{option.label}</Text></Pressable>)}</View>;
}

export function CreationAdd({ label, onPress }: { label: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={styles.add}><Text style={styles.addText}>+ {label}</Text></Pressable>;
}

const styles = StyleSheet.create({
  headerWrap: { gap: 14, paddingBottom: 5 },
  brandRow: { minHeight: 45, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { minWidth: 90, flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 8 },
  backText: { color: color.night, fontFamily: font.semibold, fontSize: 13 },
  brand: { color: color.night, fontFamily: font.bold, fontSize: 17 },
  brandSpacer: { width: 90 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  kindIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: tones.violet.fill, alignItems: 'center', justifyContent: 'center' },
  headingCopy: { flex: 1, gap: 2 },
  title: { color: color.night, fontFamily: font.bold, fontSize: 23, letterSpacing: -.5 },
  subtitle: { color: color.muted, fontFamily: font.regular, fontSize: 13 },
  progress: { flexDirection: 'row', gap: 4, height: 6, marginLeft: 59, marginRight: 4 },
  progressPart: { flex: 1, borderRadius: 6, backgroundColor: '#EBE1F3' },
  progressActive: { backgroundColor: '#74135F' },
  detailsCard: { borderRadius: 18, borderWidth: 1, borderColor: '#E3D7E8', backgroundColor: color.white, paddingHorizontal: 15, paddingVertical: 17, gap: 20 },
  field: { gap: 8 },
  fieldHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  fieldTitle: { color: color.night, fontFamily: font.bold, fontSize: 16 },
  fieldBody: { paddingLeft: 29, gap: 8 },
  summary: { borderRadius: 16, backgroundColor: '#F2EAFB', padding: 14, gap: 5 },
  summaryTitle: { color: color.night, fontFamily: font.bold, fontSize: 16, marginBottom: 3 },
  summaryRow: { flexDirection: 'row', gap: 8 },
  summaryLabel: { width: 95, color: color.ink, fontFamily: font.semibold, fontSize: 12 },
  summaryValue: { flex: 1, color: color.ink, fontFamily: font.regular, fontSize: 12 },
  optionsCard: { borderRadius: 18, backgroundColor: '#F0E3F5', padding: 15, gap: 12 },
  optionsTitle: { color: color.night, fontFamily: font.bold, fontSize: 17 },
  input: { minHeight: 43, borderWidth: 1, borderColor: '#CDBBD8', borderRadius: 10, backgroundColor: color.white, paddingHorizontal: 11, paddingVertical: 9, color: color.ink, fontFamily: font.regular, fontSize: 15 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { minHeight: 35, borderWidth: 1, borderColor: '#CDBBD8', borderRadius: 11, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: color.white, justifyContent: 'center' },
  chipSelected: { borderColor: '#74135F', backgroundColor: '#74135F' },
  chipText: { color: color.night, fontFamily: font.semibold, fontSize: 12 },
  chipTextSelected: { color: color.white },
  add: { alignSelf: 'flex-start', minHeight: 33, borderRadius: 11, borderWidth: 1, borderColor: '#CDBBD8', paddingHorizontal: 11, paddingVertical: 7, justifyContent: 'center' },
  addText: { color: color.night, fontFamily: font.semibold, fontSize: 12 },
});

export const creationStyles = styles;
