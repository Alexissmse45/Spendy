import { Redirect } from 'expo-router';

/** `/login` is kept as an alias of the welcome screen, which hosts all sign-in options. */
export default function Login() {
  return <Redirect href="/(auth)/welcome" />;
}
