#!/usr/bin/env node
/**
 * 番茄小说官方五层自查 · 第1层自动化文本与排版初筛脚本（零外部依赖）
 *
 * 用法：
 *   node fanqie-lint.mjs <文件或目录> [--opening] [--short] [--json]
 *
 * 参数说明：
 *   --opening  启用开篇（前1-3章）专项检测（如编年史开头、科普糊脸、超长环境铺垫）
 *   --short    启用短故事专项检测（如字数<3000、大纲体小标题预警）
 *   --json     以 JSON 格式输出，便于审稿代理逐条引用
 */

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const flags = new Set(args.filter(a => a.startsWith('--')));
const targets = args.filter(a => !a.startsWith('--'));

if (targets.length === 0) {
  console.error('用法: node fanqie-lint.mjs <文件或目录> [--opening] [--short] [--json]');
  process.exit(1);
}

const isOpening = flags.has('--opening');
const isShort = flags.has('--short');
const isJson = flags.has('--json');

/** 收集待检 Markdown/TXT 文件 */
function collectFiles(targetPath) {
  const abs = path.resolve(targetPath);
  if (!fs.existsSync(abs)) {
    throw new Error(`路径不存在: ${abs}`);
  }
  const stat = fs.statSync(abs);
  if (stat.isFile()) return [abs];
  const list = [];
  for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
    const full = path.join(abs, entry.name);
    if (entry.isDirectory()) {
      list.push(...collectFiles(full));
    } else if (/\.(md|txt)$/i.test(entry.name)) {
      list.push(full);
    }
  }
  return list.sort();
}

/** 计算纯中文与有效字符数 */
function countChars(text) {
  return text.replace(/\s+/g, '').length;
}

/** 切分句子用于句长分析 */
function splitSentences(para) {
  return para
    .split(/[。！？!?…]+/)
    .map(s => s.trim())
    .filter(Boolean);
}

