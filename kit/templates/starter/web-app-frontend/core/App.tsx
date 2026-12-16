import type { ComponentType } from 'react';
import AppLayout from './layouts/AppLayout';
import { useRoute } from './router';
import HomeScreen from './screens/home/HomeScreen';

const SCREENS: Record<string, ComponentType> = {
  '/': HomeScreen,
};

export default function App() {
  const { path } = useRoute();
  const Screen = SCREENS[path] ?? HomeScreen;
  return (
    <AppLayout>
      <Screen />
    </AppLayout>
  );
}
