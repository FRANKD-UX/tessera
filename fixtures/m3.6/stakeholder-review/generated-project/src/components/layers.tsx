import { useId } from 'react';
import styles from '../styles/board-vertex-terrain-intelligence-3e57308a-ba48-8002-8009-277f3953441c.module.css';
import { TextFlow } from './TextFlow';
import { Navigation } from './Navigation/Navigation';
import { FeatureCard } from './FeatureCard/FeatureCard';
import { PricingCard } from './PricingCard/PricingCard';
import { Action } from './Action/Action';
import { StatusBadge } from './StatusBadge/StatusBadge';

export function Layer1() {
  const paintId = useId();
  return (
    <div className={styles.layer1} data-source-id="node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:b4b7edf7-1dfa-8048-8009-27801a5af9cc">
      <svg aria-hidden="true" className={styles.surfacePaint} viewBox="0 0 530.0000190734863 307.99999237060547"><defs><radialGradient id={paintId + '-0'} gradientUnits="userSpaceOnUse" cx={0} cy={0} r={169.6359441266503} gradientTransform="translate(360.4000129699707 141.67999649047852) rotate(141.32753032851784) scale(0.8775974559188807 1)"><stop offset={0} stopColor="rgba(69, 135, 191, 0.72)" /><stop offset={1} stopColor="rgba(69, 135, 191, 0)" /></radialGradient><linearGradient id={paintId + '-1'} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={530.0000190734863} y2={255.63999366760254}><stop offset={0} stopColor="#253956" /><stop offset={1} stopColor="#12223d" /></linearGradient></defs><rect width={530.0000190734863} height={307.99999237060547} fill={'url(#' + paintId + '-1' + ')'} fillOpacity={1} /><rect width={530.0000190734863} height={307.99999237060547} fill={'url(#' + paintId + '-0' + ')'} fillOpacity={1} /></svg>
    </div>
  );
}

export function Layer2() {
  return (
    <div className={styles.layer2} data-source-id="node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:b4b7edf7-1dfa-8048-8009-27801a6b412a">
      <img className={styles.imageFill} alt="" src={new URL('../assets/image-d33c8b28712e543ba7e4b5cefb9a0817a3afda8a56f8b23b2c090afa29c53fb7.jpg', import.meta.url).href} />
    </div>
  );
}

export function Layer3() {
  return (
    <div className={styles.layer3} data-source-id="node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:b4b7edf7-1dfa-8048-8009-27801a78884e">
    </div>
  );
}

export function Layer4() {
  return (
    <div className={styles.layer4} data-source-id="node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:b4b7edf7-1dfa-8048-8009-27801a85c9b2">
      <div aria-hidden="true" className={styles.layer4Inset} />
    </div>
  );
}

export function Layer5() {
  return (
    <p className={styles.layer5} data-source-id="node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:b4b7edf7-1dfa-8048-8009-27801a94de84">
      <span className={styles.baselineText}>{"ELEVATION SCAN  /  SECTOR 07"}</span>
    </p>
  );
}

export function Layer7() {
  return (
    <div className={styles.layer7} data-source-id="node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:b4b7edf7-1dfa-8048-8009-27801aa9034d">
    </div>
  );
}

export function Layer8() {
  return (
    <div className={styles.layer8} data-source-id="node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:b4b7edf7-1dfa-8048-8009-27801ab51c07">
    </div>
  );
}

export function Layer9() {
  return (
    <div className={styles.layer9} data-source-id="node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:b4b7edf7-1dfa-8048-8009-27801ac1cd46">
      <svg aria-hidden="true" className={styles.vectorPaint} viewBox="0 0 54 14"><path d={"M1040,333L1049,332L1056,325L1064,333L1072,327L1083,329L1094,323L1094,327L1083,333L1072,331L1064,337L1056,329L1049,336L1040,337Z"} transform="translate(-1040 -323)" fill="#acf9e8" /></svg>
    </div>
  );
}

export function Layer6() {
  return (
    <div className={styles.layer6} data-source-id="node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:b4b7edf7-1dfa-8048-8009-27801acd88f6">
      <Layer7 />
      <Layer8 />
      <Layer9 />
    </div>
  );
}

export function Layer10() {
  return (
    <div className={styles.layer10} data-source-id="node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:b4b7edf7-1dfa-8048-8009-27801ad4852b">
      <svg aria-hidden="true" className={styles.vectorPaint} viewBox="0 0 31 24"><path d={"M49,31L56,31L64,47L73,31L80,31L67,55L61,55Z"} transform="translate(-49 -31)" fill="var(--tessera-semantic_dsignal)" /></svg>
    </div>
  );
}

