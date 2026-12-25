import { forwardRef, useImperativeHandle } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type { BrowserHandle, BrowserProps } from './browser-types';
import { ActionGradient } from './NativeUI';
import { color, font } from './theme';

const Browser = forwardRef<BrowserHandle, BrowserProps>(function Browser({ uri, onError, onCompose }, ref) {
  const open = () => void Linking.openURL(uri).catch(() => onError('This link could not be opened.'));
  useImperativeHandle(ref, () => ({ back: () => undefined, closeModal: () => undefined, backFromEditor: () => undefined, reload: open, navigate: open, returnTo: open, readLeads: () => undefined, readOverview: () => undefined, signOut: () => undefined,
    nativeCall: () => false, signIn: () => false, connect: () => undefined, cancelConnection: () => undefined,
    upload: async () => { throw Error('File uploads are available in the signed-in mobile app.'); },
    compose: (id) => { onCompose({ id, status: 501, data: { error: 'Generation and draft saving run in the iOS and Android apps.' } }); return true; } }));

  return (
    <View style={styles.preview}>
      <Text style={styles.title}>Shivkara business</Text>
      <Pressable accessibilityRole="link" style={styles.button} onPress={open}>
        <ActionGradient/>
        <Text style={styles.buttonText}>Open business in browser</Text>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  preview: { alignItems: 'center', justifyContent: 'center', flex: 1, padding: 24, gap: 16 },
  title: { fontFamily: font.bold, fontSize: 22, color: color.ink },
  button: { backgroundColor: color.purple, borderRadius: 999, overflow: 'hidden', minHeight: 46, justifyContent: 'center', paddingHorizontal: 16 },
  buttonText: { color: color.white, fontFamily: font.semibold },
});

export default Browser;
