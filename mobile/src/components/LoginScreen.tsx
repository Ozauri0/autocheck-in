import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { syncNow } from '../lib/autosync';
import { refreshEvents } from '../lib/events';
import { signIn } from '../lib/session';
import { saveSettings, settingsStore } from '../lib/settings';
import { BrandHeader, Button, Credits, Field, styles } from './ui';

export function LoginScreen({ onDone, onCancel }: { onDone?: () => void; onCancel?: () => void }) {
  const insets = useSafeAreaInsets();
  const [serverUrl, setServerUrl] = useState(() => settingsStore.get().serverUrl);
  const [showServer, setShowServer] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async () => {
    if (!email.trim() || !password) return setError('Ingresa tu correo y contraseña');
    setBusy(true);
    setError(undefined);
    try {
      await saveSettings({ serverUrl: serverUrl.trim() });
      await signIn(serverUrl, email, password);
      refreshEvents();
      syncNow().catch(() => undefined);
      onDone?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior="padding">
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <BrandHeader />
        <Text style={styles.title}>Iniciar sesión</Text>
        <Text style={styles.muted}>Usa la misma cuenta que en la web.</Text>
        {error && <Text style={styles.notice}>{error}</Text>}
        <Field
          label="Correo"
          keyboardType="email-address"
          autoComplete="email"
          value={email}
          onChangeText={setEmail}
        />
        <Field
          label="Contraseña"
          secureTextEntry
          autoComplete="password"
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={submit}
        />
        <Button title={busy ? 'Ingresando…' : 'Ingresar'} onPress={submit} disabled={busy} />
        {showServer ? (
          <Field label="URL del servidor" keyboardType="url" value={serverUrl} onChangeText={setServerUrl} />
        ) : (
          <Button title="Cambiar servidor" variant="secondary" onPress={() => setShowServer(true)} />
        )}
        {onCancel && <Button title="Volver" variant="secondary" onPress={onCancel} />}
        <View>
          <Credits />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
