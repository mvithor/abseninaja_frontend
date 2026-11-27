// Logo sekolah menurut backend komit 00a2eb2: field `logo`, satu berkas, jenis `logo_sekolah`
// (JPEG, PNG, WebP, HEIC, paling besar 4 MiB), `POST` dan `DELETE /identitas-sekolah/logo`.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BATAS_LOGO_BYTE,
  bacaGalatLogo,
  hapusLogo,
  periksaBerkasLogo,
  ringkasanLogoSesudahMuatUlang,
  unggahLogo,
} from './logoSekolah.js';
import { kirimUnggah } from '../../../utils/unggah.js';

const berkas = (name, type, size = 1000) => ({ name, type, size });

describe('periksaBerkasLogo', () => {
  it('menerima empat jenis gambar server, termasuk HEIC tanpa tipe MIME', () => {
    for (const satu of [
      berkas('a.png', 'image/png'), berkas('a.jpg', 'image/jpeg'), berkas('a.webp', 'image/webp'),
      berkas('a.HEIC', ''),
    ]) assert.equal(periksaBerkasLogo(satu), '');
  });

  it('batas tepat 4 MiB sah, satu byte lebih ditolak', () => {
    assert.equal(BATAS_LOGO_BYTE, 4194304);
    assert.equal(periksaBerkasLogo(berkas('a.png', 'image/png', 4194304)), '');
    assert.match(periksaBerkasLogo(berkas('a.png', 'image/png', 4194305)), /4 MiB/);
  });

  it('menolak SVG, PDF, GIF, dan berkas kosong', () => {
    for (const satu of [
      berkas('a.svg', 'image/svg+xml'), berkas('a.pdf', 'application/pdf'), berkas('a.gif', 'image/gif'),
      berkas('a.png', 'image/png', 0),
    ]) assert.notEqual(periksaBerkasLogo(satu), '', satu.name);
  });
});

describe('permintaan logo', () => {
  const identitas = { nama: 'S', wilayah: {}, kop: { pratinjau: [] }, logo: { url: 'https://x' } };

  it('unggah mengirim tepat satu field logo lewat pembantu unggah', async () => {
    let kirim;
    const hasil = await unggahLogo(new Blob(['x'], { type: 'image/png' }), {
      kirim: async (opsi) => {
        kirim = opsi;
        return { data: { msg: 'Logo sekolah berhasil disimpan.', data: identitas } };
      },
    });
    assert.equal(kirim.metode, 'post');
    assert.equal(kirim.url, '/api/v1/admin-sekolah/identitas-sekolah/logo');
    assert.deepEqual([...kirim.data.keys()], ['logo']);
    assert.deepEqual(hasil, { pesan: 'Logo sekolah berhasil disimpan.', identitas });
  });

  it('hapus memanggil DELETE rute logo', async () => {
    let url;
    const hasil = await hapusLogo({
      delete: async (u) => {
        url = u;
        return { data: { msg: 'Logo sekolah berhasil dihapus.', data: { ...identitas, logo: null } } };
      },
    });
    assert.equal(url, '/api/v1/admin-sekolah/identitas-sekolah/logo');
    assert.equal(hasil.identitas.logo, null);
  });

  it('200 berbadan bukan identitas pada POST dan DELETE bukan sukses, melainkan belum pasti', async () => {
    const asing = async () => ({ status: 200, data: '<html>Masuk ke jaringan</html>' });
    for (const janji of [
      () => hapusLogo({ delete: asing }),
      () => unggahLogo(new File(['x'], 'l.png', { type: 'image/png' }), { kirim: asing }),
      () => hapusLogo({ delete: async () => ({ status: 200, data: { msg: 'ok' } }) }),
    ]) {
      await assert.rejects(janji, (err) => {
        assert.equal(bacaGalatLogo(err).hasilTidakPasti, true);
        return true;
      });
    }
  });
});

describe('bacaGalatLogo', () => {
  const galat = (status, data, headers = {}) => ({ response: { status, data, headers } });

  it('penolakan jenis, ukuran, dan isi berkas memakai pesan server dan pasti tidak tersimpan', () => {
    for (const [status, kode] of [[415, 'TIPE_TIDAK_DIDUKUNG'], [413, 'UKURAN_MELEBIHI_BATAS'], [422, 'BERKAS_RUSAK'],
      [422, 'UNGGAHAN_LOGO_TIDAK_SAH'], [422, 'LOGO_WAJIB']]) {
      const hasil = bacaGalatLogo(galat(status, { msg: `Pesan ${kode}`, kode }));
      assert.deepEqual(hasil, { hasilTidakPasti: false, kode, pesan: `Pesan ${kode}` });
    }
  });

  it('503 antrean unggah dan konversi sibuk ditolak sebelum apa pun disimpan, jadi tidak mengunci', () => {
    for (const kode of ['UNGGAHAN_SIBUK', 'KONVERSI_SIBUK']) {
      const hasil = bacaGalatLogo(galat(503, { msg: 'Sibuk.', kode }, { 'retry-after': '5' }));
      assert.equal(hasil.hasilTidakPasti, false);
      assert.equal(hasil.pesan, 'Sibuk.');
    }
  });

  it('putus jaringan dan 5xx lain belum pasti', () => {
    for (const err of [new Error('Network Error'), galat(502, { msg: 'Penyimpanan berkas gagal.', kode: 'PENYIMPANAN_GAGAL' }),
      galat(500, { msg: 'x', kode: 'IDENTITAS_GAGAL' }), galat(503, { msg: 'Layanan autentikasi sedang bermasalah.' })]) {
      const hasil = bacaGalatLogo(err);
      assert.equal(hasil.hasilTidakPasti, true);
      assert.match(hasil.pesan, /belum dapat dipastikan/);
    }
  });
});

describe('unggahLogo bersama kirimUnggah', () => {
  it('503 ber-Retry-After tanpa kode sibuk dikirim sekali lalu mengunci sebagai belum pasti', async () => {
    let kiriman = 0;
    const klien = {
      request: async () => {
        kiriman += 1;
        throw Object.assign(new Error('503'), {
          response: { status: 503, data: '<html>503</html>', headers: { 'retry-after': '1' } },
        });
      },
    };
    const kirim = (opsi) => kirimUnggah({ ...opsi, klien, tunda: async () => {} });
    await assert.rejects(unggahLogo(new File(['x'], 'l.png', { type: 'image/png' }), { kirim }), (err) => {
      assert.equal(bacaGalatLogo(err).hasilTidakPasti, true);
      return true;
    });
    assert.equal(kiriman, 1);
  });
});

describe('ringkasanLogoSesudahMuatUlang', () => {
  const data = (versi, url) => ({ kop: { versi }, logo: url ? { url } : null });

  it('versi kop yang tidak naik berarti server belum mencatat perubahan logo', () => {
    assert.match(ringkasanLogoSesudahMuatUlang({ versi: 3 }, data(3, 'u')), /belum mencatat perubahan/);
  });

  it('versi naik berarti data berubah dan keadaan logo disebut', () => {
    assert.match(ringkasanLogoSesudahMuatUlang({ versi: 3 }, data(4, 'u')), /berubah.*memiliki logo/);
    assert.match(ringkasanLogoSesudahMuatUlang({ versi: 3 }, data(4, null)), /berubah.*tanpa logo/);
  });
});
