// Gerbang UI isi saldo tunai: saat `topup_tunai_ditutup` aktif untuk sekolah, tombol Top-Up loket
// disembunyikan di Admin Kantin maupun Admin Sekolah dan diganti pemberitahuan Payment Gateway aktif.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { TIRUAN_KANTIN, mutasiTiruan } from './ujiKantin.js';

let m;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    dompetKantin: 'src/views/apps/admin-kantin/DompetSiswaPage.jsx',
    dompetSekolah: 'src/views/apps/admin-sekolah/kantin/DompetSekolahPage.jsx',
  }, { tiruan: TIRUAN_KANTIN });
});

const SATU_SISWA = {
  id: 's-1',
  nama: 'Budi Wijaya',
  nis: '20260001',
  kelas: 'X IPA 1',
  dompet: { saldo: 50000, limit_harian: 100000, is_aktif: true, punya_pin: true },
};

const tombolTopup = (pohon) =>
  cariSemua(pohon, (el, n) => n === 'Button' && [].concat(el.props.children).includes('Top-Up'));

test('Admin Kantin (DompetSiswaPage): tombol Top-Up hilang dan banner muncul saat topup_tunai_ditutup = true', () => {
  globalThis.__uji = {
    state: { user: { userId: 1 } },
    outlet: { unitAktif: true },
    queryClient: new m.rq.QueryClient(),
    useMutation: mutasiTiruan,
    useQuery: (opsi) => {
      if (opsi.queryKey[0] === 'kantin-pencairan-ringkasan') {
        return { data: { topup_tunai_ditutup: true }, isLoading: false };
      }
      if (opsi.queryKey[0] === 'kantin-siswa') {
        return { data: { items: [SATU_SISWA], pagination: { total: 1 } }, isLoading: false };
      }
      return { data: undefined, isLoading: false };
    },
  };

  const pohon = renderDangkal(m.dompetKantin.default, {}).render();
  assert.equal(tombolTopup(pohon).length, 0);
  const alerts = cariSemua(pohon, (el, n) => n === 'Alert' && el.props.severity === 'info');
  assert.ok(alerts.some((a) => /Isi saldo tunai ditutup/i.test(teksPohon(a))));
});

test('Admin Kantin (DompetSiswaPage): tombol Top-Up tetap tampil saat topup_tunai_ditutup = false', () => {
  globalThis.__uji = {
    state: { user: { userId: 1 } },
    outlet: { unitAktif: true },
    queryClient: new m.rq.QueryClient(),
    useMutation: mutasiTiruan,
    useQuery: (opsi) => {
      if (opsi.queryKey[0] === 'kantin-pencairan-ringkasan') {
        return { data: { topup_tunai_ditutup: false }, isLoading: false };
      }
      if (opsi.queryKey[0] === 'kantin-siswa') {
        return { data: { items: [SATU_SISWA], pagination: { total: 1 } }, isLoading: false };
      }
      return { data: undefined, isLoading: false };
    },
  };

  const pohon = renderDangkal(m.dompetKantin.default, {}).render();
  assert.equal(tombolTopup(pohon).length, 1);
});

test('Admin Sekolah (DompetSekolahPage): tombol Top-Up hilang dan banner muncul saat topup_tunai_ditutup = true', () => {
  globalThis.__uji = {
    state: { user: { userId: 2 } },
    queryClient: new m.rq.QueryClient(),
    useMutation: mutasiTiruan,
    useQuery: (opsi) => {
      if (opsi.queryKey[0] === 'admin-sekolah-kantin-pengaturan') {
        return { data: { topup_tunai_ditutup: true }, isLoading: false };
      }
      if (opsi.queryKey[0] === 'admin-sekolah-kantin-siswa') {
        return { data: { items: [SATU_SISWA], pagination: { total: 1 } }, isLoading: false };
      }
      return { data: undefined, isLoading: false };
    },
  };

  const pohon = renderDangkal(m.dompetSekolah.default, {}).render();
  assert.equal(tombolTopup(pohon).length, 0);
  const alerts = cariSemua(pohon, (el, n) => n === 'Alert' && el.props.severity === 'info');
  assert.ok(alerts.some((a) => /Isi saldo tunai sekolah ini sedang ditutup/i.test(teksPohon(a))));
});

test('Admin Kantin & Admin Sekolah: tombol Top-Up sembunyi selama pengaturan masih memuat atau gagal dimuat', () => {
  for (const statusPengaturan of [
    { data: undefined, isLoading: true, isError: false },
    { data: undefined, isLoading: false, isError: true, error: { response: { status: 500 } }, refetch: () => {} },
  ]) {
    globalThis.__uji = {
      state: { user: { userId: 1 } },
      outlet: { unitAktif: true },
      queryClient: new m.rq.QueryClient(),
      useMutation: mutasiTiruan,
      useQuery: (opsi) => {
        if (opsi.queryKey[0] === 'kantin-pencairan-ringkasan') return statusPengaturan;
        if (opsi.queryKey[0] === 'kantin-siswa') {
          return { data: { items: [SATU_SISWA], pagination: { total: 1 } }, isLoading: false, isError: false };
        }
        return { data: undefined, isLoading: false, isError: false };
      },
    };
    assert.equal(tombolTopup(renderDangkal(m.dompetKantin.default, {}).render()).length, 0);

    globalThis.__uji = {
      state: { user: { userId: 2 } },
      queryClient: new m.rq.QueryClient(),
      useMutation: mutasiTiruan,
      useQuery: (opsi) => {
        if (opsi.queryKey[0] === 'admin-sekolah-kantin-pengaturan') return statusPengaturan;
        if (opsi.queryKey[0] === 'admin-sekolah-kantin-siswa') {
          return { data: { items: [SATU_SISWA], pagination: { total: 1 } }, isLoading: false, isError: false };
        }
        return { data: undefined, isLoading: false, isError: false };
      },
    };
    assert.equal(tombolTopup(renderDangkal(m.dompetSekolah.default, {}).render()).length, 0);
  }
});
