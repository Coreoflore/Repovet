import { parentPort, workerData } from 'node:worker_threads';
import yauzl from 'yauzl';
import mammoth from 'mammoth';

function checkArchive(buffer) {
  return new Promise((resolve, reject) => {
    yauzl.fromBuffer(buffer, { lazyEntries: true }, (error, zip) => {
      if (error) return reject(error);
      const names = new Set();
      let total = 0;
      function fail(e) {
        zip.close();
        reject(e);
      }
      zip.once('error', fail);
      zip.on('entry', (entry) => {
        total += entry.uncompressedSize;
        if (
          total > 24 * 1024 * 1024 ||
          names.size >= 800 ||
          entry.isEncrypted() ||
          names.has(entry.fileName) ||
          /vbaProject.bin$/i.test(entry.fileName)
        )
          return fail(Error('Invalid archive'));
        names.add(entry.fileName);
        // Check actual inflated sizes as well as the archive directory.
        if (entry.fileName.endsWith('/')) return zip.readEntry();
        zip.openReadStream(entry, (e, reader) => {
          if (e) return fail(e);
          reader.once('error', fail);
          reader.once('end', () => zip.readEntry());
          reader.resume();
        });
      });
      zip.once('end', () => {
        zip.close();
        if (names.has('[Content_Types].xml') && names.has('word/document.xml')) resolve();
        else reject(Error('Invalid document'));
      });
      zip.readEntry();
    });
  });
}
async function parse() {
  const buffer = Buffer.from(workerData.buffer);
  if (workerData.docx) {
    await checkArchive(buffer);
    return (await mammoth.extractRawText({ buffer }, { externalFileAccess: false })).value;
  }
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const job = getDocument({
    data: new Uint8Array(buffer),
    isEvalSupported: false,
    useSystemFonts: false,
    disableFontFace: true,
    verbosity: 0,
  });
  try {
    const doc = await job.promise;
    if (doc.numPages > 40) throw Error('Page limit');
    let value = '';
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i),
        content = await page.getTextContent();
      value +=
        content.items.map((item) => (item.str || '') + (item.hasEOL ? '\n' : ' ')).join('') + '\n';
      page.cleanup();
      if (value.length > workerData.limit) throw Error('Character limit');
    }
    return value;
  } finally {
    await job.destroy();
  }
}
parse()
  .then((text) => parentPort.postMessage(text.length <= workerData.limit ? text : null))
  .catch(() => parentPort.postMessage(null));
