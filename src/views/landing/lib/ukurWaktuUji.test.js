// Pengukur uji "bebas ReDoS": menunggu tidak dihitung, kerja prosesor yang berlebihan dihitung.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BATAS_CPU_MS, pastikanTidakMeledak } from './ukurWaktuUji.js';

const sibukCpu = (ms) => {
  const awal = process.threadCpuUsage();
  let terpakai = 0;
  while (terpakai < ms * 1000) {
    const { user, system } = process.threadCpuUsage(awal);
    terpakai = user + system;
  }
};
// Menahan utas tanpa memakai prosesor, seperti proses yang menunggu giliran pada mesin sibuk.
const menunggu = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

describe('pastikanTidakMeledak', () => {
  it('waktu menunggu jauh di atas batas tidak membuatnya gagal', () => {
    pastikanTidakMeledak(() => menunggu(BATAS_CPU_MS + 200));
  });

  it('gangguan pada satu percobaan tidak membuatnya gagal', () => {
    let ke = 0;
    pastikanTidakMeledak(() => {
      ke += 1;
      if (ke === 1) sibukCpu(BATAS_CPU_MS + 100);
    });
    assert.equal(ke, 2);
  });

  it('kerja prosesor di atas batas pada setiap percobaan membuatnya gagal', () => {
    assert.throws(
      () => pastikanTidakMeledak(() => sibukCpu(BATAS_CPU_MS + 100), { nama: 'lambat' }),
      /lambat \d+(\.\d)? ms CPU, batas 400 ms/,
    );
  });

  it('`ulang` memperbesar pola lambat pada masukan pendek', () => {
    assert.throws(() => pastikanTidakMeledak(() => sibukCpu(30), { ulang: 20 }), /ms CPU/);
  });
});
