import type { CSSProperties, ReactNode } from 'react';
import styles from './ProjectCard.module.css';
import boardStyles from '../../styles/responsive-board.module.css';

export type ProjectCardProps = {
  sourceIds: readonly string[];
  projectCardGridColumn?: string;
  projectCardGridRow?: string;
  projectCardMinWidth?: string;
  projectCardMinHeight?: string;
  projectCardJustifySelf?: string;
  projectCardAlignSelf?: string;
  projectPhotographHeight?: string;
  projectPhotograph?: string | null;
  projectBadge?: ReactNode;
  projectTitle?: string;
  projectDetail?: string;
};

export function ProjectCard({ sourceIds, projectCardGridColumn, projectCardGridRow, projectCardMinWidth, projectCardMinHeight, projectCardJustifySelf, projectCardAlignSelf, projectPhotographHeight, projectPhotograph, projectBadge, projectTitle, projectDetail }: ProjectCardProps) {
  return (
      <div className={styles.projectCard} data-source-id={sourceIds[0]} style={{ "--override-projectCardGridColumn": projectCardGridColumn, "--override-projectCardGridRow": projectCardGridRow, "--override-projectCardMinWidth": projectCardMinWidth, "--override-projectCardMinHeight": projectCardMinHeight, "--override-projectCardJustifySelf": projectCardJustifySelf, "--override-projectCardAlignSelf": projectCardAlignSelf } as CSSProperties}>
        <div className={styles.projectPhotograph} data-source-id={sourceIds[1]} style={{ "--override-projectPhotographHeight": projectPhotographHeight } as CSSProperties}>
          {projectPhotograph && <img alt="" className={boardStyles.imageFill} src={projectPhotograph} />}
        </div>
        <div className={styles.projectCaptionBlock} data-source-id={sourceIds[2]}>
          {projectBadge}
          <p className={styles.projectTitle} data-source-id={sourceIds[4]}>
            <span className={boardStyles.baselineText}>{projectTitle ?? "Ridge Residence"}</span>
          </p>
          <p className={styles.projectDetail} data-source-id={sourceIds[5]}>
            <span className={boardStyles.baselineText}>{projectDetail ?? "01 / LANDSCAPE + RESIDENTIAL"}</span>
          </p>
        </div>
      </div>
  );
}