/** 判断段落是否属于系统面板/弹幕/豁免块 */
function isExemptLine(line) {
  const t = line.trim();
  if (!t) return true;
  if (/^(#|```|>|\||---|===)/.test(t)) return true;
  if (/^【[^】]{1,12}】/.test(t) || /^\[[^\]]{1,12}\]/.test(t)) return true;
  return false;
}

/** 对单个文本执行番茄官方第1层 + 开篇/短故事初筛 */
function lintText(filePath, rawText) {
  const lines = rawText.replace(/\r\n/g, '\n').split('\n');
  const findings = [];

  const pushFinding = (level, ruleId, title, lineNo, sample, advice) => {
    findings.push({
      level,
      ruleId,
      title,
      line: lineNo,
      sample: (sample || '').trim().slice(0, 40),
      advice,
    });
  };

  // 提取非空正文行（跳过 Markdown 标题行）
  const bodyLines = [];
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (!t || /^#{1,6}\s/.test(t) || /^---+$/.test(t)) continue;
    bodyLines.push({ lineNo: i + 1, text: t, exempt: isExemptLine(t) });
  }

  const fullBodyText = bodyLines.map(x => x.text).join('\n');
  const totalChars = countChars(fullBodyText);

  // 统计指标
  const metrics = {
    totalChars,
    paragraphCount: bodyLines.length,
    dashCount: 0,
    longSentence30: 0,
    longSentence50: 0,
    notButCount: 0,
    coincidenceCount: 0,
    emotionAdverbCount: 0,
    pronounRiskParas: 0,
  };

  // --- P0 检测：乱码/拼音替字/非常规装饰符/乱分章/引号失衡 ---
  const decoRe = /[△▲★☆♥♡♛√✓✦✧❀✿❖]/;
  const pinyinMixRe = /[\u4e00-\u9fa5][a-z]{2,10}(?:[\u4e00-\u9fa5]|[，。！？、；：（）【】△★♥]|$)/;
  const whitelistEnRe = /(?:https?:|www\.|\b(?:VIP|CEO|ICU|DNA|APP|PPT|AI|PK|CP|OP|KO|MVP|NPC|BOSS|BGM|PDF|TXT|KTV|ATM|GDP|UFO)\b|[A-Z]{2,}|[a-zA-Z]+\d)/;
  const badAsciiPunctRe = /[“”「」『』]/;

  for (const item of bodyLines) {
    const { lineNo, text, exempt } = item;

    if (decoRe.test(text)) {
      pushFinding('P0', 'T01_DECOR_SYMBOL', '非常规装饰符号', lineNo, text, '删除装饰符号，统一使用标准全角中文标点');
    }

    if (!exempt && pinyinMixRe.test(text) && !whitelistEnRe.test(text)) {
      pushFinding('P0', 'T02_PINYIN_TYPO', '疑似夹杂拼音替字或乱码字母', lineNo, text, '核对并替换为正确汉字');
    }

    // 引号不成对（仅查中文双引号）
    const leftQ = (text.match(/“/g) || []).length;
    const rightQ = (text.match(/”/g) || []).length;
    if (!exempt && leftQ !== rightQ) {
      pushFinding('P0', 'T03_UNBALANCED_QUOTE', '中文双引号不成对/疑似漏引号或乱分行', lineNo, text, '补齐对话引号，确保换人必换段、句中不乱换行');
    }

    // 句中疑似乱换行：非豁免正文段尾既非终止标点也非引号/括号
    if (!exempt && text.length >= 6 && !/[。！？!?……”’）】」』：:]$/.test(text)) {
      pushFinding('P0', 'T04_BROKEN_LINE', '段尾缺终止标点（疑似句中乱换行或乱分章）', lineNo, text, '检查是否误按回车拆断句子或人名');
    }

    // 统计破折号
    const dashes = (text.match(/——/g) || []).length;
    metrics.dashCount += dashes;
    if (dashes >= 2) {
      pushFinding('P2', 'T05_DASH_DENSE', '单段破折号密集', lineNo, text, '破折号仅用于补充说明/语气突转，常规停顿改逗句号');
    }

    // 统计长句与连续长句
    if (!exempt) {
      const sents = splitSentences(text);
      let consecLong = 0;
      for (const s of sents) {
        const len = countChars(s);
        if (len > 30) {
          metrics.longSentence30++;
          consecLong++;
        } else {
          consecLong = 0;
        }
        if (len > 50) {
          metrics.longSentence50++;
          pushFinding('P2', 'T06_SENTENCE_OVER_50', `超长句（${len}字 > 50字）`, lineNo, s, '按动作/视线/情绪变化拆分短句，防读者划走');
        }
        if (consecLong === 3) {
          pushFinding('P2', 'T07_CONSECUTIVE_LONG', '连续3句以上超过30字长句', lineNo, s, '长短句交错，拆短高潮与动作句');
        }
      }
    }

    // 单段超长块（移动端刷屏压迫）
    if (!exempt && countChars(text) > 180) {
      pushFinding('P2', 'T08_WALL_OF_TEXT', `段落过长（${countChars(text)}字）`, lineNo, text, '按“情绪/画面/换人/重点”分段四法则拆分');
    }

    // 单段多“他/她”指代高危
    if (!exempt) {
      const heCount = (text.match(/他/g) || []).length;
      const sheCount = (text.match(/她/g) || []).length;
      if (heCount >= 3 || sheCount >= 3) {
        metrics.pronounRiskParas++;
        pushFinding('P2', 'T09_PRONOUN_AMBIGUOUS', `单段“他/她”高频（他${heCount}/她${sheCount}），疑似指代混淆`, lineNo, text, '用人名、“对方”或身份标签替换');
      }
    }

    // 模板化关联词：“不是…而是…”
    if (/不是[^。！？]{1,20}而是/.test(text)) {
      metrics.notButCount++;
      pushFinding('P2', 'T10_NOT_BUT_TEMPLATE', '模板化关联句式“不是……而是……”', lineNo, text, '削减工整逻辑关联词，改为自然直述或具体动作');
    }

    // 情绪副词硬贴标签
    const emoMatch = text.match(/(?:冷笑道|怒道|大怒道|惊道|大惊道|伤心道|委屈道|娇嗔道|淡淡道|讥讽道|咬牙切齿道|得意道)/g);
    if (emoMatch) {
      metrics.emotionAdverbCount += emoMatch.length;
      pushFinding('P2', 'T11_EMOTION_TAG', `对话情绪副词标签（${emoMatch.join('/')}）`, lineNo, text, '删情绪副词，改用具体微动作、神态或物品声响呈现');
    }

    // 流水账顺序起头
    if (/^(?:接着|然后|后来|紧接着|随后)[，,]/.test(text)) {
      pushFinding('P2', 'T12_WATER_CONNECTOR', '疑似流水账顺序起头（接着/然后/后来）', lineNo, text, '删顺序连接词，直接切动作或用时间锚点跳接');
    }

    // 设定科普糊脸句式
    if (/(?:在这个世界上|这片大陆|所谓[^，。]{1,10}(?:就是|是指)|众所周知)/.test(text)) {
      pushFinding(isOpening ? 'P1' : 'P2', 'T13_INFO_DUMP', '疑似设定科普糊脸句式', lineNo, text, '遵循“用到才讲”，将设定拆入行动、冲突或自然对话');
    }

    // 巧合推进词计数（用于汇总预警“巧合推主线”）
    const coinMatch = text.match(/(?:恰好|碰巧|正巧|恰巧|巧合的是|好巧不巧|竟刚好)/g);
    if (coinMatch) {
      metrics.coincidenceCount += coinMatch.length;
    }
  }

  // --- 全局/结构性检测 ---

  // 1. 章首天气预报式开头
  if (bodyLines.length > 0) {
    const first = bodyLines[0];
    if (/^(?:清晨|次日清晨|第二天一早|阳光透过|微风拂过|夜色如水|天色渐晚|窗外)/.test(first.text)) {
      pushFinding('P2', 'S01_WEATHER_OPENING', '章首疑似“天气预报式”模板开头', first.lineNo, first.text, '删静止写景，直接切入动作、声响或冲突现场');
    }
  }

  // 2. 章尾无意义哲理升华 & 乱分章检测
  if (bodyLines.length > 0) {
    const last = bodyLines[bodyLines.length - 1];
    if (!/[。！？!?……”’）】」』]$/.test(last.text)) {
      pushFinding('P0', 'S02_BROKEN_CHAPTER_END', '章尾句子未闭合（疑似乱分章）', last.lineNo, last.text, '严禁句中截断分章，须卡在完整情节/悬念节点');
    }
    const tailText = bodyLines.slice(-2).map(x => x.text).join(' ');
    if (/(?:人生就是|命运的齿轮|这世间|强者的道路|真正的强大|一切才刚刚开始|无人知晓的是|他万万没想到)/.test(tailText)) {
      pushFinding('P1', 'S03_PREACHY_ENDING', '章尾疑似哲理升华或上帝视角剧透句', last.lineNo, last.text, '删哲理升华与旁白剧透，改为具体动作细节+下一章悬念钩子');
    }
  }

  // 3. 连续无动作极短对话堆砌（连续 >= 5 行纯引号短句）
  let shortDlgStreak = 0;
  for (const item of bodyLines) {
    const isPureShortDlg = /^“[^”]{1,28}”$/.test(item.text);
    if (isPureShortDlg) {
      shortDlgStreak++;
      if (shortDlgStreak === 5) {
        pushFinding('P2', 'S04_SHORT_DIALOGUE_STACK', '连续5行以上无动作神态的极短对话堆砌', item.lineNo, item.text, '长短结合，穿插微动作/神态/场景反应（短信弹幕场景可豁免）');
      }
    } else {
      shortDlgStreak = 0;
    }
  }

  // 4. 阶梯式假排版（连续 >= 6 行非对话且每行 <= 10 字）
  let microStreak = 0;
  for (const item of bodyLines) {
    const isMicroNarrative = !item.exempt && !badAsciiPunctRe.test(item.text) && countChars(item.text) <= 10;
    if (isMicroNarrative) {
      microStreak++;
      if (microStreak === 6) {
        pushFinding('P2', 'S05_STAIRCASE_LAYOUT', '连续6行以上超短叙述段（疑似阶梯式假排版）', item.lineNo, item.text, '合并无新增信息碎段，遵循分段四法则');
      }
    } else {
      microStreak = 0;
    }
  }

  // 5. 全文破折号/“不是而是”密度超标汇总
  if (totalChars > 0) {
    const dashPerK = (metrics.dashCount / totalChars) * 1000;
    if (metrics.dashCount >= 3 && dashPerK > 2.5) {
      pushFinding('P2', 'S06_DASH_OVERALL', `全文破折号偏多（共${metrics.dashCount}次，${dashPerK.toFixed(1)}/千字）`, 0, '', '网文移动端建议严格压减破折号频率');
    }
    if (metrics.notButCount >= 3) {
      pushFinding('P2', 'S07_NOT_BUT_OVERALL', `单章“不是…而是…”重复${metrics.notButCount}次`, 0, '', '改写重复模板句式，提升文风自然度');
    }
    if (metrics.coincidenceCount >= 3) {
      pushFinding('P2', 'S09_COINCIDENCE_DENSE', `单章高频出现“恰好/碰巧”等巧合词（共${metrics.coincidenceCount}次）`, 0, '', '核查是否靠巧合推动关键剧情：巧合宜用来制造麻烦，脱困与机缘须改为前文铺垫或主动谋划');
    }
  }

  // 6. 短故事字数预警
  if (isShort && totalChars < 3000) {
    pushFinding('P1', 'S08_SHORT_UNDER_3000', `短故事正文字数偏短（${totalChars}字 < 3000字）`, 0, '', '番茄官方建议短故事≥3000字，请补强现场交锋与反转而非注水');
  }

  const summary = {
    P0: findings.filter(f => f.level === 'P0').length,
    P1: findings.filter(f => f.level === 'P1').length,
    P2: findings.filter(f => f.level === 'P2').length,
  };

  return { file: filePath, metrics, summary, findings };
}

// 执行检测
const files = targets.flatMap(collectFiles);
const results = files.map(f => lintText(f, fs.readFileSync(f, 'utf8')));

if (isJson) {
  console.log(JSON.stringify(results, null, 2));
} else {
  for (const r of results) {
    const verdict = r.summary.P0 > 0 ? '阻断发布（含P0红线）' : r.summary.P1 >= 3 ? '建议修改后发（含多项P1）' : '初筛可进入人工语义审稿';
    console.log(`\n=== 番茄官方初筛报告: ${path.basename(r.file)} ===`);
    console.log(`字数: ${r.metrics.totalChars} | 段落: ${r.metrics.paragraphCount} | 破折号: ${r.metrics.dashCount} | >30字句: ${r.metrics.longSentence30} | >50字句: ${r.metrics.longSentence50}`);
    console.log(`命中统计: P0=${r.summary.P0}, P1=${r.summary.P1}, P2=${r.summary.P2} | 结论: ${verdict}`);
    for (const lv of ['P0', 'P1', 'P2']) {
      const list = r.findings.filter(x => x.level === lv);
      if (list.length === 0) continue;
      console.log(`\n[${lv}] (${list.length}项)`);
      for (const it of list.slice(0, 15)) {
        const loc = it.line > 0 ? `L${it.line}` : '全文';
        console.log(`  - (${loc}) ${it.title}${it.sample ? ` | 「${it.sample}」` : ''}`);
        console.log(`    建议: ${it.advice}`);
      }
      if (list.length > 15) {
        console.log(`  ... 其余 ${list.length - 15} 项省略，可加 --json 查看全部`);
      }
    }
  }
}
