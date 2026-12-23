// Dialog "Tambah tenggat". Jenis yang sudah punya tenggat boleh dipilih: menyimpan mengganti tenggatnya (PATCH).
import { useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { MenuItem } from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import PemilihJam from 'src/components/forms/pemilih/PemilihJam';
import { hmKeTanggal, jamKeHM } from 'src/components/forms/pemilih/formatPemilih';
import { useJenisPerangkat } from 'src/components/perangkat-ajar/useJenisPerangkat';
import { labelSemester } from 'src/components/perangkat-ajar/useSemesterTerpilih';
import {
  formatTanggalYMD, isKonflik, parseTanggalYMD, pesanGalat, WAKA_API,
} from 'src/components/perangkat-ajar/perangkatAjarConfig';
import axiosInstance from 'src/utils/axiosInstance';
import DialogWaka from '../../tampilan/DialogWaka.jsx';
import IkonWaka from '../../tampilan/IkonWaka.jsx';
import { CEPAT_TENGGAT, pratinjauTenggat, tambahHari, tglTampil } from '../aturanTenggat.js';
import { GalatDialog, IsianKeterangan, PratinjauBatas, TombolCepat } from '../IsianTenggat.jsx';
import { segarkanTenggat } from '../kueriTenggat.js';
import '../tenggat.css';

const DeadlinePerangkatAjarForm = ({
  semester, jenisAwal = '', tanggalAwal = '', hariIni, sekarang, onTutup, onSelesai,
}) => {
  const queryClient = useQueryClient();
  const { data: jenisList = [], isLoading: memuatJenis } = useJenisPerangkat(WAKA_API);
  const { data: deadlineSemester = [], isLoading: memuatTenggat } = useQuery({
    queryKey: ['waka-deadline-list', semester.id],
    queryFn: async () => {
      const res = await axiosInstance.get(`${WAKA_API}/perangkat-ajar/deadline`, { params: { semester_ajaran_id: semester.id } });
      return Array.isArray(res.data?.data) ? res.data.data : [];
    },
    refetchOnWindowFocus: false,
  });

  const [formState, setFormState] = useState(() => ({
    jenis: jenisAwal,
    tanggal_deadline: parseTanggalYMD(tanggalAwal),
    jam_deadline: '23:59',
    keterangan: '',
  }));
  const [galat, setGalat] = useState('');
  // Penjaga sinkron: klik ganda sebelum render berikutnya tetap satu permintaan.
  const mengirimRef = useRef(false);
  // Referensi Date stabil antar render selama jamnya sama (MUI membandingkan prop value dengan ===).
  const jamDeadline = useMemo(() => hmKeTanggal(formState.jam_deadline), [formState.jam_deadline]);
  const ubah = (bidang) => (nilai) => setFormState((prev) => ({ ...prev, [bidang]: nilai }));

  const tanggal = formatTanggalYMD(formState.tanggal_deadline);
  const sudahAda = deadlineSemester.find((d) => d.jenis?.kode === formState.jenis);
  const siap = Boolean(formState.jenis && tanggal && formState.jam_deadline) && !memuatTenggat;

  const mutation = useMutation({
    mutationKey: ['tambahDeadlinePerangkatAjar'],
    // Tanpa jaringan permintaan gagal dengan pesan, tidak ditunda lalu terkirim sendiri nanti.
    networkMode: 'always',
    mutationFn: async ({ id, badan }) => {
      const url = `${WAKA_API}/perangkat-ajar/deadline`;
      const res = id ? await axiosInstance.patch(`${url}/${id}`, badan) : await axiosInstance.post(url, badan);
      return res.data;
    },
    // Pemberitahuan memakai nilai yang dikirim, bukan isian saat jawaban tiba.
    onSuccess: (_res, { kode, badan }) => {
      segarkanTenggat(queryClient);
      onSelesai({ kode, tanggal: badan.tanggal_deadline, jam: badan.jam_deadline });
    },
    onError: (error) => {
      if (isKonflik(error)) queryClient.invalidateQueries({ queryKey: ['waka-deadline-list'] });
      setGalat(pesanGalat(error, 'Terjadi kesalahan saat menambahkan tenggat'));
    },
    onSettled: () => { mengirimRef.current = false; },
  });

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!siap || mengirimRef.current) return;
    mengirimRef.current = true;
    setGalat('');
    const keterangan = formState.keterangan.trim();
    const batas = {
      tanggal_deadline: tanggal,
      jam_deadline: formState.jam_deadline,
    };
    const kode = formState.jenis;
    mutation.mutate(sudahAda
      // Isian kosong tidak menghapus keterangan lama: dialog ini tidak menampilkannya.
      ? { id: sudahAda.id, kode, badan: { ...batas, ...(keterangan && { keterangan }) } }
      : { kode, badan: { semester_ajaran_id: semester.id, jenis: kode, ...batas, keterangan } });
  };
  // Selama dikirim, isian dikunci: perubahan sesudahnya tidak ikut tersimpan.
  const sibuk = mutation.isPending;

  return (
    <DialogWaka
      buka garis lebar={560} sibuk={mutation.isPending} onTutup={onTutup} kelas="wk-tg"
      judul="Tambah tenggat" sub={`Semester ${labelSemester(semester)}`}
      kaki={(
        <>
          <button type="button" className="dabt lunak" data-tutup onClick={onTutup} disabled={mutation.isPending}>Batal</button>
          <button type="submit" form="tf-form" className="dabt utama" disabled={!siap || mutation.isPending}>
            {mutation.isPending ? 'Menyimpan...' : 'Simpan tenggat'}
          </button>
        </>
      )}
    >
      <form id="tf-form" className="tg-form" onSubmit={handleSubmit}>
        <div className="tg-ut pilih wk-isian">
          <span className="tg-ut-i" aria-hidden="true"><IkonWaka nama="buku" s={20} /></span>
          <div>
            <label htmlFor="tf-j">Jenis perangkat ajar</label>
            <CustomSelect
              id="tf-j"
              name="jenis"
              value={formState.jenis}
              onChange={(e) => ubah('jenis')(e.target.value)}
              disabled={memuatJenis || sibuk}
              displayEmpty
              fullWidth
            >
              <MenuItem value="" disabled>{memuatJenis ? 'Memuat jenis...' : 'Pilih jenis'}</MenuItem>
              {jenisList.map((j) => {
                const ada = deadlineSemester.find((d) => d.jenis?.kode === j.kode);
                return (
                  <MenuItem key={j.kode} value={j.kode}>
                    {ada ? `${j.label} (sudah ${tglTampil(ada.tanggal_deadline)})` : j.label}
                  </MenuItem>
                );
              })}
            </CustomSelect>
            {sudahAda && (
              <p className="tg-ganti">Jenis ini sudah punya tenggat {tglTampil(sudahAda.tanggal_deadline)}. Menyimpan akan menggantinya.</p>
            )}
          </div>
        </div>
        <div className="tg-bg" role="group" aria-labelledby="tf-h1">
          <h3 id="tf-h1">Batas unggah</h3>
          <div className="tg-2">
            <div className="tg-fl wk-isian">
              <label className="tg-lb" htmlFor="tf-tgl">Tanggal</label>
              <PemilihTanggal id="tf-tgl" name="tanggal_deadline" value={formState.tanggal_deadline} onChange={ubah('tanggal_deadline')} disabled={sibuk} />
            </div>
            <div className="tg-fl wk-isian">
              <label className="tg-lb" htmlFor="tf-jam">Jam (waktu sekolah)</label>
              <PemilihJam id="tf-jam" name="jam_deadline" value={jamDeadline} onChange={(jam) => ubah('jam_deadline')(jamKeHM(jam) ?? '')} disabled={sibuk} />
            </div>
          </div>
          <TombolCepat opsi={CEPAT_TENGGAT} onPilih={(n) => ubah('tanggal_deadline')(parseTanggalYMD(tambahHari(hariIni, n)))} mati={sibuk} />
          <PratinjauBatas isi={pratinjauTenggat({ tanggal, jam: formState.jam_deadline, hariIni, sekarang })} />
        </div>
        <IsianKeterangan nilai={formState.keterangan} onUbah={ubah('keterangan')} mati={sibuk} />
        <GalatDialog pesan={galat} />
      </form>
    </DialogWaka>
  );
};

DeadlinePerangkatAjarForm.propTypes = {
  semester: PropTypes.shape({ id: PropTypes.string.isRequired }).isRequired,
  jenisAwal: PropTypes.string,
  tanggalAwal: PropTypes.string,
  hariIni: PropTypes.string.isRequired,
  sekarang: PropTypes.instanceOf(Date).isRequired,
  onTutup: PropTypes.func.isRequired,
  onSelesai: PropTypes.func.isRequired,
};

export default DeadlinePerangkatAjarForm;
