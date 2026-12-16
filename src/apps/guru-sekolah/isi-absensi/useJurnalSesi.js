// Keadaan jurnal satu sesi: pilihan TP dan kegiatan dari server, jurnal tersimpan (bila ada), draf guru, dan simpan.
import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ISIAN_KOSONG, MAKS_TP, badanKirim, badanUbah, berubah, daftarTp, isianAwal, periksaIsian, tpTersimpan, uraiPilihan,
} from './aturanJurnal.js';
import { uraiGalat } from './galatIsi.js';
import { OPSI_DATA_SESI } from './useAbsensiSesi.js';

const useJurnalSesi = ({ api, userId, blok, tanggal, jurnalId, sasaran, aktif, onTersimpan, onSudahAda }) => {
  const [draf, setDraf] = useState(null);
  const [hasil, setHasil] = useState(null);
  const [mengirim, setMengirim] = useState(false);
  const mengirimRef = useRef(false);

  const pilihan = useQuery({
    ...OPSI_DATA_SESI,
    queryKey: ['guru-isi-pilihan', userId, jurnalId ?? sasaran.jadwal_pelajaran_id, tanggal],
    queryFn: () => api.pilihan(jurnalId ? { jurnal_id: jurnalId } : { jadwal_pelajaran_id: sasaran.jadwal_pelajaran_id, tanggal })
      .then(uraiPilihan),
    enabled: aktif,
  });
  const detail = useQuery({
    ...OPSI_DATA_SESI, queryKey: ['guru-isi-jurnal', userId, jurnalId], queryFn: () => api.jurnal(jurnalId), enabled: aktif && Boolean(jurnalId),
  });

  const awal = jurnalId && detail.data ? isianAwal(detail.data) : ISIAN_KOSONG;
  const isi = draf ?? awal;
  const bolehPilihan = !jurnalId || detail.data?.dapat_ubah_pilihan !== false;
  const kotor = draf !== null && berubah(awal, draf);
  const tersedia = daftarTp(pilihan.data);
  // TP tersimpan yang sudah tidak ada di struktur tetap tampil (salinan teksnya) dan boleh dihapus.
  const tpBasi = tpTersimpan(detail.data).filter((t) => isi.tp.includes(t.id) && !tersedia.some((x) => x.id === t.id));

  const ubah = (perubahan) => {
    if (mengirimRef.current) return;
    setHasil(null);
    setDraf((lama) => ({ ...(lama ?? awal), ...perubahan }));
  };
  const alih = (bidang, nilai) => ubah({ [bidang]: isi[bidang].includes(nilai) ? isi[bidang].filter((x) => x !== nilai) : [...isi[bidang], nilai] });
  const alihTp = (id) => {
    if (!isi.tp.includes(id) && isi.tp.length >= (pilihan.data?.maksTp ?? MAKS_TP)) return;
    alih('tp', id);
  };

  const simpan = async () => {
    if (mengirimRef.current) return;
    const salah = periksaIsian(pilihan.data, isi);
    if (salah) { setHasil({ jenis: 'galat', pesan: salah }); return; }
    const badan = jurnalId ? badanUbah(pilihan.data, awal, isi, { bolehPilihan }) : badanKirim(pilihan.data, isi);
    if (jurnalId && Object.keys(badan).length === 0) { setHasil({ jenis: 'info', pesan: 'Tidak ada perubahan untuk disimpan.' }); return; }
    mengirimRef.current = true;
    setMengirim(true);
    setHasil(null);
    try {
      if (jurnalId) {
        await api.ubahJurnal(jurnalId, badan);
        await detail.refetch();
        setDraf(null);
      } else {
        const r = await api.kirimJurnal({ ...sasaran, tanggal, ...badan });
        const baris = r?.data ?? [];
        setDraf(null);
        onTersimpan((baris.find((x) => x.jadwal_pelajaran_id === blok.id) ?? baris[0])?.id ?? null);
      }
      setHasil({ jenis: 'berhasil', pesan: 'Jurnal tersimpan.' });
    } catch (galat) {
      const g = uraiGalat(galat);
      if (g.jenis === 'jurnal_ada') {
        // Sudah tersimpan (kiriman sebelumnya atau dari ponsel): tidak dikirim ulang, isian di layar dipertahankan.
        setHasil({ jenis: 'info', pesan: 'Jurnal sesi ini sudah tersimpan. Isian di layar belum dikirim; ketuk Batalkan perubahan untuk melihat yang tersimpan.' });
        onSudahAda();
      } else {
        if (g.jenis === 'pilihan') {
          const baru = (await pilihan.refetch())?.data;
          if (baru) setDraf((lama) => lama && { ...lama, tp: lama.tp.filter((id) => daftarTp(baru).some((t) => t.id === id)) });
        }
        setHasil({ jenis: 'galat', pesan: g.pesan, detik: g.detik, belumAda: g.jenis === 'belum_ada' });
      }
    } finally {
      mengirimRef.current = false;
      setMengirim(false);
    }
  };

  return {
    pilihan, detail, isi, kotor, mengirim, hasil, bolehPilihan, tpBasi,
    siap: Boolean(pilihan.data && (!jurnalId || detail.data)),
    ubah, alihTp, alihKegiatan: (kode) => alih('kegiatan', kode), simpan,
    batalkan: () => { if (!mengirimRef.current) { setDraf(null); setHasil(null); } },
  };
};

export default useJurnalSesi;
