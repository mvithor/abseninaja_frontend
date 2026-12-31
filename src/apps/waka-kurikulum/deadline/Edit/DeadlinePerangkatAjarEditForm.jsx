// Dialog "Ubah tenggat". Semester dan jenis tidak bisa diubah (satu jenis satu tenggat per semester).
// Pasang dengan `key` id tenggat: isian disalin dari `deadline` saat dipasang.
import { useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import PemilihJam from 'src/components/forms/pemilih/PemilihJam';
import { hmKeTanggal, jamKeHM } from 'src/components/forms/pemilih/formatPemilih';
import { labelSemester } from 'src/components/perangkat-ajar/useSemesterTerpilih';
import {
  formatTanggalYMD, isDeadlineLewat, isKonflik, parseTanggalYMD, pesanGalat, WAKA_API,
} from 'src/components/perangkat-ajar/perangkatAjarConfig';
import axiosInstance from 'src/utils/axiosInstance';
import DialogWaka from '../../tampilan/DialogWaka.jsx';
import { Rangka } from '../../tampilan/Keadaan.jsx';
import { CEPAT_TENGGAT, jamTitik, pratinjauTenggat, tambahHari, tglTampil } from '../aturanTenggat.js';
import BlokJenis from '../BlokJenis.jsx';
import { GalatDialog, IsianKeterangan, PratinjauBatas, TombolCepat } from '../IsianTenggat.jsx';
import { segarkanTenggat } from '../kueriTenggat.js';
import '../tenggat.css';

const DeadlinePerangkatAjarEditForm = ({
  deadline, isLoading = false, galatMuat = '', hariIni, sekarang, onTutup, onSelesai,
}) => {
  const queryClient = useQueryClient();
  const [tanggalIsian, setTanggal] = useState(() => parseTanggalYMD(deadline?.tanggal_deadline));
  const [jam, setJam] = useState(deadline?.jam_deadline || '');
  const [keterangan, setKeterangan] = useState(deadline?.keterangan || '');
  const [galat, setGalat] = useState('');
  const mengirimRef = useRef(false);
  // Hook dipanggil sebelum return dini. Referensi Date stabil antar render selama jamnya sama.
  const jamDeadline = useMemo(() => hmKeTanggal(jam), [jam]);

  const mutation = useMutation({
    // Tanpa jaringan permintaan gagal dengan pesan, tidak ditunda lalu terkirim sendiri nanti.
    networkMode: 'always',
    mutationFn: async (badan) => axiosInstance.patch(`${WAKA_API}/perangkat-ajar/deadline/${deadline.id}`, badan),
    onSuccess: (_res, badan) => {
      segarkanTenggat(queryClient);
      onSelesai({ kode: deadline.jenis?.kode, tanggal: badan.tanggal_deadline, jam: badan.jam_deadline });
    },
    onError: (err) => {
      if (isKonflik(err)) segarkanTenggat(queryClient);
      setGalat(pesanGalat(err, 'Terjadi kesalahan saat memperbarui tenggat'));
    },
    onSettled: () => { mengirimRef.current = false; },
  });

  if (isLoading) {
    return (
      <DialogWaka buka garis lebar={560} onTutup={onTutup} kelas="wk-tg" judul="Ubah tenggat">
        <Rangka tinggi={96} />
        <Rangka />
        <span className="vh" role="status">Memuat tenggat</span>
      </DialogWaka>
    );
  }
  if (!deadline) {
    return (
      <DialogWaka buka garis lebar={560} onTutup={onTutup} kelas="wk-tg" judul="Ubah tenggat">
        <GalatDialog pesan={galatMuat || 'Tenggat tidak ditemukan.'} />
      </DialogWaka>
    );
  }

  const bacaSaja = deadline.semester_ajaran?.is_aktif === false;
  const sudahLewat = isDeadlineLewat(deadline.deadline);
  const tanggal = formatTanggalYMD(tanggalIsian);
  const siap = Boolean(tanggal && jam);
  // Tenggat lewat yang tanggalnya belum diganti sudah dijelaskan kotak peringatan.
  const pratinjau = bacaSaja || (sudahLewat && tanggal === deadline.tanggal_deadline)
    ? null
    : pratinjauTenggat({ tanggal, jam, hariIni, sekarang });

  const handleSubmit = (event) => {
    event.preventDefault();
    if (bacaSaja || !siap || mengirimRef.current) return;
    mengirimRef.current = true;
    setGalat('');
    // "" mengosongkan keterangan; null atau tidak dikirim membuat server mempertahankan nilai lama.
    mutation.mutate({ tanggal_deadline: tanggal, jam_deadline: jam, keterangan: keterangan.trim() });
  };

  return (
    <DialogWaka
      buka garis lebar={560} sibuk={mutation.isPending} onTutup={onTutup} kelas="wk-tg"
      judul="Ubah tenggat" sub={`Semester ${labelSemester(deadline.semester_ajaran)}`}
      kaki={(
        <>
          <button type="button" className="dabt lunak" data-tutup onClick={onTutup} disabled={mutation.isPending}>Batal</button>
          {!bacaSaja && (
            <button type="submit" form="tf-form" className="dabt utama" disabled={!siap || mutation.isPending}>
              {mutation.isPending ? 'Menyimpan...' : 'Simpan perubahan'}
            </button>
          )}
        </>
      )}
    >
      <form id="tf-form" className="tg-form" onSubmit={handleSubmit}>
        <BlokJenis judul={deadline.jenis?.label || '-'}>
          <p>Sekarang {tglTampil(deadline.tanggal_deadline)}, {jamTitik(deadline.jam_deadline)}</p>
        </BlokJenis>
        {bacaSaja && <GalatDialog pesan="Semester ini sudah diarsipkan. Tenggatnya tidak bisa diubah lagi." />}
        {!bacaSaja && sudahLewat && (
          <GalatDialog pesan="Tenggat ini sudah lewat dan unggahan sedang terkunci. Memundurkan tanggal membuka unggahan lagi dan penanda Terlambat dihitung ulang." />
        )}
        <div className="tg-bg" role="group" aria-labelledby="tf-h1">
          <h3 id="tf-h1">Batas unggah</h3>
          <div className="tg-2">
            <div className="tg-fl wk-isian">
              <label className="tg-lb" htmlFor="tf-tgl">Tanggal</label>
              <PemilihTanggal id="tf-tgl" name="tanggal_deadline" value={tanggalIsian} onChange={setTanggal} disabled={bacaSaja} />
            </div>
            <div className="tg-fl wk-isian">
              <label className="tg-lb" htmlFor="tf-jam">Jam (waktu sekolah)</label>
              <PemilihJam id="tf-jam" name="jam_deadline" value={jamDeadline} onChange={(nilai) => setJam(jamKeHM(nilai) ?? '')} disabled={bacaSaja} />
            </div>
          </div>
          {!bacaSaja && <TombolCepat opsi={CEPAT_TENGGAT} onPilih={(n) => setTanggal(parseTanggalYMD(tambahHari(hariIni, n)))} />}
          <PratinjauBatas isi={pratinjau} />
        </div>
        <IsianKeterangan nilai={keterangan} onUbah={setKeterangan} mati={bacaSaja} />
        <GalatDialog pesan={galat} />
      </form>
    </DialogWaka>
  );
};

DeadlinePerangkatAjarEditForm.propTypes = {
  deadline: PropTypes.object,
  isLoading: PropTypes.bool,
  galatMuat: PropTypes.string,
  hariIni: PropTypes.string.isRequired,
  sekarang: PropTypes.instanceOf(Date).isRequired,
  onTutup: PropTypes.func.isRequired,
  onSelesai: PropTypes.func.isRequired,
};

export default DeadlinePerangkatAjarEditForm;
