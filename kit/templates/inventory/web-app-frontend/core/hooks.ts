// Extension/slot registries in web-app-frontend/core/ so shared UI modules never import business modules directly.
// Submodules (e.g. web-app-frontend/submodules/<a>--<b>/) register extensions at startup in App.tsx.
import type { ComponentType, ReactNode } from 'react';
import type { Notification, Workspace } from './api/types';

// --- 0. AuthLayout brand configuration ---
export type AuthBrandBenefit = {
  icon?: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  text: string;
};

export type AuthBrandConfig = {
  headline: string;
  icon?: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  benefits: AuthBrandBenefit[];
};

let authBrandConfig: AuthBrandConfig | null = null;

export function configureAuthBrand(config: AuthBrandConfig): void {
  authBrandConfig = config;
}

export function getAuthBrand(): AuthBrandConfig | null {
  return authBrandConfig;
}

// --- 1. team-workspace <-> business modules (extra tabs & settings sections) ---
export type TeamTabExtension = {
  id: string;
  label: string;
  render: (props: { workspace: Workspace }) => ReactNode;
};

export type TeamSettingsExtension = {
  id: string;
  render: (props: { workspace: Workspace }) => ReactNode;
};

const teamTabs: TeamTabExtension[] = [];
const teamSettingsSections: TeamSettingsExtension[] = [];

export function registerTeamTab(tab: TeamTabExtension): void {
  if (!teamTabs.some((t) => t.id === tab.id)) teamTabs.push(tab);
}

export function getTeamTabs(): readonly TeamTabExtension[] {
  return teamTabs;
}

export function registerTeamSettingsSection(section: TeamSettingsExtension): void {
  if (!teamSettingsSections.some((s) => s.id === section.id)) teamSettingsSections.push(section);
}

export function getTeamSettingsSections(): readonly TeamSettingsExtension[] {
  return teamSettingsSections;
}

// --- 2. notifications <-> business modules (describe & open target) ---
export type NotificationHandler = {
  describe?: (item: Notification) => string | null;
  onOpen?: (item: Notification) => boolean;
};

const notificationHandlers: NotificationHandler[] = [];

export function registerNotificationHandler(handler: NotificationHandler): void {
  notificationHandlers.push(handler);
}

export function getNotificationHandlers(): readonly NotificationHandler[] {
  return notificationHandlers;
}
