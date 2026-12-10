import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  FORMAT_JAM,
  FORMAT_TANGGAL,
  adalahTanggalSah,
  gabungSlotProps,
  hmKeTanggal,
  jamKeHM,
  tanggalKeYMD,
  ymdKeTanggal,
} from './formatPemilih.js';

describe('konstanta format', () => {
  it('tanggal dd/MM/yyyy dan jam 24 jam HH:mm', () => {
    assert.equal(FORMAT_TANGGAL, 'dd/MM/yyyy');
    assert.equal(FORMAT_JAM, 'HH:mm');
  });
});

describe('tanggal: Date <-> YYYY-MM-DD', () => {
  it('Date ke YYYY-MM-DD dengan angka nol di depan', () => {
    assert.equal(tanggalKeYMD(new Date(2025, 2, 5)), '2025-03-05');
    assert.equal(tanggalKeYMD(new Date(2024, 11, 31, 23, 59)), '2024-12-31');
  });

  it('memakai komponen lokal: pukul 00:00 lokal tidak bergeser hari', () => {
    assert.equal(tanggalKeYMD(new Date(2025, 0, 1, 0, 0, 0)), '2025-01-01');
    assert.equal(tanggalKeYMD(new Date(2025, 0, 1, 23, 59, 59)), '2025-01-01');
  });

  it('YYYY-MM-DD ke Date pada 00:00 lokal, dua arah kembali sama', () => {
    const d = ymdKeTanggal('2025-03-05');
    assert.equal(d.getFullYear(), 2025);
    assert.equal(d.getMonth(), 2);
    assert.equal(d.getDate(), 5);
    assert.equal(d.getHours(), 0);
    assert.equal(tanggalKeYMD(d), '2025-03-05');
  });

  it('menerima awalan ISO dari API (tanggal lalu T dan jam)', () => {
    assert.equal(tanggalKeYMD(ymdKeTanggal('2025-03-05T00:00:00.000Z')), '2025-03-05');
  });

  it('kosong atau tidak sah menjadi null, bukan Date tidak sah', () => {
    for (const nilai of [null, undefined, '', '   ', 'bukan tanggal', '05/03/2025', '2025-3-5', 20250305, {}, '2025-02-30', '2025-13-01', '2025-00-10']) {
      assert.equal(ymdKeTanggal(nilai), null, String(nilai));
    }
    for (const nilai of [null, undefined, '', 'x', 0, new Date('tidak sah'), {}]) {
      assert.equal(tanggalKeYMD(nilai), null, String(nilai));
    }
  });

  it('29 Februari hanya sah pada tahun kabisat', () => {
    assert.equal(tanggalKeYMD(ymdKeTanggal('2024-02-29')), '2024-02-29');
    assert.equal(ymdKeTanggal('2025-02-29'), null);
  });
});

describe('jam: Date <-> HH:mm', () => {
  it('Date ke HH:mm 24 jam', () => {
    assert.equal(jamKeHM(new Date(1970, 0, 1, 7, 5)), '07:05');
    assert.equal(jamKeHM(new Date(1970, 0, 1, 0, 0)), '00:00');
    assert.equal(jamKeHM(new Date(1970, 0, 1, 23, 59)), '23:59');
    assert.equal(jamKeHM(new Date(1970, 0, 1, 15, 30)), '15:30');
  });

  it('HH:mm ke Date lalu kembali sama', () => {
    for (const jam of ['00:00', '07:05', '12:00', '15:30', '23:59']) {
      assert.equal(jamKeHM(hmKeTanggal(jam)), jam);
    }
  });

  it('menerima HH:mm:ss dari API dan pemisah titik, detik dibuang', () => {
    assert.equal(jamKeHM(hmKeTanggal('07:15:00')), '07:15');
    assert.equal(jamKeHM(hmKeTanggal('07.15')), '07:15');
    assert.equal(jamKeHM(hmKeTanggal('7:15')), '07:15');
  });

  it('kosong, di luar rentang, atau tidak sah menjadi null', () => {
    for (const nilai of [null, undefined, '', '  ', 'jam', '24:00', '12:60', '99:99', '12', '12:5', 730, {}]) {
      assert.equal(hmKeTanggal(nilai), null, String(nilai));
    }
    for (const nilai of [null, undefined, '', '07:00', 700, new Date('tidak sah')]) {
      assert.equal(jamKeHM(nilai), null, String(nilai));
    }
  });
});

