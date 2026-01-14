import { convertMarkdownToLatex, generateLatexDocument } from '../src/converter';
import { DEFAULT_TEMPLATE } from '../src/default-template';
import * as fs from 'fs';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

async function main() {
    // Read sample markdown
    const mdPath = path.join(__dirname, 'sample.md');
    const markdown = fs.readFileSync(mdPath, 'utf-8');

    console.log('=== INPUT MARKDOWN ===\n');
    console.log(markdown.substring(0, 500) + '...\n');

    // Convert to LaTeX
    const { latex, frontmatter } = convertMarkdownToLatex(markdown);

    console.log('=== FRONTMATTER ===\n');
    console.log(JSON.stringify(frontmatter, null, 2));

    console.log('\n=== CONVERTED LATEX (body) ===\n');
    console.log(latex);

    // Generate full document with default template
    const fullDoc = generateLatexDocument(DEFAULT_TEMPLATE, latex, frontmatter);

    console.log('\n=== FULL DOCUMENT (first 1500 chars) ===\n');
    console.log(fullDoc.substring(0, 1500) + '...\n');

    // Write to .tex file
    const texPath = path.join(__dirname, 'sample.tex');
    fs.writeFileSync(texPath, fullDoc);
    console.log(`Written to: ${texPath}`);

    // Try to compile
    console.log('\n=== COMPILING PDF ===\n');
    try {
        const { stdout, stderr } = await execAsync(
            `cd "${__dirname}" && pdflatex -shell-escape -interaction=nonstopmode sample.tex`,
            { timeout: 60000 }
        );

        // Check if PDF was created
        const pdfPath = path.join(__dirname, 'sample.pdf');
        if (fs.existsSync(pdfPath)) {
            console.log('SUCCESS! PDF created at:', pdfPath);
        } else {
            console.log('PDF not created. Check log.');
        }
    } catch (err: any) {
        console.log('Compilation output:', err.stdout?.substring(0, 1000));

        // Check if PDF was created anyway (pdflatex often returns non-zero with warnings)
        const pdfPath = path.join(__dirname, 'sample.pdf');
        if (fs.existsSync(pdfPath)) {
            console.log('\nPDF was created despite warnings:', pdfPath);
        }
    }
}

main().catch(console.error);
