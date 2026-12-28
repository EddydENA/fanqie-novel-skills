# fanqie-novel-skills

一套面向中文网文（长篇连载、拉新爆款、短剧改编向与短故事）的 **AI 写作、长篇架构规划与五层质检审稿 Agent Skills 套件**。

遵循 Agent Skills 渐进式披露（Progressive Disclosure）规范设计，兼容 **Google Antigravity**、**Claude Code**、**Codex**、**Cursor** 等主流支持 `SKILL.md` 的 AI 编程与创作智能体。

---

## 核心特性

- **全周期 + 全品类覆盖**：覆盖男频/女频长篇、短故事及短剧漫剧改编全细分赛道，从开书立项、书壳包装、长篇大纲与追踪表，到黄金开篇与正文质感写作，再到投稿前五层审查与高效改文 SOP，形成完整闭环。
- **写改分离架构**：创作期专注正面技法、钩子嵌套与人物活人感；审稿期切换至严格质检标准，避免写作时被禁词清单束缚导致文风僵化。
- **渐进式按需加载**：每个技能的 `SKILL.md` 保持精简，详细方法论、表格模板与核验清单拆入 `references/` 按场景按需读取，显著节省上下文 Token。
- **自带零依赖本地质检脚本**：内置 `fanqie-lint.mjs`（纯 Node.js 原生模块，无需 `npm install`），一键扫描 P0/P1/P2 文本硬伤、排版异常与模板化表达。

---

## 技能总览

| 技能 | 定位 | 涵盖核心内容 |
| :--- | :--- | :--- |
| **`fanqie-plan`** | 选题立项、书壳包装与长篇架构 | 90% 成熟套路 + 10% 微创新与信息差校验、平台推荐验证期与多书名实验规划、书名 7 模板 / 简介 5 步 / 短故事 300 字导语、OKR 逐级拆解大纲、主线防散架与双线交织、黄金节奏点、副本爽点倒推与锁链嵌套、带代价升级体系、百万长篇四张核心追踪表（设定/人物/时间线/伏笔）、卡文排障 |
| **`fanqie-write`** | 黄金开篇、钩子嵌套与正文质感 | 前 300 字与黄金三章公式、五大期待感引擎、拉新向快节奏密度标尺、五类钩子与九连环嵌套、80%/120% 自然断章法则、主角五步成长弧光、反派/配角去工具人、“活人感”4 技巧与反差标签群像、代入感六技、场景/动作/情绪/句式与对白微观笔法、短故事规范 |
| **`fanqie-genre`** | 全细分品类与 IP 改编专精 | **男频十大长篇赛道**（玄幻/仙侠/都市/脑洞/新媒体/科幻科技树/末世/悬疑推理与惊悚游戏合规红线/历史/游戏轻小说）、**女频五大长篇板块**（古言/宫斗宅斗与代嫁代娶/现言/女频脑洞/职业文）、**短故事十大细分赛道**（含海外短故事收稿规范）、以及**短剧/漫剧 IP 改编评估、六大爆款公式与改编书名规范** |
| **`fanqie-review`** | 五层投稿前自查与高效改文 | 文本与排版 → 开篇专项 → 情节结构与冲突节奏（含空降外援/巧合推主线/支线喧宾夺主/伏笔缺失/冲突化解过易/节奏缺张弛/为虐而虐/悬念迟迟无进展八大雷点） → 人物 → 设定与战力五层全量审查（输出 **P0 红线阻断 / P1 必改 / P2 优化** 带引文清单）、高效改文四阶段 SOP、数据暴跌与中期崩文抢救、内置 `fanqie-lint.mjs` 本地自动化初筛 |

### 推荐协同工作流

```text
    细分赛道规则 & IP 改编约束插件 (fanqie-genre)
           │                    │               │
           ▼                    ▼               ▼
选题包装 & OKR大纲 ──▶ 黄金开篇 & 质感正文 ──▶ 脚本初筛 + 五层审稿改文
  (fanqie-plan)           (fanqie-write)          (fanqie-review)
                                                        │
                                                        ▼
                                      更新四张追踪表 → 推进下一章 / 阶段复盘
```

---

## 快速安装

### 方式一：使用 `npx skills` 一键安装（推荐）

```bash
npx skills add EddydENA/fanqie-novel-skills
```

### 方式二：手动复制到智能体技能目录

克隆本仓库后，将 `skills/` 下的四个目录（`fanqie-plan`、`fanqie-write`、`fanqie-genre`、`fanqie-review`）复制到你所用工具的技能目录：

```bash
git clone https://github.com/EddydENA/fanqie-novel-skills.git
```

- **全局安装（Antigravity / 通用 `.agents` 规范）**：复制到 `~/.agents/skills/`
- **项目级安装**：复制到当前小说工作区的 `.agents/skills/`
- **Claude Code**：复制到 `~/.claude/skills/` 或项目 `.claude/skills/`

---

## 本地自动化质检脚本用法

无需安装任何第三方依赖（需要 Node.js `>= 18.18.0`）：

```bash
# 检测单章或整个正文目录
node skills/fanqie-review/scripts/fanqie-lint.mjs path/to/chapter01.md

# 开启开篇（1–3章）专项检测
node skills/fanqie-review/scripts/fanqie-lint.mjs path/to/chapter01.md --opening

# 开启短故事（≥3000字）专项检测
node skills/fanqie-review/scripts/fanqie-lint.mjs path/to/short-story.md --short

# 输出结构化 JSON 供审稿代理消费
node skills/fanqie-review/scripts/fanqie-lint.mjs path/to/chapters/ --json
```

### 运行内置测试

```bash
npm test
```

---

## 仓库目录结构

```text
fanqie-novel-skills/
├── README.md
├── LICENSE
├── package.json
├── test/
│   └── lint.test.mjs
└── skills/
    ├── fanqie-plan/
    │   ├── SKILL.md
    │   └── references/
    │       ├── platform-and-packaging.md
    │       ├── outline-and-world.md
    │       └── tracking-templates.md
    ├── fanqie-write/
    │   ├── SKILL.md
    │   └── references/
    │       ├── opening-and-hooks.md
    │       ├── characters-and-prose.md
    │       └── genre-and-short-story.md
    ├── fanqie-genre/
    │   ├── SKILL.md
    │   └── references/
    │       ├── male-genres.md
    │       ├── female-genres.md
    │       ├── short-story-genres.md
    │       └── adaptation-playbook.md
    └── fanqie-review/
        ├── SKILL.md
        ├── references/
        │   ├── five-layer-checklist.md
        │   └── revision-sop.md
        └── scripts/
            └── fanqie-lint.mjs
```

---

## 免责声明与开源协议

- 本项目为面向中文网络文学创作流程整理的开源 AI 写作工程化技能与本地脚本，**与番茄小说网及其关联公司无任何官方隶属、授权或背书关系**；仓库中仅包含提炼重构后的方法论规则与原创代码，不包含任何第三方受版权保护的教程原文或作品内容。
- 本项目基于 [MIT License](./LICENSE) 开源，欢迎提 Issue、PR 与定制你自己的细分品类规则。
