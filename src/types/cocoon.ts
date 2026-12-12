export type CocoonType = string;

export type CocoonGrade = 'Grade A' | 'Grade B' | 'Grade C' | 'Defective';

export type SilkwormStrain =
  | 'Bivoltine Hybrid'
  | 'Multivoltine'
  | 'Pure Bivoltine'
  | 'Tasar Wild'
  | 'Eri Castoria'
  | 'Muga Gold';

export interface CocoonRecord {
  id: number;
  batch_no: string;
  farmer_name: string;
  cocoon_type: CocoonType;
  strain: string;
  grade: CocoonGrade;
  weight: number;
  moisture: number;
  shell_ratio: number;
  record_date: string;
  notes?: string | null;
  created_by?: string | null;
  created_at: string;
}

export type CocoonRecordInput = Omit<CocoonRecord, 'id' | 'created_at' | 'created_by'>;

export interface CocoonTypeSetting {
  cocoon_type: CocoonType;
  scientific_name: string;
  description?: string | null;
  dot_color?: string | null;
  optimal_threshold_kg: number;
  target_shell_ratio: number;
  updated_at?: string;
}

export interface CocoonTypeInput {
  cocoon_type: string;
  scientific_name: string;
  description?: string;
  dot_color?: string;
  optimal_threshold_kg: number;
  target_shell_ratio: number;
}

export interface AdminProfile {
  id: string;
  email: string;
  full_name: string;
  username: string;
  role: 'admin';
  is_active: boolean;
}

export const COCOON_TYPES: CocoonType[] = ['Mulberry', 'Tasar', 'Eri', 'Muga'];

export const COCOON_GRADES: CocoonGrade[] = ['Grade A', 'Grade B', 'Grade C', 'Defective'];

export const SILKWORM_STRAINS: SilkwormStrain[] = [
  'Bivoltine Hybrid',
  'Multivoltine',
  'Pure Bivoltine',
  'Tasar Wild',
  'Eri Castoria',
  'Muga Gold',
];

export const COCOON_TYPE_META: Record<
  string,
  { scientific: string; color: string; dotColor: string; bgSoft: string; description: string }
> = {
  Mulberry: {
    scientific: 'Bombyx mori',
    color: '#2e7d32',
    dotColor: '#e5e7eb',
    bgSoft: '#eef7ef',
    description: 'Domesticated mulberry silkworm cocoons; primary high-shell-ratio reelable silk.',
  },
  Tasar: {
    scientific: 'Antheraea mylitta',
    color: '#b45309',
    dotColor: '#facc15',
    bgSoft: '#fef9e7',
    description: 'Wild/semi-domesticated coppery-tan silk cocoons prized for coarse textured yarn.',
  },
  Eri: {
    scientific: 'Samia ricini',
    color: '#c2410c',
    dotColor: '#f97316',
    bgSoft: '#fff3eb',
    description: 'Peace-silk (ahimsa) open-ended cocoons used primarily for spun thermal fabrics.',
  },
  Muga: {
    scientific: 'Antheraea assamensis',
    color: '#a16207',
    dotColor: '#eab308',
    bgSoft: '#fefce8',
    description: 'Rare golden-luster cocoons requiring strict moisture control during sorting.',
  },
};

export function getCocoonTypeMeta(type: string, setting?: CocoonTypeSetting) {
  const builtIn = COCOON_TYPE_META[type];
  return {
    scientific: setting?.scientific_name || builtIn?.scientific || 'Sericulture Species',
    color: builtIn?.color || '#2e7d32',
    dotColor: setting?.dot_color || builtIn?.dotColor || '#22c55e',
    bgSoft: builtIn?.bgSoft || '#eef7ef',
    description:
      setting?.description ||
      builtIn?.description ||
      'Custom registered sericulture cocoon classification.',
  };
}

export type CocoonStockStatus = 'Optimal' | 'Low Stock' | 'No Stock';

export function getCocoonStockClassification(
  stockKg: number,
  thresholdKg: number
): { status: CocoonStockStatus; priorityRank: number; badgeClass: string; barColor: string } {
  if (stockKg <= 0) {
    return {
      status: 'No Stock',
      priorityRank: 2,
      badgeClass: 'badge-no-stock',
      barColor: '#9ca3af',
    };
  }
  if (stockKg < thresholdKg) {
    return {
      status: 'Low Stock',
      priorityRank: 1,
      badgeClass: 'badge-low',
      barColor: '#d97706',
    };
  }
  return {
    status: 'Optimal',
    priorityRank: 0,
    badgeClass: 'badge-optimal',
    barColor: 'var(--primary)',
  };
}
