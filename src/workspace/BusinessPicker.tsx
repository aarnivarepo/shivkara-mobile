import { Building2, Check, ChevronRight, Plus, X } from 'lucide-react-native';
import { useRef } from 'react';
import { Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Action, Heading, IconButton, Note, Page, Result, styles as ui, useAction, useRemote } from './NativeUI';
import { assetUri, displayStatus, type NativeApi } from './native-api';
import { color } from './theme';

type Business = { id: string; name: string; role: string; logoUrl?: string };

export function BusinessDirectory({ api, activeId, onClose, onAdd, onSwitch, dialog }: {
  api: NativeApi; activeId?: string; onClose: () => void; onAdd: () => void; onSwitch: () => void; dialog?: { open: boolean };
}) {
  const { height } = useWindowDimensions();
  const list = useRemote<{ businesses: Business[] }>(api, !dialog || dialog.open ? '/api/business' : null);
  const action = useAction();
  const addAfterDismiss = useRef(false);
  const canAdd = !action.busy && !list.loading && !list.error;

  function close() { if (!action.busy) onClose(); }

  function add() {
    if (dialog && Platform.OS === 'ios') {
      addAfterDismiss.current = true;
      close();
    } else {
      if (dialog) close();
      onAdd();
    }
  }

  function choose(id: string) {
    if (id === activeId) { if (dialog) close(); return; }
    void action.run(async () => {
      await api({ path: '/api/business/switch', method: 'POST', body: { practiceId: id } });
      onClose();
      onSwitch();
    });
  }

  const entries = <>
    <Result loading={list.loading || action.busy} error={list.error || action.error} onRetry={list.error ? list.refresh : undefined}/>
    {list.data?.businesses.map(item => {
      const selected = item.id === activeId;
      const logo = assetUri(item.logoUrl);
      return <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected, disabled: action.busy }}
        accessibilityLabel={item.name} disabled={action.busy} onPress={() => choose(item.id)}
        style={({ pressed }) => [styles.businessRow, selected && styles.current, pressed && ui.dim]}>
        {logo ? <Image source={{ uri: logo }} style={ui.iconTile} resizeMode="contain" accessible={false}/>
          : <View style={ui.iconTile}><Building2 size={19} color={color.purple}/></View>}
        <View style={ui.grow}>
          <Text style={ui.rowTitle} numberOfLines={2}>{item.name}</Text>
          <Note>{selected ? 'Current business' : displayStatus(item.role)}</Note>
        </View>
        {selected ? <Check size={19} color={color.purple}/> : <ChevronRight size={17} color={color.muted}/>}
      </Pressable>;
    })}
    {list.data?.businesses.length === 0 && <Note>No businesses are assigned to this account.</Note>}
  </>;
  const addBusiness = <Action label="Add business" variant="primary" disabled={!canAdd} onPress={add} icon={<Plus size={18} color={color.white}/>}/>;

  if (!dialog) return <Page title="Businesses" compact onBack={close}>{addBusiness}{entries}</Page>;

  return <Modal transparent visible={dialog.open} animationType="fade" onRequestClose={close} onDismiss={() => {
    if (addAfterDismiss.current) { addAfterDismiss.current = false; onAdd(); }
  }}>
    <View style={styles.overlay}>
      <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Dismiss business picker" onPress={close}/>
      <SafeAreaView edges={['bottom']} style={styles.panel} accessibilityViewIsModal>
        <View style={styles.handle}/>
        <View style={styles.panelHeader}><Heading>Switch business</Heading>
          <IconButton label="Close business picker" disabled={action.busy} onPress={close}><X size={20} color={color.purple}/></IconButton>
        </View>
        <ScrollView style={{ maxHeight: height * .5 }} contentContainerStyle={styles.list}>{entries}</ScrollView>
        <View style={styles.panelFooter}>{addBusiness}</View>
      </SafeAreaView>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: color.scrim },
  panel: { width: '100%', maxWidth: 520, alignSelf: 'center', backgroundColor: color.paper, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  handle: { width: 32, height: 4, borderRadius: 2, backgroundColor: color.border, alignSelf: 'center', marginTop: 8 },
  panelHeader: { minHeight: 58, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 14, gap: 10 },
  list: { paddingHorizontal: 14, paddingBottom: 4, gap: 7 },
  panelFooter: { padding: 14 },
  businessRow: { flexDirection: 'row', alignItems: 'center', minHeight: 60, padding: 9, gap: 9, borderRadius: 14, borderWidth: 1, borderColor: color.border, backgroundColor: color.white },
  current: { backgroundColor: color.lavender, borderColor: color.sky },
});
