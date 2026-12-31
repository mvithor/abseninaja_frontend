// Tambah dan ubah jam (rancangan "jam"). Tambah: boleh beberapa hari sekaligus (satu permintaan per hari) dengan jam
// yang menyambung sendiri. Ubah: hari dan jenis terkunci bila jamnya sudah dipakai jadwal.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KolomCari } from '../../../components/ui/Alat.jsx';
import { KeadaanGagal, KeadaanMuat } from '../../../components/ui/Keadaan.jsx';
import PemilihJam from '../../../components/forms/pemilih/PemilihJam.jsx';
import axiosInstance from '../../../utils/axiosInstance.js';
import { useLayar } from '../../../portals/konteksLayar.js';
import { useToast } from '../dasbor/umum/konteksToast.js';
import { PESAN_DATA_BERUBAH, dataBerubah, denganVersi } from '../versiData.js';
import { Butir, DialogJadwal, GalatDialog, Info, KakiDialog, Pilih, TombolBatal } from './Bagian.jsx';
import { KBM, barisKbm, daftar, galatJam, jamDariMenit, jamLanjutan, jamTitik, menit, pesanGalat, susunHari } from './susun.js';
import useSusunan, { segarkanSusunan } from './useSusunan.js';

const JALUR = '/api/v1/admin-sekolah/waktu';

const keTanggal = (jam) => (jam ? new Date(`1970-01-01T${jam.replace('.', ':')}:00`) : null);
const keJam = (d) => (d && !Number.isNaN(d.getTime())
  ? `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`
  : '');

