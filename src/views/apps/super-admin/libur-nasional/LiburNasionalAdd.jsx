import { useSelector } from 'react-redux';
import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';
import LiburForm from 'src/apps/super-admin/libur-nasional/LiburForm';

const LiburNasionalAdd = () => {
  const userId = useSelector((state) => state.user.userId);

  return (
    <PageContainer title="Tambah Libur Nasional" description="Tambah Libur Nasional">
      <ParentCard title="Form Tambah Libur Nasional">
        <LiburForm key={userId} userId={userId} />
      </ParentCard>
    </PageContainer>
  );
};

export default LiburNasionalAdd;
