import type { CSSProperties } from 'react';
import styles from './Navigation.module.css';
import boardStyles from '../../styles/board-forma-objects-for-living-f3c2a094-4f78-8023-8009-26b084c7df00.module.css';

export type NavigationProps = {
  sourceIds: readonly string[];
  navigationLeft?: string;
  navigationTop?: string;
};

export function Navigation({ sourceIds, navigationLeft, navigationTop }: NavigationProps) {
  return (
      <div className={styles.navigation} data-source-id={sourceIds[0]} style={{ "--override-navigationLeft": navigationLeft, "--override-navigationTop": navigationTop } as CSSProperties}>
        <p className={styles.collectionLink} data-source-id={sourceIds[1]}>
          <span className={boardStyles.baselineText}>{"Collection"}</span>
        </p>
        <p className={styles.studioLink} data-source-id={sourceIds[2]}>
          <span className={boardStyles.baselineText}>{"Studio"}</span>
        </p>
        <p className={styles.journalLink} data-source-id={sourceIds[3]}>
          <span className={boardStyles.baselineText}>{"Journal"}</span>
        </p>
      </div>
  );
}
