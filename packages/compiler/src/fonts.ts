export const fontFile = 'sourcesanspro-regular.woff';

export const fontFaces = [
  { id: 'sourcesanspro', designFamily: 'sourcesanspro', family: 'Tessera Source Sans Pro', weight: 400, style: 'normal', file: fontFile, sha256: '9a614336f048c20ebea0c6a38d64fcfc6ef92249bb3f6c00842768a871125cf2', notice: 'ofl-sourcesanspro.txt' },
  { id: 'sourcesanspro', designFamily: 'sourcesanspro', family: 'Tessera Source Sans Pro', weight: 700, style: 'normal', file: 'sourcesanspro-bold.woff', sha256: '730d590a565d9535f85f95aaf9da0544c774c77e2460507498d7050af9063ad9', notice: 'ofl-sourcesanspro.txt' },
  { id: 'sourcesanspro', designFamily: 'sourcesanspro', family: 'Tessera Source Sans Pro', weight: 400, style: 'italic', file: 'sourcesanspro-italic.woff', sha256: 'c372f94dc07260e28c4a08fde540dda89aeb16a23772d02603222612b1163176', notice: 'ofl-sourcesanspro.txt' },
  { id: 'sourcesanspro', designFamily: 'sourcesanspro', family: 'Tessera Source Sans Pro', weight: 700, style: 'italic', file: 'sourcesanspro-bolditalic.woff', sha256: '0faad7d7bdff7966669399ae467b7e69354f836fa17a5b137d4a79c3a0fd32a5', notice: 'ofl-sourcesanspro.txt' },
  { id: 'gfont-work-sans', designFamily: 'work sans', family: 'Tessera Work Sans', weight: 400, style: 'normal', file: 'WorkSans-Regular.woff', sha256: '6f8cccb681883c31e065c7d32773821431c90499d8b6d957c441cd16c8959cf6', notice: 'ofl-worksans.txt' },
] as const;

export type FontFace = typeof fontFaces[number];

export function fontFace(font: { fontId: string; fontFamily: string; fontWeight: number; fontStyle: string }) {
  return fontFaces.find(face => face.designFamily === font.fontFamily.toLowerCase() &&
    (face.id === font.fontId || (face.id === 'gfont-work-sans' && font.fontId.startsWith('custom-'))) &&
    face.weight === font.fontWeight && face.style === font.fontStyle);
}
