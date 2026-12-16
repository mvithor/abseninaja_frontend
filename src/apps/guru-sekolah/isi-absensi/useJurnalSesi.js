// Keadaan jurnal satu sesi. Web hanya untuk isian pertama: formulir ada bila blok belum punya jurnal di jam mana pun dan
// absensi semua jamnya tersimpan (`bolehBaru`); jurnal yang sudah ada (`jurnalId`) hanya dilihat. Draf tetap ada selama
// kiriman gagal; bila ternyata sudah diisi di tempat lain, isian tadi ditampilkan untuk dibaca, tidak dikirim ulang.
import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { rekamSesi } from '../../../utils/cacheSesi.js';
import {
  ISIAN_KOSONG, MAKS_TP, badanKirim, berubah, daftarTp, isianAwal, periksaIsian, tpTersimpan, uraiPilihan,
} from './aturanJurnal.js';
import { alasanBacaSaja, jamBlok } from './aturanJam.js';
import { uraiGalat } from './galatIsi.js';
import { blokSama, kirimIsian, muatDaftarJam } from './kirimAbsensi.js';
import { OPSI_DATA_SESI, PESAN_BLOK } from './useAbsensiSesi.js';

const PESAN_SUDAH = 'Jurnal sesi ini sudah diisi, jadi isian ini tidak dikirim. Koreksi lewat aplikasi ponsel.';
const TANPA_KUNCI = () => '';

