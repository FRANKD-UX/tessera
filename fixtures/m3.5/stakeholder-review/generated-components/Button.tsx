import type { CSSProperties } from 'react';
import styles from './Button.module.css';
import boardStyles from '../../styles/board-forma-objects-for-living-f3c2a094-4f78-8023-8009-26b084c7df00.module.css';

export type ButtonProps = {
  sourceIds: readonly string[];
  variant: { "Tone": "Primary" } | { "Tone": "Secondary" } | { "Tone": "Outline" };
  buttonPrimaryLeft?: string;
  buttonPrimaryTop?: string;
  buttonSecondaryLeft?: string;
  buttonSecondaryTop?: string;
  buttonOutlineLeft?: string;
  buttonOutlineTop?: string;
};

function ButtonPrimary({ sourceIds, buttonPrimaryLeft, buttonPrimaryTop }: ButtonProps) {
  return (
      <div className={styles.buttonPrimary} data-source-id={sourceIds[0]} style={{ "--override-buttonPrimaryLeft": buttonPrimaryLeft, "--override-buttonPrimaryTop": buttonPrimaryTop } as CSSProperties}>
        <p className={styles.label} data-source-id={sourceIds[1]}>
          <span className={boardStyles.baselineText}>{"Explore collection"}</span>
        </p>
      </div>
  );
}

function ButtonSecondary({ sourceIds, buttonSecondaryLeft, buttonSecondaryTop }: ButtonProps) {
  return (
      <div className={styles.buttonSecondary} data-source-id={sourceIds[0]} style={{ "--override-buttonSecondaryLeft": buttonSecondaryLeft, "--override-buttonSecondaryTop": buttonSecondaryTop } as CSSProperties}>
        <p className={styles.label2} data-source-id={sourceIds[1]}>
          <span className={boardStyles.baselineText}>{"See materials"}</span>
        </p>
      </div>
  );
}

function ButtonOutline({ sourceIds, buttonOutlineLeft, buttonOutlineTop }: ButtonProps) {
  return (
      <div className={styles.buttonOutline} data-source-id={sourceIds[0]} style={{ "--override-buttonOutlineLeft": buttonOutlineLeft, "--override-buttonOutlineTop": buttonOutlineTop } as CSSProperties}>
        <div aria-hidden="true" className={styles.buttonOutlineInset} />
        <p className={styles.label3} data-source-id={sourceIds[1]}>
          <span className={boardStyles.baselineText}>{"View all objects"}</span>
        </p>
      </div>
  );
}

export function Button(props: ButtonProps) {
  if (props.variant["Tone"] === "Primary") return <ButtonPrimary {...props} />;
  if (props.variant["Tone"] === "Secondary") return <ButtonSecondary {...props} />;
  if (props.variant["Tone"] === "Outline") return <ButtonOutline {...props} />;
  return null;
}
