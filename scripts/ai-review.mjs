#!/usr/bin/env node
/**
 * AI 代码审查引擎（智谱 GLM）
 *
 * 用法：
 *   node scripts/ai-review.mjs                      # 相对基线分支的全部改动（含未提交）
 *   node scripts/ai-review.mjs --base origin/main   # 指定基线
 *   node scripts/ai-review.mjs --staged             # 只看暂存区
 *   node scripts/ai-review.mjs --out review-report.md --fail-on block
 *
 * 环境变量：
 *   ZHIPU_API_KEY    必填；缺失时软跳过（退出码 0，不阻塞）
 *   ZHIPU_MODEL      默认 glm-4.5-flash
 *   ZHIPU_BASE_URL   默认 https://open.bigmodel.cn/api/paas/v4
 *   GITHUB_BASE_REF  CI 中自动使用 origin/$GITHUB_BASE_REF
 *
 * 退出码：0 通过/警告 · 2 命中阻断级别 · 1 工具或接口错误
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const argv = process.argv.slice(2);
const has = (f) => argv.includes(`--${f}`);
const val = (f, d = '') => {
  const i = argv.indexOf(`--${f}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d;
};

const repoRoot = (() => {
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  } catch {
    return process.cwd();
  }
})();
process.chdir(repoRoot);

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 128 * 1024 * 1024 }).trim();

const outFile = resolve(repoRoot, val('out', 'review-report.md'));
const failOn = val('fail-on', 'block'); // block | major | none
const model = process.env.ZHIPU_MODEL || 'glm-4.5-flash';
const baseUrl = (process.env.ZHIPU_BASE_URL || 'https://open.bigmodel.cn/api/paas/v4').replace(/\/$/, '');
const apiKey = process.env.ZHIPU_API_KEY || '';

const writeReport = (text) => {
  writeFileSync(outFile, text, 'utf8');
  console.log(`报告已写入 ${outFile}`);
};

const setOutput = (verdict) => {
  if (process.env.GITHUB_OUTPUT) {
    writeFileSync(process.env.GITHUB_OUTPUT, `verdict=${verdict}\n`, { flag: 'a' });
  }
};

// ---------- 无密钥：软跳过 ----------
if (!apiKey) {
  const md = [
    '## 🤖 AI 审查：跳过',
    '',
    '> 未配置 `ZHIPU_API_KEY`，本次未执行 AI 审查。',
    '',
    '配置方式：本地写入 `.env.local`，CI 中写入仓库 Secret `ZHIPU_API_KEY`。',
  ].join('\n');
  writeReport(md);
  setOutput('skip');
  process.exit(0);
}

// ---------- 基线 ----------
const resolveBase = () => {
  const explicit = val('base');
  if (explicit) return explicit;
  if (process.env.GITHUB_BASE_REF) return `origin/${process.env.GITHUB_BASE_REF}`;
  for (const cand of ['origin/main', 'main', 'origin/master', 'master']) {
    try {
      git('rev-parse', '--verify', '--quiet', cand);
      return cand;
    } catch {
      /* 下一个候选 */
    }
  }
  return '';
};

const base = resolveBase();
if (!base) {
  console.error('找不到可用的基线分支，请用 --base 指定（例如 --base origin/main）');
  process.exit(1);
}

// ---------- 取 diff ----------
let diff = '';
try {
  diff = has('staged')
    ? git('diff', '--cached', '--unified=3')
    : git('diff', base, '--unified=3');
} catch (e) {
  console.error('读取 git diff 失败：', e.message);
  process.exit(1);
}

// 未跟踪的新文件不会出现在 git diff 里，手工补成伪 diff，否则新脚本/新配置永远审查不到
if (!has('staged') && !has('no-untracked')) {
  const BIN = /\.(png|jpe?g|gif|webp|avif|ico|svg|woff2?|ttf|eot|pdf|zip|gz|dll|exe|pdb|map|lock|tsbuildinfo)$/i;
  const SKIP_UNTRACKED = [
    /(^|\/)node_modules\//,
    /(^|\/)\.next\//,
    /(^|\/)(dist|build|out|bin|obj|publish|coverage)\//,
    /(^|\/)package-lock\.json$/,
    /(^|\/)review-report\.md$/,
  ];
  let list = '';
  try {
    list = git('ls-files', '--others', '--exclude-standard');
  } catch {
    list = '';
  }
  const parts = [];
  let budget = 60000;
  for (const rel of list.split('\n').map((s) => s.trim()).filter(Boolean)) {
    if (BIN.test(rel) || SKIP_UNTRACKED.some((re) => re.test(rel))) continue;
    let buf;
    try {
      if (statSync(resolve(repoRoot, rel)).size > 200 * 1024) continue;
      buf = readFileSync(resolve(repoRoot, rel), 'utf8');
    } catch {
      continue;
    }
    if (buf.includes('\u0000')) continue;
    const lines = buf.split('\n');
    if (lines.length > 800) continue;
    const body = lines.map((l) => `+${l}`).join('\n');
    if (body.length > budget) break;
    budget -= body.length;
    parts.push(
      `diff --git a/${rel} b/${rel}\nnew file mode 100644\n--- /dev/null\n+++ b/${rel}\n@@ -0,0 +1,${lines.length} @@\n${body}\n`,
    );
  }
  if (parts.length) diff += '\n' + parts.join('\n');
}

