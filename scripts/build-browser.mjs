import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {Script} from 'node:vm';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const normalize = value => value.replaceAll('\r\n', '\n');
const version = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).version;
function sections(folder) {
    const directory = path.join(root, 'src', folder);
    const manifest = JSON.parse(fs.readFileSync(path.join(directory, 'manifest.json'), 'utf8'));
    if (!Array.isArray(manifest) || !manifest.length || new Set(manifest).size !== manifest.length) {
        throw Error('Invalid or duplicate source manifest: ' + folder);
    }
    return manifest.map(file => {
        if (!/^[\w-]+\.js$/.test(file)) throw Error('Invalid source filename: ' + file);
        const source = normalize(fs.readFileSync(path.join(directory, file), 'utf8'));
        new Script(source, {filename: 'src/' + folder + '/' + file});
        return '// Source: src/' + folder + '/' + file + '\n' + source.trimEnd() + '\n';
    }).join('\n');
}
const notice = folder => '/* Generated from src/' + folder + '/. Edit source sections, then run node scripts/build-browser.mjs. */\n';
const helpers = normalize(fs.readFileSync(path.join(root, 'src/registration-admin/helpers.js'), 'utf8'));
const outputs = {
    'js/app.js': notice('app') + '/* TK7 app logic (Ver ' + version + ') */\n' +
        "    document.addEventListener('DOMContentLoaded', () => {\n" + sections('app') + '    });\n',
    'line-registration/admin-integration.js': notice('registration-admin') + helpers +
        "window.TK7Admin={mount({db,canManage,getDisplayName=()=>'',selectDefaultSetupDate=()=>{}}){\n" +
        sections('registration-admin') + '}};\n'
};
for (const [file, source] of Object.entries(outputs)) {
    new Script(source, {filename: file});
    const target = path.join(root, file);
    if (process.argv.includes('--check')) {
        if (normalize(fs.readFileSync(target, 'utf8')) !== source) {
            throw Error(file + ' differs from its source. Run node scripts/build-browser.mjs.');
        }
    } else fs.writeFileSync(target, source);
}
console.log('Browser source bundles ' + (process.argv.includes('--check') ? 'verified' : 'built') + ': ' + Object.keys(outputs).join(', '));
