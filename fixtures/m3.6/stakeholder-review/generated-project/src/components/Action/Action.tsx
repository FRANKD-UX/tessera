import type { CSSProperties } from 'react';
import styles from './Action.module.css';
import boardStyles from '../../styles/board-vertex-terrain-intelligence-3e57308a-ba48-8002-8009-277f3953441c.module.css';

export type ActionProps = {
  sourceIds: readonly string[];
  variant: { "Tone": "Secondary" } | { "Tone": "Primary" };
  actionSecondaryLeft?: string;
  actionSecondaryTop?: string;
  actionPrimaryLeft?: string;
  actionPrimaryTop?: string;
};

function ActionSecondary({ sourceIds, actionSecondaryLeft, actionSecondaryTop }: ActionProps) {
  return (
      <div className={styles.actionSecondary} data-source-id={sourceIds[0]} style={{ "--override-actionSecondaryLeft": actionSecondaryLeft, "--override-actionSecondaryTop": actionSecondaryTop } as CSSProperties}>
        <div aria-hidden="true" className={styles.actionSecondaryInset} />
        <p className={styles.actionLabel} data-source-id={sourceIds[1]}>
          <span className={boardStyles.baselineText}>{"View capabilities"}</span>
        </p>
      </div>
  );
}

function ActionPrimary({ sourceIds, actionPrimaryLeft, actionPrimaryTop }: ActionProps) {
  return (
      <div className={styles.actionPrimary} data-source-id={sourceIds[0]} style={{ "--override-actionPrimaryLeft": actionPrimaryLeft, "--override-actionPrimaryTop": actionPrimaryTop } as CSSProperties}>
        <p className={styles.actionLabel2} data-source-id={sourceIds[1]}>
          <span className={boardStyles.baselineText}>{"Explore platform"}</span>
        </p>
      </div>
  );
}

export function Action(props: ActionProps) {
  if (props.variant["Tone"] === "Secondary") return <ActionSecondary {...props} />;
  if (props.variant["Tone"] === "Primary") return <ActionPrimary {...props} />;
  return null;
}
