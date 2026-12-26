import type { CSSProperties, ReactNode } from 'react';
import styles from './PricingCard.module.css';
import boardStyles from '../../styles/board-vertex-terrain-intelligence-3e57308a-ba48-8002-8009-277f3953441c.module.css';

export type PricingCardProps = {
  sourceIds: readonly string[];
  pricingCardLeft?: string;
  pricingCardTop?: string;
  planTitle?: string;
  planPrice?: string;
  planDetail?: string;
  action?: ReactNode;
};

export function PricingCard({ sourceIds, pricingCardLeft, pricingCardTop, planTitle, planPrice, planDetail, action }: PricingCardProps) {
  return (
      <div className={styles.pricingCard} data-source-id={sourceIds[0]} style={{ "--override-pricingCardLeft": pricingCardLeft, "--override-pricingCardTop": pricingCardTop } as CSSProperties}>
        <div aria-hidden="true" className={styles.pricingCardInset} />
        <p className={styles.planTitle} data-source-id={sourceIds[1]}>
          <span className={boardStyles.baselineText}>{planTitle ?? "Team"}</span>
        </p>
        <p className={styles.planPrice} data-source-id={sourceIds[2]}>
          <span className={boardStyles.baselineText}>{planPrice ?? "$249 / month"}</span>
        </p>
        <p className={styles.planDetail} data-source-id={sourceIds[3]}>
          <span className={boardStyles.baselineText}>{planDetail ?? "For teams monitoring regional portfolios."}</span>
        </p>
        {action}
      </div>
  );
}