const Isian = ({ id, awal, hariAwal, hari, semuaHari, kategori, jadwal, galatAwal = '', onBasi, onTutup }) => {
  const queryClient = useQueryClient();
  const layar = useLayar('waktu');
  const toast = useToast();
  const namaHari = new Map(semuaHari.map((h) => [String(h.id), h.nama_hari]));
  const [dipilih, setDipilih] = useState(() => {
    if (awal) return [String(awal.hari_id)];
    return hariAwal ? [hariAwal] : [];
  });
  const [jenis, setJenis] = useState(() => String(awal?.kategori_waktu_id ?? kategori.find((k) => k.nama_kategori === KBM)?.id ?? ''));
  // null = mengikuti jam otomatis
  const [isian, setIsian] = useState(() => (awal ? { mulai: jamTitik(awal.jam_mulai), selesai: jamTitik(awal.jam_selesai) } : null));
  const [tersimpan, setTersimpan] = useState('');
  const [buka, setBuka] = useState('');
  const [cari, setCari] = useState('');
  const [galat, setGalat] = useState(galatAwal);
  const [akanHapus, setAkanHapus] = useState(false);

  const otomatis = jamLanjutan(hari, dipilih);
  const { mulai, selesai } = isian ?? otomatis;
  const hariLama = awal ? namaHari.get(String(awal.hari_id)) : '';
  const dipakai = awal
    ? barisKbm(jadwal).filter((r) => r.hari === hariLama && jamTitik(String(r.waktu).split('-')[0]) === jamTitik(awal.jam_mulai)).length
    : 0;
  const tabrakan = dipilih.length ? galatJam(hari, dipilih, mulai, selesai, awal ? id : undefined) : '';
  const kategoriDipilih = kategori.find((k) => String(k.id) === jenis);
  const rentang = `${mulai} - ${selesai}`;

  const simpan = useMutation({
    mutationFn: async () => {
      const badan = (hariId) => ({
        jam_mulai: mulai, jam_selesai: selesai, kategori_waktu_id: kategoriDipilih.id, hari_id: hariId,
      });
      const idHari = (kunci) => semuaHari.find((h) => String(h.id) === kunci)?.id;
      if (awal) {
        await axiosInstance.put(denganVersi(`${JALUR}/${id}`, awal.versi), badan(idHari(dipilih[0])));
        return { berhasil: dipilih, gagal: [] };
      }
      const hasil = { berhasil: [], gagal: [] };
      for (const kunci of dipilih) {
        try {
          // satu jam satu permintaan; berurutan supaya pesan per hari jelas
          await axiosInstance.post(JALUR, badan(idHari(kunci)));
          hasil.berhasil.push(kunci);
        } catch (err) {
          hasil.gagal.push({ kunci, pesan: pesanGalat(err, 'Terjadi kesalahan saat menambahkan data waktu.') });
        }
      }
      return hasil;
    },
    onMutate: () => { setGalat(''); setTersimpan(''); },
    onSuccess: ({ gagal, berhasil }, lanjut) => {
      segarkanSusunan(queryClient);
      queryClient.invalidateQueries({ queryKey: ['waktu'] });
      if (gagal.length) {
        // Sisakan hari yang gagal supaya bisa dicoba lagi tanpa menggandakan yang sudah masuk.
        setDipilih(gagal.map((g) => g.kunci));
        setIsian({ mulai, selesai });
        setGalat(gagal.map((g) => `${namaHari.get(g.kunci)}: ${g.pesan}`).join(' '));
        if (berhasil.length) setTersimpan(`${rentang} (${berhasil.map((k) => namaHari.get(k)).join(', ')})`);
        return;
      }
      toast({ judul: 'Jam disimpan', teks: `${rentang} sudah tersimpan.` });
      if (lanjut !== true) { onTutup(); return; }
      setTersimpan(rentang);
      setIsian({ mulai: selesai, selesai: jamDariMenit(menit(selesai) + menit(selesai) - menit(mulai)) });
    },
    onError: (err) => {
      if (dataBerubah(err)) {
        onBasi();
        queryClient.invalidateQueries({ queryKey: ['waktu', id] });
        setGalat(PESAN_DATA_BERUBAH);
        return;
      }
      setGalat(pesanGalat(err, 'Terjadi kesalahan saat memperbarui waktu.'));
    },
  });

  const hapus = useMutation({
    mutationFn: async () => (await axiosInstance.delete(denganVersi(`${JALUR}/${id}`, awal.versi))).data,
    onMutate: () => setGalat(''),
    onSuccess: () => {
      segarkanSusunan(queryClient);
      toast({ judul: 'Jam dihapus', teks: `${rentang} sudah dihapus.` });
      onTutup();
    },
    onError: (err) => {
      setAkanHapus(false);
      if (dataBerubah(err)) {
        onBasi();
        queryClient.invalidateQueries({ queryKey: ['waktu', id] });
        setGalat(PESAN_DATA_BERUBAH);
        return;
      }
      setGalat(pesanGalat(err, 'Terjadi kesalahan saat menghapus data waktu.'));
    },
  });

  const sibuk = simpan.isPending || hapus.isPending;
  const bisa = dipilih.length > 0 && Boolean(kategoriDipilih) && !tabrakan;
  const atur = (bidang) => (d) => setIsian({ mulai, selesai, [bidang]: keJam(d) });
  const teksHari = () => {
    if (!dipilih.length) return 'Pilih hari';
    if (dipilih.length === semuaHari.length && semuaHari.length > 1) return `Semua hari (${semuaHari.length})`;
    return dipilih.length > 2 ? `${dipilih.length} hari dipilih` : dipilih.map((k) => namaHari.get(k)).join(', ');
  };
  const ubahHari = (kunci) => {
    if (awal) { setDipilih([kunci]); setBuka(''); return; }
    setDipilih((lama) => (lama.includes(kunci) ? lama.filter((x) => x !== kunci) : [...lama, kunci]));
  };
  const bukaTutup = (nama) => () => setBuka(buka === nama ? '' : nama);

  let kaki;
  if (akanHapus) {
    kaki = (
      <>
        <span className="js-n" role="status">Hapus jam ini?</span>
        <TombolBatal onClick={() => setAkanHapus(false)} disabled={sibuk} />
        <button type="button" className="dabt tg-bahaya" onClick={() => hapus.mutate()} disabled={sibuk}>Hapus</button>
      </>
    );
  } else {
    kaki = (
      <KakiDialog
        kiri={(
          <>
            {awal && layar.boleh('hapus') && (
              <button type="button" className="dabt js-hapus" onClick={() => setAkanHapus(true)} disabled={sibuk}>Hapus jam</button>
            )}
            {!awal && (
              <button type="button" className="dabt lunak js-lnj" onClick={() => simpan.mutate(true)} disabled={sibuk || !bisa}>
                Simpan dan lanjut
              </button>
            )}
          </>
        )}
        onBatal={onTutup}
        onSimpan={() => simpan.mutate(false)}
        sibuk={sibuk}
        bisa={bisa}
      />
    );
  }

  return (
    <DialogJadwal
      onTutup={onTutup}
      sibuk={sibuk}
      judul={awal ? 'Ubah jam' : 'Tambah jam'}
      sub={awal ? hariLama : 'Bisa sekaligus untuk beberapa hari'}
      kaki={kaki}
    >
      {tersimpan && <Info jenis="ok" peran="status"><b>{`${tersimpan} tersimpan.`}</b> Isian sudah pindah ke jam berikutnya.</Info>}
      {dipakai > 0 && (
        <Info>{`Jam ini dipakai ${dipakai} kali di jadwal. Hari dan jenisnya terkunci, jam mulai dan selesai boleh diubah.`}</Info>
      )}
      <Pilih judul="Hari" teks={teksHari()} buka={buka === 'hari'} onBuka={bukaTutup('hari')} terkunci={dipakai > 0}>
        {!awal && (
          <span className="js-hb">
            <button type="button" className="js-ln" onClick={() => setDipilih(semuaHari.map((h) => String(h.id)))}>Pilih semua hari</button>
            <button type="button" className="js-ln" onClick={() => setDipilih([])}>Kosongkan pilihan</button>
          </span>
        )}
        <div className="js-bts" role={awal ? 'radiogroup' : 'group'} aria-label="Hari">
          {semuaHari.map((h) => (
            <Butir key={h.id} kotak={!awal} aktif={dipilih.includes(String(h.id))} teks={h.nama_hari} onClick={() => ubahHari(String(h.id))} />
          ))}
        </div>
      </Pilih>
      <Pilih judul="Jenis" teks={kategoriDipilih?.nama_kategori ?? 'Pilih jenis'} buka={buka === 'jenis'} onBuka={bukaTutup('jenis')} terkunci={dipakai > 0}>
        {kategori.length > 6 && <KolomCari nilai={cari} onUbah={setCari} petunjuk="Cari jenis waktu" label="Cari jenis waktu" />}
        <div className="js-bts" role="radiogroup" aria-label="Jenis">
          {kategori.filter((k) => k.nama_kategori.toLowerCase().includes(cari.trim().toLowerCase())).map((k) => (
            <Butir key={k.id} aktif={String(k.id) === jenis} teks={k.nama_kategori} onClick={() => { setJenis(String(k.id)); setBuka(''); }} />
          ))}
          {!kategori.some((k) => k.nama_kategori.toLowerCase().includes(cari.trim().toLowerCase())) && (
            <p className="js-pt">Tidak ada jenis dengan nama itu.</p>
          )}
        </div>
      </Pilih>
      <div className="js-dk dua">
        <div>
          <span className="js-h">Jam mulai</span>
          <PemilihJam id="jam-mulai" keterangan="Jam mulai" value={keTanggal(mulai)} onChange={atur('mulai')} slotProps={{ textField: { size: 'small', inputProps: { 'aria-label': 'Jam mulai' } } }} />
        </div>
        <div>
          <span className="js-h">Jam selesai</span>
          <PemilihJam id="jam-selesai" keterangan="Jam selesai" value={keTanggal(selesai)} jamAcuan={keTanggal(mulai)} onChange={atur('selesai')} slotProps={{ textField: { size: 'small', inputProps: { 'aria-label': 'Jam selesai' } } }} />
        </div>
      </div>
      {!awal && !isian && dipilih.length > 0 && (
        <p className="js-ket">
          {otomatis.acuan
            ? `Terisi otomatis, menyambung jam ${dipilih.length > 1 ? 'paling akhir' : 'terakhir'}: ${otomatis.acuan.hari} ${otomatis.acuan.mulai} - ${otomatis.acuan.selesai}.`
            : 'Belum ada jam di hari itu, dimulai 07.00.'}
        </p>
      )}
      <GalatDialog pesan={galat || (dipilih.length ? tabrakan : '')} />
    </DialogJadwal>
  );
};

