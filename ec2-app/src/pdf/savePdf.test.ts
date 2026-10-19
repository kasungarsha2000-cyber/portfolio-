// @vitest-environment jsdom
import { savePdf } from './calcSheet';

describe('savePdf', () => {
  test('resolves when pdfmake finishes the download', async () => {
    const fake = { createPdf: () => ({ download: (_name: string, cb?: () => void) => cb?.() }) };
    await expect(savePdf(fake, { content: [] }, 'x.pdf')).resolves.toBeUndefined();
  });

  test('a pdfmake failure reaches the caller instead of leaving the button waiting', async () => {
    const fake = {
      createPdf: () => ({
        download: () => {
          setTimeout(() => window.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: new Error('unsupported number: NaN') })), 0);
        },
      }),
    };
    await expect(savePdf(fake, { content: [] }, 'x.pdf')).rejects.toThrow('unsupported number: NaN');
  });

  test('a synchronous pdfmake error is passed on too', async () => {
    const fake = { createPdf: () => { throw new Error('bad definition'); } };
    await expect(savePdf(fake, { content: [] }, 'x.pdf')).rejects.toThrow('bad definition');
  });
});
