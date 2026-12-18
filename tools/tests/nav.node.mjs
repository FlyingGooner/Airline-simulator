// Node-tester (node:test) för nav.js – ren Bakåt-logik.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { topLayer, layerDepth, closeTop } from '../../nav.js';

test('bakåt: bekräftelse överst, sedan rapporten, lagret och Nytt spel', () => {
  assert.equal(topLayer({ sheet2: { k: 'sellq' }, report: {}, sheet: { k: 'plane' }, wiz: {} }), 'sheet2');
  assert.equal(topLayer({ report: {}, sheet: { k: 'plane' } }), 'report');
  assert.equal(topLayer({ sheet: { k: 'plane' }, wiz: {} }), 'sheet');
  assert.equal(topLayer({ wiz: {} }), 'wiz');
  assert.equal(topLayer({}), null);
});
test('bakåt: ett lager i taget, sedan inget mer', () => {
  const S = { sheet2: { k: 'rcloseq' }, sheet: { k: 'route' }, report: null, wiz: null };
  assert.equal(layerDepth(S), 2);
  assert.equal(closeTop(S), true); assert.equal(S.sheet2, null); assert.ok(S.sheet);
  assert.equal(closeTop(S), true); assert.equal(S.sheet, null);
  assert.equal(closeTop(S), false, 'dubbeltryck på Bakåt stänger inget mer');
  assert.equal(layerDepth(S), 0);
});
