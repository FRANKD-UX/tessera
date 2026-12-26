import type { CSSProperties } from 'react';
import styles from './StudioAction.module.css';
import boardStyles from '../../styles/responsive-board.module.css';

export type StudioActionProps = {
  sourceIds: readonly string[];
  variant: { "Tone": "Solid" } | { "Tone": "Outline" };
  studioActionSolidFlex?: string;
  studioActionOutlineFlex?: string;
};

function StudioActionSolid({ sourceIds, studioActionSolidFlex }: StudioActionProps) {
  return (
      <div className={styles.studioActionSolid} data-source-id={sourceIds[0]} style={{ "--override-studioActionSolidFlex": studioActionSolidFlex } as CSSProperties}>
        <p className={styles.actionLabel} data-source-id={sourceIds[1]}>
          <span className={boardStyles.baselineText}>{"Explore projects"}</span>
        </p>
      </div>
  );
}

function StudioActionOutline({ sourceIds, studioActionOutlineFlex }: StudioActionProps) {
  return (
      <div className={styles.studioActionOutline} data-source-id={sourceIds[0]} style={{ "--override-studioActionOutlineFlex": studioActionOutlineFlex } as CSSProperties}>
        <div aria-hidden="true" className={styles.studioActionOutlineInset} />
        <p className={styles.actionLabel2} data-source-id={sourceIds[1]}>
          <span className={boardStyles.baselineText}>{"Studio enquiries"}</span>
        </p>
      </div>
  );
}

export function StudioAction(props: StudioActionProps) {
  if (props.variant["Tone"] === "Solid") return <StudioActionSolid {...props} />;
  if (props.variant["Tone"] === "Outline") return <StudioActionOutline {...props} />;
  return null;
}
