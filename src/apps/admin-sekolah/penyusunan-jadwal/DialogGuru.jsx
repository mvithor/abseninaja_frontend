// Tambah dan ubah guru mata pelajaran (rancangan "guru"): kelas, mata pelajaran, lalu guru dicari dan dipilih langsung.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KolomCari } from '../../../components/ui/Alat.jsx';
import { KeadaanGagal, KeadaanMuat } from '../../../components/ui/Keadaan.jsx';
import axiosInstance from '../../../utils/axiosInstance.js';
import { useKonfigSemester } from '../../../portals/konteksLayar.js';
import { useToast } from '../dasbor/umum/konteksToast.js';
import { PESAN_DATA_BERUBAH, dataBerubah, denganVersi } from '../versiData.js';
import { Butir, DialogJadwal, GalatDialog, Info, KakiDialog, Pilih, Subjek } from './Bagian.jsx';
import { barisKbm, jamTitik, pengampuPerOffering, pesanGalat } from './susun.js';
import useSusunan, { segarkanSusunan, useGuruSemua } from './useSusunan.js';

const JALUR = '/api/v1/admin-sekolah/guru-mapel';

/** `awal`: `{ pegawaiId, offeringId, versi }` baris yang diubah, atau null untuk tambah. */
const Isian = ({ id, awal, offeringAwal, kelasAwal, d, guru, galatAwal = '', onBasi, onTutup }) => {
  const queryClient = useQueryClient();
  const konfig = useKonfigSemester();
  const toast = useToast();
  const offering = d.offering.data;
  const pengampu = pengampuPerOffering(d.guruMapel.data);
  const jadwal = barisKbm(d.jadwal.data);
  const lama = awal && offering.find((o) => String(o.id) === String(awal.offeringId));
  const [kelas, setKelas] = useState(() => {
    const o = offering.find((x) => String(x.id) === String(awal?.offeringId ?? offeringAwal));
    return o?.nama_kelas ?? kelasAwal ?? '';
  });
  const [offeringId, setOfferingId] = useState(String(awal?.offeringId ?? offeringAwal ?? ''));
  const [pegawaiId, setPegawaiId] = useState(String(awal?.pegawaiId ?? ''));
  const [cari, setCari] = useState('');
  const [buka, setBuka] = useState('');
  const [galat, setGalat] = useState(galatAwal);

  const dipilih = offering.find((o) => String(o.id) === offeringId);
  const namaLama = awal ? guru.find((g) => String(g.id) === String(awal.pegawaiId))?.nama ?? '' : '';
  // Daftar jadwal hanya mengirim nama guru; nama kembar tidak bisa dibedakan, jadi hitungan dan bentroknya dilewati.
  const kembar = new Set(guru.map((g) => g.nama).filter((n, i, semua) => semua.indexOf(n) !== i));
  const slot = awal && lama ? jadwal.filter((r) => r.kode_offering === lama.kode_offering && r.nama_guru === namaLama) : [];
  const namaKelas = [...new Set(offering.map((o) => o.nama_kelas))].sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));

  const simpan = useMutation({
    mutationFn: async () => {
      const badan = { pegawai_id: Number(pegawaiId), offering_id: offeringId };
      if (!awal) return (await axiosInstance.post(JALUR, badan, konfig)).data;
      return (await axiosInstance.put(denganVersi(`${JALUR}/${id}`, awal.versi), badan, konfig)).data;
    },
    onMutate: () => setGalat(''),
    onSuccess: () => {
      segarkanSusunan(queryClient);
      const nama = guru.find((g) => String(g.id) === pegawaiId)?.nama ?? 'Guru';
      toast({ judul: 'Guru disimpan', teks: `${nama} mengampu ${dipilih.nama_mapel} di ${dipilih.nama_kelas}.` });
      onTutup();
    },
    onError: (err) => {
      if (dataBerubah(err)) {
        onBasi();
        segarkanSusunan(queryClient);
        queryClient.invalidateQueries({ queryKey: ['guruMapelById', id] });
        setGalat(PESAN_DATA_BERUBAH);
        return;
      }
      setGalat(pesanGalat(err, 'Terjadi kesalahan saat menyimpan guru mata pelajaran.'));
    },
  });

  const bentrok = (g) => {
    if (kembar.has(g.nama) || String(g.id) === String(awal?.pegawaiId ?? '')) return '';
    if (pengampu.get(offeringId)?.some((p) => p.nama_guru === g.nama)) return 'Sudah mengajar mapel ini';
    for (const s of slot) {
      const mulai = String(s.waktu).split('-')[0].trim();
      const lain = jadwal.find((r) => r.nama_guru === g.nama && r.hari === s.hari && String(r.waktu).split('-')[0].trim() === mulai);
      if (lain) return `Bentrok ${s.hari} ${jamTitik(mulai)}`;
    }
    return '';
  };
  const tampil = guru.filter((g) => g.nama.toLowerCase().includes(cari.trim().toLowerCase()));
  const berubah = !awal || pegawaiId !== String(awal.pegawaiId) || offeringId !== String(awal.offeringId);

  return (
    <DialogJadwal
      onTutup={onTutup}
      sibuk={simpan.isPending}
      judul={awal ? 'Ubah guru mata pelajaran' : 'Tambah guru mata pelajaran'}
      sub="Guru, mata pelajaran, dan kelas yang diajar"
      kaki={(
        <KakiDialog
          onBatal={onTutup}
          onSimpan={() => simpan.mutate()}
          sibuk={simpan.isPending}
          bisa={Boolean(dipilih && pegawaiId && berubah)}
        />
      )}
    >
      {slot.length > 0 ? (
        <>
          <Subjek judul={lama.nama_mapel} anak={`Kelas ${lama.nama_kelas} · sekarang ${namaLama}`} />
          <Info>{`${slot.length} jam di jadwal ikut pindah ke guru yang baru, jadi kelas dan mapelnya tidak bisa diganti.`}</Info>
        </>
      ) : (
        <>
          <Pilih judul="Kelas" teks={kelas ? `Kelas ${kelas}` : 'Pilih kelas'} buka={buka === 'kelas'} onBuka={() => setBuka(buka === 'kelas' ? '' : 'kelas')}>
            <div className="js-bts tiga" role="radiogroup" aria-label="Kelas">
              {namaKelas.map((k) => (
                <Butir
                  key={k}
                  aktif={k === kelas}
                  teks={k}
                  onClick={() => {
                    setKelas(k);
                    const sama = dipilih && offering.find((o) => o.nama_kelas === k && o.mata_pelajaran_id === dipilih.mata_pelajaran_id);
                    setOfferingId(sama ? String(sama.id) : '');
                    setBuka('');
                  }}
                />
              ))}
            </div>
          </Pilih>
          <Pilih judul="Mata pelajaran" teks={dipilih?.nama_mapel ?? 'Pilih mata pelajaran'} buka={buka === 'mapel'} onBuka={() => setBuka(buka === 'mapel' ? '' : 'mapel')}>
            <div className="js-bts" role="radiogroup" aria-label="Mata pelajaran">
              {offering.filter((o) => o.nama_kelas === kelas).map((o) => (
                <Butir
                  key={o.id}
                  aktif={String(o.id) === offeringId}
                  teks={o.nama_mapel}
                  kecil={pengampu.get(String(o.id))?.map((p) => p.nama_guru).join(', ') || 'Belum ada guru'}
                  onClick={() => { setOfferingId(String(o.id)); setBuka(''); }}
                />
              ))}
              {!kelas && <p className="js-pt">Pilih kelas dulu.</p>}
            </div>
          </Pilih>
        </>
      )}
      <div className="js-f">
        <span className="js-h">Guru</span>
        <KolomCari nilai={cari} onUbah={setCari} petunjuk="Cari nama guru" label="Cari nama guru" />
        <div className="js-ls tinggi" role="radiogroup" aria-label="Guru">
          {tampil.map((g) => {
            const alasan = bentrok(g);
            const unik = !kembar.has(g.nama);
            return (
              <button
                type="button" key={g.id} className="js-o" role="radio" aria-checked={String(g.id) === pegawaiId}
                disabled={Boolean(alasan)} onClick={() => setPegawaiId(String(g.id))}
              >
                <i aria-hidden="true" />
                <span>
                  <b>{g.nama}</b>
                  {unik && <small>{`${d.guruMapel.data.filter((p) => p.nama_guru === g.nama).length} mapel kelas`}</small>}
                </span>
                <em>{alasan || (unik ? `${jadwal.filter((r) => r.nama_guru === g.nama).length} jam di jadwal` : '')}</em>
              </button>
            );
          })}
          {!tampil.length && <p className="js-pt">Tidak ada guru dengan nama itu.</p>}
        </div>
      </div>
      <GalatDialog pesan={galat} />
    </DialogJadwal>
  );
};

