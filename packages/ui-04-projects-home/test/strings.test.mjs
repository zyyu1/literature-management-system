import assert from 'node:assert/strict';
import test from 'node:test';
import { en, zhCN, pickLanguage, rememberLanguage } from '../web/page-strings.mjs';

test('U4-06 zh-CN and English strings have exact parity and glossary terms', () => {
  assert.deepEqual(Object.keys(en), Object.keys(zhCN));
  assert.ok(Object.isFrozen(en) && Object.isFrozen(zhCN));
  for (const key of Object.keys(en)) {
    assert.equal(typeof en[key], typeof zhCN[key], key);
    if (typeof zhCN[key] === 'string') {
      assert.ok(en[key].length > 0, key);
      assert.match(zhCN[key], /\p{Script=Han}/u, key);
    }
  }
  assert.equal(zhCN.toRead, '未读');
  assert.equal(zhCN.reading, '在读');
  assert.equal(zhCN.read, '已读');
  assert.equal(zhCN.noPapers, '暂无文献');
  assert.equal(zhCN.stale, '项目已在别处更改，请刷新后重试');
  assert.equal(zhCN.count({ shown: 3, total: 8 }), '显示 3 / 共 8 个项目');
});

test('U4-06 Chinese is the safe default and language uses lms.ui.lang persistence', () => {
  assert.equal(pickLanguage(null), 'zh-CN');
  assert.equal(pickLanguage('en'), 'en');
  assert.equal(pickLanguage('fr'), 'zh-CN');
  assert.equal(pickLanguage(() => { throw new Error('denied'); }), 'zh-CN');
  const writes = [];
  assert.equal(rememberLanguage(() => ({ setItem: (...args) => writes.push(args) }), 'en'), 'en');
  assert.deepEqual(writes, [['lms.ui.lang', 'en']]);
  assert.equal(rememberLanguage(() => { throw new Error('denied'); }, 'en'), 'zh-CN');
});
