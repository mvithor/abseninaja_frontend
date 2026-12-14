// Sambungan navigasi tanggal dan kalender: tombol, buka tutup, satu permintaan libur per bulan, papan ketik.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';

const token = `x.${btoa(JSON.stringify({ exp: 4_000_000_000 })).replace(/=+$/, '')}.y`;

let m;
before(async () => {
  m = await muatModulUji({
    navigasi: 'src/apps/admin-sekolah/sesi/NavigasiTanggal.jsx',
    kalender: 'src/apps/admin-sekolah/sesi/tanggal/Kalender.jsx',
    lapisan: 'src/apps/admin-sekolah/sesi/tanggal/LapisanKalender.jsx',
  }, {
    tiruan: {
      'utils/axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__uji.get(...a) };',
      'umum/layar\\.js$': `
        export const PONSEL = '@media ponsel';
        export const usePonsel = () => globalThis.__uji.ponsel;`,
    },
  });
});

const pasang = ({ hasil = {}, ponsel = false, role = 'admin sekolah', jawab = [] } = {}) => {
  const kueri = [];
  const minta = [];
  globalThis.__uji = {
    ponsel,
    state: { user: { role, accessToken: token, userId: 7, sekolahId: 's-1' } },
    get: async (...a) => { minta.push(a); return { data: { data: jawab } }; },
    useQuery: (opsi) => { kueri.push(opsi); return { data: undefined, isError: false, ...hasil }; },
  };
  return { kueri, minta };
};

const tombol = (pohon, label) => cariSemua(pohon, (el) => el.props?.['aria-label'] === label)[0];

describe('NavigasiTanggal', () => {
  const buka = (props) => {
    pasang();
    const diubah = [];
    const layar = renderDangkal(m.navigasi.default, {
      tanggal: '2027-01-25', hariIni: '2027-01-25', onUbah: (t) => diubah.push(t), ...props,
    });
    return { diubah, layar, pohon: () => layar.render() };
  };
  const pemicu = (pohon) => cariSemua(pohon, (el) => el.props?.['aria-haspopup'] === 'dialog')[0];
  const lapisan = (pohon) => cariNama(pohon, 'LapisanKalender');

  it('sebelumnya, tanggal, berikutnya; "Hari ini" hanya di luar hari ini', () => {
    const { pohon, diubah } = buka();
    tombol(pohon(), 'Hari sebelumnya').props.onClick();
    tombol(pohon(), 'Hari berikutnya').props.onClick();
    assert.deepEqual(diubah, ['2027-01-24', '2027-01-26']);
    assert.equal(teksPohon(pemicu(pohon())), 'Senin, 25 Januari 2027');
    assert.doesNotMatch(teksPohon(pohon()), /Hari ini/);

    const lain = buka({ tanggal: '2027-01-22' });
    cariSemua(lain.pohon(), (el) => teksPohon(el) === 'Hari ini' && el.props.onClick)[0].props.onClick();
    assert.deepEqual(lain.diubah, [null]);
  });

  it('tombol tanggal membuka kalender; memilih tanggal menutupnya, hari ini dikirim null', () => {
    const { pohon, diubah } = buka({ tanggal: '2027-01-22' });
    assert.equal(lapisan(pohon()).props.anchorEl, null);
    assert.equal(pemicu(pohon()).props['aria-expanded'], false);
    const elemen = {};
    pemicu(pohon()).props.onClick({ currentTarget: elemen });
    assert.equal(lapisan(pohon()).props.anchorEl, elemen);
    assert.equal(pemicu(pohon()).props['aria-expanded'], true);

    cariNama(pohon(), 'Kalender').props.onPilih('2027-01-11');
    assert.equal(lapisan(pohon()).props.anchorEl, null);
    pemicu(pohon()).props.onClick({ currentTarget: elemen });
    cariNama(pohon(), 'Kalender').props.onPilih('2027-01-25');
    assert.deepEqual(diubah, ['2027-01-11', null]);
  });

  it('Esc atau klik di luar menutup tanpa berpindah', () => {
    const { pohon, diubah } = buka();
    pemicu(pohon()).props.onClick({ currentTarget: {} });
    lapisan(pohon()).props.onClose();
    assert.equal(lapisan(pohon()).props.anchorEl, null);
    assert.deepEqual(diubah, []);
  });
});

