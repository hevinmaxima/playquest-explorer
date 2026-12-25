import type { PermissionGroup } from './types.ts';

export interface RawPermission {
  permission: string;
  type?: string;
}

/** Checked from top to bottom; the first group that fits takes the permission. */
const GROUPS: { id: string; label: string; explanation: string; test: RegExp }[] = [
  {
    id: 'camera',
    label: 'Camera & microphone',
    explanation: 'Lets the game take pictures, record video or listen, for example for AR features or voice chat. Android asks you first.',
    test: /camera|microphone|record audio|take pictures/i,
  },
  {
    id: 'location',
    label: 'Location',
    explanation: 'Lets the game find out where you are, roughly or exactly. Android asks you first.',
    test: /location|gps/i,
  },
  {
    id: 'storage',
    label: 'Storage',
    explanation: 'Lets the game read or save files, photos and other media outside its own folder.',
    test: /storage|photos|media|files|usb/i,
  },
  {
    id: 'personal',
    label: 'Contacts, accounts & phone',
    explanation: 'Lets the game see who you know, which accounts are on the device, or details such as the phone number and calls.',
    test: /contact|account|calendar|sms|phone|call|identity|profile/i,
  },
  {
    id: 'network',
    label: 'Network',
    explanation: 'Lets the game go online and see how you are connected. Needed for ads, cloud saves and multiplayer.',
    test: /network|internet|wi-?fi|bluetooth|nearby|nfc|download|receive data|connection/i,
  },
  {
    id: 'device',
    label: 'Background & device',
    explanation: 'Lets the game do things such as vibrate, keep the screen on, start by itself, show notifications or handle purchases.',
    test: /./,
  },
];

export function groupPermissions(raw: RawPermission[]): PermissionGroup[] {
  const names = new Map<string, Set<string>>();
  for (const { permission, type } of raw) {
    if (!permission) continue;
    const text = `${permission} ${type ?? ''}`;
    const group = GROUPS.find((g) => g.test.test(text))!;
    names.set(group.id, (names.get(group.id) ?? new Set()).add(permission));
  }
  return GROUPS.filter((g) => names.has(g.id)).map(({ id, label, explanation }) => ({
    id,
    label,
    explanation,
    permissions: [...names.get(id)!],
  }));
}
