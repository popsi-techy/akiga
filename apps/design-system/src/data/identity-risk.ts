/**
 * A user identity's overall risk score, 0–100, built from the three things the Risk Analysis tab
 * shows. Kept as three capped parts so the score can always be explained by what is in it:
 *
 *   SoD violations   up to 50   the worst open violation's score, halved, plus 5 per further one
 *   Peer outliers    up to 30   6 per Extreme Outlier item, 3 per Rare item (confident groups only)
 *   Access risk      up to 20   a fifth of the riskiest entitlement or role the person holds
 *
 * The tier names and bands are the shared ones in `@/lib/risk` (Low / Medium / High / Critical).
 */
import { riskTier, type RiskTier } from '@/lib/risk';

export interface RiskFactor {
  id: 'sod' | 'peer' | 'access';
  label: string;
  points: number;
  max: number;
}

export interface IdentityRisk {
  score: number;
  tier: RiskTier;
  factors: RiskFactor[];
}

export interface IdentityRiskInput {
  /** Risk score of each open (not yet resolved) SoD violation. */
  openViolationScores: number[];
  /** Distinct access items classed Extreme Outlier / Rare in at least one confident peer group. */
  extremeOutliers: number;
  rareOutliers: number;
  /** Highest 0–100 risk among the entitlements and roles the person holds. */
  maxAccessRisk: number;
}

export function identityRisk(input: IdentityRiskInput): IdentityRisk {
  const { openViolationScores: v } = input;
  const sod = v.length ? Math.min(50, Math.round(Math.max(...v) * 0.5) + (v.length - 1) * 5) : 0;
  const peer = Math.min(30, input.extremeOutliers * 6 + input.rareOutliers * 3);
  const access = Math.min(20, Math.round(input.maxAccessRisk * 0.2));
  const score = Math.min(100, sod + peer + access);
  return {
    score,
    tier: riskTier(score),
    factors: [
      { id: 'sod', label: 'SoD', points: sod, max: 50 },
      { id: 'peer', label: 'Peers', points: peer, max: 30 },
      { id: 'access', label: 'Access', points: access, max: 20 },
    ],
  };
}
