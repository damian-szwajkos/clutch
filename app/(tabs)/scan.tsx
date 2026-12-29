import { Redirect } from 'expo-router';

/** Only holds the place of the Scan button in the menu. The button never opens it. */
export default function Scan() {
  return <Redirect href="/" />;
}
