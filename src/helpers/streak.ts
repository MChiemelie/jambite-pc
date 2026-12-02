import { calculateStreaksFromPractices } from './streak-calc';
import { getPractices } from '@/services/analytics';

export async function calculateStreaks() {
  const practices = await getPractices();
  return calculateStreaksFromPractices(practices as any);
}