let commits = '';
try {
  commits = has('staged') ? '' : git('log', '--oneline', '--no-decorate', `${base}..HEAD`);
} catch {
  commits = '';
}

const SKIP = [
  /(^|\/)package-lock\.json$/,
  /(^|\/)pnpm-lock\.yaml$/,
  /(^|\/)yarn\.lock$/,
  /(^|\/)node_modules\//,
  /(^|\/)\.next\//,
  /(^|\/)(dist|build|out|bin|obj|publish|coverage)\//,
  /\.(png|jpe?g|gif|webp|avif|ico|svg|woff2?|ttf|eot|pdf|zip|gz|dll|exe|pdb|map|lock)$/i,
  /(^|\/)tsconfig\.tsbuildinfo$/,
  /(^|\/)review-report\.md$/,
];

const PER_FILE_CAP = 16000;
const TOTAL_CAP = 140000;

const chunks = diff.split(/^(?=diff --git )/m).filter((c) => c.trim().startsWith('diff --git'));
const kept = [];
const skipped = [];
let used = 0;
let files = 0;
let added = 0;
let removed = 0;

for (const chunk of chunks) {
  const m = chunk.match(/^diff --git a\/(.+?) b\/(.+)$/m);
  const path = m ? m[2] : 'unknown';
  if (SKIP.some((re) => re.test(path))) {
    skipped.push(path);
    continue;
  }
  const plus = chunk.split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++')).length;
  const minus = chunk.split('\n').filter((l) => l.startsWith('-') && !l.startsWith('---')).length;
  added += plus;
  removed += minus;
  files += 1;

  let body = chunk;
  if (body.length > PER_FILE_CAP) {
    body = body.slice(0, PER_FILE_CAP) + `\n...（该文件 diff 过长已截断，原长 ${chunk.length} 字符）\n`;
  }
  if (used + body.length > TOTAL_CAP) {
    skipped.push(`${path}（超出总预算）`);
    continue;
  }
  used += body.length;
  kept.push(body);
}

if (kept.length === 0) {
  const md = [
    '## 🤖 AI 审查：无有效改动',
    '',
    `> 基线 \`${base}\` 下没有可审查的代码改动（已跳过 ${skipped.length} 个锁文件/二进制/产物文件）。`,
  ].join('\n');
  writeReport(md);
  setOutput('pass');
  process.exit(0);
}

// ---------- 仓库自定义规则 ----------
const rulesFile = ['REVIEW.md', '.github/REVIEW.md'].map((p) => resolve(repoRoot, p)).find((p) => existsSync(p));
const rules = rulesFile ? readFileSync(rulesFile, 'utf8').slice(0, 8000) : '（无自定义规则）';
const repoName = repoRoot.split(/[\\/]/).pop();

const system = `你是一名严格、务实的资深代码审查员，负责在合并前审查个人项目的改动。

要求：
1. 只报告由这次 diff 引入或放大的真实问题：错误结果、崩溃、安全漏洞、数据损坏、构建/部署失败、明显的可维护性隐患。不要报告与本次改动无关的老问题。
2. 不复述 diff，不写夸奖，不评价纯风格偏好（格式化、命名喜好）。
3. 每条问题必须能定位：file 用仓库相对路径，line 用新文件的真实行号（尽可能准确）。
4. 严重级别定义：
   - blocker：必须改，否则不能合并（安全漏洞、数据丢失、构建失败、明显逻辑错误）
   - major：应该改（边界缺失、错误处理缺失、性能隐患、并发问题）
   - minor：可以改（可读性、重复代码、日志缺失）
   - nit：吹毛求疵
5. 改动整体没问题时 verdict 用 pass，issues 给空数组。
6. 只输出 JSON 对象，不要 Markdown 代码块、不要任何解释文字。

JSON 结构：
{"verdict":"pass|warn|block","summary":"一句话中文结论","issues":[{"severity":"blocker|major|minor|nit","file":"相对路径","line":1,"title":"短标题","detail":"问题与影响","suggestion":"具体怎么改"}],"notes":"可选补充，比如建议补哪个测试"}

判定规则：存在至少一个 blocker 时 verdict=block；否则存在 major 时 verdict=warn；否则 pass。`;

const user = `仓库：${repoName}
基线：${base}
本次提交：
${commits || '（工作区未提交改动）'}

仓库自定义审查规则：
${rules}

改动统计：${files} 个文件，+${added} / -${removed}
改动 diff：
${kept.join('\n')}`;

