// nav.js – ren Bakåt-logik (samma mönster som Task buddy). Ingen DOM och ingen lagring: testas i Node (tools/tests/nav.node.mjs).
// Lager, översta först: bekräftelse/underlager (sheet2), rapporten (report), lagret i vyn (sheet), Nytt spel (wiz).

export function topLayer(S) {
  if (S.sheet2) return 'sheet2';
  if (S.report) return 'report';
  if (S.sheet) return 'sheet';
  if (S.wiz) return 'wiz';
  return null;
}
export const layerDepth = (S) => (S.sheet2 ? 1 : 0) + (S.report ? 1 : 0) + (S.sheet ? 1 : 0) + (S.wiz ? 1 : 0);
// Stänger det översta lagret. Returnerar true om något stängdes.
export function closeTop(S) {
  const l = topLayer(S);
  if (l === 'sheet2') S.sheet2 = null;
  else if (l === 'report') S.report = null;
  else if (l === 'sheet') S.sheet = null;
  else if (l === 'wiz') S.wiz = null;
  return l !== null;
}