Isian.propTypes = {
  id: PropTypes.string, awal: PropTypes.object, hariAwal: PropTypes.string, hari: PropTypes.array.isRequired,
  semuaHari: PropTypes.array.isRequired, kategori: PropTypes.array.isRequired, jadwal: PropTypes.array.isRequired,
  galatAwal: PropTypes.string, onBasi: PropTypes.func.isRequired, onTutup: PropTypes.func.isRequired,
};

/** `id`: jam yang diubah. `hariAwal`: hari yang sudah terpilih saat menambah dari kolomnya. */
const DialogJam = ({ id, hariAwal, onTutup }) => {
  const d = useSusunan(['waktu', 'hari', 'jadwal']);
  // Data terbaru memasang ulang isian (kunci = versi); pemberitahuannya disimpan di sini supaya tidak ikut hilang.
  const [basi, setBasi] = useState(false);
  const kategori = useQuery({
    queryKey: ['kategoriWaktuOptions', 'susun'],
    queryFn: async () => daftar((await axiosInstance.get('/api/v1/admin-sekolah/dropdown/kategori-waktu')).data?.data),
  });
  const baris = useQuery({
    queryKey: ['waktu', id],
    queryFn: async () => (await axiosInstance.get(`${JALUR}/${id}`)).data?.data ?? null,
    enabled: Boolean(id),
  });
  // Semester tanpa jadwal atau libur: jadwal boleh gagal; kunci isian hanya kemudahan, server tetap penjaga.
  const jadwalSiap = d.jadwal.data || d.jadwal.galat;
  const gagal = d.waktu.galat || d.hari.galat || kategori.isError || (id && baris.isError);
  const siap = d.waktu.data && d.hari.data && jadwalSiap && Array.isArray(kategori.data) && (!id || baris.data);
  const judul = id ? 'Ubah jam' : 'Tambah jam';

  if (siap && !gagal) {
    return (
      <Isian
        key={id ? String(baris.data.versi) : 'baru'}
        id={id}
        awal={id ? baris.data : null}
        hariAwal={hariAwal}
        hari={susunHari(d.waktu.data, d.hari.data)}
        semuaHari={d.hari.data}
        kategori={kategori.data}
        jadwal={d.jadwal.data ?? []}
        galatAwal={basi ? PESAN_DATA_BERUBAH : ''}
        onBasi={() => setBasi(true)}
        onTutup={onTutup}
      />
    );
  }
  return (
    <DialogJadwal onTutup={onTutup} judul={judul} sub="Pembagian waktu belajar dan istirahat">
      {gagal ? (
        <KeadaanGagal
          judul="Data jam belum dapat dimuat"
          onUlang={() => { d.waktu.ulang(); d.hari.ulang(); kategori.refetch(); if (id) baris.refetch(); }}
        />
      ) : <KeadaanMuat teks="Memuat data jam" />}
    </DialogJadwal>
  );
};

DialogJam.propTypes = { id: PropTypes.string, hariAwal: PropTypes.string, onTutup: PropTypes.func.isRequired };

export default DialogJam;
