// Dialog guru piket: pilih atau ganti pengganti, dan batalkan penggantian. Kandidat dibaca sekali per dialog.
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import TagGuru from 'src/apps/guru-sekolah/desain/TagGuru';
import axiosInstance from 'src/utils/axiosInstance';
import { ambilKandidat, batalkanPenggantian, gantiPengganti, kunciPiket, tunjukPengganti } from './apiPiket.js';
import {
  MAKS_ALASAN, MIN_ALASAN, badanTunjuk, guruBerizin, periksaAlasan, pesanDilewati, rentangJam, ulangiPiket, uraiGalatPiket,
} from './aturanPiket.js';
import { hormatiJeda, useSisaJedaPiket } from './jedaPiket.js';
import { akhiriTitik } from './keteranganGanti.js';

const sesiTeks = (b) => `${b.mapel} · ${b.kelas}, ${rentangJam(b)}`;
const angka = (n) => (Number.isFinite(n) ? n : '-');

/** Galat di dasar isi dialog terdorong keluar layar oleh daftar di atasnya: digulirkan ke dalam pandangan tiap kali muncul. */
const useGulirKeGalat = (salah, hasil) => {
  const petak = useRef(null);
  // Dua efek: galat lama yang muncul lagi karena galat validasinya dihapus tidak menggulir selagi pengguna mengetik.
  useEffect(() => { if (salah) petak.current?.scrollIntoView?.({ block: 'nearest' }); }, [salah]);
  useEffect(() => { if (hasil) petak.current?.scrollIntoView?.({ block: 'nearest' }); }, [hasil]);
  return petak;
};

export const DialogPilih = ({ jenis, baris, userId, tindakan, onTutup }) => {
  const ganti = jenis === 'ganti';
  const [pilih, setPilih] = useState(null);
  const [alasan, setAlasan] = useState('');
  const [cari, setCari] = useState('');
  // Objek baru pada tiap penolakan, supaya teks yang sama pun digulirkan lagi.
  const [salah, setSalah] = useState(null);
  const hasil = tindakan.hasil?.tempat === 'dialog' ? tindakan.hasil : null;
  const petakGalat = useGulirKeGalat(salah, hasil);
  const sisa = tindakan.sisa;
  const sisaBaca = useSisaJedaPiket('baca');
  const kandidat = useQuery({
    queryKey: kunciPiket.kandidat(userId, baris.jadwalIds),
    queryFn: hormatiJeda('baca', () => ambilKandidat(axiosInstance, baris.jadwalIds)),
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: ulangiPiket,
  });
  const sekarang = baris.penggantian?.pengganti?.pegawai_id;
  const daftar = kandidat.data?.daftar ?? [];
  const guruAsal = kandidat.data?.guruAsal;
  const kata = cari.trim().toLowerCase();
  const tampil = kata ? daftar.filter((k) => String(k.nama ?? '').toLowerCase().includes(kata)) : daftar;
  const berizin = guruBerizin(baris, guruAsal);
  const sakit = (guruAsal?.jenis_izin ?? baris.izin) === 'Sakit';
  const terpilih = daftar.find((k) => k.pegawai_id === pilih && k.pegawai_id !== sekarang) ?? null;

  const simpan = async () => {
    if (!terpilih) { setSalah({ pesan: 'Pilih guru pengganti.' }); return; }
    const kurang = ganti ? '' : periksaAlasan(berizin, alasan);
    if (kurang) { setSalah({ pesan: kurang }); return; }
    setSalah(null);
    const r = await tindakan.jalankan(async (konfig) => {
      if (ganti) {
        await gantiPengganti(axiosInstance, baris.penggantian.kelompok_id, terpilih.pegawai_id, konfig);
        return { pesan: akhiriTitik(`Guru pengganti sesi ${sesiTeks(baris)} diganti menjadi ${terpilih.nama}`) };
      }
      const data = await tunjukPengganti(axiosInstance, badanTunjuk(baris, terpilih.pegawai_id, alasan), konfig);
      return {
        pesan: `${terpilih.nama} ditugaskan sebagai pengganti sesi ${sesiTeks(baris)}.`,
        catatan: pesanDilewati(baris, data?.dilewati_terisi),
      };
    });
    if (!r) return;
    if (r.tutup) onTutup();
    // Kandidat yang ditolak server dibaca ulang; ALASAN_WAJIB berarti izin guru asal berubah, jadi `guru_asal` juga.
    else if (r.kode === 'PENGGANTI_BENTROK' || r.kode === 'PENGGANTI_TIDAK_SAH') { setPilih(null); kandidat.refetch(); }
    else if (r.kode === 'ALASAN_WAJIB') kandidat.refetch();
  };
  const tutup = () => { if (!tindakan.mengirim) onTutup(); };

  return (
    <DialogLaporan
      buka onTutup={tutup} judul={ganti ? 'Ganti guru pengganti' : 'Pilih guru pengganti'}
      keterangan={`${sesiTeks(baris)}. Guru: ${baris.guruAsal}`}
      kaki={(
        <>
          <button type="button" className="btn-s" disabled={tindakan.mengirim} onClick={tutup}>Batal</button>
          <button type="button" className="btn-p" disabled={tindakan.mengirim || sisa > 0 || daftar.length === 0} onClick={simpan}>
            {tindakan.mengirim ? 'Menyimpan...' : sisa > 0 ? `Coba lagi dalam ${sisa} detik` : ganti ? 'Ganti pengganti' : 'Tugaskan'}
          </button>
        </>
      )}
    >
      <div className="ia">
        {kandidat.isPending && (
          <div className="gr-sk" aria-busy="true">
            <span className="sk" style={{ height: 56, borderRadius: 12 }} />
            <span className="sk" style={{ height: 56, borderRadius: 12 }} />
          </div>
        )}
        {kandidat.isError && (
          <GalatKp judul="Daftar guru belum bisa dimuat" pesan={uraiGalatPiket(kandidat.error).pesan} onUlang={() => kandidat.refetch()} ulangDikunci={sisaBaca} />
        )}
        {kandidat.isSuccess && daftar.length === 0 && (
          <div className="kx-ok"><b>Tidak ada guru yang dapat dipilih</b><span>Tidak ada kandidat pengganti untuk sesi ini.</span></div>
        )}
        {daftar.length > 0 && (
          <>
            <label className="kq">
              <input className="inp" type="search" placeholder="Cari nama guru" aria-label="Cari nama guru" value={cari} onChange={(e) => setCari(e.target.value)} />
            </label>
            <fieldset className="ia-bab">
              <legend>Guru pengganti</legend>
              {tampil.map((k) => (
                <label key={k.pegawai_id}>
                  <input
                    type="radio" name="pengganti" checked={terpilih?.pegawai_id === k.pegawai_id}
                    disabled={tindakan.mengirim || k.pegawai_id === sekarang} onChange={() => { setPilih(k.pegawai_id); setSalah(null); }}
                  />
                  <span>
                    <b>{k.nama || '-'}</b>{' '}
                    {k.sama_mapel && <TagGuru nada="m" teks="Mapel sama" />}{' '}
                    {k.pegawai_id === sekarang && <TagGuru teks="Pengganti sekarang" />}
                    <small className="pk-ket">{`Jam hari ini: ${angka(k.jam_hari_ini)} · Beban penggantian: ${angka(k.beban_penggantian)}`}</small>
                  </span>
                </label>
              ))}
              {tampil.length === 0 && <p className="ia-ket">Tidak ada guru dengan nama itu.</p>}
            </fieldset>
            {!ganti && (
              <label className="pg-fa">
                {berizin ? `Alasan (boleh kosong, guru ${sakit ? 'sakit' : 'izin'})` : `Alasan (wajib, ${MIN_ALASAN} sampai ${MAKS_ALASAN} karakter)`}
                <textarea value={alasan} maxLength={MAKS_ALASAN} disabled={tindakan.mengirim} onChange={(e) => { setAlasan(e.target.value); setSalah(null); }} />
              </label>
            )}
          </>
        )}
        {(salah || hasil) && <div ref={petakGalat} className="kx-er" role="alert">{(salah || hasil).pesan}</div>}
      </div>
    </DialogLaporan>
  );
};

