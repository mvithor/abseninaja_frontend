// Ubah catatan dan jadwal: server mengganti seluruh daftar murid, jadi mengeluarkan murid lama yang ditolak perlu
// persetujuan tegas. Mode Tambah tidak berubah.
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, teksPohon } from '../../utils/ujiKomponen.js';
import { ID_MURID, MURID, TIRUAN_BK, buatLingkungan, catatan, galat } from './ujiBk.js';

let m;
before(async () => {
  m = await muatModulUji({
    tujuan: 'src/components/jurnal-bk/useMuridTujuan.js',
    form: 'src/apps/guru-bk/jurnal/JurnalForm.jsx',
    dialog: 'src/apps/guru-bk/jadwal/JadwalFormDialog.jsx',
  }, { tiruan: TIRUAN_BK });
});

let env;
beforeEach(() => { env = buatLingkungan(); });
afterEach(() => env.tutup());

const OPSI = { id: ID_MURID, nama: MURID.nama, nis: MURID.nis, kelas: MURID.kelas };
const LAIN = { id: '99999999-9999-4999-8999-999999999999', nama: 'Murid Lain', nis: '9', kelas: { id: 8, nama: 'X-2' } };
const TETAP = { id: '88888888-8888-4888-8888-888888888888', nama: 'Murid Tetap', nis: '8', kelas: { id: 8, nama: 'X-2' } };
const LAMA = [OPSI, LAIN, TETAP];

/** GET profil lewat `useMuridTujuan` sungguhan: status 403/404 menolak id, tanpa status membuktikannya lagi. */
const periksa = async (id, status) => {
  env.jawab = () => {
    if (status) throw galat(status);
    return { data: { id } };
  };
  const layar = env.pasang(() => { m.tujuan.useMuridTujuan(id); return null; });
  layar.render();
  await layar.tunggu();
  layar.bongkar();
};

const pemilih = (pohon) => cariNama(pohon, 'SiswaBinaanAutocomplete').props;
const persetujuan = (pohon) => cariNama(pohon, 'PersetujuanKeluar');
/** Isi kotak persetujuan yang sungguh dirender, beserta aksi centangnya. */
const kotak = (pohon) => {
  const el = persetujuan(pohon);
  const isi = env.pasang(el.type, el.props).render();
  const label = cariNama(isi, 'FormControlLabel').props;
  return {
    teks: teksPohon(isi),
    dicentang: label.control.props.checked,
    centang: (checked) => label.control.props.onChange({ target: { checked } }),
  };
};

const JURNAL = {
  nama: 'Ubah catatan',
  objek: 'catatan',
  buka: (lama, kiriman, batal) => {
    const entri = lama && catatan({
      rahasia: false, bisa_ubah: true, siswa: lama, tanggal: '2026-12-02', jam_mulai: '08:00', jam_selesai: null,
      judul: 'Judul uji panjang', kategori: { kode: 'pribadi' }, status: { kode: 'selesai' }, tindak_lanjut: null,
    });
    const props = entri
      ? { entri }
      : { nilaiAwal: { kategori: 'pribadi', judul: 'Judul uji panjang', jam_mulai: '08:00' } };
    const layar = env.pasang(m.form.default, { ...props, onSubmit: (p) => kiriman.push(p), onCancel: batal });
    return layar;
  },
  render: (layar) => layar.render(),
  simpan: (pohon) => ({
    ditahan: Boolean(cariNama(pohon, 'SubmitButton').props.disabled),
    klik: () => cariSemua(pohon, (el) => el.props.component === 'form')[0].props.onSubmit({ preventDefault() {} }),
  }),
  batal: (pohon) => cariNama(pohon, 'CancelButton').props.onClick(),
};

const JADWAL = {
  nama: 'Ubah jadwal',
  objek: 'jadwal',
  buka: (lama, kiriman, batal) => {
    const jadwal = lama && {
      id: '44444444-4444-4444-8444-444444444444', tanggal: '2026-12-02', jam_mulai: '09:00', jam_selesai: '09:45',
      topik: 'Topik sesi uji', jenis_layanan: { kode: 'konseling_individu' }, siswa: lama,
    };
    const props = jadwal ? { jadwal } : { awal: {} };
    const layar = env.pasang(m.dialog.default, { ...props, onClose: batal, onSuccess() {} });
    layar.kiriman = kiriman;
    return layar;
  },
  render: (layar) => {
    globalThis.__uji.useMutation = () => ({ mutate: (p) => layar.kiriman.push(p), isPending: false });
    return layar.render();
  },
  simpan: (pohon) => {
    const props = cariSemua(pohon, (el) => el.props.variant === 'contained' && el.props.onClick)[0].props;
    return { ditahan: Boolean(props.disabled), klik: props.onClick };
  },
  batal: (pohon) => cariSemua(pohon, (el) => el.props.children === 'Batal')[0].props.onClick(),
};

