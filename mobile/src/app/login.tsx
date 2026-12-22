import { router } from 'expo-router';
import { LoginScreen } from '../components/LoginScreen';

/** Volver a ingresar cuando la sesión venció, sin perder lo pendiente. */
export default function Login() {
  return <LoginScreen onDone={() => router.back()} onCancel={() => router.back()} />;
}
