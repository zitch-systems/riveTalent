// lib/cv/docx.ts — the CV as a Word file: one column, A4, with Word's own
// heading styles and list numbering so it can be edited and read by machines.
import { strToU8, zipSync } from 'fflate';
import type { CvDraft } from '@/lib/member/drafts';
import { cvAuthor, cvBlocks, cvTitle, type Block } from './content';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml';

/** A4 is 11906 twentieths of a point wide; the margins take 1134 each side. */
const TEXT_WIDTH = 11906 - 2 * 1134;

const run = (text: string, props = '') => `<w:r>${props && `<w:rPr>${props}</w:rPr>`}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
const para = (style: string, body: string, props = '') => `<w:p><w:pPr><w:pStyle w:val="${style}"/>${props}</w:pPr>${body}</w:p>`;

function body(block: Block, links: string[]): string {
  switch (block.type) {
    case 'name': return para('Title', run(block.text));
    case 'headline': return para('Subtitle', run(block.text));
    case 'section': return para('Heading1', run(block.text));
    case 'sub': return para('EntryDetail', run(block.text));
    case 'para': return para('Normal', run(block.text));
    case 'bullet': return para('ListBullet', run(block.text), '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>');
    case 'entry': return para('Heading2', run(block.title)
      + (block.dates && `<w:r><w:tab/></w:r>${run(block.dates, '<w:b w:val="0"/><w:color w:val="4B5563"/><w:sz w:val="19"/>')}`));
    case 'contact': return para('Contact', block.items.map((c) => c.href
      ? `<w:hyperlink r:id="link${links.push(c.href)}">${run(c.text)}</w:hyperlink>`
      : run(c.text)).join(run('  |  ')));
  }
}

const style = (id: string, name: string, pPr: string, rPr: string) =>
  `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/>${id === 'Normal' ? '' : '<w:basedOn w:val="Normal"/><w:next w:val="Normal"/>'}<w:qFormat/><w:pPr>${pPr}</w:pPr><w:rPr>${rPr}</w:rPr></w:style>`;
const space = (before: number, after: number) => `<w:spacing w:before="${before}" w:after="${after}"/>`;
const look = (size: number, color: string, bold = false) => `${bold ? '<w:b/>' : ''}<w:color w:val="${color}"/><w:sz w:val="${size}"/>`;

const STYLES = `${XML}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" w:eastAsia="Calibri"/><w:sz w:val="21"/><w:lang w:val="en-GB"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>${[
  style('Normal', 'Normal', space(0, 40), '<w:color w:val="1F2937"/>'),
  style('Title', 'Title', space(0, 20), look(43, '0F1E38', true)),
  style('Subtitle', 'Subtitle', space(0, 60), look(25, '1E3A8A')),
  style('Contact', 'Contact line', space(0, 0), look(19, '4B5563')),
  style('Heading1', 'heading 1', `<w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="4" w:space="3" w:color="C7CEDB"/></w:pBdr>${space(260, 100)}<w:outlineLvl w:val="0"/>`, look(24, '1E3A8A', true)),
  style('Heading2', 'heading 2', `<w:keepNext/><w:tabs><w:tab w:val="right" w:pos="${TEXT_WIDTH}"/></w:tabs>${space(100, 0)}<w:outlineLvl w:val="1"/>`, look(22, '0F1E38', true)),
  style('EntryDetail', 'Entry detail', `<w:keepNext/>${space(0, 40)}`, look(20, '4B5563')),
  style('ListBullet', 'List Bullet', space(0, 30), ''),
].join('')}</w:styles>`;

const NUMBERING = `${XML}<w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="360" w:hanging="240"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`;
const FONTS = `${XML}<w:fonts ${W}><w:font w:name="Calibri"><w:altName w:val="Carlito"/><w:panose1 w:val="020F0502020204030204"/><w:family w:val="swiss"/><w:pitch w:val="variable"/></w:font></w:fonts>`;

const PARTS = ['styles', 'numbering', 'fontTable'];
const CONTENT_TYPES = `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${TYPE}.document.main+xml"/>${PARTS.map((p) => `<Override PartName="/word/${p}.xml" ContentType="${TYPE}.${p}+xml"/>`).join('')}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`;
const rels = (list: string) => `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list}</Relationships>`;
const ROOT_RELS = rels(`<Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>`);

export function cvDocx(cv: CvDraft): Uint8Array {
  const links: string[] = [];
  const content = cvBlocks(cv).map((b) => body(b, links)).join('');
  const document = `${XML}<w:document ${W}><w:body>${content || '<w:p/>'}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1021" w:right="1134" w:bottom="1021" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const documentRels = rels(PARTS.map((p, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/${p}" Target="${p}.xml"/>`).join('')
    + links.map((url, i) => `<Relationship Id="link${i + 1}" Type="${REL}/hyperlink" Target="${esc(url)}" TargetMode="External"/>`).join(''));
  const core = `${XML}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${esc(cvTitle(cv))}</dc:title><dc:creator>${esc(cvAuthor(cv))}</dc:creator><dc:language>en</dc:language></cp:coreProperties>`;

  const files = {
    '[Content_Types].xml': CONTENT_TYPES,
    '_rels/.rels': ROOT_RELS,
    'docProps/core.xml': core,
    'word/document.xml': document,
    'word/_rels/document.xml.rels': documentRels,
    'word/styles.xml': STYLES,
    'word/numbering.xml': NUMBERING,
    'word/fontTable.xml': FONTS,
  };
  return zipSync(Object.fromEntries(Object.entries(files).map(([name, xml]) => [name, strToU8(xml)])));
}
