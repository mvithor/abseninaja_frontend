import { useRef } from 'react';
import PropTypes from 'prop-types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { labelSemester } from 'src/components/perangkat-ajar/useSemesterTerpilih';
import { isKonflik, pesanGalat, WAKA_API } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import axiosInstance from 'src/utils/axiosInstance';
import DialogWaka from '../tampilan/DialogWaka.jsx';
import { jamTitik, tglTampil } from './aturanTenggat.js';
import BlokJenis from './BlokJenis.jsx';
import { segarkanTenggat } from './kueriTenggat.js';
import './tenggat.css';

/** `belum` = penugasan yang belum mengunggah jenis ini; kosong bila ringkasan tidak termuat. */
const DialogHapusTenggat = ({ deadline, belum, onTutup, onSelesai, onGagal }) => {
  const queryClient = useQueryClient();
  const mengirimRef = useRef(false);
  const mutation = useMutation({
    // Tanpa jaringan permintaan gagal dengan pesan, tidak ditunda lalu terkirim sendiri nanti.
    networkMode: 'always',
    mutationFn: async () => (await axiosInstance.delete(`${WAKA_API}/perangkat-ajar/deadline/${deadline.id}`)).data,
    onSuccess: () => {
      segarkanTenggat(queryClient);
      onSelesai();
    },
    onError: (err) => {
      if (isKonflik(err)) segarkanTenggat(queryClient);
      onGagal(pesanGalat(err, 'Terjadi kesalahan saat menghapus tenggat'));
    },
    onSettled: () => { mengirimRef.current = false; },
  });

  const hapus = () => {
    if (mengirimRef.current) return;
    mengirimRef.current = true;
    mutation.mutate();
  };

  return (
    <DialogWaka
      buka garis lebar={460} sibuk={mutation.isPending} onTutup={onTutup} kelas="wk-tg"
      judul="Hapus tenggat?" sub={`Semester ${labelSemester(deadline.semester_ajaran)}`}
      kaki={(
        <>
          <button type="button" className="dabt lunak" data-tutup onClick={onTutup} disabled={mutation.isPending}>Batal</button>
          <button type="button" className="dabt tg-bahaya" onClick={hapus} disabled={mutation.isPending}>
            {mutation.isPending ? 'Menghapus...' : 'Hapus tenggat'}
          </button>
        </>
      )}
    >
      <BlokJenis judul={deadline.jenis?.label || '-'}>
        <p>Tenggat {tglTampil(deadline.tanggal_deadline)}, {jamTitik(deadline.jam_deadline)}</p>
      </BlokJenis>
      <p className="tg-tny">
        Tanpa tenggat, unggahan jenis ini tidak akan terkunci otomatis.
        {belum > 0 && ` Masih ada ${belum} penugasan yang belum mengunggah.`}
      </p>
    </DialogWaka>
  );
};

DialogHapusTenggat.propTypes = {
  deadline: PropTypes.object.isRequired,
  belum: PropTypes.number,
  onTutup: PropTypes.func.isRequired,
  onSelesai: PropTypes.func.isRequired,
  onGagal: PropTypes.func.isRequired,
};

export default DialogHapusTenggat;
