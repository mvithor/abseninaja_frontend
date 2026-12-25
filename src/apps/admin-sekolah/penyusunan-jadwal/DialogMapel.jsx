// Tambah dan ubah mata pelajaran (rancangan "mapel"): kode, nama, dan kelas yang mempelajarinya.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeadaanGagal, KeadaanMuat } from '../../../components/ui/Keadaan.jsx';
import { useKonfigSemester } from '../../../portals/konteksLayar.js';
import { useToast } from '../dasbor/umum/konteksToast.js';
import { DialogJadwal, GalatDialog, Info, KakiDialog } from './Bagian.jsx';
import { PESAN_DATA_BERUBAH, dataBerubah } from '../versiData.js';
import { pesanGalat } from './susun.js';
import { bacaMapel, rincianMapel, tambahMapel, ubahMapel } from './tulisMapel.js';
import useSusunan, { segarkanSusunan } from './useSusunan.js';

/** `diajarkan`: mapel kelas yang sudah ada saat dialog dibuka (kosong untuk tambah). */
const Isian = ({ mapel, diajarkan, kelas, onTutup }) => {
  const queryClient = useQueryClient();
  const konfig = useKonfigSemester();
  const toast = useToast();
  const [kode, setKode] = useState(mapel?.kode_mapel ?? '');
  const [nama, setNama] = useState(mapel?.nama_mapel ?? '');
  // Yang disimpan hanya perbuatan pengguna, bukan salinan daftar: `diajarkan` bisa berasal dari simpanan yang usang dan
  // diganti saat dialog terbuka. `tambah`: id kelas yang dicentang. `lepas`: id mapel kelas -> id kelasnya saat dilepas.
  const [tambah, setTambah] = useState(() => new Set());
  const [lepas, setLepas] = useState(() => new Map());
  const [galat, setGalat] = useState('');
  // Versi yang dikirim; diganti sesudah PUT sendiri atau sesudah data terbaru ditampilkan.
  const [versi, setVersi] = useState(mapel?.versi);
  // PUT sudah berhasil tetapi versi barunya belum terbaca (lihat `ubahMapel`).
  const [tertunda, setTertunda] = useState(null);
  // Mapel kelas yang dipindah ke kelas lain sesudah dicentang lepas tidak lagi cocok, jadi tidak ikut dilepas.
  const akanDilepas = (o) => lepas.get(String(o.id)) === String(o.kelas_id);
  const dilepas = diajarkan.filter(akanDilepas);
  const diajar = new Set(diajarkan.map((o) => String(o.kelas_id)));
  const tetap = new Set(diajarkan.filter((o) => !akanDilepas(o)).map((o) => String(o.kelas_id)));
  const tercentang = (id) => (diajar.has(String(id)) ? tetap : tambah).has(String(id));
  const kelasIds = kelas.filter((k) => tercentang(k.id)).map((k) => k.id);

  const bersihkanPilihan = () => {
    setTambah(new Set());
    setLepas(new Map());
  };

  const muatTerbaru = () => bacaMapel(mapel.id).then((kini) => {
    setVersi(kini.versi);
    setTertunda(null);
    setKode(kini.kode_mapel);
    setNama(kini.nama_mapel);
    bersihkanPilihan();
  }).catch(() => setGalat(`${PESAN_DATA_BERUBAH} Data terbaru belum dapat dimuat, tutup lalu buka lagi.`));

  const simpan = useMutation({
    // Saat mengubah, server hanya menambah: yang dikirim kelas tambahan saja, supaya kelas yang sudah dilepas sesi lain
    // tidak ditambahkan lagi dari daftar usang.
    mutationFn: () => (mapel
      ? ubahMapel({ ...mapel, versi, tertunda }, { kode, nama, kelasIds: kelasIds.filter((id) => !diajar.has(String(id))) }, dilepas, konfig)
      : tambahMapel({ kode, nama, kelasIds, semuaKelas: kelasIds.length === kelas.length }, konfig)),
    onMutate: () => setGalat(''),
    onSuccess: (hasil) => {
      segarkanSusunan(queryClient);
      if (hasil?.gagal?.length) {
        if (hasil.versi) setVersi(hasil.versi);
        setTertunda(hasil.tertunda ?? null);
        setGalat(`Mata pelajaran disimpan, tetapi kelas ini belum dilepas. ${hasil.gagal.join(' ')}`);
        return hasil.basi ? muatTerbaru() : undefined;
      }
      toast({ judul: 'Mata pelajaran disimpan', teks: `${nama.trim()} siap dipilihkan gurunya.` });
      onTutup();
      return undefined;
    },
    onError: (err) => {
      if (mapel && dataBerubah(err)) {
        segarkanSusunan(queryClient);
        setGalat(PESAN_DATA_BERUBAH);
        return muatTerbaru();
      }
      setGalat(pesanGalat(err, 'Terjadi kesalahan saat menyimpan mata pelajaran.'));
      return undefined;
    },
  });

  const setCentang = (ids, nyala) => {
    const sasaran = new Set(ids.map(String));
    setTambah((lama) => {
      const baru = new Set(lama);
      sasaran.forEach((id) => (nyala && !diajar.has(id) ? baru.add(id) : baru.delete(id)));
      return baru;
    });
    setLepas((lama) => {
      const baru = new Map(lama);
      diajarkan.filter((o) => sasaran.has(String(o.kelas_id))).forEach((o) => (nyala
        ? baru.delete(String(o.id))
        : baru.set(String(o.id), String(o.kelas_id))));
      return baru;
    });
  };
  const lengkap = kode.trim() && nama.trim() && (kelas.length === 0 || kelasIds.length > 0 || Boolean(mapel));

  return (
    <DialogJadwal
      onTutup={onTutup}
      sibuk={simpan.isPending}
      judul={mapel ? 'Ubah mata pelajaran' : 'Tambah mata pelajaran'}
      sub="Mata pelajaran berlaku untuk seluruh sekolah"
      kaki={(
        <KakiDialog
          keterangan={`${kelasIds.length} kelas dipilih`}
          onBatal={onTutup}
          onSimpan={() => simpan.mutate()}
          sibuk={simpan.isPending}
          bisa={Boolean(lengkap)}
        />
      )}
    >
      <div className="js-dk">
        <label>
          <span className="js-h">Kode</span>
          <input value={kode} maxLength={10} placeholder="Contoh: MTK" onChange={(e) => setKode(e.target.value.toUpperCase())} />
        </label>
        <label>
          <span className="js-h">Nama mata pelajaran</span>
          <input value={nama} placeholder="Contoh: Matematika" onChange={(e) => setNama(e.target.value)} />
        </label>
      </div>
      <div className="js-f">
        <div className="js-hh">
          <span className="js-h">Diajarkan di kelas</span>
          <span className="js-hb">
            <button
              type="button" className="js-ln" disabled={kelasIds.length === kelas.length}
              onClick={() => setCentang(kelas.map((k) => k.id), true)}
            >
              Pilih semua
            </button>
            <button
              type="button" className="js-ln" disabled={kelasIds.length === 0}
              onClick={() => setCentang(kelas.map((k) => k.id), false)}
            >
              Batalkan semua
            </button>
          </span>
        </div>
        <div className="js-pil t3">
          {kelas.map((k) => (
            <button type="button" key={k.id} aria-pressed={tercentang(k.id)} onClick={() => setCentang([k.id], !tercentang(k.id))}>
              {k.nama_kelas}
            </button>
          ))}
        </div>
        {kelas.length === 0 && <p className="js-pt">Belum ada kelas.</p>}
        {dilepas.length > 0 && (
          <Info jenis="salah" peran="status">
            <b>{`${dilepas.length} kelas akan dilepas.`}</b> Guru dilepas dan jam di jadwalnya ikut dihapus saat disimpan.
          </Info>
        )}
      </div>
      <GalatDialog pesan={galat} />
    </DialogJadwal>
  );
};

