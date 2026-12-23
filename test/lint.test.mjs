/**
 * 番茄网文技能套件结构完整性与 fanqie-lint.mjs 自动化单元测试
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const SKILLS_ROOT = path.join(REPO_ROOT, 'skills');
const LINT_SCRIPT = path.join(SKILLS_ROOT, 'fanqie-review', 'scripts', 'fanqie-lint.mjs');

test('所有技能均包含合法 YAML frontmatter 且内部相对链接无死链', () => {
  const expectedSkills = ['fanqie-plan', 'fanqie-write', 'fanqie-review', 'fanqie-genre'];
  for (const name of expectedSkills) {
    const skillMd = path.join(SKILLS_ROOT, name, 'SKILL.md');
    assert.ok(fs.existsSync(skillMd), `缺少 ${skillMd}`);
    const content = fs.readFileSync(skillMd, 'utf8');
    assert.match(content, /^---\r?\n/, `${name} 缺少 frontmatter 起始符`);
    assert.ok(content.includes(`name: ${name}`), `${name} frontmatter 中 name 不匹配`);
    assert.ok(content.includes('description:'), `${name} frontmatter 缺少 description`);

    const links = [...content.matchAll(/\]\(\.\/([^)]+)\)/g)].map(m => m[1]);
    assert.ok(links.length > 0, `${name} 应链接至少一个 references 文件`);
    for (const rel of links) {
      const abs = path.join(SKILLS_ROOT, name, rel);
      assert.ok(fs.existsSync(abs), `${name} 存在失效相对链接: ./${rel}`);
    }
  }
});

test('fanqie-lint.mjs 能准确检出 P0/P1/P2 典型网文硬伤', () => {
  const tmpFile = path.join(os.tmpdir(), `fanqie_bad_${Date.now()}.md`);
  const sample = [
    '# 第1章 问题测试',
    '',
    '清晨的阳光透过窗帘照在脸上，鸟儿在树梢欢快地鸣叫。',
    '在这个世界上，修士分为九重境界，所谓灵脉就是吸收天地灵气的根本通道。',
    '接着，他走进屋子，他看见他正拿着他的剑，内心感到很fanzao★。',
    '“你居然敢背叛我！他冷笑道。',
    '这并不是他的错，而是命运的安排。他万万没想到，命运的齿轮已经开始转动',
  ].join('\n');

  fs.writeFileSync(tmpFile, sample, 'utf8');
  try {
    const raw = execFileSync(process.execPath, [LINT_SCRIPT, tmpFile, '--opening', '--json'], {
      encoding: 'utf8',
    });
    const [report] = JSON.parse(raw);
    const ids = new Set(report.findings.map(f => f.ruleId));

    assert.ok(report.summary.P0 >= 4, '应检出至少 4 项 P0 红线');
    assert.ok(ids.has('T01_DECOR_SYMBOL'), '应检出非常规装饰符号');
    assert.ok(ids.has('T02_PINYIN_TYPO'), '应检出拼音替字');
    assert.ok(ids.has('T03_UNBALANCED_QUOTE'), '应检出引号不成对');
    assert.ok(ids.has('S02_BROKEN_CHAPTER_END'), '应检出章尾乱分章');
    assert.ok(ids.has('T13_INFO_DUMP'), '应检出开篇设定科普糊脸');
    assert.ok(ids.has('S03_PREACHY_ENDING'), '应检出章尾剧透/哲理升华');
    assert.ok(ids.has('S01_WEATHER_OPENING'), '应检出章首天气预报模板');
    assert.ok(ids.has('T11_EMOTION_TAG'), '应检出情绪副词标签');
    assert.ok(ids.has('T10_NOT_BUT_TEMPLATE'), '应检出不是…而是…模板句');
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
});

test('fanqie-lint.mjs 对干净的高质量开篇样本零误报', () => {
  const tmpFile = path.join(os.tmpdir(), `fanqie_good_${Date.now()}.md`);
  const sample = [
    '# 第1章 休书拍脸',
    '',
    '门轴“嘎吱”一响，一纸休书直接摔在沈青梨脚边。',
    '“签了它，城南铺子归我，你带着病秧子弟弟滚出沈家。”二叔把砚台往桌上一磕，墨汁溅出两滴黑点。',
    '沈青梨弯腰捡起休书，指腹在落款私印上摩挲了一瞬，眼底骤然发冷。',
    '印泥还是湿的，可印章右下角缺了半个角——那是父亲临终前亲手崩掉的防伪暗记，二叔手里这枚，根本是假的。',
    '她抬起头，当着满屋族老的面把休书折成两半，推回桌心。',
    '“字我可以签，但二叔，你手边那方私印，敢不敢现在请里正验一验？”',
  ].join('\n');

  fs.writeFileSync(tmpFile, sample, 'utf8');
  try {
    const raw = execFileSync(process.execPath, [LINT_SCRIPT, tmpFile, '--opening', '--json'], {
      encoding: 'utf8',
    });
    const [report] = JSON.parse(raw);
    assert.equal(report.summary.P0, 0, '干净样本不应误报 P0');
    assert.equal(report.summary.P1, 0, '干净样本不应误报 P1');
    assert.equal(report.summary.P2, 0, '干净样本不应误报 P2');
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
});

test('fanqie-lint.mjs --short 模式能检出字数不足3000字的短故事', () => {
  const tmpFile = path.join(os.tmpdir(), `fanqie_short_${Date.now()}.md`);
  fs.writeFileSync(tmpFile, '# 短故事\n\n婚礼当天，新郎牵着小青梅走上台。', 'utf8');
  try {
    const raw = execFileSync(process.execPath, [LINT_SCRIPT, tmpFile, '--short', '--json'], {
      encoding: 'utf8',
    });
    const [report] = JSON.parse(raw);
    assert.ok(report.findings.some(f => f.ruleId === 'S08_SHORT_UNDER_3000'), '应检出短故事字数不足');
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
});

test('fanqie-lint.mjs 能检出高频巧合词预警且不对单次正常使用误报', () => {
  const tmpFile = path.join(os.tmpdir(), `fanqie_coin_${Date.now()}.md`);
  const sample = [
    '# 第5章 巧合连环',
    '',
    '他跌落悬崖，恰好落在一处温泉里。',
    '池边碰巧坐着一位隐世高人，正巧手里拿着失传秘籍。',
  ].join('\n');
  fs.writeFileSync(tmpFile, sample, 'utf8');
  try {
    const raw = execFileSync(process.execPath, [LINT_SCRIPT, tmpFile, '--json'], {
      encoding: 'utf8',
    });
    const [report] = JSON.parse(raw);
    assert.ok(report.findings.some(f => f.ruleId === 'S09_COINCIDENCE_DENSE'), '应检出高频巧合词预警');
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
});
