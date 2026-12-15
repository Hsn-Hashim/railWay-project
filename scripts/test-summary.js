// Turns Playwright's JSON results into a Markdown test report.
// Written to test-results/summary.md and, on GitHub Actions, to the run's summary page.
const fs = require('fs');
const path = require('path');

const resultsFile = path.join(__dirname, '..', 'test-results', 'results.json');
if (!fs.existsSync(resultsFile)) {
  console.error('No results.json found - run the tests first.');
  process.exit(0);
}
const report = JSON.parse(fs.readFileSync(resultsFile, 'utf8'));

const rows = [];
function walk(suite, parents = []) {
  const titles = suite.title ? [...parents, suite.title] : parents;
  for (const spec of suite.specs || []) {
    for (const t of spec.tests) {
      const last = t.results[t.results.length - 1] || {};
      rows.push({
        file: spec.file,
        group: titles.filter((x) => !x.endsWith('.js')).join(' › '),
        title: spec.title,
        browser: t.projectName,
        status: t.status === 'flaky' ? 'passed (retry)' : last.status || t.status,
        ok: t.status === 'expected' || t.status === 'flaky',
        ms: last.duration || 0,
        notes: (t.annotations || []).map((a) => `${a.type}: ${a.description}`).join('; '),
      });
    }
  }
  for (const child of suite.suites || []) walk(child, titles);
}
report.suites.forEach((s) => walk(s));

const browsers = [...new Set(rows.map((r) => r.browser))];
const icon = (ok) => (ok ? '✅' : '❌');
const total = rows.length;
const passed = rows.filter((r) => r.ok).length;

let md = `# Smart RailWay - Automated Test Report\n\n`;
md += `**Run date:** ${new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC  \n`;
md += `**Result:** ${passed} / ${total} test runs passed across ${browsers.length} browser/device profile(s)\n\n`;

md += `## Results by browser / device\n\n| Browser / device | Passed | Failed |\n|---|---|---|\n`;
for (const b of browsers) {
  const list = rows.filter((r) => r.browser === b);
  md += `| ${b} | ${list.filter((r) => r.ok).length} | ${list.filter((r) => !r.ok).length} |\n`;
}

for (const [label, folder] of [['Functional tests', 'functional'], ['Non-functional tests', 'non-functional']]) {
  const list = rows.filter((r) => r.file.includes(`${folder}/`) && !(folder === 'functional' && r.file.includes('non-functional')));
  if (!list.length) continue;
  const titles = [...new Set(list.map((r) => r.title))];
  md += `\n## ${label}\n\n| Test case | ${browsers.join(' | ')} | Measured |\n|---|${browsers.map(() => '---').join('|')}|---|\n`;
  for (const title of titles) {
    const cells = browsers.map((b) => {
      const r = list.find((x) => x.title === title && x.browser === b);
      return r ? icon(r.ok) : '-';
    });
    const notes = list.find((x) => x.title === title && x.notes);
    md += `| ${title} | ${cells.join(' | ')} | ${notes ? notes.notes : ''} |\n`;
  }
}

const failed = rows.filter((r) => !r.ok);
if (failed.length) {
  md += `\n## Failed tests\n\n`;
  for (const f of failed) md += `- **${f.title}** on ${f.browser} (${f.status})\n`;
}

fs.writeFileSync(path.join(__dirname, '..', 'test-results', 'summary.md'), md);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
console.log(md);