for (const jenis of [JURNAL, JADWAL]) {
  describe(jenis.nama, () => {
    let kiriman;
    let dibatalkan;
    const buka = (lama = LAMA) => jenis.buka(lama, kiriman, () => { dibatalkan += 1; });
    const ids = () => kiriman.map((p) => p.siswa_ids);
    beforeEach(() => { kiriman = []; dibatalkan = 0; });

    it('tanpa penolakan: tidak ada persetujuan dan Simpan terbuka', () => {
      const pohon = jenis.render(buka());
      assert.equal(persetujuan(pohon), null);
      assert.equal(jenis.simpan(pohon).ditahan, false);
    });

    it('murid lama ditolak: Simpan ditahan sampai disetujui, lalu terkirim tanpa mereka', async () => {
      const layar = buka();
      jenis.render(layar);
      await periksa(ID_MURID, 404);
      let pohon = jenis.render(layar);
      assert.equal(jenis.simpan(pohon).ditahan, true);
      const isi = kotak(pohon);
      assert.ok(isi.teks.includes(
        `1 murid sudah di luar kelas binaan. Menyimpan akan mengeluarkan mereka dari ${jenis.objek} ini.`,
      ), isi.teks);
      assert.equal(isi.dicentang, false);
      jenis.simpan(pohon).klik();
      assert.deepEqual(ids(), []);

      isi.centang(true);
      pohon = jenis.render(layar);
      assert.equal(kotak(pohon).dicentang, true);
      assert.equal(jenis.simpan(pohon).ditahan, false);
      jenis.simpan(pohon).klik();
      assert.deepEqual(ids(), [[LAIN.id, TETAP.id]]);
    });

    it('persetujuan gugur bila daftar yang ditolak berubah, termasuk kembali ke daftar semula', async () => {
      const layar = buka();
      jenis.render(layar);
      await periksa(ID_MURID, 403);
      kotak(jenis.render(layar)).centang(true);

      await periksa(LAIN.id, 404);
      let pohon = jenis.render(layar);
      assert.equal(persetujuan(pohon).props.jumlah, 2);
      assert.equal(persetujuan(pohon).props.disetujui, false);
      assert.equal(jenis.simpan(pohon).ditahan, true);

      await periksa(LAIN.id);
      pohon = jenis.render(layar);
      assert.equal(persetujuan(pohon).props.jumlah, 1);
      assert.equal(persetujuan(pohon).props.disetujui, false, 'persetujuan lama tidak hidup lagi');
      assert.equal(jenis.simpan(pohon).ditahan, true);
    });

    it('mengubah pilihan murid tidak menghilangkan persetujuan yang harus diminta', async () => {
      const layar = buka();
      jenis.render(layar);
      await periksa(ID_MURID, 404);
      pemilih(jenis.render(layar)).onChange([LAIN]);
      const pohon = jenis.render(layar);
      assert.equal(persetujuan(pohon)?.props.jumlah, 1);
      assert.equal(jenis.simpan(pohon).ditahan, true);

      await periksa(ID_MURID);
      const pulih = jenis.render(layar);
      assert.equal(persetujuan(pulih), null);
      jenis.simpan(pulih).klik();
      assert.deepEqual(ids(), [[LAIN.id, ID_MURID]], 'murid yang aksesnya pulih tidak ikut terlepas');
    });

    it('Batal tidak mengirim apa pun', async () => {
      const layar = buka();
      jenis.render(layar);
      await periksa(ID_MURID, 404);
      jenis.batal(jenis.render(layar));
      assert.equal(dibatalkan, 1);
      assert.deepEqual(ids(), []);
    });

    it('mode Tambah tetap: murid yang ditolak keluar dengan keterangan, tanpa persetujuan', async () => {
      const layar = buka(null);
      pemilih(jenis.render(layar)).onChange([OPSI, LAIN]);
      await periksa(ID_MURID, 404);
      const pohon = jenis.render(layar);
      assert.equal(persetujuan(pohon), null);
      assert.equal(jenis.simpan(pohon).ditahan, false);
      assert.match(teksPohon(pohon), /1 murid dikeluarkan dari isian/);
      assert.deepEqual(pemilih(pohon).value.map((s) => s.id), [LAIN.id]);
    });
  });
}
