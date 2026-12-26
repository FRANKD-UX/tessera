import type { CSSProperties, ReactNode } from 'react';
import styles from './FeatureCard.module.css';
import boardStyles from '../../styles/board-vertex-terrain-intelligence-3e57308a-ba48-8002-8009-277f3953441c.module.css';

export type FeatureCardProps = {
  sourceIds: readonly string[];
  featureCardLeft?: string;
  featureCardTop?: string;
  terrainImage?: string | null;
  statusBadge?: ReactNode;
  featureTitleColor?: string;
  featureTitle?: string;
  featureDetail?: string;
};

export function FeatureCard({ sourceIds, featureCardLeft, featureCardTop, terrainImage, statusBadge, featureTitleColor, featureTitle, featureDetail }: FeatureCardProps) {
  return (
      <div className={styles.featureCard} data-source-id={sourceIds[0]} style={{ "--override-featureCardLeft": featureCardLeft, "--override-featureCardTop": featureCardTop } as CSSProperties}>
        <div className={styles.terrainImage} data-source-id={sourceIds[1]}>
          {terrainImage && <img alt="" className={boardStyles.imageFill} src={terrainImage} />}
        </div>
        {statusBadge}
        <p className={styles.featureTitle} data-source-id={sourceIds[3]} style={{ "--override-featureTitleColor": featureTitleColor } as CSSProperties}>
          <span className={boardStyles.baselineText}>{featureTitle ?? "Parcel screening"}</span>
        </p>
        <p className={styles.featureDetail} data-source-id={sourceIds[4]}>
          <span className={boardStyles.baselineText}>{featureDetail ?? "Compare terrain exposure in minutes."}</span>
        </p>
      </div>
  );
}
