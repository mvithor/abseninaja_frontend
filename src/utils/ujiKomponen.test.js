// Alat uji komponen: `useReducer` tiruan harus berperilaku seperti React.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { renderDangkal } from './ujiKomponen.js';

describe('renderDangkal useReducer', () => {
  it('argumen ketiga init membentuk keadaan awal, satu kali', () => {
    let dipanggil = 0;
    let hasil;
    const init = (n) => { dipanggil += 1; return n * 10; };
    const r = renderDangkal(() => {
      hasil = globalThis.__ujiKait.useReducer((s) => s, 2, init);
      return null;
    });
    r.render();
    assert.equal(hasil[0], 20);
    assert.equal(dipanggil, 1);
  });

  it('memakai reducer dari render terbaru dengan fungsi kirim yang tetap sama', () => {
    let hasil;
    const r = renderDangkal(({ langkah }) => {
      hasil = globalThis.__ujiKait.useReducer((s) => s + langkah, 0);
      return null;
    }, { langkah: 1 });
    const kirim = hasil[1];
    r.render({ langkah: 5 });
    kirim({});
    r.render();
    assert.equal(hasil[0], 5);
    assert.equal(hasil[1], kirim);
  });
});
