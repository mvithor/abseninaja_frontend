import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, Typography } from '@mui/material';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import { unduhFile } from 'src/components/perangkat-ajar/perangkatAjarApi';
import { penyimpanKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import { bacaPerangkatAjar, terapkanPerangkatAjar } from '../api';
import DialogPerangkat from './DialogPerangkat';
import {
  BELUM_PASTI_DITUTUP, GALAT_BELUM_PASTI, daftarGanti, halanganTerapkan, hasilSah, pratinjauSah, perangkatTersedia, ringkasHasil,
  sasaranTerpilih, susunBadan, tafsirGalatBaca, tafsirGalatTerapkan, ubahPilihan, urlWordAsli,
} from './perangkat';

const sesi = () => penyimpanKunciHasilTidakPasti.sesi();

/**
 * Keadaan satu pembacaan pratinjau beserta pilihan guru atasnya; diatur ulang setiap pratinjau diminta lagi, sehingga
 * centang tidak pernah terbawa ke versi, sidik, atau penanda lain.
 */
const BACAAN = Object.freeze({
  memuat: false, data: null, galatBaca: null, pilih: Object.freeze([]), diperiksa: false, revisi: false, pakaiAmbang: false, konfirmasi: false,
  // Akhir kiriman atas pratinjau ini: keterangannya, badan yang menunggu dikirim ulang, dan apakah buntu.
  catatan: null, tertunda: null, buntu: false,
  // Unduhan Word asli atas pratinjau ini gagal.
  galatWord: false,
});
// `hasil`: pesan di halaman, di luar dialog. Tidak ikut diatur ulang oleh pemuatan data kelas.
const AWAL = Object.freeze({
  id: null, buka: false, versiDiminta: null, jeda: null, sembunyi: false, sibuk: false, hasil: null, ...BACAAN,
});

const JAWABAN_TIDAK_TERBACA = Object.freeze({ severity: 'error', teks: 'Jawaban server tidak dapat dibaca.', ulang: 'sama' });

/** Keterangan jeda dari terapkan untuk dialog yang dibuka lagi: pratinjaunya sudah dibuang dan belum boleh dibaca. */
const jedaKiriman = (belumPasti) => ({
  severity: 'warning',
  teks: `${belumPasti ? 'Belum pasti apakah struktur sudah diterapkan. ' : ''}Server sedang sibuk.`,
  ulang: 'sama',
});

/**
 * "Gunakan perangkat ajar" pada satu kelas dari Abseninaja (28.4). GET pratinjau mengurai berkas di server, jadi hanya
 * dikirim oleh tindakan guru: tidak oleh render, fokus jendela, atau pemuatan ulang data kelas.
 *
 * `tampil`: tombolnya ditampilkan (tab Struktur, atau kelas yang strukturnya masih kosong).
 */
export default function PerangkatAjarKelas({
  kelasId, kelas, kemampuan, tampil, onBerubah, onAksesBerubah, onIsiManual,
}) {
  // Seluruh keadaan menempel pada kelas yang dibuka (`id`): kelas lain mulai dari awal.
  const [status, setStatus] = useState({ ...AWAL, id: kelasId });
  const s = status.id === kelasId ? status : { ...AWAL, id: kelasId };
  const ubah = (id, perubahan) => setStatus((lama) => (lama.id === id ? { ...lama, ...perubahan } : lama));
  /** GET yang masih berjalan; dibuka lagi selagi berjalan memakai yang sama (server memegang satu pekerjaan per guru). */
  const berjalan = useRef(null);
  /** GET yang jawabannya sedang ditunggu layar. */
  const diminta = useRef(null);
  /** Jawaban sibuk berturut-turut, untuk jeda tanpa `Retry-After` (28.1). */
  const sibukKe = useRef(0);
  const nomorJeda = useRef(0);
  /** Penanda kelas yang sedang tampil: berganti bersama kelasnya, `null` sesudah komponen terbongkar. */
  const tampilan = useRef(null);
  /** Kunci sinkron POST: klik atau Enter ganda terjadi sebelum React mengomit `sibuk`. Berisi penanda tampilannya. */
  const mengirim = useRef(null);
  /** Satu unduhan Word sekaligus, juga bila dialog ditutup dan dibuka lagi selagi berjalan. */
  const unduhJalan = useRef(false);
  const [mengunduh, setMengunduh] = useState(false);

  useEffect(() => {
    tampilan.current = {};
    sibukKe.current = 0;
    setStatus((lama) => (lama.id === kelasId ? lama : { ...AWAL, id: kelasId }));
    return () => { tampilan.current = null; diminta.current = null; };
  }, [kelasId]);

  // Jeda `Retry-After`: sesudah lewat tombol coba lagi aktif. Tidak ada pengiriman ulang otomatis.
  useEffect(() => {
    if (!s.jeda) return undefined;
    const timer = setTimeout(() => ubah(kelasId, { jeda: null }), s.jeda.detik * 1000);
    return () => clearTimeout(timer);
    // Sekali per jeda; `ubah` fungsi baru tiap render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.jeda?.nomor]);

  const jedaBaru = (detik) => {
    if (!detik) return null;
    nomorJeda.current += 1;
    return { nomor: nomorJeda.current, detik };
  };

  const muat = (versiId, bawa) => {
    const id = kelasId;
    const awal = sesi();
    const lama = berjalan.current;
    const sama = lama && lama.id === id && lama.versiId === versiId && lama.sesi === awal;
    if (sama && diminta.current === lama) return;
    const permintaan = sama ? lama : { id, versiId, sesi: awal };
    diminta.current = permintaan;
    ubah(id, { ...BACAAN, memuat: true, versiDiminta: versiId, jeda: null, ...bawa });
    if (sama) return;
    berjalan.current = permintaan;

    // Jawaban untuk layar yang sudah ditutup, pilihan lain, kelas lain, atau sesi lain dibuang.
    const sah = () => {
      if (berjalan.current === permintaan) berjalan.current = null;
      if (diminta.current !== permintaan || sesi() !== awal) return false;
      diminta.current = null;
      return true;
    };
    const gagal = (error) => {
      const t = error ? tafsirGalatBaca(error, { versiId, ke: sibukKe.current + 1 }) : JAWABAN_TIDAK_TERBACA;
      sibukKe.current = t.detik ? sibukKe.current + 1 : 0;
      ubah(id, { memuat: false, galatBaca: t, jeda: jedaBaru(t.detik) });
      if (t.muatKelas) onBerubah();
      if (t.akses) onAksesBerubah();
    };
    bacaPerangkatAjar(id, versiId).then(
      (data) => {
        if (!sah()) return;
        if (!pratinjauSah(data)) { gagal(null); return; }
        sibukKe.current = 0;
        ubah(id, { memuat: false, data, sesiData: awal });
      },
      (error) => { if (sah()) gagal(error); },
    );
  };

  if (!perangkatTersedia(kelas, kemampuan)) return null;

  const buka = () => {
    if (s.buka) return;
    // Masih dalam jeda dari jawaban sibuk: tampilkan keterangannya, tanpa permintaan sebelum jedanya lewat. Pesan di
    // halaman dibiarkan, karena belum ada pratinjau baru yang menjawabnya.
    ubah(kelasId, { buka: true, hasil: s.jeda ? s.hasil : null });
    if (s.jeda) return;
    muat(null);
  };
  const sedangKirim = () => mengirim.current !== null && mengirim.current === tampilan.current;

  const tutup = () => {
    if (sedangKirim()) return;
    diminta.current = null;
    const sembunyi = s.sembunyi || s.data?.keadaan === 'tidak_berlaku';
    // Menutup dialog tidak menghapus kabar bahwa nasib kiriman belum diketahui.
    const hasil = s.tertunda?.belumPasti ? { severity: 'warning', judul: BELUM_PASTI_DITUTUP, baris: [] } : s.hasil;
    const sisaJeda = s.jeda
      ? { jeda: s.jeda, galatBaca: s.galatBaca ?? jedaKiriman(s.tertunda?.belumPasti), versiDiminta: s.versiDiminta }
      : {};
    ubah(kelasId, { ...AWAL, id: kelasId, sembunyi, hasil, ...sisaJeda });
  };

  /** Pilihan tidak berubah selagi mengirim, atau selagi badan yang sama menunggu dikirim ulang. */
  const pilihanGuru = (perubahan) => { if (!sedangKirim() && !s.tertunda) ubah(kelasId, perubahan); };

  const kirim = async (badan) => {
    if (sedangKirim()) return;
    const id = kelasId;
    const bacaan = s;
    const milik = tampilan.current;
    const awal = sesi();
    mengirim.current = milik;
    ubah(id, { sibuk: true, konfirmasi: false, catatan: null, tertunda: null, jeda: null });
    let jawaban;
    let error = null;
    try {
      jawaban = await terapkanPerangkatAjar(id, badan);
    } catch (e) {
      error = e;
    } finally {
      if (mengirim.current === milik) mengirim.current = null;
    }
    // Jawaban terlambat: komponen terbongkar, kelas berganti, atau akun berganti selagi mengirim.
    if (tampilan.current !== milik || sesi() !== awal) return;
    if (!error && hasilSah(jawaban)) {
      sibukKe.current = 0;
      ubah(id, { ...AWAL, id, hasil: ringkasHasil(jawaban, bacaan.data?.sasaran) });
      onBerubah();
      return;
    }
    // Badan yang sama dikirim lagi sesudah hasil belum pasti: jawabannya belum tentu menjelaskan kiriman pertama.
    const sesudahBelumPasti = bacaan.tertunda?.belumPasti === true;
    const t = error
      ? tafsirGalatTerapkan(error, { ke: sibukKe.current + 1, sasaran: bacaan.data?.sasaran, sesudahBelumPasti })
      : GALAT_BELUM_PASTI;
    sibukKe.current = t.detik ? sibukKe.current + 1 : 0;
    const catatan = { severity: t.severity, teks: t.teks, rincian: t.rincian };
    if (t.akses) onAksesBerubah();
    if (t.muatKelas) onBerubah();
    if (t.jenis === 'muatSama' || t.jenis === 'muatBawaan') {
      ubah(id, { sibuk: false });
      muat(t.jenis === 'muatSama' ? bacaan.versiDiminta : null, { catatan });
      return;
    }
    const baruBelumPasti = t.jenis === 'belumPasti';
    ubah(id, {
      sibuk: false,
      catatan,
      buntu: t.jenis === 'buntu',
      tertunda: baruBelumPasti || t.jenis === 'ulang' ? { badan, belumPasti: baruBelumPasti || sesudahBelumPasti } : null,
      jeda: jedaBaru(t.detik),
    });
    // Mungkin sudah tersimpan: data kelas dibaca lagi, pratinjau dan badannya dibiarkan untuk dikirim ulang.
    if (baruBelumPasti) onBerubah();
  };

  // Pratinjau dan pilihan milik akun yang membacanya; sesudah akun berganti tidak pernah dikirim.
  const milikSesi = () => s.sesiData === sesi();
  const bolehTerapkan = () => !sedangKirim() && !s.tertunda && !s.buntu && milikSesi() && !halanganTerapkan(s.data, kelasId, s);

  const terapkan = () => {
    if (!bolehTerapkan()) return;
    // Ada kelas yang strukturnya akan diganti: minta persetujuan dulu; baru sesudahnya `ganti: true`.
    if (daftarGanti(s.data, sasaranTerpilih(s.data, kelasId, s.pilih), s.pakaiAmbang).length) ubah(kelasId, { konfirmasi: true });
    else kirim(susunBadan(s.data, kelasId, s, false));
  };
  const setujuiGanti = () => { if (s.konfirmasi && bolehTerapkan()) kirim(susunBadan(s.data, kelasId, s, true)); };
  const ulangKirim = () => { if (s.tertunda && !s.jeda && milikSesi()) kirim(s.tertunda.badan); };

  const bukaWord = async () => {
    const url = urlWordAsli(s.data?.sumber);
    if (!url || unduhJalan.current || !milikSesi()) return;
    const id = kelasId;
    const { data } = s;
    unduhJalan.current = true;
    setMengunduh(true);
    ubah(id, { galatWord: false });
    try {
      await unduhFile(url, data.sumber.nama_word ?? 'kktp.docx');
    } catch {
      // Hanya pratinjau yang meminta unduhan itu yang menampilkan galatnya.
      setStatus((lama) => (lama.id === id && lama.data === data ? { ...lama, galatWord: true } : lama));
    } finally {
      unduhJalan.current = false;
      setMengunduh(false);
    }
  };

  if ((!tampil && !s.buka && !s.hasil) || (s.sembunyi && !s.buka)) return null;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="contained" onClick={buka} sx={{ minHeight: 40, textTransform: 'none', width: { xs: '100%', sm: 'auto' } }}>
          Gunakan perangkat ajar
        </Button>
      </Box>
      {s.hasil && (
        <AlertOtomatis severity={s.hasil.severity} durasi={0} tombolTutup pemicu={s.hasil} onTutup={() => ubah(kelasId, { hasil: null })}>
          <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{s.hasil.judul}</Typography>
          {s.hasil.baris.length > 0 && (
            <Box component="ul" tabIndex={0} aria-label="Hasil tiap kelas" sx={{ m: 0, mt: 0.5, pl: 2.5, maxHeight: 200, overflowY: 'auto', overflowWrap: 'anywhere' }}>
              {s.hasil.baris.map((b) => <li key={b}>{b}</li>)}
            </Box>
          )}
        </AlertOtomatis>
      )}
      <DialogPerangkat
        buka={s.buka}
        kelasId={kelasId}
        kelas={kelas}
        keadaan={s}
        mengunduh={mengunduh}
        onBukaWord={bukaWord}
        onTutup={tutup}
        onPilihBerkas={(versiId) => { if (!sedangKirim() && !s.tertunda) muat(versiId); }}
        onCobaLagi={() => { if (!s.jeda) muat(s.galatBaca?.ulang === 'bawaan' ? null : s.versiDiminta); }}
        onIsiManual={() => { if (!sedangKirim()) { tutup(); onIsiManual(); } }}
        onCentangSasaran={(sasaranId, nyala) => pilihanGuru({ pilih: ubahPilihan(s.data, kelasId, s.pilih, sasaranId, nyala) })}
        onDiperiksa={(diperiksa) => pilihanGuru({ diperiksa })}
        onRevisi={(revisi) => pilihanGuru({ revisi })}
        onPakaiAmbang={(pakaiAmbang) => pilihanGuru({ pakaiAmbang })}
        onTerapkan={terapkan}
        onSetujuGanti={setujuiGanti}
        onUlangKirim={ulangKirim}
        onTutupCatatan={() => ubah(kelasId, { catatan: null })}
        onBatalGanti={() => ubah(kelasId, { konfirmasi: false })}
      />
    </Box>
  );
}

PerangkatAjarKelas.propTypes = {
  kelasId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  kelas: PropTypes.object.isRequired,
  kemampuan: PropTypes.arrayOf(PropTypes.string),
  tampil: PropTypes.bool.isRequired,
  onBerubah: PropTypes.func.isRequired,
  onAksesBerubah: PropTypes.func.isRequired,
  onIsiManual: PropTypes.func.isRequired,
};
