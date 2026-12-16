import type { LucideIcon } from 'lucide-react';
import {
  Baby,
  Bike,
  Car,
  Gift,
  GraduationCap,
  Heart,
  House,
  Laptop,
  PiggyBank,
  Plane,
  Shield,
  Smartphone,
} from 'lucide-react';
import type { GoalIcon } from 'backend/contract';

export const GOAL_ICON_MAP: Record<GoalIcon, LucideIcon> = {
  bike: Bike,
  car: Car,
  house: House,
  plane: Plane,
  'graduation-cap': GraduationCap,
  heart: Heart,
  gift: Gift,
  smartphone: Smartphone,
  laptop: Laptop,
  baby: Baby,
  shield: Shield,
  'piggy-bank': PiggyBank,
};