Isian.propTypes = {
  mapel: PropTypes.object, diajarkan: PropTypes.array.isRequired, kelas: PropTypes.array.isRequired,
  onTutup: PropTypes.func.isRequired,
};

const KOSONG = [];

/** `mapel` null = tambah. Ubah menunggu daftar kelas yang sekarang mempelajarinya. */
const DialogMapel = ({ mapel, onTutup }) => {
  const d = useSusunan(['kelas']);
  const rincian = useQuery({ ...rincianMapel(mapel?.id), enabled: Boolean(mapel) });
  const gagal = d.kelas.galat || (mapel && rincian.isError);
  const siap = d.kelas.data && (!mapel || rincian.data);
  // Penyegaran yang gagal di belakang layar tidak membuang isian yang sedang terbuka.
  if (siap) {
    return <Isian mapel={mapel} diajarkan={mapel ? rincian.data : KOSONG} kelas={d.kelas.data} onTutup={onTutup} />;
  }
  return (
    <DialogJadwal onTutup={onTutup} judul={mapel ? 'Ubah mata pelajaran' : 'Tambah mata pelajaran'} sub="Mata pelajaran berlaku untuk seluruh sekolah">
      {gagal
        ? <KeadaanGagal judul="Daftar kelas belum dapat dimuat" onUlang={() => { d.kelas.ulang(); rincian.refetch(); }} />
        : <KeadaanMuat teks="Memuat daftar kelas" />}
    </DialogJadwal>
  );
};

DialogMapel.propTypes = { mapel: PropTypes.object, onTutup: PropTypes.func.isRequired };

export default DialogMapel;
