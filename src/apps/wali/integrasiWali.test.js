// Sambungan antarhalaman portal orang tua: tema kerangka, status kehadiran, tautan antarhalaman, dan menu samping.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

let m;

before(async () => {
  m = await muatModulUji({
    tata: 'src/layouts/wali/LayoutWali.jsx',
    status: 'src/components/wali-mobile/mobileConfig.js',
    warna: 'src/apps/wali/pantau/warna.js',
  }, {
    tiruan: { 'useLogout$': 'export default () => () => {};' },
  });
});

const siapkan = () => {
  globalThis.__uji = {
    state: { user: { role: 'wali siswa', name: 'Wali' }, customizer: {} },
    location: { pathname: '/dashboard/wali', search: '' },
    useQuery: () => ({ data: undefined }),
  };
};

describe('kerangka portal orang tua', () => {
  it('semua halaman wali memakai tema desain dan jarak rancangan, tanpa pembungkus lebar tersendiri', () => {
    siapkan();
    const { portal, halaman } = renderDangkal(m.tata.default).render().props;
    const jalur = [
      '', '/kehadiran', '/jadwal', '/tugas', '/tugas/1', '/nilai', '/izin', '/izin/ajukan', '/izin/1', '/prestasi', '/ekskul', '/guru',
      '/data-anak', '/isi/1/ekonomi', '/profil', '/notifikasi', '/pengumuman', '/lainnya',
    ];
    assert.deepEqual(jalur.filter((j) => !portal.isiDesain(`/dashboard/wali${j}`)), []);
    assert.equal(portal.jarakDesain.padding, '32px 32px 64px !important');
    assert.equal(halaman.type.name, 'Outlet');
  });
});

describe('status Hadir', () => {
  it('memakai warna Hadir rancangan (ungu merek), bukan hijau milik Sakit', () => {
    const { nadaKehadiran, nadaBadge } = m.status;
    const { warnaNada } = m.warna;
    ['Hadir', 'Masuk'].forEach((s) => assert.deepEqual(warnaNada(nadaKehadiran(s)), warnaNada('hadir'), s));
    assert.deepEqual(warnaNada(nadaBadge('HADIR')), warnaNada('hadir'));
    assert.notDeepEqual(warnaNada(nadaKehadiran('Hadir')), warnaNada(nadaKehadiran('Sakit')));
  });
});
