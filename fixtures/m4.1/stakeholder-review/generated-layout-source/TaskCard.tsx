import type { CSSProperties, ReactNode } from 'react';
import styles from './TaskCard.module.css';
import boardStyles from '../../styles/board-atlas-project-operations-54fcf2ad-ec1f-8073-8009-278bfaf7cee9.module.css';

export type TaskCardProps = {
  sourceIds: readonly string[];
  taskCardFlex?: string;
  taskCardMinWidth?: string;
  taskCardAlignSelf?: string;
  taskTitle?: string;
  taskStatus?: ReactNode;
  taskDescription?: ReactNode;
};

export function TaskCard({ sourceIds, taskCardFlex, taskCardMinWidth, taskCardAlignSelf, taskTitle, taskStatus, taskDescription }: TaskCardProps) {
  return (
      <div className={styles.taskCard} data-source-id={sourceIds[0]} style={{ "--override-taskCardFlex": taskCardFlex, "--override-taskCardMinWidth": taskCardMinWidth, "--override-taskCardAlignSelf": taskCardAlignSelf } as CSSProperties}>
        <div className={styles.taskHeadingRow} data-source-id={sourceIds[1]}>
          <p className={styles.taskTitle} data-source-id={sourceIds[2]}>
            <span className={boardStyles.baselineText}>{taskTitle ?? "Update sprint milestones"}</span>
          </p>
          {taskStatus}
        </div>
        {taskDescription}
      </div>
  );
}
