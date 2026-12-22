import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Credits, Field, styles as ui } from '../components/ui';
import { getDeviceEvents, getHealth } from '../lib/api';
import { syncNow } from '../lib/autosync';
import { recordsStore } from '../lib/db';
import { clearEvents, refreshEvents } from '../lib/events';
import { sessionStore, signOut } from '../lib/session';
import { DEFAULT_SERVER_URL, saveSettings, settingsStore } from '../lib/settings';

export default function SettingsScreen() {
  const saved = settingsStore.use();
  const insets = useSafeAreaInsets();
  const [serverUrl, setServerUrl] = useState(saved.serverUrl);
  const { session } = sessionStore.use();
  const [deviceName, setDeviceName] = useState(saved.deviceName);
  const [camera, setCamera] = useState(saved.camera);
  const [testing, setTesting] = useState(false);

  const config = () => ({ serverUrl: serverUrl.trim(), token: session?.token ?? '' });

  const logout = () => {
    const pending = recordsStore.get().filter((r) => r.status === 'pending').length;
    Alert.alert(
      'Cerrar sesión',
      pending
        ? `Hay ${pending} registros sin enviar. Se conservan en el dispositivo y se enviarán con la próxima sesión.`
        : '¿Cerrar la sesión en este dispositivo?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Cerrar sesión', style: 'destructive', onPress: () => clearEvents().then(signOut) },
      ],
    );
  };

  const save = async () => {
    try {
      await saveSettings({
        serverUrl: serverUrl.trim(),
        deviceName: deviceName.trim() || 'Tablet',
        camera,
      });
    } catch (e) {
      Alert.alert('Error', (e as Error).message);
      return;
    }
    Alert.alert('Ajustes', 'Guardados');
    refreshEvents();
    syncNow().catch(() => undefined);
  };

  const test = async () => {
    setTesting(true);
    try {
      await getHealth(config());
      // /health es público: se consulta además un endpoint que exige la sesión.
      await getDeviceEvents(config());
      Alert.alert('Conexión', 'Servidor y sesión correctos ✓');
    } catch (e) {
      Alert.alert('Conexión', (e as Error).message);
    } finally {
      setTesting(false);
    }
  };

  return (
    <ScrollView
      style={ui.screen}
      contentContainerStyle={[ui.content, { paddingBottom: insets.bottom + 32 }]}
      keyboardShouldPersistTaps="handled"
    >
      {session && (
        <Text style={ui.text}>
          {session.name} · {session.email} (
          {session.role === 'admin' ? 'Administrador' : 'Ayudante'})
        </Text>
      )}
      <Field
        label="URL del servidor"
        placeholder={DEFAULT_SERVER_URL}
        keyboardType="url"
        value={serverUrl}
        onChangeText={setServerUrl}
      />
      <Field
        label="Nombre del dispositivo"
        placeholder="Tablet Sala 1"
        autoCapitalize="sentences"
        value={deviceName}
        onChangeText={setDeviceName}
      />
      <Text style={ui.label}>Cámara por defecto</Text>
      <View style={styles.row}>
        {(['front', 'back'] as const).map((value) => (
          <View key={value} style={{ flex: 1 }}>
            <Button
              title={value === 'front' ? 'Frontal' : 'Trasera'}
              variant={camera === value ? 'primary' : 'secondary'}
              onPress={() => setCamera(value)}
            />
          </View>
        ))}
      </View>
      <Button title="Guardar" onPress={save} />
      <Button
        title={testing ? 'Probando…' : 'Probar conexión'}
        variant="secondary"
        onPress={test}
        disabled={testing}
      />
      <Button title="Cerrar sesión" variant="secondary" onPress={logout} />
      <Text style={ui.muted}>ID del dispositivo: {saved.deviceId}</Text>
      <Credits />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
});