export function Layer11() {
  return (
    <p className={styles.layer11} data-source-id="node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:b4b7edf7-1dfa-8048-8009-27801d46da73">
      <span className={styles.baselineText}>{"VERTEX"}</span>
    </p>
  );
}

export function Layer12() {
  return <Navigation sourceIds={["node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:b4b7edf7-1dfa-8048-8009-27801d839e7e","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:b4b7edf7-1dfa-8048-8009-27801d839e7f","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:b4b7edf7-1dfa-8048-8009-27801d839e80","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:b4b7edf7-1dfa-8048-8009-27801d83f594"]} navigationLeft={"650px"} navigationTop={"32px"} />;
}

export function Layer16() {
  return <Action variant={{ ["Tone"]: "Secondary" }} sourceIds={["node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:b4b7edf7-1dfa-8048-8009-27801da59279","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:b4b7edf7-1dfa-8048-8009-27801da5927a"]} actionSecondaryLeft={"978px"} actionSecondaryTop={"21px"} />;
}

export function Layer18() {
  return (
    <p className={styles.layer18} data-source-id="node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:b4b7edf7-1dfa-8048-8009-27801db1acb5">
      <span className={styles.baselineText}>{"THE GEOSPATIAL RISK PLATFORM"}</span>
    </p>
  );
}

export function Layer19() {
  return (
    <p className={styles.layer19} data-source-id="node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:b4b7edf7-1dfa-8048-8009-27801e1cd9ec">
      <span className={styles.baselineText}>{"The terrain"}</span>
    </p>
  );
}

export function Layer20() {
  return (
    <p className={styles.layer20} data-source-id="node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:b4b7edf7-1dfa-8048-8009-27801e6589cd">
      <span className={styles.baselineText}>{"behind the risk."}</span>
    </p>
  );
}

export function Layer21() {
  return (
    <div className={styles.layer21} data-source-id="node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:b4b7edf7-1dfa-8048-8009-27801eac52ac">
      <TextFlow className={styles.richFlow} baseline={17}><p className={styles.layer21Paragraph0}><span aria-hidden="true" data-text-baseline className={styles.baselineMarker} /><span className={styles.layer21Run0}>{"Bring terrain"}</span><span className={styles.layer21Run1}>{", climate data and risk models together."}</span></p>
      <p className={styles.layer21Paragraph1}><span className={styles.layer21Run2}>{"From the first scan to the investment decision."}</span></p></TextFlow>
    </div>
  );
}

export function Layer22() {
  return <Action variant={{ ["Tone"]: "Primary" }} sourceIds={["node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-27808cd95145","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-27808cd95146"]} actionPrimaryLeft={"49px"} actionPrimaryTop={"363px"} />;
}

export function Layer24() {
  return <Action variant={{ ["Tone"]: "Secondary" }} sourceIds={["node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-27808d10b84e","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-27808d10b84f"]} actionSecondaryLeft={"236px"} actionSecondaryTop={"363px"} />;
}

export function Layer26() {
  return (
    <p className={styles.layer26} data-source-id="node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-27808d2b2998">
      <span className={styles.baselineText}>{"01  /  INTELLIGENCE"}</span>
    </p>
  );
}

export function Layer27() {
  return (
    <p className={styles.layer27} data-source-id="node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-27808f3ac829">
      <span className={styles.baselineText}>{"Know the ground you stand on."}</span>
    </p>
  );
}

export function Layer28() {
  return (
    <div className={styles.layer28} data-source-id="node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-27808f8aa1a1">
      <svg aria-hidden="true" className={styles.vectorPaint} viewBox="0 0 72 24"><path d={"M1065,487L1080,486L1091,469L1101,484L1114,474L1137,466L1137,469L1114,477L1101,487L1091,473L1080,489L1065,490Z"} transform="translate(-1065 -466)" fill="var(--tessera-semantic_dsignal)" /></svg>
    </div>
  );
}

export function Layer31() {
  return <StatusBadge variant={{ ["Kind"]: "Live" }} sourceIds={["node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-27808fc3503f","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-27808fc35040"]} statusBadgeLiveLeft={"25px"} statusBadgeLiveTop={"24px"} />;
}

