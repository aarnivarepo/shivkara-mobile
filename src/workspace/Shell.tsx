import { ArrowLeft, Bell, Building2, ChevronRight, FileText, House, Images, Mail, MessageSquare, MessagesSquare, Plus, RotateCw, Settings, UserRound, X } from 'lucide-react-native';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandWordmark } from './BrandWordmark';
import { ActionGradient, styles as ui } from './NativeUI';
import { color, font, tones } from './theme';

const tabs = [
  { id: 'home', title: 'Home', icon: House },
  { id: 'engage', title: 'Engage', icon: MessagesSquare },
  { id: 'marketing', title: 'Create', icon: Plus },
  { id: 'content', title: 'Content', icon: Images },
  { id: 'manage', title: 'Manage', icon: Settings },
] as const;

export type Tab = typeof tabs[number]['id'];

const channels = [
  { title: 'Social posts', detail: 'Posts for connected platforms', path: '/posts', icon: Images },
  { title: 'Messages', detail: 'SMS and customer messages', path: '/sms', icon: MessageSquare },
  { title: 'Email', detail: 'Campaigns and newsletters', path: '/emails', icon: Mail },
  { title: 'SEO & blog', detail: 'Articles and search content', path: '/seo', icon: FileText },
] as const;

export function MobileHeader({ title, onBack, onSwitchBusiness, businessPickerOpen, onNotifications, onAccount, onReload, action, compactBrand }: {
  title: string;
  onBack?: () => void;
  onSwitchBusiness?: () => void;
  businessPickerOpen?: boolean;
  onNotifications?: () => void;
  onAccount?: () => void;
  onReload?: () => void;
  action?: React.ReactNode;
  compactBrand?: boolean;
}) {
  const { width } = useWindowDimensions();
  return (
    <View style={[styles.header, compactBrand && styles.compactHeader, compactBrand && width <= 360 && styles.narrowHeader]}>
      {onBack && <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={styles.iconButton}><ArrowLeft size={21} color={color.indigo} /></Pressable>}
      <View style={styles.headerLabel}>
        {compactBrand ? <BrandWordmark compact/> : <Text accessibilityRole="header" style={styles.title} numberOfLines={1}>{title}</Text>}
      </View>
      {action}
      {onReload && <Pressable accessibilityRole="button" accessibilityLabel="Reload module" onPress={onReload} style={styles.iconButton}><RotateCw size={18} color={color.indigo} /></Pressable>}
      {onSwitchBusiness && <Pressable accessibilityRole="button" accessibilityLabel="Switch business" accessibilityState={{ expanded: businessPickerOpen }}
        onPress={onSwitchBusiness} style={styles.iconButton}><Building2 size={17} color={color.indigo}/></Pressable>}
      {onNotifications && <Pressable accessibilityRole="button" accessibilityLabel="Notifications" onPress={onNotifications} style={styles.iconButton}><Bell size={19} color={color.indigo} /></Pressable>}
      {onAccount && <Pressable accessibilityRole="button" accessibilityLabel="Profile and security" onPress={onAccount} style={styles.iconButton}><UserRound size={19} color={color.indigo} /></Pressable>}
    </View>
  );
}

export function MobileTabs({ selected, onSelect, marketingOpen = false }: { selected: Tab; onSelect: (tab: Tab) => void; marketingOpen?: boolean }) {
  const { width } = useWindowDimensions();
  return (
    <SafeAreaView edges={['bottom']} style={styles.footer}>
      <View accessibilityRole="tablist" style={styles.tabs}>
        {tabs.map(({ id, title, icon: Icon }) => {
          const active = selected === id;
          const marketing = id === 'marketing';
          return <Pressable key={id} accessibilityRole={marketing ? 'button' : 'tab'} accessibilityLabel={marketing ? 'Create with Marketing' : title}
            accessibilityState={marketing ? { expanded: marketingOpen, selected: active } : { selected: active }}
            onPress={() => onSelect(id)} style={({ pressed }) => [styles.tab, pressed && styles.pressed]}>
            <View style={[styles.tabIcon, active && !marketing && styles.active, marketing && styles.launcherIcon]}>
              {marketing && <ActionGradient/>}
              <View style={ui.actionIcon}><Icon size={marketing ? 25 : 20} color={marketing ? color.white : active ? color.indigo : color.muted} strokeWidth={marketing ? 2.25 : 1.85} /></View>
            </View>
            <Text maxFontSizeMultiplier={1.35} style={[styles.tabLabel, width < 360 && styles.compactLabel, active && styles.activeText]}>{title}</Text>
          </Pressable>;
        })}
      </View>
    </SafeAreaView>
  );
}