// ---------- 调用模型 ----------
const callModel = async ({ jsonMode = true, thinking = false } = {}) => {
  const payload = {
    model,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    temperature: 0.15,
    max_tokens: 6000,
  };
  if (jsonMode) payload.response_format = { type: 'json_object' };
  // glm-4.5 / 4.6 默认开思考链，会把输出预算烧在 reasoning 上，导致正文被截断
  if (!thinking) payload.thinking = { type: 'disabled' };

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(180000),
  });
  if (!res.ok) {
    const text = await res.text();
    const err = new Error(`HTTP ${res.status}: ${text.slice(0, 500)}`);
    err.status = res.status;
    throw err;
  }
  const json = await res.json();
  return json.choices?.[0]?.message?.content ?? '';
};

const parseJson = (raw) => {
  let s = (raw || '').trim();
  s = s.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start >= 0 && end > start) s = s.slice(start, end + 1);
  return JSON.parse(s);
};

let result = null;
let raw = '';
let lastErr = null;

// 依次降级：JSON 模式 + 关思考 → 纯文本 + 关思考 → 开思考的两种
const VARIANTS = [
  { jsonMode: true, thinking: false },
  { jsonMode: false, thinking: false },
  { jsonMode: true, thinking: true },
  { jsonMode: false, thinking: true },
];

for (const variant of VARIANTS) {
  try {
    raw = (await callModel(variant)).trim();
  } catch (e) {
    lastErr = e;
    if (e.status && e.status !== 400 && e.status !== 422) break; // 不是参数不兼容，别重试
    continue;
  }
  if (!raw) continue;
  try {
    result = parseJson(raw);
    break;
  } catch {
    lastErr = new Error(`返回不是合法 JSON：${raw.slice(0, 200)}`);
  }
}

if (!result) {
  const detail = lastErr ? lastErr.message : '模型返回空内容';
  console.error('调用智谱接口失败：', detail);
  writeReport(`## 🤖 AI 审查：未完成\n\n> 接口调用失败：${detail}\n`);
  setOutput('error');
  process.exit(1);
}

// ---------- 渲染报告 ----------
const sevOrder = { blocker: 0, major: 1, minor: 2, nit: 3 };
const issues = Array.isArray(result.issues) ? result.issues : [];
issues.sort((a, b) => (sevOrder[a.severity] ?? 9) - (sevOrder[b.severity] ?? 9));

const verdict = ['pass', 'warn', 'block'].includes(result.verdict)
  ? result.verdict
  : issues.some((i) => i.severity === 'blocker')
    ? 'block'
    : issues.some((i) => i.severity === 'major')
      ? 'warn'
      : 'pass';

const badge = { pass: '✅ PASS', warn: '⚠️ WARN', block: '⛔ BLOCK' }[verdict];
const emoji = { blocker: '⛔', major: '🔴', minor: '🟡', nit: '⚪' };

const md = [
  `## 🤖 AI 审查：${badge}`,
  '',
  `> ${result.summary || '（无结论）'}`,
  '',
  `**基线** \`${base}\` · **模型** \`${model}\` · **改动** ${files} 文件 (+${added}/-${removed})`,
  '',
];

if (issues.length) {
  md.push('| 级别 | 位置 | 问题 | 建议 |', '| --- | --- | --- | --- |');
  for (const it of issues.slice(0, 60)) {
    const loc = `${it.file || '?'}${it.line ? `:${it.line}` : ''}`;
    const detail = String(it.detail || '').replace(/\|/g, '\\|').replace(/\n+/g, ' ').slice(0, 220);
    const sugg = String(it.suggestion || '').replace(/\|/g, '\\|').replace(/\n+/g, ' ').slice(0, 220);
    md.push(`| ${emoji[it.severity] || ''} ${it.severity || '?'} | \`${loc}\` | **${String(it.title || '').replace(/\|/g, '\\|')}** ${detail} | ${sugg} |`);
  }
  md.push('');
} else {
  md.push('没有发现问题。', '');
}

if (result.notes) md.push(`**补充**：${result.notes}`, '');
if (skipped.length) md.push(`<sub>已跳过：${skipped.slice(0, 12).join('、')}${skipped.length > 12 ? ` 等 ${skipped.length} 个` : ''}</sub>`, '');
md.push(`<sub>由 scripts/ai-review.mjs 生成 · ${new Date().toISOString()}</sub>`);

writeReport(md.join('\n'));
setOutput(verdict);

console.log(`结论：${verdict} · 问题数：${issues.length}`);
for (const it of issues.slice(0, 10)) {
  console.log(` - [${it.severity}] ${it.file}:${it.line || '?'} ${it.title}`);
}

const blocking = issues.filter((i) => i.severity === 'blocker').length;
const majors = issues.filter((i) => i.severity === 'major').length;
if (failOn === 'block' && (verdict === 'block' || blocking > 0)) process.exit(2);
if (failOn === 'major' && (verdict === 'block' || blocking > 0 || majors > 0)) process.exit(2);
process.exit(0);