Isian.propTypes = {
  id: PropTypes.string, awal: PropTypes.object, offeringAwal: PropTypes.string, kelasAwal: PropTypes.string,
  d: PropTypes.object.isRequired, guru: PropTypes.array.isRequired, galatAwal: PropTypes.string,
  onBasi: PropTypes.func.isRequired, onTutup: PropTypes.func.isRequired,
};

/** `id`: baris yang diubah. `offeringAwal`/`kelasAwal`: isian awal saat menambah. */
const DialogGuru = ({ id, offeringAwal, kelasAwal, onTutup }) => {
  const d = useSusunan(['offering', 'guruMapel', 'jadwal']);
  const guru = useGuruSemua();
  // Data terbaru memasang ulang isian (kunci = versi); pemberitahuannya disimpan di sini supaya tidak ikut hilang.
  const [basi, setBasi] = useState(false);
  const baris = useQuery({
    queryKey: ['guruMapelById', id],
    queryFn: async () => (await axiosInstance.get(`${JALUR}/${id}`)).data?.data ?? null,
    enabled: Boolean(id),
  });
  const gagal = d.offering.galat || d.guruMapel.galat || d.jadwal.galat || guru.isError || (id && baris.isError);
  const siap = d.offering.data && d.guruMapel.data && d.jadwal.data && Array.isArray(guru.data) && (!id || baris.data);

  if (siap && !gagal) {
    const awal = id ? { pegawaiId: baris.data.pegawai?.id ?? '', offeringId: baris.data.offering?.id ?? '', versi: baris.data.versi } : null;
    return (
      <Isian
        key={awal ? String(awal.versi) : 'baru'}
        id={id} awal={awal} offeringAwal={offeringAwal} kelasAwal={kelasAwal} d={d} guru={guru.data} onTutup={onTutup}
        galatAwal={basi ? PESAN_DATA_BERUBAH : ''} onBasi={() => setBasi(true)}
      />
    );
  }
  return (
    <DialogJadwal onTutup={onTutup} judul={id ? 'Ubah guru mata pelajaran' : 'Tambah guru mata pelajaran'} sub="Guru, mata pelajaran, dan kelas yang diajar">
      {gagal ? (
        <KeadaanGagal
          judul="Data guru belum dapat dimuat"
          onUlang={() => { d.offering.ulang(); d.guruMapel.ulang(); d.jadwal.ulang(); guru.refetch(); if (id) baris.refetch(); }}
        />
      ) : <KeadaanMuat teks="Memuat data guru" />}
    </DialogJadwal>
  );
};

DialogGuru.propTypes = { id: PropTypes.string, offeringAwal: PropTypes.string, kelasAwal: PropTypes.string, onTutup: PropTypes.func.isRequired };

export default DialogGuru;