export const DialogBatal = ({ baris, tindakan, onTutup }) => {
  const [alasan, setAlasan] = useState('');
  const hasil = tindakan.hasil?.tempat === 'dialog' ? tindakan.hasil : null;
  const sisa = tindakan.sisa;
  const petakGalat = useGulirKeGalat(null, hasil);
  const nama = baris.penggantian?.pengganti?.nama || '-';
  const tutup = () => { if (!tindakan.mengirim) onTutup(); };
  const batalkan = async () => {
    const r = await tindakan.jalankan(async (konfig) => {
      await batalkanPenggantian(axiosInstance, baris.penggantian.kelompok_id, alasan.trim(), konfig);
      return { pesan: `Penggantian sesi ${sesiTeks(baris)} dibatalkan.` };
    });
    if (r?.tutup) onTutup();
  };

  return (
    <DialogLaporan
      buka onTutup={tutup} judul="Batalkan penggantian?" keterangan={`${sesiTeks(baris)}. Pengganti: ${nama}`}
      kaki={(
        <>
          <button type="button" className="btn-s" disabled={tindakan.mengirim} onClick={tutup}>Tidak jadi</button>
          <button type="button" className="btn-p" disabled={tindakan.mengirim || sisa > 0} onClick={batalkan}>
            {tindakan.mengirim ? 'Membatalkan...' : sisa > 0 ? `Coba lagi dalam ${sisa} detik` : 'Batalkan penggantian'}
          </button>
        </>
      )}
    >
      <label className="pg-fa">
        Alasan (boleh kosong)
        <textarea value={alasan} maxLength={MAKS_ALASAN} disabled={tindakan.mengirim} onChange={(e) => setAlasan(e.target.value)} />
      </label>
      {hasil && <div ref={petakGalat} className="kx-er" role="alert">{hasil.pesan}</div>}
    </DialogLaporan>
  );
};

const PROP = { baris: PropTypes.object.isRequired, tindakan: PropTypes.object.isRequired, onTutup: PropTypes.func.isRequired };
DialogPilih.propTypes = { ...PROP, jenis: PropTypes.oneOf(['tunjuk', 'ganti']).isRequired, userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]) };
DialogBatal.propTypes = PROP;
