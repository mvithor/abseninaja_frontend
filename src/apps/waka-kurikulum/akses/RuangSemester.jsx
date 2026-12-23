// Pemilih semester layar jadwal dan penugasan di portal Waka. Semester aktif: layar berjalan seperti biasa. Semester
// berikutnya: isi dipasang ulang dengan simpanan kueri sendiri (data dua semester tidak pernah tercampur) dan rute yang
// disebut kontrak diberi `semester_id` selama layar itu terpasang.
import { Fragment, useLayoutEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, MenuItem } from '@mui/material';
import CustomTextField from '../../../components/forms/theme-elements/CustomTextField.jsx';
import axiosInstance from '../../../utils/axiosInstance.js';
import { buatKlienKueri } from '../../../utils/klienKueri.js';
import { PORTAL_WAKA, aksesLayar } from '../../../portals/aksesLayar.js';
import { KonteksSemesterSusun } from '../../../portals/konteksLayar.js';
import { JALUR_SEMESTER, LAYAR_BERSEMESTER, pasangSemester, semesterBerikutnya } from './semesterSusun.js';

const RuangSemester = ({ kunci, userId, children }) => {
  const [pilihan, setPilihan] = useState('');
  const navigate = useNavigate();
  const klienUtama = useQueryClient();
  const bersemester = LAYAR_BERSEMESTER.includes(kunci);
  const daftar = useQuery({
    queryKey: ['waka-semester-susun', userId],
    queryFn: async () => (await axiosInstance.get(JALUR_SEMESTER)).data?.data ?? [],
    enabled: bersemester,
  });
  const opsi = semesterBerikutnya(daftar.data);
  const terpilih = bersemester ? opsi.find((s) => s.id === pilihan) : undefined;
  const id = terpilih?.id ?? '';
  const klienSemester = useMemo(() => (id ? buatKlienKueri() : null), [id]);
  // Efek tata letak: terpasang sebelum kueri di bawahnya berjalan.
  useLayoutEffect(() => (id ? pasangSemester(axiosInstance, id) : undefined), [id]);

  const ganti = (e) => {
    setPilihan(e.target.value);
    // Halaman tambah, ubah, dan rincian milik semester sebelumnya: kembali ke daftar.
    navigate(aksesLayar(PORTAL_WAKA).alamat(kunci));
  };

  return (
    <>
      {bersemester && daftar.isError && (
        <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={() => daftar.refetch()}>Coba lagi</Button>}>
          Daftar semester belum dapat dimuat.
        </Alert>
      )}
      {bersemester && opsi.length > 0 && (
        <Box sx={{ mb: 2, maxWidth: 360 }}>
          <CustomTextField
            select
            fullWidth
            id="semester-susun"
            label="Semester yang disusun"
            value={id}
            onChange={ganti}
            slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
          >
            <MenuItem value="">Semester aktif</MenuItem>
            {opsi.map((s) => <MenuItem key={s.id} value={s.id}>{`${s.label} (belum aktif)`}</MenuItem>)}
          </CustomTextField>
        </Box>
      )}
      {id && (
        <Alert severity="info" sx={{ mb: 2 }}>
          {`Sedang menyusun ${terpilih.label}, semester yang belum aktif.`}
        </Alert>
      )}
      <QueryClientProvider client={klienSemester ?? klienUtama}>
        <KonteksSemesterSusun.Provider value={Boolean(id)}>
          <Fragment key={id}>{children}</Fragment>
        </KonteksSemesterSusun.Provider>
      </QueryClientProvider>
    </>
  );
};

RuangSemester.propTypes = {
  kunci: PropTypes.string.isRequired,
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  children: PropTypes.node.isRequired,
};

export default RuangSemester;
