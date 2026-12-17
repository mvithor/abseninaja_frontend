// Ubah guru dan Ubah staf: badan PUT dicocokkan dengan salinan aturan `updatePegawaiSchema` server
// (backend: src/controller/admin-sekolah/pegawai/pegawai-controller.js). Server menolak kunci di luar daftar ini.
// Ganti email pegawai tidak memakai sandi (kontrak server 18 Des): server menolak kunci sandi apa pun.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';

process.env.TZ = 'Asia/Jakarta';

let m;
before(async () => {
  m = await muatModulUji({
    guru: 'src/views/apps/admin-sekolah/data-guru/PegawaiGuruEdit.jsx',
    staf: 'src/views/apps/admin-sekolah/data-staf/PegawaiStafEdit.jsx',
    isianGuru: 'src/apps/admin-sekolah/data-guru/Edit/PegawaiEditForm.jsx',
    isianStaf: 'src/apps/admin-sekolah/data-staf/Edit/PegawaiStafEditForm.jsx',
  }, {
    tiruan: {
      'utils/axiosInstance$': 'export default {};',
      'pemilih/PemilihTanggal$': 'export default function PemilihTanggal() { return null; }',
    },
  });
});

const angka = (v) => v !== '' && v !== null && !Number.isNaN(Number(v));
const teksAtauKosong = (v) => v === null || typeof v === 'string';
const teksIsi = (v) => typeof v === 'string' && v !== '';

const ATURAN_DATA = {
  id: { wajib: true, sah: angka },
  kategori_pegawai_id: { wajib: true, sah: angka },
  subkategori_pegawai_id: { sah: (v) => v === null || angka(v) },
  nip: { sah: teksAtauKosong },
  tempat_lahir: { sah: teksAtauKosong },
  alamat: { sah: teksAtauKosong },
  tanggal_lahir: { sah: (v) => v === null || (teksIsi(v) && !Number.isNaN(Date.parse(v))) },
  nomor_telepon: { sah: (v) => v === null || v === '' || /^[0-9]{10,15}$/.test(v) },
  user_id: { wajib: true, sah: angka },
  sekolah_id: { wajib: true, sah: angka },
  User: { wajib: true, sah: (v) => Boolean(v) && typeof v === 'object' },
};
const ATURAN_USER = {
  name: { wajib: true, sah: teksIsi },
  email: { wajib: true, sah: (v) => teksIsi(v) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) },
};

const periksa = (nilai, aturan, jalur) => [
  ...Object.keys(nilai).filter((k) => !aturan[k]).map((k) => `${jalur}.${k} tidak diizinkan`),
  ...Object.entries(aturan).flatMap(([k, a]) => {
    if (nilai[k] === undefined) return a.wajib ? [`${jalur}.${k} wajib`] : [];
    return a.sah(nilai[k]) ? [] : [`${jalur}.${k} tidak sah`];
  }),
];

/** Daftar pelanggaran seperti `abortEarly: false` di server. Kosong berarti badan diterima. */
const pelanggaran = (badan) => {
  const luar = Object.keys(badan).filter((k) => k !== 'data').map((k) => `${k} tidak diizinkan`);
  if (!badan.data) return ['data wajib', ...luar];
  return [...periksa(badan.data, ATURAN_DATA, 'data'), ...periksa(badan.data.User ?? {}, ATURAN_USER, 'data.User'), ...luar];
};

// Bentuk jawaban GET /pegawai/:id.
const tersimpan = {
  id: 9, user_id: 3, sekolah_id: 1, kategori_pegawai_id: 2, subkategori_pegawai_id: 7,
  nip: '198408032010011001', tempat_lahir: 'Bogor', tanggal_lahir: '1984-08-03', alamat: 'Jalan Uji 1',
  nomor_telepon: '081234567890', url_profil: null, status: 'aktif',
  AkunPegawai: { name: 'Pegawai Uji', email: 'Pegawai@uji.test' },
  User: { name: 'Pegawai Uji', email: 'Pegawai@uji.test' },
  name: 'Pegawai Uji', email: 'Pegawai@uji.test',
};

const HALAMAN = {
  guru: { form: 'PegawaiGuruEditForm', prop: 'guruData', isian: 'isianGuru' },
  staf: { form: 'PegawaiStafEditForm', prop: 'stafData', isian: 'isianStaf' },
};

const buka = (jenis, data = tersimpan) => {
  const terkirim = [];
  let mutasi;
  globalThis.__uji = {
    params: { id: String(data.id) },
    queryClient: { invalidateQueries: () => {} },
    useQuery: () => ({ data, isLoading: false, isError: false }),
    useMutation: (opsi) => {
      mutasi = opsi;
      // Isi badan permintaan seperti yang sampai di server.
      return { mutate: (isi) => terkirim.push(JSON.parse(JSON.stringify(isi))), isPending: false };
    },
  };
  const layar = renderDangkal(m[jenis].default);
  const form = () => cariNama(layar.render(), HALAMAN[jenis].form).props;
  return {
    form,
    isi: (name, value) => form().handleChange({ target: { name, value } }),
    simpan: () => {
      form().handleSubmit({ preventDefault: () => {} });
      return terkirim.at(-1);
    },
    berhasil: (jawaban) => mutasi.onSuccess(jawaban),
    gagal: (galat) => {
      mutasi.onError(galat);
      return cariNama(layar.render(), 'Alerts').props.error;
    },
    terkirim,
  };
};