describe('Kalender', () => {
  const buka = ({ props, ...opsi } = {}) => {
    const catatan = pasang(opsi);
    const dipilih = [];
    const layar = renderDangkal(m.kalender.default, {
      tanggal: '2027-01-25', hariIni: '2027-01-27', onPilih: (t) => dipilih.push(t), ...props,
    });
    const pohon = () => layar.render();
    const hari = () => cariSemua(pohon(), (el) => Boolean(el.props?.['data-tgl']));
    const satu = (ymd) => hari().find((el) => el.props['data-tgl'] === ymd);
    const kisi = () => cariSemua(pohon(), (el) => el.props?.role === 'grid')[0];
    const tekan = (key, lebih) => {
      let dicegah = false;
      kisi().props.onKeyDown({ key, preventDefault: () => { dicegah = true; }, ...lebih });
      return dicegah;
    };
    const fokus = () => hari().filter((el) => el.props.tabIndex === 0).map((el) => el.props['data-tgl']);
    return { ...catatan, dipilih, pohon, hari, satu, kisi, tekan, fokus };
  };

  it('satu permintaan untuk bulan yang dibuka, rentang awal sampai akhir bulan', async () => {
    const { kueri, minta } = buka();
    const kunci = new Set(kueri.map((o) => JSON.stringify(o.queryKey)));
    assert.deepEqual([...kunci], [JSON.stringify(['kalender-akademik', 7, 'sesi-mengajar', 's-1', '2027-01'])]);
    assert.equal(kueri.at(-1).enabled, true);
    await kueri.at(-1).queryFn();
    assert.deepEqual(minta, [['/api/v1/admin-sekolah/kalender-akademik', { params: { dari: '2027-01-01', sampai: '2027-01-31' } }]]);
  });

  it('bukan admin sekolah: tidak meminta apa pun', () => {
    assert.equal(buka({ role: 'guru' }).kueri.at(-1).enabled, false);
  });

  it('judul bulan, 31 tanggal, penanda terpilih dan hari ini', () => {
    const { pohon, hari, satu, fokus } = buka();
    assert.match(teksPohon(pohon()), /Januari 2027/);
    assert.equal(hari().length, 31);
    assert.equal(satu('2027-01-25').props['aria-pressed'], true);
    assert.equal(satu('2027-01-27').props['aria-pressed'], false);
    assert.equal(satu('2027-01-27').props['aria-current'], 'date');
    assert.equal(satu('2027-01-27').props['aria-label'], 'Rabu, 27 Januari 2027, hari ini');
    assert.deepEqual(fokus(), ['2027-01-25']);
  });

  it('libur dari server ditandai dan dijelaskan; akhir pekan tanpa libur tidak ditandai', () => {
    const { pohon, satu } = buka({
      hasil: { data: { hari: [{ tanggal: '2027-01-01', sifat: 'LIBUR', sumber: 'LIBUR_NASIONAL' }], peringatan: [] } },
    });
    assert.equal(satu('2027-01-01').props['aria-label'], 'Jumat, 1 Januari 2027, hari libur');
    assert.equal(satu('2027-01-02').props['aria-label'], 'Sabtu, 2 Januari 2027');
    assert.match(teksPohon(pohon()), /Tanggal libur berwarna pudar\./);
    assert.doesNotMatch(teksPohon(pohon()), /Akhir pekan/);
  });

  it('permintaan libur gagal: tanggal tetap bisa dipilih, tanpa penanda', () => {
    const { pohon, satu, dipilih } = buka({ hasil: { isError: true } });
    assert.match(teksPohon(pohon()), /Penanda libur belum bisa dimuat\./);
    assert.equal(satu('2027-01-01').props['aria-label'], 'Jumat, 1 Januari 2027');
    satu('2027-01-11').props.onClick();
    assert.deepEqual(dipilih, ['2027-01-11']);
  });

  it('ganti bulan tanpa batas, satu kunci baru tiap bulan; "Hari ini" memilih hari ini', () => {
    const { pohon, kueri, hari, fokus, dipilih } = buka();
    for (let i = 0; i < 7; i += 1) tombol(pohon(), 'Bulan berikutnya').props.onClick();
    assert.match(teksPohon(pohon()), /Agustus 2027/);
    assert.equal(hari().length, 31);
    assert.deepEqual(fokus(), ['2027-08-25']);
    assert.equal(kueri.at(-1).queryKey.at(-1), '2027-08');
    for (let i = 0; i < 9; i += 1) tombol(pohon(), 'Bulan sebelumnya').props.onClick();
    assert.match(teksPohon(pohon()), /November 2026/);
    cariSemua(pohon(), (el) => teksPohon(el) === 'Hari ini' && el.props.onClick)[0].props.onClick();
    assert.deepEqual(dipilih, ['2027-01-27']);
  });

  it('papan ketik memindah tanggal aktif, lintas bulan ikut berpindah, Enter dibiarkan ke tombol', () => {
    const { tekan, fokus, pohon } = buka();
    assert.equal(tekan('ArrowRight'), true);
    assert.deepEqual(fokus(), ['2027-01-26']);
    tekan('ArrowDown');
    assert.deepEqual(fokus(), ['2027-02-02']);
    assert.match(teksPohon(pohon()), /Februari 2027/);
    tekan('PageUp');
    assert.deepEqual(fokus(), ['2027-01-02']);
    assert.equal(tekan('Enter'), false);
    assert.equal(tekan('Escape'), false);
  });
});

describe('LapisanKalender', () => {
  const gambar = ({ ponsel }) => {
    pasang({ ponsel });
    return renderDangkal(m.lapisan.default, { anchorEl: {}, onClose: () => {}, children: 'isi' }).render();
  };

  it('popover di desktop, lembar dari bawah di ponsel; keduanya dialog bernama', () => {
    globalThis.window = { innerHeight: 900 };
    const desktop = gambar({ ponsel: false });
    delete globalThis.window;
    assert.equal(desktop.type.name, 'Popover');
    assert.equal(desktop.props.open, true);
    assert.equal(desktop.props.slotProps.paper.role, 'dialog');
    assert.equal(desktop.props.slotProps.paper['aria-label'], 'Pilih tanggal dari kalender');

    const ponsel = gambar({ ponsel: true });
    assert.equal(ponsel.type.name, 'Drawer');
    assert.equal(ponsel.props.anchor, 'bottom');
    assert.equal(ponsel.props.slotProps.paper.role, 'dialog');
  });
});
