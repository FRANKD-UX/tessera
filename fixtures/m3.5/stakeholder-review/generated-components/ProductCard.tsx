import type { CSSProperties, ReactNode } from 'react';
import styles from './ProductCard.module.css';
import boardStyles from '../../styles/board-forma-objects-for-living-f3c2a094-4f78-8023-8009-26b084c7df00.module.css';

export type ProductCardProps = {
  sourceIds: readonly string[];
  productCardLeft?: string;
  productCardTop?: string;
  productImage?: string | null;
  badge?: ReactNode;
  productName?: string;
  materialColor?: string;
  materialDisplay?: string;
  material?: string;
  price?: string;
};

export function ProductCard({ sourceIds, productCardLeft, productCardTop, productImage, badge, productName, materialColor, materialDisplay, material, price }: ProductCardProps) {
  return (
      <div className={styles.productCard} data-source-id={sourceIds[0]} style={{ "--override-productCardLeft": productCardLeft, "--override-productCardTop": productCardTop } as CSSProperties}>
        <div className={styles.productImage} data-source-id={sourceIds[1]}>
          {productImage && <img alt="" className={boardStyles.imageFill} src={productImage} />}
        </div>
        {badge}
        <p className={styles.productName} data-source-id={sourceIds[3]}>
          <span className={boardStyles.baselineText}>{productName ?? "Oak Lounge Chair"}</span>
        </p>
        <p className={styles.material} data-source-id={sourceIds[4]} style={{ "--override-materialColor": materialColor, "--override-materialDisplay": materialDisplay } as CSSProperties}>
          <span className={boardStyles.baselineText}>{material ?? "SMOKED OAK"}</span>
        </p>
        <p className={styles.price} data-source-id={sourceIds[5]}>
          <span className={boardStyles.baselineText}>{price ?? "$480"}</span>
        </p>
      </div>
  );
}