export function Layer29() {
  return <FeatureCard sourceIds={["node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-27808fc3503d","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-27808fc3503e","","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-27808fc45148","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-27808fc4a5f3"]} featureCardLeft={"48px"} featureCardTop={"525px"} terrainImage={new URL("../assets/image-16c3e47a0e159228fce168edf8d8bb958985650d98b620248055056148423088.jpg", import.meta.url).href} statusBadge={<Layer31 />} />;
}

export function Layer37() {
  return <StatusBadge variant={{ ["Kind"]: "Verified" }} sourceIds={["node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-27808fe79e41","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-27809007a163"]} statusBadgeVerifiedLeft={"25px"} statusBadgeVerifiedTop={"24px"} />;
}

export function Layer35() {
  return <FeatureCard sourceIds={["node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-27808fe79e3f","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-27808fe79e40","","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-27808fe8324c","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-27808fe87941"]} featureCardLeft={"424px"} featureCardTop={"525px"} terrainImage={new URL("../assets/image-59819a7da192c3ca33d0c76bd0c524d7dec90dbc4efd5e9ce06bb6a412584a76.jpg", import.meta.url).href} statusBadge={<Layer37 />} featureTitle={"Watershed models"} featureDetail={"Trace downstream dependencies."} />;
}

export function Layer43() {
  return <StatusBadge variant={{ ["Kind"]: "Live" }} sourceIds={["node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-2780901e0510","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-2780901e0511"]} statusBadgeLiveLeft={"25px"} statusBadgeLiveTop={"24px"} />;
}

export function Layer41() {
  return <FeatureCard sourceIds={["node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-2780901e050e","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-2780901e050f","","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-2780901e7715","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-2780901ea2f9"]} featureCardLeft={"800px"} featureCardTop={"525px"} terrainImage={new URL("../assets/image-16c3e47a0e159228fce168edf8d8bb958985650d98b620248055056148423088.jpg", import.meta.url).href} statusBadge={<Layer43 />} featureTitleColor={"var(--tessera-semantic_dsignal)"} featureTitle={"Portfolio monitoring"} featureDetail={"See shifts across every site."} />;
}

export function Layer47() {
  return (
    <p className={styles.layer47} data-source-id="node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-2780925b5649">
      <span className={styles.baselineText}>{"02  /  PRICING"}</span>
    </p>
  );
}

export function Layer48() {
  return (
    <p className={styles.layer48} data-source-id="node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-278092c69028">
      <span className={styles.baselineText}>{"From field teams to global portfolios."}</span>
    </p>
  );
}

export function Layer53() {
  return <Action variant={{ ["Tone"]: "Secondary" }} sourceIds={["node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-2780935db46c","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-2780935db46d"]} actionSecondaryLeft={"344px"} actionSecondaryTop={"87px"} />;
}

export function Layer49() {
  return <PricingCard sourceIds={["node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-2780935be42e","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-2780935be42f","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-2780935be430","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-2780935d6fd8",""]} pricingCardLeft={"48px"} pricingCardTop={"832px"} action={<Layer53 />} />;
}

export function Layer59() {
  return <Action variant={{ ["Tone"]: "Secondary" }} sourceIds={["node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-2780937f3dd3","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-2780937f3dd4"]} actionSecondaryLeft={"344px"} actionSecondaryTop={"87px"} />;
}

export function Layer55() {
  return <PricingCard sourceIds={["node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-2780937edc7b","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-2780937edc7c","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-2780937edc7d","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-2780937f3dd2",""]} pricingCardLeft={"612px"} pricingCardTop={"832px"} planTitle={"Enterprise"} planPrice={"Custom"} planDetail={"For organizations managing risk at scale."} action={<Layer59 />} />;
}

export function Layer61() {
  return (
    <div className={styles.layer61} data-source-id="node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-278093b6f120">
    </div>
  );
}

export function Layer62() {
  return (
    <p className={styles.layer62} data-source-id="node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-27809458751b">
      <span className={styles.baselineText}>{"VERTEX  /  TERRAIN INTELLIGENCE"}</span>
    </p>
  );
}

export function Layer63() {
  return <Navigation sourceIds={["node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-278094d1f1a5","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-278094d1f1a6","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-278094d1f1a7","node:034fec5f-a6df-812c-8009-277d6bea33ad:034fec5f-a6df-812c-8009-277d6bea33ae:28ad9f59-1b70-80f8-8009-278094d1f1a8"]} navigationLeft={"829px"} navigationTop={"1022px"} />;
}
