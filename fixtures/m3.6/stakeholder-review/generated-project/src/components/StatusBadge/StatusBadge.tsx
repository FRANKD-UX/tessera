import type { CSSProperties } from 'react';
import styles from './StatusBadge.module.css';
import boardStyles from '../../styles/board-vertex-terrain-intelligence-3e57308a-ba48-8002-8009-277f3953441c.module.css';

export type StatusBadgeProps = {
  sourceIds: readonly string[];
  variant: { "Kind": "Live" } | { "Kind": "Verified" };
  statusBadgeLiveLeft?: string;
  statusBadgeLiveTop?: string;
  statusBadgeVerifiedLeft?: string;
  statusBadgeVerifiedTop?: string;
};

function StatusBadgeLive({ sourceIds, statusBadgeLiveLeft, statusBadgeLiveTop }: StatusBadgeProps) {
  return (
      <div className={styles.statusBadgeLive} data-source-id={sourceIds[0]} style={{ "--override-statusBadgeLiveLeft": statusBadgeLiveLeft, "--override-statusBadgeLiveTop": statusBadgeLiveTop } as CSSProperties}>
        <p className={styles.statusCaption} data-source-id={sourceIds[1]}>
          <span className={boardStyles.baselineText}>{"LIVE"}</span>
        </p>
      </div>
  );
}

function StatusBadgeVerified({ sourceIds, statusBadgeVerifiedLeft, statusBadgeVerifiedTop }: StatusBadgeProps) {
  return (
      <div className={styles.statusBadgeVerified} data-source-id={sourceIds[0]} style={{ "--override-statusBadgeVerifiedLeft": statusBadgeVerifiedLeft, "--override-statusBadgeVerifiedTop": statusBadgeVerifiedTop } as CSSProperties}>
        <p className={styles.statusCaption2} data-source-id={sourceIds[1]}>
          <span className={boardStyles.baselineText}>{"VERIFIED"}</span>
        </p>
      </div>
  );
}

export function StatusBadge(props: StatusBadgeProps) {
  if (props.variant["Kind"] === "Live") return <StatusBadgeLive {...props} />;
  if (props.variant["Kind"] === "Verified") return <StatusBadgeVerified {...props} />;
  return null;
}
