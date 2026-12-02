import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button } from '@mui/material';
import { penyimpanKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import { bacaPerangkatAjar, terapkanPerangkatAjar } from '../api';
import DialogPerangkat from './DialogPerangkat';
import {
  daftarGanti, halanganTerapkan, pratinjauSah, perangkatTersedia, sasaranTerpilih, susunBadan, tafsirGalatBaca, ubahPilihan,
} from './perangkat';

const sesi = () => penyimpanKunciHasilTidakPasti.sesi();

/**
 * Keadaan satu pembacaan pratinjau beserta pilihan guru atasnya; diatur ulang setiap pratinjau diminta lagi, sehingga
 * centang tidak pernah terbawa ke versi, sidik, atau penanda lain.
 */
const BACAAN = Object.freeze({
  memuat: false, data: null, galatBaca: null, pilih: Object.freeze([]), diperiksa: false, revisi: false, konfirmasi: false,
});
const AWAL = Object.freeze({
  id: null, buka: false, versiDiminta: null, jeda: null, sembunyi: false, sibuk: false, ...BACAAN,
});

const JAWABAN_TIDAK_TERBACA = Object.freeze({ severity: 'error', teks: 'Jawaban server tidak dapat dibaca.', ulang: 'sama' });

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
  /** Kunci sinkron POST: klik atau Enter ganda terjadi sebelum React mengomit `sibuk`. Berisi id kelasnya. */
  const mengirim = useRef(null);

  useEffect(() => {
    diminta.current = null;
    sibukKe.current = 0;
    setStatus((lama) => (lama.id === kelasId ? lama : { ...AWAL, id: kelasId }));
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

  const muat = (versiId) => {
    const id = kelasId;
    const awal = sesi();
    const lama = berjalan.current;
    const sama = lama && lama.id === id && lama.versiId === versiId && lama.sesi === awal;
    if (sama && diminta.current === lama) return;
    const permintaan = sama ? lama : { id, versiId, sesi: awal };
    diminta.current = permintaan;
    ubah(id, { ...BACAAN, memuat: true, versiDiminta: versiId, jeda: null });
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
        ubah(id, { memuat: false, data });
      },
      (error) => { if (sah()) gagal(error); },
    );
  };

  if (!perangkatTersedia(kelas, kemampuan)) return null;

  const buka = () => {
    if (s.buka) return;
    ubah(kelasId, { buka: true });
    // Masih dalam jeda dari jawaban sibuk: tampilkan keterangannya, tanpa permintaan sebelum jedanya lewat.
    if (s.jeda && s.galatBaca) return;
    muat(null);
  };
  const sedangKirim = () => mengirim.current === kelasId;

  const tutup = () => {
    if (sedangKirim()) return;
    diminta.current = null;
    const sembunyi = s.sembunyi || s.data?.keadaan === 'tidak_berlaku';
    ubah(kelasId, { ...AWAL, id: kelasId, sembunyi, ...(s.jeda ? { jeda: s.jeda, galatBaca: s.galatBaca, versiDiminta: s.versiDiminta } : {}) });
  };

  const pilihanGuru = (perubahan) => { if (!sedangKirim()) ubah(kelasId, perubahan); };

  const kirim = async (ganti) => {
    if (sedangKirim() || halanganTerapkan(s.data, kelasId, s)) return;
    const id = kelasId;
    const badan = susunBadan(s.data, id, s, ganti);
    mengirim.current = id;
    ubah(id, { sibuk: true, konfirmasi: false });
    try {
      await terapkanPerangkatAjar(id, badan);
    } finally {
      mengirim.current = null;
    }
    ubah(id, { ...AWAL, id });
    onBerubah();
  };

  const terapkan = () => {
    if (sedangKirim() || halanganTerapkan(s.data, kelasId, s)) return;
    // Ada kelas yang strukturnya akan diganti: minta persetujuan dulu; baru sesudahnya `ganti: true`.
    if (daftarGanti(s.data, sasaranTerpilih(s.data, kelasId, s.pilih)).length) ubah(kelasId, { konfirmasi: true });
    else kirim(false);
  };

  if ((!tampil && !s.buka) || (s.sembunyi && !s.buka)) return null;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="contained" onClick={buka} sx={{ minHeight: 40, textTransform: 'none', width: { xs: '100%', sm: 'auto' } }}>
          Gunakan perangkat ajar
        </Button>
      </Box>
      <DialogPerangkat
        buka={s.buka}
        kelasId={kelasId}
        kelas={kelas}
        keadaan={s}
        onTutup={tutup}
        onPilihBerkas={(versiId) => muat(versiId)}
        onCobaLagi={() => { if (!s.jeda) muat(s.galatBaca?.ulang === 'bawaan' ? null : s.versiDiminta); }}
        onIsiManual={() => { if (!sedangKirim()) { tutup(); onIsiManual(); } }}
        onCentangSasaran={(sasaranId, nyala) => pilihanGuru({ pilih: ubahPilihan(s.data, kelasId, s.pilih, sasaranId, nyala) })}
        onDiperiksa={(diperiksa) => pilihanGuru({ diperiksa })}
        onRevisi={(revisi) => pilihanGuru({ revisi })}
        onTerapkan={terapkan}
        onSetujuGanti={() => { if (s.konfirmasi) kirim(true); }}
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
