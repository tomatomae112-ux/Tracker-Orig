import React from 'react';
import {
  Apple,
  Bed,
  Bike,
  BookOpen,
  Brain,
  Briefcase,
  Camera,
  CheckCircle2,
  Clock,
  Code2,
  Coffee,
  DollarSign,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  Heart,
  Home,
  Leaf,
  Moon,
  Music,
  PenTool,
  Pill,
  Sparkles,
  Star,
  Sun,
  Sunrise,
  Sunset,
  Target,
  Utensils,
} from 'lucide-react';
import { HabitColor } from '../types';

export interface HabitColorOption {
  id: HabitColor;
  label: string;
  hex: string;
  textClass: string;
}

export const HABIT_COLORS: HabitColorOption[] = [
  { id: 'emerald', label: 'Emerald', hex: '#10b981', textClass: 'text-emerald-500' },
  { id: 'teal', label: 'Teal', hex: '#14b8a6', textClass: 'text-teal-500' },
  { id: 'cyan', label: 'Cyan', hex: '#06b6d4', textClass: 'text-cyan-500' },
  { id: 'sky', label: 'Sky', hex: '#0ea5e9', textClass: 'text-sky-500' },
  { id: 'blue', label: 'Blue', hex: '#3b82f6', textClass: 'text-blue-500' },
  { id: 'indigo', label: 'Indigo', hex: '#6366f1', textClass: 'text-indigo-500' },
  { id: 'violet', label: 'Violet', hex: '#8b5cf6', textClass: 'text-violet-500' },
  { id: 'purple', label: 'Purple', hex: '#a855f7', textClass: 'text-purple-500' },
  { id: 'fuchsia', label: 'Fuchsia', hex: '#d946ef', textClass: 'text-fuchsia-500' },
  { id: 'pink', label: 'Pink', hex: '#ec4899', textClass: 'text-pink-500' },
  { id: 'rose', label: 'Rose', hex: '#f43f5e', textClass: 'text-rose-500' },
  { id: 'red', label: 'Red', hex: '#ef4444', textClass: 'text-red-500' },
  { id: 'orange', label: 'Orange', hex: '#f97316', textClass: 'text-orange-500' },
  { id: 'amber', label: 'Amber', hex: '#f59e0b', textClass: 'text-amber-500' },
  { id: 'lime', label: 'Lime', hex: '#84cc16', textClass: 'text-lime-500' },
  { id: 'slate', label: 'Slate', hex: '#64748b', textClass: 'text-slate-400' },
];

const HABIT_COLOR_MAP = new Map(HABIT_COLORS.map((c) => [c.id, c]));

export function getHabitColorHex(color?: string): string {
  return HABIT_COLOR_MAP.get(color as HabitColor)?.hex || '#10b981';
}

export function getHabitColorTextClass(color?: string): string {
  return HABIT_COLOR_MAP.get(color as HabitColor)?.textClass || 'text-emerald-500';
}

export interface HabitIconOption {
  id: string;
  label: string;
  component: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}

export const HABIT_ICONS: HabitIconOption[] = [
  { id: 'sparkles', label: 'Sparkles', component: Sparkles },
  { id: 'flame', label: 'Streak', component: Flame },
  { id: 'check', label: 'Check', component: CheckCircle2 },
  { id: 'sun', label: 'Daytime', component: Sun },
  { id: 'moon', label: 'Nighttime', component: Moon },
  { id: 'sunrise', label: 'Morning', component: Sunrise },
  { id: 'sunset', label: 'Evening', component: Sunset },
  { id: 'droplets', label: 'Hydrate', component: Droplets },
  { id: 'bed', label: 'Sleep', component: Bed },
  { id: 'dumbbell', label: 'Workout', component: Dumbbell },
  { id: 'footprints', label: 'Steps', component: Footprints },
  { id: 'bike', label: 'Cycling', component: Bike },
  { id: 'book', label: 'Read', component: BookOpen },
  { id: 'brain', label: 'Focus', component: Brain },
  { id: 'code', label: 'Code', component: Code2 },
  { id: 'coffee', label: 'Coffee', component: Coffee },
  { id: 'apple', label: 'Nutrition', component: Apple },
  { id: 'utensils', label: 'Meals', component: Utensils },
  { id: 'heart', label: 'Wellness', component: Heart },
  { id: 'pill', label: 'Vitamins', component: Pill },
  { id: 'leaf', label: 'Mindful', component: Leaf },
  { id: 'music', label: 'Music', component: Music },
  { id: 'pen', label: 'Journal', component: PenTool },
  { id: 'briefcase', label: 'Work', component: Briefcase },
  { id: 'dollar', label: 'Finance', component: DollarSign },
  { id: 'home', label: 'Home', component: Home },
  { id: 'camera', label: 'Photo', component: Camera },
  { id: 'clock', label: 'Routine', component: Clock },
  { id: 'target', label: 'Goal', component: Target },
  { id: 'star', label: 'Favorite', component: Star },
];

const HABIT_ICON_MAP = new Map(HABIT_ICONS.map((i) => [i.id, i.component]));

export const HabitIconGlyph: React.FC<{
  name?: string;
  className?: string;
  style?: React.CSSProperties;
}> = ({ name, className = 'w-4 h-4', style }) => {
  const IconComp = (name ? HABIT_ICON_MAP.get(name) : undefined) || Sparkles;
  return <IconComp className={className} style={style} aria-hidden="true" />;
};