for (const jenis of ['guru', 'staf']) {
  describe(`ubah ${jenis}: badan PUT`, () => {
    it('diterima skema server tanpa mengubah apa pun', () => {
      const badan = buka(jenis).simpan();
      assert.deepEqual(pelanggaran(badan), []);
      assert.deepEqual(badan, {
        data: {
          id: 9, kategori_pegawai_id: 2, subkategori_pegawai_id: 7, nip: '198408032010011001', tempat_lahir: 'Bogor',
          tanggal_lahir: '1984-08-03', alamat: 'Jalan Uji 1', nomor_telepon: '081234567890', user_id: 3, sekolah_id: 1,
          User: { name: 'Pegawai Uji', email: 'Pegawai@uji.test' },
        },
      });
    });

    it('diterima skema server saat isian pilihan kosong', () => {
      const badan = buka(jenis, {
        ...tersimpan, subkategori_pegawai_id: null, nip: null, tempat_lahir: null, tanggal_lahir: null,
        alamat: null, nomor_telepon: null,
      }).simpan();
      assert.deepEqual(pelanggaran(badan), []);
      assert.equal(badan.data.tanggal_lahir, null);
      assert.equal(badan.data.subkategori_pegawai_id, null);
    });

    it('tanggal pilihan admin dikirim tanpa bergeser', () => {
      const halaman = buka(jenis);
      halaman.isi('tanggal_lahir', new Date(1990, 4, 5));
      assert.equal(halaman.simpan().data.tanggal_lahir, '1990-05-05');
    });

    it('ganti email dikirim tanpa kunci sandi apa pun', () => {
      const halaman = buka(jenis);
      halaman.isi('email', 'baru@uji.test');
      const badan = halaman.simpan();
      assert.deepEqual(badan.data.User, { name: 'Pegawai Uji', email: 'baru@uji.test' });
      assert.deepEqual(pelanggaran(badan), []);
    });

    it('email terkunci dan diberi keterangan tempat mengubahnya', () => {
      globalThis.__uji = { useQuery: () => ({ data: [], isLoading: false }) };
      const pohon = renderDangkal(m[HALAMAN[jenis].isian].default, {
        [HALAMAN[jenis].prop]: { ...tersimpan }, handleChange: () => {}, handleSubmit: () => {},
        handleCancel: () => {}, isLoading: false,
      }).render();
      const [email] = cariSemua(pohon, (el) => el.props.name === 'email');
      assert.equal(email.props.readOnly, true);
      assert.equal(email.props['aria-describedby'], 'email-keterangan');
      const [keterangan] = cariSemua(pohon, (el) => el.props.id === 'email-keterangan');
      assert.equal(teksPohon(keterangan), 'Ubah di menu Pengguna');
    });

    it('isian password saat ini tidak ada lagi', () => {
      globalThis.__uji = { useQuery: () => ({ data: [], isLoading: false }) };
      const pohon = renderDangkal(m[HALAMAN[jenis].isian].default, {
        [HALAMAN[jenis].prop]: { ...tersimpan, email: 'baru@uji.test' }, originalEmail: tersimpan.email,
        handleChange: () => {}, handleSubmit: () => {}, handleCancel: () => {}, isLoading: false,
      }).render();
      const isian = cariSemua(pohon, (el) => typeof el.props.name === 'string').map((el) => el.props.name);
      assert.ok(isian.includes('email') && isian.includes('nip'), isian.join());
      assert.ok(!isian.includes('current_password') && !isian.includes('password'), isian.join());
    });

    it('sesudah sukses isian tidak ditimpa dengan nilai ketikan atau dikosongkan', () => {
      const halaman = buka(jenis);
      halaman.isi('email', 'Baru@uji.test');
      // Jawaban server hanya berisi msg; nilai tersimpan diambil lewat muat ulang kueri.
      halaman.berhasil(jenis === 'guru' ? { msg: 'Pegawai berhasil diperbarui.' } : { data: { msg: 'Pegawai berhasil diperbarui.' } });
      const isian = halaman.form()[HALAMAN[jenis].prop];
      assert.equal(isian.nip, tersimpan.nip);
      assert.equal(isian.alamat, tersimpan.alamat);
      assert.equal(isian.user_id, tersimpan.user_id);
    });
  });

  describe(`ubah ${jenis}: galat server terbaca`, () => {
    const galat = (data) => ({ message: 'Request failed with status code 400', response: { status: 400, data } });

    it('errors berupa array ditampilkan', () => {
      assert.equal(
        buka(jenis).gagal(galat({ errors: ['"data.nip" must be a string', 'Nomor telepon salah'] })),
        '"data.nip" must be a string, Nomor telepon salah',
      );
    });

    it('msg server ditampilkan apa adanya', () => {
      assert.equal(
        buka(jenis).gagal(galat({ msg: 'Email sudah digunakan. Silakan gunakan email lain.' })),
        'Email sudah digunakan. Silakan gunakan email lain.',
      );
      const lintas = 'Akun ini dipakai di lebih dari satu sekolah.';
      assert.equal(
        buka(jenis).gagal({ message: 'Request failed', response: { status: 409, data: { kode: 'AKUN_LINTAS_SEKOLAH', msg: lintas } } }),
        lintas,
      );
    });
  });
}
