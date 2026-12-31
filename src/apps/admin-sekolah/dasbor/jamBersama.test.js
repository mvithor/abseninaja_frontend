// Jam bersama halaman (`useSekarang`): semua pemakai menampilkan menit yang sama, dan ratusan pemasang tetap linear.
import { after, afterEach, before, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({ layar: 'src/apps/admin-sekolah/dasbor/umum/layar.js' });
});

const pada = (jam) => Date.parse(`2027-01-25T${jam}Z`);
const terpasang = [];
const pasang = (berdetak) => {
  const layar = renderDangkal(() => m.layar.useSekarang(berdetak));
  terpasang.push(layar);
  return layar;
};
const mulai = (jam) => mock.timers.enable({ apis: ['Date', 'setInterval'], now: pada(jam) });
afterEach(() => {
  terpasang.splice(0).forEach((l) => l.bongkar());
  mock.timers.reset();
});
after(() => mock.restoreAll());

describe('useSekarang', () => {
  it('pemasang baru dalam menit yang sama hanya menyamakan dirinya', () => {
    mulai('04:30:05');
    const lama = pasang();
    const awal = lama.render();
    mock.timers.setTime(pada('04:30:40'));
    const baru = pasang();
    assert.equal(lama.render(), awal, 'pemasang lama tidak digambar ulang');
    assert.equal(baru.render().getTime(), pada('04:30:40'));
  });

  it('menit sudah berganti sebelum detak: semua ikut, sekali saja', () => {
    mulai('05:10:05');
    const lama = pasang();
    mock.timers.setTime(pada('05:11:10'));
    pasang();
    const sesudah = lama.render();
    assert.equal(sesudah.getTime(), pada('05:11:10'));
    pasang();
    assert.equal(lama.render(), sesudah);
  });

  it('detak tiap menit tetap menggerakkan semuanya bersama', () => {
    mulai('06:00:00');
    const a = pasang();
    const b = pasang();
    mock.timers.tick(60_000);
    assert.equal(a.render().getTime(), pada('06:01:00'));
    assert.equal(b.render(), a.render());
  });

  it('berdetak = false: tidak berlangganan sampai dibutuhkan', () => {
    mulai('07:00:00');
    let berdetak = false;
    const diam = pasang();
    const tombol = renderDangkal(() => m.layar.useSekarang(berdetak));
    terpasang.push(tombol);
    const awal = tombol.render();
    mock.timers.tick(60_000);
    assert.equal(tombol.render(), awal);
    assert.equal(diam.render().getTime(), pada('07:01:00'));
    berdetak = true;
    assert.equal(tombol.render().getTime(), pada('07:01:00'));
  });
});
