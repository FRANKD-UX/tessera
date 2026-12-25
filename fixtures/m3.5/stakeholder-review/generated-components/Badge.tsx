import type { CSSProperties } from 'react';
import styles from './Badge.module.css';
import boardStyles from '../../styles/board-forma-objects-for-living-f3c2a094-4f78-8023-8009-26b084c7df00.module.css';

export type BadgeProps = {
  sourceIds: readonly string[];
  variant: { "Kind": "New" } | { "Kind": "Studio" } | { "Kind": "Limited" };
  badgeNewLeft?: string;
  badgeNewTop?: string;
  badgeStudioLeft?: string;
  badgeStudioTop?: string;
  badgeLimitedLeft?: string;
  badgeLimitedTop?: string;
};

function BadgeNew({ sourceIds, badgeNewLeft, badgeNewTop }: BadgeProps) {
  return (
      <div className={styles.badgeNew} data-source-id={sourceIds[0]} style={{ "--override-badgeNewLeft": badgeNewLeft, "--override-badgeNewTop": badgeNewTop } as CSSProperties}>
        <p className={styles.caption} data-source-id={sourceIds[1]}>
          <span className={boardStyles.baselineText}>{"NEW"}</span>
        </p>
      </div>
  );
}

function BadgeStudio({ sourceIds, badgeStudioLeft, badgeStudioTop }: BadgeProps) {
  return (
      <div className={styles.badgeStudio} data-source-id={sourceIds[0]} style={{ "--override-badgeStudioLeft": badgeStudioLeft, "--override-badgeStudioTop": badgeStudioTop } as CSSProperties}>
        <p className={styles.caption2} data-source-id={sourceIds[1]}>
          <span className={boardStyles.baselineText}>{"STUDIO"}</span>
        </p>
      </div>
  );
}

function BadgeLimited({ sourceIds, badgeLimitedLeft, badgeLimitedTop }: BadgeProps) {
  return (
      <div className={styles.badgeLimited} data-source-id={sourceIds[0]} style={{ "--override-badgeLimitedLeft": badgeLimitedLeft, "--override-badgeLimitedTop": badgeLimitedTop } as CSSProperties}>
        <p className={styles.caption3} data-source-id={sourceIds[1]}>
          <span className={boardStyles.baselineText}>{"LIMITED"}</span>
        </p>
      </div>
  );
}

export function Badge(props: BadgeProps) {
  if (props.variant["Kind"] === "New") return <BadgeNew {...props} />;
  if (props.variant["Kind"] === "Studio") return <BadgeStudio {...props} />;
  if (props.variant["Kind"] === "Limited") return <BadgeLimited {...props} />;
  return null;
}
