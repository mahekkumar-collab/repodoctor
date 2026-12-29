import type { CheckDefinition } from '../types.js';
import { isPlaceholderText, markdownHeadings, stripMarkdown } from './helpers.js';

const USAGE_HEADING = /^#{1,4}\s+.*(install|usage|quick ?start|getting started|how to use|example|setup)/im;
const USAGE_SNIPPET =
  /\b(npm (i|install|create)|pnpm (add|install|dlx|create)|yarn (add|create)|bun (add|install|create)|npx |pip install|uv (add|pip install)|poetry add|cargo (add|install)|go (get|install)|gem install|brew install|composer require|git clone|docker run|docker pull)\b/;
const LICENSE_MENTION = /^#{1,4}\s+licen[cs]e\b/im;

function readmeIntro(markdown: string): { title?: string; intro: string } {
  const headings = markdownHeadings(markdown);
  const titleHeading = headings.find((h) => h.level === 1);
  const title = titleHeading?.text;
  const lines = markdown.split(/\r?\n/);
  let inFence = false;
  let inIntro = !titleHeading;
  const introLines: string[] = [];

  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) {
      if (inIntro) inFence = !inFence;
      continue;
    }
    if (inIntro && inFence) continue;
    const heading = /^(#{1,6})\s+/.exec(line);
    if (heading) {
      const level = heading[1]!.length;
      if (!titleHeading) {
        // No H1: an H2+ heading ends the opening paragraph.
        if (inIntro) break;
        continue;
      }
      if (level === 1) {
        inIntro = true;
        continue;
      }
      if (inIntro) break;
    }
    if (inIntro) introLines.push(line);
  }
  return { title, intro: stripMarkdown(introLines.join('\n')) };
}

export const docsChecks: CheckDefinition[] = [
  {
    id: 'docs/readme',
    title: 'README at repository root',
    category: 'docs',
    weight: 2,
    run(ctx) {
      if (!ctx.readmePath) {
        return {
          status: 'fail',
          message: 'No README found at the repository root.',
          hint: 'Add a README.md that explains what the project does, who it is for, and how to use it.',
        };
      }
      const length = ctx.readme?.length ?? 0;
      return {
        status: 'pass',
        message: `Found ${ctx.readmePath} (${length.toLocaleString('en-US')} characters).`,
      };
    },
  },
  {
    id: 'docs/readme-title',
    title: 'README has a title',
    category: 'docs',
    weight: 1,
    run(ctx) {
      if (!ctx.readme?.trim()) {
        return { status: 'skip', message: 'No readable README to inspect.' };
      }
      const { title } = readmeIntro(ctx.readme);
      if (!title) {
        return {
          status: 'fail',
          message: 'README has no top-level heading.',
          hint: 'Start the README with a `# Project name` heading so readers and GitHub know what this is.',
        };
      }
      return { status: 'pass', message: `Title: “${title}”.` };
    },
  },
  {
    id: 'docs/readme-description',
    title: 'README opens with a real description',
    category: 'docs',
    weight: 1,
    run(ctx) {
      if (!ctx.readme?.trim()) {
        return { status: 'skip', message: 'No readable README to inspect.' };
      }
      const { intro } = readmeIntro(ctx.readme);
      if (!intro || isPlaceholderText(intro)) {
        return {
          status: 'fail',
          message: 'README has no real introduction under its title.',
          hint: 'Add one or two sentences under the title: what the project does, who it is for, and why it exists.',
        };
      }
      if (intro.length < 80) {
        return {
          status: 'warn',
          message: `Introduction is very short (${intro.length} characters).`,
          hint: 'Expand the introduction to at least a couple of sentences so first-time visitors understand the project in ten seconds.',
        };
      }
      return {
        status: 'pass',
        message: `Introduction is ${intro.length} characters and not a placeholder.`,
      };
    },
  },
  {
    id: 'docs/readme-usage',
    title: 'README explains install and usage',
    category: 'docs',
    weight: 1,
    run(ctx) {
      if (!ctx.readme?.trim()) {
        return { status: 'skip', message: 'No readable README to inspect.' };
      }
      if (USAGE_HEADING.test(ctx.readme) || USAGE_SNIPPET.test(ctx.readme)) {
        return {
          status: 'pass',
          message: 'README includes installation or usage instructions.',
        };
      }
      return {
        status: 'fail',
        message: 'README never shows how to install or use the project.',
        hint: 'Add an “Installation” or “Quick start” section with the exact command a new user should run.',
      };
    },
  },
  {
    id: 'docs/readme-code-example',
    title: 'README includes a code example',
    category: 'docs',
    weight: 0.5,
    run(ctx) {
      if (!ctx.readme?.trim()) {
        return { status: 'skip', message: 'No readable README to inspect.' };
      }
      const hasFence = /(^|\n)\s*(```|~~~)\S*/.test(ctx.readme);
      const hasIndented = /(^|\n) {4}\S/.test(ctx.readme);
      if (hasFence || hasIndented) {
        return { status: 'pass', message: 'README contains at least one code block.' };
      }
      return {
        status: 'warn',
        message: 'README has no code block.',
        hint: 'Add a short fenced example (```js, ```bash, …) showing the project in action.',
      };
    },
  },
  {
    id: 'docs/readme-license',
    title: 'README mentions the license',
    category: 'docs',
    weight: 0.5,
    run(ctx) {
      if (!ctx.readme?.trim()) {
        return { status: 'skip', message: 'No readable README to inspect.' };
      }
      if (LICENSE_MENTION.test(ctx.readme) || /\blicensed under\b|\breleased under\b/i.test(ctx.readme)) {
        return { status: 'pass', message: 'README names or links the license.' };
      }
      return {
        status: 'warn',
        message: 'README does not mention a license.',
        hint: 'Add a “License” section at the end of the README naming the license and linking to LICENSE.',
      };
    },
  },
];
