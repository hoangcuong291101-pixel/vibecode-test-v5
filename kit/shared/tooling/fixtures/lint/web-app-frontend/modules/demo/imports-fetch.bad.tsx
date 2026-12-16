import * as Icons from 'lucide-react';
import '@fontsource/be-vietnam-pro';
import * as Dialog from 'radix-ui';
import { something } from '../../../backend/core/db';

export async function badFetch() {
  void Icons;
  void Dialog;
  void something;
  return fetch('/api/tasks');
}