describe('adalahTanggalSah', () => {
  it('hanya Date dengan waktu valid', () => {
    assert.equal(adalahTanggalSah(new Date(2025, 0, 1)), true);
    assert.equal(adalahTanggalSah(new Date('x')), false);
    assert.equal(adalahTanggalSah('2025-01-01'), false);
    assert.equal(adalahTanggalSah(null), false);
  });
});

describe('gabungSlotProps', () => {
  it('menggabungkan slot yang sama secara dangkal, tambahan menang', () => {
    const hasil = gabungSlotProps(
      { textField: { fullWidth: true, size: 'medium', error: false } },
      { textField: { error: true, helperText: 'Wajib diisi' } },
    );
    assert.deepEqual(hasil.textField, { fullWidth: true, size: 'medium', error: true, helperText: 'Wajib diisi' });
  });

  it('mempertahankan slot yang hanya ada di satu sisi dan tidak mengubah masukan', () => {
    const dasar = { textField: { fullWidth: true } };
    const tambahan = { actionBar: { actions: ['clear'] } };
    const hasil = gabungSlotProps(dasar, tambahan);
    assert.deepEqual(hasil, { textField: { fullWidth: true }, actionBar: { actions: ['clear'] } });
    assert.deepEqual(dasar, { textField: { fullWidth: true } });
    assert.deepEqual(gabungSlotProps(dasar, undefined), dasar);
  });
  it('tambahan undefined diabaikan dan bawaan tetap utuh', () => {
    const dasar = { textField: { fullWidth: true, size: 'medium' } };
    const hasil = gabungSlotProps(dasar, { textField: undefined });
    assert.deepEqual(hasil, { textField: { fullWidth: true, size: 'medium' } });
    assert.deepEqual(gabungSlotProps(dasar, { actionBar: undefined }), dasar);
  });

  it('kontrol positif: spread biasa menghapus bawaan saat tambahan undefined', () => {
    const dasar = { textField: { fullWidth: true } };
    const naif = { ...dasar, ...{ textField: undefined } };
    assert.equal(naif.textField, undefined);
    assert.notEqual(gabungSlotProps(dasar, { textField: undefined }).textField, undefined);
  });

  it('tambahan berupa fungsi dibungkus dan hasilnya digabung ke objek dasar', () => {
    const dasar = { textField: { fullWidth: true, size: 'medium', error: false } };
    const diterima = [];
    const hasil = gabungSlotProps(dasar, {
      textField: (ownerState) => {
        diterima.push(ownerState);
        return { error: true, placeholder: 'Pilih' };
      },
    });
    assert.equal(typeof hasil.textField, 'function');
    assert.deepEqual(hasil.textField({ nilai: 1 }), {
      fullWidth: true,
      size: 'medium',
      error: true,
      placeholder: 'Pilih',
    });
    assert.deepEqual(diterima, [{ nilai: 1 }]);
    assert.deepEqual(dasar, { textField: { fullWidth: true, size: 'medium', error: false } });
  });

  it('kontrol positif: tanpa pembungkus, fungsi menggantikan objek dasar sepenuhnya', () => {
    const fungsi = () => ({ error: true });
    const naif = { ...{ textField: { fullWidth: true } }, ...{ textField: fungsi } };
    assert.equal(naif.textField, fungsi);
    assert.notEqual(gabungSlotProps({ textField: { fullWidth: true } }, { textField: fungsi }).textField, fungsi);
  });

  it('fungsi tanpa objek dasar dipakai apa adanya', () => {
    const fungsi = () => ({ error: true });
    assert.equal(gabungSlotProps({}, { actionBar: fungsi }).actionBar, fungsi);
  });
});
