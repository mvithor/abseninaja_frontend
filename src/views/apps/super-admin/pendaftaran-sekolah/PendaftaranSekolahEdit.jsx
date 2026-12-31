import PropTypes from 'prop-types';
import { useNavigate, useParams } from 'react-router-dom';
import { Box } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';
import CancelButton from 'src/components/button-group/CancelButton';
import TungguPotretFormEdit from 'src/components/berkas/TungguPotretFormEdit';
import usePotretFormEdit from 'src/components/berkas/usePotretFormEdit';
import { kunciSimpanEdit } from 'src/components/berkas/potretFormEdit';
import axiosInstance from 'src/utils/axiosInstance';
import PendaftaranEditForm from 'src/apps/super-admin/pendaftaran-sekolah/Edit/PendaftaranEditForm';
import {
  ambilPendaftaran,
  kunciDetailPendaftaran,
  ulangiMuatPendaftaran,
} from 'src/apps/super-admin/pendaftaran-sekolah/Edit/permintaanUbahPendaftaran';

/** Formulir hanya dibuat dari data segar sekolah pada URL; selama belum ada, tidak ada yang dapat disimpan. */
const HalamanUbah = ({ id }) => {
  const navigate = useNavigate();
  const { potret, status, galat, cobaLagi } = usePotretFormEdit({
    id,
    queryKey: kunciDetailPendaftaran(id),
    queryFn: () => ambilPendaftaran(axiosInstance, id),
    mutationKey: kunciSimpanEdit('pendaftaran-sekolah', id),
    retry: ulangiMuatPendaftaran,
  });

  return (
    <PageContainer title="Ubah Pendaftaran Sekolah" description="Ubah status dan bentuk pendidikan sekolah">
      <ParentCard title="Ubah Pendaftaran Sekolah">
        {potret ? (
          <PendaftaranEditForm key={potret.versi} id={id} awal={potret.data} />
        ) : (
          <>
            <TungguPotretFormEdit status={status} galat={galat} onCobaLagi={cobaLagi} />
            <Box sx={{ mt: 2 }}>
              <CancelButton onClick={() => navigate('/dashboard/super-admin/pendaftaran-sekolah')} />
            </Box>
          </>
        )}
      </ParentCard>
    </PageContainer>
  );
};

HalamanUbah.propTypes = {
  id: PropTypes.string.isRequired,
};

const PendaftaranEdit = () => {
  const { id } = useParams();
  // Berpindah sekolah tanpa meninggalkan rute: seluruh keadaan halaman dibuang.
  return <HalamanUbah key={id} id={id} />;
};

export default PendaftaranEdit;