export function MarketingMenu({ open, close, choose, selectTab }: {
  open: boolean; close: () => void; choose: (path: string) => void; selectTab: (tab: Tab) => void;
}) {
  const { height } = useWindowDimensions();
  if (!open) return null;
  return <Modal visible transparent animationType="fade" onRequestClose={close}>
    <View style={styles.menuOverlay} accessibilityViewIsModal>
      <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Dismiss Marketing menu" onPress={close} />
      <View style={styles.menuPanel}>
        <ScrollView style={{ maxHeight: height * .8 }} contentContainerStyle={styles.menuContent} bounces={false} showsVerticalScrollIndicator={false}>
          <View style={styles.menuGrabber} accessibilityElementsHidden />
          <View style={styles.menuHeading}>
            <View style={styles.menuHeadingText}>
              <Text accessibilityRole="header" style={styles.menuTitle}>Create content</Text>
              <Text style={styles.menuSubtitle}>Choose what you want to create</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close Marketing menu" onPress={close} style={styles.menuClose}>
              <X size={22} color={color.indigo} />
            </Pressable>
          </View>
          <View style={styles.menuList}>
            {channels.map(({ title, detail, path, icon: Icon }) => <Pressable key={path} accessibilityRole="button" accessibilityLabel={`Open ${title}`}
              onPress={() => choose(path)} style={({ pressed }) => [styles.menuItem, pressed && styles.pressed]}>
              <View style={styles.channelIcon}><Icon size={23} color={color.indigo} strokeWidth={1.9}/></View>
              <View style={styles.menuItemText}><Text style={styles.menuLabel}>{title}</Text><Text style={styles.menuDetail}>{detail}</Text></View>
              <ChevronRight size={20} color={color.indigo}/>
            </Pressable>)}
          </View>
          <Text style={styles.menuNext}>Open a calendar, then choose Create or Plan month.</Text>
        </ScrollView>
      </View>
      <MobileTabs selected="marketing" marketingOpen onSelect={tab => { close(); if (tab !== 'marketing') selectTab(tab); }} />
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  header: { minHeight: 65, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 6, backgroundColor: color.white, borderBottomWidth: 1, borderBottomColor: color.border },
  compactHeader: { minHeight: 56, paddingHorizontal: 12, gap: 6 },
  narrowHeader: { paddingHorizontal: 9, gap: 4 },
  headerLabel: { flex: 1, minWidth: 0, justifyContent: 'center' },
  title: { color: color.ink, fontFamily: font.bold, fontSize: 20, letterSpacing: -0.5 },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: color.lavender },
  footer: { backgroundColor: 'transparent', paddingHorizontal: 10, paddingBottom: 6, paddingTop: 7 },
  tabs: { flexDirection: 'row', width: '100%', maxWidth: 550, alignSelf: 'center', backgroundColor: color.white, borderWidth: 1, borderColor: color.border, borderRadius: 29, paddingHorizontal: 6, paddingVertical: 3, boxShadow: '0 4px 20px #3E2B571A' },
  tab: { flex: 1, minWidth: 0, minHeight: 61, alignItems: 'center', justifyContent: 'flex-end', gap: 4, paddingHorizontal: 1, paddingBottom: 5, borderRadius: 12 },
  pressed: { opacity: .72 },
  tabIcon: { width: 42, height: 31, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  active: { backgroundColor: color.sky },
  launcherIcon: { width: 48, height: 48, borderRadius: 24, marginTop: -14, borderWidth: 2, borderColor: color.white, backgroundColor: color.purple, overflow: 'hidden', boxShadow: '0 2px 7px #4C365F28' },
  tabLabel: { fontFamily: font.medium, color: color.muted, fontSize: 10.5, maxWidth: '100%', textAlign: 'center' },
  compactLabel: { fontSize: 9.5 },
  activeText: { fontFamily: font.bold, color: color.indigo },
  menuOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: color.scrim },
  menuPanel: { alignSelf: 'center', width: '100%', maxWidth: 550, borderWidth: 1, borderColor: color.border, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: color.white },
  menuContent: { paddingHorizontal: 20, paddingBottom: 17, gap: 12 },
  menuGrabber: { width: 46, height: 5, borderRadius: 5, backgroundColor: tones.violet.border, alignSelf: 'center', marginTop: 10, marginBottom: 2 },
  menuHeading: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingHorizontal: 2, paddingTop: 8 },
  menuHeadingText: { flex: 1, gap: 4 },
  menuTitle: { fontFamily: font.bold, fontSize: 24, color: color.ink, letterSpacing: -.5 },
  menuSubtitle: { fontFamily: font.regular, fontSize: 14, color: color.muted },
  menuClose: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 15, backgroundColor: color.lavender },
  menuList: { gap: 9 },
  menuItem: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1, borderColor: color.border, backgroundColor: color.white },
  channelIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: tones.violet.fill },
  menuItemText: { flex: 1, minWidth: 0, gap: 3 },
  menuLabel: { fontFamily: font.bold, color: color.ink, fontSize: 16 },
  menuDetail: { fontFamily: font.regular, color: color.muted, fontSize: 12 },
  menuNext: { paddingHorizontal: 12, paddingVertical: 12, borderRadius: 14, overflow: 'hidden', textAlign: 'center', backgroundColor: tones.violet.surface, color: color.indigo, fontFamily: font.medium, fontSize: 12 },
});
