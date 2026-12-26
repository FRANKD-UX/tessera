import type { CSSProperties } from 'react';
import styles from './Navigation.module.css';
import boardStyles from '../../styles/board-vertex-terrain-intelligence-3e57308a-ba48-8002-8009-277f3953441c.module.css';

export type NavigationProps = {
  sourceIds: readonly string[];
  navigationLeft?: string;
  navigationTop?: string;
};

export function Navigation({ sourceIds, navigationLeft, navigationTop }: NavigationProps) {
  return (
      <div className={styles.navigation} data-source-id={sourceIds[0]} style={{ "--override-navigationLeft": navigationLeft, "--override-navigationTop": navigationTop } as CSSProperties}>
        <p className={styles.platformLink} data-source-id={sourceIds[1]}>
          <span className={boardStyles.baselineText}>{"Platform"}</span>
        </p>
        <p className={styles.solutionsLink} data-source-id={sourceIds[2]}>
          <span className={boardStyles.baselineText}>{"Solutions"}</span>
        </p>
        <p className={styles.pricingLink} data-source-id={sourceIds[3]}>
          <span className={boardStyles.baselineText}>{"Pricing"}</span>
        </p>
      </div>
  );
}