const useJurnalSesi = ({
  api, userId, blok, tanggal, jamIds, jurnalId, bolehBaru, aktif, onTersimpan, onBerubah, alasanKunci = TANPA_KUNCI,
}) => {
  const klien = useQueryClient();
  const [draf, setDraf] = useState(null);
  const [tidakTerkirim, setTidakTerkirim] = useState(null);
  const [sudahAda, setSudahAda] = useState(false);
  const [hasil, setHasil] = useState(null);
  const [mengirim, setMengirim] = useState(false);
  const mengirimRef = useRef(false);

  const kunciPilihan = ['guru-isi-pilihan', userId, blok.id, tanggal];
  const pilihan = useQuery({
    ...OPSI_DATA_SESI,
    queryKey: kunciPilihan,
    queryFn: () => api.pilihan({ jadwal_pelajaran_id: blok.id, tanggal }).then(uraiPilihan),
    enabled: aktif,
  });
  const detail = useQuery({
    ...OPSI_DATA_SESI, queryKey: ['guru-isi-jurnal', userId, jurnalId], queryFn: () => api.jurnal(jurnalId), enabled: aktif && Boolean(jurnalId),
  });

  const bisaTulis = !jurnalId && bolehBaru && !sudahAda && !alasanBacaSaja(blok);
  let isi = draf ?? ISIAN_KOSONG;
  if (jurnalId) isi = detail.data ? isianAwal(detail.data) : ISIAN_KOSONG;
  // Tetap dijaga walau sesi keburu tertutup: yang sudah diketik tidak hilang diam-diam.
  const kotor = !jurnalId && draf !== null && berubah(ISIAN_KOSONG, draf);
  const tersedia = daftarTp(pilihan.data);
  // TP tersimpan yang sudah tidak ada di struktur tetap tampil (salinan teksnya).
  const tpBasi = jurnalId ? tpTersimpan(detail.data).filter((t) => !tersedia.some((x) => x.id === t.id)) : [];

  const ubah = (perubahan) => {
    if (mengirimRef.current || !bisaTulis) return;
    setHasil(null);
    setDraf((lama) => ({ ...ISIAN_KOSONG, ...lama, ...perubahan }));
  };
  const alih = (bidang, nilai) => ubah({ [bidang]: isi[bidang].includes(nilai) ? isi[bidang].filter((x) => x !== nilai) : [...isi[bidang], nilai] });
  const alihTp = (id) => {
    if (!isi.tp.includes(id) && isi.tp.length >= (pilihan.data?.maksTp ?? MAKS_TP)) return;
    alih('tp', id);
  };

  const tolak = (pesan, lain) => setHasil({ jenis: 'galat', pesan, ...lain });
  const tutup = (pesan) => {
    setTidakTerkirim(draf);
    setSudahAda(true);
    setDraf(null);
    setHasil({ jenis: 'info', pesan });
    onBerubah();
  };

  const tangani = async (galat) => {
    const g = uraiGalat(galat);
    if (galat?.tersimpan?.length) {
      tutup(`Jurnal baru tersimpan untuk sebagian jam: ${g.pesan} Lengkapi lewat aplikasi ponsel.`);
      return;
    }
    if (g.jenis === 'jurnal_ada') { tutup(PESAN_SUDAH); return; }
    if (g.jenis === 'blok') { tolak(PESAN_BLOK); onBerubah(); return; }
    if (g.jenis === 'pilihan') {
      const baru = (await pilihan.refetch())?.data;
      if (baru) setDraf((lama) => (lama?.tp ? { ...lama, tp: lama.tp.filter((id) => daftarTp(baru).some((t) => t.id === id)) } : lama));
    }
    tolak(g.pesan, { detik: g.detik, belumAda: g.jenis === 'belum_ada', akses: g.jenis === 'akses' });
  };

  const simpan = async () => {
    if (mengirimRef.current || !bisaTulis) return;
    const masihSah = rekamSesi();
    const konfig = { sesiMasihSama: masihSah };
    if (alasanKunci()) { tolak(alasanKunci()); return; }
    const salah = periksaIsian(pilihan.data, isi);
    if (salah) { tolak(salah); return; }
    mengirimRef.current = true;
    setMengirim(true);
    setHasil(null);
    try {
      // Dibaca ulang tepat sebelum kirim: belum berjurnal, susunan jam sama, dan absensi semua jam masih ada.
      const [mentah, daftar] = await Promise.all([
        api.pilihan({ jadwal_pelajaran_id: blok.id, tanggal }, konfig), muatDaftarJam({ api, jamIds, tanggal, konfig }),
      ]);
      if (!masihSah()) return;
      if (mentah?.meta?.jurnal_ada) { tutup(PESAN_SUDAH); return; }
      if (!blokSama(mentah?.meta?.blok_jadwal_ids ?? jamIds, jamIds)) { tolak(PESAN_BLOK); onBerubah(); return; }
      if (!daftar.every((d) => d?.data?.some((r) => r.absensi_mapel_id))) {
        tolak('Absensi semua jam belum tersimpan, jadi jurnal belum dikirim. Periksa lewat aplikasi ponsel.');
        return;
      }
      const segar = uraiPilihan(mentah);
      if (isi.tp.some((id) => !daftarTp(segar).some((t) => t.id === id))) {
        klien.setQueryData(kunciPilihan, segar);
        setDraf((lama) => ({ ...lama, tp: lama.tp.filter((id) => daftarTp(segar).some((t) => t.id === id)) }));
        tolak('Daftar tujuan pembelajaran berubah. Periksa pilihan, lalu simpan lagi.');
        return;
      }
      if (alasanKunci()) { tolak(alasanKunci()); return; }
      const r = await kirimIsian({
        kirim: (badan) => api.kirimJurnal(badan, konfig), jadwalId: blok.id, jamIds,
        kirimBlok: Boolean(jamBlok(blok)?.every((j) => j.terpisah)), isi: { tanggal, ...badanKirim(segar, isi) },
      });
      if (!masihSah()) return;
      setDraf(null);
      setHasil(jamIds.every((id) => r.tersimpan.includes(String(id)))
        ? { jenis: 'berhasil', pesan: 'Jurnal tersimpan.' }
        : { jenis: 'info', pesan: 'Jurnal baru tersimpan untuk sebagian jam. Lengkapi lewat aplikasi ponsel.' });
      onTersimpan(r.jawaban.flatMap((j) => j?.data ?? []));
    } catch (galat) {
      if (masihSah()) await tangani(galat);
    } finally {
      mengirimRef.current = false;
      setMengirim(false);
    }
  };

  return {
    pilihan, detail, isi, kotor, mengirim, hasil, tpBasi, sudahAda, tidakTerkirim, bacaSaja: !bisaTulis, adaDraf: draf !== null,
    siap: Boolean(pilihan.data && (!jurnalId || detail.data)),
    ubah, alihTp, alihKegiatan: (kode) => alih('kegiatan', kode), simpan,
  };
};

export default useJurnalSesi;
